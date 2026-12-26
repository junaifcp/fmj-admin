// FitMyJob addition (docs/email-marketing-ses 2.7): what a starter is. No UI code.
import type { MarketingTemplateCategory } from "@/types/marketing";
import type { TEditorConfiguration } from "../documents/editor/core";
import type { BrandKitFields } from "./brand";

export type StarterGroup = "candidates" | "employers" | "events" | "occasions" | "basics";

export const STARTER_GROUPS: { key: StarterGroup; label: string }[] = [
  { key: "candidates", label: "Candidates" },
  { key: "employers", label: "Employers" },
  { key: "events", label: "Events" },
  { key: "occasions", label: "Occasions" },
  { key: "basics", label: "Basics" },
];

/** A colour theme of a starter (the festival greeting's Onam, Diwali, …). */
export interface StarterTheme {
  key: string;
  label: string;
  subject: string;
  preheader: string;
  /** The chip's colour in the gallery. */
  swatch: string;
}

export interface StarterOptions {
  /** A key of the starter's `themes`; the first theme when missing or unknown. */
  theme?: string | null;
}

export interface Starter {
  key: string;
  group: StarterGroup;
  label: string;
  description: string;
  subject: string;
  preheader: string;
  /** The new template's category (the editor's default). */
  category: MarketingTemplateCategory;
  themes?: StarterTheme[];
  /** A fresh document each call, styled from the brand kit. No footer: the server adds it (locked 26). */
  document: (brand: BrandKitFields, options?: StarterOptions) => TEditorConfiguration;
}
