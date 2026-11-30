// src/components/admin/jobPipeline/insightsRules.ts
// Admin job pipeline 3.5 (docs/admin-job-pipeline/phases/03.5-insights-panel.md): the pure
// rules of the insights panel. Type-only imports, so it runs under `node --test`.
import type { JobInsights, PickStatus } from "@/types/jobPipeline";

export type FunnelKey = "matched" | "invited" | "clicked" | "applied" | "reviewed" | "shortlisted" | "hired";

export interface FunnelStep {
  key: FunnelKey;
  label: string;
  count: number;
  /** "42% of invited"; null when there is no base or it would mislead. */
  rate: string | null;
  /** Extra line, e.g. "7 from invites". */
  note: string | null;
  /** Where a click goes: the tab and, on Applied, the status filter. */
  go: { tab: "matched" | "applied"; status: PickStatus[] };
}

/** a as a whole percent of b, or null when b is 0. */
export function pct(a: number, b: number): number | null {
  return b > 0 ? Math.round((100 * a) / b) : null;
}

const rate = (a: number, b: number, of: string) => {
  const p = pct(a, b);
  return p === null ? null : `${p}% of ${of}`;
};

/**
 * The strip, left to right. Rates are step to step where the step is a subset of the one
 * before (invited ⊂ matched, clicked ⊂ invited, reviewed ⊂ applied, …); Applied is not a
 * subset of Clicked (people apply on their own), so it shows how many came from invites.
 * 6.1: the invite template carries the plain job link, so clicks aren't counted; the
 * Clicked step shows only when there are some (older tracked /i/ links).
 */
export function funnelSteps(f: JobInsights["funnel"], minMatch: number): FunnelStep[] {
  const steps: FunnelStep[] = [
    { key: "matched", label: `Matched ≥ ${minMatch}%`, count: f.matched, rate: null, note: null, go: { tab: "matched", status: [] } },
    { key: "invited", label: "Invited", count: f.invited, rate: rate(f.invited, f.matched, "matched"), note: f.invitedByAdmin ? `${f.invitedByAdmin} by FitMyJob` : null, go: { tab: "matched", status: [] } },
    { key: "clicked", label: "Clicked", count: f.clicked, rate: rate(f.clicked, f.invited, "invited"), note: null, go: { tab: "matched", status: [] } },
    { key: "applied", label: "Applied", count: f.applied, rate: null, note: f.appliedFromInvite ? `${f.appliedFromInvite} from invites` : null, go: { tab: "applied", status: [] } },
    { key: "reviewed", label: "Reviewed", count: f.reviewed, rate: rate(f.reviewed, f.applied, "applied"), note: null, go: { tab: "applied", status: ["fit", "hired", "not_fit", "shortlisted"] } },
    { key: "shortlisted", label: "Shortlisted", count: f.shortlisted, rate: rate(f.shortlisted, f.applied, "applied"), note: null, go: { tab: "applied", status: ["hired", "shortlisted"] } },
    { key: "hired", label: "Hired", count: f.hired, rate: rate(f.hired, f.shortlisted, "shortlisted"), note: null, go: { tab: "applied", status: ["hired"] } },
  ];
  return f.clicked > 0 ? steps : steps.filter((s) => s.key !== "clicked");
}

/** "today", "1 day", "5 days". */
export function daysText(at: string | null, now: Date): string | null {
  if (!at) return null;
  const d = Math.floor((now.getTime() - new Date(at).getTime()) / 86_400_000);
  if (!Number.isFinite(d)) return null;
  return d <= 0 ? "today" : d === 1 ? "1 day" : `${d} days`;
}

export type AlertKind = "job_not_live" | "employer_slow" | "low_pool" | "few_skills";

export interface InsightAlert {
  kind: AlertKind;
  tone: "danger" | "warning" | "info";
  text: string;
  /** "Show ≥ 65% (37)" for low_pool. */
  lower?: { value: number; count: number };
}

export const MAX_ALERTS = 2;

/**
 * At most two alerts, most urgent first: the job isn't live; applicants waiting over 48 h;
 * a thin pool (with the lower step that fixes it); a job with too few skills.
 */
export function insightAlerts(i: JobInsights, now: Date): InsightAlert[] {
  const out: InsightAlert[] = [];
  if (i.poolHealth.reasons.includes("job_not_live")) {
    out.push({ kind: "job_not_live", tone: "danger", text: "This job isn't live, so invites are off." });
  }
  const r = i.employerResponse;
  if (r.unreviewedOver48h > 0) {
    const oldest = daysText(r.oldestUnreviewedAt, now);
    const last = daysText(r.lastHirerActionAt, now);
    out.push({
      kind: "employer_slow",
      tone: "warning",
      text:
        `${r.unreviewedOver48h} applicant${r.unreviewedOver48h === 1 ? "" : "s"} waiting over 48 h` +
        (oldest ? ` (oldest ${oldest})` : "") +
        `. ${last ? `Last hiring-team action ${last === "today" ? "today" : `${last} ago`}.` : "No hiring-team action yet."}`,
    });
  }
  if (i.poolHealth.low && !i.poolHealth.reasons.includes("job_not_live")) {
    const lower =
      i.poolHealth.bestLowerThreshold !== null && i.poolHealth.bestLowerCount !== null
        ? { value: i.poolHealth.bestLowerThreshold, count: i.poolHealth.bestLowerCount }
        : undefined;
    out.push({
      kind: "low_pool",
      tone: "info",
      text: `Only ${i.funnel.matched} ${i.funnel.matched === 1 ? "person" : "people"} at ≥ ${i.minMatch}%.`,
      lower,
    });
  }
  if (i.poolHealth.reasons.includes("few_skills")) {
    out.push({ kind: "few_skills", tone: "info", text: "This job lists few skills. More skills give better matches." });
  }
  return out.slice(0, MAX_ALERTS);
}

/** Open "Best to invite now" by default while the job has few applicants. */
export const BEST_OPEN_BELOW_APPLICANTS = 10;
