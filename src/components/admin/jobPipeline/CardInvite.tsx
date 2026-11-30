// src/components/admin/jobPipeline/CardInvite.tsx
// Admin job pipeline 6.1 (docs/admin-job-pipeline/phases/06.1-single-invites-template-04.md):
// the "Invite to apply" button under each candidate card. One candidate per send.
//   - Applied  → "Applied" (disabled)
//   - invited  → "Invited" (disabled; "Invited · sends at 09:30" while it waits out quiet hours)
//   - failed   → "Invite failed · Retry"
//   - blocked  → "Invite to apply" (disabled) with the reason under it
//   - ready    → "Invite to apply"
// Pressing it opens a small confirm with the message values, built from what the page
// already has (no API call); Send is the one request: POST …/invites/whatsapp with this
// candidate's id. The row is patched to Invited by the tab (onSent).
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, Loader2, MessageCircle, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type { AdminPickRow, InviteResult } from "@/types/jobPipeline";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  BLOCK_LABELS,
  cardInviteVars,
  inviteButtonState,
  inviteErrorText,
  inviteVarLines,
  istTime,
  sendsAtFor,
  sendsAtLabel,
  skipLines,
  type InviteJob,
} from "./inviteRules";

function errorCode(e: unknown): string | undefined {
  const data = (e as { original?: { response?: { data?: { error?: { code?: unknown } } } } })
    ?.original?.response?.data;
  const code = data?.error?.code;
  return typeof code === "string" ? code : undefined;
}

export function CardInvite({
  jobId,
  job,
  row,
  now,
  onSent,
  compact = false,
}: {
  jobId: string;
  /** The page's job (title, company, city, public link) for the preview. */
  job: InviteJob;
  row: AdminPickRow;
  now: Date;
  /** Patch the lists (Invited) and refresh the insights. */
  onSent: (result: InviteResult) => void;
  /** Smaller, not full width (Best to invite rows). */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const state = inviteButtonState(row, now);
  const vars = cardInviteVars(row.name, job);
  const first = vars.variable_01;

  const send = useMutation({
    mutationFn: () =>
      adminJobPipelineApi.inviteWhatsapp(jobId, {
        candidateUserIds: [row.candidateUserId],
        dryRun: false,
      }),
    onSuccess: (result) => {
      setOpen(false);
      onSent(result);
      if (result.willSend > 0) {
        const when = sendsAtLabel(result.sendsAt, new Date());
        toast.success(`Invite queued for ${first}`, {
          description: when && when !== "now" ? `Sends ${when}` : undefined,
        });
      } else if (result.invites?.some((i) => i.status === "failed")) {
        toast.error(`Invite for ${first} couldn't be queued`, { description: "Try again in a minute." });
      } else {
        const reason = skipLines(result.skipped)[0]?.label;
        toast(`Not sent to ${first}`, { description: reason ?? "Not eligible for an invite" });
      }
    },
    onError: (e) =>
      toast.error("Invite not sent", {
        description: inviteErrorText(errorCode(e), e instanceof Error ? e.message : ""),
      }),
  });

  const size = compact ? "h-8 px-2.5 text-xs" : "h-9 w-full";

  if (state.kind === "applied") {
    return (
      <Button size="sm" variant="outline" disabled className={cn(size, "disabled:opacity-100")}>
        <Check className="mr-1.5 h-4 w-4 text-fullview-success" aria-hidden="true" />
        Applied
      </Button>
    );
  }
  if (state.kind === "invited") {
    return (
      <Button size="sm" variant="outline" disabled className={cn(size, "disabled:opacity-100")}>
        <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
        {state.sendsAt ? `Invited · sends at ${istTime(state.sendsAt)}` : "Invited"}
      </Button>
    );
  }
  if (state.kind === "blocked") {
    const reason = BLOCK_LABELS[state.reason] ?? "Can't be invited";
    return (
      <div className={cn(compact ? "inline-flex" : "flex flex-col gap-1")} title={reason}>
        <Button size="sm" variant="outline" disabled className={size} aria-label={`Invite to apply: ${reason}`}>
          <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Invite to apply
        </Button>
        {!compact && <span className="text-center text-[11px] text-muted-foreground">{reason}</span>}
      </div>
    );
  }

  const sendsAt = sendsAtFor(new Date());
  const later = sendsAt.getTime() - Date.now() > 90_000;
  return (
    <Popover open={open} onOpenChange={(o) => !send.isPending && setOpen(o)}>
      <PopoverTrigger asChild>
        {state.kind === "failed" ? (
          <Button size="sm" variant="outline" className={cn(size, "border-destructive/40 text-destructive hover:text-destructive")}>
            <RotateCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Invite failed · Retry
          </Button>
        ) : (
          <Button size="sm" className={cn(size, "bg-cta text-cta-foreground hover:bg-cta-hover")}>
            <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Invite to apply
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3 text-sm">
        <div className="font-semibold">Invite {first} on WhatsApp?</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-xl bg-[#dcf8c6] px-3 py-2 text-[13px] leading-5 text-[#111b21]">
          {inviteVarLines(vars).map((l) => (
            <div key={l.label} className="contents">
              <dt className="text-[#111b21]/60">{l.label}</dt>
              <dd className="min-w-0 break-words">{l.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          {later
            ? `Outside 09:30–20:30 IST: it sends ${sendsAtLabel(sendsAt.toISOString(), new Date())}.`
            : "Sends now."}
        </p>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setOpen(false)} disabled={send.isPending}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => send.mutate()} disabled={send.isPending}>
            {send.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Send invite
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
