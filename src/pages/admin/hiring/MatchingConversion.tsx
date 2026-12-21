// src/pages/admin/hiring/MatchingConversion.tsx
// Admin Matching & conversion 3.1 (docs/admin-matching-conversion/phases/03.1-page-shell-and-cards.md):
// Hiring → Matching & conversion. The date control, the three plan cards and, under the
// selected card, its jobs. Every bit of state lives in the URL (conversionUrl.ts), so a
// link or a bookmark reopens the same view.
// 3.2: the filter panel (a sticky column on desktop, a sheet below lg), the search box,
// the active filter chips and the live match slider.
// 3.3: the selected plan's jobs table, its sort and pager. The Matching column follows the
// slider live; the table refetches only when the rows or their order change.
// 3.4: the Export menu above the table (this list, or all three plans) from the applied URL.
// Owner, 2026-12-21: the desktop filter column can be hidden (the table gets its width) and
// shown again; the choice is remembered in this browser.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Filter, PanelLeftClose, PanelLeftOpen, RefreshCw, Search } from "lucide-react";
import { conversionAdminApi, conversionErrorMessage } from "@/api/conversionAdmin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMatchSlider } from "@/components/admin/jobPipeline/useMatchSlider";
import { ActiveFilterChips } from "@/components/admin/conversion/ActiveFilterChips";
import { ConversionFilterPanel } from "@/components/admin/conversion/ConversionFilterPanel";
import { ConversionJobsTable } from "@/components/admin/conversion/ConversionJobsTable";
import { DateRangeControl } from "@/components/admin/conversion/DateRangeControl";
import { ExportMenu } from "@/components/admin/conversion/ExportMenu";
import { PlanCards } from "@/components/admin/conversion/PlanCards";
import { TablePager } from "@/components/admin/conversion/TablePager";
import { conversionKeys } from "@/components/admin/conversion/conversionKeys";
import { countText, filterChips, istDateTimeLabel, lastPageOf } from "@/components/admin/conversion/conversionFormat";
import { useConversionNames } from "@/components/admin/conversion/useConversionNames";
import {
  CONVERSION_DEFAULTS,
  MAX_QUERY_LENGTH,
  PLAN_LABELS,
  type ConversionDraft,
  type ConversionState,
  applyDraft,
  clearFilters,
  draftFromUrl,
  exportApiQuery,
  istToday,
  jobsApiQuery,
  readConversionUrl,
  rebaseDraft,
  sameDraft,
  toApiQuery,
  withChange,
  writeConversionUrl,
} from "@/components/admin/conversion/conversionUrl";

const SEARCH_DEBOUNCE_MS = 300;

/** Whether the admin hid the desktop filter column (a view preference, not part of the URL). */
const FILTERS_HIDDEN_KEY = "fmj-admin:matching-conversion:filters-hidden";
function readFiltersHidden(): boolean {
  try {
    return localStorage.getItem(FILTERS_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

const MatchingConversionPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const today = istToday(new Date());
  const state = useMemo(() => readConversionUrl(params, today), [params, today]);

  const write = useCallback(
    (next: ConversionState) => setParams(writeConversionUrl(next), { replace: true }),
    [setParams],
  );
  const update = useCallback(
    (patch: Partial<ConversionState>) => write(withChange(state, patch)),
    [state, write],
  );

  // A link with a bad or default value is rewritten to its clean form.
  const clean = writeConversionUrl(state).toString();
  useEffect(() => {
    if (clean !== params.toString()) setParams(new URLSearchParams(clean), { replace: true });
  }, [clean, params, setParams]);

  // 3.2: the panel's draft. When the URL changes under it (the header date, a chip's ×),
  // the changed fields follow and the admin's other unapplied picks stay.
  const applied = useMemo(() => draftFromUrl(state), [state]);
  const [draft, setDraft] = useState<ConversionDraft>(applied);
  const appliedBefore = useRef(applied);
  useEffect(() => {
    const before = appliedBefore.current;
    if (sameDraft(before, applied)) return;
    appliedBefore.current = applied;
    setDraft((d) => rebaseDraft(d, before, applied));
  }, [applied]);
  const dirty = !sameDraft(draft, applied);
  const [sheetOpen, setSheetOpen] = useState(false);

  // The desktop column can be hidden. The draft lives here, so unapplied picks survive it.
  // After a toggle, focus moves to the button that undoes it.
  const [filtersHidden, setFiltersHidden] = useState(readFiltersHidden);
  const hideFiltersButton = useRef<HTMLButtonElement>(null);
  const showFiltersButton = useRef<HTMLButtonElement>(null);
  const filtersToggled = useRef(false);
  const toggleFilters = (hidden: boolean) => {
    filtersToggled.current = true;
    setFiltersHidden(hidden);
    try {
      localStorage.setItem(FILTERS_HIDDEN_KEY, hidden ? "1" : "0");
    } catch {
      // Storage blocked: the choice lasts until the page is left.
    }
  };
  useEffect(() => {
    if (!filtersToggled.current) return;
    filtersToggled.current = false;
    (filtersHidden ? showFiltersButton : hideFiltersButton).current?.focus();
  }, [filtersHidden]);
  const apply = () => {
    write(applyDraft(state, draft));
    setSheetOpen(false);
  };
  const clearAll = () => {
    const next = clearFilters(state);
    setDraft(draftFromUrl(next));
    write(next);
    setSheetOpen(false);
  };

  // 3.2: one slider for both panels. While it moves, `slider.value` is the live
  // threshold (3.3's Matching column reads it); a release writes ?min=.
  const slider = useMatchSlider(state.min, (v) => update({ min: v }));
  const sliderBinding = {
    value: slider.value,
    sliderProps: slider.sliderProps,
    onReset: () => update({ min: CONVERSION_DEFAULTS.min }),
  };

  // 3.2: the search box, 300 ms after the last key straight into ?q= (as Hiring → Jobs).
  const [searchInput, setSearchInput] = useState(state.q);
  const lastQ = useRef(state.q);
  useEffect(() => {
    // The URL changed the search (a chip's ×, Clear all, back/forward).
    if (state.q !== lastQ.current) {
      lastQ.current = state.q;
      setSearchInput(state.q);
    }
  }, [state.q]);
  useEffect(() => {
    const text = searchInput.trim().slice(0, MAX_QUERY_LENGTH);
    if (text === state.q) return;
    const t = setTimeout(() => {
      lastQ.current = text;
      update({ q: text });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput, state.q, update]);

  const names = useConversionNames(state.recruiterId);
  const chips = filterChips(state, { title: names.titleLabel, recruiter: names.recruiterName });
  const panelCount = chips.filter((c) => c.panel).length;
  const panelCountBadge = panelCount > 0 && (
    <span className="ml-2 rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">
      {panelCount}
    </span>
  );

  // The title options follow the view the draft would give, without titles and q.
  const titleQuery = useMemo(() => {
    const { titles: _titles, q: _q, ...rest } = toApiQuery(applyDraft(state, draft), { plan: true });
    return rest;
  }, [state, draft]);

  // The cards follow every filter except plan (locked 7), so a card click or a page move
  // keeps this key.
  const summaryQuery = useMemo(() => toApiQuery(state), [state]);
  const summary = useQuery({
    queryKey: conversionKeys.summary(summaryQuery),
    queryFn: ({ signal }) => conversionAdminApi.summary(summaryQuery, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const data = summary.data ?? null;
  const asOf = istDateTimeLabel(data?.statsAsOf);

  // 3.3: the selected plan's page. `min` is in the key only when it changes the rows
  // (jobsApiQuery), so a slider release under the Posted sort doesn't refetch. While the
  // next page loads the old rows stay, dimmed; a new plan starts from skeleton rows.
  const plan = state.plan;
  const jobsQuery = useMemo(() => (plan ? jobsApiQuery(state) : null), [plan, state]);
  const jobs = useQuery({
    queryKey: conversionKeys.jobs(jobsQuery ?? {}),
    queryFn: ({ signal }) => conversionAdminApi.jobs(jobsQuery ?? {}, { signal }),
    enabled: jobsQuery !== null,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2]?.plan === plan ? previous : undefined,
    staleTime: 60_000,
  });
  const result = jobs.data ?? null;
  const total = result?.pagination.total ?? 0;

  // A filter change or an old link that leaves the page past the end goes to the last page.
  useEffect(() => {
    if (!result || jobs.isPlaceholderData || total === 0) return;
    const last = lastPageOf(total, state.limit);
    if (state.page > last) write(withChange(state, { page: last }));
  }, [result, jobs.isPlaceholderData, total, state, write]);

  // An empty list under "Only jobs with matches": would the plan have jobs without it?
  const emptyWithMatches = !!plan && state.hasMatches && !!result && !jobs.isPlaceholderData && total === 0;
  const withoutMatchesQuery = useMemo(() => toApiQuery({ ...state, hasMatches: false }), [state]);
  const withoutMatches = useQuery({
    queryKey: conversionKeys.summary(withoutMatchesQuery),
    queryFn: ({ signal }) => conversionAdminApi.summary(withoutMatchesQuery, { signal }),
    enabled: emptyWithMatches,
    staleTime: 60_000,
  });
  const onlyMatchesEmptied =
    emptyWithMatches && (withoutMatches.data?.cards.find((c) => c.plan === plan)?.jobs ?? 0) > 0;

  // 3.4: the export covers the applied URL (never the draft), at the committed min. Its
  // counts are the table's total and the cards' total, shown only once they fit the view.
  const listExport = useMemo(
    () => ({
      query: exportApiQuery(state, "list"),
      count: result && !jobs.isPlaceholderData ? total : null,
      loading: jobs.isPending || jobs.isPlaceholderData,
    }),
    [state, result, jobs.isPlaceholderData, jobs.isPending, total],
  );
  const allExport = useMemo(
    () => ({
      query: exportApiQuery(state, "all"),
      count: data && !summary.isPlaceholderData ? data.total : null,
      loading: summary.isPending || summary.isPlaceholderData,
    }),
    [state, data, summary.isPlaceholderData, summary.isPending],
  );

  const panelProps = {
    draft,
    setDraft,
    dirty,
    onApply: apply,
    onClear: clearAll,
    today,
    slider: sliderBinding,
    titleQuery,
    titleLabel: names.titleLabel,
    rememberTitles: names.rememberTitles,
    recruiterName: names.recruiterName,
    rememberRecruiters: names.rememberRecruiters,
  };

  return (
    <div className="flex gap-6">
      {/* Desktop filter column (the FitMySkill Data pattern); it can be hidden. */}
      {!filtersHidden && (
        <aside className="hidden w-80 shrink-0 lg:block" aria-label="Filters">
          <Card className="sticky top-20 flex h-[calc(100vh-6rem)] flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 pt-3">
              <h2 className="text-base font-semibold">Filters</h2>
              <Button
                ref={hideFiltersButton}
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-muted-foreground"
                onClick={() => toggleFilters(true)}
                aria-label="Hide filters"
                title="Hide filters"
              >
                <PanelLeftClose className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Hide
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <ConversionFilterPanel idPrefix="d" {...panelProps} />
            </div>
          </Card>
        </aside>
      )}

      {/* Below lg the same panel lives in a sheet. */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="left" className="flex w-[22rem] max-w-full flex-col p-0">
          <SheetHeader className="p-4 pb-0">
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1">
            <ConversionFilterPanel idPrefix="m" {...panelProps} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="min-w-0 flex-1 space-y-6">
        <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start 2xl:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl font-sans font-extrabold tracking-tight">Matching &amp; conversion</h1>
            <p className="text-muted-foreground mt-1">
              Jobs on each plan by the date they were posted, how many people match them, and how
              many applied.
            </p>
          </div>
          <DateRangeControl
            range={state.range}
            from={state.from}
            to={state.to}
            resolved={data?.range ?? null}
            today={today}
            onChange={(patch) => update(patch)}
          />
        </div>

        <div className="space-y-3">
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="shrink-0 lg:hidden"
              onClick={() => setSheetOpen(true)}
              aria-label={panelCount ? `Filters, ${panelCount} on` : "Filters"}
            >
              <Filter className="mr-2 h-4 w-4" aria-hidden="true" />
              Filters
              {panelCountBadge}
            </Button>
            {filtersHidden && (
              <Button
                ref={showFiltersButton}
                variant="outline"
                className="hidden shrink-0 lg:inline-flex"
                onClick={() => toggleFilters(false)}
                aria-label={panelCount ? `Show filters, ${panelCount} on` : "Show filters"}
                title="Show filters"
              >
                <PanelLeftOpen className="mr-2 h-4 w-4" aria-hidden="true" />
                Filters
                {panelCountBadge}
              </Button>
            )}
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                maxLength={MAX_QUERY_LENGTH}
                placeholder="Job title or company"
                aria-label="Search job title or company"
                className="pl-9"
              />
            </div>
          </div>
          <ActiveFilterChips chips={chips} onRemove={(patch) => update(patch)} onClearAll={clearAll} />
        </div>

        {summary.isError && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{conversionErrorMessage(summary.error, "Couldn't load the plan counts.")}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void summary.refetch()}
                disabled={summary.isFetching}
              >
                <RefreshCw className={`h-4 w-4 mr-1 ${summary.isFetching ? "animate-spin" : ""}`} />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <PlanCards
            cards={data?.cards ?? null}
            min={data?.min ?? state.min}
            selected={state.plan}
            loading={summary.isPending}
            refreshing={summary.isPlaceholderData}
            onSelect={(plan) => update({ plan })}
          />
          <p className="text-xs text-muted-foreground">
            Matching updates every night and within 10 minutes of a new application or job change.
            {asOf && <> Matches as of {asOf}.</>}
          </p>
        </div>

        {plan ? (
          <section aria-label={`${PLAN_LABELS[plan]} jobs`} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                <h2 className="text-lg font-semibold">{PLAN_LABELS[plan]} jobs</h2>
                {result && total > 0 && (
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {countText(total)} {total === 1 ? "job" : "jobs"}
                  </span>
                )}
              </div>
              <ExportMenu planLabel={PLAN_LABELS[plan]} min={state.min} list={listExport} all={allExport} />
            </div>

            {jobs.isError ? (
              <Alert variant="destructive">
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                  <span>{conversionErrorMessage(jobs.error, "Couldn't load the jobs.")}</span>
                  <Button size="sm" variant="outline" onClick={() => void jobs.refetch()} disabled={jobs.isFetching}>
                    <RefreshCw className={`h-4 w-4 mr-1 ${jobs.isFetching ? "animate-spin" : ""}`} />
                    Retry
                  </Button>
                </AlertDescription>
              </Alert>
            ) : result && !jobs.isPlaceholderData && total === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                {onlyMatchesEmptied ? (
                  <>
                    <p className="font-medium">No jobs have a match at {state.min}%</p>
                    <Button variant="outline" className="mt-3" onClick={() => update({ hasMatches: false })}>
                      Show all jobs
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="font-medium">No {PLAN_LABELS[plan]} jobs match these filters</p>
                    <Button variant="outline" className="mt-3" onClick={clearAll}>
                      Clear filters
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <>
                <Card className="overflow-hidden">
                  <ConversionJobsTable
                    rows={result?.data ?? null}
                    liveMin={slider.value}
                    committedMin={state.min}
                    sort={state.sort}
                    onSort={(sort) => update({ sort })}
                    loading={!result}
                    refreshing={jobs.isPlaceholderData}
                    caption={`${PLAN_LABELS[plan]} jobs`}
                  />
                </Card>
                {result && (
                  <TablePager
                    page={state.page}
                    limit={state.limit}
                    total={total}
                    onPage={(page) => update({ page })}
                    onLimit={(limit) => update({ limit })}
                  />
                )}
              </>
            )}
          </section>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            Pick a plan to see its jobs
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchingConversionPage;
