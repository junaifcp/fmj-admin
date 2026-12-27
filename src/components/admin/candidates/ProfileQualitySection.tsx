import React from "react";
import {
  BadgeCheck,
  BriefcaseBusiness,
  FileX,
  Globe,
  GraduationCap,
  MessageCircle,
  Phone,
  Send,
  Share2,
  Wrench,
} from "lucide-react";
import type { CandidateOverviewMetrics } from "@/types/candidateMetrics";
import type { DateRange } from "@/types/admin";
import type { CandidateSegment } from "@/components/admin/users/candidateSegments";
import { segmentUsersHref } from "@/components/admin/users/userListUrl";
import { QualityCard, type QualityRow } from "./QualityCard";

interface ProfileQualitySectionProps {
  overview: CandidateOverviewMetrics | null;
  dateRange: DateRange;
  rangeLabel: string;
  isLoading: boolean;
}

const icon = "h-5 w-5";

/** Candidate Dashboard: how complete and trustworthy profiles are (CTO-423). */
export const ProfileQualitySection: React.FC<ProfileQualitySectionProps> = ({
  overview,
  dateRange,
  rangeLabel,
  isLoading,
}) => {
  const quality = overview?.quality;
  const row = (label: string, segment: CandidateSegment): QualityRow => ({
    label,
    count: quality?.[segment],
    totalHref: segmentUsersHref(segment),
    rangeHref: segmentUsersHref(segment, dateRange),
  });
  const reviewRows = (kind: "identity" | "education" | "work") => [
    row("Approved", `${kind}_approved`),
    row("Pending", `${kind}_pending`),
    row("Rejected", `${kind}_rejected`),
    row("Not submitted", `${kind}_none`),
  ];
  // Phone and WhatsApp verification isn't live: the server sends 0, and there is no list.
  const contactRows = (key: "phoneVerified" | "whatsappVerified") => {
    const verified = quality?.[key];
    return [
      { label: "Verified", count: verified },
      {
        label: "Not verified",
        count: verified &&
          overview && {
            total: overview.totalCandidates - verified.total,
            inRange: overview.newCandidates - verified.inRange,
          },
      },
    ];
  };
  const shared = { rangeLabel, isLoading };

  return (
    <section aria-labelledby="profile-quality-heading">
      <h2 id="profile-quality-heading" className="text-lg font-semibold">
        Candidate Profile Quality
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        The date column counts candidates who signed up then. Select a number to
        see the people.
      </p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        <QualityCard
          {...shared}
          title="Phone Number Verified"
          icon={<Phone className={icon} />}
          rows={contactRows("phoneVerified")}
          note="Phone verification is not live yet."
        />
        <QualityCard
          {...shared}
          title="WhatsApp Number Verified"
          icon={<MessageCircle className={icon} />}
          rows={contactRows("whatsappVerified")}
          note="WhatsApp verification is not live yet."
        />
        <QualityCard
          {...shared}
          title="Skills"
          icon={<Wrench className={icon} />}
          rows={[
            row("Added", "skills_added"),
            row("Not added", "skills_not_added"),
          ]}
        />
        <QualityCard
          {...shared}
          title="Applied to Jobs"
          icon={<Send className={icon} />}
          iconColor="text-success"
          rows={[row("Candidates", "applied")]}
        />
        <QualityCard
          {...shared}
          title="Not Applied Any Jobs"
          icon={<FileX className={icon} />}
          iconColor="text-amber-600"
          rows={[row("Candidates", "not_applied")]}
        />
        <QualityCard
          {...shared}
          title="Identity Verified"
          icon={<BadgeCheck className={icon} />}
          rows={reviewRows("identity")}
        />
        <QualityCard
          {...shared}
          title="Education Verified"
          icon={<GraduationCap className={icon} />}
          rows={reviewRows("education")}
        />
        <QualityCard
          {...shared}
          title="Work Experience Verified"
          icon={<BriefcaseBusiness className={icon} />}
          rows={reviewRows("work")}
        />
        <QualityCard
          {...shared}
          title="Dream Job by Country"
          icon={<Globe className={icon} />}
          rows={[
            row("India", "dream_india"),
            row("UAE", "dream_uae"),
            row("Other countries", "dream_other"),
            row("Country not added", "dream_none"),
          ]}
          note="Someone who chose several countries counts in each."
        />
        <QualityCard
          {...shared}
          title="Social Media Connected"
          icon={<Share2 className={icon} />}
          rows={[
            row("Connected", "social_connected"),
            row("Not connected", "social_none"),
            row("LinkedIn", "social_linkedin"),
            row("Instagram", "social_instagram"),
            row("Facebook", "social_facebook"),
          ]}
        />
      </div>
    </section>
  );
};
