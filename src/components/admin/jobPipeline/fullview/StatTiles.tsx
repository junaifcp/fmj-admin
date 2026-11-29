// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/StatTiles.tsx; only imports changed.
// Candidate full view 10.2: Experience, Expects, Current location, Can join (2×2).
import { Briefcase, Clock, IndianRupee, MapPin } from "lucide-react";
import type { PickFullView } from "@/types/jobPipelineFullView";
import { canJoinText, expectsText, experienceText } from "./labels";

const NOT_SHARED = "Not shared";

export function StatTiles({ stats }: { stats: PickFullView["stats"] }) {
  const tiles = [
    { label: "Experience", icon: Briefcase, value: experienceText(stats.experienceMonths) },
    { label: "Expects", icon: IndianRupee, value: expectsText(stats.expectsPerYear) },
    { label: "Current location", icon: MapPin, value: stats.currentCity },
    { label: "Can join", icon: Clock, value: canJoinText(stats.canJoin) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {tiles.map(({ label, icon: Icon, value }) => (
        <div
          key={label}
          className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-muted px-3 py-2.5"
        >
          <dt className="flex items-center gap-1.5 text-xs font-medium leading-4 text-muted-foreground">
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {label}
          </dt>
          <dd
            className={
              value
                ? "truncate text-[15px] font-semibold leading-5"
                : "truncate text-[15px] font-medium leading-5 text-muted-foreground"
            }
            title={value ?? undefined}
          >
            {value || NOT_SHARED}
          </dd>
        </div>
      ))}
    </dl>
  );
}
