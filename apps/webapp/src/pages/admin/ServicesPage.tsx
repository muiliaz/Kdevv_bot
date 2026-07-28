import { useState } from "react";
import { useAllServices, useCreateService, useDeleteService, useUpdateService } from "../../api/hooks";
import SkeletonList from "../../components/Skeleton";
import Icon from "../../components/Icon";

export default function ServicesPage({ businessId }: { businessId: string }) {
  const { data: services, isLoading } = useAllServices(businessId);
  const createService = useCreateService(businessId);
  const updateService = useUpdateService(businessId);
  const deleteService = useDeleteService(businessId);

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");

  async function submit() {
    if (!name.trim() || !duration || !price) return;
    await createService.mutateAsync({ name: name.trim(), durationMinutes: Number(duration), price: Number(price) });
    setName("");
    setDuration("30");
    setPrice("");
    setAdding(false);
  }

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <div>
      {services?.map((s) => (
        <div className="card" key={s.id}>
          <div className="card-row">
            <div className="icon-avatar">
              <Icon name="list" size={20} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="card-title">
                {s.name} {!s.isActive && <span className="badge canceled">скрыта</span>}
              </div>
              <div className="card-meta">
                {s.durationMinutes} мин · <span className="card-price">{s.price} ₽</span>
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button
              className="button secondary"
              onClick={() => updateService.mutate({ serviceId: s.id, dto: { isActive: !s.isActive } })}
            >
              {s.isActive ? "Скрыть" : "Показать"}
            </button>
            <button className="button danger" onClick={() => deleteService.mutate(s.id)}>
              Удалить
            </button>
          </div>
        </div>
      ))}

      {adding ? (
        <div className="card">
          <label className="field-label">Название</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Стрижка" />
          <label className="field-label">Длительность, мин</label>
          <input className="input" type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
          <label className="field-label">Цена, ₽</label>
          <input className="input" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
          <div className="row">
            <button className="button" onClick={submit} disabled={createService.isPending}>
              Сохранить
            </button>
            <button className="button secondary" onClick={() => setAdding(false)}>
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <button className="button" onClick={() => setAdding(true)}>
          + Добавить услугу
        </button>
      )}
    </div>
  );
}
