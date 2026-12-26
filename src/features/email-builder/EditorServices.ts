// FitMyJob addition (docs/email-marketing-ses 2.1, 2.6, 2.8): what the page gives the
// copied editor, passed down by <EmailBuilderEditor> instead of module globals. Code under
// App/ and documents/ reaches the admin API only through these, never directly.
import { createContext, useContext } from 'react';

import type { CustomVariable } from '@/components/admin/marketing/mergeTags';

import type { TEditorConfiguration } from './documents/editor/core';
import { type BrandKitFields, DEFAULT_BRAND } from './starters/brand';

// ---------- design services (2.8, api-contract 1.7 and 1.8) ----------

export const SECTION_CATEGORIES = [
  'headers',
  'heroes',
  'content',
  'jobs',
  'social_proof',
  'cta',
  'events',
  'signoffs',
  'other',
] as const;
export type SectionCategory = (typeof SECTION_CATEGORIES)[number];
export const SECTION_CATEGORY_LABELS: Record<SectionCategory, string> = {
  headers: 'Headers',
  heroes: 'Heroes',
  content: 'Content',
  jobs: 'Jobs',
  social_proof: 'Social proof',
  cta: 'Calls to action',
  events: 'Events',
  signoffs: 'Sign-offs',
  other: 'Other',
};

/** GET /sections: a saved section, shared by all admins (locked 48). */
export type SavedSection = {
  _id: string;
  name: string;
  category: SectionCategory;
  rootId: string;
  blocks: TEditorConfiguration;
  updatedAt: string;
  createdByName?: string | null;
};

export type SectionInput = {
  name: string;
  category?: SectionCategory;
  rootId: string;
  blocks: TEditorConfiguration;
};

/** GET /jobs/search: one live job, as the job picker shows it. */
export type JobCardItem = {
  jobId: string;
  title: string;
  companyName: string;
  city: string | null;
  salaryText: string | null;
  jobType: string | null;
  workMode: string | null;
  publicUrl: string;
  postedAt: string;
};

/** GET /images: an earlier upload in the image library. */
export type LibraryImage = {
  _id: string;
  url: string;
  originalName: string;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  uploadedByName?: string | null;
};

export type ImagePage = { items: LibraryImage[]; total: number; page: number; limit: number };

/**
 * The design tools' services. A failed call rejects with an Error whose message is ready
 * to show (the page turns the API's codes into words).
 */
export type DesignServices = {
  /** The brand kit: swatches, button presets, built-in sections, job cards and Apply brand. */
  brand?: BrandKitFields;
  listSections?: () => Promise<SavedSection[]>;
  saveSection?: (input: SectionInput) => Promise<SavedSection>;
  renameSection?: (id: string, name: string) => Promise<SavedSection>;
  deleteSection?: (id: string) => Promise<void>;
  searchJobs?: (search: string, signal?: AbortSignal) => Promise<JobCardItem[]>;
  listImages?: (params: { search?: string; page?: number }) => Promise<ImagePage>;
  hideImage?: (id: string) => Promise<void>;
};

export type ImageSize = { width?: number; height?: number };

export type EditorServices = DesignServices & {
  /** Uploads an email image (with its size, for the library) and resolves to its public (CDN) URL. */
  onUploadImage?: (file: File, size?: ImageSize) => Promise<string>;
  /** The template's custom variables so far (subject, preheader and design), for the merge-tag menu. */
  customVariables?: CustomVariable[];
  /** Offer "Custom variable…" in the merge-tag menu. */
  allowCustomVariables?: boolean;
};

const EditorServicesContext = createContext<EditorServices>({});

export const EditorServicesProvider = EditorServicesContext.Provider;

export function useEditorServices(): EditorServices {
  return useContext(EditorServicesContext);
}

/** The brand kit the page passed in, or the defaults (the auth mail's look). */
export function useEditorBrand(): BrandKitFields {
  return useContext(EditorServicesContext).brand ?? DEFAULT_BRAND;
}
