// Plain helpers for the marketing pages: error lines, sizes, preview widths, address lists.
import type { MarketingApiError } from "@/types/marketing";

const NUMBER = new Intl.NumberFormat("en-IN");

/** One line for a toast or a title. */
export function describeMarketingError(error: MarketingApiError): string {
  switch (error.code) {
    case "MARKETING_NOT_CONFIGURED":
      return "The SES sender isn't set up yet — see Overview.";
    case "DAILY_CAP_REACHED": {
      const cap = error.details?.cap;
      const sent = error.details?.sentToday;
      return typeof cap === "number"
        ? `Today's limit of ${NUMBER.format(cap)} marketing emails is reached (${NUMBER.format(sent ?? 0)} sent today). Test sends count toward it.`
        : error.message;
    }
    case "INVALID_DOCUMENT":
      return "The email design has problems to fix.";
    case "UNKNOWN_MERGE_TAG":
      return "The email uses a merge tag that isn't allowed.";
    case "TOO_MANY_VARIABLES":
      return `A template can have at most ${typeof error.details?.max === "number" ? error.details.max : 20} custom variables.`;
    case "TOO_MANY_SECTIONS":
      return "There are 200 saved sections, the most allowed. Delete one to save another.";
    default:
      return error.message;
  }
}

/**
 * The line plus what the server listed: INVALID_DOCUMENT's `details.issues`,
 * VALIDATION_ERROR's `details` and UNKNOWN_MERGE_TAG's `details.tags` (at most three).
 */
export function describeMarketingErrorWithDetails(error: MarketingApiError): string {
  const line = describeMarketingError(error);
  const d = error.details;
  const items: string[] = [];
  const issues = Array.isArray(d?.issues) ? d.issues : Array.isArray(d) ? d : [];
  for (const i of issues) if (typeof i?.message === "string") items.push(i.message);
  if (Array.isArray(d?.tags)) items.push(`Not allowed: ${d.tags.map((t: unknown) => `{{${String(t)}}}`).join(", ")}`);
  if (!items.length) return line;
  const shown = items.slice(0, 3).join(" ");
  return `${line} ${shown}${items.length > 3 ? ` (and ${items.length - 3} more)` : ""}`;
}

export type PreviewDevice = "desktop" | "phone";
/** The preview frame widths: a 600 px email column, a 375 px phone. */
export const DEVICE_WIDTH: Record<PreviewDevice, number> = { desktop: 600, phone: 375 };

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
}

/** The addresses typed, split on commas, semicolons, spaces or lines, without repeats. */
export function parseAddresses(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const v = raw.trim();
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    out.push(v);
  }
  return out;
}

/** JSON with sorted keys, so the same draft always compares equal. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Field errors from a 400 VALIDATION_ERROR (details: [{ path, message }]). */
export function fieldErrorsOf(error: MarketingApiError | null): Record<string, string> {
  if (!error || error.code !== "VALIDATION_ERROR" || !Array.isArray(error.details)) return {};
  const out: Record<string, string> = {};
  for (const d of error.details) if (d?.path && !out[d.path]) out[d.path] = d.message;
  return out;
}
