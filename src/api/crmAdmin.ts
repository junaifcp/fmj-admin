// src/api/crmAdmin.ts
// Recruiter CRM 4.1: /api/admin/crm — reassign or release a company a recruiter owns
// (docs/fitmyjob-recruiter-crm, backend phase 1.6). Both write an activity-log row.
// Lead flow 7.1: Job seeker hand-overs and the lead's payment proof image.
// Locked 82 (owner 2026-12-15): FitMyJob's pay-to details (bank, UPI, QR) for CRM invoices.
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type { CrmPaymentDetails } from "@/types/employerAdmin";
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
  /** The lead's payment proof image (private); 404 when the lead has none. */
  async leadProof(leadId: string): Promise<Blob> {
    const res = await client.get(`/leads/${encodeURIComponent(leadId)}/proof`, {
      responseType: "blob",
      timeout: 60_000,
    });
    return res.data as Blob;
  },
  /** FitMyJob's pay-to details; all null until an admin saves them. */
  async paymentDetails(): Promise<CrmPaymentDetails> {
    const res = await client.get("/payment-details");
    return res.data.data;
  },
  /** Empty fields are null and clear the value. 400 names the field in error.details.field. */
  async savePaymentDetails(body: Record<string, string | null>): Promise<CrmPaymentDetails> {
    const res = await client.put("/payment-details", body);
    return res.data.data;
  },
  /** The QR image (private); 404 when there is none. */
  async paymentQr(): Promise<Blob> {
    const res = await client.get("/payment-details/qr", { responseType: "blob", timeout: 60_000 });
    return res.data as Blob;
  },
  /** JPEG, PNG or WebP up to 2 MB, multipart field `qr`; replaces the old one. */
  async uploadPaymentQr(file: File): Promise<CrmPaymentDetails> {
    const form = new FormData();
    form.append("qr", file);
    const res = await client.post("/payment-details/qr", form, {
      // The browser sets the multipart boundary; the client's JSON default must not apply.
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
    });
    return res.data.data;
  },
  async removePaymentQr(): Promise<CrmPaymentDetails> {
    const res = await client.delete("/payment-details/qr");
    return res.data.data;
  },
};
