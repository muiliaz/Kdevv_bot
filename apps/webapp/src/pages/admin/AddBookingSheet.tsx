import { useState } from "react";
import type { ServiceDto } from "@kbot/shared";
import { useActiveServices, useAvailableDays, useAvailableSlots, useCreateManualBooking } from "../../api/hooks";
import { ApiError } from "../../api/client";
import Spinner from "../../components/Spinner";
import CalendarView from "../../components/CalendarView";
import Icon from "../../components/Icon";
import { currentMonth, formatDateHuman, formatSlotTime } from "../client/dateUtils";
import { webApp } from "../../telegram/webApp";

type Step = "services" | "date" | "slots" | "form";

interface Props {
  businessId: string;
  initialDate?: string;
  onClose: () => void;
  onCreated: (dateIso: string) => void;
}

/** Bottom sheet for the owner to add a booking on behalf of a walk-in/phone client. */
export default function AddBookingSheet({ businessId, initialDate, onClose, onCreated }: Props) {
  const [closing, setClosing] = useState(false);
  const [step, setStep] = useState<Step>("services");
  const [service, setService] = useState<ServiceDto | null>(null);
  const [month, setMonth] = useState(initialDate ? initialDate.slice(0, 7) : currentMonth());
  const [date, setDate] = useState<string | undefined>(initialDate);
  const [slot, setSlot] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: services, isLoading: servicesLoading } = useActiveServices(businessId);
  const availableDays = useAvailableDays(businessId, service?.id, month);
  const availableSlots = useAvailableSlots(businessId, service?.id, date);
  const createManual = useCreateManualBooking(businessId);

  function requestClose() {
    setClosing(true);
    setTimeout(onClose, 190);
  }

  async function submit() {
    if (!service || !date || !slot || !name.trim() || phone.trim().length < 5) {
      setError("Заполните имя и телефон");
      return;
    }
    setError(null);
    try {
      await createManual.mutateAsync({ serviceId: service.id, startAt: slot, clientName: name.trim(), clientPhone: phone.trim() });
      webApp.HapticFeedback?.notificationOccurred("success");
      onCreated(date);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать запись");
      webApp.HapticFeedback?.notificationOccurred("error");
    }
  }

  return (
    <>
      <div className={`sheet-backdrop${closing ? " closing" : ""}`} onClick={requestClose} />
      <div className={`sheet-panel${closing ? " closing" : ""}`}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div className="sheet-title">Новая запись</div>
          <button className="sheet-close-btn" onClick={requestClose} aria-label="Закрыть">
            <Icon name="close" size={16} />
          </button>
        </div>

        {step === "services" && (
          <>
            <div className="subtitle">Выберите услугу</div>
            {servicesLoading && <Spinner />}
            {services?.length === 0 && <div className="empty-state">Сначала добавьте услугу на вкладке «Услуги»</div>}
            {services?.map((s) => (
              <div
                key={s.id}
                className="card clickable"
                onClick={() => {
                  setService(s);
                  setStep("date");
                }}
              >
                <div className="card-title">{s.name}</div>
                <div className="card-meta">
                  {s.durationMinutes} мин · {s.price} ₽
                </div>
              </div>
            ))}
          </>
        )}

        {step === "date" && service && (
          <>
            <div className="subtitle">{service.name} · выберите дату</div>
            <CalendarView
              month={month}
              onMonthChange={setMonth}
              selectedDate={date}
              onSelectDate={(iso) => {
                setDate(iso);
                setSlot(undefined);
                setStep("slots");
              }}
              isDaySelectable={(iso) => availableDays.data?.includes(iso) ?? false}
            />
            {availableDays.isLoading && <Spinner />}
            <button className="button secondary" onClick={() => setStep("services")}>
              Назад к услугам
            </button>
          </>
        )}

        {step === "slots" && service && date && (
          <>
            <div className="subtitle">
              {service.name} · {formatDateHuman(date)}
            </div>
            {availableSlots.isLoading && <Spinner />}
            {availableSlots.data?.length === 0 && <div className="empty-state">На эту дату нет свободного времени</div>}
            <div className="slot-grid">
              {availableSlots.data?.map((s) => (
                <button
                  key={s.startAt}
                  className={`slot-button${slot === s.startAt ? " selected" : ""}`}
                  onClick={() => {
                    setSlot(s.startAt);
                    setStep("form");
                  }}
                >
                  {formatSlotTime(s.startAt)}
                </button>
              ))}
            </div>
            <button className="button secondary" onClick={() => setStep("date")}>
              Назад к дате
            </button>
          </>
        )}

        {step === "form" && service && date && slot && (
          <>
            <div className="subtitle">
              {service.name} · {formatDateHuman(date)} · {formatSlotTime(slot)}
            </div>
            <label className="field-label">Имя клиента</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" />
            <label className="field-label">Телефон</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 900 000-00-00" />
            {error && <div style={{ color: "#e05353", marginBottom: 12 }}>{error}</div>}
            <button className="button" onClick={submit} disabled={createManual.isPending}>
              {createManual.isPending ? "Сохранение..." : "Добавить запись"}
            </button>
            <div style={{ height: 8 }} />
            <button className="button secondary" onClick={() => setStep("slots")}>
              Назад ко времени
            </button>
          </>
        )}
      </div>
    </>
  );
}
