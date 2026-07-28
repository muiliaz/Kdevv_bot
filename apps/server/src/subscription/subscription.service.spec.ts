import { BadRequestException } from "@nestjs/common";
import { SubscriptionService } from "./subscription.service";
import { encodeSubscriptionPayload } from "./subscription-payload";

const BUSINESS = { id: "biz-1", name: "Винстон" };

function createService(overrides: { business?: unknown; createInvoiceLink?: jest.Mock } = {}) {
  const botService = {
    bot: {
      api: {
        createInvoiceLink: overrides.createInvoiceLink ?? jest.fn().mockResolvedValue("https://t.me/invoice/abc"),
      },
    },
  };

  const prisma = {
    business: {
      findUnique: jest.fn().mockResolvedValue(overrides.business === undefined ? BUSINESS : overrides.business),
    },
  };

  const service = new SubscriptionService(botService as any, prisma as any);
  return { service, botService, prisma };
}

describe("SubscriptionService", () => {
  it("rejects when the business does not exist", async () => {
    const { service, botService } = createService({ business: null });

    await expect(service.createUpgradeInvoiceLink("biz-1", "pro")).rejects.toThrow(BadRequestException);
    expect(botService.bot.api.createInvoiceLink).not.toHaveBeenCalled();
  });

  it("creates an XTR invoice link with the fixed Telegram subscription period", async () => {
    const { service, botService } = createService();

    const link = await service.createUpgradeInvoiceLink("biz-1", "pro");

    expect(link).toBe("https://t.me/invoice/abc");
    expect(botService.bot.api.createInvoiceLink).toHaveBeenCalledWith(
      "Kbot Pro",
      expect.any(String),
      encodeSubscriptionPayload({ businessId: "biz-1", tariff: "pro" }),
      "",
      "XTR",
      [{ label: expect.any(String), amount: 350 }],
      { subscription_period: 2_592_000 },
    );
  });

  it("fails fast instead of hanging when Telegram never responds", async () => {
    jest.useFakeTimers();
    const createInvoiceLink = jest.fn().mockReturnValue(new Promise(() => {}));
    const { service } = createService({ createInvoiceLink });

    const result = service.createUpgradeInvoiceLink("biz-1", "pro");
    const assertion = expect(result).rejects.toThrow("createInvoiceLink timed out after 8000ms");
    await jest.advanceTimersByTimeAsync(8_000);
    await assertion;

    jest.useRealTimers();
  });
});
