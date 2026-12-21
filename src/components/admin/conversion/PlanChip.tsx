// src/components/admin/conversion/PlanChip.tsx
// Admin Matching & conversion 3.3: a row's plan (locked 4, 5). The plan name; a small
// "Paid" tick under it when the plan comes from a payment (source `paid`), with the amount
// and the day; a gray "Refund · closed" chip when the company's lead is closed as Refund (locked 3).
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ConversionJobRow } from "@/types/conversion";
import { PLAN_LABELS } from "./conversionUrl";
import { isRefundRow, paidTooltip } from "./conversionFormat";

export function PlanChip({ row }: { row: Pick<ConversionJobRow, "plan" | "paid" | "leadStep"> }) {
  const paid = paidTooltip(row);
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="whitespace-nowrap">{PLAN_LABELS[row.plan.key]}</span>
      {paid && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-green-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Paid
              <span className="sr-only">: {paid}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{paid}</TooltipContent>
        </Tooltip>
      )}
      {isRefundRow(row) && (
        <Badge variant="secondary" className="whitespace-nowrap px-1.5 py-0 text-[11px] font-medium text-muted-foreground">
          Refund · closed
        </Badge>
      )}
    </div>
  );
}
