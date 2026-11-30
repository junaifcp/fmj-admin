// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/useInfiniteSentinel.ts; only imports changed.
// Employer job flow 9.2: call `onVisible` when the sentinel under a list comes within
// `rootMargin` of the viewport, so the next page loads before the employer reaches the end.
import { useEffect, useRef } from "react";

export function useInfiniteSentinel<T extends Element>(
  onVisible: () => void,
  { enabled, rootMargin = "400px" }: { enabled: boolean; rootMargin?: string },
) {
  const ref = useRef<T | null>(null);
  // The latest callback, without re-creating the observer on every render.
  const callback = useRef(onVisible);
  callback.current = onVisible;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) callback.current();
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, rootMargin]);

  return ref;
}
