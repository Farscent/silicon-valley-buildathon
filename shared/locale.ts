export const locales = ["id-ID", "en-US"] as const;
export type Locale = (typeof locales)[number];
export function normalizeLocale(value: unknown): Locale {
  return typeof value === "string" && value.toLowerCase().startsWith("en")
    ? "en-US"
    : "id-ID";
}
export function formatMoney(value: number, locale: Locale = "id-ID") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "IDR",
    currencyDisplay: locale === "en-US" ? "code" : "symbol",
    maximumFractionDigits: 0,
  }).format(value);
}
export function formatDate(value: string, locale: Locale = "id-ID") {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
export function interpolate(
  text: string,
  values: Record<string, string | number> = {},
) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    String(values[key] ?? `{{${key}}}`),
  );
}
