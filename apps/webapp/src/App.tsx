import { useState } from "react";
import { getStartParam } from "./telegram/webApp";
import { useMyBusinesses, useMyClientBusinesses } from "./api/hooks";
import Spinner from "./components/Spinner";
import ClientApp from "./pages/client/ClientApp";
import ClientHome from "./pages/client/ClientHome";
import AdminEntry from "./pages/admin/AdminEntry";
import RoleChooser from "./pages/RoleChooser";

type Override = "chooser" | "owner" | "client" | null;

/** Reached only when the Mini App is opened without a business slug (generic menu
 * button). Returning owners/clients are routed straight to their view; a genuinely
 * new user — nothing owned, no booking history anywhere — sees the chooser. */
function NoSlugEntry() {
  const myBusinesses = useMyBusinesses();
  const clientBusinesses = useMyClientBusinesses();
  const [override, setOverride] = useState<Override>(null);

  if (myBusinesses.isLoading || clientBusinesses.isLoading) return <Spinner />;

  const effective: "chooser" | "owner" | "client" =
    override ??
    ((myBusinesses.data?.length ?? 0) > 0 ? "owner" : (clientBusinesses.data?.length ?? 0) > 0 ? "client" : "chooser");

  if (effective === "chooser") {
    return <RoleChooser onChoose={setOverride} />;
  }
  if (effective === "owner") {
    return <AdminEntry onBack={() => setOverride("chooser")} />;
  }
  return <ClientHome onBack={() => setOverride("chooser")} />;
}

export default function App() {
  const [businessSlug] = useState(getStartParam);

  if (businessSlug) {
    return <ClientApp slug={businessSlug} />;
  }

  return <NoSlugEntry />;
}
