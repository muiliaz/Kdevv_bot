import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Bot, Context } from "grammy";
import type { Update } from "grammy/types";
import { DomainEventType, Tariff, SubscriptionStatus } from "@kbot/shared";
import { PrismaService } from "../prisma/prisma.service";
import { DomainEventsService } from "../automation/domain-events.service";
import { decodeSubscriptionPayload } from "../subscription/subscription-payload";
import { withTimeout } from "../common/with-timeout";

const SUBSCRIPTION_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
const TELEGRAM_INIT_TIMEOUT_MS = 10_000;

@Injectable()
export class BotService implements OnModuleInit {
  private readonly logger = new Logger(BotService.name);
  readonly bot: Bot;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly domainEvents: DomainEventsService,
  ) {
    this.bot = new Bot(this.config.getOrThrow<string>("BOT_TOKEN"));
    this.registerHandlers();
  }

  async onModuleInit() {
    // Talking to the Telegram API requires a real BOT_TOKEN and network access. Failures here
    // must not prevent the REST API from booting — e.g. during local frontend-only work with a
    // placeholder token, or if Telegram is briefly unreachable in production.
    try {
      await withTimeout(this.bot.init(), TELEGRAM_INIT_TIMEOUT_MS, "bot.init()");

      const webAppUrl = this.config.getOrThrow<string>("WEBAPP_URL");
      await withTimeout(
        this.bot.api.setChatMenuButton({
          menu_button: { type: "web_app", text: "Открыть приложение", web_app: { url: webAppUrl } },
        }),
        TELEGRAM_INIT_TIMEOUT_MS,
        "setChatMenuButton",
      );

      const webhookUrl = this.config.get<string>("BOT_WEBHOOK_URL");
      if (webhookUrl) {
        const secretToken = this.config.get<string>("BOT_WEBHOOK_SECRET");
        await withTimeout(
          this.bot.api.setWebhook(webhookUrl, secretToken ? { secret_token: secretToken } : undefined),
          TELEGRAM_INIT_TIMEOUT_MS,
          "setWebhook",
        );
        this.logger.log(`Webhook set to ${webhookUrl}`);
      } else {
        this.logger.warn("BOT_WEBHOOK_URL is not set — bot will not receive updates until it is configured");
      }
    } catch (err) {
      this.logger.error(
        `Failed to initialize the Telegram bot (check BOT_TOKEN, or Telegram may be unreachable) — REST API will still start: ${err instanceof Error ? err.message : err}`,
      );
    }
  }

  async handleUpdate(update: Update) {
    await this.bot.handleUpdate(update);
  }

  private registerHandlers() {
    this.bot.command("start", async (ctx) => {
      await ctx.reply(
        [
          "Добро пожаловать в KBot 👋",
          "",
          "Если вы владелец бизнеса — нажмите на кнопку меню рядом с полем ввода, чтобы открыть приложение и зарегистрировать свой бизнес.",
          "Если вы клиент — перейдите по ссылке, которую вам прислал бизнес, чтобы записаться.",
        ].join("\n"),
      );
    });

    // Stars payments: Telegram asks the bot to confirm the item is still available
    // within 10s before charging the user. We have nothing to reserve/oversell, so always approve.
    this.bot.on("pre_checkout_query", async (ctx) => {
      await ctx.answerPreCheckoutQuery(true);
    });

    this.bot.on("message:successful_payment", async (ctx) => {
      await this.handleSuccessfulPayment(ctx);
    });
  }

  private async handleSuccessfulPayment(ctx: Context) {
    const payment = ctx.message!.successful_payment!;
    const decoded = decodeSubscriptionPayload(payment.invoice_payload);
    if (!decoded) {
      this.logger.warn(`Received successful_payment with unrecognized payload: ${payment.invoice_payload}`);
      return;
    }

    const expiresAt = payment.subscription_expiration_date
      ? new Date(payment.subscription_expiration_date * 1000)
      : new Date(Date.now() + SUBSCRIPTION_PERIOD_MS);

    const business = await this.prisma.business.update({
      where: { id: decoded.businessId },
      data: {
        tariff: Tariff.PRO,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        subscriptionExpiresAt: expiresAt,
      },
    });

    await this.domainEvents.emit(decoded.businessId, DomainEventType.SUBSCRIPTION_ACTIVATED, {
      tariff: decoded.tariff,
      chargeId: payment.telegram_payment_charge_id,
      expiresAt: expiresAt.toISOString(),
    });

    try {
      await withTimeout(
        this.bot.api.sendMessage(
          ctx.from!.id,
          [
            `✅ Подписка Pro для «${business.name}» активирована.`,
            `Действует до ${expiresAt.toLocaleDateString("ru-RU")}, дальше продлится автоматически через Telegram Stars.`,
          ].join("\n"),
        ),
        5_000,
        "sendMessage(payment confirmation)",
      );
    } catch (err) {
      this.logger.warn(`Failed to send payment confirmation: ${err instanceof Error ? err.message : err}`);
    }
  }
}
