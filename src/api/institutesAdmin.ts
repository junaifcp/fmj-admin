// src/api/institutesAdmin.ts
// Institute module 4.1: /api/admin/institutes — list, one institute, suspend and
// reactivate. docs/institute-module/api-contract.md "Admin (4.1)".
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  AdminInstituteDetail,
  AdminInstituteList,
  InstituteListParams,
} from "@/types/institutesAdmin";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/institutes`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

const institutePath = (id: string) => `/${encodeURIComponent(id)}`;

/** Drops empty values so the URL only carries the filters in use. */
function clean(params: InstituteListParams): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v as string | number;
  }
  return out;
}

export const institutesAdminApi = {
  /** Newest created first, 25 a page. `q` (2–60) matches the name or the owner email. */
  async list(params: InstituteListParams): Promise<AdminInstituteList> {
    const res = await client.get("/", { params: clean(params) });
    return res.data.data;
  },
  async get(id: string): Promise<AdminInstituteDetail> {
    const res = await client.get(institutePath(id));
    return res.data.data;
  },
  /** Reason 5–500. Signs the owner out; their links stop working. 409 for a deleted owner. */
  async suspend(id: string, reason: string): Promise<{ isActive: false }> {
    const res = await client.post(`${institutePath(id)}/suspend`, { reason });
    return res.data.data;
  },
  async reactivate(id: string): Promise<{ isActive: true }> {
    const res = await client.post(`${institutePath(id)}/reactivate`);
    return res.data.data;
  },
};

export const institutesAdminKeys = {
  all: ["admin-institutes"] as const,
  list: (params: InstituteListParams) => ["admin-institutes", "list", params] as const,
  detail: (id: string) => ["admin-institutes", "detail", id] as const,
};
