import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "../business/business.service";
import { PrismaService } from "../prisma/prisma.service";
import { encodeOAuthState } from "./oauth-state";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";

/** Owner-facing endpoints, gated by the normal Telegram initData auth. The actual
 * OAuth redirect target is CalendarIntegrationCallbackController — a separate,
 * unguarded controller, since Google's redirect back can't carry that header. */
@Controller("calendar-integration")
@UseGuards(TelegramAuthGuard)
export class CalendarIntegrationController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Get(":businessId/google/connect-url")
  async getConnectUrl(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    await this.businessService.assertMember(businessId, telegramUserId);

    const state = encodeOAuthState(businessId, this.config.getOrThrow<string>("BOT_TOKEN"));
    const params = new URLSearchParams({
      client_id: this.config.getOrThrow<string>("GOOGLE_CLIENT_ID"),
      redirect_uri: this.config.getOrThrow<string>("GOOGLE_OAUTH_REDIRECT_URL"),
      response_type: "code",
      scope: GOOGLE_CALENDAR_SCOPE,
      access_type: "offline",
      // Forces Google to re-issue a refresh_token even for an owner reconnecting
      // after a previous disconnect — without it, a repeat consent returns none.
      prompt: "consent",
      state,
    });

    return { url: `${GOOGLE_AUTH_URL}?${params.toString()}` };
  }

  @Post(":businessId/google/disconnect")
  async disconnect(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    await this.businessService.assertMember(businessId, telegramUserId);
    await this.prisma.calendarIntegration.updateMany({
      where: { businessId, provider: "google" },
      data: { syncEnabled: false, accessToken: null, refreshToken: null, accessTokenExpiresAt: null },
    });
    return { ok: true };
  }

  @Get(":businessId/google/status")
  async getStatus(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    await this.businessService.assertMember(businessId, telegramUserId);
    const integration = await this.prisma.calendarIntegration.findFirst({
      where: { businessId, provider: "google", syncEnabled: true },
      select: { id: true },
    });
    return { connected: integration !== null };
  }
}
