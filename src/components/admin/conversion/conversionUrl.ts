// src/components/admin/conversion/conversionUrl.ts
// Admin Matching & conversion 3.1 (docs/admin-matching-conversion/phases/03.1-page-shell-and-cards.md):
// the page's state ⇄ its URL, and the API query built from it. No React and no "@/"
// imports, so it runs under `node --test` (see conversionUrl.test.ts).
//
// - Defaults (locked 8, 9, 10, 15) are never written, so a clean URL is the default view.
// - readConversionUrl drops a bad value and uses the default, so an old or hand-typed link
//   never sends the API a 400.
// - withChange: every change resets the page, except a page move, and a threshold move
//   that can't change which rows are listed.
// - jobsApiQuery (3.3): the table's query carries `min` only when it changes the rows.
import type { ConversionJobSort, PlanKey } from "../../../types/conversion.ts";

// ---------------------------------------------------------------------------
// Names (api-contract "Shared query parameters", locked decisions)
// ---------------------------------------------------------------------------

/** Locked 6: card order. */
export const PLAN_KEYS: readonly PlanKey[] = ["free_post", "hire_assist", "smart_hire"];
export const PLAN_LABELS: Readonly<Record<PlanKey, string>> = {
  free_post: "Free post",
  hire_assist: "HireAssist",
  smart_hire: "SmartHire",
};

export const RANGE_PRESETS = [
  "today",
  "7d",
  "30d",
  "this_month",
  "last_month",
  "all",
  "custom",
] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
/** Locked 10. */
export const RANGE_LABELS: Readonly<Record<RangePreset, string>> = {
  today: "Today",
  "7d": "7 days",
  "30d": "30 days",
  this_month: "This month",
  last_month: "Last month",
  all: "All time",
  custom: "Custom",
};

/** Locked 9: `removed` = removed by an admin, whatever the job status. */
export const CONVERSION_STATUSES = ["active", "paused", "closed", "removed"] as const;
export type ConversionStatus = (typeof CONVERSION_STATUSES)[number];
export const STATUS_LABELS: Readonly<Record<ConversionStatus, string>> = {
  active: "Active",
  paused: "Paused",
  closed: "Closed",
  removed: "Removed",
};

/** Locked 3. */
export const REFUND_FILTERS = ["any", "refund", "not_refund"] as const;
export type RefundFilter = (typeof REFUND_FILTERS)[number];

export const POSTED_BY_FILTERS = ["employer", "recruiter"] as const;
export type PostedByFilter = (typeof POSTED_BY_FILTERS)[number];

/** Locked 15. */
export const JOB_SORTS: readonly ConversionJobSort[] = ["posted", "matches", "applied"];
export const PAGE_SIZES = [25, 50, 100] as const;

export const MATCH_STEP = 5;
/** Locked 10: a custom range spans at most this many IST days, both ends in. */
export const MAX_RANGE_DAYS = 366;
/** Locked 11. */
export const MAX_TITLES = 50;
/** api-contract: `q` is at most this long. */
export const MAX_QUERY_LENGTH = 100;

// ---------------------------------------------------------------------------
// The state
// ---------------------------------------------------------------------------

export interface ConversionState {
  /** The selected card; null = none (the table is closed). */
  plan: PlanKey | null;
  range: RangePreset;
  /** IST days, YYYY-MM-DD, both in; set only when range is "custom". */
  from: string | null;
  to: string | null;
  /** In CONVERSION_STATUSES order, no repeats. */
  status: ConversionStatus[];
  /** Title keys (titleKey), no repeats, at most MAX_TITLES. */
  titles: string[];
  refund: RefundFilter;
  postedBy: PostedByFilter | null;
  /** 24 hex characters, lower case. */
  recruiterId: string | null;
  /** The search text; "" = none. */
  q: string;
  /** 0–100, a multiple of MATCH_STEP. */
  min: number;
  hasMatches: boolean;
  sort: ConversionJobSort;
  page: number;
  limit: number;
}

/** The URL's keys, in the order writeConversionUrl writes them. */
export const CONVERSION_URL_KEYS = [
  "plan",
  "range",
  "from",
  "to",
  "status",
  "titles",
  "refund",
  "postedBy",
  "recruiterId",
  "q",
  "min",
  "hasMatches",
  "sort",
  "page",
  "limit",
] as const;

const DEFAULT_STATUS: readonly ConversionStatus[] = ["active", "paused", "closed"];

/** Locked 8 (min 80), 9 (status), 10 (30 days), 15 (newest posted, 25 rows). */
export const CONVERSION_DEFAULTS: Readonly<ConversionState> = Object.freeze({
  plan: null,
  range: "30d",
  from: null,
  to: null,
  status: [...DEFAULT_STATUS],
  titles: [],
  refund: "any",
  postedBy: null,
  recruiterId: null,
  q: "",
  min: 80,
  hasMatches: false,
  sort: "posted",
  page: 1,
  limit: 25,
});

const isOneOf = <T extends string>(v: string, list: readonly T[]): v is T =>
  (list as readonly string[]).includes(v);

// ---------------------------------------------------------------------------
// IST days (locked 1, 10)
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;
/** India has no daylight saving: IST is always UTC+5:30. */
const IST_OFFSET_MS = 330 * 60_000;

/** Today's IST calendar day, YYYY-MM-DD. */
export const istToday = (now: Date): string =>
  new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** "2026-12-05" → that day at 00:00 UTC (ms), or null when it is not a real date. */
export function dayTime(day: string | null | undefined): number | null {
  const m = typeof day === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  return check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d
    ? t
    : null;
}

/** The day `n` days after `day` (n may be negative). */
export const addDays = (day: string, n: number): string =>
  new Date((dayTime(day) ?? 0) + n * DAY_MS).toISOString().slice(0, 10);

/**
 * Why a custom From–To can't be used (the server's resolveRange messages), or null when it
 * can: both real days, From ≤ To, no day after today, at most MAX_RANGE_DAYS days.
 */
export function customRangeError(
  from: string | null | undefined,
  to: string | null | undefined,
  today: string,
): string | null {
  const first = dayTime(from);
  const last = dayTime(to);
  if (first === null || last === null) return "Pick both dates.";
  if (first > last) return "From must be on or before To.";
  if (last > (dayTime(today) ?? 0)) return "Dates can't be in the future.";
  if (Math.round((last - first) / DAY_MS) + 1 > MAX_RANGE_DAYS) {
    return `Pick at most ${MAX_RANGE_DAYS} days.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Title keys (locked 11; the backend's conversionRules titleKey)
// ---------------------------------------------------------------------------

const TRAILING_PUNCTUATION = /[\s.,;:\-–—]+$/u;

/**
 * Lower case, trimmed, inner whitespace collapsed to one space, trailing `. , ; : - – —`
 * and spaces removed: the server folds every `titles` item the same way.
 */
export function titleKey(title: unknown): string {
  return String(title ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(TRAILING_PUNCTUATION, "");
}

/**
 * In the page URL a key escapes only `%` and `,`, so "sales executive" reads as
 * `titles=sales+executive`. Decoding with decodeURIComponent undoes it, and so does the
 * server, which accepts either form.
 */
const urlTitleItem = (key: string) => key.replace(/%/g, "%25").replace(/,/g, "%2C");

function readTitles(raw: string): string[] {
  const out: string[] = [];
  for (const item of raw.split(",")) {
    let decoded = item;
    try {
      decoded = decodeURIComponent(item);
    } catch {
      // A bare "%" typed into the URL: take the item as it is.
    }
    const key = titleKey(decoded);
    if (key && !out.includes(key)) out.push(key);
    if (out.length === MAX_TITLES) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// URL ⇄ state
// ---------------------------------------------------------------------------

/** The page's state from its URL. A bad value is dropped (its default is used). */
export function readConversionUrl(params: URLSearchParams, today: string): ConversionState {
  const get = (k: string) => (params.get(k) ?? "").trim();
  const s: ConversionState = {
    ...CONVERSION_DEFAULTS,
    status: [...DEFAULT_STATUS],
    titles: [],
  };

  const plan = get("plan");
  if (isOneOf(plan, PLAN_KEYS)) s.plan = plan;

  const range = get("range");
  if (range === "custom") {
    const from = get("from");
    const to = get("to");
    if (customRangeError(from, to, today) === null) {
      s.range = "custom";
      s.from = from;
      s.to = to;
    }
  } else if (isOneOf(range, RANGE_PRESETS)) {
    s.range = range;
  }

  const picked = new Set(get("status").split(",").map((x) => x.trim()));
  const status = CONVERSION_STATUSES.filter((x) => picked.has(x));
  if (status.length) s.status = status;

  s.titles = readTitles(get("titles"));

  const refund = get("refund");
  if (isOneOf(refund, REFUND_FILTERS)) s.refund = refund;

  const postedBy = get("postedBy");
  if (isOneOf(postedBy, POSTED_BY_FILTERS)) s.postedBy = postedBy;

  const recruiterId = get("recruiterId");
  if (/^[0-9a-f]{24}$/i.test(recruiterId)) s.recruiterId = recruiterId.toLowerCase();

  s.q = get("q").slice(0, MAX_QUERY_LENGTH).trim();

  const min = get("min");
  if (/^\d{1,3}$/.test(min)) {
    const n = Number(min);
    if (n <= 100 && n % MATCH_STEP === 0) s.min = n;
  }

  s.hasMatches = get("hasMatches") === "1";

  const sort = get("sort");
  if (isOneOf(sort, JOB_SORTS)) s.sort = sort;

  const page = get("page");
  if (/^\d{1,9}$/.test(page) && Number(page) >= 1) s.page = Number(page);

  const limit = get("limit");
  if (/^\d{1,3}$/.test(limit) && (PAGE_SIZES as readonly number[]).includes(Number(limit))) {
    s.limit = Number(limit);
  }

  return s;
}

const sameStatus = (a: readonly ConversionStatus[], b: readonly ConversionStatus[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** The state as URL params, in CONVERSION_URL_KEYS order, with every default left out. */
export function writeConversionUrl(s: ConversionState): URLSearchParams {
  const p = new URLSearchParams();
  const d = CONVERSION_DEFAULTS;
  if (s.plan) p.set("plan", s.plan);
  if (s.range !== d.range) p.set("range", s.range);
  if (s.range === "custom" && s.from && s.to) {
    p.set("from", s.from);
    p.set("to", s.to);
  }
  const status = CONVERSION_STATUSES.filter((x) => s.status.includes(x));
  if (status.length && !sameStatus(status, d.status)) p.set("status", status.join(","));
  if (s.titles.length) p.set("titles", s.titles.map(urlTitleItem).join(","));
  if (s.refund !== d.refund) p.set("refund", s.refund);
  if (s.postedBy) p.set("postedBy", s.postedBy);
  if (s.recruiterId) p.set("recruiterId", s.recruiterId);
  const q = s.q.trim();
  if (q) p.set("q", q);
  if (s.min !== d.min) p.set("min", String(s.min));
  if (s.hasMatches) p.set("hasMatches", "1");
  if (s.sort !== d.sort) p.set("sort", s.sort);
  if (s.page > 1) p.set("page", String(s.page));
  if (s.limit !== d.limit) p.set("limit", String(s.limit));
  return p;
}

/**
 * The state after a change. The page goes back to 1 on any change except a page move,
 * and except a threshold move that can't change the rows (sorted by date or applied,
 * with "Only jobs with matches" off: locked 8, the slider never hides a row by itself).
 * Leaving Custom drops From and To.
 */
export function withChange(s: ConversionState, patch: Partial<ConversionState>): ConversionState {
  const next: ConversionState = { ...s, ...patch };
  const keys = Object.keys(patch);
  const onlyMin = keys.length > 0 && keys.every((k) => k === "min");
  const keepPage =
    (keys.includes("page") && keys.every((k) => k === "page")) ||
    (onlyMin && next.sort !== "matches" && !next.hasMatches);
  if (!keepPage && !("page" in patch)) next.page = 1;
  if (next.range !== "custom") {
    next.from = null;
    next.to = null;
  }
  return next;
}

/**
 * Clear all (3.2): every filter back to its default (locked 7–10, 13), the search and the
 * threshold included. The selected card, the sort and the page size stay: they choose
 * what to look at, not which jobs count.
 */
export function clearFilters(s: ConversionState): ConversionState {
  return {
    ...CONVERSION_DEFAULTS,
    status: [...DEFAULT_STATUS],
    titles: [],
    plan: s.plan,
    sort: s.sort,
    limit: s.limit,
  };
}

/** Preset days as the server resolves them (conversionRules resolveRange), from today's IST day. */
export function resolvePreset(
  range: RangePreset,
  today: string,
): { from: string | null; to: string | null } {
  switch (range) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "this_month":
      return { from: `${today.slice(0, 8)}01`, to: today };
    case "last_month": {
      const end = addDays(`${today.slice(0, 8)}01`, -1);
      return { from: `${end.slice(0, 8)}01`, to: end };
    }
    case "all":
      return { from: null, to: null };
    default:
      // 30d, and Custom before its days are picked.
      return { from: addDays(today, -29), to: today };
  }
}

// ---------------------------------------------------------------------------
// The filter panel's draft (3.2)
// ---------------------------------------------------------------------------

/**
 * What the panel edits before Apply. The slider is not in it (locked 8: it moves the
 * counts at once), nor the search (straight into ?q=), the card, the sort or the page.
 */
export interface ConversionDraft {
  range: RangePreset;
  from: string | null;
  to: string | null;
  status: ConversionStatus[];
  titles: string[];
  refund: RefundFilter;
  postedBy: PostedByFilter | null;
  recruiterId: string | null;
  hasMatches: boolean;
}

/** The draft's fields, with From and To moving together with the range. */
const DRAFT_GROUPS: (keyof ConversionDraft)[][] = [
  ["range", "from", "to"],
  ["status"],
  ["titles"],
  ["refund"],
  ["postedBy"],
  ["recruiterId"],
  ["hasMatches"],
];

const sameValue = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((x, i) => x === b[i])
    : a === b;

const sameGroup = (a: ConversionDraft, b: ConversionDraft, group: (keyof ConversionDraft)[]) =>
  group.every((k) => sameValue(a[k], b[k]));

/** The draft the URL's state gives (the panel opens with it). */
export function draftFromUrl(s: ConversionState): ConversionDraft {
  return {
    range: s.range,
    from: s.from,
    to: s.to,
    status: [...s.status],
    titles: [...s.titles],
    refund: s.refund,
    postedBy: s.postedBy,
    recruiterId: s.recruiterId,
    hasMatches: s.hasMatches,
  };
}

/** Apply: the state with the draft written in, page back to 1. */
export function applyDraft(s: ConversionState, d: ConversionDraft): ConversionState {
  return withChange(s, { ...draftFromUrl({ ...s, ...d }) });
}

/** True when Apply would change nothing (the Apply button is then disabled). */
export function sameDraft(a: ConversionDraft, b: ConversionDraft): boolean {
  return DRAFT_GROUPS.every((g) => sameGroup(a, b, g));
}

/**
 * The URL changed under an open draft (the header date control, a chip's ×, Clear all):
 * take the new value of each field the URL changed and keep the admin's other unapplied
 * picks. From and To follow their range.
 */
export function rebaseDraft(
  draft: ConversionDraft,
  before: ConversionDraft,
  after: ConversionDraft,
): ConversionDraft {
  const next: ConversionDraft = { ...draft };
  for (const group of DRAFT_GROUPS) {
    if (sameGroup(before, after, group)) continue;
    for (const k of group) (next as unknown as Record<string, unknown>)[k] = after[k];
  }
  return next;
}

/** Tick or untick a status. The last ticked one can't be unticked (locked 9). */
export function toggleStatus(
  status: readonly ConversionStatus[],
  value: ConversionStatus,
  on: boolean,
): ConversionStatus[] {
  const next = on ? [...status, value] : status.filter((x) => x !== value);
  const ordered = CONVERSION_STATUSES.filter((x) => next.includes(x));
  return ordered.length ? ordered : [...status];
}

/** Pick or drop a title key; at most MAX_TITLES (locked 11). */
export function toggleTitle(titles: readonly string[], key: string, on: boolean): string[] {
  if (!on) return titles.filter((k) => k !== key);
  if (titles.includes(key) || titles.length >= MAX_TITLES) return [...titles];
  return [...titles, key];
}

// ---------------------------------------------------------------------------
// The API query (api-contract)
// ---------------------------------------------------------------------------

export interface ApiQueryOptions {
  /** Send the selected card's `plan` (`/jobs`). `/summary` leaves it out. */
  plan?: boolean;
  /** Send `sort`, `page` and `limit` (`/jobs`). */
  paging?: boolean;
}

/**
 * The api-contract params. `range`, `status` and `min` are always sent, so the server
 * answers for the values the page shows even if its defaults ever change. `titles` items
 * are each URL-encoded (`keys.map(encodeURIComponent).join(',')`), so a key may hold a comma.
 */
export function toApiQuery(s: ConversionState, opts: ApiQueryOptions = {}): Record<string, string> {
  const q: Record<string, string> = { range: s.range };
  if (s.range === "custom" && s.from && s.to) {
    q.from = s.from;
    q.to = s.to;
  }
  if (opts.plan && s.plan) q.plan = s.plan;
  const status = CONVERSION_STATUSES.filter((x) => s.status.includes(x));
  q.status = (status.length ? status : DEFAULT_STATUS).join(",");
  if (s.titles.length) q.titles = s.titles.map(encodeURIComponent).join(",");
  if (s.refund !== "any") q.refund = s.refund;
  if (s.postedBy) q.postedBy = s.postedBy;
  if (s.recruiterId) q.recruiterId = s.recruiterId;
  const text = s.q.trim();
  if (text) q.q = text;
  q.min = String(s.min);
  if (s.hasMatches) q.hasMatches = "1";
  if (opts.paging) {
    q.sort = s.sort;
    q.page = String(s.page);
    q.limit = String(s.limit);
  }
  return q;
}

/**
 * 3.3: the table's query. The rows' Matching counts come from their histograms at the
 * live threshold, so `min` goes to /jobs only when it changes which rows come back or
 * their order: sorted by matches, or "Only jobs with matches" (README "The design").
 * Without it, releasing the slider doesn't refetch the table.
 */
export function jobsApiQuery(s: ConversionState): Record<string, string> {
  const q = toApiQuery(s, { plan: true, paging: true });
  if (s.sort !== "matches" && !s.hasMatches) delete q.min;
  return q;
}

/** 3.4: what an export covers (locked 25). */
export type ExportScope = "list" | "all";

/**
 * 3.4: the export's query. It is built from the URL state, so the panel's unapplied draft
 * and the slider's live (unreleased) value never reach it: the file matches what the table
 * shows, at the committed `min`. It keeps the table's `sort` and sends no `page` or
 * `limit` (the server exports every row). "All three plans" leaves `plan` out.
 */
export function exportApiQuery(s: ConversionState, scope: ExportScope): Record<string, string> {
  const q = toApiQuery(s, { plan: scope === "list" });
  q.sort = s.sort;
  return q;
}
