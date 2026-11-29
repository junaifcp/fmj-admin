// src/components/admin/jobPipeline/MatchSlider.tsx
// Admin job pipeline 3.2: "Match ≥ 80%  [slider]  128 candidates". The count comes from
// the histogram, so it moves with the thumb without a request (matchSliderRules.ts).
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { SLIDER_MAX, SLIDER_MIN, SLIDER_STEP, countAt, countLabel } from "./matchSliderRules";
import { useMatchSlider } from "./useMatchSlider";

export function MatchSlider({
  committed,
  onCommit,
  histogram,
  capped,
  auto,
  onReset,
  loading,
}: {
  committed: number;
  onCommit: (v: number) => void;
  histogram: number[];
  capped: boolean;
  /** The server picked the value (no ?min in the URL). */
  auto: boolean;
  /** Back to the adaptive default (shown once the admin moved the slider). */
  onReset: () => void;
  loading: boolean;
}) {
  const { value, sliderProps } = useMatchSlider(committed, onCommit);
  const n = countAt(histogram, value);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card px-4 py-3 sm:flex-row sm:items-center sm:gap-5">
      <div className="flex items-baseline justify-between gap-3 sm:block sm:min-w-[150px]">
        <div className="text-sm text-muted-foreground">
          Match ≥ <span className="text-lg font-bold text-foreground tabular-nums">{value}%</span>
        </div>
        {auto ? (
          <span className="rounded-full bg-cta/20 px-2 py-0.5 text-[11px] font-semibold text-foreground">
            Top matches
          </span>
        ) : (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-primary hover:underline"
          >
            Reset to top matches
          </button>
        )}
      </div>
      <Slider
        {...sliderProps}
        min={SLIDER_MIN}
        max={SLIDER_MAX}
        step={SLIDER_STEP}
        aria-label="Minimum match percent"
        className="flex-1 py-2"
      />
      <div
        className={cn("text-sm sm:min-w-[130px] sm:text-right", loading && "opacity-60")}
        aria-live="polite"
      >
        <span className="text-lg font-bold tabular-nums">{countLabel(histogram, value, capped)}</span>{" "}
        <span className="text-muted-foreground">candidate{n === 1 ? "" : "s"}</span>
      </div>
    </div>
  );
}
