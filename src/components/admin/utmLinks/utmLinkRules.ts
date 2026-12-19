// Management → UTM links (owner 2026-12-19): tagged candidate-app links for
// organic video posts, so GA4 and Candidate.acquisition show which post brought
// each visit and sign-up. Pure, so it runs under `node --test`.
//
// utm_medium is always "social". The paid-ad rule (backend src/utils/acquisition.ts,
// candidate-frontend src/analytics/adUtm.ts) counts Facebook/Instagram as an ad
// only with utm_medium paid/cpc or no medium, so these links stay organic.

export const CANDIDATE_APP_URL = "https://app.fitmyjob.com";

export const UTM_MEDIUM = "social";

export interface UtmProduct {
  id: string;
  label: string;
  /** Candidate-app page the link opens. Signed-out visitors sign in and come back to it. */
  path: string;
  /** utm_campaign */
  campaign: string;
}

export const UTM_PRODUCTS: UtmProduct[] = [
  { id: "cv_builder", label: "CV builder", path: "/dashboard", campaign: "cv_builder" },
  // Public page (no sign-in wall). Its leads also store these tags (Lead.utm*, landingPath).
  { id: "resume_landing", label: "Resume landing page", path: "/resume-landing", campaign: "resume_landing" },
  { id: "cover_letter", label: "Cover letter builder", path: "/cover-letters", campaign: "cover_letter" },
  { id: "jobs", label: "Jobs", path: "/jobs", campaign: "jobs" },
  { id: "app", label: "App home", path: "/", campaign: "app" },
];

export interface UtmPlatform {
  id: string;
  label: string;
  /** utm_source */
  source: string;
}

export const UTM_PLATFORMS: UtmPlatform[] = [
  { id: "instagram", label: "Instagram", source: "instagram" },
  { id: "youtube", label: "YouTube", source: "youtube" },
  { id: "facebook", label: "Facebook", source: "facebook" },
  { id: "whatsapp", label: "WhatsApp", source: "whatsapp" },
];

const TOPIC_MAX = 40;

/** "ATS tips!" → "ats_tips". Only a–z, 0–9 and single underscores; at most 40 characters. */
export function topicSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, TOPIC_MAX)
    .replace(/_+$/, "");
}

/** The browser's local date as YYYY-MM-DD (what a date input holds). */
export function localDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * utm_content for one video: "20261219_ats_tips". "" while the topic has no
 * letters or numbers; the date part is left out when the date isn't YYYY-MM-DD.
 */
export function contentTag(dateIso: string, topic: string): string {
  const slug = topicSlug(topic);
  if (!slug) return "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dateIso) ? dateIso.replace(/-/g, "") : "";
  return day ? `${day}_${slug}` : slug;
}

export function buildUtmUrl(product: UtmProduct, platform: UtmPlatform, content: string): string {
  const params = new URLSearchParams();
  params.set("utm_source", platform.source);
  params.set("utm_medium", UTM_MEDIUM);
  params.set("utm_campaign", product.campaign);
  if (content) params.set("utm_content", content);
  return `${CANDIDATE_APP_URL}${product.path}?${params.toString()}`;
}
