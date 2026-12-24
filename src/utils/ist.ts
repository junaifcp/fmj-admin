// src/utils/ist.ts
// India Standard Time for the admin (docs/email-marketing-ses locked 11): the API stores
// and answers UTC ISO strings; the admin reads and types IST. IST is UTC+05:30 all year
// (no daylight saving), so converting a typed IST time needs no time-zone data.

export const IST_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60 * 1000;

type IstStyle = "datetime" | "date" | "time" | "short";

const FORMATS: Record<IstStyle, Intl.DateTimeFormatOptions> = {
  datetime: { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true },
  date: { day: "numeric", month: "short", year: "numeric" },
  time: { hour: "numeric", minute: "2-digit", hour12: true },
  short: { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true },
};

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options);
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-IN", { ...options, timeZone: IST_TIME_ZONE });
    formatters.set(key, f);
  }
  return f;
}

/** "24 Dec 2026, 10:00 am" in IST; "—" for nothing. */
export function formatIst(
  value: string | number | Date | null | undefined,
  style: IstStyle | Intl.DateTimeFormatOptions = "datetime"
): string {
  if (value === null || value === undefined || value === "") return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return formatter(typeof style === "string" ? FORMATS[style] : style).format(d);
}

/**
 * A `datetime-local` value typed in IST ("2026-12-25T10:00") as the UTC ISO string the API
 * takes ("2026-12-25T04:30:00.000Z"). Null when the value isn't a full date and time.
 */
export function istInputToUtcIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi, s || 0) - IST_OFFSET_MS;
  const check = new Date(utc + IST_OFFSET_MS);
  // Reject dates that roll over (e.g. 31 Feb).
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return new Date(utc).toISOString();
}

/** The `datetime-local` value (IST, to the minute) for a UTC time. */
export function utcToIstInput(value: string | number | Date): string {
  const d = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  return d.toISOString().slice(0, 16);
}

/** Today's IST date as a `date` input value ("2026-12-24"). */
export function istToday(now: number = Date.now()): string {
  return new Date(now + IST_OFFSET_MS).toISOString().slice(0, 10);
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "5 minutes ago", "yesterday", "in 2 hours"; past a week, the IST date. */
export function formatRelativeIst(value: string | number | Date | null | undefined, now: number = Date.now()): string {
  if (value === null || value === undefined || value === "") return "—";
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = t - now;
  const abs = Math.abs(diff);
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  if (abs < MIN) return "just now";
  if (abs < HOUR) return relative.format(Math.round(diff / MIN), "minute");
  if (abs < DAY) return relative.format(Math.round(diff / HOUR), "hour");
  if (abs < 7 * DAY) return relative.format(Math.round(diff / DAY), "day");
  return formatIst(value, "date");
}
