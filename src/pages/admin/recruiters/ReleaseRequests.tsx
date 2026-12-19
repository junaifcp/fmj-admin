// src/pages/admin/recruiters/ReleaseRequests.tsx
// Release requests (owner 2026-12-19, CRM locked 87): Hiring → Release requests.
// A recruiter never releases a company or a taken ad lead straight to the Job desk; they
// ask with a reason, and the admin team answers here: Accept (released, unpaid open jobs
// back on the desk, an unpaid invoice cancelled, paid jobs stay), Decline (a note the
// recruiter sees) or Reassign (another recruiter takes it over). Tabs come from ?tab=
// (pending by default). Toasts use sonner.
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { crmAdminApi } from "@/api/crmAdmin";
import { employerAdLeadKeys } from "@/api/employerAdLeads";
import type { RecruiterListRow, ReleaseRequestRow, ReleaseRequestTab } from "@/types/recruiterAdmin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { ReasonDialog } from "@/components/admin/recruiters/RecruiterBits";
import { RecruiterPicker } from "@/components/admin/recruiters/DeskActions";
import { fmtDateTime, personName } from "@/components/admin/recruiters/recruiterFormat";
import {
  DECLINE_NOTE_MAX,
  acceptDescription,
  acceptEffects,
  kindLabel,
  outcomeText,
  releaseKeys,
} from "@/components/admin/recruiters/releaseRequestFormat";
import { PATHS } from "@/routes/paths";

const PAGE_SIZE = 20;

type Mode = "accept" | "decline" | "reassign";

const targetHref = (row: ReleaseRequestRow) =>
  row.kind === "ad_lead"
    ? `${PATHS.ADMIN.MANAGEMENT.EMPLOYER_LEADS}?lead=${encodeURIComponent(row.target.id)}`
    : `${PATHS.ADMIN.HIRING.COMPANIES}?tab=all&open=${encodeURIComponent(row.target.id)}`;

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
/** 409: the request was answered, cancelled or the hold changed meanwhile, so the row is gone. */
const isConflict = (e: unknown) => (e as { status?: number } | null)?.status === 409;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Company (blue) or Ad lead (violet) before the name. */
const KindTag: React.FC<{ kind: ReleaseRequestRow["kind"] }> = ({ kind }) => (
  <span
    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
      kind === "ad_lead"
        ? "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200"
        : "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200"
    }`}
  >
    {kindLabel(kind)}
  </span>
);

const RequestRow: React.FC<{
  row: ReleaseRequestRow;
  done: boolean;
  onAction: (mode: Mode, row: ReleaseRequestRow) => void;
}> = ({ row, done, onAction }) => {
  const effects = done ? [] : acceptEffects(row);
  return (
    <TableRow>
      <TableCell className="min-w-[170px] align-top">
        <KindTag kind={row.kind} />
        <div className="mt-1">
          <Link to={targetHref(row)} className="font-medium hover:underline">
            {row.target.name}
          </Link>
        </div>
        {row.target.place && <div className="text-xs text-muted-foreground">{row.target.place}</div>}
        <div className="text-xs text-muted-foreground whitespace-nowrap">Asked {fmtDateTime(row.requestedAt)}</div>
      </TableCell>
      <TableCell className="text-sm align-top">
        <OwnerLink id={row.recruiter.userId} role="recruiter">
          {row.recruiter.name}
        </OwnerLink>
      </TableCell>
      <TableCell className="min-w-[160px] max-w-[300px] text-sm align-top whitespace-pre-wrap break-words">
        {row.reason}
      </TableCell>
      <TableCell className="min-w-[180px] max-w-[280px] text-sm align-top">
        {done ? (
          <>
            <div className="font-medium">{outcomeText(row)}</div>
            {row.decidedAt && <div className="text-xs text-muted-foreground">{fmtDateTime(row.decidedAt)}</div>}
            {row.decisionNote && (
              <div className="mt-1 text-xs whitespace-pre-wrap break-words text-muted-foreground">
                Note: {row.decisionNote}
              </div>
            )}
          </>
        ) : (
          <ul className="space-y-0.5 text-muted-foreground">
            {effects.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </TableCell>
      {!done && (
        <TableCell className="align-top">
          <div className="flex flex-col items-stretch gap-1.5 min-w-[118px]">
            <Button size="sm" onClick={() => onAction("accept", row)}>
              <Check className="mr-1 h-4 w-4" />
              Accept
            </Button>
            <Button size="sm" variant="outline" onClick={() => onAction("decline", row)}>
              <X className="mr-1 h-4 w-4" />
              Decline
            </Button>
            <Button size="sm" variant="outline" onClick={() => onAction("reassign", row)}>
              <ArrowRightLeft className="mr-1 h-4 w-4" />
              Reassign…
            </Button>
          </div>
        </TableCell>
      )}
    </TableRow>
  );
};

const ReleaseRequests: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab: ReleaseRequestTab = params.get("tab") === "done" ? "done" : "pending";
  const done = tab === "done";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const queryClient = useQueryClient();

  const [mode, setMode] = React.useState<Mode | null>(null);
  const [active, setActive] = React.useState<ReleaseRequestRow | null>(null);
  const [picked, setPicked] = React.useState<RecruiterListRow | null>(null);

  const list = useQuery({
    queryKey: releaseKeys.list(tab, page),
    queryFn: () => crmAdminApi.releaseRequests({ tab, page, limit: PAGE_SIZE }),
    placeholderData: (prev) => prev,
    // A shared queue: other admins answer too, so a tab switch refetches after 30 s (app default 5 min).
    staleTime: 30_000,
  });

  const openAction = (m: Mode, row: ReleaseRequestRow) => {
    setPicked(null);
    setActive(row);
    setMode(m);
  };
  const close = () => setMode(null);

  const refresh = (row: ReleaseRequestRow) => {
    void queryClient.invalidateQueries({ queryKey: releaseKeys.all });
    if (row.kind === "ad_lead") void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });
  };

  /** One place for the three answers: success toasts, a 409 closes and refreshes, a 400 stays open. */
  const run = async (row: ReleaseRequestRow, failTitle: string, act: () => Promise<void>) => {
    try {
      await act();
      close();
      refresh(row);
    } catch (e) {
      toast.error(failTitle, { description: errorText(e) });
      if (isConflict(e)) {
        close();
        refresh(row);
      }
    }
  };

  const accept = (row: ReleaseRequestRow) =>
    run(row, "Could not accept the request", async () => {
      const r = await crmAdminApi.acceptRelease(row.id);
      const bits =
        row.kind === "ad_lead"
          ? ["The lead is back on the Job desk."]
          : [
              `${plural(r.jobsBack, "open job")} back on the Job desk.`,
              ...(r.invoicesCancelled > 0 ? [`${plural(r.invoicesCancelled, "invoice")} cancelled.`] : []),
            ];
      toast.success(`${row.target.name} released`, { description: bits.join(" ") });
    });

  const decline = (row: ReleaseRequestRow, note: string) =>
    run(row, "Could not decline the request", async () => {
      await crmAdminApi.declineRelease(row.id, note);
      toast.success("Request declined", { description: `${row.recruiter.name} keeps it and sees your note.` });
    });

  const reassign = (row: ReleaseRequestRow, note: string) =>
    run(row, "Could not reassign", async () => {
      if (!picked) return;
      const r = await crmAdminApi.reassignRelease(row.id, picked._id, note || undefined);
      toast.success(`${row.target.name} now belongs to ${r.to.name}`, {
        description:
          row.kind === "ad_lead"
            ? `Moved from ${r.from.name}.`
            : `${plural(r.jobsMoved, "open job")} and their follow-ups moved from ${r.from.name}.`,
      });
    });

  const go = (next: { tab?: ReleaseRequestTab; page?: number }) => {
    const p = new URLSearchParams(params);
    if (next.tab) {
      p.set("tab", next.tab);
      p.delete("page");
    }
    if (next.page) {
      if (next.page > 1) p.set("page", String(next.page));
      else p.delete("page");
    }
    setParams(p, { replace: true });
  };

  const data = list.data;
  const rows = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  // A page emptied by an answer: step back one page.
  React.useEffect(() => {
    if (data && !list.isFetching && rows.length === 0 && page > 1) go({ page: Math.min(page - 1, totalPages) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, list.isFetching, rows.length, page, totalPages]);

  const columns = done ? 4 : 5;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Release requests</h1>
        <p className="text-muted-foreground mt-1">
          Recruiters asking to give back a company or an ad lead. Nothing goes back to the Job desk until you accept.
        </p>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{done ? "Done" : "Waiting for an answer"}</CardTitle>
              <CardDescription>
                {done
                  ? "Answered, cancelled or closed requests, newest first."
                  : "Oldest first. The recruiter keeps working on it until you answer."}
              </CardDescription>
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
          <Tabs value={tab} onValueChange={(v) => go({ tab: v as ReleaseRequestTab })}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="done">Done</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {list.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{list.error instanceof Error ? list.error.message : "Could not load the list"}</span>
                <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : list.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className={list.isFetching ? "opacity-60" : undefined}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Request</TableHead>
                      <TableHead>Recruiter</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>{done ? "Outcome" : "If you accept"}</TableHead>
                      {!done && <TableHead className="text-right" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={columns} className="text-center text-muted-foreground py-8">
                          {done ? "No answered requests yet" : "No release requests waiting"}
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((row) => (
                      <RequestRow key={row.id} row={row} done={done} onAction={openAction} />
                    ))}
                  </TableBody>
                </Table>
              </div>

              {data && totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 text-sm">
                  <span className="text-muted-foreground">
                    Page {page} of {totalPages} · {data.total} requests
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: page - 1 })}>
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => go({ page: page + 1 })}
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

      {active && (
        <>
          <ReasonDialog
            open={mode === "accept"}
            title={`Release ${active.target.name}?`}
            description={acceptDescription(active)}
            confirmLabel="Accept and release"
            hideReason
            onCancel={close}
            onConfirm={() => accept(active)}
          />
          <ReasonDialog
            open={mode === "decline"}
            title="Decline the release request?"
            description={`${active.recruiter.name} keeps ${active.target.name} and sees your note on its page.`}
            confirmLabel="Decline request"
            reasonRequired
            reasonLabel="Note for the recruiter"
            reasonPlaceholder="Why it stays with them"
            reasonMaxLength={DECLINE_NOTE_MAX}
            onCancel={close}
            onConfirm={(note) => decline(active, note)}
          />
          <ReasonDialog
            open={mode === "reassign"}
            title={`Reassign ${active.target.name}`}
            description={
              active.kind === "ad_lead"
                ? `Now with ${active.recruiter.name}. The new recruiter gets the lead with its steps and history.`
                : `Now with ${active.recruiter.name}. The new recruiter gets the lead, every unpaid open job and its follow-ups; paid jobs stay assigned to ${active.recruiter.name}.`
            }
            confirmLabel={picked ? `Reassign to ${personName(picked)}` : "Reassign"}
            confirmDisabled={!picked}
            reasonLabel="Note"
            reasonMaxLength={DECLINE_NOTE_MAX}
            onCancel={close}
            onConfirm={(note) => reassign(active, note)}
          >
            <RecruiterPicker value={picked} onPick={setPicked} excludeId={active.recruiter.userId} />
          </ReasonDialog>
        </>
      )}
    </div>
  );
};

export default ReleaseRequests;
