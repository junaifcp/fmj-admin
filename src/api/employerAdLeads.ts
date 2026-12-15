// src/api/employerAdLeads.ts
// Meta employer leads 2.1: /api/admin/employer-ad-leads — upload the Meta export (a dry
// run first, then import), list, one lead, upload history, remove and release.
// docs/meta-employer-leads/api-contract.md "Admin (1.1)".
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  AdLeadBatch,
  AdLeadDetail,
  AdLeadList,
  AdLeadListParams,
  AdLeadUploadResult,
  PageMeta,
} from "@/types/employerAdLeads";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/employer-ad-leads`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

const leadPath = (id: string) => `/${encodeURIComponent(id)}`;

/** Drops empty values so the URL only carries the filters in use. */
function clean(params: AdLeadListParams): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v as string | number;
  }
  return out;
}

export const employerAdLeadsApi = {
  /**
   * `dryRun` true: every row with its status, nothing saved. false: imports the same
   * file. 400 for a wrong type or missing columns, 413 over 5 MB.
   */
  async upload(file: File, dryRun: boolean): Promise<AdLeadUploadResult> {
    const form = new FormData();
    form.append("file", file);
    const res = await client.post("/upload", form, {
      params: { dryRun: dryRun ? "1" : "0" },
      // The browser sets the multipart boundary; the client's JSON default must not apply.
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120_000,
    });
    return res.data.data;
  },
  async list(params: AdLeadListParams): Promise<AdLeadList> {
    const res = await client.get("/", { params: clean(params) });
    return { ...res.data.data, meta: res.data.meta as PageMeta };
  },
  async get(id: string): Promise<AdLeadDetail> {
    const res = await client.get(leadPath(id));
    return res.data.data;
  },
  async batches(page = 1, limit = 20): Promise<{ items: AdLeadBatch[]; meta: PageMeta }> {
    const res = await client.get("/batches", { params: { page, limit } });
    return { items: res.data.data.items, meta: res.data.meta as PageMeta };
  },
  /** Off the desk (or away from a recruiter) for good. 409 once an account exists. */
  async remove(id: string, reason: string): Promise<{ id: string; status: "removed" }> {
    const res = await client.post(`${leadPath(id)}/remove`, { reason });
    return res.data.data;
  },
  /** A taken lead that is still open goes back on the desk. */
  async release(id: string, reason: string): Promise<{ id: string; status: "on_desk" }> {
    const res = await client.post(`${leadPath(id)}/release`, reason ? { reason } : {});
    return res.data.data;
  },
};

export const employerAdLeadKeys = {
  all: ["employer-ad-leads"] as const,
  list: (params: AdLeadListParams) => ["employer-ad-leads", "list", params] as const,
  detail: (id: string) => ["employer-ad-leads", "detail", id] as const,
  batches: (page: number) => ["employer-ad-leads", "batches", page] as const,
};
