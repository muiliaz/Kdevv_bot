export interface RequestedContact {
  status: "sent";
  response: string;
  responseUnsafe: {
    auth_date: string;
    contact: { first_name: string; last_name?: string; phone_number: string; user_id: number };
    hash: string;
  };
}

export type ContactRequestResult = RequestedContact | { status: "cancelled" };

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    start_param?: string;
    user?: { id: number; first_name: string; last_name?: string; username?: string };
  };
  colorScheme: "light" | "dark";
  themeParams: Record<string, string>;
  ready(): void;
  expand(): void;
  close(): void;
  MainButton: {
    text: string;
    show(): void;
    hide(): void;
    setText(text: string): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
    setParams(params: { is_active?: boolean; is_visible?: boolean }): void;
  };
  BackButton: {
    show(): void;
    hide(): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
  };
  HapticFeedback?: {
    notificationOccurred(type: "error" | "success" | "warning"): void;
    impactOccurred(style: "light" | "medium" | "heavy"): void;
  };
  showAlert(message: string): void;
  showConfirm(message: string, callback: (confirmed: boolean) => void): void;
  openInvoice(url: string, callback: (status: "paid" | "cancelled" | "failed" | "pending") => void): void;
  requestContact(callback: (success: boolean, info: ContactRequestResult) => void): void;
  openTelegramLink(url: string): void;
  /** Opens an arbitrary external URL (e.g. Google's OAuth consent screen) in the system browser. */
  openLink(url: string): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

/**
 * The Mini App is always opened inside Telegram, where telegram-web-app.js
 * (loaded in index.html) injects window.Telegram.WebApp. The mock below only
 * kicks in for `npm run dev` in a plain browser tab during UI work.
 */
function createMockWebApp(): TelegramWebApp {
  const params = new URLSearchParams(window.location.search);
  return {
    initData: params.get("mockInitData") ?? "",
    initDataUnsafe: {
      start_param: params.get("start_param") ?? undefined,
      user: { id: 1, first_name: "Dev" },
    },
    colorScheme: "light",
    themeParams: {},
    ready() {},
    expand() {},
    close() {},
    MainButton: {
      text: "",
      show() {},
      hide() {},
      setText() {},
      onClick() {},
      offClick() {},
      setParams() {},
    },
    BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
    showAlert(message: string) {
      window.alert(message);
    },
    showConfirm(message: string, callback: (confirmed: boolean) => void) {
      callback(window.confirm(message));
    },
    openInvoice(_url: string, callback) {
      window.alert("Оплата доступна только внутри Telegram");
      callback("failed");
    },
    requestContact(callback) {
      window.alert("Доступно только внутри Telegram");
      callback(false, { status: "cancelled" });
    },
    openTelegramLink(url: string) {
      window.open(url, "_blank");
    },
    openLink(url: string) {
      window.open(url, "_blank");
    },
  };
}

export const webApp: TelegramWebApp = window.Telegram?.WebApp ?? createMockWebApp();

export function getStartParam(): string | undefined {
  return webApp.initDataUnsafe.start_param;
}
