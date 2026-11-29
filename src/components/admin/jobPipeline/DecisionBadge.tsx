// Admin job pipeline 3.2: ported from employer-frontend/src/components/review/DecisionBadge.tsx; only imports changed.
// The decision icon in a small filled circle (Top picks cards). Nothing when undecided.
import { cn } from "@/lib/utils";
import { DECISION_STYLES, toDecision } from "./decisionStyles";

/** A small filled circle with the decision's icon. Nothing when undecided. */
export function DecisionBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const decision = toDecision(status);
  if (!decision) return null;
  const style = DECISION_STYLES[decision];
  const Icon = style.icon;
  return (
    <span
      role="img"
      aria-label={style.statusLabel}
      title={style.statusLabel}
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-sm ring-2 ring-card",
        style.filled,
        className,
      )}
    >
      <Icon
        className={cn("h-4 w-4", decision === "shortlisted" && "fill-current")}
        aria-hidden={true}
      />
    </span>
  );
}
