// src/pages/admin/management/Institutes.tsx
// Institute module 4.1 (docs/institute-module/phases/04.1): Management → Institutes.
// Every institute that signed up, newest first; search by name or owner email, filter
// by status; a row opens the drawer (?open=) with details, links and Suspend /
// Reactivate. The URL is the state (?q&status&page&open). Toasts: sonner.
import React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { institutesAdminApi, institutesAdminKeys } from "@/api/institutesAdmin";
import type { InstituteStatusFilter } from "@/types/institutesAdmin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import InstitutesTable from "@/components/admin/institutes/InstitutesTable";
import InstituteDrawer from "@/components/admin/institutes/InstituteDrawer";
import {
  SEARCH_MAX,
  STATUS_OPTIONS,
  emptyText,
  pagerText,
  readListParams,
  searchTooShort,
  toApiParams,
  totalPages,
} from "@/components/admin/institutes/institutesFormat";

const Institutes: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const filters = readListParams(params);
  const openId = params.get("open");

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
  const [search, setSearch] = React.useState(filters.q);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (filters.q !== search.trim()) update({ q: search.trim() || null });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const apiParams = toApiParams(filters);
  const list = useQuery({
    queryKey: institutesAdminKeys.list(apiParams),
    queryFn: () => institutesAdminApi.list(apiParams),
    placeholderData: (prev) => prev,
  });

  const data = list.data;
  const rows = data?.rows ?? [];
  const meta = data?.meta;
  const pages = meta ? totalPages(meta) : 1;
  const page = filters.page;

  // A page past the end (after a filter change elsewhere): step back to the last page.
  React.useEffect(() => {
    if (data && !list.isFetching && rows.length === 0 && page > 1) update({ page: pages > 1 ? String(pages) : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, list.isFetching, rows.length, page, pages]);

  const openInstitute = (id: string | null) => update({ open: id }, true);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Institutes</h1>
        <p className="mt-1 text-muted-foreground">
          Colleges, schools and training centres on FitMyJob for Institutes. Students join them through invite links.
        </p>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>All institutes</CardTitle>
              <CardDescription>Newest first. Click a row to see its details and links.</CardDescription>
            </div>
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

          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex-1 space-y-1">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  maxLength={SEARCH_MAX}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Institute name or owner email"
                  className="pl-10"
                  aria-label="Search institutes"
                  aria-describedby="institutes-search-hint"
                />
              </div>
              {searchTooShort(search) && (
                <p id="institutes-search-hint" className="text-xs text-muted-foreground">
                  Type at least 2 characters.
                </p>
              )}
            </div>
            <Select
              value={filters.status}
              onValueChange={(v) => update({ status: v === "all" ? null : (v as InstituteStatusFilter) })}
            >
              <SelectTrigger className="w-full sm:w-[180px]" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.value === "all" ? "All statuses" : o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {list.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{list.error instanceof Error ? list.error.message : "Could not load the institutes"}</span>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.isPending ? (
            <div className="space-y-3" aria-label="Loading institutes">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <>
              <InstitutesTable
                rows={rows}
                dimmed={list.isFetching}
                emptyText={emptyText(filters)}
                onOpen={(r) => openInstitute(r.id)}
              />
              {meta && meta.total > 0 && (
                <div className="mt-6 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{pagerText(meta)}</span>
                  {pages > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => update({ page: page - 1 > 1 ? String(page - 1) : null })}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!meta.hasMore}
                        onClick={() => update({ page: String(page + 1) })}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <InstituteDrawer instituteId={openId} onClose={() => openInstitute(null)} />
    </div>
  );
};

export default Institutes;
