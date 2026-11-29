// Admin job pipeline 3.3: the company named in the full view's WhatsApp texts. The
// employer app reads its own company; admin reads the job's company from the job page's
// cached job (the page loads it first).
import { useQueryClient } from "@tanstack/react-query";
import type { AdminJobDetail } from "@/types/recruiterAdmin";
import { adminJobQueryKey } from "../jobPipelineKeys";

export function useHirerCompany(jobId: string): string {
  const job = useQueryClient().getQueryData<AdminJobDetail>(adminJobQueryKey(jobId));
  return job?.companyId?.name ?? "";
}
