import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_DIRECTION,
  type Locale,
} from "@solarflow/shared";

import en from "./locales/en.json";
import ar from "./locales/ar.json";

const STORAGE_KEY = "solarflow.locale";

function isLocale(value: string | null): value is Locale {
  return value !== null && (LOCALES as readonly string[]).includes(value);
}

/** Read the persisted locale, falling back to the browser language, then en. */
function resolveInitialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (isLocale(stored)) return stored;

  const browser = navigator.language.split("-")[0];
  if (isLocale(browser)) return browser;

  return DEFAULT_LOCALE;
}

/**
 * Apply <html lang> and <html dir> for the active locale. RTL is a first-class
 * requirement (Arabic), so direction is driven entirely by the locale here and
 * components rely on logical CSS properties to mirror correctly.
 */
export function applyDocumentDirection(locale: Locale): void {
  const dir = LOCALE_DIRECTION[locale];
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
}

/** Change locale, persist the choice, and update document direction. */
export function setLocale(locale: Locale): Promise<unknown> {
  localStorage.setItem(STORAGE_KEY, locale);
  return i18n.changeLanguage(locale);
}

const initialLocale = resolveInitialLocale();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: initialLocale,
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: LOCALES as unknown as string[],
  interpolation: {
    escapeValue: false, // React already escapes
  },
});

// Keep <html dir/lang> in sync on every language change, and set it once now.
applyDocumentDirection(initialLocale);
i18n.on("languageChanged", (lng) => {
  if (isLocale(lng)) applyDocumentDirection(lng);
});

export default i18n;
