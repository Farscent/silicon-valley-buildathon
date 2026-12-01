import { useSyncExternalStore } from "react";
import id from "./locales/id/ui.json";
import en from "./locales/en/ui.json";
import {
  interpolate,
  normalizeLocale,
  type Locale,
} from "../../shared/locale.ts";
import { errorMessage, errorMessages } from "../../shared/errors.ts";
const resources: Record<Locale, Record<string, string>> = {
  "id-ID": id,
  "en-US": en,
};
let current: Locale = "id-ID";
try {
  if (typeof localStorage !== "undefined")
    current = normalizeLocale(localStorage.getItem("fincheck.locale"));
} catch {
  /* Browser storage may be disabled. */
}
const listeners = new Set<() => void>();
export const getLocale = () => current;
export function setLocale(locale: Locale) {
  current = locale;
  try {
    localStorage.setItem("fincheck.locale", locale);
  } catch {}
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.title = `FinCheck — ${locale === "id-ID" ? "Kelola keuanganmu. Siapkan masa depanmu." : "Check your finances. Build your future."}`;
    document
      .querySelector('link[rel="manifest"]')
      ?.setAttribute(
        "href",
        locale === "en-US"
          ? "/manifest-en.webmanifest"
          : "/manifest.webmanifest",
      );
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        locale === "en-US"
          ? "Check your finances. Build your future."
          : "Kelola keuanganmu. Siapkan masa depanmu.",
      );
  }
  for (const listener of listeners) listener();
}
export function t(key: string, values: Record<string, string | number> = {}) {
  if (key in errorMessages) return errorMessage(key, current);
  const plural =
    typeof values.count === "number"
      ? new Intl.PluralRules(current).select(values.count)
      : undefined;
  const template =
    resources[current][plural ? `${key}_${plural}` : key] ??
    resources[current][key];
  if (template === undefined) {
    if (import.meta.env.DEV)
      console.warn(`[FinCheck i18n] Missing key: ${key}`);
    return key;
  }
  return interpolate(
    template,
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [
        key,
        typeof value === "number"
          ? new Intl.NumberFormat(current).format(value)
          : value,
      ]),
    ),
  );
}
export function useLocale() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getLocale,
    () => "id-ID" as Locale,
  );
}
export function hasTranslation(key: string) {
  return key in resources[current] || key in errorMessages;
}
export function initializeLocale() {
  setLocale(current);
}
