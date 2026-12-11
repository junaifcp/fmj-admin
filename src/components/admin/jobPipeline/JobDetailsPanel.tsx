// src/components/admin/jobPipeline/JobDetailsPanel.tsx
// Admin job pipeline 3.1: what the old Jobs side panel showed, now the job page's
// Details and History tabs. Moved here from pages/admin/recruiters/Jobs.tsx unchanged.
import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AutoFlagChips } from "@/components/admin/recruiters/JobModeration";
import { fmtDateTime, personName } from "@/components/admin/recruiters/recruiterFormat";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { PATHS } from "@/routes/paths";
import type { AdminJobDetail } from "@/types/recruiterAdmin";
import { JOB_ACTION_LABELS } from "./jobPipelineKeys";


const stripHtml = (html?: string) =>
  (html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const money = (n?: number) => (n != null ? n.toLocaleString() : "");

export const PersonLink: React.FC<{
  p: { _id: string; email: string; name?: string; role?: string } | null;
}> = ({ p }) => {
  if (!p) return <span className="text-muted-foreground">—</span>;
  return (
    <OwnerLink id={p._id} role={p.role}>
      {p.name || p.email}
    </OwnerLink>
  );
};

/** The moderation alert, facts, skills and description. */
export const JobDetailsBody: React.FC<{ detail: AdminJobDetail }> = ({ detail }) => (
  <div className="space-y-6">
    {detail.moderation.status !== "none" && (
      <Alert variant={detail.moderation.status === "removed" ? "destructive" : "default"}>
        <AlertDescription>
          <div className="font-medium">
            {detail.moderation.status === "removed" ? "Removed" : "Flagged"}{" "}
            {fmtDateTime(detail.moderation.at)}
            {detail.moderation.by ? ` by ${personName(detail.moderation.by)}` : " automatically"}
          </div>
          {detail.moderation.reason && <div>{detail.moderation.reason}</div>}
        </AlertDescription>
      </Alert>
    )}
    <AutoFlagChips flags={detail.moderation.autoFlags} />

    <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm max-w-2xl">
      <dt className="text-muted-foreground">Salary</dt>
      <dd className="col-span-2">
        {detail.salary?.min || detail.salary?.max
          ? `${detail.salary?.currency ?? ""} ${money(detail.salary?.min)}–${money(detail.salary?.max)}`.trim()
          : "—"}
      </dd>
      <dt className="text-muted-foreground">Location</dt>
      <dd className="col-span-2">{detail.location?.formattedAddress || detail.location?.city || "—"}</dd>
      <dt className="text-muted-foreground">Type</dt>
      <dd className="col-span-2 capitalize">{detail.type ?? "—"}</dd>
      <dt className="text-muted-foreground">Experience</dt>
      <dd className="col-span-2">
        {detail.experienceYears != null ? `${detail.experienceYears}+ years` : "—"}
      </dd>
      <dt className="text-muted-foreground">Posted by</dt>
      <dd className="col-span-2">
        {detail.postedBy ? (
          <PersonLink
            p={{
              _id: detail.postedBy._id,
              email: detail.postedBy.email,
              name: personName(detail.postedBy),
              role: detail.postedBy.role,
            }}
          />
        ) : (
          "—"
        )}
        {detail.postedBy?.role && (
          <span className="text-muted-foreground capitalize"> · {detail.postedBy.role}</span>
        )}
      </dd>
      {detail.assignedRecruiterId && (
        <>
          <dt className="text-muted-foreground">Claimed by</dt>
          <dd className="col-span-2">
            <PersonLink
              p={{
                _id: detail.assignedRecruiterId._id,
                email: detail.assignedRecruiterId.email,
                name: personName(detail.assignedRecruiterId),
                role: "recruiter",
              }}
            />
          </dd>
        </>
      )}
      <dt className="text-muted-foreground">Public link</dt>
      <dd className="col-span-2 break-all">
        {detail.publicUrl ? (
          <a
            href={detail.publicUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary hover:underline inline-flex items-center gap-1"
          >
            {detail.publicUrl}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          "—"
        )}
        {detail.moderation.status === "removed" && (
          <div className="text-xs text-muted-foreground">Returns "not found" while removed</div>
        )}
      </dd>
      {/* External apply jobs 2.1: set from the actions menu, "Apply link & indexing…". */}
      <dt className="text-muted-foreground">Apply</dt>
      <dd className="col-span-2 break-all">
        {detail.applyUrl ? (
          <a
            href={detail.applyUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary hover:underline inline-flex items-center gap-1"
          >
            {detail.applyUrl}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          "On FitMyJob"
        )}
      </dd>
      <dt className="text-muted-foreground">Google</dt>
      <dd className="col-span-2">
        {detail.noindex ? "Hidden (noindex)" : "Indexed when active"}
        {detail.applySettingsUpdatedAt && (
          <div className="text-xs text-muted-foreground">
            Apply settings changed {fmtDateTime(detail.applySettingsUpdatedAt)}
            {detail.applySettingsUpdatedBy?.name ? ` by ${detail.applySettingsUpdatedBy.name}` : ""}
          </div>
        )}
      </dd>
    </dl>

    {detail.skills && detail.skills.length > 0 && (
      <div className="flex flex-wrap gap-1">
        {detail.skills.map((s) => (
          <Badge key={s._id} variant="outline">
            {s.name}
          </Badge>
        ))}
      </div>
    )}

    {(detail.summary || detail.description) && (
      <div className="space-y-2 text-sm max-w-3xl">
        {detail.summary && <p className="font-medium">{detail.summary}</p>}
        {detail.description && (
          <p className="text-muted-foreground whitespace-pre-line">{stripHtml(detail.description)}</p>
        )}
      </div>
    )}
  </div>
);

/** The job's admin history (newest first, up to 50) and a link to the full Activity log. */
export const JobHistoryList: React.FC<{ detail: AdminJobDetail }> = ({ detail }) => (
  <div className="space-y-3">
    {detail.history.length === 0 ? (
      <p className="text-sm text-muted-foreground">No admin actions yet</p>
    ) : (
      <ul className="space-y-2">
        {detail.history.map((h) => (
          <li key={h._id} className="text-sm">
            <span className="font-medium">{JOB_ACTION_LABELS[h.action] ?? h.action}</span>
            <span className="text-muted-foreground">
              {" "}
              · {personName(h.actorId)} · {fmtDateTime(h.createdAt)}
            </span>
            {h.reason && <div className="text-muted-foreground">{h.reason}</div>}
          </li>
        ))}
      </ul>
    )}
    <Link
      to={`${PATHS.ADMIN.HIRING.ACTIVITY}?targetType=job&targetId=${encodeURIComponent(detail._id)}`}
      className="text-sm text-primary hover:underline"
    >
      See all in the Activity log
    </Link>
  </div>
);
