// Email marketing (docs/email-marketing-ses 2.5, locked 10): the section's home,
// /admin/marketing. The sender as the API is set up (with what's missing, if anything),
// today's count against the daily cap, the last 30 days against the bounce and complaint
// lines, the campaigns sending, scheduled or paused, and quick actions. Refetches every
// 15 s while something is sending.
import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, FilePlus2, Plus, TriangleAlert, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingOverview } from "@/types/marketing";
import { formatCount } from "@/components/admin/marketing/audience";
import { CampaignStatusBadge } from "@/components/admin/marketing/CampaignStatusBadge";
import { BOUNCE_RED_ABOVE, COMPLAINT_RED_ABOVE, formatRate, formatWhen } from "@/components/admin/marketing/campaignText";
import { MarketingErrorNotice } from "@/components/admin/marketing/MarketingErrorNotice";
import { MARKETING_PATHS, campaignReportPath } from "@/components/admin/marketing/paths";

const LIVE_MS = 15_000;
const NOW_STATUSES = "sending,scheduled,paused";
const SETUP_DOC = "docs/email-marketing-ses/phases/00.1-ses-marketing-sender.md";

const CONSENT_MODE: Record<string, string> = {
  opt_out: "Opt-out: everyone except people who said no",
  opt_in: "Opt-in: only people who said yes",
};

/** Delivered over sent, as the API rounds its rates (4 decimals); null with nothing sent. */
const deliveryRate = (d: MarketingOverview["last30d"]) => (d.sent > 0 ? Math.round((d.delivered / d.sent) * 10_000) / 10_000 : null);

function Tile({ label, value, testId, children, alert }: { label: string; value: string; testId: string; children?: React.ReactNode; alert?: boolean }) {
  return (
    <div className={cn("rounded-md border p-3", alert && "border-red-300 bg-red-50")} data-testid={testId} data-alert={alert ? "true" : "false"}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-2xl font-semibold tabular-nums", alert && "text-red-700")} data-testid={`${testId}-value`}>
        {value}
      </p>
      {children}
    </div>
  );
}

/**
 * A rate against its red line: the track runs to twice the line, with a tick at the line.
 * The words under it say the same, so colour never carries it alone.
 */
function LineMeter({ rate, line }: { rate: number | null; line: number }) {
  const over = typeof rate === "number" && rate > line;
  const fill = typeof rate === "number" ? Math.min(1, rate / (line * 2)) : 0;
  return (
    <div className="mt-2 space-y-1">
      <div className="relative h-1.5 rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", over ? "bg-red-600" : "bg-foreground/60")} style={{ width: `${fill * 100}%` }} />
        <div className="absolute -top-1 bottom-[-4px] left-1/2 w-0.5 -translate-x-1/2 bg-foreground/70" />
      </div>
      <p className={cn("flex items-center gap-1 text-xs", over ? "font-medium text-red-700" : "text-muted-foreground")}>
        {over && <TriangleAlert className="h-3.5 w-3.5" aria-hidden />}
        {over ? `Above the ${formatRate(line)} line` : `Line: ${formatRate(line)}`}
      </p>
    </div>
  );
}

function SenderCard({ o }: { o: MarketingOverview }) {
  const rows: [string, string][] = [
    ["From", o.sender.from],
    ["Reply-To", o.sender.replyTo],
    ["Configuration set", o.sender.configurationSet],
    ["Tenant", o.sender.tenant],
    ["Consent mode", CONSENT_MODE[o.consentMode] ?? o.consentMode],
  ];
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Sender</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-2 text-sm" data-testid="sender">
          {rows.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="break-words font-medium">{v || "—"}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function TodayCard({ o }: { o: MarketingOverview }) {
  const { sent, cap, ratePerSec } = o.today;
  const pct = sent === null || cap <= 0 ? 0 : Math.min(100, Math.round((sent / cap) * 100));
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Today (IST)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3" data-testid="today">
        <p>
          <span className="text-3xl font-semibold tabular-nums" data-testid="today-sent">
            {sent === null ? "—" : formatCount(sent)}
          </span>
          <span className="text-muted-foreground"> of {formatCount(cap)} sent</span>
        </p>
        <Progress value={pct} aria-label="Sent today against the daily cap" />
        {sent === null ? (
          <p className="text-sm text-muted-foreground">Today's count is unknown: the counter (Redis) can't be reached.</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {sent >= cap ? "The daily cap is reached: the rest waits for tomorrow." : `${formatCount(cap - sent)} left today`} · up to {formatCount(ratePerSec)} a second
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function CampaignsNowCard({ o }: { o: MarketingOverview }) {
  const live = useQuery({
    queryKey: ["marketing-campaigns", "overview-now"],
    queryFn: () => marketingAdminApi.listCampaigns({ status: NOW_STATUSES, page: 1, limit: 10 }),
    refetchInterval: o.campaigns.sending > 0 ? LIVE_MS : false,
  });
  const items = live.data?.items ?? [];
  const counts = [
    `${formatCount(o.campaigns.sending)} sending`,
    `${formatCount(o.campaigns.scheduled)} scheduled`,
    `${formatCount(o.campaigns.paused)} paused`,
  ].join(" · ");
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Campaigns now</CardTitle>
        <p className="text-sm text-muted-foreground" data-testid="now-counts">
          {counts}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {live.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : live.isError ? (
          <MarketingErrorNotice error={marketingErrorOf(live.error)} />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="now-none">
            Nothing is sending, scheduled or paused.
          </p>
        ) : (
          <ul className="divide-y" data-testid="now-list">
            {items.map((c) => (
              <li key={c._id} className="flex items-center gap-2 py-2" data-testid="now-campaign">
                <div className="min-w-0 flex-1">
                  <Link to={campaignReportPath(c._id)} className="block truncate text-sm font-medium hover:underline">
                    {c.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">{formatWhen(c)}</p>
                </div>
                <CampaignStatusBadge status={c.status} pausedReason={c.pausedReason} />
              </li>
            ))}
          </ul>
        )}
        <Link to={MARKETING_PATHS.campaigns} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          All campaigns <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}

function Last30Card({ o }: { o: MarketingOverview }) {
  const d = o.last30d;
  const bounceOver = typeof d.bounceRate === "number" && d.bounceRate > BOUNCE_RED_ABOVE;
  const complaintOver = typeof d.complaintRate === "number" && d.complaintRate > COMPLAINT_RED_ABOVE;
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Last 30 days</CardTitle>
        <p className="text-sm text-muted-foreground">Campaigns launched in the last 30 days.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          <Tile label="Sent" value={formatCount(d.sent)} testId="d30-sent" />
          <Tile label="Delivered" value={formatRate(deliveryRate(d))} testId="d30-delivered">
            <p className="text-xs text-muted-foreground">{formatCount(d.delivered)} emails</p>
          </Tile>
          <Tile label="Bounces" value={formatRate(d.bounceRate)} testId="d30-bounce" alert={bounceOver}>
            <LineMeter rate={d.bounceRate} line={BOUNCE_RED_ABOVE} />
          </Tile>
          <Tile label="Complaints" value={formatRate(d.complaintRate)} testId="d30-complaint" alert={complaintOver}>
            <LineMeter rate={d.complaintRate} line={COMPLAINT_RED_ABOVE} />
          </Tile>
          <Tile label="Clicks" value={formatRate(d.clickRate)} testId="d30-click">
            <p className="text-xs text-muted-foreground">of delivered</p>
          </Tile>
          <Tile label="Unsubscribes" value={formatCount(d.unsubscribed)} testId="d30-unsub" />
        </div>
        <p className="text-xs text-muted-foreground">Delivered, bounces and complaints are out of sent; clicks are out of delivered.</p>
      </CardContent>
    </Card>
  );
}

export default function MarketingOverviewPage() {
  const overview = useQuery({
    queryKey: ["marketing-overview"],
    queryFn: () => marketingAdminApi.getOverview(),
    refetchOnMount: "always",
    refetchInterval: (q) => (q.state.data && q.state.data.campaigns.sending > 0 ? LIVE_MS : false),
  });
  const o = overview.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-3xl font-sans font-extrabold tracking-tight">Email marketing</h1>
          <p className="mt-1 text-muted-foreground">Campaigns through Amazon SES, and how the sender is doing.</p>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="quick-actions">
          <Button asChild>
            <Link to={`${MARKETING_PATHS.campaigns}/new`}>
              <Plus className="mr-1 h-4 w-4" /> New campaign
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to={`${MARKETING_PATHS.templates}?new=1`}>
              <FilePlus2 className="mr-1 h-4 w-4" /> New template
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to={`${MARKETING_PATHS.contactLists}?import=1`}>
              <Upload className="mr-1 h-4 w-4" /> Import list
            </Link>
          </Button>
        </div>
      </div>

      {overview.isError && !o ? (
        <MarketingErrorNotice error={marketingErrorOf(overview.error)} />
      ) : !o ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <>
          {o.configProblem && (
            <Alert variant="destructive" role="alert" data-testid="config-problem">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Sending isn't set up, so no campaign or test email can go out.</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                  {o.configProblem.split("; ").map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <p className="mt-2 text-sm">
                  Set the sender up as in <code className="font-mono">{SETUP_DOC}</code> (the backend's MARKETING_* settings), then restart the API.
                </p>
              </AlertDescription>
            </Alert>
          )}
          <div className="grid gap-4 lg:grid-cols-3">
            <TodayCard o={o} />
            <CampaignsNowCard o={o} />
            <SenderCard o={o} />
          </div>
          <Last30Card o={o} />
        </>
      )}
    </div>
  );
}
