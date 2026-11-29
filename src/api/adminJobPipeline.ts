// src/api/adminJobPipeline.ts
// Admin job pipeline 3.1 (docs/admin-job-pipeline/api-contract.md): the job page's
// candidate endpoints under /api/admin/jobs/:id. Every read takes `{ signal }` so
// react-query can cancel a stale request (the 3.2 slider relies on it).
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  AdminDecisionBody,
  AdminDecisionResult,
  AdminPickFullView,
  AdminPicksData,
  AdminPicksQuery,
  InviteRequest,
  InviteResult,
  JobInsights,
  PickLocationOption,
  RemarkView,
} from "@/types/jobPipeline";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/jobs`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

type Opts = { signal?: AbortSignal };
const job = (id: string) => `/${encodeURIComponent(id)}`;
const person = (jobId: string, uid: string) =>
  `${job(jobId)}/candidates/${encodeURIComponent(uid)}`;

export const adminJobPipelineApi = {
  /** GET …/picks. No `minMatch` = the server's adaptive default (meta says which). */
  async getPicks(jobId: string, q: AdminPicksQuery, opts?: Opts): Promise<AdminPicksData> {
    const qs = new URLSearchParams({ tab: q.tab });
    if (q.page) qs.set("page", String(q.page));
    if (q.limit) qs.set("limit", String(q.limit));
    if (q.minMatch !== undefined) qs.set("minMatch", String(q.minMatch));
    if (q.around) qs.set("around", q.around);
    for (const [k, v] of Object.entries(q.filters ?? {})) if (v) qs.set(k, v);
    const res = await client.get(`${job(jobId)}/picks?${qs.toString()}`, { signal: opts?.signal });
    return res.data.data;
  },

  async getFullView(jobId: string, uid: string, opts?: Opts): Promise<AdminPickFullView> {
    const res = await client.get(`${job(jobId)}/picks/${encodeURIComponent(uid)}/full`, {
      signal: opts?.signal,
    });
    return res.data.data;
  },

  async getRemarks(jobId: string, uid: string, opts?: Opts): Promise<RemarkView[]> {
    const res = await client.get(`${person(jobId, uid)}/remarks`, { signal: opts?.signal });
    return res.data.data.remarks;
  },

  /** 2.1: decide for the employer. Overriding a hiring-team decision needs `overrideNote`. */
  async decide(jobId: string, uid: string, body: AdminDecisionBody): Promise<AdminDecisionResult> {
    const res = await client.post(`${person(jobId, uid)}/decision`, body);
    return res.data.data;
  },

  async addRemark(jobId: string, uid: string, text: string): Promise<RemarkView> {
    const res = await client.post(`${person(jobId, uid)}/remarks`, { text });
    return res.data.data.remark;
  },

  async deleteRemark(jobId: string, uid: string, remarkId: string): Promise<void> {
    await client.delete(`${person(jobId, uid)}/remarks/${encodeURIComponent(remarkId)}`);
  },

  /** 2.2: dry run (`dryRun: true`) or real send of WhatsApp invites. */
  async inviteWhatsapp(jobId: string, body: InviteRequest): Promise<InviteResult> {
    const res = await client.post(`${job(jobId)}/invites/whatsapp`, body);
    return res.data.data;
  },

  /** 2.3: funnel, employer response, pool health, best to invite, share kit. */
  async getInsights(jobId: string, minMatch?: number, opts?: Opts): Promise<JobInsights> {
    const qs = minMatch !== undefined ? `?minMatch=${minMatch}` : "";
    const res = await client.get(`${job(jobId)}/insights${qs}`, { signal: opts?.signal });
    return res.data.data;
  },
};

/**
 * 3.2: the filters sheet's place search (our own city list, no Google), as the employer
 * app's `getLocationOptions` so the ported sheet calls it the same way.
 */
export async function getLocationOptions(
  q: string,
  limit = 8,
  signal?: AbortSignal,
): Promise<PickLocationOption[]> {
  const res = await client.get(`/location-options`, { params: { q, limit }, signal });
  return res.data.data;
}
