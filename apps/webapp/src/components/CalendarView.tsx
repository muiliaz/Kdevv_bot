import { buildMonthGrid, dayOfMonth, todayIso, weekdaysRu } from "../pages/client/dateUtils";
import MonthSwiper from "./MonthSwiper";

interface CalendarViewProps {
  month: string;
  onMonthChange: (month: string) => void;
  selectedDate?: string;
  onSelectDate: (iso: string) => void;
  isDaySelectable: (iso: string) => boolean;
}

export default function CalendarView({ month, onMonthChange, selectedDate, onSelectDate, isDaySelectable }: CalendarViewProps) {
  const today = todayIso();

  return (
    <MonthSwiper
      month={month}
      onMonthChange={onMonthChange}
      canGoPrev={(m) => m > currentMonthFloor(today)}
      renderMonth={(m) => (
        <div className="calendar-grid">
          {weekdaysRu.map((w) => (
            <div className="calendar-weekday" key={w}>
              {w}
            </div>
          ))}
          {buildMonthGrid(m).map((iso, idx) => {
            if (!iso) return <div className="calendar-day empty" key={`blank-${idx}`} />;
            const past = iso < today;
            const selectable = !past && isDaySelectable(iso);
            return (
              <button
                key={iso}
                className={`calendar-day${selectedDate === iso ? " selected" : ""}`}
                disabled={!selectable}
                onClick={() => onSelectDate(iso)}
              >
                {dayOfMonth(iso)}
              </button>
            );
          })}
        </div>
      )}
    />
  );
}

function currentMonthFloor(todayIsoStr: string): string {
  return todayIsoStr.slice(0, 7);
}
