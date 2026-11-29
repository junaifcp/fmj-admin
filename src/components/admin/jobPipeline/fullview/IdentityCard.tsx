// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/IdentityCard.tsx; only imports changed.
// Candidate full view 10.2: the top of the view. Photo or initials, name, status
// chip, verified chip, "Senior Accountant · 6 yrs · Perinthalmanna", the career
// score tile (always shown, owner 2026-11-24; no match tile, locked) and the
// job-fit line. Renders from `head` alone while the view loads (10.1).
import type { ElementType } from "react";
import { Info, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { VerifiedBadge } from "../VerifiedBadge";
import { adminPickChip as pickChip } from "../adminPickFormat";
import type { FullViewHead, PickFullView } from "@/types/jobPipelineFullView";
import { identityLine } from "./labels";
import { JobFitLine } from "./JobFitLine";
import { ThinBar } from "./parts";

function ScoreTile({ score }: { score: PickFullView["careerScore"] }) {
  const value = score?.value ?? null;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl bg-muted px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-baseline gap-1">
          <span className="text-[22px] font-bold leading-7 tabular-nums">
            {value ?? "—"}
          </span>
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            /100
          </span>
        </span>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="What is the career score?"
              className="-m-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 text-sm leading-5">
            <p className="font-semibold">What is this?</p>
            <p className="mt-1 text-muted-foreground">
              FitMyJob's score of this profile, out of 100: experience,
              education, skills, verification, completeness and career
              continuity. It is not a match to this job.
            </p>
          </PopoverContent>
        </Popover>
      </div>
      <ThinBar value={value ?? 0} className="bg-fullview-success" />
      <span className="text-xs leading-4 text-muted-foreground">
        {value === null ? "Career score · not scored yet" : "Career score"}
      </span>
    </div>
  );
}

export function IdentityCard({
  head,
  view,
  nameAs: Name = "h1",
}: {
  head: FullViewHead;
  /** Undefined while loading: the score and job fit show skeletons. */
  view?: PickFullView;
  /** The phone sheet passes its SheetTitle, so the dialog is named. */
  nameAs?: ElementType;
}) {
  const chip = pickChip(head);
  const line = identityLine(view ?? head);
  return (
    <section className="flex flex-col gap-5" aria-label="Candidate">
      <div className="flex items-center gap-3.5">
        <Avatar className="h-16 w-16 shrink-0 md:h-[72px] md:w-[72px]">
          {head.profileImageUrl && (
            <AvatarImage src={head.profileImageUrl} alt="" />
          )}
          <AvatarFallback className="bg-fullview-navy700 text-[22px] font-semibold text-white md:text-2xl">
            {head.initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Name className="text-2xl font-semibold leading-[30px] text-foreground">
            {head.name}
          </Name>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-4",
                chip.className,
              )}
            >
              {chip.label}
            </span>
            {head.verified ? (
              <VerifiedBadge verified />
            ) : (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-muted px-2.5 py-1 text-xs font-semibold leading-4 text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Not verified
              </span>
            )}
          </div>
          {line && (
            <p className="text-[15px] leading-[21px] text-muted-foreground">
              {line}
            </p>
          )}
        </div>
      </div>
      {view ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex gap-2">
            <ScoreTile score={view.careerScore} />
          </div>
          <JobFitLine jobFit={view.jobFit} />
        </div>
      ) : (
        <div className="flex flex-col gap-2.5" aria-hidden="true">
          <Skeleton className="h-[84px] w-full rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      )}
    </section>
  );
}
