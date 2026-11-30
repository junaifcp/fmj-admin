// src/types/jobPipeline.ts
// Admin job pipeline (docs/admin-job-pipeline/api-contract.md): the shapes of
// /api/admin/jobs/:id/picks, …/full, …/remarks, …/decision, …/invites/whatsapp and
// …/insights, as the backend (1.1–2.3) sends them.

export type PickTab = "matched" | "applied";
export type JobPipelineTab = PickTab | "details" | "history";

export type ApplicationStatus = "applied" | "fit" | "not_fit" | "shortlisted" | "hired" | "withdrawn";
export type Decision = "fit" | "not_fit" | "shortlisted" | "hired";
export type ActorRole = "employer" | "recruiter" | "admin";

export interface Actor {
  role: ActorRole;
  name: string;
}

export interface DecisionView {
  value: Decision;
  /** null when no stored entry says who. */
  by: Actor | null;
  at: string | null;
}

export interface AdminInviteView {
  status: "queued" | "sent" | "failed" | "opened";
  channel: "email" | "whatsapp";
  source: "admin" | "hirer";
  at: string | null;
  clickedAt: string | null;
  error: string | null;
}

export type InviteSkipReason =
  | "job_not_live"
  | "unavailable"
  | "applied"
  | "not_fit"
  | "already_invited"
  | "no_whatsapp"
  | "opted_out"
  | "fatigue"
  | "daily_cap";
export type InviteBlockReason = Exclude<InviteSkipReason, "daily_cap">;

export interface EmployerIntroVideo {
  url: string;
  posterUrl: string | null;
  durationSec: number | null;
}

export interface AdminPickRow {
  candidateUserId: string;
  applicationId: string | null;
  name: string;
  initials: string;
  profileImageUrl: string | null;
  introVideo: EmployerIntroVideo | null;
  verified: boolean;
  state: "applied" | "not_applied" | "invited";
  status: ApplicationStatus | null;
  isNew: boolean;
  appliedAt: string | null;
  invitedAt: string | null;
  matchPercent: number | null;
  matchedSkills: string[];
  city: string | null;
  lastActiveAt: string | null;
  hasWhatsapp: boolean;
  decision: DecisionView | null;
  invite: AdminInviteView | null;
  inviteBlock: InviteBlockReason | null;
}

export interface PickFilterHints {
  pin: { lat: number; lng: number } | null;
  cityLabel: string | null;
  skills: { id: string; name: string }[];
  genderPreference: "male" | "female" | null;
  experienceYears: number;
  noMatchInputs: boolean;
}

export interface PicksCounts {
  matched: number;
  applied: number;
  matchedNew: number;
  appliedNew: number;
  matchedReviewed: number;
  appliedReviewed: number;
  matchedCapped: boolean;
}

export interface AdminPicksData {
  rows: AdminPickRow[];
  meta: {
    job: {
      id: string;
      title: string;
      status: "active" | "paused" | "closed";
      city: string | null;
      companyName: string | null;
      publicUrl: string | null;
      live: boolean;
      removed: boolean;
      filterHints: PickFilterHints;
    };
    tab: PickTab;
    minMatch: number;
    minMatchAuto: boolean;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
    capped: boolean;
    noMatchInputs: boolean;
    /** Matched: histogram[i] = people at i*5% or more (21 steps). Applied: []. */
    histogram: number[];
    counts: PicksCounts;
  };
}

/** Query of GET …/picks: tab, paging, around, threshold, and the hirer filter keys. */
export interface AdminPicksQuery {
  tab: PickTab;
  page?: number;
  limit?: number;
  /** Omit for the adaptive default. */
  minMatch?: number;
  around?: string;
  /** Filter keys as the URL carries them (lat, lng, radiusKm, gender, …). */
  filters?: Record<string, string>;
}

export interface RemarkView {
  id: string;
  text: string;
  createdAt: string;
  author: { name: string; role: ActorRole };
  mine: boolean;
}

/** 3.3: the full shape lives with the other full-view types. */
export type { AdminPickFullView } from "./jobPipelineFullView";

export interface NotFitInput {
  reasons: string[];
  note?: string;
}

export interface AdminDecisionBody {
  decision: Decision;
  reasons?: string[];
  note?: string;
  overrideNote?: string;
}

export interface AdminDecisionResult {
  candidateUserId: string;
  applicationId: string | null;
  status: ApplicationStatus;
  decidedAt: string;
  decision: DecisionView | null;
  overridden: boolean;
}

export interface InviteRequest {
  candidateUserIds?: string[];
  selectAll?: { minMatch?: number | "auto"; query?: Record<string, string> };
  dryRun?: boolean;
}

export interface InviteResult {
  dryRun: boolean;
  willSend: number;
  skipped: Partial<Record<InviteSkipReason, number>>;
  sendsAt: string | null;
  dailyRemaining: number;
  costEstimateInr: number | null;
  template: {
    name: string | null;
    language: string;
    ready: boolean;
    /** 6.1: candidate_invite_template_04's named variables (variable_01…05). */
    vars: Record<string, string>;
  };
  invites?: { candidateUserId: string; status: "queued" | "failed" }[];
}

export interface JobInsights {
  minMatch: number;
  minMatchAuto: boolean;
  funnel: {
    matched: number;
    invited: number;
    invitedByAdmin: number;
    clicked: number;
    applied: number;
    appliedFromInvite: number;
    reviewed: number;
    shortlisted: number;
    hired: number;
  };
  employerResponse: {
    unreviewed: number;
    unreviewedOver48h: number;
    oldestUnreviewedAt: string | null;
    lastHirerActionAt: string | null;
  };
  poolHealth: {
    low: boolean;
    reasons: ("few_skills" | "no_occupation" | "no_city" | "job_not_live")[];
    bestLowerThreshold: number | null;
    bestLowerCount: number | null;
  };
  bestToInvite: AdminPickRow[];
  share: {
    publicUrl: string | null;
    utmUrl: string | null;
    posterUrl: string | null;
    whatsappText: string | null;
  };
  generatedAt: string;
}

// ---- 3.2: the Top picks filters (as employer-frontend src/types/picks.ts) ----

export type PickRadiusKm = 5 | 10 | 25 | 50 | 100;
export type PickExperience = "fresher" | "1" | "2" | "3" | "5" | "10";
export type PickEducation =
  | "phd"
  | "master"
  | "bachelor"
  | "diploma"
  | "associate"
  | "certificate"
  | "high-school"
  | "other";

/** A decision to show; `none` = not reviewed yet. */
export type PickStatus = "fit" | "not_fit" | "shortlisted" | "hired" | "none";

/** The filters, kept in the URL. Every one is optional. */
export interface PickFilters {
  place: { lat: number; lng: number; radiusKm: PickRadiusKm; label: string } | null;
  gender: "male" | "female" | null;
  ageMin: number | null;
  ageMax: number | null;
  experience: PickExperience | null;
  education: PickEducation[];
  skills: string[];
  verified: boolean;
  video: boolean;
  activeDays: 7 | 30 | null;
  sort: "match" | "nearest";
  status: PickStatus[];
}

export interface PickLocationOption {
  id: string;
  label: string;
  lat: number;
  lng: number;
}
