// src/components/admin/conversion/MatchingCell.tsx
// Admin Matching & conversion 3.3: one row's Matching count at the live slider value
// (locked 18–23, conversionFormat `matchingCellOf`). The value comes from LiveMinContext,
// so a slider move re-renders these cells only. A count links to the job's Matched tab at
// the same threshold (MatchedTab reads ?min=).
import { useContext } from "react";
import { Link } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { jobDetailPath } from "@/routes/paths";
import type { MatchFacts } from "@/types/conversion";
import { matchingCellOf } from "./conversionFormat";
import { LiveMinContext } from "./liveMinContext";

export function MatchingCell({ jobId, match }: { jobId: string; match: MatchFacts | null }) {
  const liveMin = useContext(LiveMinContext);
  const cell = matchingCellOf({ match }, liveMin);

  if (cell.kind !== "count") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("text-muted-foreground", cell.kind === "pending" && "text-xs")}>
            {cell.text}
            <span className="sr-only">: {cell.tooltip}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent>{cell.tooltip}</TooltipContent>
      </Tooltip>
    );
  }

  const label = `${cell.text} matching at ${liveMin}% or more${cell.stale ? ", updating" : ""}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={`${jobDetailPath(jobId, "matched")}&min=${liveMin}`}
          aria-label={label}
          className={cn(
            "tabular-nums font-medium hover:underline",
            cell.count === 0 && !cell.overCap ? "text-muted-foreground font-normal" : "text-primary",
            cell.stale && "italic",
          )}
        >
          {cell.text}
        </Link>
      </TooltipTrigger>
      <TooltipContent>{cell.tooltip}</TooltipContent>
    </Tooltip>
  );
}
MatchingCell.displayName = "MatchingCell";
