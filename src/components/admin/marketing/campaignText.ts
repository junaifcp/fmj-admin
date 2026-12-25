// Words and numbers for the campaigns list and report (docs/email-marketing-ses 2.4).
// Rates come from the API as fractions to 4 decimals (0.0123 = 1.23%), or null when there
// is nothing to divide by: opens, clicks and unsubscribes over delivered; deliveries,
// bounces and complaints over sent.
import type {
  MarketingCampaignCounts,
  MarketingCampaignStatus,
  MarketingCampaignSummary,
  MarketingRecipientFilter,
} from "@/types/marketing";
import { formatIst } from "@/utils/ist";

/** "1.23%", "96.1%", or "—" for null. */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return "—";
  const pct = rate * 100;
  if (pct === 0) return "0%";
  return `${pct.toFixed(pct >= 10 ? 1 : 2).replace(/\.?0+$/, "")}%`;
}

/** Red above these (the report cards; the send guard pauses at 3% and 0.1%). */
export const BOUNCE_RED_ABOVE = 0.02;
export const COMPLAINT_RED_ABOVE = 0.001;
export const GUARD_LIMITS = { bounce: 0.03, complaint: 0.001 } as const;

export const isOverBounce = (rate: number | null | undefined) => typeof rate === "number" && rate > BOUNCE_RED_ABOVE;
export const isOverComplaint = (rate: number | null | undefined) => typeof rate === "number" && rate > COMPLAINT_RED_ABOVE;

export interface CampaignTab {
  value: string;
  label: string;
  /** The API's `status` (comma-separated); empty for All. */
  status: string;
}

export const CAMPAIGN_TABS: CampaignTab[] = [
  { value: "all", label: "All", status: "" },
  { value: "drafts", label: "Drafts", status: "draft" },
  { value: "scheduled", label: "Scheduled", status: "scheduled" },
  { value: "sending", label: "Sending", status: "sending,paused" },
  { value: "sent", label: "Sent", status: "sent,failed" },
  { value: "cancelled", label: "Cancelled", status: "cancelled" },
];

export const EDITABLE_STATUSES: MarketingCampaignStatus[] = ["draft", "scheduled"];
export const CANCELLABLE_STATUSES: MarketingCampaignStatus[] = ["draft", "scheduled", "sending", "paused"];
/** The list and report refetch every 15 s in these states. */
export const LIVE_STATUSES: MarketingCampaignStatus[] = ["sending", "scheduled"];

/** The time that matters for the state, in IST: "Scheduled 25 Dec, 10:00 am". */
export function campaignWhen(c: Pick<MarketingCampaignSummary, "status" | "scheduledAt" | "launchedAt" | "finishedAt" | "cancelledAt" | "updatedAt">): {
  label: string;
  at: string | null | undefined;
} {
  switch (c.status) {
    case "scheduled":
      return { label: "Scheduled", at: c.scheduledAt };
    case "sending":
    case "paused":
      return { label: "Started", at: c.launchedAt };
    case "sent":
      return { label: "Finished", at: c.finishedAt ?? c.launchedAt };
    case "failed":
      return { label: "Failed", at: c.finishedAt ?? c.launchedAt };
    case "cancelled":
      return { label: "Cancelled", at: c.cancelledAt };
    default:
      return { label: "Edited", at: c.updatedAt };
  }
}

export const formatWhen = (c: Parameters<typeof campaignWhen>[0]) => {
  const w = campaignWhen(c);
  return w.at ? `${w.label} ${formatIst(w.at, "short")}` : "—";
};

export const skippedTotal = (counts: MarketingCampaignCounts | undefined) => {
  const s = counts?.skipped;
  return s ? s.suppressed + s.optedOut + s.frequency + s.invalid + s.duplicate + s.cancelled : 0;
};

/** Done of targeted: sent, failed and skipped (cancelled skips included). */
export function progressOf(counts: MarketingCampaignCounts | undefined): { done: number; targeted: number; fraction: number } {
  const targeted = counts?.targeted ?? 0;
  const done = (counts?.sent ?? 0) + (counts?.failed ?? 0) + skippedTotal(counts);
  return { done, targeted, fraction: targeted > 0 ? Math.min(1, done / targeted) : 0 };
}

export const RECIPIENT_FILTERS: { value: MarketingRecipientFilter | ""; label: string }[] = [
  { value: "", label: "Everyone" },
  { value: "delivered", label: "Delivered" },
  { value: "opened", label: "Opened" },
  { value: "clicked", label: "Clicked" },
  { value: "bounced", label: "Bounced" },
  { value: "complained", label: "Complained" },
  { value: "unsubscribed", label: "Unsubscribed" },
  { value: "queued", label: "Queued" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
];

export const SKIP_REASON: Record<string, string> = {
  suppressed: "Suppressed",
  opted_out: "Unsubscribed earlier",
  frequency: "Emailed in the last 24 h",
  invalid: "Invalid address",
  cancelled: "Campaign cancelled",
};

export const ROLE_LABEL: Record<string, string> = {
  candidate: "Candidate",
  employer: "Employer",
  recruiter: "Recruiter",
  contact: "Contact",
};
