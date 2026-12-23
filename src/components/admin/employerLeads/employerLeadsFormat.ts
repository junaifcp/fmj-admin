// Meta employer leads 2.1 (docs/meta-employer-leads/phases/02.1): how fmj-admin shows
// imported Meta leads and an upload preview. Pure, so it runs under `node --test`.
import type {
  AdLeadCountKey,
  AdLeadImportCounts,
  AdLeadItem,
  AdLeadLinkedVia,
  AdLeadListParams,
  AdLeadListStatus,
  AdLeadRowStatus,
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

const LIST_STATUSES: readonly AdLeadListStatus[] = [
  "on_desk",
  "taken",
  "closed",
  "account_created",
  "job_posted",
  "merged",
  "removed",
  "job_seeker",
];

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
  item: Pick<AdLeadItem, "status" | "stage" | "step" | "stepLabel" | "jobsPosted" | "linkedVia">,
): Pill {
  switch (item.status) {
    case "removed":
      return { label: "Removed", tone: "gray" };
    case "merged":
      return { label: "Merged into a company", tone: "violet" };
    case "account_created":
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
