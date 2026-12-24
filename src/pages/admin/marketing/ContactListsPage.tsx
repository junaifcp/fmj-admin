// Email marketing (docs/email-marketing-ses 2.5, locked 5 and 23): imported contact lists.
// /admin/marketing/contact-lists. Active and archived tabs, 20 a page, and Import list,
// which also opens from ?import=1 (the overview's quick action). A row opens the list.
// A list uploaded in the campaign wizard (2.6) names the template it was uploaded for.
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingContactList } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "@/components/admin/marketing/audience";
import { ContactListStatusBadge } from "@/components/admin/marketing/ContactListStatusBadge";
import { ImportContactListDialog } from "@/components/admin/marketing/ImportContactListDialog";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { contactListPath } from "@/components/admin/marketing/paths";

const PAGE_SIZE = 20;
type ListTab = "active" | "archived";

export default function ContactListsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<ListTab>("active");
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);

  // ?import=1 opens the dialog once, then leaves the address clean.
  useEffect(() => {
    if (params.get("import") !== "1") return;
    setImportOpen(true);
    const next = new URLSearchParams(params);
    next.delete("import");
    setParams(next, { replace: true });
  }, [params, setParams]);
  useEffect(() => setPage(1), [tab]);

  const list = useQuery({
    queryKey: ["marketing-contact-lists", { status: tab, page }],
    queryFn: () => marketingAdminApi.listContactLists({ status: tab, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const noneAtAll = !list.isLoading && !list.isPlaceholderData && total === 0 && tab === "active";

  const onSaved = (saved: MarketingContactList) => {
    queryClient.invalidateQueries({ queryKey: ["marketing-contact-lists"] });
    queryClient.setQueryData(["marketing-contact-list", saved._id], saved);
    setTab("active");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Contact lists</h1>
          <p className="mt-1 text-muted-foreground">People outside the app who asked to hear from FitMyJob, imported from a CSV.</p>
        </div>
        <Button onClick={() => setImportOpen(true)}>
          <Upload className="mr-1 h-4 w-4" /> Import list
        </Button>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as ListTab)}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
      </Tabs>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : noneAtAll ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <p className="max-w-md text-muted-foreground" data-testid="lists-empty">
              No contact lists yet. Import a CSV of people who signed up to hear from FitMyJob, such as a job fair sign-up sheet.
            </p>
            <Button onClick={() => setImportOpen(true)}>Import list</Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="min-w-0 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden lg:table-cell">Source</TableHead>
                <TableHead className="hidden md:table-cell">Template</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap md:table-cell">Consent date</TableHead>
                <TableHead className="w-px whitespace-nowrap text-right">Valid</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap text-right sm:table-cell">Suppressed</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap xl:table-cell">Created by</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap sm:table-cell">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isLoading &&
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={8}>
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!list.isLoading && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground" data-testid="lists-none">
                    {tab === "archived" ? "No archived lists." : "No active lists."}
                  </TableCell>
                </TableRow>
              )}
              {items.map((l) => (
                <TableRow
                  key={l._id}
                  data-testid="list-row"
                  data-status={l.status}
                  className="cursor-pointer"
                  onClick={() => navigate(contactListPath(l._id))}
                >
                  <TableCell className="max-w-0">
                    <Link to={contactListPath(l._id)} className="block truncate font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {l.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground lg:hidden">{l.source}</p>
                    <p className="truncate text-xs text-muted-foreground md:hidden">Consent {formatIst(l.consentAt, "date")}</p>
                  </TableCell>
                  <TableCell className="hidden max-w-0 lg:table-cell">
                    <p className="truncate text-sm text-muted-foreground" title={l.source}>
                      {l.source}
                    </p>
                  </TableCell>
                  <TableCell className="hidden max-w-0 md:table-cell" data-testid="list-template">
                    <p className="truncate text-sm text-muted-foreground" title={l.templateName ?? undefined}>
                      {l.templateName ?? "—"}
                    </p>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground md:table-cell">{formatIst(l.consentAt, "date")}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums" data-testid="list-valid">
                    {formatCount(l.counts.valid)}
                    <span className="text-xs text-muted-foreground"> of {formatCount(l.counts.total)}</span>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatCount(l.counts.suppressed)}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-sm xl:table-cell">
                    {l.createdByName ?? "—"}
                    <span className="block text-xs text-muted-foreground">{formatIst(l.createdAt, "date")}</span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <ContactListStatusBadge status={l.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
              <span>
                Page {page} of {pages} · {formatCount(total)} lists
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

      <ImportContactListDialog open={importOpen} onOpenChange={setImportOpen} onSaved={onSaved} />
    </div>
  );
}
