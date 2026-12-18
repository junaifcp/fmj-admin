// Institute module 4.1: pure rules and words for the admin Institutes page (with a test).
// Run: node --test src/components/admin/institutes/institutesFormat.test.ts
import type {
  AdminInstituteRow,
  InstituteListParams,
  InstitutePageMeta,
  InstituteStatusFilter,
} from "../../../types/institutesAdmin.ts";

export const SEARCH_MIN = 2;
export const SEARCH_MAX = 60;
export const REASON_MIN = 5;
export const REASON_MAX = 500;

export const STATUS_OPTIONS: ReadonlyArray<{ value: InstituteStatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

export type InstituteTone = "green" | "red" | "gray" | "amber";

export const INSTITUTE_TONE_CLASSES: Readonly<Record<InstituteTone, string>> = {
  green: "border-transparent bg-green-50 text-green-700",
  red: "border-transparent bg-red-50 text-red-700",
  gray: "border-transparent bg-muted text-muted-foreground",
  amber: "border-transparent bg-amber-50 text-amber-800",
};

/** The status badge: a deleted owner wins, then suspended, then active. */
export function instituteStatusPill(row: Pick<AdminInstituteRow, "isActive" | "ownerDeleted">): {
  label: string;
  tone: InstituteTone;
} {
  if (row.ownerDeleted) return { label: "Deleted", tone: "gray" };
  return row.isActive ? { label: "Active", tone: "green" } : { label: "Suspended", tone: "red" };
}

/** An institute that hasn't filled its details yet has no name. */
export const NOT_SET_UP = "Not set up yet";
export const instituteName = (name: string | null | undefined) => (name ?? "").trim() || NOT_SET_UP;

export const typeText = (typeLabel: string | null | undefined) => typeLabel || "—";

/** "3 / 4": links on / all links. */
export const linksText = (links: { active: number; total: number }) => `${links.active} / ${links.total}`;

const IST = "Asia/Kolkata";

/** "18 Dec 2026" in IST. */
export function fmtIstDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: IST });
}

/** "18 Dec 2026, 6:38 pm" in IST. */
export function fmtIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const day = fmtIstDate(iso);
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST });
  return `${day}, ${time}`;
}

export interface InstituteFilters {
  /** As typed (trimmed); sent only from SEARCH_MIN characters. */
  q: string;
  status: InstituteStatusFilter;
  page: number;
}

/** The URL is the state: ?q&status&page. Bad values fall back to the defaults. */
export function readListParams(params: URLSearchParams): InstituteFilters {
  const q = (params.get("q") ?? "").trim().slice(0, SEARCH_MAX);
  const rawStatus = params.get("status");
  const status: InstituteStatusFilter =
    rawStatus === "active" || rawStatus === "suspended" ? rawStatus : "all";
  const n = Number(params.get("page"));
  const page = Number.isInteger(n) && n >= 1 ? n : 1;
  return { q, status, page };
}

/** What the list call sends: search from 2 characters, no "all", no page 1. */
export function toApiParams(f: InstituteFilters): InstituteListParams {
  const out: InstituteListParams = {};
  if (f.q.length >= SEARCH_MIN) out.q = f.q;
  if (f.status !== "all") out.status = f.status;
  if (f.page > 1) out.page = f.page;
  return out;
}

export const searchTooShort = (q: string) => q.trim().length > 0 && q.trim().length < SEARCH_MIN;

export const totalPages = (meta: Pick<InstitutePageMeta, "total" | "pageSize">) =>
  Math.max(1, Math.ceil(meta.total / Math.max(1, meta.pageSize)));

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Page 1 of 2 · 31 institutes". */
export const pagerText = (meta: InstitutePageMeta) =>
  `Page ${meta.page} of ${totalPages(meta)} · ${plural(meta.total, "institute", "institutes")}`;

export function emptyText(f: InstituteFilters): string {
  if (f.q.length >= SEARCH_MIN) return "No institutes match this search";
  if (f.status === "suspended") return "No suspended institutes";
  if (f.status === "active") return "No active institutes";
  return "No institutes yet";
}

/** "2 linked · 1 stopped sharing · 1 removed". */
export function studentsLine(counts: { students: number; left: number; removed: number }): string {
  return [
    plural(counts.students, "student linked", "students linked"),
    `${counts.left} stopped sharing`,
    `${counts.removed} removed by the institute`,
  ].join(" · ");
}

/** null when the reason is fine, else the words under the box. */
export function reasonProblem(reason: string): string | null {
  const n = reason.trim().length;
  if (n < REASON_MIN) return `At least ${REASON_MIN} characters.`;
  if (n > REASON_MAX) return `Keep it under ${REASON_MAX} characters.`;
  return null;
}

export const suspendTitle = (name: string) => `Suspend ${instituteName(name)}?`;
export const SUSPEND_BODY = "They can't sign in and their links stop working. Student data is kept.";
export const reactivateTitle = (name: string) => `Reactivate ${instituteName(name)}?`;
export const REACTIVATE_BODY =
  "They can sign in again, and links that are on start working again. The suspension reason is cleared.";
export const DELETED_BADGE_TITLE = "The owner account was deleted";
export const SUSPENDED_LINKS_NOTE = "Links don't work while the institute is suspended.";
export const DELETED_OWNER_TEXT =
  "The owner account was deleted, so this institute can't be suspended or reactivated.";

export const suspendedLine = (s: { at: string; by: string | null; reason: string }) =>
  `Suspended ${fmtIstDateTime(s.at)}${s.by ? ` by ${s.by}` : ""}: ${s.reason}`;

/** "+91 9800000001", or "—". */
export const phoneText = (dialCode: string, phone: string) => (phone ? `${dialCode || "+91"} ${phone}` : "—");
