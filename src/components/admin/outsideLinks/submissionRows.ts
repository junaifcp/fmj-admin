// Outside link account apply 3.1: pure rules and words for the admin
// Submissions table (with a test). Every field is optional, so a reply from a
// backend before 1.3 shows "—" for Name and Account and no count line.
// Run: node --test src/components/admin/outsideLinks/submissionRows.test.ts
// Docs: docs/outside-link-account-apply/phases/03.1-admin-submissions-account.md (repo root)
import type { OutsideLinkSubmissionAdmin } from "../../../types/admin.ts";

type Row = Pick<
  OutsideLinkSubmissionAdmin,
  "firstName" | "lastName" | "hasAccount" | "emailVerified" | "hasResume" | "resumeUrl"
>;

/** "First Last", or null when the row has no name (old rows, older backend). */
export function submissionName(row: Row): string | null {
  const name = [row.firstName, row.lastName]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
  return name || null;
}

export type SubmissionAccount = "verified" | "account";

export const ACCOUNT_LABELS: Readonly<Record<SubmissionAccount, string>> = {
  verified: "Verified account",
  account: "Account",
};

/** The Account badge: verified email first, then any account; null shows "—". */
export function submissionAccount(row: Row): SubmissionAccount | null {
  if (row.emailVerified === true) return "verified";
  if (row.hasAccount === true) return "account";
  return null;
}

/**
 * The CV cell:
 * - "stream": an account row's CV, opened through the audited file route;
 * - "viewer": an old row's resumeUrl, in today's ResumeViewerModal;
 * - "none": "—".
 */
export type SubmissionCv = "stream" | "viewer" | "none";

export function submissionCv(row: Row): SubmissionCv {
  if (row.hasAccount === true && row.hasResume === true) return "stream";
  if (row.resumeUrl) return "viewer";
  return "none";
}

/** The line above the table; null (no line) when withAccount isn't a number. */
export function withAccountLine(withAccount: unknown, total: unknown): string | null {
  if (typeof withAccount !== "number" || !Number.isFinite(withAccount)) return null;
  const all = typeof total === "number" && Number.isFinite(total) ? total : 0;
  return `With a FitMyJob account: ${withAccount} of ${all}`;
}

export const OPEN_CV_FAILED = "Couldn't open the CV.";
