import { useState } from "react";
import type { BusinessDto } from "@kbot/shared";
import { useMyBusinesses } from "../../api/hooks";
import Spinner from "../../components/Spinner";
import OnboardingPage from "./OnboardingPage";
import AdminApp from "./AdminApp";

export default function AdminEntry({ onBack }: { onBack?: () => void }) {
  const { data: businesses, isLoading } = useMyBusinesses();
  const [selected, setSelected] = useState<BusinessDto | null>(null);

  if (isLoading) return <Spinner />;

  if (!businesses || businesses.length === 0) {
    return <OnboardingPage onBack={onBack} />;
  }

  const current = selected ?? businesses[0];

  if (businesses.length === 1) {
    return <AdminApp business={current} />;
  }

  return (
    <AdminApp
      business={current}
      switcher={
        <div className="business-chips">
          {businesses.map((b) => (
            <button
              key={b.id}
              className={`business-chip${b.id === current.id ? " active" : ""}`}
              onClick={() => setSelected(b)}
            >
              {b.name}
            </button>
          ))}
        </div>
      }
    />
  );
}
