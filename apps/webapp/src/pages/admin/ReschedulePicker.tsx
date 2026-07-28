import { useState } from "react";
import type { BookingDto } from "@kbot/shared";
import { useAvailableDays, useAvailableSlots } from "../../api/hooks";
import CalendarView from "../../components/CalendarView";
import Spinner from "../../components/Spinner";
import { dateKeyInTimezone } from "./adminDateUtils";
import { formatSlotTime } from "../client/dateUtils";

interface Props {
  businessId: string;
  booking: BookingDto;
  timezone: string;
  onConfirm: (startAtIso: string) => void;
  onCancel: () => void;
  isSaving: boolean;
}

/** Reschedule flow reuses the same calendar+slot picker as booking — consistent
 * UI instead of a native datetime-local input, and correctly excludes the
 * booking's own current slot from the "busy" check via excludeBookingId. */
export default function ReschedulePicker({ businessId, booking, timezone, onConfirm, onCancel, isSaving }: Props) {
  const initialDate = dateKeyInTimezone(booking.startAt, timezone);
  const [month, setMonth] = useState(initialDate.slice(0, 7));
  const [date, setDate] = useState<string>(initialDate);
  const [slot, setSlot] = useState<string | undefined>(undefined);

  const availableDays = useAvailableDays(businessId, booking.serviceId, month, booking.id);
  const availableSlots = useAvailableSlots(businessId, booking.serviceId, date, booking.id);

  return (
    <div style={{ marginTop: 10 }}>
      <CalendarView
        month={month}
        onMonthChange={setMonth}
        selectedDate={date}
        onSelectDate={(iso) => {
          setDate(iso);
          setSlot(undefined);
        }}
        isDaySelectable={(iso) => availableDays.data?.includes(iso) ?? false}
      />
      {availableDays.isLoading && <Spinner />}

      {availableSlots.isLoading && <Spinner />}
      {availableSlots.data?.length === 0 && <div className="empty-state">На эту дату нет свободного времени</div>}
      <div className="slot-grid">
        {availableSlots.data?.map((s) => (
          <button
            key={s.startAt}
            className={`slot-button${slot === s.startAt ? " selected" : ""}`}
            onClick={() => setSlot(s.startAt)}
          >
            {formatSlotTime(s.startAt)}
          </button>
        ))}
      </div>

      <div className="row">
        <button className="button" disabled={!slot || isSaving} onClick={() => slot && onConfirm(slot)}>
          {isSaving ? "Сохранение..." : "Сохранить"}
        </button>
        <button className="button secondary" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </div>
  );
}
