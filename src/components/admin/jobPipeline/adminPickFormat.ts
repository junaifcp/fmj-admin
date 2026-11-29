// src/components/admin/jobPipeline/adminPickFormat.ts
// Admin job pipeline 3.2: the card's status chip and small labels. The chip follows the
// employer app's `pickChip` (employer-frontend src/components/picks/format.ts) and adds
// the admin invite states (locked decision 24): queued/sent/opened → Invited,
// failed → Invite failed.
import type { AdminPickRow } from "@/types/jobPipeline";
import { APPLICATION_STATUS_LABELS, applicationStatusChip, toApplicationStatus } from "./hiringStatus";
import { inviteState } from "./inviteRules";

export interface Chip {
  label: string;
  className: string;
}

export function adminPickChip(
  row: Pick<AdminPickRow, "state" | "status"> & { invite?: AdminPickRow["invite"] },
): Chip {
  if (row.status && row.status !== "applied") {
    const status = toApplicationStatus(row.status);
    return { label: APPLICATION_STATUS_LABELS[status], className: applicationStatusChip(status) };
  }
  if (row.state === "applied") return { label: "Applied", className: "bg-success/10 text-success" };
  const invite = inviteState(row.invite);
  if (invite === "invite_failed") {
    return { label: "Invite failed", className: "bg-destructive/10 text-destructive" };
  }
  if (row.state === "invited" || invite === "invited") {
    return { label: "Invited", className: "bg-primary/10 text-primary" };
  }
  return { label: "Not applied", className: "bg-muted text-muted-foreground" };
}

/** "1:24" for an intro video length, or null (employer-frontend review/format.ts). */
export function videoLength(seconds: number | null | undefined): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
