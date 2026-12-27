// src/types/candidateMetrics.ts
import type { CandidateSegment } from "@/components/admin/users/candidateSegments";

export interface SegmentCount {
  total: number;
  /** Signed up in the date range. */
  inRange: number;
}

export interface CandidateOverviewMetrics {
  totalCandidates: number;
  newCandidates: number;
  dailyActive: number;
  weeklyActive: number;
  monthlyActive: number;
  engagementRate: number;
  totalResumes: number;
  newResumes: number;
  avgResumesPerUser: number;
  totalApplications: number;
  newApplications: number;
  totalCoverLetters: number;
  newCoverLetters: number;
  totalAtsResults: number;
  newAtsResults: number;
  totalFailedAtsAnalyses: number;
  newFailedAtsAnalyses: number;
  activeSubscriptions: number;
  newSubscriptions: number;
  subscriptionRate: number;
  inactiveUsers: number;
  totalProfileCompleted: number;
  newProfileCompleted: number;
  totalSavedJobs: number;
  newSavedJobs: number;
  totalEducationNotAdded: number;
  newEducationNotAdded: number;
  totalDreamJobNotAdded: number;
  newDreamJobNotAdded: number;
  totalFreshers: number;
  newFreshers: number;
  totalExperienced: number;
  newExperienced: number;
  totalExperienceNotAdded: number;
  newExperienceNotAdded: number;
  totalNotVerified: number;
  newNotVerified: number;
  totalNotApplied: number;
  newNotApplied: number;
  totalInactive90Days: number;
  newInactive90Days: number;
  /** Candidate Profile Quality. Missing on a server older than this app. */
  quality?: Partial<
    Record<CandidateSegment | "phoneVerified" | "whatsappVerified", SegmentCount>
  >;
}

export interface ApplicationMetrics {
  statusDistribution: Array<{ status: string; count: number }>;
  successRate: number;
  totalApplications: number;
  successfulApplications: number;
}

export interface AtsMetrics {
  avgScore: number;
  totalAnalyses: number;
  scoreDistribution: Array<{ range: string; count: number }>;
}

export interface ActivityTrends {
  signupTrend: Array<{ date: string; count: number }>;
  resumeTrend: Array<{ date: string; count: number }>;
  applicationTrend: Array<{ date: string; count: number }>;
  atsTrend: Array<{ date: string; count: number }>;
}

export interface TemplateMetrics {
  templateId: string;
  count: number;
}
