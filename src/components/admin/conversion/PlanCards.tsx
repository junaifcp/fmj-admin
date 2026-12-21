// src/components/admin/conversion/PlanCards.tsx
// Admin Matching & conversion 3.1: the three plan cards (locked 6, 7). Each card is a
// button: its job count under every filter except plan, and how many of those jobs have
// a match at the committed threshold. Clicking a card selects it; clicking it again
// closes its table.
// Owner, 2026-12-21: each card has a light tint of its own, and on phones the three sit
// in one row (smaller type and padding below sm).
import { ChevronDown, FileText, Handshake, Sparkles, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ConversionSummaryCard, PlanKey } from "@/types/conversion";
import { PLAN_KEYS, PLAN_LABELS } from "./conversionUrl";
import { countText } from "./conversionFormat";

const PLAN_ICONS: Record<PlanKey, LucideIcon> = {
  free_post: FileText,
  hire_assist: Handshake,
  smart_hire: Sparkles,
};

/** A light, low-opacity tint per plan, so the three cards read apart at a glance. */
const PLAN_TINTS: Record<PlanKey, string> = {
  free_post: "border-sky-500/20 bg-sky-500/10",
  hire_assist: "border-amber-500/25 bg-amber-500/10",
  smart_hire: "border-violet-500/20 bg-violet-500/10",
};

export function PlanCards({
  cards,
  min,
  selected,
  loading,
  refreshing,
  onSelect,
}: {
  /** The summary's cards; null before the first answer (or after a failed one). */
  cards: ConversionSummaryCard[] | null;
  /** The threshold the counts were made at. */
  min: number;
  selected: PlanKey | null;
  /** First load: skeletons. */
  loading: boolean;
  /** A new answer is on its way: the old counts stay, dimmed. */
  refreshing: boolean;
  onSelect: (plan: PlanKey | null) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4" role="group" aria-label="Plans">
      {PLAN_KEYS.map((plan) => {
        const card = cards?.find((c) => c.plan === plan) ?? null;
        const on = selected === plan;
        const Icon = PLAN_ICONS[plan];
        return (
          <button
            key={plan}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(on ? null : plan)}
            className={cn(
              "group flex min-w-0 flex-col rounded-lg border p-3 text-left text-card-foreground shadow-sm transition sm:p-5",
              "hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              PLAN_TINTS[plan],
              on && "border-primary ring-2 ring-primary",
            )}
          >
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <span className="min-w-0 truncate text-xs font-medium text-muted-foreground sm:text-sm">
                {PLAN_LABELS[plan]}
              </span>
              <Icon className="h-3.5 w-3.5 shrink-0 text-navy-icon sm:h-4 sm:w-4" aria-hidden="true" />
            </div>
            {loading ? (
              <div className="mt-2 space-y-2" aria-label="Loading">
                <Skeleton className="h-7 w-14 sm:h-8 sm:w-20" />
                <Skeleton className="h-4 w-full max-w-36" />
              </div>
            ) : (
              <div className={cn("transition-opacity", refreshing && "opacity-60")}>
                <div className="mt-1 text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                  {card ? countText(card.jobs) : "—"}
                </div>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  {card ? (
                    <>
                      <span className="font-semibold tabular-nums text-foreground">
                        {countText(card.withMatches)}
                      </span>{" "}
                      {card.withMatches === 1 ? "has" : "have"} ≥{min}% matches
                    </>
                  ) : (
                    " "
                  )}
                </p>
              </div>
            )}
            <div className="mt-auto flex items-center gap-1 pt-2 text-xs font-medium text-primary sm:pt-3">
              {on ? "Hide jobs" : "Show jobs"}
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform", on && "rotate-180")}
                aria-hidden="true"
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
