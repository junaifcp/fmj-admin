// src/components/admin/recruiters/JobApplySettings.tsx
// External apply jobs 2.1 (docs/external-apply-jobs): the "Apply link & indexing…"
// dialog and the External / Noindex badges. Only admin sets these. Candidates on a
// job with an Apply URL are sent to that site; a noindex job is hidden from Google
// but still listed on FitMyJob.
import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminJobsApi } from "@/api/adminJobs";
import { fmtDateTime } from "./recruiterFormat";
import type { AdminApplyMode, AdminJobDetail } from "@/types/recruiterAdmin";
import { APPLY_URL_MAX, applyUrlProblem } from "./applyUrlRules";

/** "External" and "Noindex" next to a job title; nothing for a normal job. */
export const JobApplyBadges: React.FC<{ applyMode?: AdminApplyMode; noindex?: boolean }> = ({
  applyMode,
  noindex,
}) => {
  if (applyMode !== "external" && !noindex) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {applyMode === "external" && (
        <Badge
          variant="outline"
          className="gap-1 px-1.5 py-0 text-[11px] font-normal"
          title="Candidates apply on the company's own site"
        >
          <ExternalLink className="h-3 w-3" />
          External
        </Badge>
      )}
      {noindex && (
        <Badge
          variant="outline"
          className="border-dashed px-1.5 py-0 text-[11px] font-normal text-muted-foreground"
          title="Hidden from Google; still listed on FitMyJob"
        >
          Noindex
        </Badge>
      )}
    </span>
  );
};

type Loaded = Pick<
  AdminJobDetail,
  "applyUrl" | "noindex" | "applySettingsUpdatedAt" | "applySettingsUpdatedBy"
>;

/** Set or clear one job's Apply URL and "Hide from Google". */
export const EditJobApplySettingsDialog: React.FC<{
  open: boolean;
  jobId: string;
  jobTitle: string;
  onClose: () => void;
  onSaved: () => void;
}> = ({ open, jobId, jobTitle, onClose, onSaved }) => {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [noindex, setNoindex] = useState(false);
  const [noindexTouched, setNoindexTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  // List rows never carry the URL: read the job each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setLoaded(null);
    setLoadError(null);
    setNoindexTouched(false);
    adminJobsApi
      .get(jobId, { signal: ctrl.signal })
      .then((d) => {
        setLoaded(d);
        setUrl(d.applyUrl ?? "");
        setNoindex(d.noindex === true);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setLoadError(e instanceof Error ? e.message : "Couldn't load the job");
      });
    return () => ctrl.abort();
  }, [open, jobId]);

  const hadUrl = !!loaded?.applyUrl;
  const changeUrl = (value: string) => {
    setUrl(value);
    // Locked decision 3: adding a link to a job that had none pre-ticks "Hide from
    // Google", until the admin sets the switch themselves.
    if (!hadUrl && !noindexTouched && loaded) {
      setNoindex(value.trim() ? true : loaded.noindex === true);
    }
  };
  const changeNoindex = (on: boolean) => {
    setNoindexTouched(true);
    setNoindex(on);
  };

  const trimmed = url.trim();
  const problem = applyUrlProblem(url);
  const unchanged =
    !!loaded && trimmed === (loaded.applyUrl ?? "") && noindex === (loaded.noindex === true);

  const save = async () => {
    try {
      setSaving(true);
      await adminJobsApi.setApplySettings(jobId, { applyUrl: trimmed || null, noindex });
      toast.success("Apply settings saved", { description: "Recorded in the activity log" });
      onSaved();
      onClose();
    } catch (e) {
      toast.error("Couldn't save apply settings", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Apply link & indexing</DialogTitle>
          <DialogDescription>
            <span className="font-medium">{jobTitle}</span>. With an Apply URL, candidates who click
            Apply are sent to that site after signing in.
          </DialogDescription>
        </DialogHeader>

        {loadError ? (
          <p className="py-4 text-sm text-destructive">{loadError}</p>
        ) : !loaded ? (
          <p className="py-4 text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="apply-url">Apply URL</Label>
                {trimmed && !problem && (
                  <a
                    href={trimmed}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <Input
                id="apply-url"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={url}
                maxLength={APPLY_URL_MAX + 100}
                onChange={(e) => changeUrl(e.target.value)}
                aria-invalid={!!problem}
                aria-describedby="apply-url-help"
              />
              <p
                id="apply-url-help"
                className={`text-xs ${problem ? "text-destructive" : "text-muted-foreground"}`}
              >
                {problem ?? "Leave empty to take applications on FitMyJob."}
              </p>
              {trimmed && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto px-0 text-muted-foreground"
                  onClick={() => changeUrl("")}
                >
                  Remove link
                </Button>
              )}
            </div>

            <div className="flex items-start justify-between gap-4 rounded-md border p-3">
              <div className="space-y-1">
                <Label htmlFor="apply-noindex">Hide from Google</Label>
                <p className="text-xs text-muted-foreground">
                  No Google search or Google for Jobs listing. The job still shows on FitMyJob.
                </p>
              </div>
              <Switch id="apply-noindex" checked={noindex} onCheckedChange={changeNoindex} />
            </div>

            {loaded.applySettingsUpdatedAt && (
              <p className="text-xs text-muted-foreground">
                Last changed
                {loaded.applySettingsUpdatedBy?.name ? ` by ${loaded.applySettingsUpdatedBy.name}` : ""} on{" "}
                {fmtDateTime(loaded.applySettingsUpdatedAt)}
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !loaded || !!problem || unchanged}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
