// Employer admin 10.2: labels and rupee/paise helpers for Paid Services.
import type { AdminPaymentMethod, EmployerPaymentRow, PaidPlan, PaymentMethod } from "@/types/employerAdmin";

export const PAID_PLAN_LABELS: Record<PaidPlan, string> = {
  smart_hire: "Smart Hire",
  hire_assist: "Hire Assist",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  bank: "Bank transfer",
  cash: "Cash",
  card: "Card",
  other: "Other",
  // Older CRM rows only: the Cashfree payment link was retired on 2026-12-15 (locked 82).
  payment_link: "Payment link",
};

/** The methods an admin can record by hand (the backend refuses "payment_link"). */
export const ADMIN_PAYMENT_METHODS: readonly AdminPaymentMethod[] = ["upi", "bank", "cash", "card", "other"];

/** The Method filter: every method still in use (no "Payment link" since locked 82). */
export const FILTER_PAYMENT_METHODS: readonly AdminPaymentMethod[] = ADMIN_PAYMENT_METHODS;

/** Summary channel for payments with no employer (backend POSTING_COMPANY_CHANNEL, locked 53). */
export const POSTING_COMPANY_CHANNEL = "posting_company";

/**
 * A revenue channel's label: the employer's first touch (`labels`), "Posting company"
 * for a recruiter's posting company (no employer), "Not recorded" for unknown.
 */
export function paymentChannelLabel(channel: string, labels: Record<string, string>): string {
  if (channel === POSTING_COMPANY_CHANNEL) return "Posting company (recruiter)";
  return labels[channel] ?? (channel === "unknown" ? "Not recorded" : channel);
}

/** Locked 53: "Posting company · Sea View Resort" when the payment has no employer; else null. */
export function postingCompanyLine(
  p: Pick<EmployerPaymentRow, "employer" | "postingCompany" | "company" | "job">,
): string | null {
  if (p.employer || !p.postingCompany) return null;
  const name = p.company?.name ?? p.job?.company ?? null;
  return name ? `Posting company · ${name}` : "Posting company";
}

/**
 * "Admin" (Record payment), or "Recruiter invoice · INV-0001" for a CRM invoice the
 * recruiter marked paid (locked 82; older rows were paid by a payment link).
 */
export function paymentSourceLabel(p: Pick<EmployerPaymentRow, "source" | "invoiceNumber">): string {
  if (p.source !== "crm_invoice") return "Admin";
  return p.invoiceNumber ? `Recruiter invoice · ${p.invoiceNumber}` : "Recruiter invoice";
}

/** ₹1,999 style; whole rupees unless there are paise. */
export const formatRupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** "1999" or "1,999.50" → paise; null when not a valid positive amount. */
export function rupeesToPaise(input: string): number | null {
  const clean = input.replace(/[,₹\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const paise = Math.round(Number(clean) * 100);
  return paise > 0 ? paise : null;
}

/** 199900 → "1999" (or "1999.5" when there are paise). */
export const paiseToRupeesInput = (paise: number) => String(paise / 100);
