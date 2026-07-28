/**
 * Encoded into the invoice's `payload` field and echoed back by Telegram in
 * `successful_payment.invoice_payload` — the only way to tie a Stars payment
 * back to which business/tariff it was for (payments aren't tied to the Mini
 * App session that started them).
 */
export interface SubscriptionInvoicePayload {
  businessId: string;
  tariff: "pro";
}

export function encodeSubscriptionPayload(payload: SubscriptionInvoicePayload): string {
  return JSON.stringify(payload);
}

export function decodeSubscriptionPayload(raw: string): SubscriptionInvoicePayload | null {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.businessId === "string" && parsed.tariff === "pro") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
