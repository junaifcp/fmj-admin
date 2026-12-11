// src/components/admin/recruiters/applyUrlRules.ts
// External apply jobs 2.1: the server's Apply URL rules (backend utils/applyUrl.ts
// normalizeApplyUrl), for an inline hint before Save. The server still decides.

export const APPLY_URL_MAX = 2048;

/** The problem with an Apply URL, or null when it is fine or blank (blank clears it). */
export function applyUrlProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.length > APPLY_URL_MAX) return `Keep it under ${APPLY_URL_MAX} characters.`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Paste the full address, starting with https://";
  }
  if (url.protocol !== "https:") return "The address must start with https://";
  if (url.username || url.password) return "Remove the user name or password from the address.";
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
  if (isIp) return "Use the website's domain name, not an IP address.";
  if (host === "localhost" || host.endsWith(".localhost") || !host.includes(".") || host.endsWith(".")) {
    return "Use a public website address.";
  }
  return null;
}
