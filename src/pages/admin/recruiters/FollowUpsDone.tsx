// src/pages/admin/recruiters/FollowUpsDone.tsx
// Follow-ups done (owner 2026-12-19, CRM locked 88): Recruiters → Follow-ups done.
// How many due follow-ups each CRM recruiter finished on one IST day. A follow-up counts
// when the recruiter holding the lead saves it (Update lead, Change step, invoice, Mark as
// paid) on or after its due day, overdue included; one set for a later day and closed
// early doesn't count, and system or admin moves never do. Counting started with the
// release, so earlier days read 0. The day is ?day=YYYY-MM-DD (today by default, never in
// the future). Every CRM recruiter has a row, 0 included, most first.
import React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { crmAdminApi } from "@/api/crmAdmin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import {
  canGoNext,
  dayLabel,
  followUpsDoneKeys,
  isDay,
  istToday,
  parseDayParam,
  shiftDay,
  splitLine,
  totalHeading,
} from "@/components/admin/recruiters/followUpsDoneFormat";

const FollowUpsDone: React.FC = () => {
  const [params, setParams] = useSearchParams();
  // A fresh "now" on each render keeps Today right on a page left open past midnight.
  const now = new Date();
  const today = istToday(now);
  const day = parseDayParam(params.get("day"), now);

  const go = (next: string) => {
    const p = new URLSearchParams(params);
    if (next === today) p.delete("day");
    else p.set("day", next);
    setParams(p, { replace: true });
  };

  const query = useQuery({
    queryKey: followUpsDoneKeys.day(day),
    queryFn: () => crmAdminApi.followUpsDone(day),
    placeholderData: (prev) => prev,
    // Today's number moves while recruiters work, so a revisit refetches after 30 s (app default 5 min).
    staleTime: 30_000,
  });
  const data = query.data;
  const rows = data?.rows ?? [];
  const companies = rows.reduce((sum, r) => sum + r.companies, 0);
  const adLeads = rows.reduce((sum, r) => sum + r.adLeads, 0);
  // The number on screen belongs to the day picked (placeholder data is the old day's).
  const showing = data && data.day === day;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">Follow-ups done</h1>
        <p className="text-muted-foreground mt-1">
          Due follow-ups each recruiter finished on a day (IST). Overdue ones count; ones finished before their day
          don&apos;t. Counting started when this page went live.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => go(shiftDay(day, -1))} aria-label="Previous day">
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <Input
          type="date"
          aria-label="Day"
          className="h-9 w-[170px]"
          value={day}
          max={today}
          onChange={(e) => {
            const v = e.target.value;
            if (isDay(v)) go(v > today ? today : v);
          }}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => go(shiftDay(day, 1))}
          disabled={!canGoNext(day, now)}
          aria-label="Next day"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => go(today)} disabled={day === today}>
          Today
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          aria-label="Refresh"
          className="ml-auto"
        >
          <RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{query.error instanceof Error ? query.error.message : "Could not load follow-ups done"}</span>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>{totalHeading(day, now)}</CardDescription>
              {showing ? (
                <CardTitle className="text-4xl tabular-nums" data-testid="follow-ups-done-total">
                  {data.total.toLocaleString("en-IN")}
                </CardTitle>
              ) : (
                <Skeleton className="h-10 w-24" />
              )}
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {showing ? `${splitLine(companies, adLeads)} · ${dayLabel(day, now)}` : <Skeleton className="h-4 w-48" />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>By recruiter</CardTitle>
              <CardDescription>Every recruiter working CRM companies or ad leads, most done first.</CardDescription>
            </CardHeader>
            <CardContent>
              {!showing && query.isPending ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className={query.isFetching ? "opacity-60" : undefined}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Recruiter</TableHead>
                        <TableHead className="text-right">Done</TableHead>
                        <TableHead className="text-right">Companies</TableHead>
                        <TableHead className="text-right">Ad leads</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                            No recruiters are working CRM companies or ad leads
                          </TableCell>
                        </TableRow>
                      )}
                      {rows.map((row) => (
                        <TableRow key={row.recruiter.userId} className={row.done === 0 ? "text-muted-foreground" : undefined}>
                          <TableCell className="min-w-[200px]">
                            <OwnerLink id={row.recruiter.userId} role="recruiter" className="font-medium">
                              {row.recruiter.name}
                            </OwnerLink>
                            {row.recruiter.email && row.recruiter.email !== row.recruiter.name && (
                              <div className="text-xs text-muted-foreground">{row.recruiter.email}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-base font-semibold tabular-nums">{row.done}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.companies}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.adLeads}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default FollowUpsDone;
