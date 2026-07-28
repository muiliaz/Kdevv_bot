import { useEffect, useMemo, useState } from "react";
import type { BookingDto } from "@kbot/shared";
import { useBookingsInRange, useCancelBooking, useRescheduleBooking } from "../../api/hooks";
import Spinner from "../../components/Spinner";
import Icon from "../../components/Icon";
import MonthSwiper from "../../components/MonthSwiper";
import { buildMonthGrid, currentMonth, dayOfMonth } from "../client/dateUtils";
import { dateKeyInTimezone, formatDayHeading, formatTimeShort, todayKeyInTimezone } from "./adminDateUtils";
import { webApp } from "../../telegram/webApp";
import AddBookingSheet from "./AddBookingSheet";
import ReschedulePicker from "./ReschedulePicker";

function monthRange(month: string): { from: Date; to: Date } {
  const [y, m] = month.split("-").map(Number);
  const from = new Date(y, m - 1, 1);
  from.setDate(from.getDate() - 1);
  const to = new Date(y, m, 1);
  to.setDate(to.getDate() + 1);
  return { from, to };
}

export default function BookingsPage({ businessId, timezone }: { businessId: string; timezone: string }) {
  const today = useMemo(() => todayKeyInTimezone(timezone), [timezone]);
  const [month, setMonth] = useState(currentMonth);
  const [selectedDate, setSelectedDate] = useState(today);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const { from, to } = monthRange(month);
  const { data: bookings, isLoading } = useBookingsInRange(businessId, from.toISOString(), to.toISOString());
  const cancelBooking = useCancelBooking(businessId);
  const rescheduleBooking = useRescheduleBooking(businessId);
  const [rescheduling, setRescheduling] = useState<BookingDto | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2100);
    return () => clearTimeout(t);
  }, [toast]);

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, BookingDto[]>();
    for (const b of bookings ?? []) {
      if (b.status !== "confirmed") continue;
      const key = dateKeyInTimezone(b.startAt, timezone);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(b);
    }
    return map;
  }, [bookings, timezone]);

  function jumpToToday() {
    setMonth(today.slice(0, 7));
    setSelectedDate(today);
  }

  const dayBookings = bookingsByDay.get(selectedDate) ?? [];
  const todayCount = bookingsByDay.get(today)?.length ?? 0;
  const isOnToday = selectedDate === today;

  return (
    <div>
      <div className="stats-hero">
        <div className="stats-hero-icon">
          <Icon name="calendar" size={22} />
        </div>
        <div className="stats-hero-body">
          <div className="eyebrow">Сегодня</div>
          <div className="stats-hero-value">
            {todayCount === 0 ? "Нет записей" : `${todayCount} ${pluralizeBooking(todayCount)}`}
          </div>
        </div>
        {!isOnToday && (
          <button className="jump-today-btn" onClick={jumpToToday}>
            К сегодня
          </button>
        )}
      </div>

      {isLoading ? (
        <Spinner />
      ) : (
        <MonthSwiper
          month={month}
          onMonthChange={setMonth}
          renderMonth={(m) => (
            <div className="calendar-grid">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => (
                <div className="calendar-weekday" key={w}>
                  {w}
                </div>
              ))}
              {buildMonthGrid(m).map((iso, idx) => {
                if (!iso) return <div className="calendar-day empty" key={`blank-${idx}`} />;
                const hasBookings = bookingsByDay.has(iso);
                const classes = ["calendar-day", iso === today ? "today" : "", iso === selectedDate ? "selected" : ""]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button key={iso} className={classes} onClick={() => setSelectedDate(iso)}>
                    {dayOfMonth(iso)}
                    {hasBookings && <span className="day-dot" />}
                  </button>
                );
              })}
            </div>
          )}
        />
      )}

      <div key={selectedDate} className="day-detail">
        <div className="day-detail-heading">{formatDayHeading(selectedDate, timezone)}</div>

        {dayBookings.length === 0 && (
          <div className="empty-state">
            {isOnToday ? "Пока пусто — хороший день, чтобы добавить запись вручную" : "На этот день записей нет"}
          </div>
        )}

        {dayBookings.map((b) => (
          <div className="card" key={b.id}>
            <div className="card-title">{b.service.name}</div>
            <div className="card-meta">{formatTimeShort(b.startAt, timezone)}</div>
            <div className="card-meta">
              {b.client.name} · {b.client.phone}
            </div>

            {rescheduling?.id === b.id ? (
              <ReschedulePicker
                businessId={businessId}
                booking={b}
                timezone={timezone}
                isSaving={rescheduleBooking.isPending}
                onCancel={() => setRescheduling(null)}
                onConfirm={async (startAt) => {
                  await rescheduleBooking.mutateAsync({ bookingId: b.id, startAt });
                  setRescheduling(null);
                  setToast("Запись перенесена");
                }}
              />
            ) : (
              <div className="row" style={{ marginTop: 10 }}>
                <button className="button secondary" onClick={() => setRescheduling(b)}>
                  Перенести
                </button>
                <button
                  className="button danger"
                  onClick={() => {
                    webApp.showConfirm(`Отменить запись ${b.client.name} на ${formatTimeShort(b.startAt, timezone)}?`, (confirmed) => {
                      if (confirmed) cancelBooking.mutate(b.id);
                    });
                  }}
                >
                  Отменить
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <button className="fab" onClick={() => setShowAddSheet(true)} aria-label="Добавить запись">
        <Icon name="plus" size={26} />
      </button>

      {showAddSheet && (
        <AddBookingSheet
          businessId={businessId}
          initialDate={selectedDate}
          onClose={() => setShowAddSheet(false)}
          onCreated={(dateIso) => {
            setShowAddSheet(false);
            setMonth(dateIso.slice(0, 7));
            setSelectedDate(dateIso);
            setToast("Запись добавлена ✅");
          }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function pluralizeBooking(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "запись";
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return "записи";
  return "записей";
}
