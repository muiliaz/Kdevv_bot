import { useState } from "react";
import { useCreateBusiness } from "../../api/hooks";
import { ApiError } from "../../api/client";
import Icon from "../../components/Icon";
import PrivacyPolicy from "../PrivacyPolicy";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9а-яё\s-]/gi, "")
    .replace(/[а-яё]/g, (ch) => TRANSLIT[ch] ?? ch)
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}

const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME ?? "";

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "",
  э: "e", ю: "yu", я: "ya",
};

export default function OnboardingPage({ onBack }: { onBack?: () => void }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [timezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow");
  const [error, setError] = useState<string | null>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const createBusiness = useCreateBusiness();

  if (showPrivacy) {
    return (
      <div className="screen">
        <PrivacyPolicy onBack={() => setShowPrivacy(false)} />
      </div>
    );
  }

  async function submit() {
    setError(null);
    if (name.trim().length < 2 || slug.trim().length < 3) {
      setError("Укажите название и адрес (не короче 3 символов)");
      return;
    }
    try {
      await createBusiness.mutateAsync({ name: name.trim(), slug: slug.trim(), timezone });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать бизнес");
    }
  }

  return (
    <div className="screen">
      {onBack && (
        <button className="calendar-nav-btn" onClick={onBack} aria-label="Назад" style={{ marginBottom: 14 }}>
          <Icon name="chevron-left" size={18} />
        </button>
      )}
      <div className="title">Создайте свой бизнес</div>
      <div className="subtitle">Это займёт меньше минуты. Дальше вы сможете добавить услуги и расписание.</div>

      <label className="field-label">Название бизнеса</label>
      <input
        className="input"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (!slugTouched) setSlug(slugify(e.target.value));
        }}
        placeholder="Салон красоты «Ева»"
      />

      <label className="field-label">Адрес для клиентов (латиницей)</label>
      <input
        className="input"
        value={slug}
        onChange={(e) => {
          setSlug(slugify(e.target.value));
          setSlugTouched(true);
        }}
        placeholder="eva-salon"
      />
      <div className="subtitle" style={{ marginTop: -8 }}>
        Ссылка для клиентов: t.me/{BOT_USERNAME}?startapp={slug || "..."}
      </div>

      {error && <div style={{ color: "#e05353", marginBottom: 12 }}>{error}</div>}

      <button className="button" onClick={submit} disabled={createBusiness.isPending}>
        {createBusiness.isPending ? "Создание..." : "Создать бизнес"}
      </button>

      <div style={{ textAlign: "center", marginTop: 14 }}>
        <button className="link-text" onClick={() => setShowPrivacy(true)}>
          Политика конфиденциальности
        </button>
      </div>
    </div>
  );
}
