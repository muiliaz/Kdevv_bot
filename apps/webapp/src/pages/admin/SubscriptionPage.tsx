import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { BusinessDto } from "@kbot/shared";
import { useCreateSubscriptionInvoice, useDisconnectGoogleCalendar, useGoogleCalendarConnectUrl, useGoogleCalendarStatus } from "../../api/hooks";
import { ApiError } from "../../api/client";
import { webApp } from "../../telegram/webApp";
import Icon from "../../components/Icon";
import SuccessCheck from "../../components/SuccessCheck";
import PrivacyPolicy from "../PrivacyPolicy";

function GoogleCalendarCard({ businessId }: { businessId: string }) {
  const { data: status, isLoading } = useGoogleCalendarStatus(businessId);
  const connectUrl = useGoogleCalendarConnectUrl(businessId);
  const disconnect = useDisconnectGoogleCalendar(businessId);
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    setError(null);
    try {
      const { url } = await connectUrl.mutateAsync();
      webApp.openLink(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось открыть окно авторизации Google");
    }
  }

  async function disconnectCalendar() {
    setError(null);
    try {
      await disconnect.mutateAsync();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось отключить календарь");
    }
  }

  if (isLoading) return null;

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="card-row">
        <div className="icon-avatar">
          <Icon name="calendar" size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <div className="card-title">Google Calendar</div>
          <div className="card-meta">
            {status?.connected ? "Подключен — брони синхронизируются автоматически" : "Не подключен"}
          </div>
        </div>
      </div>
      {error && <div style={{ color: "#d33", marginTop: 8, fontWeight: 600 }}>{error}</div>}
      {status?.connected ? (
        <button className="button secondary" onClick={disconnectCalendar} disabled={disconnect.isPending} style={{ marginTop: 12 }}>
          {disconnect.isPending ? "Отключаем..." : "Отключить"}
        </button>
      ) : (
        <button className="button" onClick={connect} disabled={connectUrl.isPending} style={{ marginTop: 12 }}>
          {connectUrl.isPending ? "Открываем..." : "Подключить Google Calendar"}
        </button>
      )}
    </div>
  );
}

const TARIFF_LABELS: Record<string, string> = { basic: "Basic", pro: "Pro", enterprise: "Enterprise" };
const STATUS_LABELS: Record<string, string> = {
  trialing: "Пробный период",
  active: "Активна",
  past_due: "Просрочена",
  canceled: "Отменена",
};

export default function SubscriptionPage({ business }: { business: BusinessDto }) {
  const qc = useQueryClient();
  const createInvoice = useCreateSubscriptionInvoice(business.id);
  const [paying, setPaying] = useState(false);
  const [justPaid, setJustPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const expiresAt = new Date(business.subscriptionExpiresAt);
  const daysLeft = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000));
  const isPro = business.tariff !== "basic";

  async function upgrade() {
    setError(null);
    setPaying(true);
    try {
      const { url } = await createInvoice.mutateAsync("pro");
      webApp.openInvoice(url, (status) => {
        setPaying(false);
        if (status === "paid") {
          webApp.HapticFeedback?.notificationOccurred("success");
          qc.invalidateQueries({ queryKey: ["business", "mine"] });
          setJustPaid(true);
          setTimeout(() => setJustPaid(false), 2400);
        } else if (status === "failed") {
          setError("Платёж не прошёл, попробуйте ещё раз");
        }
      });
    } catch (err) {
      setPaying(false);
      setError(err instanceof ApiError ? err.message : "Не удалось создать счёт на оплату");
    }
  }

  if (showPrivacy) {
    return <PrivacyPolicy onBack={() => setShowPrivacy(false)} />;
  }

  if (justPaid) {
    return (
      <div className="success-screen">
        <SuccessCheck size={72} />
        <div className="title" style={{ marginTop: 16, marginBottom: 4 }}>
          Оплата прошла!
        </div>
        <div className="subtitle">Добро пожаловать в Kbot Pro 🎉</div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-row">
          <div className="icon-avatar">
            <Icon name="star" size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="card-title">
              Тариф: {TARIFF_LABELS[business.tariff] ?? business.tariff}{" "}
              {isPro && <span className="badge pro">PRO</span>}
            </div>
            <div className="card-meta">Статус: {STATUS_LABELS[business.subscriptionStatus] ?? business.subscriptionStatus}</div>
            <div className="card-meta">
              {daysLeft > 0 ? `Действует ещё ${daysLeft} дн.` : "Срок истёк"} (до {expiresAt.toLocaleDateString("ru-RU")})
            </div>
          </div>
        </div>
      </div>

      {!isPro && (
        <div className="pro-card">
          <div className="pro-card-title">
            <Icon name="star" size={20} />
            Kbot Pro
          </div>
          <div className="pro-card-price">
            $5<span> / мес</span>
          </div>
          <div className="card-meta">
            Оплата в Telegram Stars (≈350 ⭐). Синхронизация с Google Calendar и более гибкие настройки слотов.
            Автопродление раз в 30 дней — отменить можно в любой момент в настройках Telegram.
          </div>
          {error && <div style={{ color: "#ffe5e5", marginTop: 12, fontWeight: 600 }}>{error}</div>}
          <button className="button" onClick={upgrade} disabled={paying}>
            {paying ? "Открываем оплату..." : "Оформить Pro"}
          </button>
        </div>
      )}

      {isPro && (
        <>
          <div className="empty-state">Спасибо, что пользуетесь Kbot Pro 🎉</div>
          <GoogleCalendarCard businessId={business.id} />
        </>
      )}

      <div style={{ textAlign: "center", marginTop: 16 }}>
        <button className="link-text" onClick={() => setShowPrivacy(true)}>
          Политика конфиденциальности
        </button>
      </div>
    </div>
  );
}
