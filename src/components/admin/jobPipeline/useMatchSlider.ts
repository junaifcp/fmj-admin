// src/components/admin/jobPipeline/useMatchSlider.ts
// Admin job pipeline 3.2: the slider's React side. All the timing lives in
// createMatchSliderController (matchSliderRules.ts, tested under node --test).
import { useEffect, useReducer, useRef } from "react";
import { createMatchSliderController, type MatchSliderController } from "./matchSliderRules";

export function useMatchSlider(committed: number, onCommit: (v: number) => void) {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const ref = useRef<MatchSliderController | null>(null);
  if (!ref.current) {
    ref.current = createMatchSliderController({
      committed,
      onCommit: (v) => commitRef.current(v),
      onChange: rerender,
    });
  }
  const c = ref.current;

  // The URL or the server's adaptive pick changed the value.
  useEffect(() => {
    if (c.committed !== committed) c.sync(committed);
  }, [c, committed]);
  useEffect(() => () => c.dispose(), [c]);

  return {
    value: c.value,
    sliderProps: {
      value: [c.value],
      onValueChange: ([v]: number[]) => c.change(v),
      onValueCommit: ([v]: number[]) => c.commit(v),
      onPointerDown: () => c.pointerDown(),
    },
  };
}
