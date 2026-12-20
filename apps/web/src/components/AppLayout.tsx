import { useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sidebar, Topbar, type NavGroup } from "./ui";
import { useAuth } from "../context/AuthContext";
import { navItemsForRole } from "../lib/nav";

/**
 * Authenticated shell: role-aware Sidebar + Topbar around the routed page.
 * Nav items are filtered by the user's role (UI affordance only — the API is
 * the real gate). Active item is derived from the current path.
 */
export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = useMemo(() => (user ? navItemsForRole(user.role) : []), [user]);

  const groups = useMemo<NavGroup[]>(() => {
    const build = (section: "main" | "system") =>
      items
        .filter((i) => i.section === section)
        .map((i) => ({ id: i.id, label: t(i.labelKey), icon: i.icon }));

    const result: NavGroup[] = [];
    const main = build("main");
    const system = build("system");
    if (main.length) result.push({ title: t("nav.sectionMain"), items: main });
    if (system.length) result.push({ title: t("nav.sectionSystem"), items: system });
    return result;
  }, [items, t]);

  const activeId =
    items.find((i) => location.pathname.startsWith(i.path))?.id ?? "dashboard";

  const handleSelect = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) navigate(item.path);
    setMobileOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        appName={t("app.name")}
        tagline={t("app.tagline")}
        groups={groups}
        activeId={activeId}
        onSelect={handleSelect}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={() => setMobileOpen(true)}
          userName={user?.name}
          onLogout={() => void logout()}
        />
        <main className="mx-auto w-full max-w-content flex-1 p-gutter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
