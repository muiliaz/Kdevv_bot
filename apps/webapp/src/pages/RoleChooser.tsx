import Icon from "../components/Icon";

export default function RoleChooser({ onChoose }: { onChoose: (mode: "owner" | "client") => void }) {
  return (
    <div className="screen" style={{ display: "flex", flexDirection: "column", justifyContent: "center", minHeight: "100%" }}>
      <div className="title" style={{ textAlign: "center" }}>
        Добро пожаловать в Kbot
      </div>
      <div className="subtitle" style={{ textAlign: "center" }}>
        Кто вы?
      </div>

      <div className="card clickable" onClick={() => onChoose("owner")} style={{ padding: 18 }}>
        <div className="card-row">
          <div className="icon-avatar">
            <Icon name="list" size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="card-title" style={{ fontSize: 17 }}>
              Я владелец бизнеса
            </div>
            <div className="card-meta">Настроить услуги, расписание и принимать записи</div>
          </div>
          <Icon name="chevron-right" size={18} />
        </div>
      </div>

      <div className="card clickable" onClick={() => onChoose("client")} style={{ padding: 18 }}>
        <div className="card-row">
          <div className="icon-avatar">
            <Icon name="calendar" size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="card-title" style={{ fontSize: 17 }}>
              Я клиент
            </div>
            <div className="card-meta">Посмотреть свои записи</div>
          </div>
          <Icon name="chevron-right" size={18} />
        </div>
      </div>
    </div>
  );
}
