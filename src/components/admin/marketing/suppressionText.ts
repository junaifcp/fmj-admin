// Words for the suppression list (docs/email-marketing-ses locked 15–16, api-contract
// "Suppression"). No UI imports, so any marketing page can use them.
import type { MarketingSuppressionRow, SuppressionReason, SuppressionSource } from "@/types/marketing";

export const SUPPRESSION_REASONS: { value: SuppressionReason; label: string }[] = [
  { value: "unsubscribe", label: "Unsubscribed" },
  { value: "hard_bounce", label: "Hard bounce" },
  { value: "complaint", label: "Complaint" },
  { value: "manual", label: "Blocked by an admin" },
  { value: "invalid", label: "Invalid address" },
];

export const suppressionReasonLabel = (reason: SuppressionReason | string) =>
  SUPPRESSION_REASONS.find((r) => r.value === reason)?.label ?? reason;

/** Badge colours; the label always says the reason too. */
export const SUPPRESSION_REASON_TONE: Record<SuppressionReason, string> = {
  complaint: "border-red-200 bg-red-50 text-red-800",
  hard_bounce: "border-red-200 bg-red-50 text-red-800",
  invalid: "border-amber-200 bg-amber-50 text-amber-800",
  manual: "border-blue-200 bg-blue-50 text-blue-800",
  unsubscribe: "border-slate-200 bg-slate-50 text-slate-700",
};

export const SUPPRESSION_SOURCE_LABEL: Record<SuppressionSource, string> = {
  one_click: "One-click unsubscribe",
  unsubscribe_page: "Unsubscribe page",
  settings: "Account settings",
  ses_event: "SES event",
  send_error: "Send error",
  admin: "Admin",
  legacy: "Old email system",
};

/** Why a row has no Remove button (locked 16), or null when it can be removed. */
export function lockReason(row: Pick<MarketingSuppressionRow, "reason" | "erased" | "liftable">): string | null {
  if (row.liftable) return null;
  if (row.reason === "hard_bounce" || row.reason === "complaint") {
    return "Can't be removed: emailing this address again would hurt delivery for everyone";
  }
  if (row.erased) return "Can't be removed: the account was erased, so only a hash of the address is kept";
  if (row.reason === "invalid") return "Can't be removed: this address can't receive email";
  return "Can't be removed";
}

/** The Remove dialog's warning, by reason. */
export function liftWarning(reason: SuppressionReason): string {
  return reason === "unsubscribe"
    ? "This person unsubscribed. Removing the block opts them back in to marketing email, so do it only when they asked for it."
    : "This address will be able to get marketing email again.";
}

/** What the Add box takes at a time (api-contract). */
export const MAX_SUPPRESSION_ADD = 1000;
export const SUPPRESSION_NOTE_MAX = 500;
