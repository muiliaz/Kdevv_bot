import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { Client, Prisma } from "@prisma/client";
import { DomainEventType } from "@kbot/shared";
import { PrismaService } from "../prisma/prisma.service";
import { DomainEventsService } from "../automation/domain-events.service";
import { CreateBookingDto } from "./dto/booking.dto";

const bookingInclude = { service: true, client: true } as const;

/**
 * Serializes booking-mutating transactions per business so two concurrent
 * requests for the same slot can't both pass the overlap check before either
 * commits — Postgres' default READ COMMITTED isolation wouldn't catch that
 * race on its own. Held for the transaction's lifetime, released automatically
 * on commit/rollback; scoped to one business, so it never blocks unrelated
 * businesses from booking concurrently.
 */
async function lockBusinessForBooking(tx: Prisma.TransactionClient, businessId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${businessId}))`;
}

@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly domainEvents: DomainEventsService,
  ) {}

  /** Client books themselves through the Mini App — client identity is their Telegram id. */
  async create(businessId: string, clientTelegramId: bigint, dto: CreateBookingDto) {
    return this.createBooking(businessId, dto, () =>
      this.prisma.client.upsert({
        where: { businessId_telegramId: { businessId, telegramId: clientTelegramId } },
        create: { businessId, telegramId: clientTelegramId, name: dto.clientName, phone: dto.clientPhone },
        update: { name: dto.clientName, phone: dto.clientPhone },
      }),
    );
  }

  /** Owner adds a booking on behalf of a client with no Telegram account (phone call, walk-in). */
  async createManual(businessId: string, dto: CreateBookingDto) {
    return this.createBooking(businessId, dto, () =>
      this.prisma.client.create({
        data: { businessId, telegramId: null, name: dto.clientName, phone: dto.clientPhone },
      }),
    );
  }

  private async createBooking(businessId: string, dto: CreateBookingDto, resolveClient: () => Promise<Client>) {
    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
    if (!service || service.businessId !== businessId || !service.isActive) {
      throw new NotFoundException("Услуга не найдена");
    }

    const startAt = new Date(dto.startAt);
    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);
    const client = await resolveClient();

    const booking = await this.prisma.$transaction(async (tx) => {
      await lockBusinessForBooking(tx, businessId);
      const overlapping = await tx.booking.findFirst({
        where: { businessId, status: "confirmed", startAt: { lt: endAt }, endAt: { gt: startAt } },
      });
      if (overlapping) {
        throw new ConflictException("Это время уже заняли, выберите другое");
      }
      return tx.booking.create({
        data: { businessId, serviceId: service.id, clientId: client.id, startAt, endAt },
        include: bookingInclude,
      });
    });

    await this.domainEvents.emit(businessId, DomainEventType.BOOKING_CREATED, {
      bookingId: booking.id,
      serviceId: service.id,
      startAt: startAt.toISOString(),
    });

    return booking;
  }

  async listInRange(businessId: string, from: Date, to: Date) {
    return this.prisma.booking.findMany({
      where: { businessId, startAt: { gte: from, lt: to } },
      include: bookingInclude,
      orderBy: { startAt: "asc" },
    });
  }

  /** Client-facing: their own upcoming confirmed bookings at this business. */
  async listMine(businessId: string, clientTelegramId: bigint) {
    const client = await this.prisma.client.findUnique({
      where: { businessId_telegramId: { businessId, telegramId: clientTelegramId } },
    });
    if (!client) return [];

    return this.prisma.booking.findMany({
      where: { businessId, clientId: client.id, status: "confirmed", startAt: { gt: new Date() } },
      include: bookingInclude,
      orderBy: { startAt: "asc" },
    });
  }

  async cancel(businessId: string, bookingId: string) {
    const booking = await this.getOwnedBooking(businessId, bookingId);
    return this.applyCancellation(booking.id);
  }

  /** Client cancels their own booking — ownership is by Telegram id, not business membership. */
  async cancelSelf(businessId: string, bookingId: string, clientTelegramId: bigint) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId }, include: { client: true } });
    if (!booking || booking.businessId !== businessId) {
      throw new NotFoundException("Запись не найдена");
    }
    if (booking.client.telegramId !== clientTelegramId) {
      throw new ForbiddenException("Это не ваша запись");
    }
    return this.applyCancellation(booking.id);
  }

  private async applyCancellation(bookingId: string) {
    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: "canceled", canceledAt: new Date() },
      include: bookingInclude,
    });

    await this.domainEvents.emit(updated.businessId, DomainEventType.BOOKING_CANCELED, { bookingId: updated.id });
    return updated;
  }

  async reschedule(businessId: string, bookingId: string, newStartAtIso: string) {
    const booking = await this.getOwnedBooking(businessId, bookingId);
    const durationMs = booking.endAt.getTime() - booking.startAt.getTime();
    const newStartAt = new Date(newStartAtIso);
    const newEndAt = new Date(newStartAt.getTime() + durationMs);

    const updated = await this.prisma.$transaction(async (tx) => {
      await lockBusinessForBooking(tx, businessId);
      const overlapping = await tx.booking.findFirst({
        where: {
          businessId,
          status: "confirmed",
          id: { not: bookingId },
          startAt: { lt: newEndAt },
          endAt: { gt: newStartAt },
        },
      });
      if (overlapping) {
        throw new ConflictException("Это время уже занято");
      }
      return tx.booking.update({
        where: { id: bookingId },
        data: { startAt: newStartAt, endAt: newEndAt },
        include: bookingInclude,
      });
    });

    await this.domainEvents.emit(businessId, DomainEventType.BOOKING_RESCHEDULED, {
      bookingId,
      startAt: newStartAt.toISOString(),
    });
    return updated;
  }

  private async getOwnedBooking(businessId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.businessId !== businessId) {
      throw new NotFoundException("Запись не найдена");
    }
    return booking;
  }
}
