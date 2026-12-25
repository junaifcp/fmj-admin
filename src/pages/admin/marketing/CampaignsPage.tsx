// Email marketing (docs/email-marketing-ses 2.4): every campaign and its state.
// /admin/marketing/campaigns. Tabs by state (Sending includes paused), search, 20 a page,
// and Open, Edit, Duplicate and Cancel. Refetches every 15 s while a row on screen is
// sending or scheduled.
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Ban, Copy, ExternalLink, MoreVertical, Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingCampaignSummary } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { audienceKindLabel, formatCount } from "@/components/admin/marketing/audience";
import {
  CAMPAIGN_TABS,
  CANCELLABLE_STATUSES,
  EDITABLE_STATUSES,
  LIVE_STATUSES,
  campaignWhen,
  formatRate,
  formatWhen,
} from "@/components/admin/marketing/campaignText";
import { CampaignStatusBadge } from "@/components/admin/marketing/CampaignStatusBadge";
import { CancelCampaignDialog } from "@/components/admin/marketing/CancelCampaignDialog";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { MARKETING_PATHS, campaignEditPath, campaignReportPath } from "@/components/admin/marketing/paths";
import { useCampaignActions } from "@/components/admin/marketing/useCampaignActions";

const PAGE_SIZE = 20;
const NEW_CAMPAIGN = `${MARKETING_PATHS.campaigns}/new`;

/** Who it went to: the kind, and once it started, how many were queued. */
function audienceText(c: MarketingCampaignSummary) {
  const kind = audienceKindLabel(c.audience?.kind);
  return c.counts?.queued ? `${kind} · ${formatCount(c.counts.queued)}` : kind;
}

export default function CampaignsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState(CAMPAIGN_TABS[0].value);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [toCancel, setToCancel] = useState<MarketingCampaignSummary | null>(null);
  const actions = useCampaignActions();

  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [tab, search]);

  const status = CAMPAIGN_TABS.find((t) => t.value === tab)?.status ?? "";
  const list = useQuery({
    queryKey: ["marketing-campaigns", { status, search, page }],
    queryFn: () => marketingAdminApi.listCampaigns({ status, search, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.items.some((c) => LIVE_STATUSES.includes(c.status)) ? 15_000 : false),
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const noneAtAll = !list.isLoading && total === 0 && !search && tab === "all";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Campaigns</h1>
          <p className="mt-1 text-muted-foreground">Marketing emails to candidates, employers, recruiters or a contact list.</p>
        </div>
        <Button asChild>
          <Link to={NEW_CAMPAIGN}>
            <Plus className="mr-1 h-4 w-4" /> New campaign
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              {CAMPAIGN_TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by name or utm_campaign"
            aria-label="Search campaigns"
            className="pl-9"
          />
        </div>
      </div>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : noneAtAll ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <p className="text-muted-foreground" data-testid="campaigns-empty">
              No campaigns yet. Make one from a template.
            </p>
            <Button asChild>
              <Link to={NEW_CAMPAIGN}>New campaign</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="min-w-0 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap lg:table-cell">Audience</TableHead>
                <TableHead className="w-px whitespace-nowrap">Status</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap md:table-cell">When (IST)</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap text-right sm:table-cell">Sent</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap text-right xl:table-cell">Delivered</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap text-right lg:table-cell">Clicks</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap text-right xl:table-cell">Unsub</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isLoading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={9}>
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!list.isLoading && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-muted-foreground" data-testid="campaigns-none">
                    {search ? `No campaigns match "${search}".` : "No campaigns here."}
                  </TableCell>
                </TableRow>
              )}
              {items.map((c) => {
                const when = campaignWhen(c);
                return (
                  <TableRow
                    key={c._id}
                    data-testid="campaign-row"
                    data-status={c.status}
                    className="cursor-pointer"
                    onClick={() => navigate(campaignReportPath(c._id))}
                  >
                    <TableCell className="max-w-0">
                      <Link
                        to={campaignReportPath(c._id)}
                        className="block truncate font-medium hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground lg:hidden">{audienceText(c)}</p>
                      <p className="truncate text-xs text-muted-foreground md:hidden">{formatWhen(c)}</p>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground lg:table-cell">{audienceText(c)}</TableCell>
                    <TableCell>
                      <CampaignStatusBadge status={c.status} pausedReason={c.pausedReason} />
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground md:table-cell" title={when.at ? formatIst(when.at) : undefined}>
                      {formatWhen(c)}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatCount(c.counts?.sent ?? 0)}</TableCell>
                    <TableCell className="hidden text-right tabular-nums xl:table-cell">{formatRate(c.rates?.deliveryRate)}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{formatRate(c.rates?.clickRate)}</TableCell>
                    <TableCell className="hidden text-right tabular-nums xl:table-cell">{formatRate(c.rates?.unsubscribeRate)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Actions for ${c.name}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => navigate(campaignReportPath(c._id))}>
                            <ExternalLink className="mr-2 h-4 w-4" /> Open
                          </DropdownMenuItem>
                          {EDITABLE_STATUSES.includes(c.status) && (
                            <DropdownMenuItem onSelect={() => navigate(campaignEditPath(c._id))}>
                              <Pencil className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onSelect={() => actions.duplicate.mutate(c._id)} disabled={actions.duplicate.isPending}>
                            <Copy className="mr-2 h-4 w-4" /> Duplicate
                          </DropdownMenuItem>
                          {CANCELLABLE_STATUSES.includes(c.status) && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToCancel(c)}>
                                <Ban className="mr-2 h-4 w-4" /> Cancel
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
              <span>
                Page {page} of {pages} · {formatCount(total)} campaigns
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <CancelCampaignDialog
        name={toCancel?.name}
        open={!!toCancel}
        onOpenChange={(open) => !open && setToCancel(null)}
        pending={actions.cancel.isPending}
        onConfirm={() =>
          toCancel && actions.cancel.mutate(toCancel._id, { onSettled: () => setToCancel(null) })
        }
      />
    </div>
  );
}
