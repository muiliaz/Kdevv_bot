import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { Tariff, SubscriptionStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { BotService } from "../bot/bot.service";
import { withTimeout } from "../common/with-timeout";

/**
 * Stars subscriptions renew themselves inside Telegram — we only ever hear about
 * a *successful* renewal (a fresh `successful_payment`). If a business owner
 * cancels or a renewal fails, nothing tells us directly; the only reliable
 * signal is that `subscriptionExpiresAt` (set from Telegram's own
 * subscription_expiration_date at the last payment) has simply passed.
 * This sweep is what actually enforces that — without it, a canceled
 * subscription would stay "Pro" forever.
 */
@Injectable()
export class SubscriptionExpiryService {
  private readonly logger = new Logger(SubscriptionExpiryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly botService: BotService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async downgradeExpired() {
    const expired = await this.prisma.business.findMany({
      where: {
        tariff: { in: [Tariff.pro, Tariff.enterprise] },
        subscriptionExpiresAt: { lt: new Date() },
      },
    });

    for (const business of expired) {
      await this.prisma.business.update({
        where: { id: business.id },
        data: { tariff: Tariff.basic, subscriptionStatus: SubscriptionStatus.past_due, bufferMinutes: 0 },
      });

      try {
        await withTimeout(
          this.botService.bot.api.sendMessage(
            Number(business.ownerTelegramId),
            [
              `⚠️ Подписка Pro для «${business.name}» истекла — бизнес переведён на Basic.`,
              `Чтобы продолжить пользоваться Pro, оформите подписку заново во вкладке «Подписка».`,
            ].join("\n"),
          ),
          5_000,
          "sendMessage(subscription downgrade)",
        );
      } catch (err) {
        this.logger.warn(`Failed to notify owner of downgrade for ${business.id}: ${err instanceof Error ? err.message : err}`);
      }
    }

    if (expired.length > 0) {
      this.logger.log(`Downgraded ${expired.length} expired subscription(s) to Basic`);
    }
  }
}
