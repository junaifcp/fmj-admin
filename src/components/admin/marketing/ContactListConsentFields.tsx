// The consent record of a new contact list (docs/email-marketing-ses locked 5 and 23):
// name, where they came from, how and when they agreed, and the attestation tick. Shared
// by the Import list dialog (2.5) and the wizard's Upload a file panel (2.6).
import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ContactListFields } from "@/types/marketing";
import { istToday } from "@/utils/ist";
import { ATTESTATION, LIST_NAME_MAX, LIST_NOTE_MAX, LIST_SOURCE_MAX, type ListFieldErrors } from "./contactListForm";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function ContactListConsentFields({
  fields,
  onFieldChange,
  attest,
  onAttestChange,
  errors,
  disabled,
}: {
  fields: ContactListFields;
  onFieldChange: (key: keyof ContactListFields, value: string) => void;
  attest: boolean;
  onAttestChange: (value: boolean) => void;
  errors: ListFieldErrors;
  disabled?: boolean;
}) {
  const set = (key: keyof ContactListFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onFieldChange(key, e.target.value);

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="list-name">Name</Label>
        <Input
          id="list-name"
          value={fields.name}
          onChange={set("name")}
          maxLength={LIST_NAME_MAX}
          disabled={disabled}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "list-name-error" : undefined}
        />
        <FieldError id="list-name-error" message={errors.name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="list-source">Where they came from</Label>
        <Input
          id="list-source"
          value={fields.source}
          onChange={set("source")}
          maxLength={LIST_SOURCE_MAX}
          disabled={disabled}
          placeholder="Kochi job fair, Jan 2027, sign-up sheet"
          aria-invalid={!!errors.source}
          aria-describedby={errors.source ? "list-source-error" : undefined}
        />
        <FieldError id="list-source-error" message={errors.source} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="list-consent-note">How they agreed</Label>
        <Textarea
          id="list-consent-note"
          value={fields.consentNote}
          onChange={set("consentNote")}
          maxLength={LIST_NOTE_MAX}
          disabled={disabled}
          rows={3}
          placeholder={'Ticked "Send me job updates from FitMyJob" on the paper sign-up sheet at our stall.'}
          aria-invalid={!!errors.consentNote}
          aria-describedby={errors.consentNote ? "list-consent-note-error" : undefined}
        />
        <FieldError id="list-consent-note-error" message={errors.consentNote} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="list-consent-at">When they agreed (IST)</Label>
        <Input
          id="list-consent-at"
          type="date"
          className="w-full sm:w-48"
          value={fields.consentAt}
          max={istToday()}
          onChange={set("consentAt")}
          disabled={disabled}
          aria-invalid={!!errors.consentAt}
          aria-describedby={errors.consentAt ? "list-consent-at-error" : undefined}
        />
        <FieldError id="list-consent-at-error" message={errors.consentAt} />
      </div>
      <div className={cn("rounded-md border p-3", errors.attest && "border-destructive")}>
        <div className="flex items-start gap-3">
          <Checkbox
            id="list-attest"
            checked={attest}
            onCheckedChange={(v) => onAttestChange(v === true)}
            disabled={disabled}
            aria-invalid={!!errors.attest}
            aria-describedby={errors.attest ? "list-attest-error" : undefined}
            className="mt-0.5"
          />
          <Label htmlFor="list-attest" className="font-normal leading-snug">
            {ATTESTATION}
          </Label>
        </div>
        <FieldError id="list-attest-error" message={errors.attest} />
      </div>
    </>
  );
}
