// src/types/conversion.ts
// Admin Matching & conversion 3.1: response shapes of /api/admin/hiring/conversion
// (docs/admin-matching-conversion/api-contract.md). Shapes show only `data` from the
// sendSuccess envelope.

export type PlanKey = "free_post" | "hire_assist" | "smart_hire";
/** Locked 5: where the job's plan comes from. */
export type PlanSource = "paid" | "set" | "invoice" | "default";
export type ConversionJobSort = "posted" | "matches" | "applied";

export interface MatchFacts {
  /** 21 cumulative buckets: [i] = people at 5·i % or more (locked 18). */
  histogram: number[];
  /** Best percent in Matched; null when nobody. */
  best: number | null;
  /** The pool hit 1000. */
  capped: boolean;
  /** Lowest percent kept when capped. */
  floor: number | null;
  /** Nothing to match on (locked 20). */
  noInputs: boolean;
  /** The version is not the current one (locked 22). */
  stale: boolean;
  computedAt: string;
}

export interface ConversionSummaryCard {
  plan: PlanKey;
  /** Jobs on this plan under the filters. */
  jobs: number;
  /** Of those, jobs with ≥ 1 match at `min` (capped counts as yes). */
  withMatches: number;
}

export interface ConversionSummary {
  /** Resolved IST days; null = no bound. */
  range: { preset: string; from: string | null; to: string | null };
  min: number;
  /** Always 3, in the order free_post, hire_assist, smart_hire. */
  cards: ConversionSummaryCard[];
  total: number;
  /** Newest match.computedAt among the jobs, for the page note. */
  statsAsOf: string | null;
}

export interface ConversionJobRow {
  jobId: string;
  /** Live Job.title. */
  title: string;
  status: "active" | "paused" | "closed";
  /** moderation.status === 'removed'. */
  removed: boolean;
  postedAt: string;
  publicUrl: string | null;
  /** Locked 14. */
  company: { id: string; name: string; location: string | null } | null;
  jobCity: string | null;
  postedBy: { id: string; name: string; role: "employer" | "recruiter" | "admin" | null } | null;
  /** Locked 12. */
  recruiter: { id: string; name: string } | null;
  plan: { key: PlanKey; source: PlanSource; since: string | null };
  paid: { plan: "smart_hire" | "hire_assist"; amountPaise: number; paidAt: string } | null;
  /** The company's live CRM lead; the UI shows a chip only for refund_closed. */
  leadStep: { key: string; label: string } | null;
  /** null = not computed yet (shows "Pending"). */
  match: MatchFacts | null;
  /** histogram[min/5]; null when match is null or noInputs. */
  matchesAtMin: number | null;
  /** Locked 16. */
  applied: number;
}

export interface ConversionJobsResult {
  data: ConversionJobRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  min: number;
  sort: ConversionJobSort;
}

export interface TitleOption {
  key: string;
  label: string;
  count: number;
}
/** Count desc, then label. */
export type TitleOptionsResult = TitleOption[];
