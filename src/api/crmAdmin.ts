// src/api/crmAdmin.ts
// Recruiter CRM 4.1: /api/admin/crm — reassign or release a company a recruiter owns
// (docs/fitmyjob-recruiter-crm, backend phase 1.6). Both write an activity-log row.
// Lead flow 7.1: Job seeker hand-overs and the Paid-by-hand proof image.
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  CrmReassignResult,
  CrmReleaseResult,
  JobSeekerHandledResult,
  JobSeekerLeadList,
} from "@/types/recruiterAdmin";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/crm`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

const companyPath = (companyId: string) => `/companies/${encodeURIComponent(companyId)}`;

export const crmAdminApi = {
  /** 409 when the recruiter is suspended or already owns it; 404 when nobody owns it. */
  async reassign(companyId: string, recruiterUserId: string, reason: string): Promise<CrmReassignResult> {
    const res = await client.post(`${companyPath(companyId)}/reassign`, { recruiterUserId, reason });
    return res.data.data;
  },
  /** Unpaid open jobs go back to the Job desk; 404 when nobody owns it. */
  async release(companyId: string, reason: string): Promise<CrmReleaseResult> {
    const res = await client.post(`${companyPath(companyId)}/release`, { reason });
    return res.data.data;
  },
  /** Leads closed as Job seeker: To hand over (handled=false) or Handled, newest first. */
  async jobSeekerLeads(params: { handled: boolean; page?: number; limit?: number }): Promise<JobSeekerLeadList> {
    const res = await client.get("/job-seeker-leads", {
      params: { handled: String(params.handled), page: params.page ?? 1, limit: params.limit ?? 20 },
    });
    return res.data.data;
  },
  /** Idempotent; 404 when the lead is not a Job seeker lead. Writes an activity-log row. */
  async markJobSeekerHandled(leadId: string): Promise<JobSeekerHandledResult> {
    const res = await client.post(`/job-seeker-leads/${encodeURIComponent(leadId)}/handled`);
    return res.data.data;
  },
  /** The Paid-by-hand proof image (private); 404 when the lead has none. */
  async leadProof(leadId: string): Promise<Blob> {
    const res = await client.get(`/leads/${encodeURIComponent(leadId)}/proof`, {
      responseType: "blob",
      timeout: 60_000,
    });
    return res.data as Blob;
  },
};
