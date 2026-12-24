// Admin job pipeline 3.2: ported from employer-frontend/src/constants/applicationStatus.ts; only imports changed.
// Employer job flow 2.3: the backend Application.status set, labels and chip
// colours. Contract: docs/employer-job-flow/locked-decisions.md ("Statuses").
// The only place statuses are written: never inline a status string.

export type ApplicationStatus =
  | "applied"
  | "fit"
  | "not_fit"
  | "shortlisted"
  | "hired"
  | "withdrawn";

/** The four decisions a hirer can set. `applied` and `withdrawn` are never set here. */
export type HirerDecision = "fit" | "not_fit" | "shortlisted" | "hired";

/** Menu order: Fit, Shortlist, Not fit, Hired. */
export const HIRER_SETTABLE_STATUSES: HirerDecision[] = [
  "fit",
  "shortlisted",
  "not_fit",
  "hired",
];

/** Filter order: every status. */
export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "applied",
  "fit",
  "shortlisted",
  "not_fit",
  "hired",
  "withdrawn",
];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: "New",
  fit: "Fit",
  not_fit: "Not fit",
  shortlisted: "Shortlisted",
  hired: "Hired",
  withdrawn: "Withdrawn",
};

/** Values stored before the 2.2 migration, mapped like the backend. Removed in 7.1. */
const LEGACY_STATUS_MAP: Record<string, ApplicationStatus> = {
  pending: "applied",
  reviewed: "shortlisted",
  screened: "shortlisted",
  interview: "shortlisted",
  offer: "shortlisted",
  rejected: "not_fit",
};

/** A stored value as a status in the new set (old rows may hold legacy values). */
export function toApplicationStatus(
  value: string | undefined | null,
): ApplicationStatus {
  const v = (value || "").toLowerCase();
  if (v in APPLICATION_STATUS_LABELS) return v as ApplicationStatus;
  return LEGACY_STATUS_MAP[v] ?? "applied";
}

export function isHirerDecision(value: string): value is HirerDecision {
  return (HIRER_SETTABLE_STATUSES as string[]).includes(value);
}

export function applicationStatusLabel(
  value: string | undefined | null,
): string {
  return APPLICATION_STATUS_LABELS[toApplicationStatus(value)];
}

/** Badge colours, one per status. Theme tokens only. */
export function applicationStatusChip(
  value: string | undefined | null,
): string {
  switch (toApplicationStatus(value)) {
    case "fit":
      return "bg-info text-info-foreground border-info";
    case "shortlisted":
      return "bg-primary/10 text-primary border-primary/20";
    case "hired":
      return "bg-success/10 text-success border-success/20";
    case "not_fit":
      return "bg-destructive/10 text-destructive border-destructive/20";
    case "withdrawn":
    case "applied":
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export type NotFitReason =
  | "not_enough_experience"
  | "skills_mismatch"
  | "salary_too_high"
  | "lives_too_far"
  | "cannot_join_in_time"
  | "profile_not_completed"
  | "profile_not_verified"
  | "other";

export const NOT_FIT_REASONS: { code: NotFitReason; label: string }[] = [
  { code: "not_enough_experience", label: "Not enough experience" },
  { code: "skills_mismatch", label: "Skills don't match" },
  { code: "salary_too_high", label: "Salary too high" },
  { code: "lives_too_far", label: "Lives too far" },
  { code: "cannot_join_in_time", label: "Can't join in time" },
  { code: "profile_not_completed", label: "Profile not completed" },
  { code: "profile_not_verified", label: "Profile not verified" },
  { code: "other", label: "Other" },
];

export const NOT_FIT_NOTE_MAX = 300;

/** Sent with a not_fit decision. */
export interface NotFitInput {
  reasons: NotFitReason[];
  note?: string;
}
