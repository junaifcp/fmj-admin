// src/api/employerAdLeads.ts
// Meta employer leads 2.1: /api/admin/employer-ad-leads — upload the Meta export (a dry
// run first, then import), list, one lead, upload history, remove and release.
// docs/meta-employer-leads/api-contract.md "Admin (1.1)".
// Employer lead conversion 4.1: the list's `reason` and `holdFor` filters and `meta.counts`.
// 4.2: edit a lead, Convert (one, some or every ready lead), Retry and Reopen.
// 4.3: the city names (list, set a place) and Change sign-in email. Ad form confirm 5.1: that
// change emails nobody any more.
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  AdLeadBatch,
  AdLeadConvertMany,
  AdLeadDetail,
  AdLeadEdit,
  AdLeadEmailChange,
  AdLeadList,
  AdLeadListParams,
  AdLeadUploadResult,
  CityPlaceItem,
  CityPlaceParams,
  PageMeta,
} from "@/types/employerAdLeads";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/employer-ad-leads`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

/**
 * Edit, Reopen and a city name check leads before they answer; Change email sends an email on
 * an older backend.
 */
const CHECK_TIMEOUT_MS = 60_000;

const leadPath = (id: string) => `/${encodeURIComponent(id)}`;

/** Drops empty values so the URL only carries the filters in use. */
function clean(params: AdLeadListParams | CityPlaceParams): Record<string, string | number> {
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
    const meta = (res.data.meta ?? {}) as PageMeta & { counts?: AdLeadList["tabCounts"] };
    // `meta.counts` is how the page knows the backend has the conversion tabs.
    return { ...res.data.data, meta, tabCounts: meta.counts ?? null };
  },
  async get(id: string): Promise<AdLeadDetail> {
    const res = await client.get(leadPath(id));
    return res.data.data;
  },
  async batches(page = 1, limit = 20): Promise<{ items: AdLeadBatch[]; meta: PageMeta }> {
    const res = await client.get("/batches", { params: { page, limit } });
    return { items: res.data.data.items, meta: res.data.meta as PageMeta };
  },
  /**
   * Changes a waiting lead and checks it again. Answers the lead as `get` does. 400 for a
   * bad field; 409 LEAD_BUSY, LEAD_NOT_WAITING or CONFLICT (see `leadApiError`).
   */
  async editLead(id: string, body: AdLeadEdit): Promise<AdLeadDetail> {
    // The check may take its whole budget (20 s on the server): longer than the client's default.
    const res = await client.patch(leadPath(id), body, { timeout: CHECK_TIMEOUT_MS });
    return res.data.data;
  },
  /** Puts a ready lead on the convert queue. 409 CONVERT_OFF, LEAD_BUSY, LEAD_NOT_WAITING, NOT_READY, CONFLICT. */
  async convertLead(id: string): Promise<{ state: "queued" }> {
    const res = await client.post(`${leadPath(id)}/convert`);
    return res.data.data;
  },
  /** Queues every lead of the set that can be queued; `skipped` is the rest. 409 CONVERT_OFF. */
  async convertMany(body: AdLeadConvertMany): Promise<{ queued: number; skipped: number }> {
    const res = await client.post("/convert", body);
    return res.data.data;
  },
  /** A failed lead goes back on the queue. 409 CONVERT_OFF, LEAD_BUSY, LEAD_NOT_WAITING, NOT_FAILED. */
  async retryLead(id: string): Promise<{ state: "queued" }> {
    const res = await client.post(`${leadPath(id)}/retry`);
    return res.data.data;
  },
  /** A closed lead waits again (`pending`) and is checked. Answers the lead as `get` does. */
  async reopenLead(id: string): Promise<AdLeadDetail> {
    const res = await client.post(`${leadPath(id)}/reopen`, undefined, { timeout: CHECK_TIMEOUT_MS });
    return res.data.data;
  },
  /**
   * For a converted lead whose account was made from it, never signed in to and not
   * confirmed: changes the sign-in email. Nothing is emailed (docs/ad-form-confirm locked
   * 34); `changed: false` = the account already had this email. An older backend sends the
   * welcome email again and answers `welcome`. 409 ALREADY_SIGNED_IN, EMAIL_TAKEN; 400 for
   * a bad address or an account that was not made from a lead.
   */
  async changeLeadEmail(id: string, email: string): Promise<AdLeadEmailChange> {
    const res = await client.post(`${leadPath(id)}/change-email`, { email }, { timeout: CHECK_TIMEOUT_MS });
    return res.data.data;
  },
  /** The city spellings of one status (`unresolved` by default), newest change first. */
  async listCityPlaces(params: CityPlaceParams): Promise<{ items: CityPlaceItem[]; meta: PageMeta }> {
    const res = await client.get("/city-places", { params: clean(params) });
    return { items: res.data.data.items, meta: res.data.meta as PageMeta };
  },
  /**
   * Sets the place of a spelling; every waiting lead with that key is checked again.
   * 400 with `details.reason` for a place outside India or one that is too broad.
   */
  async setCityPlace(key: string, placeId: string): Promise<{ item: CityPlaceItem; rechecked: number }> {
    const res = await client.put(`/city-places/${encodeURIComponent(key)}`, { placeId }, { timeout: CHECK_TIMEOUT_MS });
    return res.data.data;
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
  cityPlaces: (params: CityPlaceParams) => ["employer-ad-leads", "city-places", params] as const,
  /** The number of unresolved spellings, for the City names button. */
  cityPlaceCount: ["employer-ad-leads", "city-places", "count"] as const,
};
