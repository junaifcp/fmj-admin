// src/components/admin/jobPipeline/useAdminDecision.tsx
// Admin job pipeline 3.3: deciding for the employer (Fit, Shortlist, Not fit, Hired) from
// a card menu or the full profile. The flow:
//   Not fit → the reasons sheet (ported NotFitSheet) first;
//   then a confirm: "You're deciding for <Company>". It needs an override note
//   (5–300) when it changes the hiring team's decision; otherwise it offers
//   "Don't ask again for this job" (this browser session).
// On success the lists and the profile are patched in place (no refetch), and the
// job's insights and History are marked stale.
import { useCallback, useState } from "react";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type { AdminDecisionResult, AdminPicksData, Decision, DecisionView } from "@/types/jobPipeline";
import type { AdminPickFullView } from "@/types/jobPipelineFullView";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NotFitSheet } from "./NotFitSheet";
import type { NotFitInput } from "./hiringStatus";
import {
  DECISION_LABELS,
  OVERRIDE_NOTE_MAX,
  OVERRIDE_NOTE_MIN,
  confirmSkipKey,
  needsOverrideNote,
  overrideNoteOk,
  patchRowAfterDecision,
  type DecisionTarget,
} from "./decisionRules";
import { adminFullViewKey, adminInsightsKey, adminJobQueryKey } from "./jobPipelineKeys";


interface Pending {
  target: DecisionTarget;
  decision: Decision;
  notFit: NotFitInput | null;
  override: boolean;
}

const readSkip = (jobId: string) => {
  try {
    return sessionStorage.getItem(confirmSkipKey(jobId)) === "1";
  } catch {
    return false;
  }
};
const writeSkip = (jobId: string) => {
  try {
    sessionStorage.setItem(confirmSkipKey(jobId), "1");
  } catch {
    // Private mode or blocked storage: the confirm just keeps showing.
  }
};

export function useAdminDecision(jobId: string, companyName: string | null) {
  const qc = useQueryClient();
  const [notFitFor, setNotFitFor] = useState<DecisionTarget | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState("");
  const [skipNext, setSkipNext] = useState(false);
  const company = companyName?.trim() || "the employer";

  const applyResult = useCallback(
    (uid: string, result: AdminDecisionResult) => {
      qc.setQueriesData<InfiniteData<AdminPicksData>>({ queryKey: ["admin-job-picks", jobId] }, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((p) => ({
                ...p,
                rows: p.rows.map((r) => (r.candidateUserId === uid ? patchRowAfterDecision(r, result) : r)),
              })),
            }
          : old,
      );
      qc.setQueryData<AdminPickFullView>(adminFullViewKey(jobId, uid), (old) =>
        old
          ? {
              ...old,
              decision: result.decision,
              application: old.application ? { ...old.application, status: result.status } : null,
            }
          : old,
      );
      // Counts, tabs and History change: mark stale, refetch when next shown.
      void qc.invalidateQueries({ queryKey: ["admin-job-picks", jobId], refetchType: "none" });
      void qc.invalidateQueries({ queryKey: adminInsightsKey(jobId) });
      void qc.invalidateQueries({ queryKey: adminJobQueryKey(jobId) });
    },
    [qc, jobId],
  );

  const mutation = useMutation({
    mutationFn: (p: Pending & { overrideNote?: string }) =>
      adminJobPipelineApi.decide(jobId, p.target.candidateUserId, {
        decision: p.decision,
        ...(p.notFit ? { reasons: p.notFit.reasons, note: p.notFit.note } : {}),
        ...(p.overrideNote ? { overrideNote: p.overrideNote } : {}),
      }),
    onSuccess: (result, p) => {
      applyResult(p.target.candidateUserId, result);
      toast.success(`${p.target.name}: ${DECISION_LABELS[p.decision]}`, {
        description: `Decided for ${company} as FitMyJob team${result.overridden ? " (override noted)" : ""}`,
      });
    },
    onError: (e) => {
      toast.error("Couldn't save the decision", {
        description: e instanceof Error ? e.message : "Unknown error",
      });
    },
  });

  const proceed = useCallback(
    (target: DecisionTarget, decision: Decision, notFit: NotFitInput | null) => {
      const override = needsOverrideNote(target.decision, decision);
      if (!override && readSkip(jobId)) {
        mutation.mutate({ target, decision, notFit, override });
        return;
      }
      setNote("");
      setSkipNext(false);
      setPending({ target, decision, notFit, override });
    },
    [jobId, mutation],
  );

  /** Start a decision on someone. */
  const request = useCallback(
    (target: DecisionTarget, decision: Decision) => {
      if (decision === "not_fit") setNotFitFor(target);
      else proceed(target, decision, null);
    },
    [proceed],
  );

  const confirm = () => {
    if (!pending) return;
    if (pending.override && !overrideNoteOk(note)) return;
    if (!pending.override && skipNext) writeSkip(jobId);
    mutation.mutate({ ...pending, overrideNote: pending.override ? note.trim() : undefined });
    setPending(null);
  };

  const current = pending?.target.decision;
  const dialogs = (
    <>
      <NotFitSheet
        open={!!notFitFor}
        onOpenChange={(o) => !o && setNotFitFor(null)}
        firstName={notFitFor?.firstName ?? ""}
        initials={notFitFor?.initials}
        imageUrl={notFitFor?.imageUrl}
        submitting={mutation.isPending}
        onSubmit={(input) => {
          const t = notFitFor;
          setNotFitFor(null);
          if (t) proceed(t, "not_fit", input);
        }}
      />
      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>You're deciding for {company}</DialogTitle>
            <DialogDescription>
              {pending?.target.name} will be marked{" "}
              <span className="font-semibold text-foreground">
                {pending ? DECISION_LABELS[pending.decision] : ""}
              </span>
              . {company} sees this as decided by FitMyJob.
            </DialogDescription>
          </DialogHeader>
          {pending?.override ? (
            <div className="space-y-2">
              <p className="text-sm">
                {current?.by ? `${current.by.name} (${current.by.role})` : "The hiring team"} marked them{" "}
                <span className="font-semibold">{current ? DECISION_LABELS[current.value] : ""}</span>. Say why
                you're changing it (kept in the Activity log).
              </p>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, OVERRIDE_NOTE_MAX))}
                placeholder="e.g. The employer asked us on a call to move them on"
                rows={3}
                aria-label="Override note"
              />
              <p className="text-right text-xs text-muted-foreground">
                {note.trim().length < OVERRIDE_NOTE_MIN
                  ? `At least ${OVERRIDE_NOTE_MIN} characters`
                  : `${note.length}/${OVERRIDE_NOTE_MAX}`}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Checkbox
                id="decide-skip"
                checked={skipNext}
                onCheckedChange={(v) => setSkipNext(v === true)}
              />
              <Label htmlFor="decide-skip" className="text-sm font-normal">
                Don't ask again for this job
              </Label>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button onClick={confirm} disabled={!!pending?.override && !overrideNoteOk(note)}>
              Mark {pending ? DECISION_LABELS[pending.decision] : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return { request, busy: mutation.isPending, dialogs };
}
