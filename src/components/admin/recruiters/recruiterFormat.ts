// Recruiter admin 5.2: formatting helpers shared by the recruiter pages.

export const MIN_REASON = 5;

/**
 * Recruiter CRM locked 53: the CRM owner is the recruiter who created the company (a
 * posting company, claim source "own"). A Job desk claim is always on an employer's
 * company, so owner = CRM owner only for own claims. The admin can't reassign or
 * release these (the API answers 409).
 */
export function isOwnCrmClaim(row: { ownerId?: string | null; crmOwner?: { recruiterUserId: string } | null }): boolean {
  return !!row.crmOwner && !!row.ownerId && String(row.ownerId) === String(row.crmOwner.recruiterUserId);
}

export const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

export const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const personName = (p?: { firstName?: string; lastName?: string; email?: string } | null) =>
  p ? [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "—" : "—";
