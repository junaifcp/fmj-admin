// src/components/admin/conversion/ActiveFilterChips.tsx
// Admin Matching & conversion 3.2: one removable chip per filter that is not at its
// default (filterChips in conversionFormat.ts), and Clear all. Hidden when none is on.
// Styled as the job page's chips (jobPipeline/ActiveFilterChips.tsx).
import { X } from "lucide-react";
import type { ConversionState } from "./conversionUrl";
import type { FilterChip } from "./conversionFormat";

export function ActiveFilterChips({
  chips,
  onRemove,
  onClearAll,
}: {
  chips: FilterChip[];
  onRemove: (patch: Partial<ConversionState>) => void;
  onClearAll: () => void;
}) {
  if (!chips.length) return null;
  return (
    <div role="group" aria-label="Active filters" className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onRemove(chip.remove)}
          aria-label={`Remove ${chip.label}`}
          className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-primary/10 pl-3 pr-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate">{chip.label}</span>
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="h-8 px-2 text-sm font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
