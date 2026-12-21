// src/api/conversionAdmin.ts
// Admin Matching & conversion 3.1: /api/admin/hiring/conversion
// (docs/admin-matching-conversion/api-contract.md). Every call takes the query built by
// toApiQuery (components/admin/conversion/conversionUrl.ts).
// 3.4: the .xlsx export (GET /export, 2.2), saved by downloadFile.
import { createApiClient } from "./apiClient";
import { downloadFile, type DownloadResult } from "./download";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type { ConversionJobsResult, ConversionSummary, TitleOptionsResult } from "@/types/conversion";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/hiring/conversion`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

type Opts = { signal?: AbortSignal };
type Query = Record<string, string>;

const qs = (query: Query) => new URLSearchParams(query).toString();

export const conversionAdminApi = {
  /** The three cards: every filter except plan. */
  async summary(query: Query, opts?: Opts): Promise<ConversionSummary> {
    const res = await client.get(`/summary?${qs(query)}`, { signal: opts?.signal });
    return res.data.data;
  },

  /** One plan's table (`plan` required), paged and sorted. */
  async jobs(query: Query, opts?: Opts): Promise<ConversionJobsResult> {
    const res = await client.get(`/jobs?${qs(query)}`, { signal: opts?.signal });
    return res.data.data;
  },

  /**
   * The title filter's options for the current view. The server ignores `titles` here and
   * reads `q` as the title search, so the page's own search is replaced by `search`.
   */
  async titleOptions(query: Query, search: string, opts?: Opts): Promise<TitleOptionsResult> {
    const { titles: _titles, q: _q, ...rest } = query;
    const params: Query = { ...rest };
    if (search.trim()) params.q = search.trim();
    const res = await client.get(`/title-options?${qs(params)}`, { signal: opts?.signal });
    return res.data.data;
  },

  /**
   * 3.4: every row of the view as .xlsx (exportApiQuery: no page or limit; no `plan` =
   * all three plans). The file name and row count come from the response headers. Over
   * the server's cap the call fails with status 413 and the server's message.
   */
  async exportXlsx(query: Query, opts?: Opts): Promise<DownloadResult> {
    return downloadFile(client, `/export?${qs(query)}`, "matching-conversion.xlsx", opts);
  },
};

/**
 * The server's message for a failed call, else `fallback`. createApiClient turns an HTTP
 * error into an Error carrying the body's message and a `status`; a network failure has
 * no status, so it gets the fallback.
 */
export function conversionErrorMessage(err: unknown, fallback: string): string {
  const e = err as { status?: unknown; message?: unknown } | null;
  return typeof e?.status === "number" && typeof e.message === "string" && e.message.trim()
    ? e.message
    : fallback;
}
