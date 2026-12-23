// src/pages/admin/management/EmployerLeads.tsx
// Meta employer leads 2.1 (docs/meta-employer-leads/phases/02.1): Management → Employer
// leads. Upload the Meta export (preview, then Import) and follow each lead. Recruiters
// take them from the Job desk and send the sign-up link. The lead links to the company
// when the employer signs up (docs/recruiter-posting-removal). Filters live in the URL;
// ?lead= opens the drawer. Toasts: sonner.
import React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, History, RefreshCw, Search, UserRound, X } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { AdLeadItem } from "@/types/employerAdLeads";
import type { RecruiterListRow } from "@/types/recruiterAdmin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecruiterPicker } from "@/components/admin/recruiters/DeskActions";
import { ReasonDialog } from "@/components/admin/recruiters/RecruiterBits";
import { personName } from "@/components/admin/recruiters/recruiterFormat";
import UploadCard from "@/components/admin/employerLeads/UploadCard";
import LeadsTable from "@/components/admin/employerLeads/LeadsTable";
import LeadDrawer from "@/components/admin/employerLeads/LeadDrawer";
import BatchesSheet from "@/components/admin/employerLeads/BatchesSheet";
import { allCount, LIST_TABS, readListParams } from "@/components/admin/employerLeads/employerLeadsFormat";

const PAGE_SIZE = 50;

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

  const listParams = { ...filters, limit: PAGE_SIZE };
  const list = useQuery({
    queryKey: employerAdLeadKeys.list(listParams),
    queryFn: () => employerAdLeadsApi.list(listParams),
    placeholderData: (prev) => prev,
  });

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

  const [recruiterOpen, setRecruiterOpen] = React.useState(false);
  const [batchesOpen, setBatchesOpen] = React.useState(false);

  const data = list.data;
  const rows = data?.items ?? [];
  const totalPages = data?.meta?.totalPages ?? 1;
  const page = filters.page;
  const tabValue = filters.status && filters.status !== "job_seeker" ? filters.status : filters.status ? "" : "all";
  const hasFilters = !!(filters.q || filters.campaign || filters.recruiterId || filters.batchId || filters.from || filters.to);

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
            <Tabs value={tabValue} onValueChange={(v) => update({ status: v === "all" ? null : v })}>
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
            <Button
              variant={filters.status === "job_seeker" ? "default" : "outline"}
              size="sm"
              onClick={() => update({ status: filters.status === "job_seeker" ? null : "job_seeker" })}
            >
              Job seeker
            </Button>
          </div>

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
                  update({ q: null, campaign: null, recruiter: null, rname: null, batch: null, bname: null, from: null, to: null });
                }}
              >
                Clear all
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {list.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{list.error instanceof Error ? list.error.message : "Could not load the leads"}</span>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (
            <>
              <LeadsTable
                rows={rows}
                dimmed={list.isFetching}
                emptyText={
                  hasFilters || filters.status
                    ? "No leads match these filters"
                    : "No employer leads yet. Upload the Meta export."
                }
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

      <BatchesSheet
        open={batchesOpen}
        onClose={() => setBatchesOpen(false)}
        onPick={(b) => {
          update({ batch: b.id, bname: b.fileName, status: null });
          setBatchesOpen(false);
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
