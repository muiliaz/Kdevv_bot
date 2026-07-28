import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { withTimeout } from "../common/with-timeout";
import { BookingForExport, BusyInterval, CalendarProvider } from "./calendar-provider.interface";

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";
const REQUEST_TIMEOUT_MS = 8_000;
/** Refresh a bit before actual expiry so a slow request never races an already-expired token. */
const EXPIRY_SAFETY_MARGIN_MS = 60_000;

interface StoredIntegration {
  id: string;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: Date | null;
  externalCalendarId: string | null;
}

/**
 * The single CALENDAR_PROVIDER for the whole app (see calendar-integration.module.ts).
 * For any businessId with no active `provider: "google"` row it behaves exactly like
 * the old NullCalendarProvider — Basic businesses never touch the Google API at all.
 */
@Injectable()
export class GoogleCalendarProvider implements CalendarProvider {
  private readonly logger = new Logger(GoogleCalendarProvider.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async pullBusyTimes(businessId: string, rangeStart: Date, rangeEnd: Date): Promise<BusyInterval[]> {
    const integration = await this.getActiveIntegration(businessId);
    if (!integration) return [];

    try {
      const accessToken = await this.ensureAccessToken(integration);
      const calendarId = integration.externalCalendarId ?? "primary";

      const response = await withTimeout(
        fetch(`${CALENDAR_API_BASE}/freeBusy`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            timeMin: rangeStart.toISOString(),
            timeMax: rangeEnd.toISOString(),
            items: [{ id: calendarId }],
          }),
        }),
        REQUEST_TIMEOUT_MS,
        "google freeBusy.query",
      );
      if (!response.ok) {
        throw new Error(`freeBusy.query responded with ${response.status}`);
      }

      const data = (await response.json()) as { calendars?: Record<string, { busy?: { start: string; end: string }[] }> };
      const busy = data.calendars?.[calendarId]?.busy ?? [];
      return busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
    } catch (err) {
      // A flaky/misconfigured Google Calendar must not break Basic-style availability math —
      // treat it the same as "no external calendar" for this one request and move on.
      this.logger.warn(`pullBusyTimes failed for business ${businessId}: ${err instanceof Error ? err.message : err}`);
      return [];
    }
  }

  async pushBooking(businessId: string, booking: BookingForExport): Promise<void> {
    const integration = await this.getActiveIntegration(businessId);
    if (!integration) return;

    try {
      const accessToken = await this.ensureAccessToken(integration);
      const calendarId = integration.externalCalendarId ?? "primary";

      const response = await withTimeout(
        fetch(`${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: booking.title,
            start: { dateTime: booking.startAt.toISOString() },
            end: { dateTime: booking.endAt.toISOString() },
          }),
        }),
        REQUEST_TIMEOUT_MS,
        "google events.insert",
      );
      if (!response.ok) {
        throw new Error(`events.insert responded with ${response.status}`);
      }
    } catch (err) {
      // The booking already exists in Basic's own calendar by the time this runs —
      // a failed export must not roll that back, only get logged.
      this.logger.warn(`pushBooking failed for business ${businessId}: ${err instanceof Error ? err.message : err}`);
    }
  }

  private getActiveIntegration(businessId: string): Promise<StoredIntegration | null> {
    return this.prisma.calendarIntegration.findFirst({
      where: { businessId, provider: "google", syncEnabled: true },
      select: { id: true, accessToken: true, refreshToken: true, accessTokenExpiresAt: true, externalCalendarId: true },
    });
  }

  private async ensureAccessToken(integration: StoredIntegration): Promise<string> {
    const stillValid =
      integration.accessToken &&
      integration.accessTokenExpiresAt &&
      integration.accessTokenExpiresAt.getTime() - EXPIRY_SAFETY_MARGIN_MS > Date.now();
    if (stillValid) return integration.accessToken as string;

    if (!integration.refreshToken) {
      throw new Error("No refresh token stored for this calendar integration");
    }

    const response = await withTimeout(
      fetch(TOKEN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: this.config.getOrThrow<string>("GOOGLE_CLIENT_ID"),
          client_secret: this.config.getOrThrow<string>("GOOGLE_CLIENT_SECRET"),
          refresh_token: integration.refreshToken,
          grant_type: "refresh_token",
        }),
      }),
      REQUEST_TIMEOUT_MS,
      "google token refresh",
    );
    if (!response.ok) {
      throw new Error(`Token refresh responded with ${response.status}`);
    }

    const data = (await response.json()) as { access_token: string; expires_in: number };
    const accessTokenExpiresAt = new Date(Date.now() + data.expires_in * 1000);

    await this.prisma.calendarIntegration.update({
      where: { id: integration.id },
      data: { accessToken: data.access_token, accessTokenExpiresAt },
    });

    return data.access_token;
  }
}
