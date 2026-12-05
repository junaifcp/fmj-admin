// src/api/crmAdmin.ts
// Recruiter CRM 4.1: /api/admin/crm — reassign or release a company a recruiter owns
// (docs/fitmyjob-recruiter-crm, backend phase 1.6). Both write an activity-log row.
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type { CrmReassignResult, CrmReleaseResult } from "@/types/recruiterAdmin";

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
};
