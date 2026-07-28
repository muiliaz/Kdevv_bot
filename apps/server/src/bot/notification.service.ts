import { Injectable, Logger } from "@nestjs/common";
import { DateTime } from "luxon";
import { BotService } from "./bot.service";
import { withTimeout } from "../common/with-timeout";

const SEND_TIMEOUT_MS = 5_000;

export interface BookingNotificationPayload {
  businessName: string;
  timezone: string;
  serviceName: string;
  startAt: Date;
  clientName: string;
  clientPhone: string;
  /** Absent for bookings the owner added manually — that client never opened the Mini App. */
  clientTelegramId: bigint | null;
  ownerTelegramId: bigint;
}

function formatWhen(startAt: Date, timezone: string): string {
  return DateTime.fromJSDate(startAt).setZone(timezone).setLocale("ru").toFormat("d MMMM, HH:mm");
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly botService: BotService) {}

  async notifyBookingCreated(payload: BookingNotificationPayload) {
    const when = formatWhen(payload.startAt, payload.timezone);

    if (payload.clientTelegramId !== null) {
      await this.safeSend(
        Number(payload.clientTelegramId),
        [
          `✅ Запись подтверждена: ${payload.businessName}`,
          `Услуга: ${payload.serviceName}`,
          `Когда: ${when}`,
        ].join("\n"),
      );
    }

    await this.safeSend(
      Number(payload.ownerTelegramId),
      [
        `🆕 Новая запись: ${payload.businessName}`,
        `Услуга: ${payload.serviceName}`,
        `Когда: ${when}`,
        `Клиент: ${payload.clientName}, ${payload.clientPhone}`,
      ].join("\n"),
    );
  }

  async notifyBookingCanceled(payload: BookingNotificationPayload) {
    const when = formatWhen(payload.startAt, payload.timezone);

    if (payload.clientTelegramId !== null) {
      await this.safeSend(
        Number(payload.clientTelegramId),
        [`❌ Запись отменена: ${payload.businessName}`, `Услуга: ${payload.serviceName}`, `Было: ${when}`].join("\n"),
      );
    }

    await this.safeSend(
      Number(payload.ownerTelegramId),
      [`❌ Запись отменена клиентом/вами: ${payload.businessName}`, `Услуга: ${payload.serviceName}`, `Было: ${when}`].join(
        "\n",
      ),
    );
  }

  async notifyBookingRescheduled(payload: BookingNotificationPayload) {
    if (payload.clientTelegramId === null) return;
    const when = formatWhen(payload.startAt, payload.timezone);

    await this.safeSend(
      Number(payload.clientTelegramId),
      [`🔁 Запись перенесена: ${payload.businessName}`, `Услуга: ${payload.serviceName}`, `Новое время: ${when}`].join("\n"),
    );
  }

  /**
   * Notification delivery is best-effort — a blocked bot, a deleted chat, or
   * Telegram itself being slow/unreachable must never fail or hang the
   * booking action that triggered it. The timeout is what actually guarantees
   * that: without it, a stalled connection to Telegram (no error, just no
   * response) would hang this call — and the request awaiting it — forever.
   */
  private async safeSend(chatId: number, text: string) {
    try {
      await withTimeout(this.botService.bot.api.sendMessage(chatId, text), SEND_TIMEOUT_MS, `sendMessage(${chatId})`);
    } catch (err) {
      this.logger.warn(`Failed to notify chat ${chatId}: ${err instanceof Error ? err.message : err}`);
    }
  }
}
