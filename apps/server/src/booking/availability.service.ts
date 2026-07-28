import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { DateTime } from "luxon";
import { AvailableSlotDto } from "@kbot/shared";
import { PrismaService } from "../prisma/prisma.service";
import { CALENDAR_PROVIDER, CalendarProvider } from "../calendar-integration/calendar-provider.interface";

interface Interval {
  start: DateTime;
  end: DateTime;
}

function combineDateAndTime(day: DateTime, hhmm: string): DateTime {
  const [hour, minute] = hhmm.split(":").map(Number);
  return day.set({ hour, minute, second: 0, millisecond: 0 });
}

/** JS/Prisma dayOfWeek convention: 0 = Sunday .. 6 = Saturday. */
function toDayOfWeek(date: DateTime): number {
  return date.weekday === 7 ? 0 : date.weekday;
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CALENDAR_PROVIDER) private readonly calendarProvider: CalendarProvider,
  ) {}

  async getSlotsForDate(
    businessId: string,
    serviceId: string,
    dateStr: string,
    excludeBookingId?: string,
  ): Promise<AvailableSlotDto[]> {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException("Бизнес не найден");

    const service = await this.prisma.service.findUnique({ where: { id: serviceId } });
    if (!service || service.businessId !== businessId || !service.isActive) {
      throw new NotFoundException("Услуга не найдена");
    }

    const day = DateTime.fromISO(dateStr, { zone: business.timezone }).startOf("day");
    if (!day.isValid) throw new BadRequestException("Некорректная дата");

    const intervals = await this.resolveOpenIntervals(businessId, day);
    if (intervals.length === 0) return [];

    const dayStart = day.toJSDate();
    const dayEnd = day.endOf("day").toJSDate();
    // [Pro] widen each existing booking by the configured buffer so back-to-back
    // slots aren't offered; Basic always has bufferMinutes = 0 (enforced server-side).
    const bufferMs = business.bufferMinutes * 60_000;

    const [bookings, externalBusy] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          businessId,
          status: "confirmed",
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
          ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        },
      }),
      this.calendarProvider.pullBusyTimes(businessId, dayStart, dayEnd),
    ]);

    const busy = [
      ...bookings.map((b) => ({
        start: new Date(b.startAt.getTime() - bufferMs),
        end: new Date(b.endAt.getTime() + bufferMs),
      })),
      ...externalBusy,
    ];
    const now = new Date();
    const durationMinutes = service.durationMinutes;
    const slots: AvailableSlotDto[] = [];

    for (const interval of intervals) {
      let cursor = interval.start;
      while (cursor.plus({ minutes: durationMinutes }) <= interval.end) {
        const startAt = cursor.toJSDate();
        const endAt = cursor.plus({ minutes: durationMinutes }).toJSDate();
        const overlapsBusy = busy.some((b) => startAt < b.end && endAt > b.start);
        if (!overlapsBusy && startAt > now) {
          slots.push({ startAt: startAt.toISOString(), endAt: endAt.toISOString() });
        }
        cursor = cursor.plus({ minutes: durationMinutes });
      }
    }

    return slots;
  }

  /** Cheap per-day scan for calendar-view highlighting: which days in a month have at least one open slot. */
  async getAvailableDaysInMonth(
    businessId: string,
    serviceId: string,
    monthStr: string,
    excludeBookingId?: string,
  ): Promise<string[]> {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException("Бизнес не найден");

    const monthStart = DateTime.fromISO(`${monthStr}-01`, { zone: business.timezone });
    if (!monthStart.isValid) throw new BadRequestException("Некорректный месяц");

    const daysInMonth = monthStart.daysInMonth ?? 30;
    const dates = Array.from({ length: daysInMonth }, (_, i) => monthStart.plus({ days: i }));

    const results = await Promise.all(
      dates.map(async (date) => {
        const slots = await this.getSlotsForDate(businessId, serviceId, date.toFormat("yyyy-LL-dd"), excludeBookingId);
        return slots.length > 0 ? date.toFormat("yyyy-LL-dd") : null;
      }),
    );

    return results.filter((d): d is string => d !== null);
  }

  private async resolveOpenIntervals(businessId: string, day: DateTime): Promise<Interval[]> {
    const exception = await this.prisma.scheduleException.findUnique({
      where: { businessId_date: { businessId, date: day.toJSDate() } },
    });

    if (exception) {
      if (exception.isClosed || !exception.customStartTime || !exception.customEndTime) {
        return [];
      }
      return [{ start: combineDateAndTime(day, exception.customStartTime), end: combineDateAndTime(day, exception.customEndTime) }];
    }

    const slots = await this.prisma.scheduleSlot.findMany({
      where: { businessId, dayOfWeek: toDayOfWeek(day) },
    });

    return slots.map((slot) => ({
      start: combineDateAndTime(day, slot.startTime),
      end: combineDateAndTime(day, slot.endTime),
    }));
  }
}
