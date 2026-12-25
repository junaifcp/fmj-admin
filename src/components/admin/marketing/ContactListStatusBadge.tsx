// A contact list's state: Active, or Archived (its contacts deleted, its record kept).
import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MarketingContactList } from "@/types/marketing";

export function ContactListStatusBadge({ status }: { status: MarketingContactList["status"] }) {
  return (
    <Badge
      variant="outline"
      data-testid="list-status"
      data-status={status}
      className={cn(
        "whitespace-nowrap font-medium",
        status === "active" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"
      )}
    >
      {status === "active" ? "Active" : "Archived"}
    </Badge>
  );
}
