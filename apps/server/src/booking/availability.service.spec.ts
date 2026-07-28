import { NotFoundException } from "@nestjs/common";
import { AvailabilityService } from "./availability.service";
import type { CalendarProvider } from "../calendar-integration/calendar-provider.interface";

// Fixed far-future Monday so "past slots are filtered out" never accidentally
// interferes with the other assertions.
const FUTURE_MONDAY = "2030-01-07";

function makeBusiness(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "biz-1",
    timezone: "Europe/Moscow",
    bufferMinutes: 0,
    ...overrides,
  };
}

function makeService(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "svc-1",
    businessId: "biz-1",
    durationMinutes: 30,
    isActive: true,
    ...overrides,
  };
}

function createService(overrides: {
  business?: Record<string, unknown>;
  service?: Record<string, unknown>;
  exception?: Record<string, unknown> | null;
  scheduleSlots?: Record<string, unknown>[];
  bookings?: Record<string, unknown>[];
  calendarBusy?: { start: Date; end: Date }[];
}) {
  const prisma = {
    business: { findUnique: jest.fn().mockResolvedValue(overrides.business ?? makeBusiness()) },
    service: { findUnique: jest.fn().mockResolvedValue(overrides.service ?? makeService()) },
    scheduleException: { findUnique: jest.fn().mockResolvedValue(overrides.exception ?? null) },
    scheduleSlot: { findMany: jest.fn().mockResolvedValue(overrides.scheduleSlots ?? []) },
    booking: { findMany: jest.fn().mockResolvedValue(overrides.bookings ?? []) },
  };

  const calendarProvider: CalendarProvider = {
    pullBusyTimes: jest.fn().mockResolvedValue(overrides.calendarBusy ?? []),
    pushBooking: jest.fn(),
  };

  const service = new AvailabilityService(prisma as any, calendarProvider);
  return { service, prisma, calendarProvider };
}

describe("AvailabilityService", () => {
  it("throws NotFoundException when the business does not exist", async () => {
    const { service, prisma } = createService({});
    prisma.business.findUnique.mockResolvedValue(null);

    await expect(service.getSlotsForDate("missing", "svc-1", FUTURE_MONDAY)).rejects.toThrow(NotFoundException);
  });

  it("generates slots stepped by the service duration across the working interval", async () => {
    const { service } = createService({
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "10:00" }],
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", FUTURE_MONDAY);

    // 09:00-10:00 with a 30-minute service → exactly two back-to-back slots.
    expect(slots).toHaveLength(2);
    expect(slots[0].startAt).toBe("2030-01-07T06:00:00.000Z"); // 09:00 Europe/Moscow (UTC+3)
    expect(slots[1].startAt).toBe("2030-01-07T06:30:00.000Z");
  });

  it("returns no slots on a day marked closed by a schedule exception", async () => {
    const { service } = createService({
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "18:00" }],
      exception: { isClosed: true, customStartTime: null, customEndTime: null },
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", FUTURE_MONDAY);
    expect(slots).toEqual([]);
  });

  it("uses the exception's custom hours instead of the regular weekly schedule when present", async () => {
    const { service } = createService({
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "18:00" }],
      exception: { isClosed: false, customStartTime: "12:00", customEndTime: "13:00" },
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", FUTURE_MONDAY);
    expect(slots).toHaveLength(2);
    expect(slots[0].startAt).toBe("2030-01-07T09:00:00.000Z"); // 12:00 Moscow
  });

  it("excludes a slot that overlaps an existing confirmed booking", async () => {
    const { service } = createService({
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "10:00" }],
      bookings: [{ startAt: new Date("2030-01-07T06:00:00.000Z"), endAt: new Date("2030-01-07T06:30:00.000Z") }],
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", FUTURE_MONDAY);
    expect(slots).toHaveLength(1);
    expect(slots[0].startAt).toBe("2030-01-07T06:30:00.000Z");
  });

  it("[Pro] widens the booked interval by bufferMinutes on both sides", async () => {
    const { service } = createService({
      business: makeBusiness({ bufferMinutes: 30 }),
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "10:30" }],
      bookings: [{ startAt: new Date("2030-01-07T06:30:00.000Z"), endAt: new Date("2030-01-07T07:00:00.000Z") }],
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", FUTURE_MONDAY);
    // Booking 06:30-07:00 UTC, +/-30min buffer blocks 06:00-07:30 entirely,
    // leaving only the very first 09:00 Moscow (06:00 UTC)... which is inside
    // the blocked window too, so nothing before 07:30 UTC should remain.
    expect(slots.every((s) => new Date(s.startAt).getTime() >= new Date("2030-01-07T07:30:00.000Z").getTime())).toBe(true);
  });

  it("excludes times that are entirely in the past", async () => {
    // 2020-01-06 was a Monday — guaranteed to be in the past regardless of when the test runs.
    const { service } = createService({
      scheduleSlots: [{ dayOfWeek: 1, startTime: "09:00", endTime: "18:00" }],
    });

    const slots = await service.getSlotsForDate("biz-1", "svc-1", "2020-01-06");
    expect(slots).toEqual([]);
  });
});
