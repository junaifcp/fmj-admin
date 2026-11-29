// src/pages/admin/hiring/JobPipeline.tsx
// Admin job pipeline 3.1 (docs/admin-job-pipeline/phases/03.1-job-page-shell.md): one
// job's page, replacing the Jobs side panel. Header (title, company, status, moderation,
// tags, poster, actions) and tabs in the URL: Matched · Applied (3.2, 3.3) · Details ·
// History. Data through react-query, so later tabs share the cache and cancel stale
// requests.
import React, { useCallback, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { adminJobsApi } from "@/api/adminJobs";
import { PATHS } from "@/routes/paths";
import type { JobPipelineTab } from "@/types/jobPipeline";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanyVerificationBadge } from "@/components/admin/recruiters/RecruiterBits";
import { JobActionsMenu, ModerationBadge } from "@/components/admin/recruiters/JobModeration";
import { JobTagBadges } from "@/components/admin/recruiters/JobTags";
import { fmtDate, personName } from "@/components/admin/recruiters/recruiterFormat";
import {
  JobDetailsBody,
  JobHistoryList,
  PersonLink,
} from "@/components/admin/jobPipeline/JobDetailsPanel";
import { adminJobQueryKey } from "@/components/admin/jobPipeline/jobPipelineKeys";
import { MatchedTab, type MatchedCounts } from "@/components/admin/jobPipeline/MatchedTab";
import { AppliedTab } from "@/components/admin/jobPipeline/AppliedTab";
import { AdminFullViewSheet } from "@/components/admin/jobPipeline/AdminFullViewSheet";
import { useAdminDecision } from "@/components/admin/jobPipeline/useAdminDecision";
import { targetOf } from "@/components/admin/jobPipeline/decisionRules";
import { InsightsPanel } from "@/components/admin/jobPipeline/InsightsPanel";
import { ShareMenu } from "@/components/admin/jobPipeline/ShareMenu";
import { useJobInsights } from "@/components/admin/jobPipeline/useJobInsights";
import { urlMinOf } from "@/components/admin/jobPipeline/matchSliderRules";
import type { AdminPickRow, Decision, PickStatus } from "@/types/jobPipeline";

const TABS: { value: JobPipelineTab; label: string }[] = [
  { value: "matched", label: "Matched" },
  { value: "applied", label: "Applied" },
  { value: "details", label: "Details" },
  { value: "history", label: "History" },
];
const isTab = (v: string | null): v is JobPipelineTab => TABS.some((t) => t.value === v);
/** A job has at most 10 tags; show them all. */
const MAX_TAGS = 10;

const JobPipelinePage: React.FC = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: JobPipelineTab = isTab(tabParam) ? tabParam : "matched";
  // 3.2: tab counts from the Matched list (matched at the threshold, every applicant).
  const [counts, setCounts] = useState<MatchedCounts | null>(null);
  const onCounts = useCallback((c: MatchedCounts) => setCounts(c), []);

  const job = useQuery({
    queryKey: adminJobQueryKey(id),
    queryFn: ({ signal }) => adminJobsApi.get(id, { signal }),
    enabled: !!id,
    staleTime: 30_000,
  });

  // 3.5: insights for the committed threshold (?min, or the server's adaptive pick).
  const insights = useJobInsights(id, urlMinOf(params), !!job.data);
  const goTo = useCallback(
    (next: "matched" | "applied", status: PickStatus[]) => {
      const p = new URLSearchParams(params);
      if (next === "matched") p.delete("tab");
      else p.set("tab", next);
      if (status.length) p.set("status", [...status].sort().join(","));
      else p.delete("status");
      setParams(p, { replace: true });
    },
    [params, setParams],
  );
  const showMin = useCallback(
    (v: number) => {
      const p = new URLSearchParams(params);
      p.delete("tab");
      p.set("min", String(v));
      setParams(p, { replace: true });
    },
    [params, setParams],
  );

  // 3.3: decisions (one set of dialogs for both tabs and the profile) and the open profile.
  const decision = useAdminDecision(id, job.data?.companyId?.name ?? null);
  const [profileRow, setProfileRow] = useState<AdminPickRow | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const openProfile = useCallback((row: AdminPickRow) => {
    setProfileRow(row);
    setProfileOpen(true);
  }, []);
  const decideRow = useCallback(
    (row: AdminPickRow, d: Decision) => decision.request(targetOf(row), d),
    [decision],
  );

  const setTab = (next: string) => {
    const p = new URLSearchParams(params);
    if (next === "matched") p.delete("tab");
    else p.set("tab", next);
    setParams(p, { replace: true });
  };

  // Back to the list as it was (its filters live in the URL); a pasted link goes to the list.
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(PATHS.ADMIN.HIRING.JOBS);
  };
  const back = (
    <Button variant="ghost" size="sm" onClick={goBack}>
      <ArrowLeft className="h-4 w-4 mr-1" />
      Jobs
    </Button>
  );

  const afterAction = () => {
    void queryClient.invalidateQueries({ queryKey: adminJobQueryKey(id) });
  };

  if (job.isPending) {
    return (
      <div className="space-y-6">
        {back}
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (job.isError || !job.data) {
    return (
      <div className="space-y-4">
        {back}
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{job.error instanceof Error ? job.error.message : "Couldn't load this job"}</span>
            <Button size="sm" variant="outline" onClick={() => void job.refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const d = job.data;
  const removed = d.moderation.status === "removed";
  const poster = d.posterStatus === "ready" && d.posterImageUrl ? d.posterImageUrl : null;

  return (
    <div className="space-y-6">
      {back}

      {/* Header */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex gap-4">
            {poster && (
              <a
                href={poster}
                target="_blank"
                rel="noreferrer noopener"
                className="hidden sm:block shrink-0"
                aria-label="Open the hiring poster"
              >
                <img
                  src={poster}
                  alt=""
                  className="h-24 w-24 rounded-md border object-cover"
                />
              </a>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-start gap-2">
                <h1 className="text-xl sm:text-2xl font-semibold leading-tight break-words min-w-0 flex-1">
                  {d.title}
                  {d.publicUrl && !removed && (
                    <a
                      href={d.publicUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label="Open the public job page"
                      className="inline-flex align-middle ml-2 text-muted-foreground hover:text-primary"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </h1>
                <div className="flex items-center gap-2">
                  <ShareMenu share={insights.data?.share} />
                  <JobActionsMenu
                    jobId={d._id}
                    jobTitle={d.title}
                    status={d.status}
                    moderationStatus={d.moderation.status}
                    posterStatus={d.posterStatus}
                    onDone={afterAction}
                    triggerLabel="Actions"
                    tags={d.tags ?? []}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-medium">{d.companyId?.name ?? "No company"}</span>
                {d.companyId?.verified && <CompanyVerificationBadge value={d.companyId.verified} />}
                <Badge variant="outline" className="capitalize">
                  {d.status}
                </Badge>
                <ModerationBadge status={d.moderation.status} />
              </div>

              {/* Plain text flow, so a narrow screen wraps between words, not before a "·". */}
              <p className="text-sm text-muted-foreground">
                <span>
                  Posted by{" "}
                  {d.postedBy ? (
                    <PersonLink
                      p={{
                        _id: d.postedBy._id,
                        email: d.postedBy.email,
                        name: personName(d.postedBy),
                        role: d.postedBy.role,
                      }}
                    />
                  ) : (
                    "—"
                  )}
                  {d.postedBy?.role && <span className="capitalize"> ({d.postedBy.role})</span>}
                </span>
                {" · "}
                <span className="whitespace-nowrap">created {fmtDate(d.createdAt)}</span>
                {" · "}
                <span className="whitespace-nowrap">
                  {d.applicationCount} application{d.applicationCount === 1 ? "" : "s"}
                </span>
              </p>

              {d.tags && d.tags.length > 0 && <JobTagBadges tags={d.tags} max={MAX_TAGS} />}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3.5: funnel and alerts */}
      <InsightsPanel
        insights={insights.data}
        loading={insights.isPending}
        onGo={goTo}
        onShowMin={showMin}
        onOpenDetails={() => setTab("details")}
      />

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full justify-start overflow-x-auto">
          {TABS.map((t) => {
            const n =
              t.value === "matched" ? counts?.matched : t.value === "applied" ? counts?.applied : undefined;
            return (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
                {n !== undefined && (
                  <span className="ml-1.5 tabular-nums text-muted-foreground">
                    {n.toLocaleString("en-IN")}
                    {t.value === "matched" && counts?.capped ? "+" : ""}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <TabsContent value="matched" className="mt-4">
          <MatchedTab
            jobId={d._id}
            onCounts={onCounts}
            onOpenDetails={() => setTab("details")}
            onOpenProfile={openProfile}
            onDecide={decideRow}
            busy={decision.busy}
          />
        </TabsContent>
        <TabsContent value="applied" className="mt-4">
          <AppliedTab jobId={d._id} onOpenProfile={openProfile} onDecide={decideRow} busy={decision.busy} />
        </TabsContent>
        <TabsContent value="details" className="mt-4">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <JobDetailsBody detail={d} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <JobHistoryList detail={d} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AdminFullViewSheet
        jobId={d._id}
        row={profileRow}
        open={profileOpen}
        onOpenChange={setProfileOpen}
        onDecide={decision.request}
        busy={decision.busy}
      />
      {decision.dialogs}
    </div>
  );
};

export default JobPipelinePage;
