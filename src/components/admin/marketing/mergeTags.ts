// Merge tags the admin can insert (docs/email-marketing-ses locked 27, 47). Shared by the
// editor's MUI menu and the shadcn picker on subject and preheader fields, so it holds
// no UI code. The five built-ins, plus a template's own custom variables
// (`{{companyName|our team}}`), whose values come from an uploaded file. The name rules
// are the backend's (services/marketing/mergeTags.ts); it refuses anything else with
// 400 UNKNOWN_MERGE_TAG, and more than 20 custom variables with TOO_MANY_VARIABLES.

export interface MergeTagOption {
  tag: string;
  label: string;
  hint?: string;
}

/** For text, headings, subjects and preheaders. */
export const CONTENT_MERGE_TAGS: MergeTagOption[] = [
  { tag: "{{firstName|there}}", label: "First name", hint: 'Shows "there" when the name is missing' },
  { tag: "{{lastName}}", label: "Last name" },
  { tag: "{{fullName}}", label: "Full name" },
  { tag: "{{email}}", label: "Email address" },
];

/** Only for a button's link: the footer always carries an unsubscribe link as well. */
export const UNSUBSCRIBE_MERGE_TAG: MergeTagOption = {
  tag: "{{unsubscribeUrl}}",
  label: "Unsubscribe link",
  hint: "The footer has one too",
};

export const BUILT_IN_TAG_NAMES = ["firstName", "lastName", "fullName", "email", "unsubscribeUrl"] as const;
export const MAX_CUSTOM_VARIABLES = 20;
export const VARIABLE_NAME_MAX = 40;
/** The backend reads at most 40 characters after `|`, counted as the email's HTML writes them. */
export const FALLBACK_MAX = 40;
/** A letter, then letters or digits: at most 40 characters (locked 47). */
export const VARIABLE_NAME = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;
export const CUSTOM_VARIABLE_HELP = "Each custom variable becomes a column in the upload file.";

/** A custom variable already in the draft, with the first fallback written for it. */
export interface CustomVariable {
  name: string;
  fallback: string;
}

const BUILT_IN = new Set<string>(BUILT_IN_TAG_NAMES);
/** A header cell lowercased, without spaces, `_`, `-` or `.` (how uploads match columns). */
export const headerKey = (cell: string): string => cell.toLowerCase().replace(/[\s_.-]+/g, "");

/** Header keys an upload reads as the email or name columns: never a custom name. */
const LIST_HEADER_KEYS: Record<string, string> = {
  email: "email",
  emailaddress: "email",
  mail: "email",
  firstname: "first name",
  first: "first name",
  givenname: "first name",
  lastname: "last name",
  last: "last name",
  surname: "last name",
  familyname: "last name",
  fullname: "full name",
};

const TAG_RE = /\{\{\s*([a-zA-Z][a-zA-Z0-9]{0,39})(?:\|([^}]{0,40}))?\s*\}\}/g;

/** The backend's isValidVariableName: the pattern, not a built-in in any case, not a header alias. */
export function isValidVariableName(name: string): boolean {
  return (
    VARIABLE_NAME.test(name) &&
    !BUILT_IN_TAG_NAMES.some((b) => b.toLowerCase() === name.toLowerCase()) &&
    !(headerKey(name) in LIST_HEADER_KEYS)
  );
}

/**
 * Why `name` can't be a new custom variable, or null when it can. `existing` are the
 * custom variables already in the template: reusing one exactly is fine, another spelling
 * of one (`City` next to `city`) is not, and a 21st is refused.
 */
export function variableNameProblem(name: string, existing: string[] = []): string | null {
  if (!name) return "Add a name";
  if (name.length > VARIABLE_NAME_MAX) return `At most ${VARIABLE_NAME_MAX} characters`;
  if (!/^[a-zA-Z]/.test(name)) return "Start with a letter";
  if (!VARIABLE_NAME.test(name)) return "Letters and digits only, no spaces or symbols: companyName, jobTitle2";
  const builtIn = BUILT_IN_TAG_NAMES.find((b) => b.toLowerCase() === name.toLowerCase());
  if (builtIn) {
    return builtIn === "unsubscribeUrl"
      ? "{{unsubscribeUrl}} is built in: it's the person's own unsubscribe link"
      : `{{${builtIn}}} is built in: pick it from the list instead`;
  }
  const column = LIST_HEADER_KEYS[headerKey(name)];
  if (column) return `An upload reads "${name}" as the ${column} column. Pick another name, such as companyName`;
  if (existing.includes(name)) return null;
  const clash = existing.find((e) => e.toLowerCase() === name.toLowerCase());
  if (clash) return `This template already has ${clash}. Use that spelling`;
  if (existing.length >= MAX_CUSTOM_VARIABLES) return `A template can have at most ${MAX_CUSTOM_VARIABLES} custom variables`;
  return null;
}

/** The length of `text` once the email's HTML escapes it (& < > " ' take several characters). */
export const escapedLength = (text: string): number =>
  text.replace(/&/g, "&amp;").replace(/[<>]/g, "&lt;").replace(/["']/g, "&quot;").length;

/** Why `fallback` can't follow the `|`, or null when it can. An empty fallback is fine. */
export function fallbackProblem(fallback: string): string | null {
  if (/[{}]/.test(fallback)) return "No { or } in the fallback";
  if (escapedLength(fallback.trim()) > FALLBACK_MAX) {
    return /[&<>"']/.test(fallback)
      ? `At most ${FALLBACK_MAX} characters (& < > " ' count as 4 to 6 each)`
      : `At most ${FALLBACK_MAX} characters`;
  }
  return null;
}

/** `{{name}}`, or `{{name|fallback}}` when there is one. */
export function customTagText(name: string, fallback?: string): string {
  const f = (fallback ?? "").trim();
  return f ? `{{${name}|${f}}}` : `{{${name}}}`;
}

/**
 * The valid custom variables used in `texts`, in first-use order, each with the first
 * fallback written for it. A built-in, or a name the backend would refuse, is left out.
 */
export function customVariablesIn(...texts: string[]): CustomVariable[] {
  const found = new Map<string, string>();
  for (const text of texts) {
    for (const m of text.matchAll(TAG_RE)) {
      const name = m[1];
      if (BUILT_IN.has(name) || !isValidVariableName(name)) continue;
      const fallback = (m[2] ?? "").trim();
      if (!found.has(name)) found.set(name, fallback);
      else if (!found.get(name) && fallback) found.set(name, fallback);
    }
  }
  return [...found].map(([name, fallback]) => ({ name, fallback }));
}

/** Every string in an editor document (block texts, links, alt texts…), for customVariablesIn. */
export function documentStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => documentStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => documentStrings(v, out));
  return out;
}

/** `value` with `text` put at the cursor (or over the selection) of `el`. */
export function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  value: string,
  text: string
): { next: string; caret: number } {
  const start = el?.selectionStart ?? value.length;
  const end = el?.selectionEnd ?? value.length;
  return { next: value.slice(0, start) + text + value.slice(end), caret: start + text.length };
}

/**
 * `text` with its tags filled as the server fills them for one recipient (2.9, inbox line):
 * the value, else the tag's fallback, else nothing. `fullName` is first and last name.
 */
export function fillMergeTags(text: string, vars: Record<string, string>): string {
  const value = (name: string) => (Object.prototype.hasOwnProperty.call(vars, name) ? (vars[name] ?? "").trim() : "");
  return text.replace(TAG_RE, (_m, name: string, fallback?: string) => {
    let v = value(name);
    if (name === "fullName" && !v) v = [value("firstName"), value("lastName")].filter(Boolean).join(" ");
    return v || (fallback ?? "").trim();
  });
}
