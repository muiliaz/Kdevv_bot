import { useState, type ReactNode } from "react";
import type { BusinessDto } from "@kbot/shared";
import Icon from "../../components/Icon";
import ClientLinkCard from "../../components/ClientLinkCard";
import BookingsPage from "./BookingsPage";
import ServicesPage from "./ServicesPage";
import SchedulePage from "./SchedulePage";
import SubscriptionPage from "./SubscriptionPage";

type Tab = "bookings" | "services" | "schedule" | "subscription";

export default function AdminApp({ business, switcher }: { business: BusinessDto; switcher?: ReactNode }) {
  const [tab, setTab] = useState<Tab>("bookings");

  return (
    <div className="screen">
      <div className="title">{business.name}</div>
      {switcher && <div style={{ marginBottom: 12 }}>{switcher}</div>}

      {tab === "bookings" && <ClientLinkCard slug={business.slug} />}

      {tab === "bookings" && <BookingsPage businessId={business.id} timezone={business.timezone} />}
      {tab === "services" && <ServicesPage businessId={business.id} />}
      {tab === "schedule" && <SchedulePage business={business} />}
      {tab === "subscription" && <SubscriptionPage business={business} />}

      <div className="tabs">
        <button className={`tab${tab === "bookings" ? " active" : ""}`} onClick={() => setTab("bookings")}>
          <Icon name="calendar" size={18} />
          Записи
        </button>
        <button className={`tab${tab === "services" ? " active" : ""}`} onClick={() => setTab("services")}>
          <Icon name="list" size={18} />
          Услуги
        </button>
        <button className={`tab${tab === "schedule" ? " active" : ""}`} onClick={() => setTab("schedule")}>
          <Icon name="clock" size={18} />
          Расписание
        </button>
        <button className={`tab${tab === "subscription" ? " active" : ""}`} onClick={() => setTab("subscription")}>
          <Icon name="star" size={18} />
          Подписка
        </button>
      </div>
    </div>
  );
}
