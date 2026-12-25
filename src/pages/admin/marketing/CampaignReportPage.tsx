// Email marketing (docs/email-marketing-ses 2.4): one campaign's report.
// /admin/marketing/campaigns/:id. State and actions (Pause, Resume, Cancel, Duplicate),
// progress while sending, the guard banner, the number cards, skips, hourly charts, top
// links, the recipients, and the frozen email. Refetches every 15 s while it is sending
// or scheduled, and never otherwise.
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarClock,
  Copy,
  Eye,
  Loader2,
  Pause,
  Pencil,
  Play,
  ShieldAlert,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingCampaign, MarketingCampaignCounts, MarketingCampaignRates } from "@/types/marketing";
import { formatIst, formatRelativeIst } from "@/utils/ist";
import { audienceKindLabel, describeFilters, formatCount } from "@/components/admin/marketing/audience";
import {
  CANCELLABLE_STATUSES,
  EDITABLE_STATUSES,
  GUARD_LIMITS,
  LIVE_STATUSES,
  formatRate,
  isOverBounce,
  isOverComplaint,
  progressOf,
  skippedTotal,
} from "@/components/admin/marketing/campaignText";
import { CampaignHourlyCharts } from "@/components/admin/marketing/CampaignHourlyCharts";
import { CampaignStatusBadge } from "@/components/admin/marketing/CampaignStatusBadge";
import { CancelCampaignDialog } from "@/components/admin/marketing/CancelCampaignDialog";
import { DeviceToggle } from "@/components/admin/marketing/EmailPreviewPanel";
import { EmailFrame } from "@/components/admin/marketing/EmailFrame";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { DEVICE_WIDTH, type PreviewDevice } from "@/components/admin/marketing/marketingText";
import { MARKETING_PATHS, campaignEditPath, templateEditPath } from "@/components/admin/marketing/paths";
import { RecipientsTable } from "@/components/admin/marketing/RecipientsTable";
import { useCampaignActions } from "@/components/admin/marketing/useCampaignActions";

const LIVE_MS = 15_000;

function NumberCard({
  label,
  value,
  rate,
  rateOf,
  alert,
  testId,
}: {
  label: string;
  value: number;
  rate: number | null | undefined;
  rateOf: string;
  /** Over its limit: red, with an icon and words, not colour alone. */
  alert?: string | null;
  testId: string;
}) {
  return (
    <div
      className={cn("rounded-lg border bg-card p-4", alert && "border-red-300 bg-red-50")}
      data-testid={testId}
      data-alert={alert ? "true" : undefined}
    >
      <p className={cn("text-xs text-muted-foreground", alert && "text-red-800")}>{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", alert && "text-red-800")}>{formatCount(value)}</p>
      <p className={cn("text-xs text-muted-foreground", alert && "font-medium text-red-800")} data-testid={`${testId}-rate`}>
        {formatRate(rate)} {rate === null || rate === undefined ? "" : rateOf}
      </p>
      {alert && (
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-800">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {alert}
        </p>
      )}
    </div>
  );
}

function audienceLine(c: MarketingCampaign): string {
  if (c.audience.kind === "contact_list") return `Contact list${c.contactList ? `: ${c.contactList.name}` : ""}`;
  const lines = describeFilters(c.audience.filters);
  return `${audienceKindLabel(c.audience.kind)}${lines.length ? ` · ${lines.join(" · ")}` : " · everyone who can get marketing email"}`;
}

function ProgressCard({
  counts,
  status,
  queuedForTomorrow,
}: {
  counts: MarketingCampaignCounts;
  status: MarketingCampaign["status"];
  queuedForTomorrow: boolean;
}) {
  const p = progressOf(counts);
  const pct = Math.round(p.fraction * 100);
  return (
    <Card data-testid="progress-card">
      <CardContent className="space-y-2 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">
            <span data-testid="progress-done">{formatCount(p.done)}</span> of {formatCount(p.targeted)} done
          </span>
          <span className="tabular-nums text-muted-foreground" data-testid="progress-pct">
            {pct}%
          </span>
        </div>
        <Progress value={pct} aria-label="Progress" data-testid="progress-bar" />
        <p className="text-xs text-muted-foreground">
          Sent {formatCount(counts.sent)} · failed {formatCount(counts.failed)} · skipped {formatCount(skippedTotal(counts))}
          {counts.skipped.cancelled ? ` (${formatCount(counts.skipped.cancelled)} by the cancel)` : ""}
          {status === "sending" ? ` · ${formatCount(Math.max(0, counts.queued - counts.sent - counts.failed))} still queued` : ""}
        </p>
        {queuedForTomorrow && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800" data-testid="queued-tomorrow">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Today's limit is reached. The rest is queued for tomorrow (IST).
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function GuardBanner({ reason, rates }: { reason: "bounce_guard" | "complaint_guard"; rates: MarketingCampaignRates }) {
  const bounce = reason === "bounce_guard";
  const what = bounce
    ? `bounces ${formatRate(rates.bounceRate)} (limit ${formatRate(GUARD_LIMITS.bounce)})`
    : `complaints ${formatRate(rates.complaintRate)} (limit ${formatRate(GUARD_LIMITS.complaint)})`;
  return (
    <Alert variant="destructive" className="border-red-300 bg-red-50 text-red-900" data-testid="guard-banner">
      <ShieldAlert className="h-4 w-4" />
      <AlertTitle>Paused automatically: {what} — check the list before resuming</AlertTitle>
      <AlertDescription>
        Nothing more goes out until an admin resumes it. Look at the bounced or complained recipients below first.
      </AlertDescription>
    </Alert>
  );
}

function FrozenEmailDialog({ id, open, onOpenChange }: { id: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const frozen = useQuery({
    queryKey: ["marketing-campaign", id, "frozen"],
    queryFn: () => marketingAdminApi.getCampaign(id, { frozen: true }),
    enabled: open,
    staleTime: Infinity,
  });
  const f = frozen.data?.frozen;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto" data-testid="frozen-email">
        <DialogHeader>
          <DialogTitle>The email as sent</DialogTitle>
          <DialogDescription>
            The copy frozen when the campaign started{f?.renderedAt ? ` (${formatIst(f.renderedAt)} IST)` : ""}. Merge tags are
            left as they are; each person got their own name.
          </DialogDescription>
        </DialogHeader>
        {frozen.isLoading ? (
          <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </p>
        ) : frozen.error ? (
          <MarketingErrorNotice error={marketingErrorOf(frozen.error)} />
        ) : !f?.html ? (
          <p className="py-6 text-sm text-muted-foreground">No frozen copy yet: it is made when the campaign starts.</p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                <p className="truncate font-semibold" data-testid="frozen-subject">
                  {f.subject}
                </p>
                <p className="truncate text-muted-foreground">{f.preheader || "No preheader"}</p>
              </div>
              <DeviceToggle value={device} onChange={setDevice} />
            </div>
            <div className="rounded-md border bg-slate-100 p-2" data-width={DEVICE_WIDTH[device]}>
              <EmailFrame html={f.html} width={DEVICE_WIDTH[device]} title="The email as sent" />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function CampaignReportPage() {
  const { id = "" } = useParams<{ id: string }>();
  const actions = useCampaignActions();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);

  const campaignQuery = useQuery({
    queryKey: ["marketing-campaign", id],
    queryFn: () => marketingAdminApi.getCampaign(id),
    refetchOnMount: "always",
    refetchInterval: (q) => (q.state.data && LIVE_STATUSES.includes(q.state.data.status) ? LIVE_MS : false),
    retry: false,
  });
  const c = campaignQuery.data;
  const live = !!c && LIVE_STATUSES.includes(c.status);
  const started = !!c && !["draft", "scheduled"].includes(c.status);

  const report = useQuery({
    queryKey: ["marketing-campaign-report", id],
    queryFn: () => marketingAdminApi.getCampaignReport(id),
    enabled: started,
    refetchOnMount: "always",
    refetchInterval: live ? LIVE_MS : false,
  });
  const overview = useQuery({
    queryKey: ["marketing-overview"],
    queryFn: () => marketingAdminApi.getOverview(),
    enabled: c?.status === "sending",
    refetchInterval: c?.status === "sending" ? LIVE_MS : false,
    staleTime: 10_000,
  });

  const back = (
    <Button variant="ghost" size="sm" className="px-2" asChild>
      <Link to={MARKETING_PATHS.campaigns} aria-label="Back to campaigns">
        <ArrowLeft className="h-4 w-4 sm:mr-1" />
        <span className="hidden sm:inline">Campaigns</span>
      </Link>
    </Button>
  );

  if (campaignQuery.error && !c) {
    return (
      <div className="space-y-4">
        {back}
        <MarketingErrorNotice error={marketingErrorOf(campaignQuery.error)} />
      </div>
    );
  }
  if (!c) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // The report's counts are the newest while it runs; the campaign's are as good otherwise.
  const counts = report.data?.counts ?? c.counts;
  const rates = report.data?.rates ?? c.rates;
  const today = overview.data?.today;
  const queuedForTomorrow =
    c.status === "sending" && !!today && today.sent !== null && today.sent >= today.cap && counts.queued > counts.sent + counts.failed;
  const guard = c.status === "paused" && (c.pausedReason === "bounce_guard" || c.pausedReason === "complaint_guard") ? c.pausedReason : null;
  const busy = actions.pause.isPending || actions.resume.isPending || actions.cancel.isPending || actions.duplicate.isPending;

  return (
    <div className="space-y-6">
      {/* ---------- header ---------- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {back}
          <h1 className="min-w-0 flex-1 truncate text-2xl font-sans font-extrabold tracking-tight sm:text-3xl" data-testid="report-title">
            {c.name}
          </h1>
          <CampaignStatusBadge status={c.status} pausedReason={c.pausedReason} />
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]" data-testid="report-meta">
            <dt className="text-muted-foreground">Audience</dt>
            <dd className="min-w-0 break-words">{audienceLine(c)}</dd>
            <dt className="text-muted-foreground">Template</dt>
            <dd>
              {c.template ? (
                <Link className="font-medium text-primary hover:underline" to={templateEditPath(String(c.templateId))}>
                  {c.template.name}
                </Link>
              ) : (
                "—"
              )}
              {c.templateVersion ? <span className="text-muted-foreground"> · sent v{c.templateVersion}</span> : null}
            </dd>
            <dt className="text-muted-foreground">utm_campaign</dt>
            <dd>
              <code className="break-all text-xs">{c.slug}</code>
            </dd>
            <dt className="text-muted-foreground">{c.launchedAt ? "Launched" : c.status === "scheduled" ? "Scheduled" : "Created"}</dt>
            <dd data-testid="report-launched">
              {c.launchedAt
                ? `${formatIst(c.launchedAt)} IST${c.launchedByName ? ` by ${c.launchedByName}` : ""}`
                : c.status === "scheduled"
                  ? `For ${formatIst(c.scheduledAt)} IST (${formatRelativeIst(c.scheduledAt)})${c.launchedByName ? `, by ${c.launchedByName}` : ""}`
                  : `${formatIst(c.createdAt)} IST${c.createdByName ? ` by ${c.createdByName}` : ""}`}
            </dd>
            {c.finishedAt && (
              <>
                <dt className="text-muted-foreground">{c.status === "cancelled" ? "Stopped" : "Finished"}</dt>
                <dd>{formatIst(c.finishedAt)} IST</dd>
              </>
            )}
            {c.cancelledAt && (
              <>
                <dt className="text-muted-foreground">Cancelled</dt>
                <dd>{formatIst(c.cancelledAt)} IST</dd>
              </>
            )}
          </dl>
          <div className="flex flex-wrap gap-2" data-testid="report-actions">
            {c.status === "sending" && (
              <Button variant="outline" onClick={() => actions.pause.mutate(c._id)} disabled={busy}>
                {actions.pause.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Pause className="mr-1 h-4 w-4" />}
                Pause
              </Button>
            )}
            {c.status === "paused" && (
              <Button onClick={() => actions.resume.mutate(c._id)} disabled={busy}>
                {actions.resume.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Play className="mr-1 h-4 w-4" />}
                Resume
              </Button>
            )}
            {EDITABLE_STATUSES.includes(c.status) && (
              <Button variant="outline" asChild>
                <Link to={campaignEditPath(c._id)}>
                  <Pencil className="mr-1 h-4 w-4" /> Edit
                </Link>
              </Button>
            )}
            {c.frozen?.renderedAt && (
              <Button variant="outline" onClick={() => setEmailOpen(true)}>
                <Eye className="mr-1 h-4 w-4" /> View email
              </Button>
            )}
            <Button variant="outline" onClick={() => actions.duplicate.mutate(c._id)} disabled={busy}>
              <Copy className="mr-1 h-4 w-4" /> Duplicate
            </Button>
            {CANCELLABLE_STATUSES.includes(c.status) && (
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setCancelOpen(true)} disabled={busy}>
                <Ban className="mr-1 h-4 w-4" /> Cancel
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ---------- banners ---------- */}
      {guard && <GuardBanner reason={guard} rates={rates} />}
      {c.status === "paused" && !guard && (
        <Alert className="border-amber-300 bg-amber-50" data-testid="paused-banner">
          <Pause className="h-4 w-4" />
          <AlertTitle>Paused by an admin</AlertTitle>
          <AlertDescription>Nothing more goes out until you resume it.</AlertDescription>
        </Alert>
      )}
      {c.status === "failed" && (
        <Alert variant="destructive" data-testid="failed-banner">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>The campaign failed</AlertTitle>
          <AlertDescription>{c.lastError || "It couldn't be prepared. Duplicate it to try again."}</AlertDescription>
        </Alert>
      )}
      {c.status === "scheduled" && (
        <Alert className="border-blue-200 bg-blue-50" data-testid="scheduled-banner">
          <CalendarClock className="h-4 w-4" />
          <AlertTitle>
            Scheduled for {formatIst(c.scheduledAt)} IST ({formatRelativeIst(c.scheduledAt)})
          </AlertTitle>
          <AlertDescription>The numbers start once it sends. Edit it to change the time or unschedule it.</AlertDescription>
        </Alert>
      )}
      {c.status === "draft" && (
        <Alert data-testid="draft-banner">
          <Pencil className="h-4 w-4" />
          <AlertTitle>This is a draft</AlertTitle>
          <AlertDescription>Nothing has been sent. Edit it to review and send it.</AlertDescription>
        </Alert>
      )}
      {started && (c.status === "sending" || c.status === "paused" || c.status === "cancelled") && (
        <ProgressCard counts={counts} status={c.status} queuedForTomorrow={queuedForTomorrow} />
      )}

      {started && (
        <>
          {/* ---------- numbers ---------- */}
          <section aria-label="Results" className="space-y-2">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <NumberCard testId="card-delivered" label="Delivered" value={counts.delivered} rate={rates.deliveryRate} rateOf="of sent" />
              <NumberCard
                testId="card-bounced"
                label="Bounced"
                value={counts.bounced}
                rate={rates.bounceRate}
                rateOf="of sent"
                alert={isOverBounce(rates.bounceRate) ? "Above 2%" : null}
              />
              <NumberCard
                testId="card-complaints"
                label="Complaints"
                value={counts.complained}
                rate={rates.complaintRate}
                rateOf="of sent"
                alert={isOverComplaint(rates.complaintRate) ? "Above 0.1%" : null}
              />
              <NumberCard testId="card-clicks" label="Unique clicks" value={counts.clicked} rate={rates.clickRate} rateOf="of delivered" />
              <NumberCard testId="card-opens" label="Opens*" value={counts.opened} rate={rates.openRate} rateOf="of delivered" />
              <NumberCard testId="card-unsubscribed" label="Unsubscribed" value={counts.unsubscribed} rate={rates.unsubscribeRate} rateOf="of delivered" />
            </div>
            <p className="text-xs text-muted-foreground">* Opens are approximate: Apple Mail opens every email automatically.</p>
          </section>

          {/* ---------- skips ---------- */}
          <section aria-label="Skipped" className="rounded-lg border p-4" data-testid="skips">
            <p className="text-sm font-semibold">
              Not sent to <span className="font-normal text-muted-foreground">· {formatCount(skippedTotal(counts))}</span>
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["Suppressed", counts.skipped.suppressed],
                ["Unsubscribed", counts.skipped.optedOut],
                ["Emailed in 24 h", counts.skipped.frequency],
                ["Invalid", counts.skipped.invalid],
                ["Duplicate", counts.skipped.duplicate],
                ["Cancelled", counts.skipped.cancelled],
              ].map(([label, n]) => (
                <div key={label as string} className="flex justify-between gap-2 lg:block">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums lg:text-base lg:font-medium">{formatCount(n as number)}</dd>
                </div>
              ))}
            </dl>
            {counts.failed > 0 && (
              <p className="mt-2 text-xs text-red-700">
                {formatCount(counts.failed)} failed to send after retries; filter the recipients by Failed to see why.
              </p>
            )}
          </section>

          {/* ---------- charts and links ---------- */}
          <section aria-label="Over time" className="space-y-2">
            <h2 className="text-lg font-semibold">Over time (IST hours)</h2>
            {report.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : report.error ? (
              <MarketingErrorNotice error={marketingErrorOf(report.error)} />
            ) : (
              <CampaignHourlyCharts hourly={report.data?.hourly ?? []} />
            )}
          </section>

          <section aria-label="Top links" className="space-y-2" data-testid="top-links">
            <h2 className="text-lg font-semibold">Top links</h2>
            {!report.data?.topLinks.length ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No clicks yet.</p>
            ) : (
              <div className="rounded-lg border">
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Link</TableHead>
                      <TableHead className="w-20 text-right sm:w-28">Clicks</TableHead>
                      <TableHead className="w-20 text-right sm:w-28">Unique</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.data.topLinks.map((l) => (
                      <TableRow key={l.url}>
                        <TableCell>
                          <a href={l.url} target="_blank" rel="noopener noreferrer" className="block truncate text-primary hover:underline" title={l.url}>
                            {l.url}
                          </a>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatCount(l.clicks)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCount(l.uniqueClicks)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          <RecipientsTable campaignId={c._id} live={live} />
        </>
      )}

      <CancelCampaignDialog
        name={c.name}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        pending={actions.cancel.isPending}
        onConfirm={() => actions.cancel.mutate(c._id, { onSettled: () => setCancelOpen(false) })}
      />
      <FrozenEmailDialog id={c._id} open={emailOpen} onOpenChange={setEmailOpen} />
    </div>
  );
}
