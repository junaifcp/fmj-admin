// Email marketing (docs/email-marketing-ses 2.9): unsaved work survives a closed tab or a
// crash. While the template is dirty, the draft goes to localStorage every 5 s and on
// `pagehide`, as { savedAt, baseVersion, draft }. A draft over 1 MB isn't kept. Nothing
// here ever saves to the server: only the page's Save does.
import { useCallback, useEffect, useRef } from "react";

export const LOCAL_DRAFT_PREFIX = "fmj-mkt-template-draft:";
export const LOCAL_DRAFT_EVERY_MS = 5000;
export const LOCAL_DRAFT_MAX_BYTES = 1024 * 1024;

export interface LocalDraft<T> {
  /** When it was written (ms since 1970). */
  savedAt: number;
  /** The template version it was based on; null for a new template. */
  baseVersion: number | null;
  draft: T;
}

/** `:<id>` for a saved template, `:new:<starter>` (or `:new:from:<id>`) for a new one. */
export function localDraftKey(id: string | undefined, starter: string | null, fromId: string | null): string {
  if (id) return `${LOCAL_DRAFT_PREFIX}${id}`;
  if (fromId) return `${LOCAL_DRAFT_PREFIX}new:from:${fromId}`;
  return `${LOCAL_DRAFT_PREFIX}new:${starter || "blank"}`;
}

export function readLocalDraft<T>(key: string): LocalDraft<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LocalDraft<T>>;
    if (typeof v?.savedAt !== "number" || !v.draft || typeof v.draft !== "object") return null;
    return {
      savedAt: v.savedAt,
      baseVersion: typeof v.baseVersion === "number" ? v.baseVersion : null,
      draft: v.draft as T,
    };
  } catch {
    return null;
  }
}

export function removeLocalDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was kept anyway.
  }
}

const bytesOf = (text: string) => new Blob([text]).size;

/**
 * Keeps `draft` in localStorage under `key` while `active` (the page is dirty, and no
 * stored draft is waiting for Restore or Discard). Returns `clear` for after a save.
 */
export function useLocalDraft<T>({
  key,
  draft,
  baseVersion,
  active,
}: {
  key: string | null;
  draft: T;
  baseVersion: number | null;
  active: boolean;
}) {
  const latest = useRef({ key, draft, baseVersion, active });
  latest.current = { key, draft, baseVersion, active };
  // The JSON last written, so an unchanged draft isn't written again.
  const written = useRef<string | null>(null);

  const write = useCallback(() => {
    const { key: k, draft: d, baseVersion: b, active: a } = latest.current;
    if (!k || !a) return;
    const body = JSON.stringify(d);
    if (body === written.current) return;
    written.current = body;
    const text = JSON.stringify({ savedAt: Date.now(), baseVersion: b, draft: d } satisfies LocalDraft<T>);
    if (bytesOf(text) > LOCAL_DRAFT_MAX_BYTES) {
      // Too big to keep; an older copy would only mislead.
      removeLocalDraft(k);
      return;
    }
    try {
      localStorage.setItem(k, text);
    } catch {
      // Storage full or blocked: the draft just isn't kept.
    }
  }, []);

  useEffect(() => {
    if (!active || !key) return;
    const timer = window.setInterval(write, LOCAL_DRAFT_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [active, key, write]);

  useEffect(() => {
    window.addEventListener("pagehide", write);
    return () => window.removeEventListener("pagehide", write);
  }, [write]);

  const clear = useCallback((which?: string) => {
    const k = which ?? latest.current.key;
    written.current = null;
    if (k) removeLocalDraft(k);
  }, []);

  return { clear };
}
