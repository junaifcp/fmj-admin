// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/ActiveFilterChips.tsx; only imports changed.
// Employer job flow 9.3: one removable chip per active filter, and Clear all.
// Hidden when no filter is on.
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PickFilters } from "@/types/jobPipeline";
import { filterChips } from "./filters";
import { STATUS_STYLES } from "./statusStyles";

export function ActiveFilterChips({
  filters,
  skillName,
  onChange,
}: {
  filters: PickFilters;
  skillName: (id: string) => string;
  onChange: (next: PickFilters) => void;
}) {
  const chips = filterChips(filters, skillName);
  if (!chips.length) return null;
  return (
    <div
      role="group"
      aria-label="Active filters"
      className="flex flex-wrap items-center gap-2"
    >
      {chips.map((chip) => {
        const StatusIcon = chip.status ? STATUS_STYLES[chip.status].icon : null;
        return (
          <button
            key={chip.key}
            type="button"
            onClick={() => onChange(chip.without(filters))}
            aria-label={`Remove filter: ${chip.label}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary/10 pl-3 pr-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {StatusIcon && chip.status && (
              <StatusIcon
                className={cn("h-4 w-4", STATUS_STYLES[chip.status].idleIcon)}
                aria-hidden="true"
              />
            )}
            {chip.label}
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        );
      })}
      <button
        type="button"
        onClick={() =>
          onChange(chips.reduce((f, chip) => chip.without(f), filters))
        }
        className="h-9 px-2 text-sm font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
