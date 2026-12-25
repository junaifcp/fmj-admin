// Audience helpers for the campaign pages (docs/email-marketing-ses 2.3, 2.4, 2.6): which
// filters each kind takes (the API's Zod is strict per kind), a clean copy for the API,
// and short words for the review and the list.
import type { AudienceFilterOptions, AudienceSpec, MarketingAudienceKind } from "@/types/marketing";

export const AUDIENCE_KINDS: { kind: MarketingAudienceKind; label: string; description: string }[] = [
  { kind: "candidates", label: "Candidates", description: "Job seekers with an account" },
  { kind: "employers", label: "Employers", description: "Hiring accounts on the employer app" },
  { kind: "recruiters", label: "Recruiters", description: "Recruiter accounts" },
  { kind: "contact_list", label: "Contact list", description: "People from an imported CSV" },
];

/** Where a contact-list audience comes from: a list picked from Contact lists, or a file uploaded in the wizard (2.6). */
export type ListSource = "saved" | "upload";

export interface AudienceChoice {
  /** For test ids: the kind, or "upload". */
  key: MarketingAudienceKind | "upload";
  kind: MarketingAudienceKind;
  listSource?: ListSource;
  label: string;
  description: string;
}

/** The wizard's five cards (2.6): both list cards send `kind: "contact_list"`. */
export const AUDIENCE_CHOICES: AudienceChoice[] = [
  { key: "candidates", kind: "candidates", label: "Candidates", description: "Job seekers with an account" },
  { key: "employers", kind: "employers", label: "Employers", description: "Hiring accounts on the employer app" },
  { key: "recruiters", kind: "recruiters", label: "Recruiters", description: "Recruiter accounts" },
  { key: "contact_list", kind: "contact_list", listSource: "saved", label: "Saved contact list", description: "People from a list on Contact lists" },
  { key: "upload", kind: "contact_list", listSource: "upload", label: "Upload a file", description: "Choose who gets it with your own Excel or CSV" },
];

/** The card for a draft's audience. */
export const audienceChoiceOf = (kind: MarketingAudienceKind, listSource: ListSource) =>
  AUDIENCE_CHOICES.find((c) => c.kind === kind && (kind !== "contact_list" || c.listSource === listSource)) ?? AUDIENCE_CHOICES[0];

export const audienceKindLabel = (kind: MarketingAudienceKind | string | undefined) =>
  AUDIENCE_KINDS.find((k) => k.kind === kind)?.label ?? String(kind ?? "—");

/** The radius chips (km). The API takes metres. */
export const RADIUS_KM = [50, 80, 100] as const;
export const DEFAULT_RADIUS_M = 50_000;

type FilterKey = keyof AudienceFilterOptions;
const COMMON: FilterKey[] = ["search", "dateRange", "lastActiveRange"];
const ALLOWED: Record<MarketingAudienceKind, FilterKey[]> = {
  candidates: [...COMMON, "location", "skills", "jobTitles", "subscriptionStatus"],
  recruiters: [...COMMON, "onboarded", "companyVerified"],
  employers: [...COMMON, "companyVerified", "source", "channel", "utmCampaign", "hasCompany", "posted"],
  contact_list: [],
};

export const filterAllowed = (kind: MarketingAudienceKind, key: FilterKey) => ALLOWED[kind].includes(key);

/**
 * Only the filters this kind takes, without empty values ('' strings, empty lists, "all",
 * a range with no end). Null when nothing is left: the API reads that as everyone.
 */
export function cleanFilters(
  kind: MarketingAudienceKind,
  value: AudienceFilterOptions | null | undefined
): AudienceFilterOptions | null {
  if (!value) return null;
  const out: Record<string, unknown> = {};
  for (const key of ALLOWED[kind]) {
    const v = value[key] as unknown;
    if (v === undefined || v === null) continue;
    if (typeof v === "string") {
      const t = v.trim();
      if (t && t !== "all") out[key] = t;
    } else if (Array.isArray(v)) {
      if (v.length) out[key] = v;
    } else if (key === "dateRange" || key === "lastActiveRange") {
      const r = v as { from?: string; to?: string };
      if (r.from || r.to) out[key] = { from: r.from ?? "", to: r.to ?? "" };
    } else if (key === "location") {
      const l = v as { lat: number; lng: number; radius?: number };
      if (Number.isFinite(l.lat) && Number.isFinite(l.lng)) {
        out[key] = { lat: l.lat, lng: l.lng, radius: l.radius ?? DEFAULT_RADIUS_M };
      }
    } else {
      out[key] = v;
    }
  }
  return Object.keys(out).length ? (out as AudienceFilterOptions) : null;
}

/** The request body for count, sample, create and update. */
export function audienceSpec(
  kind: MarketingAudienceKind,
  filters: AudienceFilterOptions | null | undefined,
  contactListId?: string | null
): AudienceSpec {
  if (kind === "contact_list") return { kind, contactListId: contactListId || undefined };
  return { kind, filters: cleanFilters(kind, filters) };
}

/** True when a contact-list audience has no list yet. */
export const audienceIncomplete = (spec: AudienceSpec) => spec.kind === "contact_list" && !spec.contactListId;

const range = (label: string, r?: { from?: string; to?: string }) => {
  if (!r || (!r.from && !r.to)) return null;
  if (r.from && r.to) return `${label} ${r.from} to ${r.to}`;
  return r.from ? `${label} from ${r.from}` : `${label} up to ${r.to}`;
};

const WORDS: Record<string, Record<string, string>> = {
  subscriptionStatus: { active: "Paid plan active", inactive: "No active plan" },
  onboarded: { true: "Onboarded", false: "Not onboarded" },
  companyVerified: { pending: "Company pending", verified: "Company verified", rejected: "Company rejected" },
  source: { ad_landing: "Signed up from an ad", dashboard: "Signed up on the dashboard", invite: "Invited by a recruiter" },
  channel: { meta_paid: "Meta ads", direct: "Direct", organic: "Organic" },
  hasCompany: { true: "Has a company", false: "No company yet" },
  posted: { true: "Posted a job", false: "Never posted" },
};

/** Short lines for the review: "Within 50 km of Kochi", "Skills: Sales, Excel". */
export function describeFilters(
  filters: AudienceFilterOptions | null | undefined,
  placeLabel?: string | null
): string[] {
  if (!filters) return [];
  const out: (string | null)[] = [];
  if (filters.search) out.push(`Matching "${filters.search}"`);
  if (filters.location) {
    const km = Math.round((filters.location.radius ?? DEFAULT_RADIUS_M) / 1000);
    out.push(`Within ${km} km of ${placeLabel || `${filters.location.lat.toFixed(3)}, ${filters.location.lng.toFixed(3)}`}`);
  }
  if (filters.skills?.length) out.push(`Skills: ${filters.skills.join(", ")}`);
  if (filters.jobTitles?.length) out.push(`Job titles: ${filters.jobTitles.join(", ")}`);
  out.push(range("Signed up", filters.dateRange));
  out.push(range("Last active", filters.lastActiveRange));
  for (const key of Object.keys(WORDS)) {
    const v = (filters as Record<string, unknown>)[key];
    if (typeof v === "string" && WORDS[key][v]) out.push(WORDS[key][v]);
  }
  if (filters.utmCampaign) out.push(`utm_campaign ${filters.utmCampaign}`);
  return out.filter((x): x is string => !!x);
}

/**
 * The utm_campaign the server will make: the name as a slug plus today's IST date
 * (campaign.service makeCampaignSlug). The server adds -2, -3 … if it is taken.
 */
export function slugPreview(name: string, at: Date = new Date()): string {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "campaign";
  const ist = new Date(at.getTime() + 330 * 60_000).toISOString().slice(0, 10).replace(/-/g, "");
  return `${base}-${ist}`;
}

export const NUMBER = new Intl.NumberFormat("en-IN");
export const formatCount = (n: number | null | undefined) => (typeof n === "number" ? NUMBER.format(n) : "—");

/** Above this many eligible people the admin types the campaign name (locked 39). */
export const CONFIRM_NAME_ABOVE = 5000;
