// Admin Types and Interfaces
export interface AdminUser {
  _id: string;
  id?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: "user" | "admin" | "superadmin";
  subscription?: {
    planId?: string;
    planName?: string;
    status: "active" | "inactive" | "cancelled";
    endDate?: string;
  };
  userSubscription?: {
    status:
      | "inactive"
      | "initialized"
      | "active"
      | "on_hold"
      | "cancelled"
      | "completed";
    planId?: string;
    orderId?: string;
    transactionId?: string;
    startDate?: string;
    endDate?: string;
    amount?: number;
  };
  access?: {
    resume?: {
      status?: "inactive" | "active";
      source?:
        | "landing"
        | "download_paywall"
        | "in_app"
        | "migration"
        | "admin"
        | null;
      planId?: string | null;
      planName?: string | null;
      orderId?: string | null;
      startDate?: string | null;
      endDate?: string | null;
    };
  };
  createdAt?: string;
  lastActive?: string;
}

export interface AdminMetrics {
  revenue: Array<{ date: string; amount: number }>;
  activeSubscriptions: number;
  newResumes: Array<{ date: string; count: number }>;
  dau: Array<{ date: string; count: number }>;
  mau: number;
  avgAtsScore: number;
  topTemplates: Array<{ templateId: string; count: number }>;
  subscriptionDistribution: Array<{ planId: string; count: number }>;
  topSkills: Array<{ skill: string; count: number }>;
}

export interface AdminResume {
  _id: string;
  id: string;
  name: string;
  title: string;
  template?: string;
  templateId?: string;
  jobTitleId?: string | null;
  jobTitle?: {
    _id: string;
    name: string;
  } | null;
  userId: string;
  userEmail?: string;
  userName?: string;
  userFirstName?: string;
  userLastName?: string;
  createdAt: string;
  updatedAt: string;
  lastUpdated?: string;
  isPublic?: boolean;
  isDefault?: boolean;
}

export interface AdminPlan {
  _id: string;
  name: string;
  cashfreePlanId: string;
  price: number;
  durationMonths: number;
  features: string[];
  activeSubscriptions: number;
  isActive?: boolean;
  displayName?: string;
}

export interface AdminContactMessage {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "replied";
  /** Recruiter admin 10.1. Missing on old rows = candidate. */
  source?: "candidate" | "recruiter" | "employer";
  /** Employer admin 11.1: set when the email belongs to an employer account (list only). */
  employerUserId?: string | null;
  createdAt: string;
}

export interface AdminAtsResult {
  _id: string;
  resumeId?: string;
  uploadId?: string;
  resumeName?: string;
  resumeTitle?: string;
  jobTitle?: {
    _id: string;
    name: string;
  } | null;
  userId: string;
  userEmail?: string;
  userName?: string;
  userFirstName?: string;
  userLastName?: string;
  overallScore: number;
  sections: {
    name: string;
    score: number;
    feedback: string;
  }[];
  status?: "pending" | "processing" | "completed" | "failed";
  createdAt: string;
  updatedAt?: string;
  // Full result data for detail view
  score?: {
    overall: number;
    skillsMatch: number;
    experienceRelevance: number;
    educationMatch: number;
    keywordOptimization: number;
  };
  feedback?: Array<{
    category: string;
    severity: "critical" | "important" | "suggestion";
    issue: string;
    recommendation: string;
    impact: string;
  }>;
  summary?: {
    strengths: string[];
    weaknesses: string[];
    quickWins: string[];
  };
  missingKeywords?: string[];
  presentKeywords?: string[];
  aiAnalysis?: string;
  processingTime?: number;
  error?: string;
}

export interface AtsResultsAnalytics {
  total: number;
  completed: number;
  failed: number;
  pending: number;
  processing: number;
  averageScore: number;
  highScores: number;
  mediumScores: number;
  lowScores: number;
}

export interface PaginationResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  analytics?: AtsResultsAnalytics;
}

export interface AdminAuthResponse {
  user: {
    _id: string; // backend returns _id (Mongo)
    id?: string; // optional convenience field
    email: string;
    role: string;
  };
}

// Management Types
export interface ManagedItem {
  _id: string;
  name: string;
  normalized?: string; // backend provides it (lowercased)
  verified: "pending" | "verified" | "rejected";
  createdBy?: string | { _id: string; email?: string; name?: string };
  createdAt: string;
  updatedAt: string;
  notes?: string;
  deletedAt?: string | null; // soft delete marker
}

export type ManagedSkill = ManagedItem;
export type ManagedJobTitle = ManagedItem;

// Skills and job titles 4.4 — the review queue on Management → Skills / Job Titles.
export type TaxonomyRowType = "skill" | "title";
export type SkillKind = "hard" | "tool" | "soft" | "language" | "certification";
export type ProposalStatus = "open" | "auto" | "approved" | "rejected";
export type ProposalAction = "alias" | "split" | "new" | "title" | "skill";

export interface TaxonomyRowBrief {
  id: string;
  name: string;
  verified?: "pending" | "verified" | "rejected";
  origin?: string;
  canonical?: boolean;
  kind?: string;
  isco?: string;
  aliasOf?: string;
  aliasOfName?: string;
  splitCount?: number;
  listed?: boolean;
}

export interface TaxonomyProposalItem {
  id: string;
  type: TaxonomyRowType;
  action: ProposalAction;
  status: ProposalStatus;
  reason: string;
  promptVersion: string | null;
  score: number | null;
  judge: { answer: string; optionId?: string | null; reason: string } | null;
  seniority?: string;
  parts?: { title?: string; occupation?: string; seniority?: string; specialty?: string }[];
  createdAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  row: TaxonomyRowBrief;
  targetType: TaxonomyRowType;
  targets: TaxonomyRowBrief[];
  references: number;
  /** What Approve needs: a pick (several or no targets), or nothing. */
  needs: "none" | "choice" | "kind";
}

export interface TaxonomyActionResult<T = unknown> {
  batchId: string;
  changeLogRows: number;
  warnings: string[];
  result: T;
}

export type TaxonomyLinks = Record<
  string,
  { aliasOf?: { id: string; name: string }; splitCount?: number }
>;
export type ManagedQualification = ManagedItem;


// Recruiter types: see types/recruiterAdmin.ts

export interface PlanAnalyticsSummary {
  totalRevenue: number;
  totalActiveSubscriptions: number;
  totalTransactions: number;
  mrr: number;
  churnRate: number;
  paymentSuccessRate: number;
  avgSubscriptionValue: number;
  ltv: number;
}

export interface PlanPerformance {
  planId: string;
  planName: string;
  price: number;
  activeSubscriptions: number;
  revenue: number;
  transactions: number;
  conversionRate: number;
}

export interface SubscriptionStatusDistribution {
  status: string;
  count: number;
}

export interface RevenueOverTime {
  date: string;
  revenue: number;
  count: number;
}

export interface NewSubscriptionsOverTime {
  date: string;
  count: number;
}

export interface PlanAnalytics {
  summary: PlanAnalyticsSummary;
  planPerformance: PlanPerformance[];
  subscriptionStatusDistribution: SubscriptionStatusDistribution[];
  revenueOverTime: RevenueOverTime[];
  newSubscriptionsOverTime: NewSubscriptionsOverTime[];
  topPlans: PlanPerformance[];
}

export interface TicketMessage {
  sender: "user" | "admin";
  senderName: string;
  senderId: string;
  message: string;
  timestamp: string;
  attachments?: string[];
}

export interface SupportTicket {
  _id: string;
  userId: {
    _id: string;
    firstName?: string;
    lastName?: string;
    email: string;
    phone?: string;
    subscription?: {
      isActive: boolean;
      plan?: string;
      startDate?: string;
      endDate?: string;
    };
    subscriptionPlan?: {
      name: string;
      price: number;
    };
  };
  subject: string;
  category:
    | "job-search"
    | "profile"
    | "application"
    | "technical"
    | "billing"
    | "other";
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in-progress" | "waiting-response" | "resolved" | "closed";
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

// Dashboard Metrics Types
export interface DashboardTotals {
  totalCandidates: number;
  totalRecruiters: number;
  totalEmployers: number;
  totalJobs: number;
  totalResumes: number;
  totalRevenue: number; // in paise
}

export interface DashboardFiltered {
  newCandidates: number;
  newRecruiters: number;
  newEmployers: number;
  newJobs: number;
  newResumes: number;
  newRevenue: number; // in paise
}

export type DateFilterPreset =
  | "today"
  | "yesterday"
  | "last7days"
  | "last15days"
  | "last30days"
  | "thisMonth"
  | "lastMonth"
  | "3months"
  | "6months"
  | "custom";

export interface DateRange {
  from: string; // ISO date string
  to: string; // ISO date string
}

/** Job tags 2.1 (docs/job-tags): what a tag is for. Old tags read as outside_link. */
export type TagAppliesTo = "job" | "outside_link";

export interface Tag {
  _id: string;
  name: string;
  slug: string;
  appliesTo: TagAppliesTo;
  /** Job tags only; always false for outside-link tags. */
  showToCandidates: boolean;
  /** List only, job tags only: jobs carrying the tag (any status). */
  jobCount?: number;
  createdBy?: string | { _id: string; email?: string };
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface OutsideLink {
  _id: string;
  slug: string;
  title: string;
  description?: string;
  bannerImage?: string;
  outsideLink: string;
  clickCount: number;
  defaultCount?: number; // Default application count (8-25) stored in database
  submissionCount?: number; // Total number of submissions for this link
  tags?: Tag[]; // Array of tags associated with this link
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OutsideLinkClickStats {
  totalClicks: number;
  uniqueClicks: number;
  clicksByDate: Array<{ date: string; count: number }>;
}

export interface OutsideLinkSubmissionAdmin {
  _id: string;
  /** Not sent since outside link account apply 1.3 (backend). */
  outsideLinkId?: string;
  email: string;
  /** As stored, e.g. "+971501234567". */
  phone: string | null;
  /** Old (anonymous) rows only; null on account rows. */
  resumeUrl: string | null;
  submittedAt: string;
  /** Not sent since outside link account apply 1.3 (backend). */
  ipAddress?: string;
  // Outside link account apply 3.1: sent by backend 1.3, absent on an older
  // backend. Old rows have "" names and false flags (api-contract.md).
  firstName?: string;
  lastName?: string;
  hasAccount?: boolean;
  /** The account's email is verified (email code or Google). */
  emailVerified?: boolean;
  /** An account CV (opened through the audited stream) or an old row's resumeUrl. */
  hasResume?: boolean;
}

/** GET /api/admin/outside-links/:id/submissions. withAccount is absent before backend 1.3. */
export type OutsideLinkSubmissionsPage = PaginationResponse<OutsideLinkSubmissionAdmin> & {
  /** This link's submissions made with a FitMyJob account. */
  withAccount?: number;
};

export interface Certificate {
  _id: string;
  studentName: string;
  course: string;
  batch: string;
  serialNumber: string;
  certificateImageUrl: string;
  studentPhotoUrl: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}
