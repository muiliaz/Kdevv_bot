import { useState } from "react";
import { useBusinessBySlug } from "../../api/hooks";
import Spinner from "../../components/Spinner";
import Icon from "../../components/Icon";
import ClientBookingFlow from "./ClientBookingFlow";
import MyBookingsPage from "./MyBookingsPage";

type Tab = "book" | "mine";

export default function ClientApp({ slug }: { slug: string }) {
  const { data: business, isLoading, isError } = useBusinessBySlug(slug);
  const [tab, setTab] = useState<Tab>("book");

  if (isLoading) return <Spinner />;
  if (isError || !business) {
    return <div className="screen empty-state">Бизнес не найден. Проверьте ссылку, по которой вы перешли.</div>;
  }

  return (
    <div className="screen">
      <div className="title">{business.name}</div>

      {tab === "book" && <ClientBookingFlow business={business} />}
      {tab === "mine" && <MyBookingsPage business={business} />}

      <div className="tabs">
        <button className={`tab${tab === "book" ? " active" : ""}`} onClick={() => setTab("book")}>
          <Icon name="calendar" size={18} />
          Записаться
        </button>
        <button className={`tab${tab === "mine" ? " active" : ""}`} onClick={() => setTab("mine")}>
          <Icon name="list" size={18} />
          Мои записи
        </button>
      </div>
    </div>
  );
}
