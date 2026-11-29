// src/components/admin/jobPipeline/decisionRules.ts
// Admin job pipeline 3.3: the pure rules of admin decisions. Type-only imports, so the
// file runs under `node --test` (decisionRules.test.ts).
import type {
  AdminDecisionResult,
  AdminPickRow,
  Decision,
  DecisionView,
} from "@/types/jobPipeline";

export const OVERRIDE_NOTE_MIN = 5;
export const OVERRIDE_NOTE_MAX = 300;

export const DECISION_LABELS: Record<Decision, string> = {
  fit: "Fit",
  shortlisted: "Shortlisted",
  not_fit: "Not fit",
  hired: "Hired",
};

/** Menu labels (verbs), in the hirer menu's order. */
export const DECISION_ACTIONS: { value: Decision; label: string }[] = [
  { value: "fit", label: "Fit" },
  { value: "shortlisted", label: "Shortlist" },
  { value: "not_fit", label: "Not fit" },
  { value: "hired", label: "Hired" },
];

/** What admin may set on a row: Hired only for applicants; nothing for a withdrawn one. */
export function allowedDecisions(row: Pick<AdminPickRow, "applicationId" | "status">): Decision[] {
  if (row.status === "withdrawn") return [];
  return DECISION_ACTIONS.map((a) => a.value).filter((d) => d !== "hired" || !!row.applicationId);
}

/**
 * Same rule as the server (locked decision 12): changing a decision the hiring team made
 * needs a note. A decision with nobody on record counts as theirs; FitMyJob's own
 * decisions and repeats need none.
 */
export function needsOverrideNote(current: DecisionView | null, next: Decision): boolean {
  if (!current || current.value === next) return false;
  return current.by?.role !== "admin";
}

export function overrideNoteOk(note: string): boolean {
  const n = note.trim().length;
  return n >= OVERRIDE_NOTE_MIN && n <= OVERRIDE_NOTE_MAX;
}

/** "2d ago", "just now", "3w ago", "4mo ago". */
export function ago(at: string | null, now: Date): string | null {
  if (!at) return null;
  const mins = Math.floor((now.getTime() - new Date(at).getTime()) / 60_000);
  if (!Number.isFinite(mins)) return null;
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  if (days < 60) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/** "Shortlisted by Ellen Ray (employer) · 2d ago", "Fit by FitMyJob team · just now". */
export function decisionLine(decision: DecisionView | null, now: Date): string | null {
  if (!decision) return null;
  const by = decision.by
    ? decision.by.role === "admin"
      ? " by FitMyJob team"
      : ` by ${decision.by.name} (${decision.by.role})`
    : "";
  const when = ago(decision.at, now);
  return `${DECISION_LABELS[decision.value]}${by}${when ? ` · ${when}` : ""}`;
}

/** A list row after an admin decision (the list is patched in place, not refetched). */
export function patchRowAfterDecision(row: AdminPickRow, result: AdminDecisionResult): AdminPickRow {
  return {
    ...row,
    status: result.status,
    decision: result.decision,
    isNew: false,
    inviteBlock:
      result.status === "not_fit" && !row.applicationId
        ? "not_fit"
        : row.inviteBlock === "not_fit"
          ? null
          : row.inviteBlock,
  };
}

/** sessionStorage key: "don't ask again" for the confirm on one job, this browser session. */
export const confirmSkipKey = (jobId: string) => `fmj-admin:decide-confirm-skip:${jobId}`;

/** Who is being decided on (a list row or the open profile). */
export interface DecisionTarget {
  candidateUserId: string;
  applicationId: string | null;
  name: string;
  firstName: string;
  initials: string;
  imageUrl: string | null;
  /** The current decision with who made it. */
  decision: DecisionView | null;
}

export function targetOf(row: AdminPickRow): DecisionTarget {
  return {
    candidateUserId: row.candidateUserId,
    applicationId: row.applicationId,
    name: row.name,
    firstName: row.name.split(" ")[0] ?? "",
    initials: row.initials,
    imageUrl: row.profileImageUrl,
    decision: row.decision,
  };
}
