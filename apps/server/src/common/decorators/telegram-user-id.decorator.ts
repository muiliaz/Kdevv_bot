import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { AuthenticatedRequest } from "../guards/telegram-auth.guard";

export const TelegramUserId = createParamDecorator((_: unknown, ctx: ExecutionContext): bigint => {
  const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  return request.telegramUserId;
});
