// src/utils/popstateGate.ts
// One window "popstate" listener, added when the app starts (see main.tsx), so it runs
// before React Router's own listener: the browser calls popstate listeners in the order
// they were added. A page that must stop Back/Forward (useUnsavedChangesGuard) sets the
// gate; while no gate is set this does nothing.

/** Return true to hide this popstate from the router (the move is then undone by the gate's owner). */
export type PopstateGate = (event: PopStateEvent) => boolean;

let gate: PopstateGate | null = null;

/** Sets the gate and returns a function that clears it (if it is still this one). */
export function setPopstateGate(next: PopstateGate): () => void {
  gate = next;
  return () => {
    if (gate === next) gate = null;
  };
}

if (typeof window !== "undefined") {
  window.addEventListener(
    "popstate",
    (event) => {
      if (gate && gate(event)) event.stopImmediatePropagation();
    },
    true
  );
}
