import type { BusinessDto } from "@kbot/shared";
import { useCancelMyBooking, useMyBookings } from "../../api/hooks";
import SkeletonList from "../../components/Skeleton";
import Icon from "../../components/Icon";
import { webApp } from "../../telegram/webApp";
import { formatDateTime } from "../admin/adminDateUtils";

export default function MyBookingsPage({ business }: { business: BusinessDto }) {
  const { data: bookings, isLoading } = useMyBookings(business.id);
  const cancelBooking = useCancelMyBooking(business.id);

  if (isLoading) return <SkeletonList count={2} />;

  if (!bookings || bookings.length === 0) {
    return (
      <div className="empty-state">
        <div style={{ fontSize: 32, marginBottom: 8 }}>🗓️</div>
        Пока нет активных записей в «{business.name}»
      </div>
    );
  }

  return (
    <div>
      {bookings.map((b) => (
        <div className="card" key={b.id}>
          <div className="card-row" style={{ marginBottom: 10 }}>
            <div className="icon-avatar">
              <Icon name="calendar" size={20} />
            </div>
            <div>
              <div className="card-title">{b.service.name}</div>
              <div className="card-meta">{formatDateTime(b.startAt, business.timezone)}</div>
            </div>
          </div>
          <button
            className="button danger"
            style={{ marginTop: 10 }}
            onClick={() => {
              webApp.showConfirm("Отменить эту запись?", (confirmed) => {
                if (confirmed) cancelBooking.mutate(b.id);
              });
            }}
          >
            Отменить запись
          </button>
        </div>
      ))}
    </div>
  );
}
