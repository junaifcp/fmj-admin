// Helpers for the campaign wizard (docs/email-marketing-ses 2.3, 2.6): the draft as the
// page holds it, what is saved per campaign in this browser, the column warnings, a
// contact's preview values and the send-time estimate.
import type {
  AudienceFilterOptions,
  MarketingAudienceKind,
  MarketingCampaign,
  MarketingCampaignInput,
  MarketingContact,
  MarketingOverview,
  PreviewVars,
  TemplateColumn,
} from "@/types/marketing";
import { audienceIncomplete, audienceSpec, formatCount, type ListSource } from "./audience";
import { MAX_CUSTOM_VARIABLES, isValidVariableName } from "./mergeTags";
import { stableStringify } from "./marketingText";

export const WIZARD_STEPS = ["Details", "Audience", "Review", "Send"] as const;
export type WizardStep = 0 | 1 | 2 | 3;
export const clampStep = (n: unknown): WizardStep =>
  (typeof n === "number" && n >= 0 && n <= 3 ? Math.floor(n) : 0) as WizardStep;

/** Field limits from the API (validation/marketing.schemas.ts). */
export const CAMPAIGN_NAME_MAX = 120;
export const CAMPAIGN_SUBJECT_MAX = 200;
export const CAMPAIGN_PREHEADER_MAX = 200;

export interface CampaignDraft {
  name: string;
  templateId: string | null;
  subject: string;
  preheader: string;
  kind: MarketingAudienceKind;
  filters: AudienceFilterOptions;
  contactListId: string | null;
  /** Which card a contact-list audience came from (2.6). Never sent: the API sees a list. */
  listSource: ListSource;
}

export const EMPTY_DRAFT: CampaignDraft = {
  name: "",
  templateId: null,
  subject: "",
  preheader: "",
  kind: "candidates",
  filters: {},
  contactListId: null,
  listSource: "saved",
};

export function draftOfCampaign(c: MarketingCampaign): CampaignDraft {
  return {
    name: c.name ?? "",
    templateId: c.templateId ? String(c.templateId) : null,
    subject: c.subject ?? "",
    preheader: c.preheader ?? "",
    kind: c.audience?.kind ?? "candidates",
    filters: (c.audience?.filters as AudienceFilterOptions | null) ?? {},
    contactListId: c.audience?.contactListId ? String(c.audience.contactListId) : null,
    listSource: "saved",
  };
}

export const draftAudience = (d: CampaignDraft) => audienceSpec(d.kind, d.filters, d.contactListId);

/** The draft as the server would store it, for "is anything unsaved?". */
export const draftSnapshot = (d: CampaignDraft) =>
  stableStringify({
    name: d.name.trim(),
    templateId: d.templateId,
    subject: d.subject.trim(),
    preheader: d.preheader.trim(),
    audience: draftAudience(d),
  });

/**
 * What changed against the saved campaign. A scheduled campaign keeps its template and
 * audience (the API answers 409 NOT_EDITABLE), so those are only sent for a draft. A
 * contact-list audience with no list yet (the card picked, the file not saved) isn't
 * sent: the API refuses it, and the Audience step asks for the list before going on.
 */
export function campaignPatch(d: CampaignDraft, c: MarketingCampaign): Partial<MarketingCampaignInput> {
  const saved = draftOfCampaign(c);
  const patch: Partial<MarketingCampaignInput> = {};
  if (d.name.trim() !== saved.name) patch.name = d.name.trim();
  if (d.subject.trim() !== saved.subject) patch.subject = d.subject.trim();
  if (d.preheader.trim() !== saved.preheader) patch.preheader = d.preheader.trim();
  if (c.status === "draft") {
    if (d.templateId && d.templateId !== saved.templateId) patch.templateId = d.templateId;
    const next = draftAudience(d);
    if (!audienceIncomplete(next) && stableStringify(next) !== stableStringify(draftAudience(saved))) patch.audience = next;
  }
  return patch;
}

/** What the review's two ticks were given for: ticking again is needed when it changes. */
export const reviewFingerprint = (d: CampaignDraft) =>
  stableStringify({ t: d.templateId, s: d.subject.trim(), p: d.preheader.trim(), a: draftAudience(d) });

// ---------- remembered per campaign, in this browser ----------

export interface WizardMemory {
  /** The furthest step reached; the wizard opens there. */
  reached: WizardStep;
  ticks?: { subject: boolean; test: boolean; for: string };
  /** The place name for a location filter; the API keeps only lat, lng and radius. */
  placeLabel?: string | null;
  /** The contact-list card last picked (2.6); unset for a users audience. */
  listSource?: ListSource | null;
  /** The list saved from an uploaded file, and that file's name (2.6). The file itself isn't kept. */
  upload?: { listId: string; fileName: string } | null;
}

/**
 * The draft as the admin left it in this browser (2.6): "Upload a file" stays picked
 * after a reload, with the list saved from the file, or an empty panel when nothing was
 * saved. A list the campaign has on the server that isn't the uploaded one wins.
 */
export function restoreListChoice(d: CampaignDraft, memory: WizardMemory | null): CampaignDraft {
  if (memory?.listSource !== "upload") return d;
  const uploadedId = memory.upload?.listId ?? null;
  if (d.kind === "contact_list" && d.contactListId) {
    return d.contactListId === uploadedId ? { ...d, listSource: "upload" } : d;
  }
  return { ...d, kind: "contact_list", contactListId: uploadedId, listSource: "upload" };
}

const memoryKey = (id: string) => `fmj-admin.marketing.campaign-wizard.${id}`;

export function readWizardMemory(id: string): WizardMemory | null {
  try {
    const raw = window.localStorage.getItem(memoryKey(id));
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? { ...v, reached: clampStep(v.reached) } : null;
  } catch {
    return null;
  }
}

export function writeWizardMemory(id: string, patch: Partial<WizardMemory>): void {
  try {
    const next = { ...(readWizardMemory(id) ?? { reached: 0 }), ...patch };
    window.localStorage.setItem(memoryKey(id), JSON.stringify(next));
  } catch {
    // Private mode or a full store: the wizard still works, it just opens at Details.
  }
}

export function forgetWizardMemory(id: string): void {
  try {
    window.localStorage.removeItem(memoryKey(id));
  } catch {
    // ignore
  }
}

// ---------- columns and recipients (2.6) ----------

/**
 * The template's upload columns a list lacks (`email` aside): every email uses the
 * fallback there, or nothing. A list saved before 1.6 has no `columns`; its names are
 * unknown then, so only the custom variables count as missing.
 */
export function missingListColumns(template: TemplateColumn[], listColumns: string[]): TemplateColumn[] {
  const have = new Set(listColumns);
  const unknownNames = listColumns.length === 0;
  return template.filter(
    (c) => c.name !== "email" && !have.has(c.name) && !(unknownNames && (c.name === "firstName" || c.name === "lastName"))
  );
}

/**
 * A contact's values for /render and /test-send: its own name and address (an empty name
 * shows the fallback, not the admin's), and its custom values.
 */
export function contactPreviewVars(c: Pick<MarketingContact, "email" | "firstName" | "lastName" | "fields">): PreviewVars {
  const custom = Object.entries(c.fields ?? {})
    .filter(([name, value]) => typeof value === "string" && isValidVariableName(name))
    .slice(0, MAX_CUSTOM_VARIABLES)
    .map(([name, value]) => [name, value.slice(0, 500)]);
  return { ...Object.fromEntries(custom), firstName: c.firstName ?? "", lastName: c.lastName ?? "", email: c.email };
}

// ---------- how long it takes ----------

function duration(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes <= 1) return "About a minute";
  if (minutes < 60) return `About ${minutes} minutes`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = `${h} hour${h === 1 ? "" : "s"}`;
  return m ? `About ${hours} ${m} min` : `About ${hours}`;
}

export interface SendEstimate {
  /** "About 2 days, 40,000 per day" or "About 25 minutes". */
  headline: string;
  detail: string;
  days: number;
}

/**
 * If it were sent now: eligible ÷ the send rate, or, above what today's cap still allows,
 * the number of days at the daily cap (the rest waits for the next IST day).
 */
export function estimateSend(eligible: number, today: MarketingOverview["today"]): SendEstimate {
  const { cap, ratePerSec } = today;
  const sentToday = today.sent ?? 0;
  const left = Math.max(0, cap - sentToday);
  const unknown = today.sent === null ? " Today's count is unknown, so this assumes none sent yet." : "";
  if (eligible > left && cap > 0) {
    const days = left > 0 ? 1 + Math.ceil((eligible - left) / cap) : Math.ceil(eligible / cap);
    return {
      headline: `About ${days} day${days === 1 ? "" : "s"}, ${formatCount(cap)} per day`,
      detail:
        (left > 0
          ? `${formatCount(left)} can go today (${formatCount(sentToday)} of the daily ${formatCount(cap)} already sent); the rest goes out on the following days.`
          : `Today's ${formatCount(cap)} are used up, so it starts tomorrow (IST).`) + unknown,
      days,
    };
  }
  const rate = ratePerSec > 0 ? ratePerSec : 1;
  return {
    headline: duration(eligible / rate),
    detail: `At ${formatCount(ratePerSec)} emails a second.${unknown}`,
    days: eligible > 0 ? 1 : 0,
  };
}
