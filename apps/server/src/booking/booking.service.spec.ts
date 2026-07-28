import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { BookingService } from "./booking.service";

const SERVICE = { id: "svc-1", businessId: "biz-1", durationMinutes: 30, isActive: true };
const CLIENT = { id: "client-1", businessId: "biz-1", telegramId: 111n, name: "Аня", phone: "+70000000000" };
const BOOKING = {
  id: "booking-1",
  businessId: "biz-1",
  serviceId: "svc-1",
  clientId: "client-1",
  startAt: new Date("2030-01-07T06:00:00.000Z"),
  endAt: new Date("2030-01-07T06:30:00.000Z"),
  status: "confirmed",
};

function createService(overrides: {
  overlapping?: unknown;
  booking?: Record<string, unknown>;
  client?: Record<string, unknown> | null;
} = {}) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(undefined),
    booking: {
      findFirst: jest.fn().mockResolvedValue(overrides.overlapping ?? null),
      create: jest.fn().mockResolvedValue({ ...BOOKING, ...overrides.booking, service: SERVICE, client: CLIENT }),
      update: jest.fn().mockResolvedValue({ ...BOOKING, ...overrides.booking, service: SERVICE, client: CLIENT }),
    },
  };

  const prisma = {
    service: { findUnique: jest.fn().mockResolvedValue(SERVICE) },
    client: {
      upsert: jest.fn().mockResolvedValue(CLIENT),
      create: jest.fn().mockResolvedValue({ ...CLIENT, telegramId: null }),
    },
    booking: {
      findUnique: jest.fn().mockResolvedValue(overrides.client === undefined ? BOOKING : { ...BOOKING, client: overrides.client }),
      update: jest.fn().mockResolvedValue({ ...BOOKING, status: "canceled", service: SERVICE, client: CLIENT }),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(tx)),
  };

  const domainEvents = { emit: jest.fn().mockResolvedValue(undefined) };

  const service = new BookingService(prisma as any, domainEvents as any);
  return { service, prisma, tx, domainEvents };
}

describe("BookingService", () => {
  it("creates a booking and emits a booking.created domain event", async () => {
    const { service, prisma, domainEvents } = createService();

    const result = await service.create("biz-1", 111n, {
      serviceId: "svc-1",
      startAt: "2030-01-07T06:00:00.000Z",
      clientName: "Аня",
      clientPhone: "+70000000000",
    });

    expect(prisma.client.upsert).toHaveBeenCalled();
    expect(result.id).toBe("booking-1");
    expect(domainEvents.emit).toHaveBeenCalledWith("biz-1", "booking.created", expect.any(Object));
  });

  it("rejects when the service does not belong to the business", async () => {
    const { service, prisma } = createService();
    prisma.service.findUnique.mockResolvedValue({ ...SERVICE, businessId: "other-biz" });

    await expect(
      service.create("biz-1", 111n, { serviceId: "svc-1", startAt: "2030-01-07T06:00:00.000Z", clientName: "A", clientPhone: "+7" }),
    ).rejects.toThrow(NotFoundException);
  });

  it("rejects with a conflict when the slot was just taken inside the transaction", async () => {
    const { service } = createService({ overlapping: { id: "existing" } });

    await expect(
      service.create("biz-1", 111n, {
        serviceId: "svc-1",
        startAt: "2030-01-07T06:00:00.000Z",
        clientName: "Аня",
        clientPhone: "+70000000000",
      }),
    ).rejects.toThrow(ConflictException);
  });

  it("createManual creates a client with no Telegram id", async () => {
    const { service, prisma } = createService();

    await service.createManual("biz-1", {
      serviceId: "svc-1",
      startAt: "2030-01-07T06:00:00.000Z",
      clientName: "Walk-in",
      clientPhone: "+70000000001",
    });

    expect(prisma.client.create).toHaveBeenCalledWith({
      data: { businessId: "biz-1", telegramId: null, name: "Walk-in", phone: "+70000000001" },
    });
  });

  it("cancelSelf refuses to cancel someone else's booking", async () => {
    const { service } = createService({ client: { ...CLIENT, telegramId: 999n } });

    await expect(service.cancelSelf("biz-1", "booking-1", 111n)).rejects.toThrow(ForbiddenException);
  });

  it("cancelSelf cancels when the requester owns the booking", async () => {
    const { service, prisma } = createService({ client: { ...CLIENT, telegramId: 111n } });

    const result = await service.cancelSelf("biz-1", "booking-1", 111n);
    expect(prisma.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "booking-1" }, data: expect.objectContaining({ status: "canceled" }) }),
    );
    expect(result.status).toBe("canceled");
  });

  it("reschedule rejects when the new time overlaps another confirmed booking", async () => {
    const { service } = createService({ overlapping: { id: "existing" } });

    await expect(service.reschedule("biz-1", "booking-1", "2030-01-08T06:00:00.000Z")).rejects.toThrow(ConflictException);
  });
});
