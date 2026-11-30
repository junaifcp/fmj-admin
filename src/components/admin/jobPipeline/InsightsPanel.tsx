// src/components/admin/jobPipeline/InsightsPanel.tsx
// Admin job pipeline 3.5: under the job header, where the job is stuck in five seconds:
// the funnel strip (matched → invited → clicked → applied → reviewed → shortlisted →
// hired, each step clickable) and at most two alerts with one next action each.
import { useState } from "react";
import { AlertTriangle, ArrowRight, Info, OctagonAlert } from "lucide-react";
import type { JobInsights, PickStatus } from "@/types/jobPipeline";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { funnelSteps, insightAlerts, type InsightAlert } from "./insightsRules";

const TONE: Record<InsightAlert["tone"], { box: string; icon: typeof Info }> = {
  danger: { box: "border-destructive/30 bg-destructive/5 text-destructive", icon: OctagonAlert },
  warning: { box: "border-amber-300 bg-amber-50 text-amber-900", icon: AlertTriangle },
  info: { box: "border-primary/15 bg-primary/5 text-foreground", icon: Info },
};

export function InsightsPanel({
  insights,
  loading,
  onGo,
  onShowMin,
  onOpenDetails,
}: {
  insights: JobInsights | undefined;
  loading: boolean;
  /** A funnel step or an alert button: open a tab, with an Applied status filter. */
  onGo: (tab: "matched" | "applied", status: PickStatus[]) => void;
  /** Low pool: lower the threshold. */
  onShowMin: (min: number) => void;
  onOpenDetails: () => void;
}) {
  const [now] = useState(() => new Date());
  // A reply without the funnel (an old or broken server) shows nothing, never a crash.
  if (!insights?.funnel || !insights.employerResponse || !insights.poolHealth) {
    return loading ? <Skeleton className="h-[86px] w-full rounded-2xl" /> : null;
  }
  const steps = funnelSteps(insights.funnel, insights.minMatch);
  const alerts = insightAlerts(insights, now);

  return (
    <div className="space-y-3">
      {/* One row: scrolls sideways on narrow screens (the page itself never does). */}
      <ol
        className={cn(
          "-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 lg:pb-0",
          // 6.1: six steps unless old tracked links brought clicks.
          steps.length === 7 ? "lg:grid-cols-7" : "lg:grid-cols-6",
        )}
        aria-label="Hiring funnel for this job"
      >
        {steps.map((s, i) => (
          <li key={s.key} className="w-[132px] shrink-0 snap-start lg:w-auto lg:min-w-0">
            <button
              type="button"
              onClick={() => onGo(s.go.tab, s.go.status)}
              className="flex h-full w-full flex-col items-start gap-0.5 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex w-full items-start justify-between gap-1 text-[11px] font-medium uppercase leading-4 tracking-wide text-muted-foreground">
                <span className="min-w-0 break-words">{s.label}</span>
                {i < steps.length - 1 && <ArrowRight className="mt-0.5 hidden h-3 w-3 shrink-0 lg:block" aria-hidden="true" />}
              </span>
              <span className="text-xl font-bold tabular-nums leading-7">{s.count.toLocaleString("en-IN")}</span>
              <span className="truncate text-[11px] text-muted-foreground">{s.rate ?? s.note ?? " "}</span>
            </button>
          </li>
        ))}
      </ol>

      {alerts.map((a) => {
        const t = TONE[a.tone];
        const Icon = t.icon;
        return (
          <div key={a.kind} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2 text-sm", t.box)} role="status">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{a.text}</span>
            {a.kind === "employer_slow" && (
              <Button size="sm" variant="outline" className="h-8 bg-card" onClick={() => onGo("applied", ["none"])}>
                Review applicants
              </Button>
            )}
            {a.kind === "low_pool" && a.lower && (
              <Button size="sm" variant="outline" className="h-8 bg-card" onClick={() => onShowMin(a.lower!.value)}>
                Show ≥ {a.lower.value}% ({a.lower.count.toLocaleString("en-IN")})
              </Button>
            )}
            {a.kind === "few_skills" && (
              <Button size="sm" variant="outline" className="h-8 bg-card" onClick={onOpenDetails}>
                See the job details
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
