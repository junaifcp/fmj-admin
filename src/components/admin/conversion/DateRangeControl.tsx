// src/components/admin/conversion/DateRangeControl.tsx
// Admin Matching & conversion 3.1: the posted-date control (locked 1, 10). Presets as a
// segmented control; Custom shows From and To calendars that can't pick a future day, a
// To before From, or more than 366 days. The resolved IST days come from the summary, or
// from resolvePreset (the same rules) in the filter panel's draft (3.2).
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  MAX_RANGE_DAYS,
  RANGE_LABELS,
  RANGE_PRESETS,
  addDays,
  resolvePreset,
  type RangePreset,
} from "./conversionUrl";
import { dayLabel, dayToLocalDate, localDateToDay, rangeLabel } from "./conversionFormat";

type RangePatch = { range: RangePreset; from?: string | null; to?: string | null };

function DayPicker({
  label,
  day,
  min,
  max,
  onPick,
}: {
  label: string;
  day: string;
  /** Earliest and latest days that can be picked. */
  min: string;
  max: string;
  onPick: (day: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = dayToLocalDate(day);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 font-normal" aria-label={`${label}: ${dayLabel(day)}`}>
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium tabular-nums">{dayLabel(day)}</span>
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            if (!d) return;
            onPick(localDateToDay(d));
            setOpen(false);
          }}
          disabled={[{ before: dayToLocalDate(min)! }, { after: dayToLocalDate(max)! }]}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

export function DateRangeControl({
  range,
  from,
  to,
  resolved,
  today,
  onChange,
  layout = "header",
  label = "Posted date",
}: {
  range: RangePreset;
  from: string | null;
  to: string | null;
  /** The summary's resolved days; without them the presets are worked out here (same rules). */
  resolved?: { from: string | null; to: string | null } | null;
  /** Today's IST day. */
  today: string;
  onChange: (patch: RangePatch) => void;
  /** "header": one row from `sm`, right-aligned on desktop. "panel": always two rows of four. */
  layout?: "header" | "panel";
  /** The preset group's accessible name. */
  label?: string;
}) {
  const shown = resolved ?? resolvePreset(range, today);
  const pick = (preset: RangePreset) => {
    if (preset === range) return;
    if (preset !== "custom") return onChange({ range: preset });
    // Start Custom from the days on screen, so the view doesn't jump; All time starts
    // from the last 30 days.
    const start = resolvePreset(range, today);
    const days = start.from && start.to ? start : resolvePreset("30d", today);
    onChange({ range: "custom", from: days.from, to: days.to });
  };
  const span = MAX_RANGE_DAYS - 1;
  const header = layout === "header";

  return (
    <div className={cn("flex flex-col gap-2", header && "lg:shrink-0 lg:items-end")}>
      {/* Phones and the panel: two rows of four; a wide header: one row. */}
      <div
        role="group"
        aria-label={label}
        className={cn(
          "grid grid-cols-4 gap-0.5 rounded-lg border bg-muted/50 p-0.5",
          header && "sm:flex sm:w-fit",
        )}
      >
        {RANGE_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={range === p}
            onClick={() => pick(p)}
            className={cn(
              "whitespace-nowrap rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              header && "sm:px-2.5 sm:text-sm",
              range === p
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {RANGE_LABELS[p]}
          </button>
        ))}
      </div>
      {range === "custom" && from && to ? (
        <div className="flex flex-wrap items-center gap-2">
          <DayPicker
            label="From"
            day={from}
            min={addDays(to, -span)}
            max={to}
            onPick={(d) => onChange({ range: "custom", from: d, to })}
          />
          <DayPicker
            label="To"
            day={to}
            min={from}
            max={addDays(from, span) < today ? addDays(from, span) : today}
            onPick={(d) => onChange({ range: "custom", from, to: d })}
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {shown.from || shown.to ? `Posted ${rangeLabel(shown)} (IST)` : "Every posted date"}
        </p>
      )}
    </div>
  );
}
