// Meta employer leads 2.1: one lead in a side sheet: what the employer typed, contact,
// Meta source, the existing-employer match, the linked company, and the history.
// Recruiter posting removal 3.1: a linked lead shows how it was linked and when the
// sign-up link was last shared.
import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { employerAdLeadsApi, employerAdLeadKeys } from "@/api/employerAdLeads";
import type { AdLeadDetail } from "@/types/employerAdLeads";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import OwnerLink from "@/components/admin/hiring/OwnerLink";
import { fmtDateTime } from "@/components/admin/recruiters/recruiterFormat";
import {
  AD_TONE_CLASSES,
  answerLabel,
  genderLabel,
  leadStatusPill,
  linkedViaLabel,
  platformLabel,
  salaryRange,
} from "./employerLeadsFormat";
import { canRelease, canRemove, companyHref } from "./leadActions";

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

const Body: React.FC<{ lead: AdLeadDetail; onRelease: () => void; onRemove: () => void }> = ({
  lead,
  onRelease,
  onRemove,
}) => {
  const pill = leadStatusPill(lead);
  const salary = salaryRange(lead.form.salaryMin, lead.form.salaryMax);
  const answers = Object.entries(lead.form.answers ?? {});
  return (
    <div className="space-y-5 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={AD_TONE_CLASSES[pill.tone]}>{pill.label}</Badge>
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
  const q = useQuery({
    queryKey: employerAdLeadKeys.detail(leadId ?? ""),
    queryFn: () => employerAdLeadsApi.get(leadId!),
    enabled: !!leadId,
  });
  const lead = q.data;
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
