// Admin job pipeline 3.2: ported from employer-frontend/src/components/review/decisionStyles.ts; only imports changed.
// The look of each hirer decision (Not fit, Fit, Shortlisted, Hired): icon and
// colours. Shared by the review action buttons and the Top picks card badge
// (DecisionBadge.tsx).
import {
  Star,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import {
  isHirerDecision,
  toApplicationStatus,
  type HirerDecision,
} from "./hiringStatus";

export interface DecisionStyle {
  /** Button label. */
  label: string;
  /** The status as a word (badge tooltip and screen readers). */
  statusLabel: string;
  icon: LucideIcon;
  /** Icon colour on an outlined (not current) button. */
  idleIcon: string;
  /** Background and text when filled (the current decision). */
  filled: string;
  /** Label colour under the phone circle when current. */
  labelOn: string;
}

export const DECISION_STYLES: Record<HirerDecision, DecisionStyle> = {
  not_fit: {
    label: "Not fit",
    statusLabel: "Not fit",
    icon: ThumbsDown,
    idleIcon: "text-destructive",
    filled: "bg-destructive text-destructive-foreground",
    labelOn: "text-destructive",
  },
  fit: {
    label: "Fit",
    statusLabel: "Fit",
    icon: ThumbsUp,
    idleIcon: "text-success",
    filled: "bg-success text-success-foreground",
    labelOn: "text-success",
  },
  shortlisted: {
    label: "Shortlist",
    statusLabel: "Shortlisted",
    icon: Star,
    idleIcon: "text-foreground",
    filled: "bg-cta text-cta-foreground",
    labelOn: "text-foreground",
  },
  hired: {
    label: "Hired",
    statusLabel: "Hired",
    icon: UserCheck,
    idleIcon: "text-primary",
    filled: "bg-primary text-primary-foreground",
    labelOn: "text-primary",
  },
};

/** A stored status (or pool verdict) as a decision, or null for none. */
export function toDecision(
  status: string | null | undefined,
): HirerDecision | null {
  if (!status) return null;
  const s = toApplicationStatus(status);
  return isHirerDecision(s) ? s : null;
}
