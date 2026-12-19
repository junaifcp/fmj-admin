// Follow-ups done (owner 2026-12-19, CRM locked 88): the IST day helpers and words for
// Recruiters → Follow-ups done. The day is "YYYY-MM-DD" in IST (UTC+5:30, no daylight
// saving), today by default and never in the future (the backend answers 400 for one).
// Pure, so it runs under `node --test`.

export const followUpsDoneKeys = {
  all: ["admin-crm", "follow-ups-done"] as const,
  day: (day: string) => ["admin-crm", "follow-ups-done", day] as const,
};

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Today's IST day, "2026-12-19". */
export function istToday(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** A real calendar day ("2026-02-30" is not). */
export function isDay(value: string | null | undefined): value is string {
  const m = value ? DAY_RE.exec(value) : null;
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

/** The day `delta` days away ("2026-12-19", -1 → "2026-12-18"). */
export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + delta * DAY_MS).toISOString().slice(0, 10);
}

/** ?day= as shown: a real day up to today, else today. */
export function parseDayParam(raw: string | null, now: Date): string {
  const today = istToday(now);
  return isDay(raw) && raw <= today ? raw : today;
}

/** Next day is off on today (no future days). */
export const canGoNext = (day: string, now: Date) => day < istToday(now);

/** "Fri 19 Dec"; the year only when it isn't this year ("Mon 29 Dec 2025"). */
export function dayLabel(day: string, now: Date): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const sameYear = istToday(now).slice(0, 4) === String(y);
  return `${weekday} ${d} ${MONTHS[m - 1]}${sameYear ? "" : ` ${y}`}`;
}

/** The total card's heading: "Follow-ups done today" or "… on Fri 19 Dec". */
export function totalHeading(day: string, now: Date): string {
  if (day === istToday(now)) return "Follow-ups done today";
  if (day === shiftDay(istToday(now), -1)) return "Follow-ups done yesterday";
  return `Follow-ups done on ${dayLabel(day, now)}`;
}

/** "12 companies · 3 ad leads" under the total (singular at 1). */
export function splitLine(companies: number, adLeads: number): string {
  return `${companies} compan${companies === 1 ? "y" : "ies"} · ${adLeads} ad lead${adLeads === 1 ? "" : "s"}`;
}
