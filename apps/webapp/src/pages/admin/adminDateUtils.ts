/** "YYYY-MM-DD" for the given instant, as a calendar day in `timezone` — used to bucket bookings by day. */
export function dateKeyInTimezone(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );
}

export function todayKeyInTimezone(timezone: string): string {
  return dateKeyInTimezone(new Date().toISOString(), timezone);
}

export function formatTimeShort(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function formatDayHeading(dateKey: string, timezone: string): string {
  // dateKey is a plain "YYYY-MM-DD"; render it at noon to stay clear of any DST edge case.
  const d = new Date(`${dateKey}T12:00:00`);
  return new Intl.DateTimeFormat("ru-RU", { timeZone: timezone, day: "numeric", month: "long", weekday: "long" }).format(d);
}

export function formatDateTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
