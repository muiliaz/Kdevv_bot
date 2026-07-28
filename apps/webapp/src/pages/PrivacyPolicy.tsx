import Icon from "../components/Icon";

/** No outer .screen wrapper — this is embedded both at the top level (wrap it
 * yourself) and nested inside other .screen containers (AdminApp/ClientApp). */
export default function PrivacyPolicy({ onBack }: { onBack: () => void }) {
  return (
    <div>
      <button className="calendar-nav-btn" onClick={onBack} aria-label="Назад" style={{ marginBottom: 14 }}>
        <Icon name="chevron-left" size={18} />
      </button>
      <div className="title">Политика конфиденциальности</div>

      <div className="card">
        <div className="card-title">Какие данные мы собираем</div>
        <div className="card-meta">
          Ваш Telegram ID (для идентификации в конкретном бизнесе), имя и номер телефона, которые вы указываете при
          записи. Если вы делитесь контактом через Telegram, данные приходят напрямую от Telegram.
        </div>
      </div>

      <div className="card">
        <div className="card-title">Зачем это нужно</div>
        <div className="card-meta">
          Чтобы бизнес, к которому вы записались, мог связаться с вами и подтвердить визит. Данные видит только этот
          конкретный бизнес — не другие бизнесы в Kbot.
        </div>
      </div>

      <div className="card">
        <div className="card-title">Хранение и удаление</div>
        <div className="card-meta">
          Данные хранятся до тех пор, пока вы пользуетесь записью у бизнеса. Чтобы удалить свои данные — напишите
          боту бизнеса, к которому вы записывались, с просьбой удалить вашу запись.
        </div>
      </div>

      <div className="card">
        <div className="card-title">Платежи</div>
        <div className="card-meta">
          Оплата подписки владельцем бизнеса проходит через Telegram Stars — Kbot не хранит данные банковских карт,
          вся обработка платежа происходит на стороне Telegram.
        </div>
      </div>
    </div>
  );
}
