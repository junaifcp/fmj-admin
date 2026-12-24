// The live audience count for the campaign wizard (POST /audiences/count) and its
// "See 20 examples" sheet (POST /audiences/sample). docs/email-marketing-ses 2.3.
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { AudienceCount, AudienceSpec } from "@/types/marketing";
import { formatIst } from "@/utils/ist";
import { formatCount } from "./audience";
import { MarketingErrorNotice } from "./MarketingErrorNotice";
import { stableStringify } from "./marketingText";

const ROLE: Record<string, string> = { candidate: "Candidate", employer: "Employer", recruiter: "Recruiter", contact: "Contact" };

export function AudienceCountCard({
  count,
  loading,
  error,
  spec,
  emptyText = "Pick a contact list to see who gets it.",
}: {
  count: AudienceCount | undefined;
  /** A count for the current filters is on its way. */
  loading: boolean;
  error: unknown;
  /** The audience the count is for (the sample uses it). */
  spec: AudienceSpec | null;
  /** What it says before there is an audience to count (no list yet). */
  emptyText?: string;
}) {
  const [sampleOpen, setSampleOpen] = useState(false);
  const skips = count
    ? [
        { label: "Suppressed", value: count.skipped.suppressed },
        { label: "Unsubscribed", value: count.skipped.optedOut },
        { label: "Invalid address", value: count.skipped.invalid },
        { label: "Duplicate", value: count.skipped.duplicate },
      ]
    : [];

  return (
    <div className="rounded-lg border bg-card p-4" data-testid="audience-count" aria-live="polite" aria-busy={loading}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-muted-foreground" /> Who gets it
        </p>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Counting" />}
      </div>

      {error && !count ? (
        <MarketingErrorNotice error={marketingErrorOf(error)} className="mt-3" />
      ) : !count ? (
        <p className="mt-3 text-sm text-muted-foreground">{spec ? "Counting…" : emptyText}</p>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Matched</p>
              <p className="text-xl font-semibold tabular-nums" data-testid="count-matched">
                {formatCount(count.matched)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Will receive</p>
              <p className="text-xl font-semibold tabular-nums text-primary" data-testid="count-eligible">
                {formatCount(count.eligible)}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {skips.map((s) => (
              <div key={s.label} className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className="tabular-nums">{formatCount(s.value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">People emailed in the last 24 hours are skipped at send time.</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3 w-full"
        disabled={!spec || !count || count.matched === 0}
        onClick={() => setSampleOpen(true)}
      >
        See 20 examples
      </Button>

      {spec && <AudienceSampleSheet open={sampleOpen} onOpenChange={setSampleOpen} spec={spec} />}
    </div>
  );
}

function AudienceSampleSheet({
  open,
  onOpenChange,
  spec,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spec: AudienceSpec;
}) {
  const sample = useQuery({
    queryKey: ["marketing-audience-sample", stableStringify(spec)],
    queryFn: () => marketingAdminApi.sampleAudience(spec, 20),
    enabled: open,
    staleTime: 60_000,
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg" data-testid="audience-sample">
        <SheetHeader>
          <SheetTitle>20 people who would get it</SheetTitle>
          <SheetDescription>
            The first people it would go to. Anyone emailed in the last 24 hours is still skipped at send time.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-4">
          {sample.isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          ) : sample.error ? (
            <MarketingErrorNotice error={marketingErrorOf(sample.error)} />
          ) : !sample.data?.length ? (
            <p className="text-sm text-muted-foreground">Nobody matches.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="hidden sm:table-cell">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sample.data.map((r) => (
                  <TableRow key={r.email}>
                    <TableCell className="align-top">
                      <span className="font-medium">{r.name || "—"}</span>
                      <span className="block text-xs text-muted-foreground">{ROLE[r.role] ?? r.role}</span>
                    </TableCell>
                    <TableCell className="break-all align-top text-sm">{r.email}</TableCell>
                    <TableCell className="hidden whitespace-nowrap align-top text-xs text-muted-foreground sm:table-cell">
                      {formatIst(r.createdAt, "date")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
