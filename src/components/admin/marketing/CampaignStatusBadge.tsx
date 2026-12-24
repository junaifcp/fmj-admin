// A campaign's state as a coloured pill (docs/email-marketing-ses 2.3, 2.4).
import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MarketingCampaignStatus, MarketingPausedReason } from "@/types/marketing";

const STYLE: Record<MarketingCampaignStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "border-slate-300 bg-slate-100 text-slate-700" },
  scheduled: { label: "Scheduled", className: "border-blue-200 bg-blue-50 text-blue-800" },
  sending: { label: "Sending", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  paused: { label: "Paused", className: "border-amber-300 bg-amber-50 text-amber-900" },
  sent: { label: "Sent", className: "border-slate-300 bg-white text-slate-800" },
  cancelled: { label: "Cancelled", className: "border-slate-200 bg-slate-50 text-slate-500" },
  failed: { label: "Failed", className: "border-red-200 bg-red-50 text-red-800" },
};

export function CampaignStatusBadge({
  status,
  pausedReason,
  className,
}: {
  status: MarketingCampaignStatus;
  pausedReason?: MarketingPausedReason | null;
  className?: string;
}) {
  const s = STYLE[status] ?? { label: status, className: "" };
  const guard = status === "paused" && (pausedReason === "bounce_guard" || pausedReason === "complaint_guard");
  return (
    <Badge
      variant="outline"
      className={cn("whitespace-nowrap font-medium", s.className, className)}
      data-testid="campaign-status"
      data-status={status}
      title={guard ? "Paused automatically by the bounce or complaint guard" : undefined}
    >
      {status === "sending" && <span className="mr-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden />}
      {s.label}
      {guard && " · guard"}
    </Badge>
  );
}
