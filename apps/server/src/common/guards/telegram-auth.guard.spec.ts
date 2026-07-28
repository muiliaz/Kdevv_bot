import { createHmac } from "crypto";
import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { TelegramAuthGuard, AuthenticatedRequest } from "./telegram-auth.guard";

const BOT_TOKEN = "123456:test-token";

function buildInitData(fields: Record<string, string>, botToken = BOT_TOKEN): string {
  const dataCheckString = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  return new URLSearchParams({ ...fields, hash }).toString();
}

function contextWithHeader(header: string | undefined) {
  const request: Partial<AuthenticatedRequest> = {
    header: jest.fn().mockReturnValue(header) as any,
  };

  return {
    context: {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext,
    request,
  };
}

describe("TelegramAuthGuard", () => {
  const config = { getOrThrow: jest.fn().mockReturnValue(BOT_TOKEN) };
  const guard = new TelegramAuthGuard(config as any);

  it("rejects requests with no X-Telegram-Init-Data header", () => {
    const { context } = contextWithHeader(undefined);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it("rejects an invalid/tampered initData signature", () => {
    const { context } = contextWithHeader(buildInitData({}, "wrong-token"));

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it("accepts valid initData and attaches telegramUserId + startParam to the request", () => {
    const initData = buildInitData({
      auth_date: String(Math.floor(Date.now() / 1000)),
      user: JSON.stringify({ id: 42, first_name: "Аня" }),
      start_param: "demo-salon",
    });
    const { context, request } = contextWithHeader(initData);

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(request.telegramUserId).toBe(42n);
    expect(request.startParam).toBe("demo-salon");
  });
});
