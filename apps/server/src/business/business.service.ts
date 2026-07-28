import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { BusinessMemberRole, Tariff, SubscriptionStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CreateBusinessDto } from "./dto/create-business.dto";

const TRIAL_LENGTH_DAYS = 14;
const PAID_TARIFFS: Tariff[] = [Tariff.pro, Tariff.enterprise];

@Injectable()
export class BusinessService {
  constructor(private readonly prisma: PrismaService) {}

  async create(ownerTelegramId: bigint, dto: CreateBusinessDto) {
    const existingSlug = await this.prisma.business.findUnique({ where: { slug: dto.slug } });
    if (existingSlug) {
      throw new ConflictException("Этот адрес уже занят, выберите другой");
    }

    const ownedBusinesses = await this.prisma.business.findMany({ where: { ownerTelegramId } });
    if (ownedBusinesses.length > 0 && !ownedBusinesses.some((b) => PAID_TARIFFS.includes(b.tariff))) {
      throw new ForbiddenException(
        "На Basic можно вести только один бизнес. Чтобы добавить ещё один, оформите Pro на одном из существующих.",
      );
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + TRIAL_LENGTH_DAYS);

    return this.prisma.business.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        timezone: dto.timezone,
        ownerTelegramId,
        tariff: Tariff.basic,
        subscriptionStatus: SubscriptionStatus.trialing,
        subscriptionExpiresAt: expiresAt,
        members: {
          create: { telegramId: ownerTelegramId, role: BusinessMemberRole.owner },
        },
      },
    });
  }

  /** Businesses where this Telegram user is owner/staff — powers the admin panel's business switcher. */
  async findMine(telegramId: bigint) {
    return this.prisma.business.findMany({
      where: { members: { some: { telegramId } } },
      orderBy: { createdAt: "asc" },
    });
  }

  /** Businesses where this Telegram user has ever booked as a client — powers the "I'm a client" entry point when opened without a slug. */
  async findClientOf(telegramId: bigint) {
    return this.prisma.business.findMany({
      where: { clients: { some: { telegramId } } },
      orderBy: { name: "asc" },
    });
  }

  async findBySlugPublic(slug: string) {
    const business = await this.prisma.business.findUnique({ where: { slug } });
    if (!business) {
      throw new NotFoundException("Бизнес не найден");
    }
    return business;
  }

  async findByIdOrThrow(businessId: string) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) {
      throw new NotFoundException("Бизнес не найден");
    }
    return business;
  }

  /** [Pro] Minimum gap between bookings; silently clamped to 0 for Basic regardless of what's requested. */
  async setBufferMinutes(businessId: string, bufferMinutes: number) {
    const business = await this.findByIdOrThrow(businessId);
    if (!PAID_TARIFFS.includes(business.tariff) && bufferMinutes > 0) {
      throw new ForbiddenException("Буфер между записями доступен на тарифе Pro");
    }
    return this.prisma.business.update({ where: { id: businessId }, data: { bufferMinutes } });
  }

  /** Every admin-panel mutation must go through this before touching a business's data. */
  async assertMember(businessId: string, telegramId: bigint): Promise<void> {
    const member = await this.prisma.businessMember.findUnique({
      where: { businessId_telegramId: { businessId, telegramId } },
    });
    if (!member) {
      throw new ForbiddenException("Вы не привязаны к этому бизнесу");
    }
  }
}
