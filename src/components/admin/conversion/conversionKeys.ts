// src/components/admin/conversion/conversionKeys.ts
// Admin Matching & conversion 3.1: react-query keys of the page. Every key starts with
// ["conversion"], so one invalidate refreshes the whole page.

type Query = Record<string, string>;

export const conversionKeys = {
  all: ["conversion"] as const,
  /** The cards: the API query without plan and paging (toApiQuery's default). */
  summary: (query: Query) => ["conversion", "summary", query] as const,
  /** 3.3: one page of one plan's table. */
  jobs: (query: Query) => ["conversion", "jobs", query] as const,
  /** 3.2: the title options for the view (without titles and q) and the typed search. */
  titleOptions: (query: Query, search: string) => ["conversion", "title-options", query, search] as const,
  /** 3.2: the recruiter picker's search, and one recruiter's name for a bookmarked link. */
  recruiters: (search: string) => ["conversion", "recruiters", search] as const,
  recruiterName: (id: string) => ["conversion", "recruiter-name", id] as const,
};
