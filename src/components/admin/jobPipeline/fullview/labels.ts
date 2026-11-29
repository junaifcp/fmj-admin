// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/labels.ts; only imports changed.
// Candidate full view 10.2: the text the full-view sections show, kept out of the
// component files (fast refresh) and pure, so labels.test.ts runs under node:test.
import type {
  FullCanJoin,
  FullTimelineEntry,
  PickFullView,
  Remark,
} from "@/types/jobPipelineFullView";

/** The same labels as candidate-frontend's utils/proofTypes.ts. */
export const PROOF_TYPE_LABELS: Record<string, string> = {
  offer_letter: "Offer letter",
  relieving_letter: "Relieving letter",
  experience_letter: "Experience letter",
  promotion_letter: "Promotion letter",
  payslip: "Payslip",
  company_hr_email: "Company HR email",
  company_id_card: "Company ID card",
  degree_certificate: "Degree certificate",
  marksheet: "Marksheet",
  provisional_certificate: "Provisional certificate",
  course_certificate: "Course certificate",
  fms_certificate: "Fit My Skill certificate",
};

/** "Verified · Company HR email"; "Verified" when the type is unknown. */
export const verifiedLine = (proofType: string | null | undefined) => {
  const label = proofType ? PROOF_TYPE_LABELS[proofType] : null;
  return label ? `Verified · ${label}` : "Verified";
};

export const SOCIAL_LABELS = {
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
} as const;
export const SOCIAL_ORDER = ["linkedin", "instagram", "facebook"] as const;

export const TAG_LABELS: Record<NonNullable<FullTimelineEntry["tag"]>, string> =
  {
    current: "Current",
    promoted: "Promoted",
    first_job: "First job",
    course: "Course",
    open_to_work: "Open to work",
  };

export const BAR_LABELS = {
  study: "Study",
  work: "Work",
  break: "Break",
  looking: "Looking for job",
} as const;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** A length on the career path: "3 mo", "3 yrs", "1 yr 1 mo". */
export function durationShort(months: number): string {
  const n = Math.max(0, Math.round(months || 0));
  const y = Math.floor(n / 12);
  const m = n % 12;
  const years = y ? `${y} ${y === 1 ? "yr" : "yrs"}` : "";
  const rest = m ? `${m} mo` : "";
  return [years, rest].filter(Boolean).join(" ") || "Under 1 mo";
}

/** The Experience tile: "Fresher", "8 months", "6 yrs 5 mo". */
export function experienceText(months: number): string {
  const n = Math.max(0, Math.round(months || 0));
  if (n === 0) return "Fresher";
  if (n < 12) return n === 1 ? "1 month" : `${n} months`;
  return durationShort(n);
}

/** "2025-09" → "Sep 2025". */
export function monthText(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return MONTHS[(m || 1) - 1] && y ? `${MONTHS[m - 1]} ${y}` : ym;
}

/** "Sep 2025 – Apr 2026", "Jun 2025 – now", or "Jun 2020" for one month. */
export function monthRange(start: string, end: string | null): string {
  if (!end) return `${monthText(start)} – now`;
  if (end === start) return monthText(start);
  return `${monthText(start)} – ${monthText(end)}`;
}

/** "₹4,80,000 / yr", "₹3,00,000 – ₹4,00,000 / yr"; null when not shared. */
export function expectsText(
  e: PickFullView["stats"]["expectsPerYear"],
): string | null {
  if (!e || (e.min === null && e.max === null)) return null;
  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: e.currency || "INR",
      maximumFractionDigits: 0,
    });
  } catch {
    fmt = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    });
  }
  const parts = [e.min, e.max].filter(
    (v, i, all): v is number => v !== null && (i === 0 || v !== all[0]),
  );
  return `${parts.map((v) => fmt.format(v)).join(" – ")} / yr`;
}

/** "Now", "30 days", "1 day", "From 1 Jan" (with the year when not this year). */
export function canJoinText(c: FullCanJoin, now = new Date()): string | null {
  if (!c) return null;
  if (c === "now") return "Now";
  if ("days" in c) return c.days === 1 ? "1 day" : `${c.days} days`;
  const d = new Date(c.from);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`;
  return `From ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

/** "22 Nov", or "22 Nov 2025" when not this year. */
export function shortDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

/** "You · 22 Nov", "Rahul · 23 Nov", "Anu (Recruiter) · 23 Nov". */
export function remarkByline(r: Remark, now = new Date()): string {
  const who = r.mine
    ? "You"
    : r.author.role === "recruiter"
      ? `${r.author.name} (Recruiter)`
      : r.author.name;
  return `${who} · ${shortDate(r.createdAt, now)}`;
}

export const remarkCountText = (n: number) =>
  `${n} ${n === 1 ? "remark" : "remarks"} · only your team sees these`;

/** Tapping one fills the remark box. */
export const QUICK_REMARKS = [
  "Called, no answer",
  "Interview fixed",
  "Salary too high",
  "Good fit",
] as const;

/** A quick remark into the box: alone when it's empty, else after what's there. */
export function withQuickRemark(text: string, quick: string): string {
  const t = text.trimEnd();
  if (!t) return quick;
  return /[.!?,]$/.test(t) ? `${t} ${quick}` : `${t}. ${quick}`;
}

/** The headline under the name: "Senior Accountant · 6 yrs · Perinthalmanna". */
export const identityLine = (p: {
  headline: string | null;
  experienceLabel?: string | null;
  city?: string | null;
}) =>
  [p.headline, p.experienceLabel, p.city]
    .map((v) => (v ?? "").trim())
    .filter(Boolean)
    .join(" · ");

/** Bar widths in percent (0–100), never NaN. */
export const percent = (part: number, whole: number) =>
  whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0;

/** A text version of the career bar, for screen readers. */
export function barSummary(bar: PickFullView["timeline"]["bar"]): string {
  return bar
    .filter((b) => b.months > 0)
    .map((b) => `${BAR_LABELS[b.kind]} ${durationShort(b.months)}`)
    .join(", ");
}

/** Short enough to show whole; longer About text is clamped with More. */
export const ABOUT_CLAMP_CHARS = 180;
export const aboutNeedsMore = (text: string | null) =>
  !!text && (text.length > ABOUT_CLAMP_CHARS || text.split("\n").length > 3);

/** Skills shown before "Show all". */
export const SKILLS_SHOWN = 12;

/** 10.3: the footer's main button, by the candidate's state for this job. */
export type FooterAction =
  | { kind: "none" }
  | { kind: "invite" }
  | { kind: "invited"; at: string }
  | { kind: "shortlist" }
  | { kind: "status"; status: NonNullable<PickFullView["application"]>["status"] };

export function footerAction(
  v: Pick<PickFullView, "canDecide" | "application" | "invite">,
): FooterAction {
  if (!v.canDecide) return { kind: "none" };
  if (v.application) {
    return v.application.status === "applied"
      ? { kind: "shortlist" }
      : { kind: "status", status: v.application.status };
  }
  return v.invite ? { kind: "invited", at: v.invite.at } : { kind: "invite" };
}

/** The success toast after a decision (as Candidate review's). */
export function decisionToast(status: string, name: string): string {
  switch (status) {
    case "fit":
      return `${name} marked as Fit`;
    case "not_fit":
      return `${name} marked as Not fit`;
    case "shortlisted":
      return `${name} shortlisted`;
    case "hired":
      return `${name} marked as Hired`;
    default:
      return "Status updated";
  }
}

/**
 * 10.4: where the page's back link goes and what it says. `from` is the Top picks
 * or Review URL the hirer came from (router state); anything else falls back to
 * the job's Top picks.
 */
export function backTarget(
  from: unknown,
  /** This job's Top picks path (PATHS.*.JOB_PICKS(id)). */
  picks: string,
  job: { title: string; city: string | null } | null,
): { to: string; label: string } {
  const ok =
    typeof from === "string" &&
    (from === picks || from.startsWith(`${picks}?`) || from.startsWith(`${picks}/`)) &&
    !from.split("?")[0].endsWith("/profile");
  const to = ok ? (from as string) : picks;
  const fromReview = ok && (from as string).split("?")[0] !== picks;
  const where = fromReview ? "Candidate review" : "Top picks";
  const tail = [job?.title, job?.city].filter(Boolean).join(" · ");
  return { to, label: tail ? `${where} · ${tail}` : where };
}

// --- Interview questions (docs/interview-questions 3.1) ----------------------------

/** The chip: "Job post: GST filing" for a job question; the fixed label for a profile check. */
export function questionTagLabel(q: { source: string; tag: string }): string {
  const tag = q.tag.trim();
  return q.source === "job" ? `Job post: ${tag}` : tag;
}

/** "Senior Accountant · Malappuram" (the city left out when there is none). */
export function forJobText(job: { title: string; city: string | null }): string {
  return [job.title.trim(), (job.city ?? "").trim()].filter(Boolean).join(" · ");
}

/** "Copied 3 questions" / "Copied 1 question". */
export function copiedText(n: number): string {
  return `Copied ${n} ${n === 1 ? "question" : "questions"}`;
}
