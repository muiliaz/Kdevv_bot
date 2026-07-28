import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Request } from "express";
import { verifyTelegramInitData } from "../telegram-init-data.util";

export interface AuthenticatedRequest extends Request {
  telegramUserId: bigint;
  startParam?: string;
}

/**
 * Validates the `X-Telegram-Init-Data` header sent by the Mini App on every
 * request. There is no separate login/session — the Telegram user id from
 * the signed initData IS the identity, for both clients and business owners.
 */
@Injectable()
export class TelegramAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const initData = request.header("x-telegram-init-data");
    if (!initData) {
      throw new UnauthorizedException("Missing X-Telegram-Init-Data header");
    }

    const botToken = this.config.getOrThrow<string>("BOT_TOKEN");
    try {
      const parsed = verifyTelegramInitData(initData, botToken);
      request.telegramUserId = BigInt(parsed.user.id);
      request.startParam = parsed.startParam;
      return true;
    } catch (err) {
      throw new UnauthorizedException(
        `Invalid Telegram initData: ${err instanceof Error ? err.message : "unknown error"}`,
      );
    }
  }
}
