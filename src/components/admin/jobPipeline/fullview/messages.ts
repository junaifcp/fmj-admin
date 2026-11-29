// Admin job pipeline 3.3: ported from employer-frontend/src/components/fullview/messages.ts; only imports changed.
// Candidate full view 10.2: the WhatsApp texts the full view prefills (hello,
// "Ask for proof", "Ask about this break"). Sent from the hirer's own phone via
// lib/whatsapp.ts; nothing goes through the backend. Pure (node:test).
import { whatsappHref } from "../whatsapp";
import type { FullTimelineEntry, PickFullView } from "@/types/jobPipelineFullView";
import { monthText } from "./labels";

/** Who is writing, about which job. */
export interface AskContext {
  firstName: string;
  /** The hirer's company; "" when unknown. */
  company: string;
  jobTitle: string;
}

/** Their WhatsApp: a separate number when they gave one, else the phone. Null = none. */
export function whatsappTarget(
  v: Pick<PickFullView, "whatsapp" | "phone" | "dialCode">,
): { dialCode: string | null; number: string } | null {
  const wa = v.whatsapp;
  if (wa && wa.sameAsPhone === false && (wa.number ?? "").replace(/\D/g, "")) {
    return { dialCode: wa.dialCode ?? v.dialCode, number: wa.number as string };
  }
  if ((v.phone ?? "").replace(/\D/g, "")) {
    return { dialCode: v.dialCode, number: v.phone as string };
  }
  return null;
}

/** "Hi Shameer, this is Al Noor Traders about the Senior Accountant role." */
function intro(c: AskContext): string {
  const hi = `Hi ${c.firstName.trim() || "there"}`;
  const about = c.jobTitle.trim()
    ? `about the ${c.jobTitle.trim()} role`
    : "about your profile";
  return c.company.trim()
    ? `${hi}, this is ${c.company.trim()} ${about}.`
    : `${hi}, this is ${about}.`;
}

export const helloMessage = (c: AskContext) =>
  `${intro(c)} Is this a good time to talk?`;

/** A polite request for proof of one job, course or degree. */
export function askProofMessage(e: FullTimelineEntry, c: AskContext): string {
  const at = e.org ? ` at ${e.org}` : "";
  const from = e.org ? ` from ${e.org}` : "";
  if (e.kind === "work")
    return `${intro(c)} Could you share an offer or relieving letter for your ${e.title} job${at}?`;
  if (e.kind === "course")
    return `${intro(c)} Could you share the certificate for the ${e.title} course${from}?`;
  return `${intro(c)} Could you share your ${e.title} certificate or marksheet${from}?`;
}

/** "…Could you tell us a little about your career break from Aug 2024 to Aug 2025?" */
export function askBreakMessage(e: FullTimelineEntry, c: AskContext): string {
  const to = e.end ? monthText(e.end) : "now";
  return `${intro(c)} Could you tell us a little about your career break from ${monthText(e.start)} to ${to}?`;
}

/** A WhatsApp link with the text, or null without a number (the link is hidden). */
export function askHref(
  v: Pick<PickFullView, "whatsapp" | "phone" | "dialCode">,
  text: string,
): string | null {
  const t = whatsappTarget(v);
  return t ? whatsappHref(t.dialCode, t.number, text) : null;
}

/**
 * Interview questions 3.1: the ticked questions for Copy and WhatsApp (to the
 * hirer's own chat), renumbered 1..n, each with its "Listen for" line.
 */
export function interviewShareText(
  v: Pick<PickFullView, "firstName" | "job">,
  questions: { text: string; listenFor: string }[],
  asked: boolean[],
): string {
  const who = v.firstName.trim() || "the candidate";
  const title = v.job.title.trim();
  const head = title
    ? `Interview questions for ${who} · ${title}`
    : `Interview questions for ${who}`;
  const items = questions
    .filter((_, i) => asked[i])
    .map((q, i) => `${i + 1}. ${q.text.trim()}\n   Listen for: ${q.listenFor.trim()}`);
  return [head, ...items].join("\n\n");
}
