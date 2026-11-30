// src/components/admin/jobPipeline/InviteDialog.tsx
// Admin job pipeline 3.4: the WhatsApp invite confirm. It opens with a dry run (nothing
// sent, nothing written) and shows: how many will get a message, who is skipped and why,
// when it goes (quiet hours), the cost estimate, today's remaining admin invites and the
// template preview. Send is the only real write. While the template isn't set up
// (ADMIN_WA_INVITE_ENABLED off), it says so and offers Close only.
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type { InviteRequest, InviteResult } from "@/types/jobPipeline";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { inviteVarLines, sendsAtLabel, skipLines } from "./inviteRules";

export function InviteDialog({
  jobId,
  request,
  onClose,
  onSent,
}: {
  jobId: string;
  /** What to invite (ids or "all matching"); null = closed. */
  request: Omit<InviteRequest, "dryRun"> | null;
  onClose: () => void;
  onSent: (result: InviteResult) => void;
}) {
  const open = !!request;
  const dry = useQuery({
    queryKey: ["admin-job-invite-dry", jobId, JSON.stringify(request)],
    queryFn: () => adminJobPipelineApi.inviteWhatsapp(jobId, { ...request!, dryRun: true }),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const send = useMutation({
    mutationFn: () => adminJobPipelineApi.inviteWhatsapp(jobId, { ...request!, dryRun: false }),
    onSuccess: (result) => {
      onSent(result);
      onClose();
    },
    onError: (e) =>
      toast.error("Invites not sent", { description: e instanceof Error ? e.message : "Unknown error" }),
  });

  const d = dry.data;
  const now = new Date();
  const lines = d ? skipLines(d.skipped) : [];
  const when = d ? sendsAtLabel(d.sendsAt, now) : null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !send.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite on WhatsApp</DialogTitle>
          <DialogDescription>A check first: nothing is sent until you press Send.</DialogDescription>
        </DialogHeader>

        {dry.isPending ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking who can get an invite…
          </div>
        ) : dry.isError || !d ? (
          <Alert variant="destructive">
            <AlertDescription>
              {dry.error instanceof Error ? dry.error.message : "Couldn't check this selection"}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-lg font-semibold">
                Will send {d.willSend.toLocaleString("en-IN")} WhatsApp invite{d.willSend === 1 ? "" : "s"}
              </div>
              {lines.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-muted-foreground" aria-label="Skipped">
                  {lines.map((l) => (
                    <li key={l.label}>
                      Skipped {l.count.toLocaleString("en-IN")}: {l.label.toLowerCase()}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {when && (
                <>
                  <dt className="text-muted-foreground">Sends</dt>
                  <dd>{when === "now" ? "now" : `${when} (quiet hours)`}</dd>
                </>
              )}
              {d.costEstimateInr !== null && (
                <>
                  <dt className="text-muted-foreground">Cost</dt>
                  <dd>≈ ₹{d.costEstimateInr.toLocaleString("en-IN")}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Today</dt>
              <dd>{d.dailyRemaining.toLocaleString("en-IN")} admin invites left</dd>
            </dl>
            <div>
              <div className="mb-1 text-xs text-muted-foreground">
                Message values (the wording is the approved WhatsApp template)
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-xl bg-[#dcf8c6] px-3 py-2 text-[13px] leading-5 text-[#111b21]">
                {inviteVarLines(d.template.vars).map((l) => (
                  <div key={l.label} className="contents">
                    <dt className="text-[#111b21]/60">{l.label}</dt>
                    <dd className="min-w-0 break-words">{l.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {!d.template.ready && (
              <Alert className="border-amber-300 bg-amber-50 text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  WhatsApp template not set up yet. Ask the owner to finish step 5.1 (template approval,
                  then turn invites on).
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose} disabled={send.isPending}>
            {d && !d.template.ready ? "Close" : "Cancel"}
          </Button>
          {d && d.template.ready && (
            <Button onClick={() => send.mutate()} disabled={send.isPending || d.willSend === 0}>
              {send.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Send {d.willSend.toLocaleString("en-IN")} invite{d.willSend === 1 ? "" : "s"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
