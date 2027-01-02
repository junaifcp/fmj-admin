// Lead flow 7.1 (docs/fitmyjob-recruiter-crm/phases/07.1): how fmj-admin shows a CRM lead.
// The step keys and tones mirror the backend services/recruiter/crm/leadSteps.ts (and the
// recruiter app's logic/leadSteps.ts); the backend sends the label, this file only adds
// the colour. Pure, so it runs under `node --test`.

export type LeadTone = "gray" | "blue" | "amber" | "orange" | "green";

/** Step → tone, as the recruiter app colours it. Red stays for errors only (locked 11). */
const STEP_TONES: Readonly<Record<string, LeadTone>> = {
  not_contacted: "gray",
  contacted: "blue",
  // Locked 93 (owner 2026-12-19): Follow up after Contacted.
  contacted_follow_up: "amber",
  qualified: "blue",
  follow_up: "amber",
  app_installed: "blue",
  plan_presented: "blue",
  plan_follow_up: "amber",
  link_sent: "orange",
  not_paid: "orange",
  unreachable: "gray",
  future_lead: "green",
  not_interested: "gray",
  plan_not_interested: "gray",
  converted: "green",
  // Locked 107 (owner 2027-01-01): No response after a plan.
  no_response_closed: "gray",
  unpaid_closed: "gray",
  spam: "gray",
  job_seeker: "gray",
  // Locked 91 (owner 2026-12-19): Converted is open until one of these closes it.
  placed_closed: "green",
  refund_closed: "gray",
};

/** Badge classes per tone (Tailwind palette; fmj-admin has no fmj-* pill tokens). */
export const LEAD_TONE_CLASSES: Readonly<Record<LeadTone, string>> = {
  gray: "border-transparent bg-muted text-muted-foreground",
  blue: "border-transparent bg-blue-50 text-blue-700",
  amber: "border-transparent bg-amber-50 text-amber-800",
  orange: "border-transparent bg-orange-50 text-orange-700",
  green: "border-transparent bg-green-50 text-green-700",
};

export interface LeadChip {
  label: string;
  tone: LeadTone;
  /** "Open" or "Lost"; null on Placed and Future lead, which are neither (CRM locked 111). */
  stage: "Open" | "Lost" | null;
}

/** Closed in the data, but never called lost: Placed is a good result, a Future lead reopens. */
const NOT_LOST: readonly string[] = ["placed_closed", "future_lead"];

/** The Lead column chip; null when the company has no live lead. */
export function leadChip(
  lead: { stage: string; step: string; stepLabel?: string | null } | null | undefined,
): LeadChip | null {
  if (!lead) return null;
  // Locked 91: Converted is open; leads converted before the migration still say closed.
  const open = lead.stage !== "closed" || lead.step === "converted";
  return {
    label: lead.stepLabel?.trim() || lead.step,
    tone: STEP_TONES[lead.step] ?? "gray",
    stage: open ? "Open" : NOT_LOST.includes(lead.step) ? null : "Lost",
  };
}

/** "+919876543210" → "919876543210" for wa.me; null when there are no digits. */
export function waDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 6 ? digits : null;
}

export interface HandoverRowView {
  contactName: string;
  /** Shown text: the full number (admins see it), or "No phone". */
  phoneText: string;
  telHref: string | null;
  waHref: string | null;
  note: string;
  recruiter: string;
}

/** One row of the Job seeker hand-overs table. */
export function handoverRowView(row: {
  contact: { name: string | null; phone: string | null; whatsapp: string | null; phoneMasked?: string | null };
  recruiter: { name: string };
  note: string | null;
}): HandoverRowView {
  const phone = row.contact.phone?.trim() || null;
  const wa = waDigits(row.contact.whatsapp || phone);
  return {
    contactName: row.contact.name?.trim() || "No contact name",
    phoneText: phone ?? (row.contact.phoneMasked?.trim() || "No phone"),
    telHref: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null,
    waHref: wa ? `https://wa.me/${wa}` : null,
    note: row.note?.trim() || "—",
    recruiter: row.recruiter.name?.trim() || "Recruiter",
  };
}

/** The nav count: "99+" past 99, nothing at 0. */
export function navCountText(n: number | null | undefined): string | null {
  if (!n || n <= 0) return null;
  return n > 99 ? "99+" : String(n);
}

/** react-query keys for the hand-overs; Mark handled invalidates `all` (list + nav count). */
export const jobSeekerKeys = {
  all: ["admin-crm", "job-seeker-leads"] as const,
  list: (handled: boolean, page: number) => ["admin-crm", "job-seeker-leads", handled, page] as const,
  count: ["admin-crm", "job-seeker-leads", "count"] as const,
};
