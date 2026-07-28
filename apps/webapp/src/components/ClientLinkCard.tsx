import { useEffect, useState } from "react";
import { webApp } from "../telegram/webApp";

const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME ?? "";

export default function ClientLinkCard({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const link = `https://t.me/${BOT_USERNAME}?startapp=${slug}`;

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      webApp.HapticFeedback?.notificationOccurred("success");
    } catch {
      webApp.showAlert(link);
    }
  }

  function share() {
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Запишитесь онлайн 👇")}`;
    webApp.openTelegramLink(shareUrl);
  }

  return (
    <div className="client-link-card">
      <div className="eyebrow" style={{ marginBottom: 6 }}>
        Ссылка для клиентов
      </div>
      <div className="client-link-value">{link}</div>
      <div className="row">
        <button className="button secondary" onClick={copy}>
          {copied ? "Скопировано ✓" : "Копировать"}
        </button>
        <button className="button secondary" onClick={share}>
          Поделиться
        </button>
      </div>
    </div>
  );
}
