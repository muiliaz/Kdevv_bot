import { decodeOAuthState, encodeOAuthState } from "./oauth-state";

const SECRET = "test-secret";

describe("OAuth state", () => {
  it("round-trips the businessId", () => {
    const state = encodeOAuthState("biz-1", SECRET);

    expect(decodeOAuthState(state, SECRET)).toBe("biz-1");
  });

  it("rejects a state signed with a different secret", () => {
    const state = encodeOAuthState("biz-1", "other-secret");

    expect(() => decodeOAuthState(state, SECRET)).toThrow("Invalid OAuth state signature");
  });

  it("rejects a tampered payload", () => {
    const state = encodeOAuthState("biz-1", SECRET);
    const [, signature] = state.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ businessId: "biz-2", expiresAt: Date.now() + 60_000 })).toString(
      "base64url",
    );

    expect(() => decodeOAuthState(`${forgedPayload}.${signature}`, SECRET)).toThrow("Invalid OAuth state signature");
  });

  it("rejects an expired state", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const state = encodeOAuthState("biz-1", SECRET);

    jest.setSystemTime(new Date("2026-01-01T00:11:00.000Z"));
    expect(() => decodeOAuthState(state, SECRET)).toThrow("OAuth state expired");

    jest.useRealTimers();
  });

  it("rejects a malformed state string", () => {
    expect(() => decodeOAuthState("not-a-valid-state", SECRET)).toThrow("Malformed OAuth state");
  });
});
