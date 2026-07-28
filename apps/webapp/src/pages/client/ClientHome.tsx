import { useState } from "react";
import { useMyClientBusinesses } from "../../api/hooks";
import SkeletonList from "../../components/Skeleton";
import Icon from "../../components/Icon";
import ClientApp from "./ClientApp";

export default function ClientHome({ onBack }: { onBack: () => void }) {
  const { data: businesses, isLoading } = useMyClientBusinesses();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  if (selectedSlug) {
    return <ClientApp slug={selectedSlug} />;
  }

  return (
    <div className="screen">
      <button className="calendar-nav-btn" onClick={onBack} aria-label="Назад" style={{ marginBottom: 14 }}>
        <Icon name="chevron-left" size={18} />
      </button>
      <div className="title">Ваши записи</div>

      {isLoading && <SkeletonList count={2} />}

      {!isLoading && (!businesses || businesses.length === 0) && (
        <div className="empty-state">
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔗</div>
          У вас пока нет записей ни в одном бизнесе. Чтобы записаться, перейдите по ссылке, которую вам пришлёт бизнес.
        </div>
      )}

      {businesses?.map((b) => (
        <div key={b.id} className="card clickable" onClick={() => setSelectedSlug(b.slug)}>
          <div className="card-title">{b.name}</div>
        </div>
      ))}
    </div>
  );
}
