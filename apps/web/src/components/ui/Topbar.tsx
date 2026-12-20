import { useTranslation } from "react-i18next";
import { Button } from "./Button";
import { Input } from "./Input";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { IconLogout, IconMenu, IconSearch } from "../icons";

export interface TopbarProps {
  /** Opens the mobile sidebar drawer; hidden on desktop. */
  onMenuClick?: () => void;
  /** Signed-in user's display name (shown beside the avatar on ≥sm). */
  userName?: string;
  /** Initials shown in the account avatar (e.g. "AK"). */
  accountInitials?: string;
  onLogout?: () => void;
}

function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function Topbar({ onMenuClick, userName, accountInitials, onLogout }: TopbarProps) {
  const { t } = useTranslation();
  const initials = accountInitials ?? (userName ? initialsOf(userName) : "—");

  return (
    <header className="flex items-center gap-stack-md border-b border-outline-variant bg-surface-container-lowest px-gutter py-stack-sm">
      <Button
        variant="ghost"
        size="md"
        iconOnly
        className="md:hidden"
        aria-label={t("topbar.openMenu")}
        onClick={onMenuClick}
        startIcon={<IconMenu className="h-6 w-6" />}
      />

      <div className="hidden flex-1 sm:block">
        <Input
          type="search"
          aria-label={t("common.search")}
          placeholder={t("topbar.searchPlaceholder")}
          startIcon={<IconSearch />}
          className="max-w-md"
        />
      </div>

      <div className="flex flex-1 items-center justify-end gap-stack-sm sm:flex-none">
        <LanguageSwitcher />

        <div className="flex items-center gap-stack-sm">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-label-md font-semibold text-primary-on"
            aria-hidden="true"
          >
            {initials}
          </span>
          {userName && (
            <span className="hidden text-label-md text-on-surface sm:inline">{userName}</span>
          )}
        </div>

        {onLogout && (
          <Button
            variant="ghost"
            size="md"
            iconOnly
            aria-label={t("auth.logout")}
            onClick={onLogout}
            startIcon={<IconLogout className="h-5 w-5" />}
          />
        )}
      </div>
    </header>
  );
}
