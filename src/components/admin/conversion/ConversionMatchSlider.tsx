// src/components/admin/conversion/ConversionMatchSlider.tsx
// Admin Matching & conversion 3.2: the match % slider (locked 8). The page owns one
// useMatchSlider controller (jobPipeline/matchSliderRules.ts): while the thumb moves, the
// page's live value recomputes every row's Matching count from its histogram with no
// request; a release (or 300 ms after the last key) writes ?min=. This component only
// draws it, so the desktop column and the phone sheet share one value.
//
// Built from the Radix parts rather than ui/slider: that wrapper puts aria-label on the
// root, and the thumb (role="slider") needs it, with aria-valuetext.
import * as SliderPrimitive from "@radix-ui/react-slider";
import {
  SLIDER_MAX,
  SLIDER_MIN,
  SLIDER_STEP,
} from "@/components/admin/jobPipeline/matchSliderRules";
import { CONVERSION_DEFAULTS } from "./conversionUrl";

export interface MatchSliderBinding {
  value: number[];
  onValueChange: (v: number[]) => void;
  onValueCommit: (v: number[]) => void;
  onPointerDown: () => void;
}

export function ConversionMatchSlider({
  value,
  sliderProps,
  onReset,
}: {
  /** The live value (the thumb's position, committed or not). */
  value: number;
  sliderProps: MatchSliderBinding;
  /** Back to the default threshold (locked 8). */
  onReset: () => void;
}) {
  const fallback = CONVERSION_DEFAULTS.min;
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-sm text-muted-foreground">
          Match ≥ <span className="text-lg font-bold tabular-nums text-foreground">{value}%</span>
        </div>
        {value !== fallback && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-primary hover:underline"
          >
            Reset to {fallback}%
          </button>
        )}
      </div>
      <SliderPrimitive.Root
        {...sliderProps}
        min={SLIDER_MIN}
        max={SLIDER_MAX}
        step={SLIDER_STEP}
        className="relative flex w-full touch-none select-none items-center py-2"
      >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-secondary">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label="Minimum match percent"
          aria-valuetext={`${value}%`}
          className="block h-5 w-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
        />
      </SliderPrimitive.Root>
      <p className="text-xs text-muted-foreground">
        Sets the Matching column. It hides no job: use “Only jobs with matches” for that.
      </p>
    </div>
  );
}
