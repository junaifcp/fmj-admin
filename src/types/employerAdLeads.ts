// Meta employer leads 2.1: shapes of /api/admin/employer-ad-leads
// (docs/meta-employer-leads/api-contract.md "Admin (1.1)").

export type AdLeadStatus = "on_desk" | "taken" | "account_created" | "merged" | "removed";
export type AdLeadLinkedVia = "signup" | "recruiter";
export type AdLeadGender = "male" | "female" | "any";
export type AdLeadRowStatus =
  | "new"
  | "already_imported"
  | "duplicate_phone"
  | "existing_employer"
  | "existing_claimed"
  | "invalid";

/** The list tabs (plus the Job seeker chip). */
export type AdLeadListStatus =
  | "on_desk"
  | "taken"
  | "closed"
  | "account_created"
  | "job_posted"
  | "merged"
  | "removed"
  | "job_seeker";

export type AdLeadCountKey = Exclude<AdLeadListStatus, "job_seeker">;

export interface AdLeadForm {
  companyName: string | null;
  city: string | null;
  role: string | null;
  salaryText: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  gender: AdLeadGender;
  lookingFor: string | null;
  answers: Record<string, string>;
}

export interface AdLeadMeta {
  platform: "ig" | "fb" | null;
  isOrganic: boolean;
  campaignId: string | null;
  campaignName: string | null;
  adsetId: string | null;
  adsetName: string | null;
  adId: string | null;
  adName: string | null;
  formId: string | null;
  formName: string | null;
}

export interface AdLeadContact {
  fullName: string | null;
  phone: string;
  email: string | null;
}

export interface AdLeadItem {
  id: string;
  metaLeadId: string;
  submittedAt: string | null;
  importedAt: string | null;
  status: AdLeadStatus;
  stage: "open" | "closed";
  step: string;
  stepLabel: string;
  form: AdLeadForm;
  meta: AdLeadMeta;
  contact: AdLeadContact;
  takenBy: { userId: string; name: string } | null;
  takenAt: string | null;
  existing: { userId: string | null; companyId: string | null; companyName: string | null } | null;
  companyId: string | null;
  employerUserId: string | null;
  accountCreatedAt: string | null;
  /**
   * Recruiter posting removal 1.1: how an `account_created` lead was linked. 'signup' =
   * the employer signed up with the lead's phone or email; 'recruiter' = Link account;
   * null = an older hand-over (the recruiter created the account).
   */
  linkedVia?: AdLeadLinkedVia | null;
  /** The last time the holder shared the sign-up link (ISO), or null. */
  signupLinkSentAt?: string | null;
  jobsPosted: number;
  /** `by` is the admin's name. */
  removed: { at: string | null; by: string; reason: string } | null;
}

export interface AdLeadHistoryRow {
  at: string | null;
  by: { userId: string; name: string } | null;
  type: string;
  text: string;
  note: string | null;
}

export interface AdLeadDetail extends AdLeadItem {
  history: AdLeadHistoryRow[];
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdLeadList {
  items: AdLeadItem[];
  counts: Record<AdLeadCountKey, number>;
  meta: PageMeta;
}

export type AdLeadImportCounts = Record<AdLeadRowStatus | "total", number>;

export interface AdLeadUploadRow {
  row: number;
  metaLeadId: string | null;
  status: AdLeadRowStatus;
  message: string | null;
  companyName: string | null;
  role: string | null;
  city: string | null;
  submittedAt: string | null;
}

export interface AdLeadUploadResult {
  batchId: string | null;
  fileName: string;
  counts: AdLeadImportCounts;
  rows: AdLeadUploadRow[];
}

export interface AdLeadBatch {
  id: string;
  fileName: string;
  uploadedBy: { userId: string; name: string };
  uploadedAt: string | null;
  counts: AdLeadImportCounts;
}

export interface AdLeadListParams {
  status?: AdLeadListStatus;
  recruiterId?: string;
  campaign?: string;
  batchId?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  limit?: number;
}
