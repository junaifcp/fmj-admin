// Release requests (owner 2026-12-19, CRM locked 87): how Hiring → Release requests words a
// row. A recruiter asks to release a company or a taken ad lead; the admin accepts (Job
// desk), declines (note for the recruiter) or reassigns. Pure, so it runs under `node --test`.

export interface ReleaseRowInput {
  kind: "company" | "ad_lead";
  status: "pending" | "accepted" | "declined" | "reassigned" | "cancelled" | "void";
  recruiter: { name: string };
  effects: {
    jobsBack: number;
    paidJobs: number;
    openInvoice: { number: string; totalPaise: number } | null;
  } | null;
  decidedBy: { name: string } | null;
  decisionNote: string | null;
  reassignedTo: { name: string } | null;
}

export const releaseKeys = {
  all: ["admin-crm", "release-requests"] as const,
  list: (tab: string, page: number) => ["admin-crm", "release-requests", tab, page] as const,
  count: ["admin-crm", "release-requests", "count"] as const,
};

/** The decline note's bounds (backend checkReleaseText). */
export const DECLINE_NOTE_MIN = 3;
export const DECLINE_NOTE_MAX = 500;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "₹4,999" from paise (whole rupees, Indian grouping). */
export function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/** The tag before the name. */
export const kindLabel = (kind: ReleaseRowInput["kind"]) => (kind === "ad_lead" ? "Ad lead" : "Company");

/** What Accept does, line by line (pending rows). */
export function acceptEffects(row: ReleaseRowInput): string[] {
  if (row.kind === "ad_lead") return ["The lead goes back on the Job desk with its steps and history."];
  const e = row.effects;
  if (!e) return [];
  const lines = [
    e.jobsBack > 0 ? `${plural(e.jobsBack, "open job")} back on the Job desk` : "No open jobs to send back",
  ];
  if (e.paidJobs > 0) {
    lines.push(`${plural(e.paidJobs, "paid job")} ${e.paidJobs === 1 ? "stays" : "stay"} with ${row.recruiter.name}`);
  }
  if (e.openInvoice) lines.push(`Invoice ${e.openInvoice.number} · ${rupees(e.openInvoice.totalPaise)} will be cancelled`);
  return lines;
}

/** Done rows: "Accepted by Ada", "Declined by Ada", "Reassigned to Arun by Ada", … */
export function outcomeText(row: ReleaseRowInput): string {
  const by = row.decidedBy?.name;
  switch (row.status) {
    case "accepted":
      return by ? `Released by ${by}` : "Released";
    case "declined":
      return by ? `Declined by ${by}` : "Declined";
    case "reassigned": {
      const to = row.reassignedTo?.name ? ` to ${row.reassignedTo.name}` : "";
      return `Reassigned${to}${by ? ` by ${by}` : ""}`;
    }
    case "cancelled":
      return `Cancelled by ${row.recruiter.name}`;
    case "void":
      return "Closed: released or moved another way";
    default:
      return "Waiting";
  }
}

/** The confirm sheet's description for Accept. */
export function acceptDescription(row: ReleaseRowInput & { target: { name: string } }): string {
  const lines = acceptEffects(row);
  const head =
    row.kind === "ad_lead"
      ? `${row.recruiter.name} stops holding this lead.`
      : `${row.recruiter.name} stops holding ${row.target.name}; the lead is archived and its follow-up closes.`;
  return [head, ...lines.map((l) => `${l}.`)].join(" ");
}
