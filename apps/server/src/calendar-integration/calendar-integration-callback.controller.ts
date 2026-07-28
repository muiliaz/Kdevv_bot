import { Controller, Get, Logger, Query, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Response } from "express";
import { BotService } from "../bot/bot.service";
import { PrismaService } from "../prisma/prisma.service";
import { withTimeout } from "../common/with-timeout";
import { decodeOAuthState } from "./oauth-state";

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const REQUEST_TIMEOUT_MS = 8_000;

/**
 * Google redirects the owner's browser here after consent — no X-Telegram-Init-Data
 * is available on a top-level navigation, so this controller is intentionally
 * unguarded and excluded from the /api prefix (see main.ts), same as /bot/webhook.
 * `state` (see oauth-state.ts) is what ties the request back to a specific business.
 *
 * This lands in the *system* browser (webApp.openLink always leaves the Telegram
 * WebView — there is no way back into the same Mini App session), so instead of
 * redirecting into the Mini App — which would load unauthenticated, with no
 * initData — it renders a tiny confirmation page telling the owner to reopen
 * Telegram and launch the Mini App again from the menu button.
 */
@Controller("calendar-integration/google")
export class CalendarIntegrationCallbackController {
  private readonly logger = new Logger(CalendarIntegrationCallbackController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly botService: BotService,
  ) {}

  @Get("callback")
  async callback(
    @Res() res: Response,
    @Query("code") code?: string,
    @Query("state") state?: string,
    @Query("error") error?: string,
  ) {
    if (error || !code || !state) {
      return this.renderResult(res, false);
    }

    let businessId: string;
    try {
      businessId = decodeOAuthState(state, this.config.getOrThrow<string>("BOT_TOKEN"));
    } catch (err) {
      this.logger.warn(`Rejected Google OAuth callback: ${err instanceof Error ? err.message : err}`);
      return this.renderResult(res, false);
    }

    try {
      const response = await withTimeout(
        fetch(TOKEN_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: this.config.getOrThrow<string>("GOOGLE_CLIENT_ID"),
            client_secret: this.config.getOrThrow<string>("GOOGLE_CLIENT_SECRET"),
            redirect_uri: this.config.getOrThrow<string>("GOOGLE_OAUTH_REDIRECT_URL"),
            grant_type: "authorization_code",
          }),
        }),
        REQUEST_TIMEOUT_MS,
        "google token exchange",
      );
      if (!response.ok) {
        throw new Error(`token exchange responded with ${response.status}`);
      }

      const data = (await response.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in: number;
      };
      if (!data.refresh_token) {
        // Google only issues a refresh_token on first-ever consent (or when prompt=consent
        // is forced, which the connect-url endpoint always does) — without one we could not
        // renew access later, so refuse to save an integration we can't keep alive.
        throw new Error("Google did not return a refresh_token");
      }

      await this.prisma.calendarIntegration.upsert({
        where: { businessId_provider: { businessId, provider: "google" } },
        create: {
          businessId,
          provider: "google",
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          accessTokenExpiresAt: new Date(Date.now() + data.expires_in * 1000),
          externalCalendarId: "primary",
          syncEnabled: true,
        },
        update: {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          accessTokenExpiresAt: new Date(Date.now() + data.expires_in * 1000),
          syncEnabled: true,
        },
      });

      return this.renderResult(res, true);
    } catch (err) {
      this.logger.warn(`Google OAuth token exchange failed for business ${businessId}: ${err instanceof Error ? err.message : err}`);
      return this.renderResult(res, false);
    }
  }

  private renderResult(res: Response, ok: boolean) {
    let botLink = "";
    try {
      botLink = `https://t.me/${this.botService.bot.botInfo.username}`;
    } catch {
      // bot.init() hasn't completed (e.g. BOT_TOKEN unreachable at startup) — still show the
      // message, just without a one-tap link back.
    }

    const title = ok ? "Google Calendar подключен" : "Не удалось подключить Google Calendar";
    const message = ok
      ? "Готово! Вернитесь в Telegram и откройте приложение заново, чтобы продолжить."
      : "Что-то пошло не так. Вернитесь в Telegram и попробуйте подключить календарь ещё раз.";

    res.status(ok ? 200 : 400).send(`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f0f2f5; margin: 0; padding: 24px; display: flex; min-height: 100vh; align-items: center; justify-content: center; }
  .card { background: #fff; border-radius: 16px; padding: 32px 24px; max-width: 360px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .icon { font-size: 40px; margin-bottom: 12px; }
  h1 { font-size: 18px; margin: 0 0 8px; color: #111; }
  p { font-size: 14px; color: #555; line-height: 1.5; margin: 0 0 20px; }
  a.button { display: inline-block; background: #2481cc; color: #fff; text-decoration: none; padding: 10px 20px; border-radius: 10px; font-weight: 600; font-size: 14px; }
</style>
</head>
<body>
  <div class="card">
    <div class="icon">${ok ? "✅" : "⚠️"}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    ${botLink ? `<a class="button" href="${botLink}">Открыть Telegram</a>` : ""}
  </div>
</body>
</html>`);
  }
}
