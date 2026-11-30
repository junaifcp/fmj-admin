// src/components/admin/jobPipeline/matchSliderRules.ts
// Admin job pipeline 3.2 (docs/admin-job-pipeline/phases/03.2-matched-tab-and-slider.md):
// the match % slider's rules and its commit controller. No React and no imports, so
// they run under `node --test` (see matchSliderRules.test.ts).
//
// The slider is built not to flood the API:
//   - while dragging, the label and the "N candidates" count come from the last reply's
//     histogram (no request);
//   - a mouse or touch release commits at once (Radix onValueCommit);
//   - keyboard steps commit once, 300 ms after the last one (Radix also fires
//     onValueCommit for every key press, so those are ignored and the debounce decides);
//   - committing the value already in use does nothing (react-query would serve it from
//     cache anyway).

export const SLIDER_MIN = 0;
export const SLIDER_MAX = 100;
export const SLIDER_STEP = 5;
export const COMMIT_DEBOUNCE_MS = 300;
/** The server's adaptive default aims for this many people (locked decision 7). */
export const THIN_POOL = 10;

/** People at `value`% or more, from the cumulative 21-step histogram. */
export function countAt(histogram: number[], value: number): number {
  const i = Math.floor(Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, value)) / SLIDER_STEP);
  return histogram[i] ?? 0;
}

/** "128", or "1000+" when the pool was capped and this count is the whole pool. */
export function countLabel(histogram: number[], value: number, capped: boolean): string {
  const n = countAt(histogram, value);
  return capped && n > 0 && n >= (histogram[0] ?? 0) ? `${n.toLocaleString("en-IN")}+` : n.toLocaleString("en-IN");
}

/** For "No one at ≥ 80% yet": the highest lower step that has anyone, with its count. */
export function lowerSuggestion(
  histogram: number[],
  min: number,
): { value: number; count: number } | null {
  for (let v = Math.ceil(min / SLIDER_STEP) * SLIDER_STEP - SLIDER_STEP; v >= SLIDER_MIN; v -= SLIDER_STEP) {
    const n = countAt(histogram, v);
    if (n > 0) return { value: v, count: n };
  }
  return null;
}

/** The one value worth prefetching: a step lower, if it adds people. */
export function prefetchTarget(histogram: number[], min: number): number | null {
  if (min <= SLIDER_MIN) return null;
  const next = min - SLIDER_STEP;
  return countAt(histogram, next) > countAt(histogram, min) ? next : null;
}

export type MatchTone = "high" | "mid" | "low";
/** Pill colour band: 80+ green, 60–79 navy, below 60 muted. */
export function matchTone(percent: number): MatchTone {
  return percent >= 80 ? "high" : percent >= 60 ? "mid" : "low";
}

/** "Active today", "Active 3d ago", "Active 2w ago", "Active 3mo ago", or null. */
export function activeLabel(lastActiveAt: string | null, now: Date): string | null {
  if (!lastActiveAt) return null;
  const days = Math.floor((now.getTime() - new Date(lastActiveAt).getTime()) / 86_400_000);
  if (!Number.isFinite(days)) return null;
  if (days <= 0) return "Active today";
  if (days < 14) return `Active ${days}d ago`;
  if (days < 60) return `Active ${Math.floor(days / 7)}w ago`;
  return `Active ${Math.floor(days / 30)}mo ago`;
}

// ---------------------------------------------------------------------------
// The commit controller
// ---------------------------------------------------------------------------

export interface SliderTimers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

export interface MatchSliderController {
  /** What the slider shows: the draft while moving, else the committed value. */
  readonly value: number;
  readonly committed: number;
  /** Radix onValueChange (every pixel or key step). */
  change(v: number): void;
  /** Radix onValueCommit (pointer release, and every key press). */
  commit(v: number): void;
  /** onPointerDown on the slider: the next commit is a release. */
  pointerDown(): void;
  /** The committed value changed from outside (URL, the server's adaptive pick). */
  sync(committed: number): void;
  dispose(): void;
}

export function createMatchSliderController(opts: {
  committed: number;
  onCommit: (v: number) => void;
  /** Called whenever `value` changes, so React can re-render. */
  onChange?: () => void;
  debounceMs?: number;
  timers?: SliderTimers;
}): MatchSliderController {
  const timers: SliderTimers = opts.timers ?? {
    set: (fn, ms) => setTimeout(fn, ms),
    clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  };
  const ms = opts.debounceMs ?? COMMIT_DEBOUNCE_MS;
  let committed = opts.committed;
  let draft: number | null = null;
  let timer: unknown = null;
  let pointer = false;

  const stopTimer = () => {
    if (timer !== null) timers.clear(timer);
    timer = null;
  };
  const flush = (v: number) => {
    stopTimer();
    draft = null;
    if (v !== committed) {
      committed = v;
      opts.onCommit(v);
    }
    opts.onChange?.();
  };

  return {
    get value() {
      return draft ?? committed;
    },
    get committed() {
      return committed;
    },
    change(v) {
      draft = v;
      stopTimer();
      timer = timers.set(() => flush(v), ms);
      opts.onChange?.();
    },
    commit(v) {
      // Keyboard steps also land here: let the debounce settle them.
      if (!pointer) return;
      pointer = false;
      flush(v);
    },
    pointerDown() {
      pointer = true;
    },
    sync(v) {
      committed = v;
      if (draft === null) opts.onChange?.();
    },
    dispose() {
      stopTimer();
    },
  };
}

/** ?min= as a whole number 0–100, else undefined (= the server's adaptive default). */
export function urlMinOf(params: URLSearchParams): number | undefined {
  const raw = params.get("min");
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : undefined;
}
