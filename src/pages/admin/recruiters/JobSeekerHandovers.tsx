// src/pages/admin/recruiters/JobSeekerHandovers.tsx
// Lead flow 7.1 (docs/fitmyjob-recruiter-crm/phases/07.1): Hiring → Job seeker hand-overs.
// A recruiter closes a lead as Job seeker when the "company" is really a person looking
// for work; the admin team hands that person over to the candidate side, then marks it
// handled. Tabs come from ?tab= (to hand over by default). Toasts use sonner.
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, MessageCircle, Phone, RefreshCw } from "lucide-react";
import { crmAdminApi } from "@/api/crmAdmin";
import type { JobSeekerLead } from "@/types/recruiterAdmin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { fmtDate, fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import { handoverRowView, jobSeekerKeys } from "@/components/admin/recruiters/leadFormat";
import { PATHS } from "@/routes/paths";

const PAGE_SIZE = 20;

type Tab = "open" | "handled";

const companyHref = (companyId: string) =>
  `${PATHS.ADMIN.HIRING.COMPANIES}?tab=all&open=${encodeURIComponent(companyId)}`;

const HandoverRow: React.FC<{
  row: JobSeekerLead;
  handled: boolean;
  busy: boolean;
  onHandled: () => void;
}> = ({ row, handled, busy, onHandled }) => {
  const v = handoverRowView(row);
  return (
    <TableRow>
      {/* The closed date sits under the company so the table fits at 1024 px. */}
      <TableCell className="min-w-[120px]">
        <Link to={companyHref(row.companyId)} className="font-medium hover:underline">
          {row.companyName}
        </Link>
        <div className="text-xs text-muted-foreground whitespace-nowrap">Closed {fmtDate(row.closedAt)}</div>
      </TableCell>
      {/* Below xl, Call and WhatsApp are icons only (their aria-labels name them), so it fits at 1024 px. */}
      <TableCell className="min-w-[150px]">
        <div className="text-sm">{v.contactName}</div>
        <div className="text-xs text-muted-foreground">{v.phoneText}</div>
        <div className="mt-1 flex gap-1">
          {v.telHref && (
            <Button asChild variant="outline" size="sm" className="h-7 px-2" title="Call">
              <a href={v.telHref} aria-label={`Call ${v.contactName}`}>
                <Phone className="h-3.5 w-3.5 xl:mr-1" />
                <span className="hidden xl:inline">Call</span>
              </a>
            </Button>
          )}
          {v.waHref && (
            <Button asChild variant="outline" size="sm" className="h-7 px-2" title="WhatsApp">
              <a href={v.waHref} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${v.contactName}`}>
                <MessageCircle className="h-3.5 w-3.5 xl:mr-1" />
                <span className="hidden xl:inline">WhatsApp</span>
              </a>
            </Button>
          )}
        </div>
      </TableCell>
      <TableCell className="text-sm">
        <OwnerLink id={row.recruiter.id} role="recruiter">
          {v.recruiter}
        </OwnerLink>
      </TableCell>
      <TableCell className="min-w-[120px] max-w-[320px] text-sm whitespace-pre-wrap break-words">{v.note}</TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {handled ? (
          <span className="text-sm text-muted-foreground">
            Handled
            <br />
            {fmtDateTime(row.handledAt)}
          </span>
        ) : (
          <Button size="sm" onClick={onHandled} disabled={busy}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
            Mark handled
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
};

const JobSeekerHandovers: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "handled" ? "handled" : "open";
  const handled = tab === "handled";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: jobSeekerKeys.list(handled, page),
    queryFn: () => crmAdminApi.jobSeekerLeads({ handled, page, limit: PAGE_SIZE }),
    placeholderData: (prev) => prev,
  });

  const mark = useMutation({
    mutationFn: (row: JobSeekerLead) => crmAdminApi.markJobSeekerHandled(row.leadId),
    onSuccess: (_r, row) => {
      toast.success(`${row.companyName} marked handled`, { description: "It is on the Handled tab now." });
      void queryClient.invalidateQueries({ queryKey: jobSeekerKeys.all });
    },
    onError: (e) => {
      toast.error("Could not mark it handled", {
        description: e instanceof Error && e.message ? e.message : "Try again.",
      });
    },
  });

  const go = (next: { tab?: Tab; page?: number }) => {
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
  // A page emptied by Mark handled: step back one page.
  React.useEffect(() => {
    if (data && !list.isFetching && rows.length === 0 && page > 1) go({ page: Math.min(page - 1, totalPages) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, list.isFetching, rows.length, page, totalPages]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Job seeker hand-overs</h1>
        <p className="text-muted-foreground mt-1">
          Leads a recruiter marked as Job seeker because the contact is looking for a job, not hiring
        </p>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{handled ? "Handled" : "To hand over"}</CardTitle>
              <CardDescription>
                {handled
                  ? "Already handed over to the candidate team, newest first."
                  : "Call or WhatsApp the person, help them sign up as a candidate, then mark it handled."}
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
          <Tabs value={tab} onValueChange={(v) => go({ tab: v as Tab })}>
            <TabsList>
              <TabsTrigger value="open">To hand over</TabsTrigger>
              <TabsTrigger value="handled">Handled</TabsTrigger>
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
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className={list.isFetching ? "opacity-60" : undefined}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Company</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Recruiter</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          {handled ? "Nothing handled yet" : "Nothing to hand over"}
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((row) => (
                      <HandoverRow
                        key={row.leadId}
                        row={row}
                        handled={handled}
                        busy={mark.isPending && mark.variables?.leadId === row.leadId}
                        onHandled={() => mark.mutate(row)}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>

              {data && totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 text-sm">
                  <span className="text-muted-foreground">
                    Page {page} of {totalPages} · {data.total} leads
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
    </div>
  );
};

export default JobSeekerHandovers;
