import { useEffect, useState } from "react";
import type { BusinessDto, ServiceDto } from "@kbot/shared";
import { useActiveServices, useAvailableDays, useAvailableSlots, useCreateBooking } from "../../api/hooks";
import { ApiError } from "../../api/client";
import { webApp } from "../../telegram/webApp";
import Spinner from "../../components/Spinner";
import SkeletonList from "../../components/Skeleton";
import CalendarView from "../../components/CalendarView";
import Icon from "../../components/Icon";
import SuccessCheck from "../../components/SuccessCheck";
import PrivacyPolicy from "../PrivacyPolicy";
import { currentMonth, formatDateHuman, formatSlotTime } from "./dateUtils";

type Step = "services" | "date" | "slots" | "form" | "done";

export default function ClientBookingFlow({ business }: { business: BusinessDto }) {
  const { data: services, isLoading: servicesLoading } = useActiveServices(business.id);

  const [step, setStep] = useState<Step>("services");
  const [service, setService] = useState<ServiceDto | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [date, setDate] = useState<string | undefined>(undefined);
  const [slot, setSlot] = useState<string | undefined>(undefined);
  const [name, setName] = useState(webApp.initDataUnsafe.user?.first_name ?? "");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const availableDays = useAvailableDays(business.id, service?.id, month);
  const availableSlots = useAvailableSlots(business.id, service?.id, date);
  const createBooking = useCreateBooking(business.id);

  useEffect(() => {
    if (step === "form") {
      webApp.MainButton.setText("Подтвердить запись");
      webApp.MainButton.show();
    } else {
      webApp.MainButton.hide();
    }
    return () => webApp.MainButton.hide();
  }, [step]);

  useEffect(() => {
    const handler = () => submit();
    webApp.MainButton.onClick(handler);
    return () => webApp.MainButton.offClick(handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, phone, service, date, slot]);

  function shareContact() {
    webApp.requestContact((success, info) => {
      if (success && info.status === "sent") {
        const { contact } = info.responseUnsafe;
        setName(`${contact.first_name}${contact.last_name ? ` ${contact.last_name}` : ""}`);
        setPhone(contact.phone_number);
      }
    });
  }

  async function submit() {
    if (!service || !slot || !name.trim() || phone.trim().length < 5) {
      setError("Заполните имя и телефон");
      return;
    }
    setError(null);
    try {
      await createBooking.mutateAsync({ serviceId: service.id, startAt: slot, clientName: name.trim(), clientPhone: phone.trim() });
      setStep("done");
      webApp.HapticFeedback?.notificationOccurred("success");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать запись");
      webApp.HapticFeedback?.notificationOccurred("error");
    }
  }

  if (showPrivacy) {
    return <PrivacyPolicy onBack={() => setShowPrivacy(false)} />;
  }

  return (
    <div>
      {step === "services" && (
        <>
          <div className="subtitle">Выберите услугу</div>
          {servicesLoading && <SkeletonList count={3} />}
          {services?.length === 0 && (
            <div className="empty-state">
              <div style={{ fontSize: 32, marginBottom: 8 }}>🙈</div>
              У бизнеса пока нет доступных услуг
            </div>
          )}
          {services?.map((s) => (
            <div
              key={s.id}
              className="card clickable"
              onClick={() => {
                setService(s);
                setStep("date");
              }}
            >
              <div className="card-row">
                <div className="icon-avatar">
                  <Icon name="list" size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="card-title">{s.name}</div>
                  <div className="card-meta">
                    {s.durationMinutes} мин · <span className="card-price">{s.price} ₽</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      {step === "date" && service && (
        <>
          <div className="subtitle">
            {service.name} · выберите дату
          </div>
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
          {availableSlots.data?.length === 0 && (
            <div className="empty-state">
              <div style={{ fontSize: 32, marginBottom: 8 }}>😔</div>
              На эту дату нет свободного времени, выберите другой день
            </div>
          )}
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
            Назад к выбору даты
          </button>
        </>
      )}

      {step === "form" && service && date && slot && (
        <>
          <div className="subtitle">
            {service.name} · {formatDateHuman(date)} · {formatSlotTime(slot)}
          </div>
          <button className="button secondary" style={{ marginBottom: 14 }} onClick={shareContact} type="button">
            📱 Заполнить из Telegram
          </button>
          <label className="field-label">Ваше имя</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" />
          <label className="field-label">Телефон</label>
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 900 000-00-00" />
          <div style={{ marginTop: -6, marginBottom: 14 }}>
            <button className="link-text" onClick={() => setShowPrivacy(true)} type="button">
              Как используются мои данные
            </button>
          </div>
          {error && <div style={{ color: "#e05353", marginBottom: 12 }}>{error}</div>}
          <button className="button" onClick={submit} disabled={createBooking.isPending}>
            {createBooking.isPending ? "Отправка..." : "Подтвердить запись"}
          </button>
          <div style={{ height: 8 }} />
          <button className="button secondary" onClick={() => setStep("slots")}>
            Назад к времени
          </button>
        </>
      )}

      {step === "done" && service && date && slot && (
        <div className="success-screen">
          <SuccessCheck size={72} />
          <div className="title" style={{ marginTop: 16, marginBottom: 4 }}>
            Запись подтверждена
          </div>
          <div className="card" style={{ textAlign: "left", width: "100%", marginTop: 8 }}>
            <div className="card-title">{business.name}</div>
            <div className="card-meta">{service.name}</div>
            <div className="card-meta">
              {formatDateHuman(date)}, {formatSlotTime(slot)}
            </div>
          </div>
          <div className="subtitle" style={{ marginTop: 8, marginBottom: 0 }}>
            Детали также отправлены вам в чат с ботом.
          </div>
        </div>
      )}
    </div>
  );
}
