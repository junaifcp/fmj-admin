// src/components/admin/conversion/conversionFormat.ts
// Admin Matching & conversion: the page's text. 3.1 adds the date labels, 3.2 the filter
// chips, 3.3 the table cells. No React and no "@/" imports, so it runs under `node --test`
// (see conversionFormat.test.ts).
import type { ConversionJobRow, MatchFacts } from "../../../types/conversion.ts";
import { countAt } from "../jobPipeline/matchSliderRules.ts";
import {
  CONVERSION_DEFAULTS,
  CONVERSION_STATUSES,
  RANGE_LABELS,
  STATUS_LABELS,
  type ConversionState,
  dayTime,
  istToday,
} from "./conversionUrl.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** India has no daylight saving: IST is always UTC+5:30. */
const IST_OFFSET_MS = 330 * 60_000;

/** "2026-12-01" → "1 Dec 2026" (or "1 Dec" without the year); "" when not a real day. */
export function dayLabel(day: string, withYear = true): string {
  const t = dayTime(day);
  if (t === null) return "";
  const d = new Date(t);
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return withYear ? `${base} ${d.getUTCFullYear()}` : base;
}

/**
 * The summary's resolved range as text: "1 Dec – 20 Dec 2026", "20 Dec 2026" for one day,
 * "21 Nov 2025 – 20 Dec 2026" across years, "All time" with no bounds.
 */
export function rangeLabel(range: { from: string | null; to: string | null } | null | undefined): string {
  if (!range || (!range.from && !range.to)) return "All time";
  if (!range.from || !range.to) return dayLabel(range.from ?? range.to ?? "");
  if (range.from === range.to) return dayLabel(range.to);
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  return `${dayLabel(range.from, !sameYear)} – ${dayLabel(range.to)}`;
}

/** An instant in IST: "21 Dec 2026, 05:42 IST"; "" when missing or not a date. */
export function istDateTimeLabel(iso: string | null | undefined): string {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (!Number.isFinite(t)) return "";
  const d = new Date(t + IST_OFFSET_MS);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} IST`;
}

/** "2026-12-05" → a local Date at midnight (the calendar works in local days). */
export function dayToLocalDate(day: string): Date | undefined {
  const t = dayTime(day);
  if (t === null) return undefined;
  const d = new Date(t);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** A local Date (the calendar's pick) → "2026-12-05". */
export function localDateToDay(d: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** "1,234" in the Indian grouping the admin uses elsewhere. */
export const countText = (n: number): string => n.toLocaleString("en-IN");

// ---------------------------------------------------------------------------
// Active filter chips (3.2)
// ---------------------------------------------------------------------------

export interface FilterChip {
  key: string;
  label: string;
  /** What × writes (through withChange, so the page goes back to 1). */
  remove: Partial<ConversionState>;
  /** A sidebar filter (counted on the phone's Filters button); the search is not. */
  panel: boolean;
}

/** A title key as a label when no option has named it yet: "sales executive" → "Sales executive". */
export const keyAsLabel = (key: string) => (key ? key[0].toUpperCase() + key.slice(1) : key);

/**
 * One chip per filter that is not at its default, in the panel's order, then the search.
 * The threshold has its own "Reset to 80%" and hides no row (locked 8), so it gets none;
 * the card is the plan, so neither does it.
 */
export function filterChips(
  s: ConversionState,
  names: { title: (key: string) => string | undefined; recruiter: (id: string) => string | undefined },
): FilterChip[] {
  const d = CONVERSION_DEFAULTS;
  const chips: FilterChip[] = [];
  if (s.titles.length) {
    const first = names.title(s.titles[0]) ?? keyAsLabel(s.titles[0]);
    chips.push({
      key: "titles",
      label: s.titles.length === 1 ? `Title: ${first}` : `Titles: ${first} +${s.titles.length - 1}`,
      remove: { titles: [] },
      panel: true,
    });
  }
  if (s.range !== d.range) {
    chips.push({
      key: "range",
      label: `Posted: ${s.range === "custom" ? rangeLabel({ from: s.from, to: s.to }) : RANGE_LABELS[s.range]}`,
      remove: { range: d.range },
      panel: true,
    });
  }
  const status = CONVERSION_STATUSES.filter((x) => s.status.includes(x));
  if (status.join(",") !== d.status.join(",")) {
    chips.push({
      key: "status",
      label: `Status: ${status.map((x) => STATUS_LABELS[x]).join(", ")}`,
      remove: { status: [...d.status] },
      panel: true,
    });
  }
  if (s.refund !== d.refund) {
    chips.push({
      key: "refund",
      label: s.refund === "refund" ? "Refund · closed" : "Not refund",
      remove: { refund: d.refund },
      panel: true,
    });
  }
  if (s.postedBy) {
    chips.push({
      key: "postedBy",
      label: s.postedBy === "employer" ? "Posted by employers" : "Posted by recruiters",
      remove: { postedBy: null },
      panel: true,
    });
  }
  if (s.recruiterId) {
    chips.push({
      key: "recruiterId",
      label: `Recruiter: ${names.recruiter(s.recruiterId) ?? "one recruiter"}`,
      remove: { recruiterId: null },
      panel: true,
    });
  }
  if (s.hasMatches) {
    chips.push({ key: "hasMatches", label: "Only with matches", remove: { hasMatches: false }, panel: true });
  }
  if (s.q.trim()) {
    chips.push({ key: "q", label: `Search: “${s.q.trim()}”`, remove: { q: "" }, panel: false });
  }
  return chips;
}

// ---------------------------------------------------------------------------
// The jobs table (3.3)
// ---------------------------------------------------------------------------

/** The ranked pool's cap (backend PICKS_POOL_MAX): a capped count shows as "1,000+". */
export const POOL_CAP = 1000;

/**
 * The Matching count at `min`%, as the backend's `matchesAt` (conversionRules.ts): null
 * when not computed yet or nothing to match on; the cap when the pool was capped and `min`
 * is at or below its lowest kept percent (locked 19); else the histogram's count
 * (matchSliderRules `countAt`).
 */
export function matchCountAt(
  match: Pick<MatchFacts, "histogram" | "capped" | "floor" | "noInputs"> | null | undefined,
  min: number,
): number | null {
  if (!match || match.noInputs) return null;
  const value = Math.max(0, Math.min(100, min));
  if (match.capped && match.floor !== null && value <= match.floor) return POOL_CAP;
  return countAt(match.histogram, value);
}

export type MatchingCellView =
  | { kind: "pending"; text: string; tooltip: string }
  | { kind: "none"; text: string; tooltip: string }
  | {
      kind: "count";
      text: string;
      count: number;
      /** "1,000+": more people match than the pool holds. */
      overCap: boolean;
      /** Locked 22: an old stats version keeps its value, marked "Updating". */
      stale: boolean;
      tooltip: string;
    };

/** Locked 18–23: the Matching cell of a row at the live slider value. */
export function matchingCellOf(row: Pick<ConversionJobRow, "match">, liveMin: number): MatchingCellView {
  const m = row.match;
  if (!m) return { kind: "pending", text: "Pending", tooltip: "Counting matches…" };
  if (m.noInputs) {
    return { kind: "none", text: "—", tooltip: "Nothing to match on (no skills or job title)" };
  }
  const count = matchCountAt(m, liveMin) ?? 0;
  const overCap = m.capped && m.floor !== null && Math.max(0, Math.min(100, liveMin)) <= m.floor;
  const asOf = istDateTimeLabel(m.computedAt);
  return {
    kind: "count",
    text: overCap ? `${countText(POOL_CAP)}+` : countText(count),
    count,
    overCap,
    stale: m.stale,
    tooltip: m.stale ? "Updating" : asOf ? `Matches as of ${asOf}` : "Matches",
  };
}

/** Locked 14: the company's city and region, else the job's city. */
export function companyLocationOf(row: Pick<ConversionJobRow, "company" | "jobCity">): string {
  return row.company?.location?.trim() || row.jobCity?.trim() || "—";
}

/** The last page for a total (at least 1). */
export const lastPageOf = (total: number, limit: number): number => Math.max(1, Math.ceil(total / limit));

/** "Showing 26–50 of 312 jobs"; "No jobs" for none. */
export function pageRange(page: number, limit: number, total: number): string {
  if (total <= 0) return "No jobs";
  const from = Math.min((page - 1) * limit + 1, total);
  const to = Math.min(page * limit, total);
  const noun = total === 1 ? "job" : "jobs";
  return from === to
    ? `Showing ${countText(from)} of ${countText(total)} ${noun}`
    : `Showing ${countText(from)}–${countText(to)} of ${countText(total)} ${noun}`;
}

/** An instant's IST day as "5 Dec 2026"; "" when missing. */
const istDayLabel = (iso: string | null | undefined) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isFinite(t) ? dayLabel(istToday(new Date(t))) : "";
};

/** "₹2,999 paid on 5 Dec 2026", for the plan's Paid mark; null when the plan isn't paid. */
export function paidTooltip(row: Pick<ConversionJobRow, "plan" | "paid">): string | null {
  if (row.plan.source !== "paid") return null;
  if (row.paid) {
    const rupees = (row.paid.amountPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    return `₹${rupees} paid on ${istDayLabel(row.paid.paidAt)}`;
  }
  // Paid through the CRM's mirror with no payment row (locked 5 b).
  const on = istDayLabel(row.plan.since);
  return on ? `Paid on ${on}` : "Paid";
}

/** Locked 3: the company's live CRM lead is closed as Refund. */
export const isRefundRow = (row: Pick<ConversionJobRow, "leadStep">): boolean =>
  row.leadStep?.key === "refund_closed";

// ---------------------------------------------------------------------------
// Export menu (3.4)
// ---------------------------------------------------------------------------

/**
 * The server's cap (`ADMIN_EXPORT_MAX_ROWS`, locked 27). The server is the judge; the menu
 * only warns before asking.
 */
export const EXPORT_MAX_ROWS = 50_000;

const jobsNoun = (n: number) => `${countText(n)} ${n === 1 ? "job" : "jobs"}`;

export interface ExportItemView {
  /** "This list (1,234 jobs)"; without the count while it is unknown. */
  label: string;
  disabled: boolean;
  /** The line under the label when the item can't be used, or "Counting…". */
  note: string | null;
}

/**
 * One menu item. `count` is the number the page already has (the table's total for
 * "This list", the summary's total for "All three plans"), or null while it isn't known:
 * `loading` says whether it is on its way. An unknown count that isn't loading (its read
 * failed) leaves the item usable; the server still checks the size.
 */
export function exportItemOf(
  name: string,
  count: number | null,
  loading: boolean,
  max: number = EXPORT_MAX_ROWS,
): ExportItemView {
  if (count === null) {
    return loading
      ? { label: name, disabled: true, note: "Counting…" }
      : { label: name, disabled: false, note: null };
  }
  const label = `${name} (${jobsNoun(count)})`;
  if (count === 0) return { label, disabled: true, note: "No jobs to export" };
  if (count > max) return { label, disabled: true, note: "Too many rows: narrow the filters" };
  return { label, disabled: false, note: null };
}

/** The button while the file is made: "Preparing 1,234 jobs…". */
export const preparingText = (count: number | null): string =>
  count === null ? "Preparing the file…" : `Preparing ${jobsNoun(count)}…`;

/** The success toast: "Downloaded 1,234 jobs" (`X-Export-Rows`, else the menu's count). */
export const downloadedText = (rows: number | null, count: number | null): string => {
  const n = rows ?? count;
  return n === null ? "Downloaded" : `Downloaded ${jobsNoun(n)}`;
};

/**
 * The error toast. A 413 carries the server's "N rows match. Narrow the filter…"; any
 * other failure gets one plain line.
 */
export function exportFailureMessage(err: unknown): string {
  const e = err as { status?: unknown; message?: unknown } | null;
  return e?.status === 413 && typeof e.message === "string" && e.message.trim()
    ? e.message
    : "Export failed. Try again.";
}
