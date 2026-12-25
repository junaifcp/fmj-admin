// A campaign's recipients (GET /campaigns/:id/recipients), docs/email-marketing-ses 2.4:
// filter by status or what happened after the send, search by the start of the address,
// 20 a page. A table from `md`; stacked rows on a phone.
import React, { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingRecipientFilter, MarketingRecipientRow } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "./audience";
import { RECIPIENT_FILTERS, ROLE_LABEL, SKIP_REASON } from "./campaignText";
import { MarketingErrorNotice } from "./MarketingErrorNotice";

const PAGE_SIZE = 20;
const at = (v?: string) => (v ? formatIst(v, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "");

const EVENTS: { key: keyof MarketingRecipientRow; label: string }[] = [
  { key: "sentAt", label: "Sent" },
  { key: "deliveredAt", label: "Delivered" },
  { key: "openedAt", label: "Opened" },
  { key: "clickedAt", label: "Clicked" },
  { key: "bouncedAt", label: "Bounced" },
  { key: "complainedAt", label: "Complained" },
  { key: "unsubscribedAt", label: "Unsubscribed" },
];

function StatusCell({ r }: { r: MarketingRecipientRow }) {
  const tone =
    r.status === "failed" || r.bouncedAt || r.complainedAt
      ? "border-red-200 bg-red-50 text-red-800"
      : r.status === "skipped"
        ? "border-slate-200 bg-slate-50 text-slate-600"
        : r.status === "sent"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-blue-200 bg-blue-50 text-blue-800";
  const label = r.status.charAt(0).toUpperCase() + r.status.slice(1);
  return (
    <span className="flex flex-col items-start gap-0.5">
      <Badge variant="outline" className={cn("font-medium", tone)}>
        {label}
      </Badge>
      {r.skipReason && <span className="text-xs text-muted-foreground">{SKIP_REASON[r.skipReason] ?? r.skipReason}</span>}
      {r.bounceType && <span className="text-xs text-muted-foreground">{r.bounceType} bounce</span>}
    </span>
  );
}

export function RecipientsTable({ campaignId, live }: { campaignId: string; live: boolean }) {
  const [status, setStatus] = useState<MarketingRecipientFilter | "">("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim().toLowerCase()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [status, search]);

  const list = useQuery({
    queryKey: ["marketing-recipients", campaignId, { status, search, page }],
    queryFn: () => marketingAdminApi.listRecipients(campaignId, { status, search, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: live ? 15_000 : false,
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="space-y-3" aria-label="Recipients" data-testid="recipients">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">
          Recipients <span className="text-sm font-normal text-muted-foreground">· {formatCount(total)}</span>
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={status || "all"} onValueChange={(v) => setStatus(v === "all" ? "" : (v as MarketingRecipientFilter))}>
            <SelectTrigger className="sm:w-44" aria-label="Filter recipients" id="recipient-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RECIPIENT_FILTERS.map((f) => (
                <SelectItem key={f.value || "all"} value={f.value || "all"}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Email starts with…"
              aria-label="Search recipients by email"
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : (
        <div className="rounded-lg border">
          {/* md and up: the full table, scrolling sideways inside its box if it must */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  {EVENTS.map((e) => (
                    <TableHead key={e.key} className="whitespace-nowrap">
                      {e.label}
                    </TableHead>
                  ))}
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.isLoading &&
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={11}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
                {!list.isLoading && !items.length && (
                  <TableRow>
                    <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                      {search || status ? "Nobody matches." : "No recipients yet. They're written when the campaign starts."}
                    </TableCell>
                  </TableRow>
                )}
                {items.map((r) => (
                  <TableRow key={r._id} data-testid="recipient-row">
                    <TableCell className="max-w-[16rem]">
                      <p className="truncate font-medium" title={r.email}>
                        {r.email}
                      </p>
                      {(r.firstName || r.lastName) && (
                        <p className="truncate text-xs text-muted-foreground">{[r.firstName, r.lastName].filter(Boolean).join(" ")}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{ROLE_LABEL[r.role] ?? r.role}</TableCell>
                    <TableCell>
                      <StatusCell r={r} />
                    </TableCell>
                    {EVENTS.map((e) => (
                      <TableCell key={e.key} className="whitespace-nowrap text-xs tabular-nums text-muted-foreground" title={r[e.key] ? formatIst(r[e.key] as string) : undefined}>
                        {at(r[e.key] as string | undefined) || "—"}
                      </TableCell>
                    ))}
                    <TableCell className="max-w-[14rem] text-xs text-red-700">
                      <span className="line-clamp-2" title={r.error}>
                        {r.error || ""}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* phone: one stacked row per person */}
          <ul className="divide-y md:hidden">
            {list.isLoading && (
              <li className="p-3">
                <Skeleton className="h-10 w-full" />
              </li>
            )}
            {!list.isLoading && !items.length && (
              <li className="p-6 text-center text-sm text-muted-foreground">{search || status ? "Nobody matches." : "No recipients yet."}</li>
            )}
            {items.map((r) => {
              const happened = EVENTS.filter((e) => r[e.key]);
              return (
                <li key={r._id} className="space-y-1.5 p-3" data-testid="recipient-item">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.email}</p>
                      <p className="text-xs text-muted-foreground">{ROLE_LABEL[r.role] ?? r.role}</p>
                    </div>
                    <StatusCell r={r} />
                  </div>
                  {happened.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {happened.map((e) => `${e.label} ${at(r[e.key] as string)}`).join(" · ")}
                    </p>
                  )}
                  {r.error && <p className="text-xs text-red-700">{r.error}</p>}
                </li>
              );
            })}
          </ul>

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
              <span>
                Page {page} of {pages}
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
        </div>
      )}
    </section>
  );
}
