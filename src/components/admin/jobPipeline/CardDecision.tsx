// src/components/admin/jobPipeline/CardDecision.tsx
// Admin job pipeline 3.3: under each card, the decision line ("Shortlisted by Ellen Ray
// (employer) · 2d ago") and a "Decide" menu (Fit, Shortlist, Not fit, Hired for
// applicants). The flow and the save live in useAdminDecision.
import { ChevronDown } from "lucide-react";
import type { AdminPickRow, Decision } from "@/types/jobPipeline";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DECISION_ACTIONS, ago, allowedDecisions, decisionLine } from "./decisionRules";

export function CardDecision({
  row,
  now,
  onDecide,
  busy,
}: {
  row: AdminPickRow;
  now: Date;
  onDecide: (row: AdminPickRow, decision: Decision) => void;
  busy?: boolean;
}) {
  const allowed = allowedDecisions(row);
  const line =
    decisionLine(row.decision, now) ??
    (row.status === "withdrawn"
      ? "Withdrew their application"
      : row.applicationId
        ? `Applied ${ago(row.appliedAt, now) ?? ""} · not reviewed`.trim()
        : "No decision yet");
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-2.5">
      <span className="min-w-0 truncate text-xs text-muted-foreground" title={line}>
        {line}
      </span>
      {allowed.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 shrink-0 px-2.5" disabled={busy}>
              Decide
              <ChevronDown className="ml-1 h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Decide for the employer
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {DECISION_ACTIONS.filter((a) => allowed.includes(a.value)).map((a) => (
              <DropdownMenuItem
                key={a.value}
                disabled={row.status === a.value}
                className={a.value === "not_fit" ? "text-destructive" : undefined}
                onSelect={() => onDecide(row, a.value)}
              >
                {a.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
