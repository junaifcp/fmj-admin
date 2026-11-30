// Admin job pipeline 3.3: ported from employer-frontend/src/lib/whatsapp.ts; only imports changed.
// Employer job flow 5.1: the one WhatsApp link builder (from PostedSuccess).
// https://wa.me/{digits of dialCode + phone}?text={encoded}. With no number,
// WhatsApp lets the user pick a chat. Open it from the click handler
// (window.open or an <a target="_blank">) so popup blockers allow it.

export function whatsappHref(
  dialCode: string | null | undefined,
  phone: string | null | undefined,
  text: string,
): string {
  const digits = `${dialCode ?? ""}${phone ?? ""}`.replace(/\D/g, "");
  const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

/** A plain WhatsApp chat with the number (no text), or null without a number. */
export function whatsappChatHref(
  dialCode: string | null | undefined,
  phone: string | null | undefined,
): string | null {
  if (!(phone ?? "").replace(/\D/g, "")) return null;
  const digits = `${dialCode ?? ""}${phone ?? ""}`.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}

/**
 * The Shortlisted hello (locked: "WhatsApp text (shortlisted)"). Without a
 * company name it starts "Hi {first name}."
 */
export function shortlistedMessage(
  firstName: string,
  company: string,
  jobTitle: string,
): string {
  const hi = company
    ? `Hi ${firstName}, this is ${company}.`
    : `Hi ${firstName}.`;
  return `${hi} We liked your profile for ${jobTitle} and would like to talk. When is a good time to call?`;
}

/**
 * The invite to apply (locked: "WhatsApp text (invite)"):
 * Hi {first name}, {Company}{ in {job city}} is hiring a {Job title}{ ({salary})}.
 * Your profile looks like a good fit. Apply here: {publicJobUrl}
 * Without a company name it reads "We are hiring"; without a link the last sentence goes.
 */
export function inviteMessage(p: {
  firstName: string;
  company: string;
  city: string | null;
  jobTitle: string;
  salaryLabel: string | null;
  publicUrl: string | null;
}): string {
  const who = p.company
    ? `${p.company}${p.city ? ` in ${p.city}` : ""} is`
    : `We are${p.city ? ` in ${p.city} and` : ""}`;
  const salary = p.salaryLabel ? ` (${p.salaryLabel})` : "";
  const link = p.publicUrl ? ` Apply here: ${p.publicUrl}` : "";
  // "an Accountant", "a Sales Executive": by the title's first letter.
  const article = /^[aeiou]/i.test(p.jobTitle.trim()) ? "an" : "a";
  return `Hi ${p.firstName}, ${who} hiring ${article} ${p.jobTitle}${salary}. Your profile looks like a good fit.${link}`;
}
