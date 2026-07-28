import { createHmac } from "crypto";

export interface TelegramWebAppUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
}

export interface ParsedInitData {
  user: TelegramWebAppUser;
  startParam?: string;
  authDate: number;
}

const MAX_INIT_DATA_AGE_SECONDS = 24 * 60 * 60;

/**
 * Validates Telegram WebApp initData per the algorithm from
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Throws if the signature is invalid, expired, or malformed.
 */
export function verifyTelegramInitData(initData: string, botToken: string): ParsedInitData {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) {
    throw new Error("Missing hash in initData");
  }
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const computedHash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  if (computedHash !== hash) {
    throw new Error("Invalid initData signature");
  }

  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > MAX_INIT_DATA_AGE_SECONDS) {
    throw new Error("initData expired");
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    throw new Error("Missing user in initData");
  }
  const parsedUser = JSON.parse(userRaw);

  return {
    user: {
      id: parsedUser.id,
      firstName: parsedUser.first_name,
      lastName: parsedUser.last_name,
      username: parsedUser.username,
    },
    startParam: params.get("start_param") ?? undefined,
    authDate,
  };
}
