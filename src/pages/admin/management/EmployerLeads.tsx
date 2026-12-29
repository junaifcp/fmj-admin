// src/pages/admin/management/EmployerLeads.tsx
// Meta employer leads 2.1 (docs/meta-employer-leads/phases/02.1): Management → Employer
// leads. Upload the Meta export (preview, then Import) and follow each lead. Recruiters
// take them from the Job desk and send the sign-up link. The lead links to the company
// when the employer signs up (docs/recruiter-posting-removal). Filters live in the URL;
// ?lead= opens the drawer. Toasts: sonner.
// Employer lead conversion 4.1 (docs/employer-lead-conversion/phases/04.1): the tabs follow
// the conversion states (locked 44) and the page opens on Needs review, which has a Reason
// and a Holder filter. An older backend (no `meta.counts`, 400 on the new tab values) keeps
// the tabs and columns from before.
// 4.2: on the Ready tab, Convert selected and Convert all ready ({n}); the table also asks
// again every 10 seconds while a row is queued or converting.
// 4.3: City names ({n}) beside Uploads, where n is the number of spellings with no place.
import React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, History, MapPin, RefreshCw, Search, UserRound, X, Zap } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { AdLeadConvertMany, AdLeadItem, ConversionReason } from "@/types/employerAdLeads";
import type { RecruiterListRow } from "@/types/recruiterAdmin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecruiterPicker } from "@/components/admin/recruiters/DeskActions";
import { ReasonDialog } from "@/components/admin/recruiters/RecruiterBits";
import { personName } from "@/components/admin/recruiters/recruiterFormat";
import UploadCard from "@/components/admin/employerLeads/UploadCard";
import LeadsTable from "@/components/admin/employerLeads/LeadsTable";
import LeadDrawer from "@/components/admin/employerLeads/LeadDrawer";
import BatchesSheet from "@/components/admin/employerLeads/BatchesSheet";
import CityNamesSheet from "@/components/admin/employerLeads/CityNamesSheet";
import {
  allCount,
  cityNamesLabel,
  CONVERSION_REASONS,
  CONVERSION_TABS,
  isConversionTab,
  isNewOnlyStatus,
  LIST_TABS,
  listStatusFor,
  readListParams,
  reasonLabel,
  tabCount,
  WITH_ACCOUNT_TAB,
} from "@/components/admin/employerLeads/employerLeadsFormat";
import {
  conflictText,
  convertAllBody,
  convertManySentence,
  convertManyToast,
  isMoving,
  jobsWaitForEmployer,
  leadApiError,
} from "@/components/admin/employerLeads/leadActions";

const PAGE_SIZE = 50;
/** How often the table asks again while a row on the page is being checked or converted. */
const CHECKING_REFETCH_MS = 10_000;
const ALL_REASONS = "all";

const errStatus = (e: unknown): number | undefined =>
  typeof e === "object" && e !== null ? (e as { status?: number }).status : undefined;

type Pending = { kind: "remove" | "release"; lead: Pick<AdLeadItem, "id" | "form"> } | null;

const errText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Try again.");

const FilterChip: React.FC<{ label: string; onClear: () => void }> = ({ label, onClear }) => (
  <span className="inline-flex max-w-full items-center gap-1 rounded-full border bg-muted px-3 py-1 text-xs">
    <span className="truncate">{label}</span>
    <button type="button" onClick={onClear} aria-label={`Clear ${label}`} className="rounded-full hover:bg-background">
      <X className="h-3.5 w-3.5" />
    </button>
  </span>
);

const EmployerLeads: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const filters = readListParams(params);
  const leadId = params.get("lead");
  const queryClient = useQueryClient();

  /** Change some URL params; any filter change goes back to page 1. */
  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    if (!keepPage && !("page" in changes)) p.delete("page");
    setParams(p, { replace: true });
  };

  // Search box: typed text reaches the URL after a short pause.
  const [search, setSearch] = React.useState(filters.q ?? "");
  React.useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.q ?? "") !== search.trim()) update({ q: search.trim() || null });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // True once the backend turns out to be older than the conversion: old tabs, old columns.
  const [legacy, setLegacy] = React.useState(false);
  const status = listStatusFor(filters.status, !legacy);
  const onReview = !legacy && status === "needs_review";
  const listParams = {
    ...filters,
    status,
    // The two filters belong to Needs review only.
    reason: onReview ? filters.reason : undefined,
    holdFor: onReview ? filters.holdFor : undefined,
    limit: PAGE_SIZE,
  };
  const list = useQuery({
    queryKey: employerAdLeadKeys.list(listParams),
    queryFn: () => employerAdLeadsApi.list(listParams),
    placeholderData: (prev) => prev,
    // A 400 is the backend's answer, not a blip: asking again changes nothing.
    retry: (failures, e) => errStatus(e) !== 400 && failures < 1,
    refetchInterval: (query) => (query.state.data?.items.some(isMoving) ? CHECKING_REFETCH_MS : false),
  });

  // An older backend answers 400 to a tab it does not know, and sends no `meta.counts`.
  const unknownTab = !legacy && list.isError && errStatus(list.error) === 400 && isNewOnlyStatus(status);
  const tabCounts = list.data?.tabCounts;
  React.useEffect(() => {
    if (unknownTab) setLegacy(true);
    else if (tabCounts !== undefined && !list.isPlaceholderData) setLegacy(tabCounts === null);
  }, [unknownTab, tabCounts, list.isPlaceholderData]);

  const refreshAll = () => void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });

  const [pending, setPending] = React.useState<Pending>(null);
  const act = useMutation({
    mutationFn: ({ kind, id, reason }: { kind: "remove" | "release"; id: string; reason: string }): Promise<unknown> =>
      kind === "remove" ? employerAdLeadsApi.remove(id, reason) : employerAdLeadsApi.release(id, reason),
    onSuccess: (_r, v) => {
      toast.success(v.kind === "remove" ? "Lead removed" : "Lead is back on the Job desk");
      setPending(null);
      refreshAll();
    },
    onError: (e, v) => toast.error(v.kind === "remove" ? "Could not remove the lead" : "Could not release the lead", {
      description: errText(e),
    }),
  });

  // 4.2 (Ready): the picked leads, and which Convert the dialog is about.
  const onReady = !legacy && status === "ready";
  const [picked, setPicked] = React.useState<ReadonlySet<string>>(new Set());
  const [convertAsk, setConvertAsk] = React.useState<"selected" | "all" | null>(null);
  const select = (ids: string[], on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const convertMany = useMutation({
    mutationFn: (body: AdLeadConvertMany) => employerAdLeadsApi.convertMany(body),
    onSuccess: (r) => {
      const t = convertManyToast(r);
      if (r.queued > 0) toast.success(t.title, { description: t.description });
      else toast.info(t.title, { description: t.description });
      setPicked(new Set());
      setConvertAsk(null);
      refreshAll();
    },
    onError: (e) => {
      const err = leadApiError(e);
      toast.error("Could not convert the leads", { description: err.status === 409 ? conflictText(err) : err.message });
      setConvertAsk(null);
      refreshAll();
    },
  });

  const [recruiterOpen, setRecruiterOpen] = React.useState(false);
  const [holderOpen, setHolderOpen] = React.useState(false);
  const [batchesOpen, setBatchesOpen] = React.useState(false);
  const [citiesOpen, setCitiesOpen] = React.useState(false);
  // 4.3: asked only once the backend is known to have the conversion (it sent `meta.counts`).
  const hasConversion = !legacy && !!list.data?.tabCounts;
  const cityCount = useQuery({
    queryKey: employerAdLeadKeys.cityPlaceCount,
    queryFn: () => employerAdLeadsApi.listCityPlaces({ status: "unresolved", limit: 1 }),
    enabled: hasConversion,
    select: (r) => r.meta.total,
  });

  const data = list.data;
  const rows = data?.items ?? [];
  const totalPages = data?.meta?.totalPages ?? 1;
  const page = filters.page;
  const oldTabValue = filters.status && filters.status !== "job_seeker" ? filters.status : filters.status ? "" : "all";
  // The conversion tabs: no status in the URL is the default tab; Job seeker is the chip.
  const newTabValue = status && (isConversionTab(status) || status === WITH_ACCOUNT_TAB.key) ? status : "";
  const reviewFilters = onReview && !!(filters.reason || filters.holdFor);
  const hasFilters =
    !!(filters.q || filters.campaign || filters.recruiterId || filters.batchId || filters.from || filters.to) ||
    reviewFilters;
  const emptyText = legacy
    ? hasFilters || filters.status
      ? "No leads match these filters"
      : "No employer leads yet. Upload the Meta export."
    : hasFilters || filters.status === "job_seeker"
      ? "No leads match these filters"
      : onReview
        ? "No leads need review."
        : "No leads on this tab.";

  // The picks are of the rows in view: a lead that left the page (converted, filtered out,
  // another page or tab) is no longer picked.
  const rowIds = rows.map((r) => r.id).join(",");
  React.useEffect(() => {
    setPicked((prev) => {
      if (prev.size === 0) return prev;
      const inView = new Set(onReady ? rowIds.split(",") : []);
      const next = new Set([...prev].filter((id) => inView.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [rowIds, onReady]);
  const readyTotal = onReady ? (data?.meta?.total ?? 0) : 0;
  const askCount = convertAsk === "all" ? readyTotal : picked.size;

  // A page emptied by Remove or Release: step back one page.
  React.useEffect(() => {
    if (data && !list.isFetching && rows.length === 0 && page > 1) update({ page: String(Math.min(page - 1, totalPages)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, list.isFetching, rows.length, page, totalPages]);

  const openLead = (id: string | null) => update({ lead: id }, true);
  const pickRecruiter = (r: RecruiterListRow) => {
    update({ recruiter: r._id, rname: personName(r) });
    setRecruiterOpen(false);
  };
  const pickHolder = (r: RecruiterListRow) => {
    update({ holder: r._id, hname: personName(r) });
    setHolderOpen(false);
  };
  /** Leaving Needs review drops its two filters. */
  const pickTab = (v: string) =>
    update({ status: v === "needs_review" ? null : v, reason: null, holder: null, hname: null });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Employer leads</h1>
        <p className="mt-1 text-muted-foreground">
          Employers who filled the Meta ad form. Recruiters take them from the Job desk and send the sign-up link. The
          lead links to the company when the employer signs up.
        </p>
      </div>

      <UploadCard onImported={refreshAll} />

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Leads</CardTitle>
              <CardDescription>Newest first. Click a row to see the form answers and history.</CardDescription>
            </div>
            <div className="flex gap-2">
              {hasConversion && (
                <Button variant="outline" size="sm" onClick={() => setCitiesOpen(true)}>
                  <MapPin className="mr-1 h-4 w-4" />
                  {cityNamesLabel(cityCount.data)}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setBatchesOpen(true)}>
                <History className="mr-1 h-4 w-4" />
                Uploads
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void list.refetch()}
                disabled={list.isFetching}
                aria-label="Refresh"
              >
                <RefreshCw className={`h-4 w-4 ${list.isFetching ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {legacy ? (
              <Tabs value={oldTabValue} onValueChange={(v) => update({ status: v === "all" ? null : v })}>
                <TabsList className="h-auto flex-wrap justify-start">
                  {LIST_TABS.map((t) => {
                    const n = t.key === "all" ? allCount(data?.counts) : data?.counts?.[t.key];
                    return (
                      <TabsTrigger key={t.key} value={t.key}>
                        {t.label}
                        {data ? <span className="ml-1 text-muted-foreground">{n ?? 0}</span> : null}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </Tabs>
            ) : (
              <Tabs value={newTabValue} onValueChange={pickTab}>
                <TabsList className="h-auto flex-wrap justify-start">
                  {[...CONVERSION_TABS, WITH_ACCOUNT_TAB].map((t) => (
                    <TabsTrigger key={t.key} value={t.key}>
                      {t.label}
                      {data ? <span className="ml-1 text-muted-foreground">{tabCount(data, t.key)}</span> : null}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            )}
            <Button
              variant={filters.status === "job_seeker" ? "default" : "outline"}
              size="sm"
              onClick={() => update({ status: filters.status === "job_seeker" ? null : "job_seeker" })}
            >
              Job seeker
            </Button>
          </div>

          {onReview && (
            <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Needs review filters">
              <div className="space-y-1">
                <Label htmlFor="leads-reason" className="text-xs text-muted-foreground">
                  Reason
                </Label>
                <Select
                  value={filters.reason ?? ALL_REASONS}
                  onValueChange={(v) => update({ reason: v === ALL_REASONS ? null : v })}
                >
                  <SelectTrigger id="leads-reason" className="w-[300px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_REASONS}>All reasons</SelectItem>
                    {CONVERSION_REASONS.map((r: ConversionReason) => (
                      <SelectItem key={r} value={r}>
                        {reasonLabel(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Popover open={holderOpen} onOpenChange={setHolderOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" title="Leads held for one recruiter">
                    <UserRound className="mr-1 h-4 w-4" />
                    Holder
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80">
                  {holderOpen && <RecruiterPicker value={null} onPick={pickHolder} />}
                </PopoverContent>
              </Popover>
            </div>
          )}

          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Company, role, name, phone or email"
                className="pl-10"
                aria-label="Search leads"
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="leads-from" className="text-xs text-muted-foreground">
                  Received from
                </Label>
                <Input
                  id="leads-from"
                  type="date"
                  className="w-[150px]"
                  value={filters.from ?? ""}
                  max={filters.to}
                  onChange={(e) => update({ from: e.target.value || null })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="leads-to" className="text-xs text-muted-foreground">
                  to
                </Label>
                <Input
                  id="leads-to"
                  type="date"
                  className="w-[150px]"
                  value={filters.to ?? ""}
                  min={filters.from}
                  onChange={(e) => update({ to: e.target.value || null })}
                />
              </div>
              <Popover open={recruiterOpen} onOpenChange={setRecruiterOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <UserRound className="mr-1 h-4 w-4" />
                    Recruiter
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80">
                  {recruiterOpen && <RecruiterPicker value={null} onPick={pickRecruiter} />}
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {filters.recruiterId && (
                <FilterChip
                  label={`Recruiter: ${params.get("rname") || "selected"}`}
                  onClear={() => update({ recruiter: null, rname: null })}
                />
              )}
              {onReview && filters.reason && (
                <FilterChip label={`Reason: ${reasonLabel(filters.reason)}`} onClear={() => update({ reason: null })} />
              )}
              {onReview && filters.holdFor && (
                <FilterChip
                  label={`Holder: ${params.get("hname") || "selected"}`}
                  onClear={() => update({ holder: null, hname: null })}
                />
              )}
              {filters.campaign && (
                <FilterChip label={`Campaign: ${filters.campaign}`} onClear={() => update({ campaign: null })} />
              )}
              {filters.batchId && (
                <FilterChip
                  label={`Upload: ${params.get("bname") || "selected"}`}
                  onClear={() => update({ batch: null, bname: null })}
                />
              )}
              {(filters.from || filters.to) && (
                <FilterChip
                  label={`Received ${filters.from ?? "…"} to ${filters.to ?? "…"}`}
                  onClear={() => update({ from: null, to: null })}
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  update({
                    q: null,
                    campaign: null,
                    recruiter: null,
                    rname: null,
                    batch: null,
                    bname: null,
                    from: null,
                    to: null,
                    reason: null,
                    holder: null,
                    hname: null,
                  });
                }}
              >
                Clear all
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {list.isError && !unknownTab ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{list.error instanceof Error ? list.error.message : "Could not load the leads"}</span>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.isPending || unknownTab ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (
            <>
              {onReady && (
                <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Convert ready leads">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={picked.size === 0 || convertMany.isPending}
                    onClick={() => setConvertAsk("selected")}
                  >
                    Convert selected{picked.size > 0 ? ` (${picked.size})` : ""}
                  </Button>
                  <Button size="sm" disabled={readyTotal === 0 || convertMany.isPending} onClick={() => setConvertAsk("all")}>
                    <Zap className="mr-1 h-4 w-4" />
                    Convert all ready ({readyTotal})
                  </Button>
                  {hasFilters && (
                    <span className="text-xs text-muted-foreground">Only the ready leads that match the filters above.</span>
                  )}
                </div>
              )}
              <LeadsTable
                rows={rows}
                dimmed={list.isFetching}
                emptyText={emptyText}
                conversionTabs={!legacy}
                showReason={onReview}
                selected={onReady ? picked : undefined}
                onSelect={onReady ? select : undefined}
                onOpen={(l) => openLead(l.id)}
                onRelease={(l) => setPending({ kind: "release", lead: l })}
                onRemove={(l) => setPending({ kind: "remove", lead: l })}
                onCampaign={(name) => update({ campaign: name })}
              />
              {data && totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Page {page} of {totalPages} · {data.meta.total} leads
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => update({ page: String(page + 1) })}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <LeadDrawer
        leadId={leadId}
        onClose={() => openLead(null)}
        onRelease={(l) => setPending({ kind: "release", lead: l })}
        onRemove={(l) => setPending({ kind: "remove", lead: l })}
      />

      <CityNamesSheet open={citiesOpen} onClose={() => setCitiesOpen(false)} />

      <BatchesSheet
        open={batchesOpen}
        onClose={() => setBatchesOpen(false)}
        onPick={(b) => {
          update({ batch: b.id, bname: b.fileName, status: null });
          setBatchesOpen(false);
        }}
      />

      <ReasonDialog
        open={convertAsk !== null}
        title={
          convertAsk === "all"
            ? `Convert all ${askCount} ready ${askCount === 1 ? "lead" : "leads"}?`
            : `Convert ${askCount} selected ${askCount === 1 ? "lead" : "leads"}?`
        }
        description={`${convertManySentence(askCount, jobsWaitForEmployer(rows[0]))} A lead whose employer is already on FitMyJob gets a job on their account instead.`}
        confirmLabel="Convert"
        hideReason
        onCancel={() => setConvertAsk(null)}
        onConfirm={async () => {
          const body: AdLeadConvertMany = convertAsk === "all" ? convertAllBody(filters) : { ids: [...picked] };
          await convertMany.mutateAsync(body).catch(() => {});
        }}
      />
      <ReasonDialog
        open={pending?.kind === "remove"}
        title="Remove this lead?"
        description={`${pending?.lead.form.companyName || "This lead"} leaves the Job desk (or the recruiter who took it) for good. It stays here under Removed.`}
        confirmLabel="Remove lead"
        destructive
        reasonRequired
        onCancel={() => setPending(null)}
        onConfirm={async (reason) => {
          if (pending) await act.mutateAsync({ kind: "remove", id: pending.lead.id, reason }).catch(() => {});
        }}
      />
      <ReasonDialog
        open={pending?.kind === "release"}
        title="Release to the Job desk?"
        description={`${pending?.lead.form.companyName || "This lead"} goes back on the Job desk. Its steps and history stay; the next recruiter carries on from there.`}
        confirmLabel="Release"
        onCancel={() => setPending(null)}
        onConfirm={async (reason) => {
          if (pending) await act.mutateAsync({ kind: "release", id: pending.lead.id, reason }).catch(() => {});
        }}
      />
    </div>
  );
};

export default EmployerLeads;
