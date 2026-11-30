// src/components/admin/jobPipeline/MatchedTab.tsx
// Admin job pipeline 3.2 (docs/admin-job-pipeline/phases/03.2-matched-tab-and-slider.md):
// the Matched tab. Cards like the employer's Top picks, a match % slider, the hirer
// filters (URL state), infinite scroll, and empty states that point somewhere useful.
//
// Requests: one infinite query per (threshold, filters). `minMatch` comes from ?min, or
// the server's adaptive pick when there is none. While a new threshold loads, the old
// cards stay (dimmed) and the stale request is cancelled through `signal`. Going back to
// a threshold already seen is served from the cache; the next step down is prefetched
// when it would add people.
// 3.4: multi-select (checkboxes, select page, select all at ≥ X%), a sticky action bar,
// the WhatsApp invite dialog, and cards patched to Invited right after a send.
// 6.1: bulk is behind VITE_ADMIN_BULK_INVITE (off): each card has its own
// "Invite to apply" button (CardInvite), one candidate per send.
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Loader2, MessageCircle, SlidersHorizontal, Users, X } from "lucide-react";
import { toast } from "sonner";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type {
  AdminPickRow,
  AdminPicksData,
  Decision,
  InviteRequest,
  InviteResult,
  PickFilters,
} from "@/types/jobPipeline";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AdminPickCard } from "./AdminPickCard";
import { CardDecision } from "./CardDecision";
import { ActiveFilterChips } from "./ActiveFilterChips";
import { MatchSlider } from "./MatchSlider";
import { PicksFiltersSheet } from "./PicksFiltersSheet";
import { FILTER_PARAMS, activeFilterCount, filtersKey, filtersToApi, filtersToParams, parseFilters } from "./filters";
import { adminInsightsKey, adminPicksQueryKey } from "./jobPipelineKeys";
import { InviteDialog } from "./InviteDialog";
import { CardInvite } from "./CardInvite";
import { BULK_INVITES } from "./inviteFlags";
import { BestToInvite } from "./BestToInvite";
import { BEST_OPEN_BELOW_APPLICANTS } from "./insightsRules";
import { useJobInsights } from "./useJobInsights";
import {
  BLOCK_LABELS,
  EMPTY_SELECTION,
  INVITE_IDS_MAX,
  INVITE_SELECT_ALL_MAX,
  QUEUED_REFRESH_MS,
  anyQueued,
  patchRowAfterInvite,
  selectedCount,
  selectionReducer,
  sendsAtLabel,
} from "./inviteRules";
import { THIN_POOL, lowerSuggestion, prefetchTarget, urlMinOf } from "./matchSliderRules";
import { useInfiniteSentinel } from "./useInfiniteSentinel";

export const PICKS_PAGE_SIZE = 24;
const DEFAULT_MIN = 80;


export interface MatchedCounts {
  matched: number;
  applied: number;
  capped: boolean;
}

export function MatchedTab({
  jobId,
  onCounts,
  onOpenDetails,
  onOpenProfile,
  onDecide,
  busy = false,
}: {
  jobId: string;
  /** Tab counts for the page (matched at the threshold, every applicant). */
  onCounts?: (c: MatchedCounts) => void;
  /** Go to the Details tab (empty state of a job with nothing to match on). */
  onOpenDetails?: () => void;
  /** 3.3: open the full profile. */
  onOpenProfile?: (row: AdminPickRow) => void;
  /** 3.3: decide for the employer from the card. */
  onDecide?: (row: AdminPickRow, decision: Decision) => void;
  busy?: boolean;
}) {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const urlMin = urlMinOf(params);
  const filters = useMemo(() => parseFilters(params), [params]);
  const fKey = filtersKey(filters);
  const apiFilters = useMemo(() => filtersToApi(filters), [filters]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [now] = useState(() => new Date());

  const fetchPage = useCallback(
    (minMatch: number | undefined, page: number, signal?: AbortSignal) =>
      adminJobPipelineApi.getPicks(
        jobId,
        { tab: "matched", page, limit: PICKS_PAGE_SIZE, minMatch, filters: apiFilters },
        { signal },
      ),
    [jobId, apiFilters],
  );

  const query = useInfiniteQuery({
    queryKey: adminPicksQueryKey(jobId, "matched", urlMin ?? "auto", fKey),
    queryFn: ({ pageParam, signal }) => fetchPage(urlMin, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last: AdminPicksData) => (last?.meta?.hasMore ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    // 3.4: while a shown invite is still queued, refresh so cards move to Invited / failed.
    refetchInterval: (q) =>
      (q.state.data?.pages ?? []).some((p) => anyQueued(p?.rows ?? [])) ? QUEUED_REFRESH_MS : false,
  });

  const meta = query.data?.pages[0]?.meta;
  const committed = urlMin ?? meta?.minMatch ?? DEFAULT_MIN;
  const rows = useMemo(() => {
    const seen = new Set<string>();
    const out: AdminPickRow[] = [];
    for (const p of query.data?.pages ?? []) {
      for (const r of p?.rows ?? []) {
        if (seen.has(r.candidateUserId)) continue;
        seen.add(r.candidateUserId);
        out.push(r);
      }
    }
    return out;
  }, [query.data]);

  // Tab counts for the page header.
  useEffect(() => {
    if (meta && !query.isPlaceholderData) {
      onCounts?.({ matched: meta.counts.matched, applied: meta.counts.applied, capped: meta.capped });
    }
  }, [meta, query.isPlaceholderData, onCounts]);

  // Prefetch the next step down once per committed value, if it adds people.
  useEffect(() => {
    if (!meta || query.isPlaceholderData) return;
    const target = prefetchTarget(meta.histogram, meta.minMatch);
    if (target === null) return;
    void queryClient.prefetchInfiniteQuery({
      queryKey: adminPicksQueryKey(jobId, "matched", target, fKey),
      queryFn: ({ pageParam, signal }) => fetchPage(target, pageParam as number, signal),
      initialPageParam: 1,
      staleTime: 60_000,
    });
  }, [meta, query.isPlaceholderData, queryClient, jobId, fKey, fetchPage]);

  const setUrl = useCallback(
    (edit: (p: URLSearchParams) => void) => {
      const next = new URLSearchParams(params);
      edit(next);
      setParams(next, { replace: true });
    },
    [params, setParams],
  );
  const commitMin = useCallback((v: number) => setUrl((p) => p.set("min", String(v))), [setUrl]);
  const resetMin = () => setUrl((p) => p.delete("min"));
  const applyFilters = (next: PickFilters) =>
    setUrl((p) => {
      for (const k of FILTER_PARAMS) p.delete(k);
      for (const [k, v] of Object.entries(filtersToParams(next))) p.set(k, v);
    });

  const sentinel = useInfiniteSentinel<HTMLDivElement>(() => void query.fetchNextPage(), {
    enabled: !!query.hasNextPage && !query.isFetchingNextPage && !query.isPlaceholderData,
  });

  // 3.5: "Best to invite now" (shares the page's insights query).
  const insights = useJobInsights(jobId, urlMin);

  // 3.4: selection belongs to one threshold and filter set.
  const [selection, dispatch] = useReducer(selectionReducer, EMPTY_SELECTION);
  const [hideInvited, setHideInvited] = useState(false);
  const [inviteRequest, setInviteRequest] = useState<Omit<InviteRequest, "dryRun"> | null>(null);
  useEffect(() => {
    if (selection.ids.length || selection.allMatching) {
      dispatch({ type: "clear" });
      toast("Selection cleared", { description: "The threshold or filters changed." });
    }
    // Only a new threshold or filter set clears it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [committed, fKey]);

  const shown = useMemo(
    () => (hideInvited ? rows.filter((r) => r.state !== "invited" && r.invite?.status !== "queued") : rows),
    [rows, hideInvited],
  );
  const eligibleIds = useMemo(() => shown.filter((r) => r.inviteBlock === null).map((r) => r.candidateUserId), [shown]);
  const selected = useMemo(() => new Set(selection.ids), [selection.ids]);
  const pageAllSelected = eligibleIds.length > 0 && eligibleIds.every((id) => selected.has(id));
  const count = selectedCount(selection, meta?.total ?? 0);
  const tooMany = !selection.allMatching && selection.ids.length > INVITE_IDS_MAX;

  const openInvite = (ids?: string[]) => {
    if (ids) {
      setInviteRequest({ candidateUserIds: ids });
    } else if (selection.allMatching && meta) {
      setInviteRequest({ selectAll: { minMatch: meta.minMatch, query: apiFilters } });
    } else {
      setInviteRequest({ candidateUserIds: selection.ids.slice(0, INVITE_IDS_MAX) });
    }
  };

  /** After any send: patch the sent rows to Invited and refresh the funnel. */
  const applySent = (result: InviteResult) => {
    const statusOf = new Map((result.invites ?? []).map((i) => [i.candidateUserId, i.status]));
    const at = new Date();
    queryClient.setQueriesData<InfiniteData<AdminPicksData>>({ queryKey: ["admin-job-picks", jobId] }, (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              rows: p.rows.map((r) => {
                const st = statusOf.get(r.candidateUserId);
                return st ? patchRowAfterInvite(r, st, at) : r;
              }),
            })),
          }
        : old,
    );
    void queryClient.invalidateQueries({ queryKey: ["admin-job-picks", jobId], refetchType: "none" });
    void queryClient.invalidateQueries({ queryKey: adminInsightsKey(jobId) });
  };

  /** The bulk dialog's send (3.4): patch, clear the selection, one summary toast. */
  const onSent = (result: InviteResult) => {
    applySent(result);
    const at = new Date();
    dispatch({ type: "clear" });
    const skipped = Object.values(result.skipped).reduce((a, b) => a + (b ?? 0), 0);
    const failed = (result.invites ?? []).filter((i) => i.status === "failed").length;
    const when = sendsAtLabel(result.sendsAt, at);
    toast.success(
      `${result.willSend.toLocaleString("en-IN")} invite${result.willSend === 1 ? "" : "s"} queued${skipped ? ` · ${skipped} skipped` : ""}`,
      {
        description: [when && when !== "now" ? `Sends ${when}` : null, failed ? `${failed} couldn't be queued` : null]
          .filter(Boolean)
          .join(" · ") || undefined,
      },
    );
  };

  const skillName = (id: string) => meta?.job.filterHints.skills.find((s) => s.id === id)?.name ?? "";
  const nFilters = activeFilterCount(filters);
  const refetching = query.isFetching && query.isPlaceholderData;

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[300px] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }
  if (query.isError && !query.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{query.error instanceof Error ? query.error.message : "Couldn't load matches"}</span>
          <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (!meta) return null;

  if (meta.noMatchInputs) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center">
        <Users className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm">This job has no skills or job title to match candidates on.</p>
        {onOpenDetails && (
          <Button variant="outline" size="sm" onClick={onOpenDetails}>
            See the job details
          </Button>
        )}
      </div>
    );
  }

  const lower = meta.total < THIN_POOL ? lowerSuggestion(meta.histogram, meta.minMatch) : null;

  return (
    <div className="space-y-4">
      {/* top-16: below the admin layout's sticky 64 px header. */}
      <div className="sticky top-16 z-10 -mx-1 space-y-3 bg-background/95 px-1 pb-1 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <MatchSlider
          committed={committed}
          onCommit={commitMin}
          histogram={meta.histogram}
          capped={meta.capped}
          auto={urlMin === undefined}
          onReset={resetMin}
          loading={refetching}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="mr-1.5 h-4 w-4" />
            Filters{nFilters ? ` (${nFilters})` : ""}
          </Button>
          <ActiveFilterChips filters={filters} skillName={skillName} onChange={applyFilters} />
        </div>
        {/* A thin bar while the next threshold loads; the old cards stay. */}
        <div className={cn("h-0.5 overflow-hidden rounded-full", refetching ? "bg-primary/10" : "bg-transparent")}>
          {refetching && <div className="h-full w-1/3 animate-pulse bg-primary" />}
        </div>
      </div>

      {(insights.data?.bestToInvite?.length ?? 0) > 0 && (
        <BestToInvite
          rows={insights.data!.bestToInvite}
          defaultOpen={(insights.data!.funnel?.applied ?? 0) < BEST_OPEN_BELOW_APPLICANTS}
          canInvite={meta.job.live}
          bulk={BULK_INVITES}
          onInvite={(ids) => openInvite(ids)}
          onSelect={(ids) => dispatch({ type: "page", ids, on: true })}
          onOpenProfile={onOpenProfile}
          renderInvite={(r) => (
            <CardInvite jobId={jobId} job={meta.job} row={r} now={now} onSent={applySent} compact />
          )}
        />
      )}

      {meta.total === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center">
          <Users className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm">
            No one at ≥ {meta.minMatch}%{nFilters ? " with these filters" : ""} yet.
          </p>
          {lower && (
            <Button size="sm" onClick={() => commitMin(lower.value)}>
              Show ≥ {lower.value}% ({lower.count.toLocaleString("en-IN")} {lower.count === 1 ? "person" : "people"})
            </Button>
          )}
        </div>
      ) : (
        <>
          {lower && (
            <p className="text-sm text-muted-foreground">
              Only {meta.total} at ≥ {meta.minMatch}%.{" "}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => commitMin(lower.value)}
              >
                Show ≥ {lower.value}% ({lower.count.toLocaleString("en-IN")})
              </button>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {BULK_INVITES && (
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={pageAllSelected || selection.allMatching}
                  disabled={eligibleIds.length === 0 || selection.allMatching}
                  onCheckedChange={(on) => dispatch({ type: "page", ids: eligibleIds, on: on === true })}
                  aria-label="Select everyone shown"
                />
                Select shown ({eligibleIds.length.toLocaleString("en-IN")})
              </label>
            )}
            <button
              type="button"
              aria-pressed={hideInvited}
              onClick={() => setHideInvited((v) => !v)}
              className={cn(
                "h-7 rounded-full px-3 text-xs font-medium transition-colors",
                hideInvited ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted",
              )}
            >
              Hide invited
            </button>
          </div>
          {pageAllSelected && !selection.allMatching && meta.total > eligibleIds.length && (
            <div className="rounded-xl bg-primary/5 px-3 py-2 text-sm">
              {selection.ids.length.toLocaleString("en-IN")} selected.{" "}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => dispatch({ type: "all" })}
              >
                Select all {Math.min(meta.total, INVITE_SELECT_ALL_MAX).toLocaleString("en-IN")} at ≥ {meta.minMatch}%
                {meta.total > INVITE_SELECT_ALL_MAX ? ` (first ${INVITE_SELECT_ALL_MAX} of ${meta.total.toLocaleString("en-IN")})` : ""}
              </button>
            </div>
          )}
          {selection.allMatching && (
            <div className="rounded-xl bg-primary/5 px-3 py-2 text-sm">
              All {count.toLocaleString("en-IN")} at ≥ {meta.minMatch}% selected. Anyone who can't be invited is
              skipped in the check.{" "}
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => dispatch({ type: "clear" })}>
                Clear
              </button>
            </div>
          )}
          <div
            className={cn(
              "grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
              refetching && "opacity-60",
            )}
            aria-busy={refetching}
          >
            {shown.map((r) => {
              const block = r.inviteBlock;
              const checked = selection.allMatching ? block === null : selected.has(r.candidateUserId);
              return (
                <AdminPickCard
                  key={r.candidateUserId}
                  row={r}
                  now={now}
                  onOpenProfile={onOpenProfile}
                  select={
                    BULK_INVITES && <span
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-card/90 shadow-sm"
                      title={block ? BLOCK_LABELS[block] : undefined}
                    >
                      <Checkbox
                        checked={checked}
                        disabled={!!block || selection.allMatching}
                        onCheckedChange={(on) => dispatch({ type: "toggle", id: r.candidateUserId, on: on === true })}
                        aria-label={block ? `${r.name}: ${BLOCK_LABELS[block]}` : `Select ${r.name}`}
                      />
                    </span>
                  }
                  footer={
                    <div className="space-y-2">
                      <CardInvite jobId={jobId} job={meta.job} row={r} now={now} onSent={applySent} />
                      {onDecide && <CardDecision row={r} now={now} onDecide={onDecide} busy={busy} />}
                    </div>
                  }
                />
              );
            })}
          </div>
          <div ref={sentinel} className="flex justify-center py-4">
            {query.isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          </div>
        </>
      )}

      {count > 0 && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-lg">
          <span className="font-semibold">{count.toLocaleString("en-IN")} selected</span>
          {tooMany && (
            <span className="text-xs text-primary-foreground/80">
              At most {INVITE_IDS_MAX} at a time: untick some, or use "Select all".
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              className="bg-cta text-cta-foreground hover:bg-cta-hover"
              disabled={tooMany}
              onClick={() => openInvite()}
            >
              <MessageCircle className="mr-1.5 h-4 w-4" />
              Invite on WhatsApp
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
              onClick={() => dispatch({ type: "clear" })}
            >
              <X className="mr-1 h-4 w-4" />
              Clear
            </Button>
          </div>
        </div>
      )}

      <InviteDialog jobId={jobId} request={inviteRequest} onClose={() => setInviteRequest(null)} onSent={onSent} />

      <PicksFiltersSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        tab="matched"
        filters={filters}
        hints={meta.job.filterHints}
        onApply={applyFilters}
      />
    </div>
  );
}
