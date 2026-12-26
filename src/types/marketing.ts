// Email marketing on SES (docs/email-marketing-ses api-contract "Admin endpoints", as
// built in 1.5, with the 1.6 template variables and uploads). Times are UTC ISO strings;
// the admin shows them in IST.

/** An EmailBuilder.js document (`TReaderDocument`, root block `root`). */
export type EmailDocument = Record<string, { type: string; data: any }>;

/** Every list answers this (1.5 Deviations 14). */
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- templates ----------

export type MarketingTemplateStatus = "active" | "archived";

/** An optional label for the list filter (1.7). */
export const MARKETING_TEMPLATE_CATEGORIES = ["candidates", "employers", "events", "occasions", "general"] as const;
export type MarketingTemplateCategory = (typeof MARKETING_TEMPLATE_CATEGORIES)[number];
export const TEMPLATE_CATEGORY_LABELS: Record<MarketingTemplateCategory, string> = {
  candidates: "Candidates",
  employers: "Employers",
  events: "Events",
  occasions: "Occasions",
  general: "General",
};

/**
 * One column of a template's upload file (1.6, locked 47): `email`, then `firstName` /
 * `lastName` when used (or `fullName`), then the custom variables in first-use order.
 */
export interface TemplateColumn {
  name: string;
  /** The first fallback written for this name, or "". */
  fallback: string;
  /** True when its uses differ: other fallbacks, or some with one and some without. */
  mixed: boolean;
}

/** A row of GET /templates. */
export interface MarketingTemplateSummary {
  _id: string;
  name: string;
  description?: string;
  category?: MarketingTemplateCategory;
  subject: string;
  status: MarketingTemplateStatus;
  version: number;
  /** The custom variables, in first-use order (1.6). Empty on a template last saved before 1.6. */
  variables?: string[];
  updatedAt: string;
  lastUsedAt?: string | null;
}

/** GET /templates/:id. */
export interface MarketingTemplate extends MarketingTemplateSummary {
  preheader?: string;
  document: EmailDocument;
  mergeTags: string[];
  /** The upload columns (1.6). Empty on a template last saved before 1.6. */
  columns?: TemplateColumn[];
  createdAt: string;
}

export interface MarketingTemplateInput {
  name: string;
  description?: string;
  /** `null` clears it on an update; a create leaves it out instead (1.7). */
  category?: MarketingTemplateCategory | null;
  subject: string;
  preheader?: string;
  document: EmailDocument;
}

export type FooterKind = "user" | "contact";

/**
 * One recipient's values for /render and /test-send (1.6): `firstName`, `lastName`,
 * `email` and custom variables by name (at most 20, values at most 500 characters). A
 * built-in left out takes the admin's own value; a custom variable left out its fallback.
 */
export type PreviewVars = Record<string, string>;

/** POST /render: nothing is saved. */
export interface RenderRequest {
  document: EmailDocument;
  subject?: string;
  preheader?: string;
  footerKind?: FooterKind;
  vars?: PreviewVars;
}

/** Merge tags filled with the calling admin's name and address, or `vars`; unsubscribe link `#`. */
export interface RenderResult {
  html: string;
  text: string;
  subject: string;
  preheader: string;
  mergeTags: string[];
  /** The custom variables used (1.6). */
  variables?: string[];
  warnings: string[];
  sizeBytes: number;
}

/**
 * POST /test-send: a saved template (with an optional subject override) or a draft.
 * `vars.email` is ignored: {{email}} is the test address.
 */
export type TestSendRequest =
  | { templateId: string; subject?: string; preheader?: string; to: string[]; vars?: PreviewVars }
  | { document: EmailDocument; subject: string; preheader?: string; to: string[]; vars?: PreviewVars };

export interface TestSendResult {
  to: string;
  ok: boolean;
  messageId?: string;
  error?: string;
}

/** POST /images (201). `_id` is the image library row (1.7). */
export interface UploadedImage {
  _id?: string;
  url: string;
  key: string;
  contentType: string;
  bytes: number;
}

// ---------- audiences ----------

export type MarketingAudienceKind = "candidates" | "employers" | "recruiters" | "contact_list";

/** An open end of a range may be ''. */
export interface DayRange {
  from?: string;
  to?: string;
}

/**
 * `filters` as the 1.5 API checks them: strict per kind (an unknown key is a 400). The
 * names are the old EmailFilterOptions ones; `location.radius` is in metres.
 */
export interface AudienceFilterOptions {
  search?: string;
  dateRange?: DayRange;
  lastActiveRange?: DayRange;
  // candidates
  location?: { lat: number; lng: number; radius?: number };
  skills?: string[];
  jobTitles?: string[];
  subscriptionStatus?: "active" | "inactive" | "all";
  // recruiters
  onboarded?: "true" | "false";
  // recruiters and employers
  companyVerified?: "pending" | "verified" | "rejected";
  // employers
  source?: "ad_landing" | "dashboard" | "invite";
  channel?: "meta_paid" | "direct" | "organic";
  utmCampaign?: string;
  hasCompany?: "true" | "false";
  posted?: "true" | "false";
}

export interface AudienceSpec {
  kind: MarketingAudienceKind;
  filters?: AudienceFilterOptions | null;
  contactListId?: string;
}

/** POST /audiences/count. Frequency skips are only known at send time. */
export interface AudienceCount {
  matched: number;
  eligible: number;
  skipped: { suppressed: number; optedOut: number; invalid: number; duplicate: number };
}

export interface AudienceSampleRow {
  name: string;
  email: string;
  role: string;
  createdAt?: string;
}

// ---------- contact lists ----------

export interface MarketingContactList {
  _id: string;
  name: string;
  source: string;
  consentNote: string;
  consentAt: string;
  attestedBy?: string;
  attestedAt?: string;
  counts: { total: number; valid: number; suppressed: number };
  status: "active" | "archived";
  createdByName?: string | null;
  attestedByName?: string | null;
  /** The template the file was uploaded for (1.6); null for a list imported without one. */
  templateId?: string | null;
  templateName?: string | null;
  /** The columns the file carried, `email` first (1.6). Empty on a list saved before 1.6. */
  columns?: string[];
  createdAt: string;
}

/** A row of the file with no address (`missing`) or a bad one. `line` is where the row ends; the header is line 1. */
export interface InvalidContactRow {
  line: number;
  value: string;
  reason: "missing" | "invalid";
}

/** POST /contact-lists/preview: what the server read, nothing saved. */
export interface ContactListPreview {
  /** Data rows in the file, blank rows aside. */
  total: number;
  /** Addresses that will be saved: unique, valid, not role addresses. Includes the suppressed ones. */
  valid: number;
  duplicates: number;
  roleAddresses: number;
  /** Of `valid`, how many are on the suppression list: saved, never mailed. */
  suppressed: number;
  /** The first 100 invalid rows; `invalidCount` counts them all. */
  invalid: InvalidContactRow[];
  invalidCount: number;
  /**
   * 1.6. `matched`: the columns read, `email` first. `missing`: the template's columns,
   * other than `email`, that the file lacks ([] without a template). `ignored`: the other
   * headers, as written.
   */
  columns: { matched: string[]; missing: string[]; ignored: string[] };
  /** Per matched column other than `email`: empty cells among the valid rows. */
  emptyCounts: Record<string, number>;
  /** Custom values cut to 500 characters. */
  truncated: number;
  /** The first 5 valid rows. */
  sample: ContactSampleRow[];
}

/** A row of the preview's `sample`. `fields` holds the custom values ({} when none). */
export interface ContactSampleRow {
  line: number;
  email: string;
  firstName?: string;
  lastName?: string;
  fields: Record<string, string>;
}

/** The text fields of POST /contact-lists (with the file and `attest: 'true'`). */
export interface ContactListFields {
  name: string;
  source: string;
  consentNote: string;
  /** A bare YYYY-MM-DD, read by the server as an IST day. */
  consentAt: string;
}

export interface MarketingContact {
  _id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  /** Custom values by variable name, empty ones left out (1.6). */
  fields?: Record<string, string>;
  createdAt?: string;
  suppressed: boolean;
}

// ---------- suppression ----------

export type SuppressionReason = "unsubscribe" | "hard_bounce" | "complaint" | "manual" | "invalid";
export type SuppressionSource =
  | "one_click"
  | "unsubscribe_page"
  | "settings"
  | "ses_event"
  | "send_error"
  | "admin"
  | "legacy";

/** GET /suppressions row: `email` is null for an erased account, of which only a hash is kept. */
export interface MarketingSuppressionRow {
  _id: string;
  email: string | null;
  reason: SuppressionReason;
  source: SuppressionSource;
  campaignId?: string;
  userId?: string;
  createdBy?: string;
  note?: string;
  erased: boolean;
  liftable: boolean;
  createdAt: string;
  updatedAt?: string;
}

/** POST /suppressions. */
export interface AddSuppressionsResult {
  added: number;
  /** Already on the list, for any reason (those rows are left as they are). */
  already: number;
  /** What was given that isn't an address. */
  invalid: string[];
}

// ---------- campaigns ----------

export type MarketingCampaignStatus = "draft" | "scheduled" | "sending" | "paused" | "sent" | "cancelled" | "failed";
export type MarketingPausedReason = "admin" | "bounce_guard" | "complaint_guard";

export interface MarketingCampaignCounts {
  targeted: number;
  queued: number;
  sent: number;
  failed: number;
  delivered: number;
  bounced: number;
  softBounced: number;
  complained: number;
  rejected: number;
  delayed: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  skipped: { suppressed: number; optedOut: number; frequency: number; invalid: number; duplicate: number; cancelled: number };
}

/** Fractions to 4 decimals (0.0123 = 1.23%); null when there is nothing to divide by. */
export interface MarketingCampaignRates {
  deliveryRate: number | null;
  bounceRate: number | null;
  complaintRate: number | null;
  openRate: number | null;
  clickRate: number | null;
  unsubscribeRate: number | null;
}

/** A row of GET /campaigns. */
export interface MarketingCampaignSummary {
  _id: string;
  name: string;
  slug: string;
  status: MarketingCampaignStatus;
  audience: { kind: MarketingAudienceKind; contactListId?: string };
  templateId: string;
  scheduledAt?: string | null;
  launchedAt?: string | null;
  finishedAt?: string | null;
  cancelledAt?: string | null;
  pausedReason?: MarketingPausedReason | null;
  counts: MarketingCampaignCounts;
  rates: MarketingCampaignRates;
  createdAt: string;
  updatedAt: string;
}

/** GET /campaigns/:id. */
export interface MarketingCampaign extends MarketingCampaignSummary {
  subject: string;
  preheader?: string;
  audience: AudienceSpec;
  templateVersion?: number;
  lastError?: string;
  frozen?: { subject?: string; preheader?: string; html?: string; text?: string; renderedAt?: string };
  template: { name: string; status: MarketingTemplateStatus; version: number } | null;
  contactList: { name: string; status: string; source: string; counts: MarketingContactList["counts"] } | null;
  createdByName?: string | null;
  launchedByName?: string | null;
}

export interface MarketingCampaignInput {
  name: string;
  templateId: string;
  subject?: string;
  preheader?: string;
  audience: AudienceSpec;
}

/** GET /campaigns/:id/report. `hourly[].hour` is the UTC ISO start of an IST hour (at most 744). */
export interface MarketingCampaignReport {
  counts: MarketingCampaignCounts;
  rates: MarketingCampaignRates;
  /** The top 20 by clicks, without unsubscribe clicks. */
  topLinks: { url: string; clicks: number; uniqueClicks: number }[];
  hourly: { hour: string; sent: number; delivered: number; clicked: number }[];
}

export type MarketingRecipientStatus = "queued" | "sending" | "sent" | "failed" | "skipped";
/** The recipients filter: a status, or what happened after the send. */
export type MarketingRecipientFilter =
  | MarketingRecipientStatus
  | "delivered"
  | "opened"
  | "clicked"
  | "bounced"
  | "complained"
  | "unsubscribed";

/** A row of GET /campaigns/:id/recipients. */
export interface MarketingRecipientRow {
  _id: string;
  email: string;
  role: "candidate" | "employer" | "recruiter" | "contact";
  firstName?: string;
  lastName?: string;
  status: MarketingRecipientStatus;
  skipReason?: "suppressed" | "opted_out" | "frequency" | "invalid" | "cancelled";
  attempts?: number;
  error?: string;
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  bounceType?: "Permanent" | "Transient" | "Undetermined";
  complainedAt?: string;
  unsubscribedAt?: string;
}

// ---------- overview ----------

export interface MarketingOverview {
  sender: { from: string; replyTo: string; configurationSet: string; tenant: string };
  consentMode: string;
  /** `sent` is null when Redis can't be reached. */
  today: { sent: number | null; cap: number; ratePerSec: number };
  last30d: {
    sent: number;
    delivered: number;
    bounceRate: number | null;
    complaintRate: number | null;
    openRate: number | null;
    clickRate: number | null;
    unsubscribed: number;
  };
  campaigns: { sending: number; scheduled: number; paused: number };
  configProblem: string | null;
}

// ---------- errors ----------

/** api-contract "Admin error codes". */
export type MarketingErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_DOCUMENT"
  | "UNKNOWN_MERGE_TAG"
  | "TOO_MANY_VARIABLES"
  | "CONSENT_REQUIRED"
  | "BAD_CSV"
  | "TOO_MANY_ROWS"
  | "BAD_IMAGE"
  | "PAST_TIME"
  | "TOO_FAR_AHEAD"
  | "CONFIRM_NAME"
  | "NOT_FOUND"
  | "NOT_EDITABLE"
  | "NOT_LAUNCHABLE"
  | "BAD_STATE"
  | "LIST_IN_USE"
  | "NOT_LIFTABLE"
  | "FILE_TOO_LARGE"
  | "DAILY_CAP_REACHED"
  | "MARKETING_NOT_CONFIGURED"
  | "SERVICE_UNAVAILABLE"
  | "TOO_MANY_SECTIONS";

/** A refused request, read from the `{ success: false, message, error: { code, details } }` body. */
export interface MarketingApiError {
  status?: number;
  code?: MarketingErrorCode | string;
  message: string;
  details?: any;
}

// ---------- brand kit (1.7, locked 48) ----------

export type {
  BrandButtonStyle,
  BrandColorKey,
  BrandFontFamily,
  BrandKit,
  BrandKitFields,
  BrandSocial,
  BrandSocialNetwork,
} from "@/features/email-builder/starters/brand";

// ---------- design tools (1.7, 1.8, 2.8) ----------

export type {
  ImagePage,
  JobCardItem,
  LibraryImage,
  SavedSection,
  SectionCategory,
  SectionInput,
} from "@/features/email-builder/EditorServices";

// ---------- template versions (1.8, 2.9) ----------

/** A row of GET /templates/:id/versions: one save (only saves from 1.8 on are kept). */
export interface TemplateVersionSummary {
  version: number;
  name: string;
  subject: string;
  savedAt: string;
  savedByName?: string | null;
}

/** GET /templates/:id/versions/:version. There is no restore call: the editor loads it and saves it as new. */
export interface TemplateVersion extends TemplateVersionSummary {
  templateId: string;
  preheader?: string;
  document: EmailDocument;
}
