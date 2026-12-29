// Employer lead conversion 4.2 (docs/employer-lead-conversion/phases/04.2): the edit form
// of a lead that waits (locked 45). Email, full name, company name, job role (or a title
// picked from the title list), city (or a place picked from the place search), salary and
// gender. Each reason sits beside the field it belongs to. Only the changed fields are
// sent; the server checks the lead again on every save.
import React from "react";
import { Loader2, X } from "lucide-react";
import type { AdLeadDetail, AdLeadEdit, AdLeadGender } from "@/types/employerAdLeads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SearchPick from "./SearchPick";
import { searchPlaces, searchTitles } from "./leadSearch";
import { editBody, editValuesOf, fieldReasons, NO_PICKS, type EditField, type EditPicks, type EditValues } from "./leadActions";

/** One labelled row: the box, then the reasons (amber) and the error (red) beside it. */
const Row: React.FC<{
  id: string;
  label: string;
  reasons?: string[];
  error?: string;
  children: React.ReactNode;
  below?: React.ReactNode;
}> = ({ id, label, reasons = [], error, children, below }) => (
  <div className="space-y-1">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <Label htmlFor={id} className="text-sm">
        {label}
      </Label>
      {reasons.length > 0 && (
        <span className="text-xs font-medium text-amber-800" data-testid={`reason-${id}`}>
          {reasons.join(" · ")}
        </span>
      )}
    </div>
    {children}
    {error && (
      <p className="text-xs text-red-700" role="alert">
        {error}
      </p>
    )}
    {below}
  </div>
);

const Picked: React.FC<{ text: string; onClear: () => void; disabled?: boolean }> = ({ text, onClear, disabled }) => (
  <span className="inline-flex max-w-full items-center gap-1 rounded-full border bg-muted px-2 py-0.5">
    <span className="truncate">Will use: {text}</span>
    <button type="button" onClick={onClear} disabled={disabled} aria-label={`Clear ${text}`} className="rounded-full hover:bg-background">
      <X className="h-3 w-3" />
    </button>
  </span>
);

const LeadEditForm: React.FC<{
  lead: AdLeadDetail;
  saving: boolean;
  /** What the server refused on the last save, by field. */
  serverErrors: Partial<Record<EditField, string>>;
  /** Save is always offered (Needs review); otherwise only once something changed. */
  alwaysShowSave: boolean;
  onSave: (body: AdLeadEdit) => void;
  /** The lead's own button (Convert, Retry), beside Save. It gets whether the form has unsaved changes. */
  actions?: (dirty: boolean) => React.ReactNode;
}> = ({ lead, saving, serverErrors, alwaysShowSave, onSave, actions }) => {
  const [values, setValues] = React.useState<EditValues>(() => editValuesOf(lead));
  const [picks, setPicks] = React.useState<EditPicks>(NO_PICKS);
  const [shown, setShown] = React.useState<Partial<Record<EditField, string>>>({});
  const set = <K extends keyof EditValues>(k: K, v: EditValues[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    setShown((prev) => ({ ...prev, [k]: undefined }));
  };

  const { body, errors, changed } = editBody(lead, values, picks);
  const dirty = changed || Object.keys(errors).length > 0;
  const reasons = lead.conversion?.reasons;
  const errorOf = (f: EditField) => shown[f] ?? serverErrors[f];
  const usedAs = lead.conversion?.title;
  const place = lead.conversion?.place;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setShown(errors);
    if (Object.keys(errors).length > 0 || !changed) return;
    onSave(body);
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate aria-label="Edit the lead">
      <Row id="lead-email" label="Email" reasons={fieldReasons(reasons, "email")} error={errorOf("email")}>
        <Input
          id="lead-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={values.email}
          disabled={saving}
          onChange={(e) => set("email", e.target.value)}
          placeholder="name@company.com"
        />
      </Row>
      <Row id="lead-full-name" label="Full name" error={errorOf("fullName")}>
        <Input id="lead-full-name" autoComplete="off" value={values.fullName} disabled={saving} onChange={(e) => set("fullName", e.target.value)} />
      </Row>
      <Row id="lead-company" label="Company name" reasons={fieldReasons(reasons, "companyName")} error={errorOf("companyName")}>
        <Input id="lead-company" autoComplete="off" value={values.companyName} disabled={saving} onChange={(e) => set("companyName", e.target.value)} />
      </Row>
      <Row
        id="lead-role"
        label="Job role"
        reasons={fieldReasons(reasons, "role")}
        error={errorOf("role")}
        below={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {picks.title ? (
              <Picked text={picks.title.name} disabled={saving} onClear={() => setPicks((p) => ({ ...p, title: null }))} />
            ) : (
              usedAs && (
                <span>
                  Used as: <span className="text-foreground">{usedAs.text}</span>
                  {usedAs.source === "admin" ? " (picked by an admin)" : ""}
                </span>
              )
            )}
            <SearchPick
              label="Pick a title"
              placeholder="Search job titles"
              disabled={saving}
              search={searchTitles}
              onPick={(o) => {
                setPicks((p) => ({ ...p, title: { id: o.id, name: o.label } }));
                setShown((prev) => ({ ...prev, role: undefined }));
              }}
            />
          </div>
        }
      >
        <Input
          id="lead-role"
          autoComplete="off"
          value={values.role}
          disabled={saving}
          // Typing a role again drops a picked title: the text is what gets parsed.
          onChange={(e) => {
            set("role", e.target.value);
            setPicks((p) => (p.title ? { ...p, title: null } : p));
          }}
        />
      </Row>
      <Row
        id="lead-city"
        label="City"
        reasons={fieldReasons(reasons, "city")}
        error={errorOf("city")}
        below={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {picks.place ? (
              <Picked text={picks.place.label} disabled={saving} onClear={() => setPicks((p) => ({ ...p, place: null }))} />
            ) : (
              place && (
                <span>
                  Resolved to: <span className="text-foreground">{place.label}</span>
                  {place.source === "admin" ? " (picked by an admin)" : ""}
                </span>
              )
            )}
            <SearchPick
              label="Pick a place"
              placeholder="Search a city or district"
              disabled={saving}
              search={searchPlaces}
              onPick={(o) => {
                setPicks((p) => ({ ...p, place: { placeId: o.id, label: [o.label, o.sub].filter(Boolean).join(", ") } }));
                setShown((prev) => ({ ...prev, city: undefined }));
              }}
            />
          </div>
        }
      >
        <Input
          id="lead-city"
          autoComplete="off"
          value={values.city}
          disabled={saving}
          onChange={(e) => {
            set("city", e.target.value);
            setPicks((p) => (p.place ? { ...p, place: null } : p));
          }}
        />
      </Row>
      <div className="grid grid-cols-2 gap-3">
        <Row id="lead-salary-min" label="Salary from (₹ a month)" error={errorOf("salaryMin")}>
          <Input id="lead-salary-min" inputMode="numeric" autoComplete="off" value={values.salaryMin} disabled={saving} onChange={(e) => set("salaryMin", e.target.value)} />
        </Row>
        <Row id="lead-salary-max" label="Salary to" error={errorOf("salaryMax")}>
          <Input id="lead-salary-max" inputMode="numeric" autoComplete="off" value={values.salaryMax} disabled={saving} onChange={(e) => set("salaryMax", e.target.value)} />
        </Row>
      </div>
      {lead.form.salaryText && <p className="text-xs text-muted-foreground">The form said: {lead.form.salaryText}</p>}
      <Row id="lead-gender" label="Gender" error={errorOf("gender")}>
        <Select value={values.gender} disabled={saving} onValueChange={(v) => set("gender", v as AdLeadGender)}>
          <SelectTrigger id="lead-gender">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any gender</SelectItem>
            <SelectItem value="male">Male</SelectItem>
            <SelectItem value="female">Female</SelectItem>
          </SelectContent>
        </Select>
      </Row>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {(alwaysShowSave || dirty) && (
          <Button type="submit" variant={alwaysShowSave ? "default" : "outline"} disabled={saving || !dirty}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Save and check
          </Button>
        )}
        {actions?.(dirty)}
      </div>
    </form>
  );
};

export default LeadEditForm;
