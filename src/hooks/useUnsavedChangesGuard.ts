// src/hooks/useUnsavedChangesGuard.ts
// Stops the admin leaving a page with unsaved changes (docs/email-marketing-ses 2.1).
//
// The app uses <BrowserRouter>, where react-router's useBlocker doesn't work (it needs a
// data router). So, while `when` is true:
// - a reload, tab close or typed URL gets the browser's own "Leave site?" (beforeunload);
// - in-app navigation (links, navigate()) goes through the router's navigator, which is
//   wrapped here: the move waits until the page calls proceed() or cancel();
// - Back and Forward are caught before the router sees them (utils/popstateGate, loaded by
//   main.tsx), undone, and wait the same way.
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { UNSAFE_NavigationContext } from "react-router-dom";
import { setPopstateGate } from "@/utils/popstateGate";

type GuardedNavigator = {
  push: (...args: unknown[]) => void;
  replace: (...args: unknown[]) => void;
};

export interface UnsavedChangesGuard {
  /** A navigation is waiting for the admin's answer. */
  blocked: boolean;
  /** Leave anyway: runs the navigation that was stopped. */
  proceed: () => void;
  /** Stay on the page. */
  cancel: () => void;
  /** Runs `fn` (a navigation the page itself wants, e.g. after a save) without the guard. */
  bypass: (fn: () => void) => void;
}

export function useUnsavedChangesGuard(when: boolean): UnsavedChangesGuard {
  const { navigator } = useContext(UNSAFE_NavigationContext) as unknown as {
    navigator: GuardedNavigator;
  };
  const whenRef = useRef(when);
  const bypassRef = useRef(false);
  const allowPopRef = useRef(false);
  const pendingRef = useRef<(() => void) | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    whenRef.current = when;
  }, [when]);

  // Reload, closing the tab, or a URL typed in the address bar.
  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);

  // Links and navigate(): both end in navigator.push / navigator.replace.
  useEffect(() => {
    const push = navigator.push;
    const replace = navigator.replace;
    const guard =
      (original: (...args: unknown[]) => void) =>
      (...args: unknown[]) => {
        if (!whenRef.current || bypassRef.current) {
          original.apply(navigator, args);
          return;
        }
        pendingRef.current = () => original.apply(navigator, args);
        setBlocked(true);
      };
    navigator.push = guard(push);
    navigator.replace = guard(replace);
    return () => {
      navigator.push = push;
      navigator.replace = replace;
    };
  }, [navigator]);

  // Back and Forward. The router keeps its history index in history.state.idx. The popstate
  // gate (utils/popstateGate, added before the router's listener) sees the move first, so
  // it can be hidden from the router and undone (history.go back by the same amount)
  // before anything renders.
  useEffect(() => {
    const pageIdx: unknown = window.history.state?.idx;
    let undoing = false;
    return setPopstateGate((e) => {
      if (allowPopRef.current) {
        allowPopRef.current = false;
        return false;
      }
      if (undoing) {
        undoing = false;
        return true;
      }
      if (!whenRef.current) return false;
      const nextIdx: unknown = e.state?.idx;
      const delta =
        typeof nextIdx === "number" && typeof pageIdx === "number" ? nextIdx - pageIdx : -1;
      if (delta === 0) return false;
      undoing = true;
      window.history.go(-delta);
      pendingRef.current = () => {
        allowPopRef.current = true;
        window.history.go(delta);
      };
      setBlocked(true);
      return true;
    });
  }, []);

  const proceed = useCallback(() => {
    const run = pendingRef.current;
    pendingRef.current = null;
    setBlocked(false);
    run?.();
  }, []);

  const cancel = useCallback(() => {
    pendingRef.current = null;
    setBlocked(false);
  }, []);

  const bypass = useCallback((fn: () => void) => {
    bypassRef.current = true;
    try {
      fn();
    } finally {
      bypassRef.current = false;
    }
  }, []);

  return { blocked, proceed, cancel, bypass };
}
