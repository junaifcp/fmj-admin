// src/components/admin/jobPipeline/inviteRules.ts
// Admin job pipeline 3.4 (docs/admin-job-pipeline/phases/03.4-multi-select-bulk-invite.md):
// the pure rules of selecting people and sending WhatsApp invites. Type-only imports, so
// the file runs under `node --test` (inviteRules.test.ts).
import type {
  AdminInviteView,
  AdminPickRow,
  InviteBlockReason,
  InviteSkipReason,
} from "@/types/jobPipeline";

/** Server caps (locked decision 20). */
export const INVITE_IDS_MAX = 100;
export const INVITE_SELECT_ALL_MAX = 500;
/** While any shown invite is still queued, the list refreshes this often. */
export const QUEUED_REFRESH_MS = 30_000;

/** Why a checkbox is off (tooltip). */
export const BLOCK_LABELS: Record<InviteBlockReason, string> = {
  job_not_live: "Job not live",
  unavailable: "Account unavailable",
  applied: "Already applied",
  already_invited: "Already invited",
  not_fit: "Marked not fit",
  no_whatsapp: "No WhatsApp number",
  opted_out: "Opted out of invites",
  fatigue: "Invited twice this week",
};

/** The dry run's "Skipped" lines. */
export const SKIP_LABELS: Record<InviteSkipReason, string> = {
  ...BLOCK_LABELS,
  daily_cap: "Over today's limit",
};

/** Non-zero skip lines, biggest first. */
export function skipLines(skipped: Partial<Record<InviteSkipReason, number>>): { label: string; count: number }[] {
  return (Object.entries(skipped) as [InviteSkipReason, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => ({ label: SKIP_LABELS[reason] ?? reason, count }));
}

/** A row's invite as the chip shows it (locked decision 24). */
export function inviteState(invite: AdminInviteView | null | undefined): "invited" | "invite_failed" | null {
  if (!invite) return null;
  return invite.status === "failed" ? "invite_failed" : "invited";
}

/** A list row right after a send (patched in place; the worker's outcome comes later). */
export function patchRowAfterInvite(
  row: AdminPickRow,
  status: "queued" | "failed",
  now: Date,
): AdminPickRow {
  const invite: AdminInviteView = {
    status,
    channel: "whatsapp",
    source: "admin",
    at: now.toISOString(),
    clickedAt: null,
    error: status === "failed" ? "queue_unavailable" : null,
  };
  return status === "queued"
    ? { ...row, invite, state: "invited", invitedAt: invite.at, isNew: false, inviteBlock: "already_invited" }
    : { ...row, invite, inviteBlock: null };
}

/** Rows still waiting for the worker (refresh the list while any are shown). */
export const anyQueued = (rows: Pick<AdminPickRow, "invite">[]) =>
  rows.some((r) => r.invite?.status === "queued");

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

export interface Selection {
  ids: string[];
  /** "Select all N at ≥ X%": the server resolves the list (first 500). */
  allMatching: boolean;
}

export const EMPTY_SELECTION: Selection = { ids: [], allMatching: false };

export type SelectionAction =
  | { type: "toggle"; id: string; on: boolean }
  | { type: "page"; ids: string[]; on: boolean }
  | { type: "all" }
  | { type: "clear" };

export function selectionReducer(s: Selection, a: SelectionAction): Selection {
  switch (a.type) {
    case "toggle": {
      const set = new Set(s.ids);
      if (a.on) set.add(a.id);
      else set.delete(a.id);
      // Touching one row leaves "all matching" mode: the selection is the ticked rows.
      return { ids: [...set], allMatching: false };
    }
    case "page": {
      const set = new Set(s.ids);
      for (const id of a.ids) {
        if (a.on) set.add(id);
        else set.delete(id);
      }
      return { ids: [...set], allMatching: false };
    }
    case "all":
      return { ...s, allMatching: true };
    case "clear":
      return EMPTY_SELECTION;
  }
}

/** How many the selection stands for (all matching: the eligible-looking total, capped). */
export function selectedCount(s: Selection, matchingTotal: number): number {
  return s.allMatching ? Math.min(matchingTotal, INVITE_SELECT_ALL_MAX) : s.ids.length;
}

/** "now", "at 09:30 today", "at 09:30 tomorrow" (IST, as the server schedules). */
export function sendsAtLabel(sendsAt: string | null, now: Date): string | null {
  if (!sendsAt) return null;
  const at = new Date(sendsAt);
  if (at.getTime() - now.getTime() < 90_000) return "now";
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...o }).format(d);
  const time = fmt(at, { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = (d: Date) => fmt(d, { year: "numeric", month: "2-digit", day: "2-digit" });
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const when = day(at) === day(now) ? "today" : day(at) === day(tomorrow) ? "tomorrow" : fmt(at, { day: "numeric", month: "short" });
  return `at ${time} ${when} (IST)`;
}

/**
 * The template body as the suggested copy reads (docs Deviations 2.2), with this job's
 * values. The approved Meta template may word it differently.
 */
export function previewText(vars: Record<"1" | "2" | "3" | "4", string>): string {
  return `Hi ${vars["1"]}, your FitMyJob profile is a strong match for *${vars["2"]}* at ${vars["3"]}, ${vars["4"]}. Tap below to see the job and apply in a minute.`;
}
