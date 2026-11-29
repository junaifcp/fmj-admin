// src/components/admin/jobPipeline/AdminFullViewSheet.tsx
// Admin job pipeline 3.3: one candidate's full profile for this job, opened from a
// card's name. The body is the hirer full view's parts (ported in ./fullview), in the
// phone order. Admin adds: match %, the decision trail and invite state, contact with
// copy buttons (phone, WhatsApp, email even before an application), the job's remarks
// with FitMyJob team ones deletable, and a decision bar (keys F, S, N, H).
// Not here: interview questions (a hirer AI tool) and the Full CV (no admin CV route).
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Mail, MessageSquareText, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminJobPipelineApi } from "@/api/adminJobPipeline";
import type { AdminPickRow, Decision } from "@/types/jobPipeline";
import type { AdminPickFullView, FullViewHead, Remark } from "@/types/jobPipelineFullView";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { MatchPill } from "./AdminPickCard";
import { ResponsiveSheet, SheetDescription, SheetTitle } from "./ResponsiveSheet";
import { whatsappChatHref } from "./whatsapp";
import { AboutSection } from "./fullview/AboutSection";
import { CareerPath } from "./fullview/CareerPath";
import { FullViewSkeleton } from "./fullview/FullViewSkeleton";
import { IdentityCard } from "./fullview/IdentityCard";
import { PersonalCard } from "./fullview/PersonalCard";
import { SectionTitle } from "./fullview/parts";
import { SkillsSection } from "./fullview/SkillsSection";
import { StatTiles } from "./fullview/StatTiles";
import { ContactTrustChips } from "./fullview/TrustPanel";
import {
  DECISION_ACTIONS,
  ago,
  allowedDecisions,
  decisionLine,
  type DecisionTarget,
} from "./decisionRules";
import { adminFullViewKey } from "./jobPipelineKeys";

const REMARK_MAX = 1000;
const KEYS: Record<string, Decision> = { f: "fit", s: "shortlisted", n: "not_fit", h: "hired" };

const headOf = (row: AdminPickRow): FullViewHead => ({
  candidateUserId: row.candidateUserId,
  name: row.name,
  firstName: row.name.split(" ")[0] ?? "",
  initials: row.initials,
  profileImageUrl: row.profileImageUrl,
  introVideo: row.introVideo,
  verified: row.verified,
  headline: null,
  state: row.state,
  status: row.status,
});

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

function ContactRow({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Phone;
  label: string;
  value: string;
  href?: string | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border px-3 py-2">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" className="block truncate text-sm font-medium text-primary hover:underline">
            {value}
          </a>
        ) : (
          <div className="truncate text-sm font-medium">{value}</div>
        )}
      </div>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => void copy(value, label)} aria-label={`Copy ${label.toLowerCase()}`}>
        <Copy className="h-4 w-4" />
      </Button>
    </div>
  );
}

function AdminContact({ view }: { view: AdminPickFullView }) {
  const phone = view.phone ? `${view.dialCode ?? ""} ${view.phone}`.trim() : null;
  const wa = view.whatsapp?.sameAsPhone === false ? view.whatsapp : null;
  const waText = wa?.number ? `${wa.dialCode ?? ""} ${wa.number}`.trim() : phone;
  const waHref = wa?.number
    ? whatsappChatHref(wa.dialCode, wa.number)
    : whatsappChatHref(view.dialCode, view.phone);
  if (!phone && !view.email) return null;
  return (
    <section className="flex flex-col gap-2" aria-label="Contact">
      {phone && <ContactRow icon={Phone} label="Phone" value={phone} href={`tel:${phone.replace(/\s/g, "")}`} />}
      {waText && waHref && <ContactRow icon={MessageSquareText} label="WhatsApp" value={waText} href={waHref} />}
      {view.email && <ContactRow icon={Mail} label="Email" value={view.email} href={`mailto:${view.email}`} />}
    </section>
  );
}

function AdminStatus({ view, now }: { view: AdminPickFullView; now: Date }) {
  const line = decisionLine(view.decision, now);
  const inv = view.adminInvite;
  const invLine = inv
    ? inv.status === "failed"
      ? `Invite failed${inv.error ? ` (${inv.error.replace(/_/g, " ")})` : ""}`
      : `Invited ${inv.source === "admin" ? "by FitMyJob" : "by the hiring team"}${inv.at ? ` · ${ago(inv.at, now)}` : ""}${inv.clickedAt ? " · clicked the link" : ""}`
    : null;
  return (
    <section className="flex flex-col gap-1.5 rounded-xl bg-muted/60 px-3 py-2.5 text-sm" aria-label="For this job">
      <div className="flex flex-wrap items-center gap-2">
        <MatchPill percent={view.matchPercent} />
        {view.application && (
          <span className="text-xs text-muted-foreground">Applied {ago(view.application.appliedAt, now)}</span>
        )}
      </div>
      <div>{line ?? "No decision yet"}</div>
      {invLine && <div className={cn("text-xs", inv?.status === "failed" ? "text-destructive" : "text-muted-foreground")}>{invLine}</div>}
    </section>
  );
}

function AdminRemarks({ jobId, view, now }: { jobId: string; view: AdminPickFullView; now: Date }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const key = adminFullViewKey(jobId, view.candidateUserId);
  const patch = (f: (old: AdminPickFullView) => AdminPickFullView) =>
    qc.setQueryData<AdminPickFullView>(key, (old) => (old ? f(old) : old));

  const add = useMutation({
    mutationFn: (t: string) => adminJobPipelineApi.addRemark(jobId, view.candidateUserId, t),
    onSuccess: (remark: Remark) => {
      setText("");
      patch((old) => ({ ...old, remarks: [remark, ...old.remarks], remarkCount: old.remarkCount + 1 }));
      toast.success("Remark added", { description: "The hiring team sees it as FitMyJob team" });
    },
    onError: (e) => toast.error("Couldn't add the remark", { description: e instanceof Error ? e.message : undefined }),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminJobPipelineApi.deleteRemark(jobId, view.candidateUserId, id),
    onSuccess: (_r, id) => {
      patch((old) => ({ ...old, remarks: old.remarks.filter((r) => r.id !== id), remarkCount: Math.max(0, old.remarkCount - 1) }));
      toast.success("Remark deleted");
    },
    onError: (e) => toast.error("Couldn't delete the remark", { description: e instanceof Error ? e.message : undefined }),
  });

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle icon={MessageSquareText} aside={view.remarkCount ? `${view.remarkCount}` : undefined}>
        Remarks
      </SectionTitle>
      <div className="flex flex-col gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, REMARK_MAX))}
          placeholder="Add a remark for the hiring team (shown as FitMyJob team)"
          rows={2}
          aria-label="New remark"
        />
        <div className="flex justify-end">
          <Button size="sm" disabled={!text.trim() || add.isPending} onClick={() => add.mutate(text.trim())}>
            Add remark
          </Button>
        </div>
      </div>
      {view.remarks.length === 0 ? (
        <p className="text-sm text-muted-foreground">No remarks yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {view.remarks.map((r) => (
            <li key={r.id} className="rounded-xl border px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  <span className={cn("font-semibold", r.author.role === "admin" ? "text-primary" : "text-foreground")}>
                    {r.author.name}
                  </span>
                  {r.author.role !== "admin" && <span> ({r.author.role})</span>} · {ago(r.createdAt, now)}
                </span>
                {r.author.role === "admin" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={del.isPending}
                    onClick={() => del.mutate(r.id)}
                    aria-label="Delete remark"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              <p className="whitespace-pre-line text-sm">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminFullViewSheet({
  jobId,
  row,
  open,
  onOpenChange,
  onDecide,
  busy,
}: {
  jobId: string;
  /** The card that was opened (header shows from it while the view loads). */
  row: AdminPickRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecide: (target: DecisionTarget, decision: Decision) => void;
  busy: boolean;
}) {
  const uid = row?.candidateUserId ?? "";
  const [now] = useState(() => new Date());
  const q = useQuery({
    queryKey: adminFullViewKey(jobId, uid),
    queryFn: ({ signal }) => adminJobPipelineApi.getFullView(jobId, uid, { signal }),
    enabled: open && !!uid,
    staleTime: 30_000,
  });
  const view = q.data as AdminPickFullView | undefined;
  const head = row ? headOf(row) : null;

  const status = view?.application?.status ?? view?.decision?.value ?? row?.status ?? null;
  const target = useMemo<DecisionTarget | null>(
    () =>
      row
        ? {
            candidateUserId: row.candidateUserId,
            applicationId: view?.application?.id ?? row.applicationId,
            name: view?.name ?? row.name,
            firstName: view?.firstName ?? row.name.split(" ")[0] ?? "",
            initials: row.initials,
            imageUrl: row.profileImageUrl,
            decision: view ? view.decision : row.decision,
          }
        : null,
    [row, view],
  );
  const allowed = useMemo(
    () => (target ? allowedDecisions({ applicationId: target.applicationId, status: status as never }) : []),
    [target, status],
  );

  // Keys F / S / N / H, while open and not typing.
  useEffect(() => {
    if (!open || !target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || busy) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable)) return;
      const d = KEYS[e.key.toLowerCase()];
      if (d && allowed.includes(d) && status !== d) {
        e.preventDefault();
        onDecide(target, d);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, target, allowed, status, busy, onDecide]);

  const body =
    view && head ? (
      <>
        <IdentityCard head={{ ...head, headline: view.headline, status: (status as never) ?? head.status }} view={view} nameAs={SheetTitle} />
        <SheetDescription className="sr-only">
          Full profile of {view.name} for {view.job.title}
        </SheetDescription>
        <AdminStatus view={view} now={now} />
        <AdminContact view={view} />
        <ContactTrustChips trust={view.trust} />
        <StatTiles stats={view.stats} />
        <PersonalCard personal={view.personal} social={view.social} />
        <CareerPath view={view} />
        <SkillsSection skills={view.skills} />
        <AboutSection about={view.about} languages={view.languages} />
        <AdminRemarks jobId={jobId} view={view} now={now} />
      </>
    ) : q.isError ? (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <SheetTitle className="text-lg font-semibold">{head?.name ?? "Candidate"}</SheetTitle>
        <p className="text-[15px] text-muted-foreground">Couldn't load this profile.</p>
        <Button variant="outline" onClick={() => void q.refetch()}>
          Try again
        </Button>
      </div>
    ) : (
      <>
        {head ? <IdentityCard head={head} nameAs={SheetTitle} /> : <SheetTitle className="sr-only">Loading profile</SheetTitle>}
        <FullViewSkeleton sections={["contact", "stats", "career", "skills"]} />
      </>
    );

  return (
    <ResponsiveSheet
      open={open && !!row}
      onOpenChange={onOpenChange}
      className="gap-2 md:max-w-[640px]"
      footer={
        target && allowed.length > 0 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Decide for the employer">
            {DECISION_ACTIONS.filter((a) => allowed.includes(a.value)).map((a) => (
              <Button
                key={a.value}
                variant={status === a.value ? "default" : "outline"}
                className={cn("h-10 flex-1", a.value === "not_fit" && status !== a.value && "text-destructive")}
                disabled={busy || status === a.value}
                onClick={() => onDecide(target, a.value)}
                title={`Shortcut: ${a.value === "shortlisted" ? "S" : a.value === "not_fit" ? "N" : a.value[0].toUpperCase()}`}
              >
                {a.label}
              </Button>
            ))}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-5 pb-2 pt-1">{body}</div>
    </ResponsiveSheet>
  );
}
