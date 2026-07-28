import { useEffect, useState } from "react";
import type { BusinessDto } from "@kbot/shared";
import {
  useCreateScheduleException,
  useDeleteScheduleException,
  useReplaceScheduleSlots,
  useSchedule,
  useSetBufferMinutes,
} from "../../api/hooks";
import SkeletonList from "../../components/Skeleton";
import Icon from "../../components/Icon";

const DAY_NAMES = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday-first display

interface Interval {
  startTime: string;
  endTime: string;
}

interface DayConfig {
  enabled: boolean;
  intervals: Interval[];
}

function emptyWeek(): Record<number, DayConfig> {
  const week: Record<number, DayConfig> = {};
  for (let d = 0; d < 7; d++) week[d] = { enabled: false, intervals: [{ startTime: "09:00", endTime: "18:00" }] };
  return week;
}

export default function SchedulePage({ business }: { business: BusinessDto }) {
  const businessId = business.id;
  const isPro = business.tariff !== "basic";
  const { data, isLoading } = useSchedule(businessId);
  const replaceSlots = useReplaceScheduleSlots(businessId);
  const createException = useCreateScheduleException(businessId);
  const deleteException = useDeleteScheduleException(businessId);
  const setBuffer = useSetBufferMinutes(businessId);

  const [week, setWeek] = useState<Record<number, DayConfig>>(emptyWeek);
  const [excDate, setExcDate] = useState("");
  const [excClosed, setExcClosed] = useState(true);
  const [excStart, setExcStart] = useState("09:00");
  const [excEnd, setExcEnd] = useState("18:00");
  const [buffer, setBufferValue] = useState(business.bufferMinutes ?? 0);

  useEffect(() => {
    if (!data) return;
    const next = emptyWeek();
    for (const slot of data.slots) {
      next[slot.dayOfWeek].enabled = true;
      if (!next[slot.dayOfWeek].intervals[0] || next[slot.dayOfWeek].intervals.length === 0) {
        next[slot.dayOfWeek].intervals = [];
      }
    }
    for (const d of Object.keys(next).map(Number)) next[d].intervals = [];
    for (const slot of data.slots) {
      next[slot.dayOfWeek].enabled = true;
      next[slot.dayOfWeek].intervals.push({ startTime: slot.startTime, endTime: slot.endTime });
    }
    for (const d of Object.keys(next).map(Number)) {
      if (next[d].intervals.length === 0) next[d].intervals = [{ startTime: "09:00", endTime: "18:00" }];
    }
    setWeek(next);
  }, [data]);

  function updateInterval(day: number, idx: number, field: keyof Interval, value: string) {
    setWeek((prev) => {
      const intervals = prev[day].intervals.map((iv, i) => (i === idx ? { ...iv, [field]: value } : iv));
      return { ...prev, [day]: { ...prev[day], intervals } };
    });
  }

  function toggleDay(day: number) {
    setWeek((prev) => ({ ...prev, [day]: { ...prev[day], enabled: !prev[day].enabled } }));
  }

  function addBreak(day: number) {
    setWeek((prev) => ({
      ...prev,
      [day]: { ...prev[day], intervals: [...prev[day].intervals, { startTime: "14:00", endTime: "18:00" }] },
    }));
  }

  function removeInterval(day: number, idx: number) {
    setWeek((prev) => ({ ...prev, [day]: { ...prev[day], intervals: prev[day].intervals.filter((_, i) => i !== idx) } }));
  }

  async function saveWeek() {
    const slots = Object.entries(week).flatMap(([day, cfg]) =>
      cfg.enabled ? cfg.intervals.map((iv) => ({ dayOfWeek: Number(day), ...iv })) : [],
    );
    await replaceSlots.mutateAsync(slots);
  }

  async function addException() {
    if (!excDate) return;
    await createException.mutateAsync({
      date: excDate,
      isClosed: excClosed,
      customStartTime: excClosed ? undefined : excStart,
      customEndTime: excClosed ? undefined : excEnd,
    });
    setExcDate("");
  }

  if (isLoading) return <SkeletonList count={5} />;

  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 10 }}>
        Регулярное расписание
      </div>
      {DAY_ORDER.map((day) => (
        <div className="card" key={day}>
          <label className="row" style={{ alignItems: "center", cursor: "pointer" }}>
            <input type="checkbox" checked={week[day].enabled} onChange={() => toggleDay(day)} style={{ flex: "0 0 auto" }} />
            <span className="card-title" style={{ marginBottom: 0 }}>
              {DAY_NAMES[day]}
            </span>
          </label>

          {week[day].enabled && (
            <div style={{ marginTop: 10 }}>
              {week[day].intervals.map((iv, idx) => (
                <div className="row" key={idx} style={{ marginBottom: 8, alignItems: "center" }}>
                  <input
                    type="time"
                    className="input"
                    style={{ marginBottom: 0 }}
                    value={iv.startTime}
                    onChange={(e) => updateInterval(day, idx, "startTime", e.target.value)}
                  />
                  <input
                    type="time"
                    className="input"
                    style={{ marginBottom: 0 }}
                    value={iv.endTime}
                    onChange={(e) => updateInterval(day, idx, "endTime", e.target.value)}
                  />
                  {week[day].intervals.length > 1 && (
                    <button
                      className="button danger"
                      style={{ flex: "0 0 auto", width: "auto", padding: "10px 12px" }}
                      onClick={() => removeInterval(day, idx)}
                      aria-label="Удалить интервал"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  )}
                </div>
              ))}
              {week[day].intervals.length < 2 && (
                <button className="button secondary" onClick={() => addBreak(day)}>
                  + Обеденный перерыв
                </button>
              )}
            </div>
          )}
        </div>
      ))}

      <button className="button" onClick={saveWeek} disabled={replaceSlots.isPending}>
        {replaceSlots.isPending ? "Сохранение..." : "Сохранить расписание"}
      </button>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-row" style={{ marginBottom: 10 }}>
          <div className="icon-avatar">
            <Icon name="clock" size={20} />
          </div>
          <div className="card-title" style={{ marginBottom: 0 }}>
            Буфер между записями {!isPro && <span className="badge pro">PRO</span>}
          </div>
        </div>
        <div className="card-meta" style={{ marginBottom: 12 }}>
          Минимальный перерыв после каждой записи — мастер не будет вымотан подряд идущими клиентами.
        </div>
        {isPro ? (
          <div className="row">
            <input
              type="number"
              min={0}
              max={120}
              step={5}
              className="input"
              value={buffer}
              onChange={(e) => setBufferValue(Number(e.target.value))}
            />
            <button
              className="button secondary"
              style={{ flex: "0 0 auto", width: "auto" }}
              onClick={() => setBuffer.mutate(buffer)}
              disabled={setBuffer.isPending}
            >
              Сохранить
            </button>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: "8px 0" }}>
            Доступно на тарифе Pro — оформите на вкладке «Подписка»
          </div>
        )}
      </div>

      <div className="eyebrow" style={{ marginTop: 24, marginBottom: 10 }}>
        Исключения (выходные, изменённые часы)
      </div>
      {data?.exceptions.length === 0 && <div className="empty-state">Исключений нет</div>}
      {data?.exceptions.map((exc) => (
        <div className="card" key={exc.id}>
          <div className="card-title">{exc.date.slice(0, 10)}</div>
          <div className="card-meta">{exc.isClosed ? "Выходной" : `${exc.customStartTime}–${exc.customEndTime}`}</div>
          <button className="button danger" style={{ marginTop: 8 }} onClick={() => deleteException.mutate(exc.id)}>
            Удалить
          </button>
        </div>
      ))}

      <div className="card">
        <label className="field-label">Дата</label>
        <input type="date" className="input" value={excDate} onChange={(e) => setExcDate(e.target.value)} />
        <label className="row" style={{ alignItems: "center", marginBottom: 12 }}>
          <input type="checkbox" checked={excClosed} onChange={(e) => setExcClosed(e.target.checked)} style={{ flex: "0 0 auto" }} />
          <span>Выходной день</span>
        </label>
        {!excClosed && (
          <div className="row">
            <input type="time" className="input" value={excStart} onChange={(e) => setExcStart(e.target.value)} />
            <input type="time" className="input" value={excEnd} onChange={(e) => setExcEnd(e.target.value)} />
          </div>
        )}
        <button className="button" onClick={addException} disabled={!excDate || createException.isPending}>
          Добавить исключение
        </button>
      </div>
    </div>
  );
}
