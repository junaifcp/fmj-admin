// src/pages/admin/recruiters/Jobs.tsx
// Recruiter admin 7.2: every job on FitMyJob, with a moderation queue.
// All filters live in the URL so other pages can link here pre-filtered
// (e.g. ?tab=all&posterStatus=failed&status=active, ?recruiterId=...).
// Admin job pipeline 3.1: a row opens the job's page; the old side panel is gone and
// ?open=<jobId> links redirect to the page.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { adminJobsApi } from "@/api/adminJobs";
import type {
  AdminJobFilters,
  AdminJobRow,
  AdminJobsResult,
  JobModerationStatus,
} from "@/types/recruiterAdmin";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronLeft, ChevronRight, ExternalLink, RefreshCw, Search, X } from "lucide-react";
import { CompanyVerificationBadge } from "@/components/admin/recruiters/RecruiterBits";
import {
  AutoFlagChips,
  JobActionsMenu,
  ModerationBadge,
} from "@/components/admin/recruiters/JobModeration";
import { fmtDate } from "@/components/admin/recruiters/recruiterFormat";
import { PersonLink } from "@/components/admin/jobPipeline/JobDetailsPanel";
import { jobDetailPath } from "@/routes/paths";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkTagBar, JobTagBadges } from "@/components/admin/recruiters/JobTags";
import { JobApplyBadges } from "@/components/admin/recruiters/JobApplySettings";
import { useJobTagOptions } from "@/components/admin/recruiters/jobTagOptions";

type Tab = "flagged" | "removed" | "all";
const TABS: { value: Tab; label: string }[] = [
  { value: "flagged", label: "Flagged" },
  { value: "removed", label: "Removed" },
  { value: "all", label: "All" },
];
const PAGE_SIZE = 20;
const ALL = "all";

/** URL keys that are plain filters (sent to the API as-is). */
const FILTER_KEYS = [
  "status",
  "type",
  "posterStatus",
  "postedByRole",
  "companyVerified",
  "city",
  "from",
  "to",
  "minApplications",
  "recruiterId",
  "companyId",
  // Job tags 2.2: one tag id.
  "tagId",
  // External apply jobs 2.1.
  "applyMode",
  "noindex",
] as const;

const SELECTS: { key: (typeof FILTER_KEYS)[number]; label: string; options: [string, string][] }[] = [
  { key: "status", label: "Status", options: [["active", "Active"], ["paused", "Paused"], ["closed", "Closed"]] },
  {
    key: "type",
    label: "Type",
    options: [["full-time", "Full-time"], ["part-time", "Part-time"], ["contract", "Contract"], ["internship", "Internship"], ["work-from-home", "Work from home"]],
  },
  { key: "postedByRole", label: "Posted by", options: [["recruiter", "Recruiters"], ["employer", "Employers"]] },
  {
    key: "companyVerified",
    label: "Company",
    options: [["pending", "Company pending"], ["verified", "Company verified"], ["rejected", "Company rejected"]],
  },
  { key: "posterStatus", label: "Poster", options: [["ready", "Poster ready"], ["pending", "Poster pending"], ["failed", "Poster failed"]] },
  // External apply jobs 2.1: where candidates apply, and Google indexing.
  { key: "applyMode", label: "Apply", options: [["external", "Company site"], ["onsite", "FitMyJob"]] },
  { key: "noindex", label: "Google", options: [["1", "Hidden"], ["0", "Indexed"]] },
];

const JobsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: Tab = tabParam === "removed" || tabParam === "all" || tabParam === "flagged" ? tabParam : "flagged";
  const [searchInput, setSearchInput] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AdminJobsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const navigate = useNavigate();
  // Admin job pipeline 3.1: old ?open=<jobId> links land on the job's page.
  const openParam = params.get("open");
  // Job tags 2.2: the job tags (filter, bulk menus) and the selected rows on this page.
  const { tags: jobTags } = useJobTagOptions();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const setParam = useCallback(
    (key: string, value?: string) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  // Debounced search into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== searchInput.trim()) setParam("q", searchInput.trim() || undefined);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, params, setParam]);

  const filters: AdminJobFilters = useMemo(() => {
    const f: Record<string, string> = {};
    for (const k of FILTER_KEYS) {
      const v = params.get(k);
      if (v) f[k] = v;
    }
    const q = params.get("q");
    if (q) f.q = q;
    if (f.from) f.from = new Date(`${f.from}T00:00:00`).toISOString();
    if (f.to) f.to = new Date(`${f.to}T23:59:59.999`).toISOString();
    if (tab !== "all") f.moderation = tab as JobModerationStatus;
    return f as AdminJobFilters;
  }, [params, tab]);

  useEffect(() => setPage(1), [filters]);
  // A selection belongs to one page of one filter set.
  useEffect(() => setSelected(new Set()), [page, filters]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    adminJobsApi
      .list(page, PAGE_SIZE, filters, { signal: ctrl.signal })
      .then((r) => {
        setResult(r);
        // Flagged is the default only while something is flagged.
        if (!tabParam && tab === "flagged" && r.counts.flagged === 0) setParam("tab", "all");
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : "Failed to load jobs");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
    // setParam/tabParam are read at response time only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters, reloadKey]);

  const afterAction = () => {
    setReloadKey((n) => n + 1);
  };

  const rows = result?.data ?? [];
  const counts = result?.counts;
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r._id));
  const toggleRow = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const togglePage = (on: boolean) => setSelected(on ? new Set(rows.map((r) => r._id)) : new Set());
  const tagFilterName = jobTags.find((t) => t._id === params.get("tagId"))?.name;
  const activeFilterCount = FILTER_KEYS.filter((k) => params.get(k)).length + (params.get("q") ? 1 : 0);
  const clearFilters = () => {
    const next = new URLSearchParams();
    if (tabParam) next.set("tab", tabParam);
    setSearchInput("");
    setParams(next, { replace: true });
  };

  if (openParam) return <Navigate replace to={jobDetailPath(openParam)} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Jobs</h1>
        <p className="text-muted-foreground mt-1">Every job on FitMyJob, and the moderation queue</p>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Moderation</CardTitle>
              <CardDescription>
                Flagged jobs stay live. Removed jobs are hidden everywhere public.
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReloadKey((n) => n + 1)}
              disabled={loading}
              aria-label="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>

          <Tabs value={tab} onValueChange={(v) => setParam("tab", v)}>
            <TabsList>
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {counts && (
                    <span className="ml-1 text-muted-foreground">
                      ({t.value === "all" ? counts.all : counts[t.value]})
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Job title or company"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            {SELECTS.map((s) => (
              <Select
                key={s.key}
                value={params.get(s.key) ?? ALL}
                onValueChange={(v) => setParam(s.key, v === ALL ? undefined : v)}
              >
                <SelectTrigger className="w-40" aria-label={s.label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{`${s.label}: all`}</SelectItem>
                  {s.options.map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
            <Select
              value={params.get("tagId") ?? ALL}
              onValueChange={(v) => setParam("tagId", v === ALL ? undefined : v)}
            >
              <SelectTrigger className="w-40" aria-label="Tag">
                <SelectValue placeholder="Tag: one tag" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tag: all</SelectItem>
                {jobTags.map((t) => (
                  <SelectItem key={t._id} value={t._id}>
                    {t.name}
                    {t.showToCandidates ? "" : " (hidden)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              key={`city-${params.get("city") ?? ""}`}
              placeholder="City"
              defaultValue={params.get("city") ?? ""}
              onBlur={(e) => setParam("city", e.target.value.trim() || undefined)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setParam("city", (e.target as HTMLInputElement).value.trim() || undefined);
              }}
              className="w-32"
              aria-label="City"
            />
            <Input
              key={`min-${params.get("minApplications") ?? ""}`}
              type="number"
              min={0}
              placeholder="Min apps"
              defaultValue={params.get("minApplications") ?? ""}
              onBlur={(e) => setParam("minApplications", e.target.value || undefined)}
              className="w-28"
              aria-label="Minimum applications"
            />
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              Created
              <input
                type="date"
                aria-label="Created from"
                value={params.get("from") ?? ""}
                onChange={(e) => setParam("from", e.target.value || undefined)}
                className="px-3 py-2 border border-input rounded-md text-sm bg-background text-foreground"
              />
              to
              <input
                type="date"
                aria-label="Created to"
                value={params.get("to") ?? ""}
                onChange={(e) => setParam("to", e.target.value || undefined)}
                className="px-3 py-2 border border-input rounded-md text-sm bg-background text-foreground"
              />
            </div>
            {params.get("recruiterId") && (
              <Button variant="outline" size="sm" onClick={() => setParam("recruiterId")}>
                One recruiter <X className="h-4 w-4 ml-1" />
              </Button>
            )}
            {params.get("companyId") && (
              <Button variant="outline" size="sm" onClick={() => setParam("companyId")}>
                One company <X className="h-4 w-4 ml-1" />
              </Button>
            )}
            {params.get("tagId") && (
              <Button variant="outline" size="sm" onClick={() => setParam("tagId")}>
                {tagFilterName ? `Tag: ${tagFilterName}` : "One tag"} <X className="h-4 w-4 ml-1" />
              </Button>
            )}
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {loading && !result ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <>
              {selected.size > 0 && (
                <>
                  {!params.get("companyId") && (
                    <p className="mb-2 text-xs text-muted-foreground">
                      Tip: filter by company, then select all to tag a company's jobs.
                    </p>
                  )}
                  <BulkTagBar
                    selectedIds={[...selected]}
                    tags={jobTags}
                    onClear={() => setSelected(new Set())}
                    onDone={afterAction}
                  />
                </>
              )}
              <div className="overflow-x-auto">
                <Table className={loading ? "opacity-60" : undefined}>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">
                        <Checkbox
                          // Ticked only for the whole page: this Checkbox draws a check for
                          // "indeterminate" too, which would read as "all selected".
                          checked={allSelected}
                          onCheckedChange={(on) => togglePage(on === true)}
                          disabled={rows.length === 0}
                          aria-label="Select this page"
                        />
                      </TableHead>
                      <TableHead>Job</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead>Posted by</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Moderation</TableHead>
                      <TableHead className="text-right">Apps</TableHead>
                      <TableHead>Poster</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                          {tab === "flagged" ? "Nothing flagged" : "No jobs match these filters"}
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((j: AdminJobRow) => (
                      <TableRow
                        key={j._id}
                        className="cursor-pointer"
                        data-state={selected.has(j._id) ? "selected" : undefined}
                        onClick={() => navigate(jobDetailPath(j._id))}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selected.has(j._id)}
                            onCheckedChange={(on) => toggleRow(j._id, on === true)}
                            aria-label={`Select ${j.title}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-medium flex items-center gap-1">
                            {/* A real link: cmd/middle-click opens the job in a new tab. */}
                            <Link
                              to={jobDetailPath(j._id)}
                              className="hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {j.title}
                            </Link>
                            {j.publicUrl && j.moderation.status !== "removed" && (
                              <a
                                href={j.publicUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                aria-label="Open public job page"
                                className="text-muted-foreground hover:text-primary"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <JobApplyBadges applyMode={j.applyMode} noindex={j.noindex} />
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {[j.city, j.type].filter(Boolean).join(" · ") || "—"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">{j.company?.name ?? "—"}</div>
                          {j.company && <CompanyVerificationBadge value={j.company.verified} />}
                        </TableCell>
                        <TableCell>
                          <JobTagBadges tags={j.tags} />
                        </TableCell>
                        <TableCell className="text-sm">
                          <PersonLink p={j.postedBy} />
                          <div className="text-xs text-muted-foreground capitalize">
                            {j.postedBy?.role ?? ""}
                            {j.assignedRecruiter && (
                              <>
                                {" "}· claimed by <PersonLink p={j.assignedRecruiter} />
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="capitalize text-sm">{j.status}</TableCell>
                        <TableCell>
                          <ModerationBadge status={j.moderation.status} />
                          <AutoFlagChips flags={j.moderation.autoFlags} />
                        </TableCell>
                        <TableCell className="text-right">{j.applicationCount}</TableCell>
                        <TableCell className="text-sm capitalize">
                          {j.posterStatus === "failed" ? (
                            <span className="text-destructive">Failed</span>
                          ) : (
                            j.posterStatus ?? "—"
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{fmtDate(j.createdAt)}</TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <JobActionsMenu
                            jobId={j._id}
                            jobTitle={j.title}
                            status={j.status}
                            moderationStatus={j.moderation.status}
                            posterStatus={j.posterStatus}
                            onDone={afterAction}
                            tags={j.tags ?? []}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {result && result.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 text-sm">
                  <span className="text-muted-foreground">
                    Page {result.pagination.page} of {result.pagination.totalPages} · {result.pagination.total} jobs
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => p - 1)}
                      disabled={page <= 1 || loading}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => p + 1)}
                      disabled={page >= result.pagination.totalPages || loading}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default JobsPage;
