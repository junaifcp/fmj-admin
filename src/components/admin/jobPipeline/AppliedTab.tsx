// src/components/admin/jobPipeline/AppliedTab.tsx
// Admin job pipeline 3.3: the Applied tab. Every applicant (the slider never hides them,
// locked decision 10) with their match %, the decision, who made it and when. Quick
// status chips (All · New · Fit · Shortlisted · Hired · Not fit) set the same `status`
// URL filter the filters sheet uses, so both tabs share one filter set.
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, SlidersHorizontal, Users } from "lucide-react";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type { AdminPickRow, AdminPicksData, Decision, PickFilters, PickStatus } from "@/types/jobPipeline";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AdminPickCard } from "./AdminPickCard";
import { ActiveFilterChips } from "./ActiveFilterChips";
import { CardDecision } from "./CardDecision";
import { CardInvite } from "./CardInvite";
import { PicksFiltersSheet } from "./PicksFiltersSheet";
import { FILTER_PARAMS, activeFilterCount, filtersKey, filtersToApi, filtersToParams, parseFilters } from "./filters";
import { adminPicksQueryKey } from "./jobPipelineKeys";
import { useInfiniteSentinel } from "./useInfiniteSentinel";

const PAGE_SIZE = 24;

const QUICK: { label: string; status: PickStatus | null }[] = [
  { label: "All", status: null },
  { label: "New", status: "none" },
  { label: "Fit", status: "fit" },
  { label: "Shortlisted", status: "shortlisted" },
  { label: "Hired", status: "hired" },
  { label: "Not fit", status: "not_fit" },
];

export function AppliedTab({
  jobId,
  onOpenProfile,
  onDecide,
  busy,
}: {
  jobId: string;
  onOpenProfile: (row: AdminPickRow) => void;
  onDecide: (row: AdminPickRow, decision: Decision) => void;
  busy: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const fKey = filtersKey(filters);
  const apiFilters = useMemo(() => filtersToApi(filters), [filters]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [now] = useState(() => new Date());

  const query = useInfiniteQuery({
    queryKey: adminPicksQueryKey(jobId, "applied", "auto", fKey),
    queryFn: ({ pageParam, signal }) =>
      adminJobPipelineApi.getPicks(jobId, { tab: "applied", page: pageParam, limit: PAGE_SIZE, filters: apiFilters }, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last: AdminPicksData) => (last?.meta?.hasMore ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const meta = query.data?.pages[0]?.meta;
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? []).flatMap((p) => p?.rows ?? []).filter((r) => {
      if (seen.has(r.candidateUserId)) return false;
      seen.add(r.candidateUserId);
      return true;
    });
  }, [query.data]);

  const applyFilters = useCallback(
    (next: PickFilters) => {
      const p = new URLSearchParams(params);
      for (const k of FILTER_PARAMS) p.delete(k);
      for (const [k, v] of Object.entries(filtersToParams(next))) p.set(k, v);
      setParams(p, { replace: true });
    },
    [params, setParams],
  );
  const quick = (status: PickStatus | null) => applyFilters({ ...filters, status: status ? [status] : [] });
  const quickActive = (status: PickStatus | null) =>
    status === null ? filters.status.length === 0 : filters.status.length === 1 && filters.status[0] === status;

  const sentinel = useInfiniteSentinel<HTMLDivElement>(() => void query.fetchNextPage(), {
    enabled: !!query.hasNextPage && !query.isFetchingNextPage && !query.isPlaceholderData,
  });
  const skillName = (id: string) => meta?.job.filterHints.skills.find((s) => s.id === id)?.name ?? "";
  const nFilters = activeFilterCount(filters);
  const refetching = query.isFetching && query.isPlaceholderData;

  if (query.isPending) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[300px] rounded-2xl" />
        ))}
      </div>
    );
  }
  if (query.isError && !query.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{query.error instanceof Error ? query.error.message : "Couldn't load applicants"}</span>
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!meta) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
          {QUICK.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => quick(c.status)}
              aria-pressed={quickActive(c.status)}
              className={cn(
                "h-8 rounded-full px-3 text-sm transition-colors",
                quickActive(c.status)
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "border bg-card font-medium hover:bg-muted",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal className="mr-1.5 h-4 w-4" />
          Filters{nFilters ? ` (${nFilters})` : ""}
        </Button>
      </div>
      <ActiveFilterChips filters={filters} skillName={skillName} onChange={applyFilters} />

      {meta.total === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center">
          <Users className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm">
            {meta.counts.applied === 0 ? "No one has applied yet." : "No applicants match these filters."}
          </p>
        </div>
      ) : (
        <>
          <div
            className={cn(
              "grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
              refetching && "opacity-60",
            )}
            aria-busy={refetching}
          >
            {rows.map((r) => (
              <AdminPickCard
                key={r.candidateUserId}
                row={r}
                now={now}
                onOpenProfile={onOpenProfile}
                footer={
                  <div className="space-y-2">
                    {/* 6.1: every applicant's invite button reads "Applied". */}
                    <CardInvite jobId={jobId} job={meta.job} row={r} now={now} onSent={() => undefined} />
                    <CardDecision row={r} now={now} onDecide={onDecide} busy={busy} />
                  </div>
                }
              />
            ))}
          </div>
          <div ref={sentinel} className="flex justify-center py-4">
            {query.isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          </div>
        </>
      )}

      <PicksFiltersSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        tab="applied"
        filters={filters}
        hints={meta.job.filterHints}
        onApply={applyFilters}
      />
    </div>
  );
}
