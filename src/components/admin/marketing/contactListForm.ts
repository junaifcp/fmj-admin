// The consent record of a new contact list (docs/email-marketing-ses locked 5 and 23):
// limits, the attestation and the checks, shared by the Import list dialog (2.5) and the
// wizard's Upload a file panel (2.6). No UI code.
import type { ContactListFields, MarketingApiError } from "@/types/marketing";
import { istToday } from "@/utils/ist";
import { fieldErrorsOf } from "./marketingText";

export const LIST_NAME_MAX = 120;
export const LIST_SOURCE_MAX = 200;
export const LIST_NOTE_MAX = 1000;
export const ATTESTATION = "These people asked to hear from FitMyJob. This is not a bought or scraped list.";

export const EMPTY_LIST_FIELDS: ContactListFields = { name: "", source: "", consentNote: "", consentAt: "" };
export type ListFieldKey = keyof ContactListFields | "attest";
export type ListFieldErrors = Partial<Record<ListFieldKey, string>>;

/** "kochi_job-fair.csv" → "kochi job fair". */
export const nameFromFile = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LIST_NAME_MAX);

/** The same rules as the server (validation/marketing.schemas.ts), checked before sending. */
export function checkListFields(f: ContactListFields, attest: boolean): ListFieldErrors {
  const out: ListFieldErrors = {};
  if (!f.name.trim()) out.name = "Add a name";
  if (!f.source.trim()) out.source = "Say where these people came from";
  if (!f.consentNote.trim()) out.consentNote = "Say how they agreed to hear from FitMyJob";
  if (!f.consentAt) out.consentAt = "Say when they agreed";
  else if (f.consentAt > istToday()) out.consentAt = "The date is in the future";
  if (!attest) out.attest = "Confirm that these people asked to hear from FitMyJob";
  return out;
}

/** Field errors from a refused save: CONSENT_REQUIRED (details.issues) or VALIDATION_ERROR. */
export function serverListFieldErrors(error: MarketingApiError | null): ListFieldErrors {
  if (!error) return {};
  if (error.code === "CONSENT_REQUIRED" && Array.isArray(error.details?.issues)) {
    const out: ListFieldErrors = {};
    for (const i of error.details.issues) if (i?.path && !out[i.path as ListFieldKey]) out[i.path as ListFieldKey] = i.message;
    return out;
  }
  return fieldErrorsOf(error);
}

/** A refused save that isn't about one field (BAD_CSV, TOO_MANY_ROWS…): shown above the buttons. */
export function listSaveNotice(error: MarketingApiError | null): MarketingApiError | null {
  if (!error || error.code === "CONSENT_REQUIRED") return null;
  if (error.code === "VALIDATION_ERROR" && Object.keys(fieldErrorsOf(error)).length) return null;
  return error;
}
