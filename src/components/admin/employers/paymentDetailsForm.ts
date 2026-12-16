// Recruiter CRM locked 82 (owner 2026-12-15): the CRM payment details form. FitMyJob's
// bank account and UPI ID go on every recruiter invoice (PDF + message). These rules
// mirror the backend services/recruiter/crm/paymentDetails.ts checkPaymentDetails:
// change both together. Pure, so node:test runs it without a browser.
import type { CrmPaymentDetails } from "@/types/employerAdmin";

export type PayToField = "accountName" | "bankName" | "accountNumber" | "ifsc" | "upiId";
export type PayToForm = Record<PayToField, string>;

export const PAY_TO_FIELDS: readonly PayToField[] = ["accountName", "bankName", "accountNumber", "ifsc", "upiId"];
const BANK_FIELDS: readonly PayToField[] = ["accountName", "bankName", "accountNumber", "ifsc"];

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;
export const ACCOUNT_NUMBER_RE = /^[0-9]{6,20}$/;

export const QR_MAX_BYTES = 2 * 1024 * 1024;
export const QR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const QR_TYPE_MESSAGE = "Use a JPEG, PNG or WebP image up to 2 MB.";

export const MESSAGES = {
  long: "Use up to 120 characters.",
  accountNumber: "Enter the account number (6 to 20 digits).",
  ifsc: "Enter a valid IFSC, like SBIN0001234.",
  upiId: "Enter a valid UPI ID, like fitmyjob@okaxis.",
  bankPartial: "Fill in all the bank details, or clear them.",
} as const;

export const emptyPayToForm = (): PayToForm => ({
  accountName: "",
  bankName: "",
  accountNumber: "",
  ifsc: "",
  upiId: "",
});

export function toPayToForm(d: CrmPaymentDetails | null | undefined): PayToForm {
  const f = emptyPayToForm();
  if (!d) return f;
  for (const k of PAY_TO_FIELDS) f[k] = d[k] ?? "";
  return f;
}

/** What the backend stores: trimmed, account number without spaces, IFSC upper case. */
export function tidyPayToForm(f: PayToForm): PayToForm {
  return {
    accountName: f.accountName.trim(),
    bankName: f.bankName.trim(),
    accountNumber: f.accountNumber.replace(/\s+/g, ""),
    ifsc: f.ifsc.trim().toUpperCase(),
    upiId: f.upiId.trim(),
  };
}

/** The first problem, with the words the backend uses; null when the form can be saved. */
export function checkPayToForm(raw: PayToForm): { field: PayToField; message: string } | null {
  const f = tidyPayToForm(raw);
  if (f.accountName.length > 120) return { field: "accountName", message: MESSAGES.long };
  if (f.bankName.length > 120) return { field: "bankName", message: MESSAGES.long };
  if (f.accountNumber && !ACCOUNT_NUMBER_RE.test(f.accountNumber)) {
    return { field: "accountNumber", message: MESSAGES.accountNumber };
  }
  if (f.ifsc && !IFSC_RE.test(f.ifsc)) return { field: "ifsc", message: MESSAGES.ifsc };
  if (f.upiId && !UPI_RE.test(f.upiId)) return { field: "upiId", message: MESSAGES.upiId };
  const filled = BANK_FIELDS.filter((k) => f[k]);
  if (filled.length && filled.length < BANK_FIELDS.length) {
    const missing = BANK_FIELDS.find((k) => !f[k])!;
    return { field: missing, message: MESSAGES.bankPartial };
  }
  return null;
}

/** A full bank account or a UPI ID: recruiters can create invoices. */
export function payToReady(raw: PayToForm): boolean {
  const f = tidyPayToForm(raw);
  return BANK_FIELDS.every((k) => !!f[k]) || !!f.upiId;
}

/** The PUT body: empty fields are sent as null, which clears them. */
export function payToBody(raw: PayToForm): Record<PayToField, string | null> {
  const f = tidyPayToForm(raw);
  const body = {} as Record<PayToField, string | null>;
  for (const k of PAY_TO_FIELDS) body[k] = f[k] || null;
  return body;
}

export function payToDirty(form: PayToForm, saved: CrmPaymentDetails | null | undefined): boolean {
  const a = tidyPayToForm(form);
  const b = tidyPayToForm(toPayToForm(saved));
  return PAY_TO_FIELDS.some((k) => a[k] !== b[k]);
}

/** null when the file can be sent; the type is checked again from the bytes on the server. */
export function checkQrFile(file: { type: string; size: number }): string | null {
  if (!(QR_TYPES as readonly string[]).includes(file.type) || file.size <= 0 || file.size > QR_MAX_BYTES) {
    return QR_TYPE_MESSAGE;
  }
  return null;
}

/** The backend's ValidationError names the field in error.details.field. */
export function serverField(e: unknown): PayToField | null {
  const field = (e as { original?: { response?: { data?: { error?: { details?: { field?: unknown } } } } } })
    ?.original?.response?.data?.error?.details?.field;
  return typeof field === "string" && (PAY_TO_FIELDS as readonly string[]).includes(field)
    ? (field as PayToField)
    : null;
}
