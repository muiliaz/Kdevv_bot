import { GoogleCalendarProvider } from "./google-calendar.provider";

const INTEGRATION = {
  id: "integration-1",
  accessToken: "valid-access-token",
  refreshToken: "refresh-token",
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
  externalCalendarId: "primary",
};

function createProvider(overrides: { integration?: unknown } = {}) {
  const prisma = {
    calendarIntegration: {
      findFirst: jest.fn().mockResolvedValue(overrides.integration === undefined ? INTEGRATION : overrides.integration),
      update: jest.fn().mockResolvedValue(undefined),
    },
  };

  const config = {
    getOrThrow: jest.fn((key: string) => `test-${key}`),
  };

  const provider = new GoogleCalendarProvider(prisma as any, config as any);
  return { provider, prisma, config };
}

function mockFetchOnce(response: Partial<Response> & { ok: boolean }) {
  (global.fetch as jest.Mock).mockResolvedValueOnce(response as Response);
}

describe("GoogleCalendarProvider", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe("pullBusyTimes", () => {
    it("returns [] and never calls Google when the business has no active integration", async () => {
      const { provider, prisma } = createProvider({ integration: null });

      const result = await provider.pullBusyTimes("biz-1", new Date(), new Date());

      expect(result).toEqual([]);
      expect(prisma.calendarIntegration.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { businessId: "biz-1", provider: "google", syncEnabled: true } }),
      );
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("uses the cached access token and maps Google's busy intervals", async () => {
      const { provider } = createProvider();
      mockFetchOnce({
        ok: true,
        json: async () => ({
          calendars: { primary: { busy: [{ start: "2030-01-01T10:00:00Z", end: "2030-01-01T11:00:00Z" }] } },
        }),
      } as any);

      const result = await provider.pullBusyTimes("biz-1", new Date("2030-01-01"), new Date("2030-01-02"));

      expect(result).toEqual([{ start: new Date("2030-01-01T10:00:00Z"), end: new Date("2030-01-01T11:00:00Z") }]);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toBe("https://www.googleapis.com/calendar/v3/freeBusy");
      expect(init.headers.Authorization).toBe("Bearer valid-access-token");
    });

    it("refreshes an expired access token before calling freeBusy, and persists the new token", async () => {
      const { provider, prisma } = createProvider({
        integration: { ...INTEGRATION, accessTokenExpiresAt: new Date(Date.now() - 1000) },
      });
      mockFetchOnce({ ok: true, json: async () => ({ access_token: "fresh-token", expires_in: 3600 }) } as any);
      mockFetchOnce({ ok: true, json: async () => ({ calendars: { primary: { busy: [] } } }) } as any);

      await provider.pullBusyTimes("biz-1", new Date(), new Date());

      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe("https://oauth2.googleapis.com/token");
      expect(prisma.calendarIntegration.update).toHaveBeenCalledWith({
        where: { id: "integration-1" },
        data: { accessToken: "fresh-token", accessTokenExpiresAt: expect.any(Date) },
      });
      const [, secondCallInit] = (global.fetch as jest.Mock).mock.calls[1];
      expect(secondCallInit.headers.Authorization).toBe("Bearer fresh-token");
    });

    it("swallows Google errors and returns [] instead of breaking availability", async () => {
      const { provider } = createProvider();
      mockFetchOnce({ ok: false, status: 500 } as any);

      const result = await provider.pullBusyTimes("biz-1", new Date(), new Date());

      expect(result).toEqual([]);
    });
  });

  describe("pushBooking", () => {
    const BOOKING = { startAt: new Date("2030-01-01T10:00:00Z"), endAt: new Date("2030-01-01T10:30:00Z"), title: "Стрижка — Аня" };

    it("does nothing when the business has no active integration", async () => {
      const { provider } = createProvider({ integration: null });

      await provider.pushBooking("biz-1", BOOKING);

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("creates an event on the linked calendar", async () => {
      const { provider } = createProvider();
      mockFetchOnce({ ok: true, json: async () => ({}) } as any);

      await provider.pushBooking("biz-1", BOOKING);

      expect(global.fetch).toHaveBeenCalledWith(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            summary: BOOKING.title,
            start: { dateTime: BOOKING.startAt.toISOString() },
            end: { dateTime: BOOKING.endAt.toISOString() },
          }),
        }),
      );
    });

    it("swallows a failed export instead of throwing (the booking itself already succeeded)", async () => {
      const { provider } = createProvider();
      mockFetchOnce({ ok: false, status: 403 } as any);

      await expect(provider.pushBooking("biz-1", BOOKING)).resolves.toBeUndefined();
    });
  });
});
