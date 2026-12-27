// The Users page address: which status and signup-date filters are on.
// The dashboard cards link with it, so a card and its list use the same filter.
import type { UserListFilters } from "@/api/admin";
import type { DateRange } from "@/types/admin";
import { istDay } from "@/utils/dateFilters";
import type { CandidateSegment } from "./candidateSegments";

export type UrlFilters = Pick<UserListFilters, "segments" | "dateRange">;

export function writeUserListUrl(filters?: UrlFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters?.segments?.length) {
    params.set("segments", filters.segments.join(","));
  }
  if (filters?.dateRange?.from) params.set("dateFrom", filters.dateRange.from);
  if (filters?.dateRange?.to) params.set("dateTo", filters.dateRange.to);
  return params;
}

/**
 * Unknown keys are kept on purpose: the server refuses them, so a wrong link
 * shows an error and never everyone.
 */
export function readUserListUrl(params: URLSearchParams): UrlFilters {
  const filters: UrlFilters = {};
  const segments = (params.get("segments") ?? "").split(",").filter(Boolean);
  if (segments.length) filters.segments = segments as CandidateSegment[];
  const from = params.get("dateFrom") ?? "";
  const to = params.get("dateTo") ?? "";
  if (from || to) filters.dateRange = { from, to };
  return filters;
}

/** Users in one segment; with a range, only those who signed up on those days (IST). */
export const segmentUsersHref = (
  segment: CandidateSegment,
  range?: DateRange
): string =>
  `/admin/users?${writeUserListUrl({
    segments: [segment],
    dateRange: range && { from: istDay(range.from), to: istDay(range.to) },
  })}`;
