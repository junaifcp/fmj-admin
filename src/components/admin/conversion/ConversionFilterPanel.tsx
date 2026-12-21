// src/components/admin/conversion/ConversionFilterPanel.tsx
// Admin Matching & conversion 3.2 (docs/admin-matching-conversion/phases/03.2-filter-sidebar.md):
// the filter panel, drawn twice by the page (the desktop column and the phone sheet), so
// every id carries `idPrefix`. Picks are a draft until Apply, so five titles make one
// request. The slider is the exception: it is live (locked 8) and owned by the page.
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import type { TitleOption } from "@/types/conversion";
import { CheckboxGroup } from "./CheckboxGroup";
import { ConversionMatchSlider, type MatchSliderBinding } from "./ConversionMatchSlider";
import { DateRangeControl } from "./DateRangeControl";
import { RecruiterSelect } from "./RecruiterSelect";
import { TitleMultiSelect } from "./TitleMultiSelect";
import {
  CONVERSION_STATUSES,
  STATUS_LABELS,
  type ConversionDraft,
  type PostedByFilter,
  type RefundFilter,
  toggleStatus,
} from "./conversionUrl";

const STATUS_OPTIONS = CONVERSION_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));
const REFUND_OPTIONS: { value: RefundFilter; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "refund", label: "Refund · closed" },
  { value: "not_refund", label: "Not refund" },
];
const POSTED_BY_OPTIONS: { value: PostedByFilter | "any"; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "employer", label: "Employers" },
  { value: "recruiter", label: "Recruiters" },
];

function Section({ legend, children, help }: { legend: string; children: ReactNode; help?: ReactNode }) {
  return (
    <fieldset className="space-y-2 border-b py-4 last:border-b-0">
      <legend className="float-left mb-2 w-full text-sm font-semibold text-foreground">{legend}</legend>
      <div className="clear-both space-y-2">{children}</div>
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
    </fieldset>
  );
}

function Radios<T extends string>({
  idPrefix,
  name,
  options,
  value,
  onChange,
}: {
  idPrefix: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <RadioGroup value={value} onValueChange={(v) => onChange(v as T)} aria-label={name} className="gap-2">
      {options.map((o) => {
        const id = `${idPrefix}-${o.value}`;
        return (
          <div key={o.value} className="flex items-center gap-2">
            <RadioGroupItem id={id} value={o.value} />
            <label htmlFor={id} className="cursor-pointer text-sm">
              {o.label}
            </label>
          </div>
        );
      })}
    </RadioGroup>
  );
}

export interface ConversionFilterPanelProps {
  idPrefix: string;
  draft: ConversionDraft;
  setDraft: (update: (d: ConversionDraft) => ConversionDraft) => void;
  /** Apply is enabled only when the draft differs from the URL. */
  dirty: boolean;
  onApply: () => void;
  onClear: () => void;
  /** Today's IST day. */
  today: string;
  /** The page's one slider controller (live, outside the draft). */
  slider: { value: number; sliderProps: MatchSliderBinding; onReset: () => void };
  /** The API query of the draft's view without titles and q, for the title options. */
  titleQuery: Record<string, string>;
  titleLabel: (key: string) => string | undefined;
  rememberTitles: (options: TitleOption[]) => void;
  recruiterName: (id: string) => string | undefined;
  rememberRecruiters: (rows: { id: string; name: string }[]) => void;
}

export function ConversionFilterPanel({
  idPrefix,
  draft,
  setDraft,
  dirty,
  onApply,
  onClear,
  today,
  slider,
  titleQuery,
  titleLabel,
  rememberTitles,
  recruiterName,
  rememberRecruiters,
}: ConversionFilterPanelProps) {
  const set = <K extends keyof ConversionDraft>(key: K, value: ConversionDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const lastStatus = draft.status.length === 1 ? draft.status : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4">
        <Section legend="Match %">
          <ConversionMatchSlider {...slider} />
        </Section>

        <Section legend="Job title" help="Titles are grouped by spelling: case, spaces and an ending dot don't matter.">
          <TitleMultiSelect
            id={`${idPrefix}-titles`}
            selected={draft.titles}
            onChange={(v) => set("titles", v)}
            baseQuery={titleQuery}
            labelOf={titleLabel}
            remember={rememberTitles}
          />
        </Section>

        <Section legend="Date posted">
          <DateRangeControl
            layout="panel"
            label="Date posted presets"
            range={draft.range}
            from={draft.from}
            to={draft.to}
            today={today}
            onChange={(p) => setDraft((d) => ({ ...d, range: p.range, from: p.from ?? null, to: p.to ?? null }))}
          />
        </Section>

        <Section legend="Status" help={lastStatus.length ? "At least one status stays ticked." : undefined}>
          <CheckboxGroup
            idPrefix={`${idPrefix}-status`}
            options={STATUS_OPTIONS}
            selected={draft.status}
            locked={lastStatus}
            onToggle={(value, on) => set("status", toggleStatus(draft.status, value, on))}
          />
        </Section>

        <Section legend="Refund" help="The company's CRM lead is closed as Refund.">
          <Radios
            idPrefix={`${idPrefix}-refund`}
            name="Refund"
            options={REFUND_OPTIONS}
            value={draft.refund}
            onChange={(v) => set("refund", v)}
          />
        </Section>

        <Section legend="Posted by">
          <Radios
            idPrefix={`${idPrefix}-posted-by`}
            name="Posted by"
            options={POSTED_BY_OPTIONS}
            value={draft.postedBy ?? "any"}
            onChange={(v) => set("postedBy", v === "any" ? null : v)}
          />
        </Section>

        <Section legend="Recruiter" help="Jobs of the companies they hold now, and jobs they posted or are assigned to.">
          <RecruiterSelect
            id={`${idPrefix}-recruiter`}
            value={draft.recruiterId}
            onChange={(v) => set("recruiterId", v)}
            nameOf={recruiterName}
            remember={rememberRecruiters}
          />
        </Section>

        <Section legend="Only jobs with matches">
          <div className="flex items-start justify-between gap-3">
            <Label htmlFor={`${idPrefix}-has-matches`} className="text-sm font-normal leading-5">
              At least one match at {slider.value}%
            </Label>
            <Switch
              id={`${idPrefix}-has-matches`}
              checked={draft.hasMatches}
              onCheckedChange={(on) => set("hasMatches", on)}
            />
          </div>
        </Section>
      </div>

      <div className="flex gap-2 border-t p-4">
        <Button type="button" className="flex-1" onClick={onApply} disabled={!dirty}>
          Apply
        </Button>
        <Button type="button" variant="outline" className="flex-1" onClick={onClear}>
          Clear all
        </Button>
      </div>
    </div>
  );
}
