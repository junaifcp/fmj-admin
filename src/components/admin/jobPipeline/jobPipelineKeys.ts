// src/components/admin/jobPipeline/jobPipelineKeys.ts
// Admin job pipeline 3.1: constants shared by the job page's components (kept out of
// component files so fast refresh keeps working).

/** react-query keys of the job page (3.2–3.5 add theirs here). */
export const adminJobQueryKey = (id: string) => ["admin-job", id] as const;

/** Activity log labels for a job's own history. */
export const JOB_ACTION_LABELS: Record<string, string> = {
  "job.flag": "Flagged",
  "job.unflag": "Unflagged",
  "job.remove": "Removed",
  "job.restore": "Restored",
  "job.close": "Closed",
  "job.poster_regenerate": "Poster regenerated",
  "job.tags_set": "Tags edited",
  "job.tags_bulk": "Tags changed in bulk",
  // Legacy: external apply (removed 2026-12); kept so old history rows keep their text.
  "job.apply_settings": "Apply link or Google indexing changed",
  // Admin job pipeline 2.1 / 2.2
  "job.candidate_decision": "Candidate decision by FitMyJob",
  "job.candidate_remark": "Candidate remark by FitMyJob",
  "job.invite_bulk": "WhatsApp invites sent",
};

/**
 * 3.2: one infinite list per tab, threshold ('auto' = the server's adaptive pick) and
 * filter set. Every key starts with ["admin-job-picks", jobId], so 3.3/3.4 can patch or
 * invalidate all of a job's lists at once.
 */
export const adminPicksQueryKey = (
  id: string,
  tab: "matched" | "applied",
  min: number | "auto",
  filtersKey: string,
) => ["admin-job-picks", id, tab, min, filtersKey] as const;

/** 3.3: one candidate's full view on this job. */
export const adminFullViewKey = (jobId: string, uid: string) =>
  ["admin-job-full", jobId, uid] as const;

/** 2.3/3.5: the job's insights (every threshold under this prefix). */
export const adminInsightsKey = (jobId: string) => ["admin-job-insights", jobId] as const;
