// Meta employer leads 2.1: shapes of /api/admin/employer-ad-leads
// (docs/meta-employer-leads/api-contract.md "Admin (1.1)").
// Employer lead conversion 4.1 (docs/employer-lead-conversion/api-contract.md): the
// conversion of an uploaded lead. Every new field is optional here, because a backend from
// before that plan does not send it and the page must still work.

/** `on_desk` and `taken` are the old flow's statuses; they go at the cut-over. */
export type AdLeadStatus =
  | "pending"
  | "account_created"
  | "merged"
  | "closed"
  | "removed"
  | "on_desk"
  | "taken";
/** 'import': the server made the account from the uploaded lead. */
export type AdLeadLinkedVia = "signup" | "recruiter" | "import";

export type ConversionState =
  | "checking"
  | "needs_review"
  | "ready"
  | "queued"
  | "converting"
  | "converted"
  | "failed";

/** Why a lead is not ready, in the order shown to the admin. */
export type ConversionReason =
  | "no_email"
  | "email_other_role"
  | "email_deleted"
  | "no_company_name"
  | "no_role"
  | "title_unclear"
  | "place_not_found"
  | "place_too_broad"
  | "place_outside_india"
  | "check_failed";

export type ConversionError =
  | "draft_failed"
  | "place_failed"
  | "account_conflict"
  | "company_conflict"
  | "unknown";

export interface AdLeadConversion {
  state: ConversionState;
  reasons: ConversionReason[];
  route: "new_employer" | "existing_employer" | null;
  title: { text: string; source: "ai" | "admin"; titleId: string | null; others: string[] } | null;
  place: { key: string; placeId: string; label: string; source: "auto" | "admin" } | null;
  jobId: string | null;
  holdFor: { id: string; name: string } | null;
  welcome: "sent" | "failed" | "skipped" | null;
  /** Locked 54: converted without telling the employer. Sent only when true. */
  noEmail?: boolean;
  /**
   * Ad form confirm (docs/ad-form-confirm): the lead's job is not live yet; it waits for the
   * employer to confirm their email. Sent only when true.
   */
  jobWaiting?: boolean;
  attempts: number;
  errorCode: ConversionError | null;
  checkedAt: string | null;
  queuedAt: string | null;
  convertedAt: string | null;
}

/**
 * Ad form confirm 2.4 (docs/ad-form-confirm locked 33): whether, when and how the employer of
 * a converted lead confirmed their email. `emailChanged`: they confirmed a different address
 * than the one on the lead; an admin's change does not count.
 */
export interface AdLeadConfirm {
  state: "waiting" | "confirmed";
  /** The last time the recruiter shared the confirm link. */
  sharedAt: string | null;
  confirmedAt: string | null;
  /** `link`: the code of the confirm page. `sign_in`: a normal sign-in with a code or Google. */
  confirmedVia: "link" | "sign_in" | null;
  emailChanged: boolean;
}

/**
 * `POST /:id/change-email`. `changed: false`: the account already had this email. A backend
 * from before ad form confirm sends the welcome email again and answers `welcome` instead.
 */
export interface AdLeadEmailChange {
  changed?: boolean;
  welcome?: "sent" | "failed";
}

/** What one upload row will do. */
export type RowPlan =
  | "convert"
  | "add_job"
  | "needs_review"
  | "checking"
  | "fold"
  | "already_imported"
  | "invalid";
export type AdLeadGender = "male" | "female" | "any";
export type AdLeadRowStatus =
  | "new"
  | "already_imported"
  | "duplicate_phone"
  | "existing_employer"
  | "existing_claimed"
  | "invalid";

/** The tabs of the conversion (locked 44), then the two the old flow keeps until the cut-over. */
export type AdLeadTab =
  | "needs_review"
  | "ready"
  | "converting"
  | "converted"
  | "existing"
  | "closed"
  | "removed"
  | "on_desk"
  | "taken";

/** Every value the list's `status` accepts: the tabs, the old values, the Job seeker chip. */
export type AdLeadListStatus =
  | AdLeadTab
  | "account_created"
  | "job_posted"
  | "merged"
  | "job_seeker";

/** `data.counts`: the counts the page had before the conversion. */
export type AdLeadCountKey =
  | "on_desk"
  | "taken"
  | "closed"
  | "account_created"
  | "job_posted"
  | "merged"
  | "removed";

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
  /** 4.1: null on a lead that was never checked; missing from an older backend. */
  conversion?: AdLeadConversion | null;
  /** Null on a lead that never waited for its employer; missing from an older backend. */
  confirm?: AdLeadConfirm | null;
  /** The lead's company (its `companyId`). */
  company?: { id: string; name: string } | null;
  /** The job the conversion posted. */
  job?: { id: string; title: string; status: string } | null;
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
  /**
   * 4.2: the employer account the lead is linked to; null while it has none, missing from
   * an older backend. `leadMade`: the account was made from a lead. `signedIn` is also true
   * once the employer confirmed their email.
   */
  account?: { userId: string; signedIn: boolean; leadMade: boolean } | null;
}

/** 4.2: `PATCH /:id`. Only the changed fields are sent; each save checks the lead again. */
export interface AdLeadEdit {
  email?: string;
  fullName?: string;
  companyName?: string;
  /** Free text: parsed again. */
  role?: string;
  /** A title picked from the title list; it wins over `role`. */
  title?: { titleId: string };
  /** Free text: resolved again. */
  city?: string;
  /** A place picked for this lead only; it wins over `city`. */
  placeId?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  gender?: AdLeadGender;
}

/** 4.2: `POST /convert`. With `all`, every ready lead the list shows with these filters. */
export type AdLeadConvertMany =
  | { ids: string[] }
  | ({ all: true } & Pick<
      AdLeadListParams,
      "status" | "reason" | "holdFor" | "recruiterId" | "campaign" | "batchId" | "from" | "to" | "q"
    >);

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
  /** 4.1: `meta.counts`, one number per tab. Null from a backend that has no such tabs. */
  tabCounts: Partial<Record<AdLeadTab, number>> | null;
}

export type AdLeadPlanCountKey = "convert" | "addJob" | "needsReview" | "checking" | "fold";

/** The plan keys are missing on a batch saved before the conversion. */
export type AdLeadImportCounts = Record<AdLeadRowStatus | "total", number> &
  Partial<Record<AdLeadPlanCountKey, number>>;

export interface AdLeadUploadRow {
  row: number;
  metaLeadId: string | null;
  status: AdLeadRowStatus;
  message: string | null;
  companyName: string | null;
  role: string | null;
  city: string | null;
  submittedAt: string | null;
  /** 4.1: what the row will do; missing from an older backend. */
  plan?: RowPlan;
  reasons?: ConversionReason[];
  /** The clean job title. */
  title?: string | null;
  otherRoles?: string[];
  /** The resolved place. */
  place?: string | null;
}

export interface AdLeadUploadResult {
  batchId: string | null;
  fileName: string;
  counts: AdLeadImportCounts;
  /** 4.1: leads put on the convert queue. 0 on a dry run and while conversion is off. */
  queued?: number;
  rows: AdLeadUploadRow[];
}

/** 4.3: one city spelling of the lookup table (locked 21). */
export type CityPlaceStatus = "unresolved" | "admin" | "auto";

export interface CityPlaceItem {
  key: string;
  /** One spelling as typed. */
  text: string;
  status: CityPlaceStatus;
  reason: "place_not_found" | "place_too_broad" | "place_outside_india" | null;
  /** On an unresolved row: what Google matched (a state, a place abroad), or null. */
  placeId: string | null;
  label: string | null;
  /** Leads in Needs review with this key. */
  waiting: number;
}

export interface CityPlaceParams {
  status?: CityPlaceStatus;
  q?: string;
  page?: number;
  limit?: number;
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
  /** 4.1 (Needs review): leads that are not ready for this reason. */
  reason?: ConversionReason;
  /** 4.1 (Needs review): leads kept for this recruiter, or taken by them and open. */
  holdFor?: string;
  recruiterId?: string;
  campaign?: string;
  batchId?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  limit?: number;
}
