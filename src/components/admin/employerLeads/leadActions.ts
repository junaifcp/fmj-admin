// Meta employer leads 2.1: which row actions a lead allows, and where its company opens.
// Kept out of the components so React fast refresh works.
// Employer lead conversion 4.2 (docs/employer-lead-conversion/phases/04.2): which action
// the drawer offers a lead, what an edit sends, and how an API error reads. Pure, so it
// runs under `node --test` (relative imports with the .ts extension, no @ alias).
import type {
  AdLeadConvertMany,
  AdLeadDetail,
  AdLeadEdit,
  AdLeadGender,
  AdLeadItem,
  AdLeadListParams,
  ConversionReason,
} from "../../../types/employerAdLeads.ts";
import { PATHS, jobDetailPath } from "../../../routes/paths.ts";
import { reasonLabel } from "./employerLeadsFormat.ts";

export const companyHref = (companyId: string) =>
  `${PATHS.ADMIN.HIRING.COMPANIES}?tab=all&open=${encodeURIComponent(companyId)}`;

export const jobHref = (jobId: string) => jobDetailPath(jobId);

/** Release to desk: taken and still open (not closed, not handed over). */
export const canRelease = (l: Pick<AdLeadItem, "status" | "stage">) => l.status === "taken" && l.stage === "open";
/** Remove: until an account exists. A lead that waits to be converted (`pending`) counts too. */
export const canRemove = (l: Pick<AdLeadItem, "status">) =>
  l.status === "on_desk" || l.status === "taken" || l.status === "pending";

// ── What the drawer offers ─────────────────────────────────────────────────────

export type LeadAction = "save_check" | "convert" | "retry" | "reopen" | "open_company";

export interface LeadOffer {
  /** The drawer's button; null when there is none. */
  action: LeadAction | null;
  /** The edit form is shown (locked 45). */
  canEdit: boolean;
  /** A line in place of, or beside, the button. */
  note: string | null;
}

type OfferLead = Pick<AdLeadItem, "status" | "stage" | "companyId"> & {
  conversion?: { state: string } | null;
  company?: { id: string } | null;
};

const BUSY_NOTE = "Converting…";
const CHECKING_NOTE = "Still checking";

/**
 * The phase's "Actions by state" table, plus the statuses it leaves out:
 * - `removed`, and a taken lead its recruiter closed: nothing.
 * - a lead with an account (`account_created`), and a `merged` lead that was converted or
 *   never checked: Open company.
 * - a `merged` lead with a check: it can be edited and tried again, but Convert answers
 *   409 for it (it does not wait), so a ready one gets no button.
 * - a waiting lead that was never checked: Save and check (the edit runs its first check).
 */
export function leadOffer(l: OfferLead): LeadOffer {
  const state = l.conversion?.state ?? null;
  const openCompany: LeadAction | null = (l.company?.id ?? l.companyId) ? "open_company" : null;
  const none = (note: string | null = null): LeadOffer => ({ action: null, canEdit: false, note });

  if (l.status === "removed") return none();
  if (l.status === "closed") return { action: "reopen", canEdit: false, note: "Closed. Reopen it to convert it." };
  if (l.status === "account_created") return { action: openCompany, canEdit: false, note: null };
  if (l.status === "taken" && l.stage === "closed") return none("Closed by the recruiter who took it.");
  const merged = l.status === "merged";
  if (merged && (!state || state === "converted")) return { action: openCompany, canEdit: false, note: null };

  switch (state) {
    case "checking":
      return none(CHECKING_NOTE);
    case "queued":
    case "converting":
      return none(BUSY_NOTE);
    case "converted":
      return { action: openCompany, canEdit: false, note: null };
    case "failed":
      return { action: "retry", canEdit: true, note: null };
    case "ready":
      return merged
        ? { action: null, canEdit: true, note: "Merged into a company at import, so Convert is not offered." }
        : { action: "convert", canEdit: true, note: null };
    default:
      // needs_review, or a waiting lead that was never checked.
      return { action: "save_check", canEdit: true, note: null };
  }
}

/** True while the server works on the lead: the drawer asks again soon. */
export const isMoving = (l: { conversion?: { state: string } | null }): boolean =>
  ["checking", "queued", "converting"].includes(l.conversion?.state ?? "");

// ── The edit form ──────────────────────────────────────────────────────────────

export type EditField =
  | "email"
  | "fullName"
  | "companyName"
  | "role"
  | "city"
  | "salaryMin"
  | "salaryMax"
  | "gender";

export const EDIT_FIELDS: readonly EditField[] = [
  "email",
  "fullName",
  "companyName",
  "role",
  "city",
  "salaryMin",
  "salaryMax",
  "gender",
];

const REASON_FIELDS: Readonly<Record<ConversionReason, EditField | null>> = {
  no_email: "email",
  email_other_role: "email",
  email_deleted: "email",
  no_company_name: "companyName",
  no_role: "role",
  title_unclear: "role",
  place_not_found: "city",
  place_too_broad: "city",
  place_outside_india: "city",
  // Not about a field: the check itself did not finish.
  check_failed: null,
};

/** The field a reason is shown beside; null for one that belongs to no field. */
export const reasonField = (r: ConversionReason | string): EditField | null =>
  REASON_FIELDS[r as ConversionReason] ?? null;

/** The reasons of one field, in words. */
export function fieldReasons(reasons: readonly string[] | undefined, field: EditField): string[] {
  return (reasons ?? []).filter((r) => reasonField(r) === field).map((r) => reasonLabel(r));
}

/** The form's values: every box is text. */
export interface EditValues {
  email: string;
  fullName: string;
  companyName: string;
  role: string;
  city: string;
  salaryMin: string;
  salaryMax: string;
  gender: AdLeadGender;
}

/** What the admin picked from the title list and the place search. */
export interface EditPicks {
  title: { id: string; name: string } | null;
  place: { placeId: string; label: string } | null;
}

export const NO_PICKS: EditPicks = { title: null, place: null };

type EditLead = Pick<AdLeadDetail, "form" | "contact">;

const num = (n: number | null | undefined) => (typeof n === "number" ? String(n) : "");

export function editValuesOf(lead: EditLead): EditValues {
  return {
    email: lead.contact.email ?? "",
    fullName: lead.contact.fullName ?? "",
    companyName: lead.form.companyName ?? "",
    role: lead.form.role ?? "",
    city: lead.form.city ?? "",
    salaryMin: num(lead.form.salaryMin),
    salaryMax: num(lead.form.salaryMax),
    gender: lead.form.gender ?? "any",
  };
}

export const SALARY_LIMIT = 10_000_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "16,000" or "₹16000" as a number; "" as null; anything else is not a salary. */
function parseSalary(text: string): number | null | "bad" {
  const t = text.replace(/[₹,\s]/g, "");
  if (!t) return null;
  if (!/^\d+$/.test(t)) return "bad";
  const n = Number(t);
  return n <= SALARY_LIMIT ? n : "bad";
}

/**
 * What `PATCH /:id` gets: the changed fields only. A box that had a value cannot be
 * emptied (the server refuses an empty text); salaries can, to null. A picked title or
 * place is sent with whatever else changed, and wins on the server.
 */
export function editBody(
  lead: EditLead,
  v: EditValues,
  picks: EditPicks = NO_PICKS,
): { body: AdLeadEdit; errors: Partial<Record<EditField, string>>; changed: boolean } {
  const before = editValuesOf(lead);
  const body: AdLeadEdit = {};
  const errors: Partial<Record<EditField, string>> = {};

  for (const f of ["email", "fullName", "companyName", "role", "city"] as const) {
    const now = v[f].trim();
    if (now === before[f].trim()) continue;
    if (!now) errors[f] = "This cannot be empty.";
    else if (f === "email" && !EMAIL.test(now)) errors[f] = "Enter a valid email address.";
    else body[f] = now;
  }

  const lo = parseSalary(v.salaryMin);
  const hi = parseSalary(v.salaryMax);
  const bad = `Whole rupees from 0 to ${SALARY_LIMIT.toLocaleString("en-IN")}.`;
  if (lo === "bad") errors.salaryMin = bad;
  if (hi === "bad") errors.salaryMax = bad;
  if (lo !== "bad" && hi !== "bad") {
    const loWas = lead.form.salaryMin ?? null;
    const hiWas = lead.form.salaryMax ?? null;
    if (lo !== loWas || hi !== hiWas) {
      if (lo !== null && hi !== null && lo > hi) errors.salaryMin = "The lowest salary is more than the highest.";
      else {
        if (lo !== loWas) body.salaryMin = lo;
        if (hi !== hiWas) body.salaryMax = hi;
      }
    }
  }

  if (v.gender !== before.gender) body.gender = v.gender;
  if (picks.title) body.title = { titleId: picks.title.id };
  if (picks.place) body.placeId = picks.place.placeId;

  return { body, errors, changed: Object.keys(body).length > 0 };
}

// ── API errors ─────────────────────────────────────────────────────────────────

export interface LeadApiError {
  status: number | null;
  /** The server's code: LEAD_BUSY, LEAD_NOT_WAITING, NOT_READY, CONVERT_OFF, NOT_FAILED, CONFLICT, VALIDATION_ERROR… */
  code: string | null;
  message: string;
  /** `details.field` of a refused field. */
  field: string | null;
  /** `details.reason` of a refused place. */
  reason: string | null;
  /** `details.reasons` of NOT_READY. */
  reasons: string[];
  /** The request check's list (`path`, `message`). */
  paths: Array<{ path: string; message: string }>;
}

/** Reads the normalized error of apiClient.ts (`status`, and the server body under `original`). */
export function leadApiError(e: unknown): LeadApiError {
  const err = (typeof e === "object" && e !== null ? e : {}) as {
    status?: number;
    message?: string;
    original?: { response?: { data?: { error?: { code?: unknown; details?: unknown } } } };
  };
  const body = err.original?.response?.data?.error;
  const details = body?.details;
  const obj = (details && typeof details === "object" && !Array.isArray(details) ? details : {}) as {
    field?: unknown;
    reason?: unknown;
    reasons?: unknown;
  };
  const str = (x: unknown) => (typeof x === "string" && x ? x : null);
  return {
    status: typeof err.status === "number" ? err.status : null,
    code: str(body?.code),
    message: str(err.message) ?? "Something went wrong. Try again.",
    field: str(obj.field),
    reason: str(obj.reason),
    reasons: Array.isArray(obj.reasons) ? obj.reasons.filter((r): r is string => typeof r === "string") : [],
    paths: Array.isArray(details)
      ? details
          .filter((d): d is { path: string; message: string } => !!d && typeof d === "object")
          .map((d) => ({ path: String(d.path ?? ""), message: String(d.message ?? "") }))
      : [],
  };
}

/** The server's field names that are not the form's. */
const SERVER_FIELD: Readonly<Record<string, EditField>> = { title: "role", titleId: "role", placeId: "city" };

const formField = (name: string): EditField | null =>
  (EDIT_FIELDS as readonly string[]).includes(name) ? (name as EditField) : (SERVER_FIELD[name] ?? null);

/** A refused edit (400) as a message beside each field; empty when it names none. */
export function fieldErrors(err: LeadApiError): Partial<Record<EditField, string>> {
  const out: Partial<Record<EditField, string>> = {};
  if (err.status !== 400) return out;
  if (err.field) {
    const f = formField(err.field);
    // A picked place that is not a city or district in India carries its reason.
    if (f) out[f] = err.reason ? reasonLabel(err.reason) : err.message;
  }
  for (const p of err.paths) {
    const f = p.path
      .split(".")
      .map(formField)
      .find((x): x is EditField => !!x);
    if (f && !out[f]) out[f] = p.message || "This value was refused.";
  }
  return out;
}

/** A 409 of Edit, Convert, Retry or Reopen in words. */
export function conflictText(err: LeadApiError): string {
  switch (err.code) {
    case "CONVERT_OFF":
      return "Conversion is turned off on the server.";
    case "LEAD_BUSY":
      return "This lead is being converted or is already converted.";
    case "LEAD_NOT_WAITING":
      return "This lead is not waiting any more.";
    case "NOT_READY":
      return err.reasons.length
        ? `This lead is not ready: ${err.reasons.map((r) => reasonLabel(r)).join(", ")}.`
        : "This lead is not ready.";
    case "NOT_FAILED":
      return "Only a lead that failed can be tried again.";
    case "ALREADY_SIGNED_IN":
      return "The employer has signed in. They can change details in their own account.";
    case "EMAIL_TAKEN":
      return "Another account uses this email.";
    case "CONFLICT":
      return "The lead changed while you had it open. It was loaded again.";
    default:
      return err.message;
  }
}

// ── Convert ────────────────────────────────────────────────────────────────────

/** The confirm sentence (step 3). An employer already on FitMyJob gets a job only (locked 33). */
export function convertSentence(
  company: string | null | undefined,
  route: "new_employer" | "existing_employer" | null | undefined,
): string {
  const name = company?.trim() || "this lead";
  return route === "existing_employer"
    ? `${name} is already on FitMyJob. This adds a live job to their account.`
    : `This creates an employer account, a company and a live job for ${name}.`;
}

/** The same sentence for many leads. */
export const convertManySentence = (n: number): string =>
  n === 1
    ? "This creates an employer account, a company and a live job for 1 lead."
    : `This creates an employer account, a company and a live job for each of ${n} leads.`;

/** `POST /convert` with `all`: the Ready tab with the table's filters. No paging keys. */
export function convertAllBody(filters: AdLeadListParams): AdLeadConvertMany {
  const body: Extract<AdLeadConvertMany, { all: true }> = { all: true, status: "ready" };
  for (const k of ["recruiterId", "campaign", "batchId", "from", "to", "q"] as const) {
    const v = filters[k];
    if (v) body[k] = v;
  }
  return body;
}

/** The toast after Convert selected or Convert all ready. */
export function convertManyToast(r: { queued: number; skipped: number }): { title: string; description?: string } {
  const title =
    r.queued === 0
      ? "No lead was queued."
      : r.queued === 1
        ? "1 lead is being converted."
        : `${r.queued} leads are being converted.`;
  const description = r.skipped > 0 ? `${r.skipped} skipped: not ready any more, or already being converted.` : undefined;
  return { title, description };
}

/** The welcome email's result on a converted lead. */
export function welcomeLabel(w: "sent" | "failed" | "skipped" | null | undefined, noEmail = false): string {
  if (w === "sent") return "Sent";
  if (w === "failed") return "Could not be sent";
  // Locked 54: an old lead converted without telling the employer.
  if (w === "skipped" && noEmail) return "Not sent (converted without an email)";
  if (w === "skipped") return "Not sent (the employer already had an account)";
  return "—";
}

// ── Change sign-in email (4.3, locked 46) ──────────────────────────────────────

type EmailLead = {
  conversion?: { state: string } | null;
  account?: { signedIn: boolean; leadMade: boolean } | null;
};

/** The link shows only for a converted lead whose account was made from it and never signed in to. */
export const canChangeEmail = (l: EmailLead): boolean =>
  l.conversion?.state === "converted" && !!l.account && l.account.leadMade && !l.account.signedIn;

/** Checked before the call; the server checks again. Null when the address is fine. */
export function emailProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Enter the new email.";
  return EMAIL.test(t) ? null : "Enter a valid email address.";
}

/** A refused Change email in words. */
export function changeEmailError(err: LeadApiError): string {
  if (err.status === 409) return conflictText(err);
  if (err.reason === "not_lead_made") return "This account was not made from an ad lead, so its email is not changed here.";
  return err.message;
}

/** The toast after Change email (step 9). */
export function changeEmailToast(welcome: "sent" | "failed"): { title: string; description?: string } {
  return welcome === "sent"
    ? { title: "Email changed. Welcome email sent." }
    : {
        title: "Email changed. Welcome email could not be sent.",
        description: "Press Change sign-in email again with the same address to send it.",
      };
}
