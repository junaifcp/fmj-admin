// FitMyJob addition (docs/email-marketing-ses 2.7, locked 48): the brand kit as the API
// answers it (GET /admin/marketing/brand-kit, backend 1.7), its defaults, and the colour
// maths the starters and the Brand kit page share. No UI code.

export const BRAND_FONT_FAMILIES = [
  "MODERN_SANS",
  "BOOK_SANS",
  "ORGANIC_SANS",
  "GEOMETRIC_SANS",
  "HEAVY_SANS",
  "ROUNDED_SANS",
  "MODERN_SERIF",
  "BOOK_SERIF",
  "MONOSPACE",
] as const;
export type BrandFontFamily = (typeof BRAND_FONT_FAMILIES)[number];

export const BRAND_BUTTON_STYLES = ["rectangle", "rounded", "pill"] as const;
export type BrandButtonStyle = (typeof BRAND_BUTTON_STYLES)[number];

export const BRAND_SOCIAL_NETWORKS = ["facebook", "instagram", "linkedin", "youtube", "x", "whatsapp"] as const;
export type BrandSocialNetwork = (typeof BRAND_SOCIAL_NETWORKS)[number];

export const SOCIAL_LABELS: Record<BrandSocialNetwork, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  x: "X",
  whatsapp: "WhatsApp",
};

export const BRAND_COLOR_KEYS = ["primary", "accent", "text", "muted", "backdrop", "canvas"] as const;
export type BrandColorKey = (typeof BRAND_COLOR_KEYS)[number];

export interface BrandSocial {
  network: BrandSocialNetwork;
  url: string;
  /** A 96 px PNG on the CDN, or "" (the email shows a text link). */
  iconUrl: string;
}

/** What PUT /brand-kit takes. */
export interface BrandKitFields {
  logo: { url: string; width: number; alt: string };
  colors: Record<BrandColorKey, string>;
  fontFamily: BrandFontFamily;
  buttonStyle: BrandButtonStyle;
  websiteUrl: string;
  socials: BrandSocial[];
  signOff: string;
}

/** GET /brand-kit: the saved kit, or the defaults with `saved: false`. */
export interface BrandKit extends BrandKitFields {
  saved: boolean;
  updatedAt: string | null;
  updatedByName: string | null;
}

export const LOGO_WIDTH_MIN = 40;
export const LOGO_WIDTH_MAX = 300;
export const SIGN_OFF_MAX = 200;

/** The backend's defaults (1.7): the auth mail's logo and colours. */
export const DEFAULT_BRAND: BrandKit = {
  logo: { url: "https://app.fitmyjob.com/images/android-chrome-192x192.png", width: 64, alt: "FitMyJob" },
  colors: {
    primary: "#051E3A",
    accent: "#FECA1E",
    text: "#0B1F35",
    muted: "#64748B",
    backdrop: "#F5F7FA",
    canvas: "#FFFFFF",
  },
  fontFamily: "MODERN_SANS",
  buttonStyle: "rounded",
  websiteUrl: "https://fitmyjob.com",
  socials: [],
  signOff: "Team FitMyJob",
  saved: false,
  updatedAt: null,
  updatedByName: null,
};

/** Only the fields PUT /brand-kit takes, in a fixed order (for dirty checks). */
export function brandFieldsOf(kit: BrandKitFields): BrandKitFields {
  return {
    logo: { url: kit.logo.url, width: kit.logo.width, alt: kit.logo.alt },
    colors: {
      primary: kit.colors.primary,
      accent: kit.colors.accent,
      text: kit.colors.text,
      muted: kit.colors.muted,
      backdrop: kit.colors.backdrop,
      canvas: kit.colors.canvas,
    },
    fontFamily: kit.fontFamily,
    buttonStyle: kit.buttonStyle,
    websiteUrl: kit.websiteUrl,
    socials: kit.socials.map(({ network, url, iconUrl }) => ({ network, url, iconUrl: iconUrl ?? "" })),
    signOff: kit.signOff,
  };
}

// ---------- colour maths (WCAG 2.1) ----------

export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of `#RRGGBB` (0 black … 1 white); a bad value counts as black. */
export function luminance(hex: string): number {
  if (!HEX_COLOR.test(hex)) return 0;
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio, 1 … 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `preferred` when it reads on `background` (≥ `min`), else white or near-black, whichever reads better. */
export function readableOn(background: string, preferred: string, min = 4.5): string {
  if (contrastRatio(preferred, background) >= min) return preferred;
  return contrastRatio("#FFFFFF", background) >= contrastRatio("#111827", background) ? "#FFFFFF" : "#111827";
}

/** Mix `hex` with white: amount 0 is the colour, 1 is white. Used for soft tints. */
export function tint(hex: string, amount: number): string {
  if (!HEX_COLOR.test(hex)) return "#FFFFFF";
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const out = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
