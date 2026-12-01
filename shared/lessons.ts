import id from "./locales/id/education.json";
import en from "./locales/en/education.json";
import type { Locale } from "./locale.ts";
export const lessonDefinitions = [
  { id: "buffer", answer: 1, minutes: 3 },
  { id: "irregular", answer: 0, minutes: 3 },
  { id: "debt", answer: 1, minutes: 4 },
  { id: "safety", answer: 2, minutes: 3 },
] as const;
export function getLessons(locale: Locale = "id-ID") {
  const resource = locale === "en-US" ? en : id;
  return lessonDefinitions.map((def) => ({
    ...def,
    ...resource[def.id],
    duration:
      new Intl.NumberFormat(locale).format(def.minutes) +
      (locale === "en-US" ? " min" : " menit"),
  }));
}
export const lessons = getLessons();
