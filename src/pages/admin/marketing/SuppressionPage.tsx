// Email marketing (docs/email-marketing-ses 2.5, locked 15–16): who must never get a
// marketing email. /admin/marketing/suppression. Filter by reason, search by the start of
// an address (a whole address also finds an erased account's row), 20 a page.
// Add blocks up to 1,000 pasted addresses with a note. Remove, with a note, only on
// unsubscribe and manual rows; bounces and complaints are locked for good.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Loader2, Lock, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { AddSuppressionsResult, MarketingSuppressionRow, SuppressionReason } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "@/components/admin/marketing/audience";
import { parseAddresses } from "@/components/admin/marketing/marketingText";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { campaignReportPath } from "@/components/admin/marketing/paths";
import {
  MAX_SUPPRESSION_ADD,
  SUPPRESSION_NOTE_MAX,
  SUPPRESSION_REASONS,
  SUPPRESSION_REASON_TONE,
  SUPPRESSION_SOURCE_LABEL,
  liftWarning,
  lockReason,
  suppressionReasonLabel,
} from "@/components/admin/marketing/suppressionText";

const PAGE_SIZE = 20;
const ALL = "all";

function ReasonBadge({ reason }: { reason: SuppressionReason }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-medium", SUPPRESSION_REASON_TONE[reason])} data-testid="reason">
      {suppressionReasonLabel(reason)}
    </Badge>
  );
}

function EmailCell({ row }: { row: MarketingSuppressionRow }) {
  if (row.erased || !row.email) {
    return (
      <span className="italic text-muted-foreground" title="Only a hash of the address is kept">
        Erased user
      </span>
    );
  }
  // A phone wraps the address to show all of it; wider screens keep one line (the title has it whole).
  return (
    <span className="break-all font-mono text-sm sm:break-normal" title={row.email}>
      {row.email}
    </span>
  );
}

function LockCell({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="img"
          aria-label={text}
          data-testid="lift-locked"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Lock className="h-4 w-4" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="left" className="max-w-xs">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

function AddDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<AddSuppressionsResult | null>(null);
  const emails = parseAddresses(text);
  const tooMany = emails.length > MAX_SUPPRESSION_ADD;

  const add = useMutation({
    mutationFn: () => marketingAdminApi.addSuppressions(emails, note),
    onSuccess: (r) => {
      onDone();
      const already = r.already ? `${formatCount(r.already)} ${r.already === 1 ? "was" : "were"} already on the list.` : "";
      if (r.added) toast.success(`Blocked ${formatCount(r.added)} ${r.added === 1 ? "address" : "addresses"}.${already ? ` ${already}` : ""}`);
      else if (r.already) toast.info(`Nothing new to block: ${already}`);
      // Anything that wasn't an address stays on screen to fix; otherwise we're done.
      if (r.invalid.length) setResult(r);
      else close();
    },
  });

  const reset = () => {
    setText("");
    setNote("");
    setTried(false);
    setResult(null);
    add.reset();
  };
  const close = () => {
    onOpenChange(false);
    window.setTimeout(reset, 200);
  };
  const submit = () => {
    setTried(true);
    if (!emails.length || tooMany || !note.trim()) return;
    add.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : !add.isPending && close())}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg" data-testid="add-dialog">
        <DialogHeader>
          <DialogTitle>Block addresses</DialogTitle>
          <DialogDescription>They'll never get a marketing email. Addresses already on the list keep their reason.</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-3" data-testid="add-result">
            <p className="text-sm">
              Blocked {formatCount(result.added)}
              {result.already ? `, ${formatCount(result.already)} already on the list` : ""}. These aren't addresses, so nothing was added for them:
            </p>
            <ul className="max-h-48 overflow-y-auto rounded-md border p-3 font-mono text-sm">
              {result.invalid.map((v, i) => (
                <li key={`${i}-${v}`} className="truncate">
                  {v || "(empty)"}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="suppress-emails">Addresses, one per line</Label>
              <Textarea
                id="suppress-emails"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                className="font-mono text-sm"
                placeholder={"someone@example.com\nanother@example.com"}
                aria-invalid={tried && (!emails.length || tooMany)}
                aria-describedby="suppress-emails-help"
              />
              <p id="suppress-emails-help" className={cn("text-sm", tooMany || (tried && !emails.length) ? "text-destructive" : "text-muted-foreground")}>
                {tooMany
                  ? `${formatCount(emails.length)} addresses: at most ${formatCount(MAX_SUPPRESSION_ADD)} at a time.`
                  : tried && !emails.length
                    ? "Paste at least one address."
                    : `${formatCount(emails.length)} ${emails.length === 1 ? "address" : "addresses"}. Commas work too.`}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="suppress-note">Why</Label>
              <Textarea
                id="suppress-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={SUPPRESSION_NOTE_MAX}
                placeholder="Asked by phone not to get emails"
                aria-invalid={tried && !note.trim()}
                aria-describedby={tried && !note.trim() ? "suppress-note-error" : undefined}
              />
              {tried && !note.trim() && (
                <p id="suppress-note-error" className="text-sm text-destructive">
                  Add a note
                </p>
              )}
            </div>
            {add.error && <MarketingErrorNotice error={marketingErrorOf(add.error)} />}
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          {result ? (
            <Button onClick={close}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={close} disabled={add.isPending}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={add.isPending || tooMany} data-testid="add-submit">
                {add.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {emails.length ? `Block ${formatCount(emails.length)} ${emails.length === 1 ? "address" : "addresses"}` : "Block addresses"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LiftDialog({ row: open, onClose, onDone }: { row: MarketingSuppressionRow | null; onClose: () => void; onDone: () => void }) {
  // Keep showing the row while the dialog closes.
  const last = useRef(open);
  if (open) last.current = open;
  const row = open ?? last.current;
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const lift = useMutation({
    mutationFn: (r: MarketingSuppressionRow) => marketingAdminApi.liftSuppression(r._id, note),
    onSuccess: (res, r) => {
      onDone();
      toast.success(res.reason === "unsubscribe" ? `Removed ${r.email} and opted them back in` : `Removed ${r.email} from the list`);
      close();
    },
  });
  const close = () => {
    onClose();
    window.setTimeout(() => {
      setNote("");
      setTried(false);
      lift.reset();
    }, 200);
  };
  const submit = () => {
    setTried(true);
    if (!row || !note.trim()) return;
    lift.mutate(row);
  };

  return (
    <Dialog open={!!open} onOpenChange={(next) => !next && !lift.isPending && close()}>
      <DialogContent className="sm:max-w-lg" data-testid="lift-dialog">
        <DialogHeader>
          <DialogTitle>Remove from the suppression list?</DialogTitle>
          <DialogDescription>{row ? liftWarning(row.reason) : ""}</DialogDescription>
        </DialogHeader>
        {row && (
          <div className="space-y-4">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-mono">{row.email}</span>
              <ReasonBadge reason={row.reason} />
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="lift-note">Why</Label>
              <Textarea
                id="lift-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={SUPPRESSION_NOTE_MAX}
                placeholder="Wrote to support asking to get job emails again"
                aria-invalid={tried && !note.trim()}
                aria-describedby={tried && !note.trim() ? "lift-note-error" : "lift-note-help"}
              />
              {tried && !note.trim() ? (
                <p id="lift-note-error" className="text-sm text-destructive">
                  Add a note
                </p>
              ) : (
                <p id="lift-note-help" className="text-sm text-muted-foreground">
                  Saved in the admin audit log.
                </p>
              )}
            </div>
            {lift.error && <MarketingErrorNotice error={marketingErrorOf(lift.error)} />}
          </div>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={close} disabled={lift.isPending}>
            Keep blocked
          </Button>
          <Button variant="destructive" onClick={submit} disabled={lift.isPending} data-testid="lift-submit">
            {lift.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SuppressionPage() {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<SuppressionReason | typeof ALL>(ALL);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [toLift, setToLift] = useState<MarketingSuppressionRow | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchText.trim().toLowerCase()), 300);
    return () => window.clearTimeout(id);
  }, [searchText]);
  useEffect(() => setPage(1), [reason, search]);

  const filters: { reason: SuppressionReason | ""; search: string; page: number } = { reason: reason === ALL ? "" : reason, search, page };
  const list = useQuery({
    queryKey: ["marketing-suppressions", filters],
    queryFn: () => marketingAdminApi.listSuppressions({ ...filters, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["marketing-suppressions"] });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Suppression</h1>
          <p className="mt-1 text-muted-foreground">Addresses that never get a marketing email: unsubscribes, bounces, complaints and blocks.</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> Add addresses
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select value={reason} onValueChange={(v) => setReason(v as SuppressionReason | typeof ALL)}>
          <SelectTrigger id="suppression-reason" className="sm:w-56" aria-label="Filter by reason">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All reasons</SelectItem>
            {SUPPRESSION_REASONS.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Starts with, or a whole address"
            aria-label="Search by email"
            className="pl-9"
          />
        </div>
      </div>

      {list.isError ? (
        <MarketingErrorNotice error={marketingErrorOf(list.error)} />
      ) : (
        <Card className="min-w-0 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="lg:w-[36%]">Email</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap sm:table-cell">Reason</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap lg:table-cell">Source</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap xl:table-cell">Campaign</TableHead>
                <TableHead className="hidden w-px whitespace-nowrap md:table-cell">Date (IST)</TableHead>
                <TableHead className="hidden lg:table-cell">Note</TableHead>
                <TableHead className="w-px">
                  <span className="sr-only">Remove</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-7 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {!list.isLoading && items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground" data-testid="suppressions-none">
                    {search ? `Nothing matches "${search}".` : reason !== ALL ? "No address is blocked for this reason." : "Nobody is on the suppression list yet."}
                  </TableCell>
                </TableRow>
              )}
              {items.map((r) => {
                const lock = lockReason(r);
                return (
                  <TableRow key={r._id} data-testid="suppression-row" data-reason={r.reason} data-erased={r.erased ? "true" : undefined}>
                    <TableCell className="max-w-0">
                      <p className="sm:truncate">
                        <EmailCell row={r} />
                      </p>
                      {/* On a phone the reason sits under the address, which keeps the whole row width. */}
                      <div className="mt-1 sm:hidden">
                        <ReasonBadge reason={r.reason} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground md:hidden">
                        {SUPPRESSION_SOURCE_LABEL[r.source] ?? r.source} · {formatIst(r.createdAt, "date")}
                      </p>
                      {r.note && <p className="truncate text-xs text-muted-foreground lg:hidden">{r.note}</p>}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <ReasonBadge reason={r.reason} />
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground lg:table-cell">{SUPPRESSION_SOURCE_LABEL[r.source] ?? r.source}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm xl:table-cell">
                      {r.campaignId ? (
                        <Link to={campaignReportPath(r.campaignId)} className="inline-flex items-center gap-1 text-primary hover:underline" data-testid="suppression-campaign">
                          Open <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground md:table-cell" title={formatIst(r.createdAt)}>
                      {formatIst(r.createdAt, "date")}
                    </TableCell>
                    <TableCell className="hidden max-w-0 lg:table-cell">
                      <p className="truncate text-sm text-muted-foreground" title={r.note}>
                        {r.note || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="text-right">
                      {lock ? (
                        <LockCell text={lock} />
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => setToLift(r)} aria-label={`Remove ${r.email}`} data-testid="lift-button">
                          Remove
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
              <span>
                Page {page} of {pages} · {formatCount(total)} addresses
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

      <AddDialog open={addOpen} onOpenChange={setAddOpen} onDone={refresh} />
      <LiftDialog row={toLift} onClose={() => setToLift(null)} onDone={refresh} />
    </div>
  );
}
