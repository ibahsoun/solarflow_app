import { useTranslation } from "react-i18next";
import { LOCALES, type Locale } from "@solarflow/shared";
import { cn } from "../../lib/cn";
import { setLocale } from "../../i18n";
import { IconGlobe, IconChevronDown } from "../icons";

/**
 * Compact locale switcher for the topbar / login. Persists the choice and flips
 * document direction via setLocale(). Built on a native <select> so it stays
 * keyboard- and screen-reader-friendly without extra dependencies.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const current = (i18n.language as Locale) ?? "en";

  const labels: Record<Locale, string> = {
    en: t("common.english"),
    ar: t("common.arabic"),
  };

  return (
    <label
      className={cn(
        "relative inline-flex items-center gap-stack-xs rounded border border-outline-variant",
        "bg-surface-container-lowest ps-stack-sm pe-stack-lg h-10 text-label-md text-on-surface",
        "transition focus-within:border-primary focus-within:shadow-focus-primary",
        className,
      )}
    >
      <span className="sr-only">{t("common.language")}</span>
      <IconGlobe className="h-5 w-5 text-on-surface-variant" />
      <select
        aria-label={t("common.language")}
        value={current}
        onChange={(e) => void setLocale(e.target.value as Locale)}
        className="appearance-none bg-transparent pe-stack-xs outline-none cursor-pointer"
      >
        {LOCALES.map((loc) => (
          <option key={loc} value={loc}>
            {labels[loc]}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-stack-sm text-on-surface-variant">
        <IconChevronDown className="h-4 w-4" />
      </span>
    </label>
  );
}
