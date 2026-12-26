// Email marketing (docs/email-marketing-ses 2.9): the sample person a preview is rendered
// for ("Preview as"), shared by the preview dialog and the inbox line. The values stay for
// the browser session (sessionStorage); the email defaults to the admin's own address.
import { useCallback, useSyncExternalStore } from "react";
import type { CustomVariable } from "./mergeTags";
import type { PreviewVars } from "@/types/marketing";

export interface PreviewAsValues {
  firstName: string;
  lastName: string;
  /** "" means the admin's own address. */
  email: string;
  /** Custom variables the admin changed, by name; the others use their fallback. */
  custom: Record<string, string>;
}

const KEY = "fmj-mkt-preview-as";
export const PREVIEW_AS_DEFAULTS: PreviewAsValues = { firstName: "Anjali", lastName: "Nair", email: "", custom: {} };

function read(): PreviewAsValues {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return PREVIEW_AS_DEFAULTS;
    const v = JSON.parse(raw) as Partial<PreviewAsValues>;
    const str = (x: unknown, d: string) => (typeof x === "string" ? x : d);
    const custom: Record<string, string> = {};
    if (v.custom && typeof v.custom === "object") {
      for (const [k, val] of Object.entries(v.custom)) if (typeof val === "string") custom[k] = val;
    }
    return {
      firstName: str(v.firstName, PREVIEW_AS_DEFAULTS.firstName),
      lastName: str(v.lastName, PREVIEW_AS_DEFAULTS.lastName),
      email: str(v.email, ""),
      custom,
    };
  } catch {
    return PREVIEW_AS_DEFAULTS;
  }
}

let current: PreviewAsValues | null = null;
const listeners = new Set<() => void>();

const snapshot = () => (current ??= read());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function write(next: PreviewAsValues) {
  current = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the values still hold until the page is closed.
  }
  listeners.forEach((l) => l());
}

/** The sample person, and a setter that every user of it sees. */
export function usePreviewAs(): [PreviewAsValues, (next: PreviewAsValues) => void] {
  const values = useSyncExternalStore(subscribe, snapshot, snapshot);
  return [values, useCallback(write, [])];
}

/** A custom variable's sample: what the admin typed, else its fallback. */
export const customValueOf = (values: PreviewAsValues, v: CustomVariable): string =>
  Object.prototype.hasOwnProperty.call(values.custom, v.name) ? values.custom[v.name] : v.fallback;

/** The `vars` for /render: the three built-ins and every custom variable of the template. */
export function previewVarsOf(values: PreviewAsValues, adminEmail: string, customVariables: CustomVariable[]): PreviewVars {
  const vars: PreviewVars = {
    firstName: values.firstName.trim().slice(0, 500),
    lastName: values.lastName.trim().slice(0, 500),
  };
  const email = (values.email.trim() || adminEmail).slice(0, 500);
  if (email) vars.email = email;
  for (const v of customVariables.slice(0, 20)) vars[v.name] = customValueOf(values, v).slice(0, 500);
  return vars;
}
