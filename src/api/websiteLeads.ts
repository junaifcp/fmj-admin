// src/api/websiteLeads.ts
import { createApiClient } from "./apiClient";
import { API_BASE_ADMIN } from "./admin";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import type { WebsiteLeadsResponse } from "@/types/websiteLeads";

const client = createApiClient({
  baseURL: `${API_BASE_ADMIN}/candidates/website-leads`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

export const websiteLeadsApi = {
  // The body has `pagination` and `sources` next to `data`, not inside it.
  async list(
    params: Record<string, string>,
    signal?: AbortSignal
  ): Promise<WebsiteLeadsResponse> {
    const res = await client.get("", { params, signal });
    return {
      data: res.data.data,
      pagination: res.data.pagination,
      sources: res.data.sources,
    };
  },
};
