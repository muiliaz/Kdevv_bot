import { BadRequestException, Injectable } from "@nestjs/common";
import { BotService } from "../bot/bot.service";
import { PrismaService } from "../prisma/prisma.service";
import { encodeSubscriptionPayload } from "./subscription-payload";
import { withTimeout } from "../common/with-timeout";

/** Telegram requires this exact value (30 days in seconds) for Stars subscriptions — it's not configurable. */
const SUBSCRIPTION_PERIOD_SECONDS = 2_592_000;

/**
 * ~$5/month at Telegram's current Stars rate (~$0.013-0.016/star as of 2026).
 * Adjust freely — this is business pricing, not a Telegram constraint (their
 * only hard limit is 10,000 Stars max per subscription). Keep in sync with
 * the "$5/мес" copy in the webapp's SubscriptionPage.
 */
const TARIFF_PRICE_STARS: Record<"pro", number> = {
  pro: 350,
};

@Injectable()
export class SubscriptionService {
  constructor(
    private readonly botService: BotService,
    private readonly prisma: PrismaService,
  ) {}

  async createUpgradeInvoiceLink(businessId: string, tariff: "pro"): Promise<string> {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) {
      throw new BadRequestException("Бизнес не найден");
    }

    const amount = TARIFF_PRICE_STARS[tariff];

    // grammY mirrors the Bot API's positional signature here rather than an options object;
    // subscription_period (and other less common fields) go in the trailing "other" object.
    return withTimeout(
      this.botService.bot.api.createInvoiceLink(
        "Kbot Pro",
        `Подписка Pro для «${business.name}» — $5/мес, 30 дней, автопродление через Telegram Stars.`,
        encodeSubscriptionPayload({ businessId, tariff }),
        "", // provider_token: unused for Stars (XTR) — payment is settled entirely inside Telegram
        "XTR",
        [{ label: "Kbot Pro — $5/мес (30 дней)", amount }],
        { subscription_period: SUBSCRIPTION_PERIOD_SECONDS },
      ),
      8_000,
      "createInvoiceLink",
    );
  }
}
