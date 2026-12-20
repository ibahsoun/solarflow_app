import type { ComponentType, SVGProps } from "react";
import type { UserRole } from "@solarflow/shared";
import {
  IconAiPlan,
  IconClients,
  IconDashboard,
  IconInventory,
  IconMaintenance,
  IconProjects,
  IconQuotation,
  IconSettings,
  IconSurvey,
} from "../components/icons";

export interface NavItemDef {
  id: string;
  /** i18n key under `nav.*`. */
  labelKey: string;
  path: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Roles allowed to SEE this item. Backend still enforces real capabilities. */
  roles: UserRole[];
  section: "main" | "system";
}

const ALL: UserRole[] = ["ADMIN", "SALES", "TECHNICIAN"];

/**
 * Sidebar visibility derived from the §8 permission matrix. Quotations are
 * hidden from technicians (no create/edit/send), Settings/AI-tuning is ADMIN
 * only. Visibility ≠ authorization — the API guards every capability.
 */
export const NAV_ITEMS: NavItemDef[] = [
  { id: "dashboard", labelKey: "nav.dashboard", path: "/dashboard", icon: IconDashboard, roles: ALL, section: "main" },
  { id: "clients", labelKey: "nav.clients", path: "/clients", icon: IconClients, roles: ALL, section: "main" },
  { id: "siteSurveys", labelKey: "nav.siteSurveys", path: "/site-surveys", icon: IconSurvey, roles: ALL, section: "main" },
  { id: "aiPlans", labelKey: "nav.aiPlans", path: "/ai-plans", icon: IconAiPlan, roles: ALL, section: "main" },
  { id: "quotations", labelKey: "nav.quotations", path: "/quotations", icon: IconQuotation, roles: ["ADMIN", "SALES"], section: "main" },
  { id: "projects", labelKey: "nav.projects", path: "/projects", icon: IconProjects, roles: ALL, section: "main" },
  { id: "maintenance", labelKey: "nav.maintenance", path: "/maintenance", icon: IconMaintenance, roles: ALL, section: "main" },
  { id: "inventory", labelKey: "nav.inventory", path: "/inventory", icon: IconInventory, roles: ALL, section: "main" },
  { id: "settings", labelKey: "nav.settings", path: "/settings", icon: IconSettings, roles: ["ADMIN"], section: "system" },
];

export function navItemsForRole(role: UserRole): NavItemDef[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
