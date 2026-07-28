import { createHmac } from "crypto";
import { verifyTelegramInitData } from "./telegram-init-data.util";

const BOT_TOKEN = "123456:test-token";

/**
 * Builds a signed initData string the same way Telegram does, independently
 * of the code under test — https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
function buildInitData(fields: Record<string, string>, botToken = BOT_TOKEN): string {
  const dataCheckString = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const params = new URLSearchParams({ ...fields, hash });
  return params.toString();
}

function validFields(overrides: Record<string, string> = {}) {
  return {
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: 42, first_name: "Аня", username: "anya" }),
    ...overrides,
  };
}

describe("verifyTelegramInitData", () => {
  it("parses a validly signed payload", () => {
    const initData = buildInitData(validFields({ start_param: "demo-salon" }));

    const parsed = verifyTelegramInitData(initData, BOT_TOKEN);

    expect(parsed.user).toEqual({ id: 42, firstName: "Аня", lastName: undefined, username: "anya" });
    expect(parsed.startParam).toBe("demo-salon");
  });

  it("throws when the hash is missing", () => {
    const params = new URLSearchParams(validFields());

    expect(() => verifyTelegramInitData(params.toString(), BOT_TOKEN)).toThrow("Missing hash in initData");
  });

  it("throws when the payload was signed with a different bot token", () => {
    const initData = buildInitData(validFields(), "other-token");

    expect(() => verifyTelegramInitData(initData, BOT_TOKEN)).toThrow("Invalid initData signature");
  });

  it("throws when a field was tampered with after signing", () => {
    const fields = validFields();
    const initData = buildInitData(fields);
    const tamperedUser = JSON.stringify({ id: 99, first_name: "Аня", username: "anya" });
    const tampered = initData.replace(encodeURIComponent(fields.user), encodeURIComponent(tamperedUser));

    expect(() => verifyTelegramInitData(tampered, BOT_TOKEN)).toThrow("Invalid initData signature");
  });

  it("throws when auth_date is older than 24 hours", () => {
    const staleAuthDate = String(Math.floor(Date.now() / 1000) - 25 * 60 * 60);
    const initData = buildInitData(validFields({ auth_date: staleAuthDate }));

    expect(() => verifyTelegramInitData(initData, BOT_TOKEN)).toThrow("initData expired");
  });

  it("throws when the user field is missing", () => {
    const initData = buildInitData({ auth_date: String(Math.floor(Date.now() / 1000)) });

    expect(() => verifyTelegramInitData(initData, BOT_TOKEN)).toThrow("Missing user in initData");
  });
});
