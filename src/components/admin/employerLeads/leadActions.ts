// Meta employer leads 2.1: which row actions a lead allows, and where its company opens.
// Kept out of the components so React fast refresh works (and out of
// employerLeadsFormat.ts, which runs under plain node --test without the @ alias).
import type { AdLeadItem } from "@/types/employerAdLeads";
import { PATHS } from "@/routes/paths";

export const companyHref = (companyId: string) =>
  `${PATHS.ADMIN.HIRING.COMPANIES}?tab=all&open=${encodeURIComponent(companyId)}`;

/** Release to desk: taken and still open (not closed, not handed over). */
export const canRelease = (l: Pick<AdLeadItem, "status" | "stage">) => l.status === "taken" && l.stage === "open";
/** Remove: until an account exists. */
export const canRemove = (l: Pick<AdLeadItem, "status">) => l.status === "on_desk" || l.status === "taken";
