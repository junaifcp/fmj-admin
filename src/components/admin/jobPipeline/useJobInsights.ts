// src/components/admin/jobPipeline/useJobInsights.ts
// Admin job pipeline 3.5: the job's insights (funnel, employer response, pool health,
// best to invite, share kit) for the committed threshold. The page and the Matched tab
// share one cache entry; decisions and invite sends invalidate it (adminInsightsKey).
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import { adminInsightsKey } from "./jobPipelineKeys";

/** `min` undefined = the server's adaptive default (same as the list with no ?min). */
export function useJobInsights(jobId: string, min: number | undefined, enabled = true) {
  return useQuery({
    queryKey: [...adminInsightsKey(jobId), min ?? "auto"],
    queryFn: ({ signal }) => adminJobPipelineApi.getInsights(jobId, min, { signal }),
    enabled: enabled && !!jobId,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}
