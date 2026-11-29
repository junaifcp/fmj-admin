// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/statusStyles.ts; only imports changed.
// Employer job flow 9.5: the Status filter's icons and colours. Fit, Not fit,
// Shortlisted and Hired reuse the review buttons' look (DECISION_STYLES); Not reviewed
// has its own neutral one.
import { CircleDashed, type LucideIcon } from "lucide-react";
import { DECISION_STYLES } from "./decisionStyles";
import type { PickStatus } from "@/types/jobPipeline";

export interface StatusStyle {
  icon: LucideIcon;
  /** Icon colour on an outlined (not picked) pill. */
  idleIcon: string;
  /** Background and text when picked. */
  filled: string;
}

export const STATUS_STYLES: Record<PickStatus, StatusStyle> = {
  not_fit: DECISION_STYLES.not_fit,
  fit: DECISION_STYLES.fit,
  shortlisted: DECISION_STYLES.shortlisted,
  hired: DECISION_STYLES.hired,
  none: {
    icon: CircleDashed,
    idleIcon: "text-muted-foreground",
    filled: "bg-foreground text-background",
  },
};
