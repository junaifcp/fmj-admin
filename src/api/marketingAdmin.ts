// src/api/marketingAdmin.ts
// Email marketing on SES: /api/admin/marketing (docs/email-marketing-ses api-contract
// "Admin endpoints", built in backend 1.5 and 1.6). Every list answers { items, total,
// page, limit }. Errors keep the contract code: read them with marketingErrorOf().
import { createApiClient } from "./apiClient";
import { getAuthToken, clearTokenCache } from "@/utils/auth";
import { apiBaseUrl } from "@/config/env";
import type {
  AddSuppressionsResult,
  AudienceCount,
  AudienceSampleRow,
  AudienceSpec,
  ContactListFields,
  ContactListPreview,
  MarketingApiError,
  MarketingCampaign,
  MarketingCampaignInput,
  MarketingCampaignReport,
  MarketingCampaignSummary,
  MarketingContact,
  MarketingContactList,
  MarketingOverview,
  MarketingRecipientFilter,
  MarketingRecipientRow,
  MarketingSuppressionRow,
  MarketingTemplate,
  MarketingTemplateInput,
  MarketingTemplateStatus,
  MarketingTemplateSummary,
  Paged,
  RenderRequest,
  SuppressionReason,
  RenderResult,
  TestSendRequest,
  TestSendResult,
  UploadedImage,
} from "@/types/marketing";

const client = createApiClient({
  baseURL: `${apiBaseUrl.replace(/\/$/, "")}/admin/marketing`,
  getAuthToken,
  onAuthError: () => clearTokenCache(),
});

const enc = encodeURIComponent;

/**
 * The status, contract code, message and details of a failed call. apiClient turns an
 * HTTP error into an Error with `status` and the axios error in `original`.
 */
export function marketingErrorOf(err: unknown): MarketingApiError {
  const e = err as {
    status?: number;
    message?: string;
    original?: { response?: { status?: number; data?: any } };
  } | null;
  const body = e?.original?.response?.data;
  return {
    status: e?.status ?? e?.original?.response?.status,
    code: body?.error?.code,
    message:
      (typeof body?.message === "string" && body.message) ||
      e?.message ||
      "Something went wrong. Try again.",
    details: body?.error?.details,
  };
}

export const marketingAdminApi = {
  // ---------- templates ----------

  /** Last edited first. Without `status`, both states; `search` is any part of the name. */
  async listTemplates(params: {
    status?: MarketingTemplateStatus;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Paged<MarketingTemplateSummary>> {
    const res = await client.get("/templates", {
      params: {
        status: params.status || undefined,
        search: params.search?.trim() || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return res.data.data;
  },
  async getTemplate(id: string): Promise<MarketingTemplate> {
    const res = await client.get(`/templates/${enc(id)}`);
    return res.data.data;
  },
  /**
   * 400 INVALID_DOCUMENT (details.issues), UNKNOWN_MERGE_TAG (details.tags) or
   * TOO_MANY_VARIABLES (details.variables). The answer carries `variables` and `columns`.
   */
  async createTemplate(input: MarketingTemplateInput): Promise<MarketingTemplate> {
    const res = await client.post("/templates", input);
    return res.data.data;
  },
  /** Any of the create fields; the version goes up on every save. */
  async updateTemplate(id: string, patch: Partial<MarketingTemplateInput>): Promise<MarketingTemplate> {
    const res = await client.put(`/templates/${enc(id)}`, patch);
    return res.data.data;
  },

  /** 201: a new active template, "Copy of …", at version 1. */
  async duplicateTemplate(id: string): Promise<MarketingTemplate> {
    const res = await client.post(`/templates/${enc(id)}/duplicate`);
    return res.data.data;
  },
  /** A new campaign can't use an archived template; it can still be edited. */
  async archiveTemplate(id: string): Promise<MarketingTemplate> {
    const res = await client.post(`/templates/${enc(id)}/archive`);
    return res.data.data;
  },
  async unarchiveTemplate(id: string): Promise<MarketingTemplate> {
    const res = await client.post(`/templates/${enc(id)}/unarchive`);
    return res.data.data;
  },

  // ---------- preview, test send, images ----------

  /** The server render: what is sent, with the admin's own name in the tags, or `req.vars`. */
  async render(req: RenderRequest): Promise<RenderResult> {
    const res = await client.post("/render", req, { timeout: 30_000 });
    return res.data.data;
  },
  /**
   * One result per address (a suppressed one is `ok: false`, never mailed). 429
   * DAILY_CAP_REACHED, 503 MARKETING_NOT_CONFIGURED or SERVICE_UNAVAILABLE.
   */
  async testSend(req: TestSendRequest): Promise<TestSendResult[]> {
    const res = await client.post("/test-send", req, { timeout: 60_000 });
    return res.data.data.results;
  },
  /** PNG, JPEG, GIF or WebP up to 2 MB (400 BAD_IMAGE); 503 without the CDN. */
  async uploadImage(file: File): Promise<UploadedImage> {
    const form = new FormData();
    form.append("image", file);
    const res = await client.post("/images", form, {
      // The browser sets the multipart boundary; the client's JSON default must not apply.
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
    });
    return res.data.data;
  },

  // ---------- audiences ----------

  /** Who would get it: matched, eligible after the skips. Frequency skips come at send time. */
  async countAudience(spec: AudienceSpec, signal?: AbortSignal): Promise<AudienceCount> {
    const res = await client.post("/audiences/count", spec, { signal, timeout: 30_000 });
    return res.data.data;
  },
  /** The first people the campaign would reach (1–20). */
  async sampleAudience(spec: AudienceSpec, limit = 20): Promise<AudienceSampleRow[]> {
    const res = await client.post("/audiences/sample", { ...spec, limit }, { timeout: 30_000 });
    return res.data.data.rows;
  },

  // ---------- contact lists ----------

  async listContactLists(params: { status?: "active" | "archived"; page?: number; limit?: number } = {}): Promise<
    Paged<MarketingContactList>
  > {
    const res = await client.get("/contact-lists", {
      params: { status: params.status, page: params.page ?? 1, limit: params.limit ?? 100 },
    });
    return res.data.data;
  },

  async getContactList(id: string): Promise<MarketingContactList> {
    const res = await client.get(`/contact-lists/${enc(id)}`);
    return res.data.data;
  },

  /** By address; `search` is the start of an address. Each row says if it is suppressed. */
  async listContacts(
    id: string,
    params: { search?: string; page?: number; limit?: number } = {}
  ): Promise<Paged<MarketingContact>> {
    const res = await client.get(`/contact-lists/${enc(id)}/contacts`, {
      params: { search: params.search?.trim() || undefined, page: params.page ?? 1, limit: params.limit ?? 20 },
    });
    return res.data.data;
  },

  /**
   * The server reads the CSV and counts what it would save; nothing is saved (locked 23).
   * With `templateId` (1.6) it also reads the template's columns. 404 for an unknown
   * template, 400 VALIDATION_ERROR for an archived one.
   */
  async previewContactList(file: File, templateId?: string | null): Promise<ContactListPreview> {
    const form = new FormData();
    if (templateId) form.append("templateId", templateId);
    form.append("file", file);
    const res = await client.post("/contact-lists/preview", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120_000,
    });
    return res.data.data;
  },

  /**
   * Saves the list: the server reads the file again, with the consent fields and the tick
   * (locked 5). With `templateId` (1.6) each contact keeps that template's values.
   */
  async createContactList(file: File, fields: ContactListFields, templateId?: string | null): Promise<MarketingContactList> {
    const form = new FormData();
    // The server checks these consent fields before it parses the CSV (api-contract).
    form.append("name", fields.name.trim());
    form.append("source", fields.source.trim());
    form.append("consentNote", fields.consentNote.trim());
    form.append("consentAt", fields.consentAt);
    form.append("attest", "true");
    if (templateId) form.append("templateId", templateId);
    form.append("file", file);
    const res = await client.post("/contact-lists", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120_000,
    });
    return res.data.data;
  },

  /** Deletes the contacts and keeps the list row; 409 LIST_IN_USE while a campaign needs them. */
  async archiveContactList(id: string): Promise<MarketingContactList> {
    const res = await client.post(`/contact-lists/${enc(id)}/archive`);
    return res.data.data;
  },

  // ---------- suppression ----------

  /** Newest first. `search` is the start of an address; a whole address also finds an erased account's row. */
  async listSuppressions(
    params: { reason?: SuppressionReason | ""; search?: string; page?: number; limit?: number } = {}
  ): Promise<Paged<MarketingSuppressionRow>> {
    const res = await client.get("/suppressions", {
      params: {
        reason: params.reason || undefined,
        search: params.search?.trim() || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return res.data.data;
  },

  /** New rows get reason `manual`; rows already there are kept as they are. */
  async addSuppressions(emails: string[], note: string): Promise<AddSuppressionsResult> {
    const res = await client.post("/suppressions", { emails, note: note.trim() });
    return res.data.data;
  },

  /** Only `unsubscribe` and `manual` rows; 409 NOT_LIFTABLE otherwise. The note goes to the audit log. */
  async liftSuppression(id: string, note: string): Promise<{ lifted: true; _id: string; reason: SuppressionReason }> {
    const res = await client.delete(`/suppressions/${enc(id)}`, { data: { note: note.trim() } });
    return res.data.data;
  },

  // ---------- campaigns ----------

  /** Newest first. `status` may name several (the Sending tab is "sending,paused"). */
  async listCampaigns(
    params: { status?: string; search?: string; page?: number; limit?: number } = {}
  ): Promise<Paged<MarketingCampaignSummary>> {
    const res = await client.get("/campaigns", {
      params: {
        status: params.status || undefined,
        search: params.search || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return res.data.data;
  },
  async getCampaign(id: string, opts: { frozen?: boolean } = {}): Promise<MarketingCampaign> {
    const res = await client.get(`/campaigns/${enc(id)}`, {
      params: opts.frozen ? { include: "frozen" } : undefined,
    });
    return res.data.data;
  },
  /** 201, a draft. 400 for an archived template or list, 400 UNKNOWN_MERGE_TAG. */
  async createCampaign(input: MarketingCampaignInput): Promise<MarketingCampaign> {
    const res = await client.post("/campaigns", input);
    return res.data.data;
  },
  /** 409 NOT_EDITABLE unless draft or scheduled; a scheduled one keeps its template and audience. */
  async updateCampaign(id: string, patch: Partial<MarketingCampaignInput>): Promise<MarketingCampaign> {
    const res = await client.put(`/campaigns/${enc(id)}`, patch);
    return res.data.data;
  },
  /** Send now. 400 CONFIRM_NAME above 5,000 eligible, 409 NOT_LAUNCHABLE, 503 MARKETING_NOT_CONFIGURED. */
  async launchCampaign(id: string, confirmName?: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/launch`, confirmName ? { confirmName } : {});
    return res.data.data;
  },
  /** `scheduledAt` is UTC ISO. 400 PAST_TIME (under 5 minutes), TOO_FAR_AHEAD, CONFIRM_NAME. */
  async scheduleCampaign(id: string, scheduledAt: string, confirmName?: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/schedule`, {
      scheduledAt,
      ...(confirmName ? { confirmName } : {}),
    });
    return res.data.data;
  },
  /** Counts, rates, the top links and the hourly buckets. */
  async getCampaignReport(id: string): Promise<MarketingCampaignReport> {
    const res = await client.get(`/campaigns/${enc(id)}/report`);
    return res.data.data;
  },
  async listRecipients(
    id: string,
    params: { status?: MarketingRecipientFilter | ""; search?: string; page?: number; limit?: number } = {}
  ): Promise<Paged<MarketingRecipientRow>> {
    const res = await client.get(`/campaigns/${enc(id)}/recipients`, {
      params: {
        status: params.status || undefined,
        search: params.search || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return res.data.data;
  },
  /** Sending → paused. 409 BAD_STATE otherwise. */
  async pauseCampaign(id: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/pause`);
    return res.data.data;
  },
  /** Paused (by an admin or a guard) → sending. 409 BAD_STATE otherwise. */
  async resumeCampaign(id: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/resume`);
    return res.data.data;
  },
  /** Any state before sent → cancelled; people still queued are skipped. 409 BAD_STATE otherwise. */
  async cancelCampaign(id: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/cancel`);
    return res.data.data;
  },
  /** 201, a draft named "<name> (copy)" with the same template and audience. */
  async duplicateCampaign(id: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/duplicate`);
    return res.data.data;
  },
  /** Back to draft. 409 BAD_STATE unless scheduled. */
  async unscheduleCampaign(id: string): Promise<MarketingCampaign> {
    const res = await client.post(`/campaigns/${enc(id)}/unschedule`);
    return res.data.data;
  },

  // ---------- overview ----------

  /** The sender, today's count and cap, the send rate, and what isn't set up. */
  async getOverview(): Promise<MarketingOverview> {
    const res = await client.get("/overview");
    return res.data.data;
  },
};
