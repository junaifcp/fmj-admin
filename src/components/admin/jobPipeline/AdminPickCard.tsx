// src/components/admin/jobPipeline/AdminPickCard.tsx
// Admin job pipeline 3.2: one candidate as a card, built like the employer app's desktop
// Top picks card (PickCardDesktop: photo, NEW, decision icon, "▶ 1:24", name, verified,
// status chip) plus what only admin sees: the match % pill, "why matched" skills, city
// and last activity. The name opens the full profile (3.3); `select` (3.4) adds a checkbox.
import type { ReactNode } from "react";
import { MapPin, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminPickRow } from "@/types/jobPipeline";
import { DecisionBadge } from "./DecisionBadge";
import { PickPhoto } from "./PickPhoto";
import { VerifiedBadge } from "./VerifiedBadge";
import { adminPickChip, videoLength } from "./adminPickFormat";
import { activeLabel, matchTone } from "./matchSliderRules";

// Solid backgrounds: the pill sits on the navy photo area as well as on white.
const TONE: Record<ReturnType<typeof matchTone>, string> = {
  high: "bg-fullview-successSoft text-fullview-success",
  mid: "bg-card text-primary ring-1 ring-primary/15",
  low: "bg-card text-muted-foreground ring-1 ring-border",
};

export function MatchPill({ percent, className }: { percent: number | null; className?: string }) {
  if (percent === null) return null;
  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold leading-4",
        TONE[matchTone(percent)],
        className,
      )}
      aria-label={`${percent}% match`}
    >
      {percent}% match
    </span>
  );
}

const newTag =
  "absolute rounded-full bg-card px-2 py-1 text-[11px] font-bold leading-[14px] text-foreground";

export function AdminPickCard({
  row,
  now,
  onOpenProfile,
  select,
  footer,
}: {
  row: AdminPickRow;
  now: Date;
  /** 3.3: open the full profile. Without it the name is plain text. */
  onOpenProfile?: (row: AdminPickRow) => void;
  /** 3.4: the selection checkbox, drawn over the photo. */
  select?: ReactNode;
  /** 3.3/3.4: actions under the card. */
  footer?: ReactNode;
}) {
  const chip = adminPickChip(row);
  const active = activeLabel(row.lastActiveAt, now);
  const length = row.introVideo ? videoLength(row.introVideo.durationSec) : null;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card">
      <PickPhoto
        name={row.name}
        initials={row.initials}
        imageUrl={row.profileImageUrl}
        className="h-[150px]"
        circleClassName="h-[68px] w-[68px] text-[24px]"
      >
        {select && <span className="absolute left-3 top-3">{select}</span>}
        {row.isNew && !select && <span className={cn(newTag, "left-3 top-3")}>NEW</span>}
        <span className="absolute right-3 top-3 flex items-center gap-2">
          <DecisionBadge status={row.status} />
        </span>
        {row.introVideo && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-primary/[0.85] px-2.5 py-1 text-xs font-semibold leading-4 text-primary-foreground">
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            <span className="sr-only">Intro video</span>
            {length}
          </span>
        )}
        <MatchPill percent={row.matchPercent} className="absolute bottom-3 right-3 shadow-sm" />
      </PickPhoto>
      <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3">
        <span className="flex min-w-0 items-center gap-1.5">
          {onOpenProfile ? (
            <button
              type="button"
              onClick={() => onOpenProfile(row)}
              className="truncate rounded-sm text-left text-[16px] font-semibold leading-[22px] text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`View ${row.name}'s profile`}
            >
              {row.name}
            </button>
          ) : (
            <span className="truncate text-[16px] font-semibold leading-[22px]">{row.name}</span>
          )}
          <VerifiedBadge verified={row.verified} variant="icon" />
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-4",
              chip.className,
            )}
          >
            {chip.label}
          </span>
        </span>
        {row.matchedSkills.length > 0 && (
          <span className="flex flex-wrap gap-1" aria-label="Why matched">
            {row.matchedSkills.map((s) => (
              <span
                key={s}
                className="max-w-full truncate rounded-md border px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                {s}
              </span>
            ))}
          </span>
        )}
        {(row.city || active) && (
          <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            {row.city && (
              <>
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{row.city}</span>
              </>
            )}
            {row.city && active && <span aria-hidden="true">·</span>}
            {active && <span className="whitespace-nowrap">{active}</span>}
          </span>
        )}
        {footer && <div className="mt-auto pt-1">{footer}</div>}
      </div>
    </article>
  );
}
