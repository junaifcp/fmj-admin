// Meta employer leads 2.1: one lead in a side sheet: what the employer typed, contact,
// Meta source, the existing-employer match, the linked company, and the history.
// Recruiter posting removal 3.1: a linked lead shows how it was linked and when the
// sign-up link was last shared.
// Employer lead conversion 4.2 (docs/employer-lead-conversion/phases/04.2): a Conversion
// section on top: the state, the reasons, the edit form and the lead's action (Save and
// check, Convert, Retry, Reopen, Open company). The drawer asks again every 5 seconds
// while the server works on the lead. A lead from an older backend has no `conversion`
// key and gets no such section.
// 4.3: a converted lead whose account was made from it and never signed in to gets a
// Change sign-in email link.
// Ad form confirm 5.1 (docs/ad-form-confirm locked 42): the job reads "Waiting for the
// employer" until they confirm their email, and "Employer confirmed" says whether and how.
import React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { AdLeadDetail, AdLeadEdit } from "@/types/employerAdLeads";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { ReasonDialog } from "@/components/admin/recruiters/RecruiterBits";
import { fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import {
  AD_TONE_CLASSES,
  answerLabel,
  errorLabel,
  genderLabel,
  leadPills,
  linkedViaLabel,
  platformLabel,
  reasonLabel,
  salaryRange,
} from "./employerLeadsFormat";
import {
  canChangeEmail,
  canRelease,
  canRemove,
  companyHref,
  confirmLabel,
  conflictText,
  convertSentence,
  fieldErrors,
  isMoving,
  jobHref,
  jobLabel,
  jobsWaitForEmployer,
  leadApiError,
  leadOffer,
  reasonField,
  welcomeLabel,
  type EditField,
} from "./leadActions";
import LeadEditForm from "./LeadEditForm";
import ChangeEmailDialog from "./ChangeEmailDialog";

/** How often the drawer asks again while the lead is being checked or converted. */
const MOVING_REFETCH_MS = 5_000;

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[130px_1fr] gap-2 py-1 text-sm">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="break-words">{children ?? "—"}</dd>
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-1">
    <h3 className="text-sm font-semibold">{title}</h3>
    <dl>{children}</dl>
  </section>
);

/** What a save turned the lead into, for the toast. */
function savedToast(lead: AdLeadDetail): string {
  const state = lead.conversion?.state;
  if (state === "ready") return "Saved. The lead is ready to convert.";
  if (state === "checking") return "Saved. The lead is still being checked.";
  return "Saved. The lead still needs review.";
}

/**
 * The Conversion section. Every action refetches the list and its counts (step 7) by
 * invalidating all employer-ad-lead queries; Save and Reopen also put the answered lead
 * straight into the drawer.
 */
const Conversion: React.FC<{ lead: AdLeadDetail }> = ({ lead }) => {
  const queryClient = useQueryClient();
  const conv = lead.conversion ?? null;
  const offer = leadOffer(lead);
  const company = lead.form.companyName || lead.company?.name || null;
  const companyId = lead.company?.id ?? lead.companyId;
  const [serverErrors, setServerErrors] = React.useState<Partial<Record<EditField, string>>>({});
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [emailOpen, setEmailOpen] = React.useState(false);

  const refreshAll = () => void queryClient.invalidateQueries({ queryKey: employerAdLeadKeys.all });
  const putLead = (next: AdLeadDetail) => {
    queryClient.setQueryData(employerAdLeadKeys.detail(lead.id), next);
    // The list and its counts; the drawer already has the new lead.
    void queryClient.invalidateQueries({ queryKey: ["employer-ad-leads", "list"] });
  };
  /** A 409 (or anything else that is not a refused field): say it and load the lead again. */
  const failed = (e: unknown, what: string) => {
    const err = leadApiError(e);
    toast.error(what, { description: err.status === 409 ? conflictText(err) : err.message });
    refreshAll();
  };

  const save = useMutation({
    mutationFn: (body: AdLeadEdit) => employerAdLeadsApi.editLead(lead.id, body),
    onSuccess: (next) => {
      setServerErrors({});
      putLead(next);
      toast.success(savedToast(next));
    },
    onError: (e) => {
      const err = leadApiError(e);
      const byField = fieldErrors(err);
      if (Object.keys(byField).length > 0) {
        setServerErrors(byField);
        return;
      }
      failed(e, "Could not save the lead");
    },
  });
  const convert = useMutation({
    mutationFn: () => employerAdLeadsApi.convertLead(lead.id),
    onSuccess: () => {
      toast.success(company ? `${company} is being converted.` : "The lead is being converted.");
      refreshAll();
    },
    onError: (e) => {
      // LEAD_BUSY: someone else pressed Convert; the reload shows it converting.
      if (leadApiError(e).code === "LEAD_BUSY") refreshAll();
      else failed(e, "Could not convert the lead");
    },
    onSettled: () => setConfirmOpen(false),
  });
  const retry = useMutation({
    mutationFn: () => employerAdLeadsApi.retryLead(lead.id),
    onSuccess: () => {
      toast.success("Trying again.");
      refreshAll();
    },
    onError: (e) => {
      if (leadApiError(e).code === "LEAD_BUSY") refreshAll();
      else failed(e, "Could not try again");
    },
  });
  const reopen = useMutation({
    mutationFn: () => employerAdLeadsApi.reopenLead(lead.id),
    onSuccess: (next) => {
      putLead(next);
      toast.success("Lead reopened.");
    },
    onError: (e) => failed(e, "Could not reopen the lead"),
  });
  const busy = save.isPending || convert.isPending || retry.isPending || reopen.isPending;

  // Reasons that belong to no field, and every reason when there is no form to sit beside.
  const loose = (conv?.reasons ?? []).filter((r) => !offer.canEdit || !reasonField(r));
  const converted = conv?.state === "converted";
  const confirmed = confirmLabel(lead.confirm);
  const moving = isMoving(lead);
  const nothing = !offer.action && !offer.note && !offer.canEdit && !converted && loose.length === 0 && conv?.state !== "failed";
  if (nothing) return null;

  const action = (dirty: boolean) => {
    if (offer.action === "convert") {
      return (
        <>
          <Button type="button" disabled={busy || dirty} onClick={() => setConfirmOpen(true)}>
            {convert.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Convert
          </Button>
          {dirty && <span className="text-xs text-muted-foreground">Save your changes first.</span>}
        </>
      );
    }
    if (offer.action === "retry") {
      return (
        <>
          <Button type="button" disabled={busy || dirty} onClick={() => retry.mutate()}>
            {retry.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Retry
          </Button>
          {dirty && <span className="text-xs text-muted-foreground">Save your changes first.</span>}
        </>
      );
    }
    return null;
  };

  return (
    <section className="space-y-3 rounded-lg border bg-muted/30 p-4" aria-label="Conversion">
      <h3 className="text-sm font-semibold">Conversion</h3>

      {moving && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />
          {offer.note}
        </p>
      )}
      {!moving && offer.note && <p className="text-sm text-muted-foreground">{offer.note}</p>}

      {conv?.state === "failed" && (
        <Alert variant="destructive">
          <AlertDescription>
            {errorLabel(conv.errorCode)}.{conv.attempts > 0 ? ` Tried ${conv.attempts === 1 ? "once" : `${conv.attempts} times`}.` : ""}
          </AlertDescription>
        </Alert>
      )}

      {loose.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-sm text-amber-800" aria-label="Why it is not ready">
          {loose.map((r) => (
            <li key={r}>{reasonLabel(r)}</li>
          ))}
        </ul>
      )}

      {converted && (
        <dl>
          <Field label="Company">
            {companyId ? (
              <Link className="text-primary hover:underline" to={companyHref(companyId)}>
                {lead.company?.name ?? "Open company"}
              </Link>
            ) : (
              "—"
            )}
          </Field>
          <Field label="Job">
            {lead.job ? (
              <>
                <Link className="text-primary hover:underline" to={jobHref(lead.job.id)}>
                  {lead.job.title}
                </Link>
                <span className="text-muted-foreground"> · {jobLabel(conv) ?? lead.job.status}</span>
              </>
            ) : (
              "The employer already had this job open"
            )}
          </Field>
          <Field label="Welcome email">{welcomeLabel(conv?.welcome, conv?.noEmail, !!lead.confirm)}</Field>
          <Field label="Employer signed in">
            {lead.account ? (lead.account.signedIn ? "Yes" : "Not yet") : "Their own account, from before"}
            {canChangeEmail(lead) && (
              <>
                {" · "}
                <button
                  type="button"
                  className="font-medium text-primary underline underline-offset-2"
                  onClick={() => setEmailOpen(true)}
                >
                  Change sign-in email
                </button>
              </>
            )}
          </Field>
          {confirmed && <Field label="Employer confirmed">{confirmed}</Field>}
          <Field label="Converted">{fmtDateTime(conv?.convertedAt ?? null)}</Field>
        </dl>
      )}

      {offer.canEdit && (
        <LeadEditForm
          // A saved lead comes back with new values: start the form again from them.
          key={`${lead.id}:${conv?.checkedAt ?? ""}:${conv?.state ?? ""}`}
          lead={lead}
          saving={save.isPending}
          serverErrors={serverErrors}
          alwaysShowSave={offer.action === "save_check"}
          onSave={(body) => {
            setServerErrors({});
            save.mutate(body);
          }}
          actions={action}
        />
      )}

      {offer.action === "reopen" && (
        <Button type="button" disabled={busy} onClick={() => reopen.mutate()}>
          {reopen.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
          Reopen
        </Button>
      )}
      {offer.action === "open_company" && companyId && (
        <Button asChild variant="outline">
          <Link to={companyHref(companyId)}>Open company</Link>
        </Button>
      )}

      <ChangeEmailDialog
        open={emailOpen}
        leadId={lead.id}
        currentEmail={lead.contact.email}
        confirm={lead.confirm}
        welcomeFailed={lead.confirm === undefined && conv?.welcome === "failed"}
        onClose={() => setEmailOpen(false)}
      />
      <ReasonDialog
        open={confirmOpen}
        title="Convert this lead?"
        description={convertSentence(company, conv?.route, jobsWaitForEmployer(lead))}
        confirmLabel="Convert"
        hideReason
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          await convert.mutateAsync().catch(() => {});
        }}
      />
    </section>
  );
};

const Body: React.FC<{ lead: AdLeadDetail; onRelease: () => void; onRemove: () => void }> = ({
  lead,
  onRelease,
  onRemove,
}) => {
  const { main: pill, sub } = leadPills(lead);
  const salary = salaryRange(lead.form.salaryMin, lead.form.salaryMax);
  const answers = Object.entries(lead.form.answers ?? {});
  return (
    <div className="space-y-5 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={AD_TONE_CLASSES[pill.tone]}>{pill.label}</Badge>
        {sub && <span className="text-sm text-muted-foreground">{sub}</span>}
        {lead.takenBy && (
          <span className="text-sm text-muted-foreground">
            {lead.status === "merged" ? "Held by " : "Taken by "}
            <OwnerLink id={lead.takenBy.userId} role="recruiter">
              {lead.takenBy.name}
            </OwnerLink>
            {lead.takenAt ? ` · ${fmtDateTime(lead.takenAt)}` : ""}
          </span>
        )}
      </div>

      {lead.removed && (
        <Alert>
          <AlertDescription>
            Removed by {lead.removed.by} on {fmtDateTime(lead.removed.at)}: {lead.removed.reason}
          </AlertDescription>
        </Alert>
      )}

      {/* 4.2: only a lead whose answer carries `conversion` (a backend with the conversion). */}
      {lead.conversion !== undefined && <Conversion lead={lead} />}

      <Section title="From the ad form">
        <Field label="Company">{lead.form.companyName}</Field>
        <Field label="Hiring for">{lead.form.role}</Field>
        <Field label="Salary">
          {lead.form.salaryText ?? "—"}
          {salary && salary !== lead.form.salaryText ? ` (${salary})` : ""}
        </Field>
        <Field label="Gender">{genderLabel(lead.form.gender)}</Field>
        <Field label="City">{lead.form.city}</Field>
        <Field label="Looking for">{lead.form.lookingFor}</Field>
        {answers.map(([k, v]) => (
          <Field key={k} label={answerLabel(k)}>
            {v}
          </Field>
        ))}
      </Section>

      <Separator />
      <Section title="Contact">
        <Field label="Name">{lead.contact.fullName}</Field>
        <Field label="Phone">
          <a className="text-primary hover:underline" href={`tel:${lead.contact.phone}`}>
            {lead.contact.phone}
          </a>
        </Field>
        <Field label="Email">{lead.contact.email}</Field>
      </Section>

      <Separator />
      <Section title="Source">
        <Field label="Received">{fmtDateTime(lead.submittedAt)}</Field>
        <Field label="Platform">
          {platformLabel(lead.meta.platform)}
          {lead.meta.isOrganic ? " · organic" : ""}
        </Field>
        <Field label="Campaign">{lead.meta.campaignName}</Field>
        <Field label="Ad set">{lead.meta.adsetName}</Field>
        <Field label="Ad">{lead.meta.adName}</Field>
        <Field label="Form">{lead.meta.formName}</Field>
        <Field label="Meta lead id">{lead.metaLeadId}</Field>
        <Field label="Imported">{fmtDateTime(lead.importedAt)}</Field>
      </Section>

      {(lead.existing || lead.companyId) && (
        <>
          <Separator />
          <Section title="On FitMyJob">
            {lead.existing?.companyId && (
              <Field label="Matched company">
                <Link className="text-primary hover:underline" to={companyHref(lead.existing.companyId)}>
                  {lead.existing.companyName ?? "Open company"}
                </Link>
              </Field>
            )}
            {lead.existing?.userId && (
              <Field label="Matched employer">
                <OwnerLink id={lead.existing.userId} role="employer">
                  Employer account
                </OwnerLink>
              </Field>
            )}
            {lead.companyId && lead.status === "account_created" && (
              <>
                <Field label="Company">
                  <Link className="text-primary hover:underline" to={companyHref(lead.companyId)}>
                    Open company
                  </Link>
                </Field>
                <Field label="Employer">
                  <OwnerLink id={lead.employerUserId} role="employer">
                    Employer account
                  </OwnerLink>
                </Field>
                <Field label="Linked via">{linkedViaLabel(lead.linkedVia)}</Field>
                <Field label="Linked on">{fmtDateTime(lead.accountCreatedAt)}</Field>
                {lead.signupLinkSentAt && (
                  <Field label="Sign-up link sent">{fmtDateTime(lead.signupLinkSentAt)}</Field>
                )}
                <Field label="Jobs posted">{lead.jobsPosted}</Field>
              </>
            )}
          </Section>
        </>
      )}

      <Separator />
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">History</h3>
        {lead.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <ol className="space-y-3">
            {lead.history.map((h, i) => (
              <li key={i} className="border-l-2 pl-3 text-sm">
                <div>{h.text}</div>
                {h.note && <div className="whitespace-pre-wrap text-muted-foreground">“{h.note}”</div>}
                <div className="text-xs text-muted-foreground">
                  {fmtDateTime(h.at)} · {h.by ? h.by.name : "FitMyJob"}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {(canRelease(lead) || canRemove(lead)) && (
        <div className="flex gap-2 border-t pt-4">
          {canRelease(lead) && (
            <Button variant="outline" onClick={onRelease}>
              Release to desk
            </Button>
          )}
          {canRemove(lead) && (
            <Button variant="outline" className="text-destructive" onClick={onRemove}>
              Remove…
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

const LeadDrawer: React.FC<{
  leadId: string | null;
  onClose: () => void;
  onRelease: (lead: AdLeadDetail) => void;
  onRemove: (lead: AdLeadDetail) => void;
}> = ({ leadId, onClose, onRelease, onRemove }) => {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: employerAdLeadKeys.detail(leadId ?? ""),
    queryFn: () => employerAdLeadsApi.get(leadId!),
    enabled: !!leadId,
    // Checking, queued or converting: the server is at work, so ask again soon.
    refetchInterval: (query) => (query.state.data && isMoving(query.state.data) ? MOVING_REFETCH_MS : false),
  });
  const lead = q.data;

  // The lead settled while the drawer watched it (converted, failed, ready…): the table
  // and the tab counts behind the drawer are out of date.
  const state = lead?.conversion?.state ?? null;
  const watched = React.useRef<{ id: string; state: string | null } | null>(null);
  React.useEffect(() => {
    if (!lead) return;
    const before = watched.current;
    watched.current = { id: lead.id, state };
    if (before && before.id === lead.id && before.state !== state) {
      void queryClient.invalidateQueries({ queryKey: ["employer-ad-leads", "list"] });
    }
  }, [lead, state, queryClient]);
  return (
    <Sheet open={!!leadId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{lead?.form.companyName || (q.isPending ? "Lead" : "Company not given")}</SheetTitle>
          <SheetDescription>{lead ? [lead.form.role, lead.form.city].filter(Boolean).join(" · ") : " "}</SheetDescription>
        </SheetHeader>
        {q.isError ? (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{q.error instanceof Error ? q.error.message : "Could not load the lead"}</span>
              <Button variant="outline" size="sm" onClick={() => void q.refetch()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : !lead ? (
          <div className="space-y-3 pt-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <Body lead={lead} onRelease={() => onRelease(lead)} onRemove={() => onRemove(lead)} />
        )}
      </SheetContent>
    </Sheet>
  );
};

export default LeadDrawer;
