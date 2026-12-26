// FitMyJob addition (docs/email-marketing-ses 2.1, 2.7; locked 48): the documents a new
// template can start from, built from the brand kit. None has a footer: the server appends
// the locked footer when it renders (locked 26). No UI code, so the list and the gallery
// can import it cheaply.
import type { TEditorConfiguration } from "../documents/editor/core";
import type { BrandKitFields } from "./brand";
import { BASIC_STARTERS } from "./basics";
import { CANDIDATE_STARTERS } from "./candidates";
import { EMPLOYER_STARTERS } from "./employers";
import { EVENT_STARTERS } from "./events";
import { OCCASION_STARTERS } from "./occasions";
import type { Starter, StarterOptions } from "./types";

export * from "./brand";
export * from "./types";
export { FESTIVAL_THEMES } from "./occasions";

/** Every starter, in gallery order: Candidates, Employers, Events, Occasions, Basics. */
export const STARTERS: Starter[] = [
  ...CANDIDATE_STARTERS,
  ...EMPLOYER_STARTERS,
  ...EVENT_STARTERS,
  ...OCCASION_STARTERS,
  ...BASIC_STARTERS,
];

const BLANK = STARTERS.find((s) => s.key === "blank") as Starter;

/**
 * The starter for a `?starter=` value; Blank for anything unknown. The 2.1 keys
 * (newsletter, job_alert, announcement, blank) open the redesigned starters of the same name.
 */
export function starterFor(key: string | null | undefined): Starter {
  return STARTERS.find((s) => s.key === key) ?? BLANK;
}

/** The theme a starter uses for `options.theme` (its first theme when unknown), or null. */
export function themeOf(starter: Starter, theme?: string | null) {
  if (!starter.themes?.length) return null;
  return starter.themes.find((t) => t.key === theme) ?? starter.themes[0];
}

/** Subject, preheader and document of a starter, for a brand and theme. */
export function starterContent(
  starter: Starter,
  brand: BrandKitFields,
  options: StarterOptions = {}
): { subject: string; preheader: string; document: TEditorConfiguration } {
  const theme = themeOf(starter, options.theme);
  return {
    subject: theme?.subject ?? starter.subject,
    preheader: theme?.preheader ?? starter.preheader,
    document: starter.document(brand, { theme: theme?.key ?? null }),
  };
}
