// Email marketing (docs/email-marketing-ses 2.5, locked 5 and 23): one contact list.
// /admin/marketing/contact-lists/:id. Its consent record and counts, its contacts (by
// address, search by the start of one, 20 a page) and Archive, which deletes the contacts
// and keeps the record. Archive is refused (409 LIST_IN_USE) while a campaign needs them.
// A list uploaded for a template (2.6) shows its custom columns after the name.
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, ArrowLeft, Loader2, Search } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingContactList } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "@/components/admin/marketing/audience";
import { ContactListStatusBadge } from "@/components/admin/marketing/ContactListStatusBadge";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { MARKETING_PATHS, campaignReportPath } from "@/components/admin/marketing/paths";

const PAGE_SIZE = 20;

const fullName = (c: { firstName?: string; lastName?: string }) => [c.firstName, c.lastName].filter(Boolean).join(" ");
const NAME_COLUMNS = ["email", "firstName", "lastName"];

function Count({ label, value, note, testId }: { label: string; value: number; note?: string; testId: string }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums" data-testid={testId}>
        {formatCount(value)}
      </p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function Contacts({ list }: { list: MarketingContactList }) {
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim().toLowerCase()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [search]);

  const contacts = useQuery({
    queryKey: ["marketing-contact-list-contacts", list._id, { search, page }],
    queryFn: () => marketingAdminApi.listContacts(list._id, { search, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const items = contacts.data?.items ?? [];
  const total = contacts.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The custom columns the file carried (2.6), after the name.
  const custom = (list.columns ?? []).filter((c) => !NAME_COLUMNS.includes(c));
  const span = 3 + custom.length;

  return (
    <Card className="min-w-0 overflow-hidden" data-testid="contacts">
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-lg">Contacts</CardTitle>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Starts with…"
            aria-label="Search contacts by email"
            className="pl-9"
          />
        </div>
      </CardHeader>
      {contacts.isError ? (
        <CardContent>
          <MarketingErrorNotice error={marketingErrorOf(contacts.error)} />
        </CardContent>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead className="hidden sm:table-cell">Name</TableHead>
                {custom.map((name) => (
                  <TableHead key={name} className="whitespace-nowrap font-mono text-xs" data-testid="contact-column">
                    {name}
                  </TableHead>
                ))}
                <TableHead className="w-px whitespace-nowrap">
                  <span className="sr-only">Suppressed</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.isLoading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={span}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!contacts.isLoading && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={span} className="py-8 text-center text-muted-foreground">
                    {search ? `No address starts with "${search}".` : "No contacts."}
                  </TableCell>
                </TableRow>
              )}
              {items.map((c) => (
                <TableRow key={c._id} data-testid="contact-row">
                  <TableCell className="max-w-0">
                    <p className="truncate font-mono text-sm">{c.email}</p>
                    {fullName(c) && <p className="truncate text-xs text-muted-foreground sm:hidden">{fullName(c)}</p>}
                  </TableCell>
                  <TableCell className="hidden max-w-0 truncate text-sm sm:table-cell">{fullName(c) || <span className="text-muted-foreground">—</span>}</TableCell>
                  {custom.map((name) => (
                    <TableCell key={name} className="max-w-[16rem] truncate text-sm" title={c.fields?.[name] || undefined}>
                      {c.fields?.[name] || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  ))}
                  <TableCell>
                    {c.suppressed && (
                      <Badge variant="outline" className="whitespace-nowrap border-slate-200 bg-slate-50 font-medium text-slate-700" title="On the suppression list: never emailed">
                        Suppressed
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
              <span>
                Page {page} of {pages} · {formatCount(total)} contacts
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
        </>
      )}
    </Card>
  );
}

export default function ContactListPage() {
  const { id = "" } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [archiveOpen, setArchiveOpen] = useState(false);

  const query = useQuery({
    queryKey: ["marketing-contact-list", id],
    queryFn: () => marketingAdminApi.getContactList(id),
    refetchOnMount: "always",
    retry: false,
  });
  const list = query.data;

  const archive = useMutation({
    mutationFn: () => marketingAdminApi.archiveContactList(id),
    onSuccess: (archived) => {
      // The answer has no admin names: keep the ones already shown.
      queryClient.setQueryData<MarketingContactList>(["marketing-contact-list", id], (prev) => (prev ? { ...prev, ...archived } : archived));
      queryClient.invalidateQueries({ queryKey: ["marketing-contact-list", id] });
      queryClient.invalidateQueries({ queryKey: ["marketing-contact-lists"] });
      queryClient.removeQueries({ queryKey: ["marketing-contact-list-contacts", id] });
      setArchiveOpen(false);
      toast.success(`Archived "${archived.name}"`);
    },
  });
  const archiveError = archive.error ? marketingErrorOf(archive.error) : null;
  const busyCampaign = archiveError?.code === "LIST_IN_USE" ? (archiveError.details?.campaignId as string | undefined) : undefined;

  const back = (
    <Button variant="ghost" size="sm" className="px-2" asChild>
      <Link to={MARKETING_PATHS.contactLists} aria-label="Back to contact lists">
        <ArrowLeft className="h-4 w-4 sm:mr-1" />
        <span className="hidden sm:inline">Contact lists</span>
      </Link>
    </Button>
  );

  if (query.error && !list) {
    return (
      <div className="space-y-4">
        {back}
        <MarketingErrorNotice error={marketingErrorOf(query.error)} />
      </div>
    );
  }
  if (!list) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {back}
        <h1
          className="min-w-0 flex-1 basis-[calc(100%-3rem)] break-words text-2xl font-sans font-extrabold tracking-tight sm:basis-0 sm:text-3xl"
          data-testid="list-title"
        >
          {list.name}
        </h1>
        <ContactListStatusBadge status={list.status} />
        {list.status === "active" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              archive.reset();
              setArchiveOpen(true);
            }}
          >
            <Archive className="mr-1 h-4 w-4" /> Archive
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Consent record</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]" data-testid="consent-record">
              <dt className="text-muted-foreground">Where they came from</dt>
              <dd className="min-w-0 break-words">{list.source}</dd>
              <dt className="text-muted-foreground">How they agreed</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words">{list.consentNote}</dd>
              <dt className="text-muted-foreground">When they agreed</dt>
              <dd>{formatIst(list.consentAt, "date")}</dd>
              <dt className="text-muted-foreground">Confirmed by</dt>
              <dd>
                {list.attestedByName ?? "—"}
                {list.attestedAt && <span className="text-muted-foreground"> · {formatIst(list.attestedAt)}</span>}
              </dd>
              {list.templateName && (
                <>
                  <dt className="text-muted-foreground">Uploaded for</dt>
                  <dd className="min-w-0 break-words" data-testid="list-template-name">
                    {list.templateName}
                  </dd>
                </>
              )}
              <dt className="text-muted-foreground">Imported by</dt>
              <dd>
                {list.createdByName ?? "—"}
                <span className="text-muted-foreground"> · {formatIst(list.createdAt)}</span>
              </dd>
            </dl>
          </CardContent>
        </Card>
        <div className="grid grid-cols-3 gap-2 self-start lg:grid-cols-1">
          <Count label="Saved" value={list.counts.valid} note="valid, unique" testId="count-valid" />
          <Count label="Suppressed" value={list.counts.suppressed} note="never emailed" testId="count-suppressed" />
          <Count label="Rows in the file" value={list.counts.total} testId="count-total" />
        </div>
      </div>

      {list.status === "active" ? (
        <Contacts list={list} />
      ) : (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground" data-testid="archived-note">
            This list is archived: its contacts were deleted, and new campaigns can't use it. Campaigns already sent keep their own copy of who got them. The consent record above stays.
          </CardContent>
        </Card>
      )}

      <AlertDialog open={archiveOpen} onOpenChange={(open) => !archive.isPending && setArchiveOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this list?</AlertDialogTitle>
            <AlertDialogDescription>
              Its {formatCount(list.counts.valid)} contacts are deleted and new campaigns can't use it. Campaigns already sent keep their own copy. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {archiveError && (
            <div className="space-y-2">
              <MarketingErrorNotice error={archiveError} />
              {busyCampaign && (
                <Link to={campaignReportPath(busyCampaign)} className="text-sm font-medium text-primary hover:underline" data-testid="busy-campaign">
                  Open that campaign
                </Link>
              )}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archive.isPending}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              disabled={archive.isPending}
              onClick={(e) => {
                e.preventDefault();
                archive.mutate();
              }}
            >
              {archive.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Archive list
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
