import i18n from "../i18n";

interface MoneyOptions {
  /** Append the LBP equivalent (needs a rate). */
  showLbp?: boolean;
  /** USD→LBP rate from company settings (volatile, never hardcoded). */
  usdToLbpRate?: number;
  /** Override the active i18n locale. */
  locale?: string;
}

function activeLocale(override?: string): string {
  return override ?? i18n.language ?? "en";
}

/**
 * Central money formatter (§9). USD is the primary figure; when `showLbp` and a
 * rate are provided, the LBP equivalent is shown alongside. Never format
 * currency inline — always go through here so dual-currency stays consistent.
 */
export function formatMoney(
  amountUsd: number | string | null | undefined,
  options: MoneyOptions = {},
): string {
  if (amountUsd == null || amountUsd === "") return "—";
  const value = typeof amountUsd === "string" ? Number(amountUsd) : amountUsd;
  if (Number.isNaN(value)) return "—";

  const locale = activeLocale(options.locale);
  const usd = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);

  if (options.showLbp && options.usdToLbpRate && options.usdToLbpRate > 0) {
    const lbp = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "LBP",
      maximumFractionDigits: 0,
    }).format(value * options.usdToLbpRate);
    return `${usd} · ${lbp}`;
  }
  return usd;
}

export function formatNumber(value: number | null | undefined, locale?: string): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat(activeLocale(locale)).format(value);
}

/** Localized short date (e.g. 31 May 2026 / ٣١ مايو ٢٠٢٦). */
export function formatDate(iso: string | null | undefined, locale?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(activeLocale(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
