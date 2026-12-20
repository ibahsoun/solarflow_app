import type { ComponentType, SVGProps } from "react";
import { cn } from "../../lib/cn";
import { IconSun } from "../icons";

export interface NavItem {
  id: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export interface NavGroup {
  /** Section heading (already translated). */
  title: string;
  items: NavItem[];
}

export interface SidebarProps {
  appName: string;
  tagline: string;
  groups: NavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  /** Mobile drawer open state. On desktop the sidebar is always visible. */
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({
  appName,
  tagline,
  groups,
  activeId,
  onSelect,
  open = false,
  onClose,
}: SidebarProps) {
  return (
    <>
      {/* Mobile scrim */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-on-surface/40 md:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          "z-40 flex w-sidebar shrink-0 flex-col border-e border-white/5 bg-gradient-to-b from-[#0d3a1b] to-[#15181a] text-inverse-on-surface",
          // Mobile: off-canvas drawer pinned to the inline-start edge.
          "fixed inset-y-0 start-0 transition-transform duration-200 md:static md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full md:rtl:translate-x-0",
        )}
      >
        {/* Brand */}
        <div className="flex items-center gap-stack-sm px-stack-lg py-stack-lg">
          <span className="flex h-10 w-10 items-center justify-center rounded bg-primary text-primary-on">
            <IconSun className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-title-lg font-semibold text-white">{appName}</p>
            <p className="text-label-sm text-inverse-on-surface/60">{tagline}</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-stack-lg overflow-y-auto px-stack-sm py-stack-md">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-stack-md pb-stack-sm text-label-sm uppercase tracking-wide text-inverse-on-surface/40">
                {group.title}
              </p>
              <ul className="space-y-stack-xs">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(item.id)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex w-full items-center gap-stack-sm rounded border-s-4 py-stack-sm pe-stack-md ps-stack-sm text-label-md transition",
                          active
                            ? "border-primary-fixed bg-primary/20 font-medium text-primary-fixed"
                            : "border-transparent text-inverse-on-surface/70 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-5 w-5 shrink-0",
                            active ? "text-primary-fixed" : "text-current",
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
