export const TIMEZONE = "Asia/Jakarta";
export function today(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number(value.slice(0, 4)) >= 1900 &&
    Number(value.slice(0, 4)) <= 2100 &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function addDays(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function period(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("INVALID_PERIOD");
  const [y, m] = month.split("-").map(Number);
  return {
    start: month + "-01",
    end: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
    previous: new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7),
  };
}
export function occurrences(
  start: string,
  frequency: "once" | "weekly" | "monthly" | "yearly",
  from: string,
  to: string,
  end?: string,
) {
  if (!validDate(start) || !validDate(from) || !validDate(to))
    throw new Error("INVALID_DATE");
  const last = end && end < to ? end : to,
    dates: string[] = [];
  if (frequency === "once")
    return start >= from && start <= last ? [start] : [];
  const anchor = new Date(start + "T00:00:00Z");
  let n = 0;
  if (frequency === "weekly")
    n = Math.max(
      0,
      Math.floor((Date.parse(from) - Date.parse(start)) / 604800000),
    );
  if (frequency === "monthly")
    n = Math.max(
      0,
      (Number(from.slice(0, 4)) - anchor.getUTCFullYear()) * 12 +
        Number(from.slice(5, 7)) -
        anchor.getUTCMonth() -
        1,
    );
  if (frequency === "yearly")
    n = Math.max(0, Number(from.slice(0, 4)) - anchor.getUTCFullYear());
  for (let i = n; i < n + 12000; i++) {
    let date: string;
    if (frequency === "weekly") date = addDays(start, i * 7);
    else {
      const y =
          anchor.getUTCFullYear() +
          (frequency === "yearly"
            ? i
            : Math.floor((anchor.getUTCMonth() + i) / 12)),
        m =
          frequency === "yearly"
            ? anchor.getUTCMonth()
            : (anchor.getUTCMonth() + i) % 12,
        day = Math.min(
          anchor.getUTCDate(),
          new Date(Date.UTC(y, m + 1, 0)).getUTCDate(),
        );
      date = new Date(Date.UTC(y, m, day)).toISOString().slice(0, 10);
    }
    if (date > last) break;
    if (date >= from) dates.push(date);
  }
  return dates;
}
