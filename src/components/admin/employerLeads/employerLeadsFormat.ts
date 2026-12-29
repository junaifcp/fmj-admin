// Meta employer leads 2.1 (docs/meta-employer-leads/phases/02.1): how fmj-admin shows
// imported Meta leads and an upload preview. Pure, so it runs under `node --test`.
// Employer lead conversion 4.1 (docs/employer-lead-conversion/phases/04.1): the labels of
// a row's plan, a lead's conversion state and its reasons; the tabs of locked 44.
import type {
  AdLeadConversion,
  AdLeadCountKey,
  AdLeadImportCounts,
  AdLeadItem,
  AdLeadLinkedVia,
  AdLeadList,
  AdLeadListParams,
  AdLeadListStatus,
  AdLeadRowStatus,
  AdLeadTab,
  AdLeadUploadResult,
  AdLeadUploadRow,
  CityPlaceItem,
  CityPlaceStatus,
  ConversionError,
  ConversionReason,
  ConversionState,
  RowPlan,
} from "../../../types/employerAdLeads.ts";
import { leadChip } from "../recruiters/leadFormat.ts";

export type AdTone = "gray" | "blue" | "amber" | "orange" | "green" | "violet" | "red";

/** Badge classes per tone (Tailwind palette, as leadFormat.ts). Red is for errors only. */
export const AD_TONE_CLASSES: Readonly<Record<AdTone, string>> = {
  gray: "border-transparent bg-muted text-muted-foreground",
  blue: "border-transparent bg-blue-50 text-blue-700",
  amber: "border-transparent bg-amber-50 text-amber-800",
  orange: "border-transparent bg-orange-50 text-orange-700",
  green: "border-transparent bg-green-50 text-green-700",
  violet: "border-transparent bg-violet-50 text-violet-700",
  red: "border-transparent bg-red-50 text-red-700",
};

export interface Pill {
  label: string;
  tone: AdTone;
}

// ── List ───────────────────────────────────────────────────────────────────────

export const LIST_TABS: ReadonlyArray<{ key: AdLeadCountKey | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "on_desk", label: "On desk" },
  { key: "taken", label: "Taken" },
  { key: "closed", label: "Closed" },
  // Recruiter posting removal 3.1: the value stays `account_created`; employers sign up themselves.
  { key: "account_created", label: "Signed up" },
  { key: "job_posted", label: "Job posted" },
  { key: "merged", label: "Merged" },
  { key: "removed", label: "Removed" },
];

/**
 * The tabs once the backend has the conversion (locked 44), in the page's order. On desk and
 * Taken are the old flow's leads and go at the cut-over.
 */
export const CONVERSION_TABS: ReadonlyArray<{ key: AdLeadTab; label: string; legacy?: true }> = [
  { key: "needs_review", label: "Needs review" },
  { key: "ready", label: "Ready" },
  { key: "converting", label: "Converting" },
  { key: "converted", label: "Converted" },
  { key: "existing", label: "Existing" },
  { key: "closed", label: "Closed" },
  { key: "removed", label: "Removed" },
  { key: "on_desk", label: "On desk", legacy: true },
  { key: "taken", label: "Taken", legacy: true },
];

/** The tab the page opens on. */
export const DEFAULT_TAB: AdLeadTab = "needs_review";

/**
 * Not one of locked 44's tabs: the leads whose employer signed up through the old sign-up
 * link (or was linked by a recruiter) are `account_created` and would be on no tab. The
 * value also lists the converted leads, so the label says what they share.
 */
export const WITH_ACCOUNT_TAB = { key: "account_created", label: "With account" } as const;

const CONVERSION_TAB_KEYS = new Set<string>(CONVERSION_TABS.map((t) => t.key));
/** Values only a backend with the conversion accepts. */
const NEW_ONLY_STATUSES = new Set<string>(["needs_review", "ready", "converting", "converted", "existing"]);

export const isConversionTab = (v: unknown): v is AdLeadTab => typeof v === "string" && CONVERSION_TAB_KEYS.has(v);
/** An older backend answers 400 to these. */
export const isNewOnlyStatus = (v: unknown): boolean => typeof v === "string" && NEW_ONLY_STATUSES.has(v);

const LIST_STATUSES: readonly AdLeadListStatus[] = [
  "on_desk",
  "taken",
  "closed",
  "account_created",
  "job_posted",
  "merged",
  "removed",
  "job_seeker",
  "needs_review",
  "ready",
  "converting",
  "converted",
  "existing",
];

/**
 * The `status` the list is asked for. With the conversion tabs, no status in the URL means
 * the default tab; on an older backend it means every lead, as before, and a value only the
 * new backend knows is dropped.
 */
export function listStatusFor(
  status: AdLeadListStatus | undefined,
  conversionTabs: boolean,
): AdLeadListStatus | undefined {
  if (conversionTabs) return status ?? DEFAULT_TAB;
  return isNewOnlyStatus(status) ? undefined : status;
}

/** A tab's count: `meta.counts`, and `data.counts` for the With account tab. */
export function tabCount(list: Pick<AdLeadList, "counts" | "tabCounts"> | undefined, key: string): number {
  if (!list) return 0;
  if (key === WITH_ACCOUNT_TAB.key) return list.counts?.account_created ?? 0;
  return list.tabCounts?.[key as AdLeadTab] ?? 0;
}

// ── Conversion: state, reasons, errors ─────────────────────────────────────────

/** Locked 13's order. */
export const CONVERSION_REASONS: readonly ConversionReason[] = [
  "no_email",
  "email_other_role",
  "email_deleted",
  "no_company_name",
  "no_role",
  "title_unclear",
  "place_not_found",
  "place_too_broad",
  "place_outside_india",
  "check_failed",
];

const REASON_LABELS: Readonly<Record<ConversionReason, string>> = {
  no_email: "No email",
  email_other_role: "Email is used by another kind of account",
  email_deleted: "Email belongs to a deleted account",
  no_company_name: "No company name",
  no_role: "No job role",
  title_unclear: "Job role is not clear",
  place_not_found: "City not found",
  place_too_broad: "City is too broad",
  place_outside_india: "City is outside India",
  check_failed: "Could not check, will try again",
};

export const reasonLabel = (r: ConversionReason | string): string =>
  REASON_LABELS[r as ConversionReason] ?? String(r);

export const isConversionReason = (v: unknown): v is ConversionReason =>
  typeof v === "string" && (CONVERSION_REASONS as readonly string[]).includes(v);

export const CONVERSION_STATES: readonly ConversionState[] = [
  "checking",
  "needs_review",
  "ready",
  "queued",
  "converting",
  "converted",
  "failed",
];

const STATE_PILLS: Readonly<Record<ConversionState, Pill>> = {
  checking: { label: "Still checking", tone: "gray" },
  needs_review: { label: "Needs review", tone: "amber" },
  ready: { label: "Ready", tone: "blue" },
  queued: { label: "Queued", tone: "violet" },
  converting: { label: "Converting", tone: "violet" },
  converted: { label: "Converted", tone: "green" },
  failed: { label: "Failed", tone: "red" },
};

export const statePill = (s: ConversionState | string): Pill =>
  STATE_PILLS[s as ConversionState] ?? { label: String(s), tone: "gray" };

export const CONVERSION_ERRORS: readonly ConversionError[] = [
  "draft_failed",
  "place_failed",
  "account_conflict",
  "company_conflict",
  "unknown",
];

const ERROR_LABELS: Readonly<Record<ConversionError, string>> = {
  draft_failed: "The job text could not be written",
  place_failed: "The place could not be loaded",
  account_conflict: "The email is now used by another account",
  company_conflict: "The employer already has another company",
  unknown: "Something went wrong",
};

/** Why a conversion failed, in words. */
export const errorLabel = (e: ConversionError | string | null | undefined): string =>
  ERROR_LABELS[e as ConversionError] ?? ERROR_LABELS.unknown;

type PillItem = Pick<AdLeadItem, "status" | "stage" | "step" | "stepLabel" | "jobsPosted" | "linkedVia"> & {
  conversion?: Pick<AdLeadConversion, "state" | "jobId"> | null;
};

/**
 * The Status cell. A lead that still waits (pending, or the old flow's on desk and open
 * taken) shows its conversion state; `sub` then says where the old flow has it. Every other
 * lead, and one that was never checked, shows its status as before.
 */
export function leadPills(item: PillItem): { main: Pill; sub: string | null } {
  const status = leadStatusPill(item);
  const state = item.conversion?.state;
  const waiting =
    item.status === "pending" || item.status === "on_desk" || (item.status === "taken" && item.stage === "open");
  if (!state || !waiting) return { main: status, sub: null };
  return { main: statePill(state), sub: item.status === "pending" ? null : status.label };
}

/** True while the server is still checking the lead: the table asks again soon. */
export const isChecking = (item: { conversion?: { state: string } | null }): boolean =>
  item.conversion?.state === "checking";

/** The Job title cell: the posted job's title, else the clean title of the check. */
export function leadJobTitle(item: Pick<AdLeadItem, "job" | "conversion">): string | null {
  return item.job?.title?.trim() || item.conversion?.title?.text?.trim() || null;
}

/** True when any row carries what the conversion adds, so its columns are worth showing. */
export const hasConversion = (rows: ReadonlyArray<Pick<AdLeadItem, "conversion">>): boolean =>
  rows.some((r) => !!r.conversion);

/** Every lead once: Job posted is part of Account created. */
export function allCount(counts: Partial<Record<AdLeadCountKey, number>> | undefined): number {
  if (!counts) return 0;
  return (["on_desk", "taken", "closed", "account_created", "merged", "removed"] as const).reduce(
    (sum, k) => sum + (counts[k] ?? 0),
    0,
  );
}

/**
 * The Status column. Taken leads show their lead step, coloured as in the CRM. A linked lead
 * (`account_created`) reads how it was linked (recruiter posting removal 3.1): "Signed up"
 * (the employer signed up), "Linked" (a recruiter's Link account), or the old "Account
 * created" for a hand-over from before (`linkedVia` null). "Job posted" wins once they post.
 */
export function leadStatusPill(
  item: Pick<AdLeadItem, "status" | "stage" | "step" | "stepLabel" | "jobsPosted" | "linkedVia"> & {
    conversion?: { state: string; jobId: string | null } | null;
  },
): Pill {
  switch (item.status) {
    case "removed":
      return { label: "Removed", tone: "gray" };
    case "closed":
      return { label: "Closed", tone: "gray" };
    case "pending":
      return { label: "Waiting", tone: "blue" };
    case "merged":
      // Employer lead conversion 3.3: the employer was on FitMyJob; the job went to their company.
      if (item.conversion?.state === "converted") {
        return item.conversion.jobId
          ? { label: "Job added", tone: "green" }
          : { label: "Job already open", tone: "violet" };
      }
      return { label: "Merged into a company", tone: "violet" };
    case "account_created":
      if (item.linkedVia === "import") return { label: "Converted", tone: "green" };
      if (item.jobsPosted > 0) return { label: "Job posted", tone: "green" };
      if (item.linkedVia === "signup") return { label: "Signed up", tone: "green" };
      if (item.linkedVia === "recruiter") return { label: "Linked", tone: "green" };
      return { label: "Account created", tone: "green" };
    case "taken": {
      const chip = leadChip({ stage: item.stage, step: item.step, stepLabel: item.stepLabel });
      if (item.stage === "closed") return { label: `Closed · ${chip?.label ?? item.step}`, tone: "gray" };
      return { label: chip?.label ?? item.step, tone: chip?.tone ?? "gray" };
    }
    default:
      return { label: "On desk", tone: "blue" };
  }
}

/** The drawer's "Linked via" row; null is an older hand-over, where the recruiter made the account. */
export function linkedViaLabel(via: AdLeadLinkedVia | null | undefined): string {
  if (via === "import") return "Created from the lead";
  if (via === "signup") return "Employer sign-up";
  if (via === "recruiter") return "Recruiter";
  return "Recruiter-created account";
}

/** Monthly salary from the parsed numbers: "₹16,000–₹18,000", "Up to ₹20,000"; null if none. */
export function salaryRange(min: number | null | undefined, max: number | null | undefined): string | null {
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  const lo = typeof min === "number" ? min : null;
  const hi = typeof max === "number" ? max : null;
  if (lo !== null && hi !== null) return lo === hi ? inr(lo) : `${inr(lo)}–${inr(hi)}`;
  if (hi !== null) return `Up to ${inr(hi)}`;
  if (lo !== null) return `From ${inr(lo)}`;
  return null;
}

export const genderLabel = (g: string | null | undefined): string =>
  g === "male" ? "Male" : g === "female" ? "Female" : "Any gender";

export const platformLabel = (p: string | null | undefined): string =>
  p === "ig" ? "Instagram" : p === "fb" ? "Facebook" : "Meta";

/** "Sales Executive · Kochi", without the missing parts. */
/** A Meta question key ("do_you_offer_food?") as a label ("Do you offer food?"). */
export function answerLabel(key: string): string {
  const t = key.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : key;
}

export function roleCityLine(form: { role: string | null; city: string | null }): string {
  return [form.role, form.city].filter((x) => x && x.trim()).join(" · ") || "—";
}

/** The list filters from the page URL; unknown or bad values are dropped. */
export function readListParams(search: URLSearchParams): AdLeadListParams & { page: number } {
  const status = search.get("status") as AdLeadListStatus | null;
  const date = (k: string) => {
    const v = search.get(k);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  };
  const id = (k: string) => {
    const v = search.get(k);
    return v && /^[0-9a-fA-F]{24}$/.test(v) ? v : undefined;
  };
  const text = (k: string, max: number) => search.get(k)?.trim().slice(0, max) || undefined;
  return {
    status: status && LIST_STATUSES.includes(status) ? status : undefined,
    q: text("q", 100),
    campaign: text("campaign", 300),
    recruiterId: id("recruiter"),
    // 4.1: the two filters of Needs review.
    reason: isConversionReason(search.get("reason")) ? (search.get("reason") as ConversionReason) : undefined,
    holdFor: id("holder"),
    batchId: id("batch"),
    from: date("from"),
    to: date("to"),
    page: Math.max(1, Math.floor(Number(search.get("page"))) || 1),
  };
}

// ── Upload ─────────────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Checked before the upload; the server checks again. Null when the file is fine. */
export function fileProblem(file: { name: string; size: number }): string | null {
  if (!/\.(xlsx|csv)$/i.test(file.name.trim())) return "Upload an .xlsx or .csv file.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "This file is larger than 5 MB.";
  return null;
}

export const ROW_STATUS_ORDER: readonly AdLeadRowStatus[] = [
  "new",
  "existing_employer",
  "existing_claimed",
  "duplicate_phone",
  "already_imported",
  "invalid",
];

const ROW_STATUS: Readonly<Record<AdLeadRowStatus, Pill>> = {
  new: { label: "New", tone: "green" },
  existing_employer: { label: "Already on FitMyJob", tone: "blue" },
  existing_claimed: { label: "Held by a recruiter", tone: "violet" },
  duplicate_phone: { label: "Same phone again", tone: "amber" },
  already_imported: { label: "Already imported", tone: "gray" },
  invalid: { label: "Not valid", tone: "red" },
};

export const rowStatusPill = (s: AdLeadRowStatus): Pill => ROW_STATUS[s] ?? { label: s, tone: "gray" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What Import will do with this preview. */
export function importPlan(counts: AdLeadImportCounts) {
  const added = counts.new + counts.existing_employer;
  const merged = counts.existing_claimed;
  const folded = counts.duplicate_phone;
  const skipped = counts.already_imported + counts.invalid;
  const leads = added + merged;
  return {
    canImport: leads + folded > 0,
    buttonLabel: leads > 0 ? `Import ${plural(leads, "lead", "leads")}` : folded > 0 ? "Import" : "Nothing to import",
    added,
    merged,
    folded,
    skipped,
  };
}

/** The line under the preview: what Import will do, row by row. */
export function importSummary(counts: AdLeadImportCounts): string {
  const p = importPlan(counts);
  const is = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    p.added ? `${is(p.added, "goes", "go")} to the Job desk.` : null,
    p.merged ? `${is(p.merged, "goes", "go")} to the recruiter already holding the company.` : null,
    p.folded ? `${is(p.folded, "is", "are")} added to an open lead with the same phone.` : null,
    p.skipped ? `${is(p.skipped, "is", "are")} skipped.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The toast after a real import (counts from the server's answer). */
export function importToast(counts: AdLeadImportCounts): { title: string; description: string | undefined } {
  const p = importPlan(counts);
  const title = `Imported ${plural(p.added + p.merged, "lead", "leads")} · ${p.skipped} skipped`;
  const parts = [
    p.merged ? `${plural(p.merged, "lead", "leads")} went to the recruiter holding the company` : null,
    p.folded ? `${plural(p.folded, "form", "forms")} added to an open lead with the same phone` : null,
  ].filter(Boolean);
  return { title, description: parts.length ? `${parts.join(". ")}.` : undefined };
}

// ── Upload, with the plan of each row (employer lead conversion 4.1) ───────────

/** The order of the preview's filter chips. */
export const PLAN_ORDER: readonly RowPlan[] = [
  "convert",
  "add_job",
  "needs_review",
  "checking",
  "fold",
  "already_imported",
  "invalid",
];

const PLAN_PILLS: Readonly<Record<RowPlan, Pill>> = {
  convert: { label: "Create account, company and job", tone: "green" },
  add_job: { label: "Add job to their company", tone: "blue" },
  needs_review: { label: "Needs review", tone: "amber" },
  checking: { label: "Still checking", tone: "gray" },
  fold: { label: "Same phone as an open lead", tone: "violet" },
  already_imported: { label: "Already imported", tone: "gray" },
  invalid: { label: "Not valid", tone: "red" },
};

export const planPill = (p: RowPlan | string): Pill => PLAN_PILLS[p as RowPlan] ?? { label: String(p), tone: "gray" };

/** False for the answer of a backend from before the conversion: the old preview is shown. */
export const hasPlans = (result: Pick<AdLeadUploadResult, "rows">): boolean => result.rows.some((r) => !!r.plan);

/** How many rows have each plan, counted from the rows shown. */
export function planCounts(rows: ReadonlyArray<Pick<AdLeadUploadRow, "plan">>): Record<RowPlan, number> {
  const out = Object.fromEntries(PLAN_ORDER.map((p) => [p, 0])) as Record<RowPlan, number>;
  for (const r of rows) if (r.plan && r.plan in out) out[r.plan] += 1;
  return out;
}

/** The count strip above the preview. */
export function planStrip(rows: ReadonlyArray<Pick<AdLeadUploadRow, "plan">>): string {
  const c = planCounts(rows);
  return [
    `${c.convert} to create`,
    `${c.add_job} to add a job`,
    `${c.needs_review} ${c.needs_review === 1 ? "needs" : "need"} review`,
    c.checking ? `${c.checking} still checking` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The Why not cell: the reasons; for a row that makes no lead, the server's note. */
export function whyNot(row: Pick<AdLeadUploadRow, "plan" | "reasons" | "message">): string {
  if (row.reasons?.length) return row.reasons.map(reasonLabel).join(" · ");
  if (row.plan === "fold" || row.plan === "already_imported" || row.plan === "invalid") return row.message ?? "";
  return "";
}

/** The line under the preview, for rows with a plan. It holds whatever the server's mode is. */
export function planSummary(rows: ReadonlyArray<Pick<AdLeadUploadRow, "plan">>): string {
  const c = planCounts(rows);
  const ready = c.convert + c.add_job;
  const skipped = c.already_imported + c.invalid;
  const is = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    ready ? `${is(ready, "is", "are")} ready to convert.` : null,
    c.needs_review ? `${is(c.needs_review, "waits", "wait")} under Needs review.` : null,
    c.checking ? `${is(c.checking, "is", "are")} checked after Import.` : null,
    c.fold ? `${is(c.fold, "is", "are")} added to an open lead with the same phone.` : null,
    skipped ? `${is(skipped, "is", "are")} skipped.` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The toast after a real import. `queued` says what the server did with the ready rows:
 * above 0 they are being converted; 0 with ready rows means conversion is off.
 */
export function importDoneToast(result: Pick<AdLeadUploadResult, "counts" | "rows" | "queued">): {
  title: string;
  description: string | undefined;
} {
  if (!hasPlans(result)) return importToast(result.counts);
  const queued = result.queued ?? 0;
  if (queued > 0) {
    return {
      title: queued === 1 ? "1 lead is being converted." : `${queued} leads are being converted.`,
      description: undefined,
    };
  }
  const c = planCounts(result.rows);
  if (c.convert + c.add_job > 0) {
    return { title: "Imported. Conversion is off, so nothing was created.", description: undefined };
  }
  const p = importPlan(result.counts);
  return { title: `Imported ${plural(p.added + p.merged, "lead", "leads")} · ${p.skipped} skipped`, description: undefined };
}

// ── City names (employer lead conversion 4.3) ──────────────────────────────────

/** The sheet's tabs. "Found" lets an admin correct a wrong automatic match. */
export const CITY_TABS: ReadonlyArray<{ key: CityPlaceStatus; label: string }> = [
  { key: "unresolved", label: "Not found" },
  { key: "admin", label: "Set by us" },
  { key: "auto", label: "Found" },
];

/** The spellings with the most waiting leads first; the server's order (newest change) otherwise. */
export function sortCityPlaces<T extends Pick<CityPlaceItem, "waiting">>(items: readonly T[]): T[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => b.item.waiting - a.item.waiting || a.i - b.i)
    .map((x) => x.item);
}

export const waitingLabel = (n: number): string =>
  n === 1 ? "1 lead waiting" : n > 0 ? `${n} leads waiting` : "No lead waiting";

/** The toast after a place was set. */
export const recheckedToast = (n: number): string => (n === 1 ? "1 lead checked again." : `${n} leads checked again.`);

/**
 * The line under a spelling. Not found: the reason, and what Google matched when it
 * matched something (a state, a place abroad). Otherwise the place it stands for.
 */
export function cityPlaceLine(item: Pick<CityPlaceItem, "status" | "reason" | "label">): string {
  if (item.status !== "unresolved") return item.label || "No place";
  const why = reasonLabel(item.reason ?? "place_not_found");
  return item.label ? `${why} · Google found: ${item.label}` : why;
}

/** "City names (12)"; no number until it is known. */
export const cityNamesLabel = (n: number | null | undefined): string =>
  typeof n === "number" ? `City names (${n})` : "City names";
