// src/types/jobPipelineFullView.ts
// Admin job pipeline 3.3: the full profile view's shapes, as employer-frontend
// src/types/picks.ts has them (the backend's getPickFullView), so the ported view parts
// read the same data. Interview questions are not part of the admin view.
import type {
  ActorRole,
  AdminInviteView,
  ApplicationStatus,
  DecisionView,
  EmployerIntroVideo,
} from "./jobPipeline";

export type IntroVideo = EmployerIntroVideo;

/** One verified-or-not line in the trust panel. `proofType` only on career items. */
export interface FullTrustItem {
  key: string;
  label: string;
  verified: boolean;
  proofType?: string | null;
}

export interface FullTimelineEntry {
  kind: "work" | "course" | "study" | "break" | "looking";
  title: string;
  subtitle: string | null;
  /** YYYY-MM. */
  start: string;
  /** YYYY-MM; null = now. */
  end: string | null;
  months: number;
  tag: "current" | "promoted" | "first_job" | "course" | "open_to_work" | null;
  skills: string[];
  teamSize: number | null;
  org: string | null;
  verified: boolean;
  proofType: string | null;
  breakReason: string | null;
  coursesInside: string[];
}

/** "Now", "30 days", or a date. */
export type FullCanJoin = "now" | { days: number } | { from: string } | null;

export interface Remark {
  id: string;
  text: string;
  createdAt: string;
  author: { name: string; role: ActorRole };
  mine: boolean;
}

export interface PickFullView {
  candidateUserId: string;
  name: string;
  firstName: string;
  initials: string;
  profileImageUrl: string | null;
  introVideo: IntroVideo | null;
  headline: string | null;
  experienceLabel: string;
  city: string | null;
  verified: boolean;
  phone: string | null;
  dialCode: string | null;
  email: string | null;
  whatsapp: { sameAsPhone: boolean; dialCode: string | null; number: string | null } | null;
  application: {
    id: string;
    status: ApplicationStatus;
    appliedAt: string;
    resume: { kind: "file" | "builder" | "none" };
  } | null;
  review: { verdict: "fit" | "not_fit" | "shortlisted"; at: string } | null;
  invite: { at: string; channel: "email" | "whatsapp" } | null;
  canDecide: boolean;
  job: { id: string; title: string; city: string | null };
  careerScore: { value: number } | null;
  jobFit: { matched: string[]; missing: string[] };
  trust: {
    verifiedCount: number;
    total: number;
    contact: FullTrustItem[];
    career: FullTrustItem[];
  };
  stats: {
    experienceMonths: number;
    expectsPerYear: { min: number | null; max: number | null; currency: string } | null;
    currentCity: string | null;
    canJoin: FullCanJoin;
  };
  personal: { age: number | null; gender: string | null; maritalStatus: string | null } | null;
  social: {
    links: { network: "linkedin" | "instagram" | "facebook"; url: string }[];
    added: number;
    total: 3;
  };
  timeline: {
    span: string | null;
    bar: { kind: "study" | "work" | "break" | "looking"; months: number }[];
    yearTicks: number[];
    entries: FullTimelineEntry[];
  };
  summary: string | null;
  skills: { name: string; usedAtWork: boolean }[];
  about: string | null;
  languages: string[];
  remarks: Remark[];
  remarkCount: number;
}

/** The admin full view (1.2): the hirer view plus match %, decision trail and invite. */
export interface AdminPickFullView extends PickFullView {
  matchPercent: number | null;
  decision: DecisionView | null;
  adminInvite: AdminInviteView | null;
}

/** What the header needs while the view loads (from the list row). */
export interface FullViewHead {
  candidateUserId: string;
  name: string;
  firstName: string;
  initials: string;
  profileImageUrl: string | null;
  introVideo: IntroVideo | null;
  verified: boolean;
  headline: string | null;
  state: "applied" | "not_applied" | "invited";
  status: ApplicationStatus | null;
}
