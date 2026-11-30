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

// ---------------------------------------------------------------------------
// 6.1: one invite at a time (candidate_invite_template_04)
// ---------------------------------------------------------------------------

/** The template's named variables, labelled for the preview. */
export const INVITE_VAR_LABELS: Record<string, string> = {
  variable_01: "Name",
  variable_02: "Job",
  variable_03: "Company",
  variable_04: "Location",
  variable_05: "Link",
};

/** The preview lines, in template order (unknown keys are left out). */
export function inviteVarLines(vars: Record<string, string>): { label: string; value: string }[] {
  return Object.entries(INVITE_VAR_LABELS)
    .filter(([k]) => typeof vars[k] === "string" && vars[k])
    .map(([k, label]) => ({ label, value: vars[k] }));
}

export interface InviteJob {
  id: string;
  title: string;
  companyName: string | null;
  city: string | null;
  publicUrl: string | null;
}

const clean = (s: unknown, fallback: string) =>
  (typeof s === "string" && s.trim() ? s.trim() : fallback).slice(0, 60);

/** The job page with the invite's UTM tags, as the server builds variable_05. */
export function inviteJobLink(job: Pick<InviteJob, "id" | "publicUrl">): string | null {
  if (!job.publicUrl) return null;
  try {
    const u = new URL(job.publicUrl);
    u.searchParams.set("utm_source", "whatsapp");
    u.searchParams.set("utm_medium", "admin_invite");
    u.searchParams.set("utm_campaign", `job_${job.id}`);
    return u.toString();
  } catch {
    return job.publicUrl;
  }
}

/**
 * One card's message values, from what the page already has (no API call). Mirrors the
 * server's inviteBodyVars: first name or "there", and the same fallbacks.
 */
export function cardInviteVars(name: string, job: InviteJob): Record<string, string> {
  return {
    variable_01: clean(name.trim().split(/\s+/)[0], "there"),
    variable_02: clean(job.title, "a job"),
    variable_03: clean(job.companyName, "a company on FitMyJob"),
    variable_04: clean(job.city, "near you"),
    variable_05: inviteJobLink(job) ?? "The job's page on FitMyJob",
  };
}

/** The server's default IST send window (09:30–20:30). */
const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;
const DAY_MS = 86_400_000;
export const WINDOW_START_MIN = 9 * 60 + 30;
export const WINDOW_END_MIN = 20 * 60 + 30;

/** When a message queued at `at` leaves: `at` inside the window, else the next 09:30 IST. */
export function sendsAtFor(at: Date, startMin = WINDOW_START_MIN, endMin = WINDOW_END_MIN): Date {
  const local = at.getTime() + IST_OFFSET_MS;
  const min = Math.floor((local % DAY_MS) / 60_000);
  if (min >= startMin && min < endMin) return at;
  const dayStart = local - (local % DAY_MS) - IST_OFFSET_MS;
  const todayStart = dayStart + startMin * 60_000;
  return new Date(at.getTime() < todayStart ? todayStart : todayStart + DAY_MS);
}

export type InviteButton =
  | { kind: "applied" }
  /** `sendsAt`: still queued for later (quiet hours), else null. */
  | { kind: "invited"; sendsAt: string | null }
  | { kind: "failed" }
  | { kind: "blocked"; reason: InviteBlockReason }
  | { kind: "ready" };

/** The card's invite button (6.1): Applied > Invited > Retry > why not > Invite to apply. */
export function inviteButtonState(
  row: Pick<AdminPickRow, "state" | "invite" | "inviteBlock">,
  now: Date,
): InviteButton {
  if (row.state === "applied" || row.inviteBlock === "applied") return { kind: "applied" };
  const inv = row.invite;
  if (inv && inv.status !== "failed") {
    let sendsAt: string | null = null;
    if (inv.status === "queued" && inv.at) {
      const at = sendsAtFor(new Date(inv.at));
      if (at.getTime() - now.getTime() > 90_000) sendsAt = at.toISOString();
    }
    return { kind: "invited", sendsAt };
  }
  if (inv?.status === "failed" && row.inviteBlock === null) return { kind: "failed" };
  if (row.inviteBlock) return { kind: "blocked", reason: row.inviteBlock };
  return { kind: "ready" };
}

/** "09:30" (IST) for the Invited button. */
export function istTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** A send's server error as one line (error codes from the invite route). */
export function inviteErrorText(code: string | undefined, message: string): string {
  switch (code) {
    case "TEMPLATE_NOT_READY":
      return "WhatsApp invites aren't set up yet (template or flag on the server).";
    case "JOB_NOT_LIVE":
      return "This job isn't live, so it can't send invites.";
    case "BULK_INVITES_OFF":
      return "Invite one candidate at a time.";
    default:
      return message || "Invite not sent";
  }
}
