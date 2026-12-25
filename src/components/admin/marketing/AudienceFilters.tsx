// The audience filter card for campaigns (docs/email-marketing-ses 2.3), moved from
// pages/admin/email/SendEmail.tsx and cleaned up. The old page keeps its own copy until
// 5.1 (locked 44). `value` is the API's filters object for this kind; `location.radius`
// is in metres (the chips are 50 / 80 / 100 km). Clear resets every field, the employer
// ones included.
import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocationAutocomplete } from "@/components/ui/location-autocomplete";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuggestionInput } from "@/components/ui/suggestion-input";
import type { Location } from "@/types/location";
import type { AudienceFilterOptions, DayRange, MarketingAudienceKind } from "@/types/marketing";
import { DEFAULT_RADIUS_M, RADIUS_KM, cleanFilters } from "./audience";

type Props = {
  kind: Exclude<MarketingAudienceKind, "contact_list">;
  value: AudienceFilterOptions | null | undefined;
  onChange: (next: AudienceFilterOptions) => void;
  /** The place name for `value.location`, which the API doesn't keep. */
  placeLabel?: string | null;
  onPlaceLabelChange?: (label: string | null) => void;
  disabled?: boolean;
};

function OptionSelect<T extends string>({
  id,
  label,
  value,
  onChange,
  anyLabel,
  options,
  disabled,
}: {
  id: string;
  label: string;
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  /** The first item, which means "no filter". */
  anyLabel: string;
  options: { value: T; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value ?? "all"} onValueChange={(v) => onChange(v === "all" ? undefined : (v as T))} disabled={disabled}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{anyLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function RangeInputs({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: DayRange | undefined;
  onChange: (v: DayRange | undefined) => void;
  disabled?: boolean;
}) {
  const from = value?.from ?? "";
  const to = value?.to ?? "";
  const set = (next: DayRange) => onChange(next.from || next.to ? next : undefined);
  return (
    <fieldset className="space-y-1.5" disabled={disabled}>
      <legend className="text-sm font-medium leading-none">{label}</legend>
      <div className="grid grid-cols-2 gap-2 pt-1.5">
        <div className="space-y-1">
          <Label htmlFor={`${id}-from`} className="text-xs text-muted-foreground">
            From
          </Label>
          <Input id={`${id}-from`} type="date" value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value, to })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-to`} className="text-xs text-muted-foreground">
            To
          </Label>
          <Input id={`${id}-to`} type="date" value={to} min={from || undefined} onChange={(e) => set({ from, to: e.target.value })} />
        </div>
      </div>
    </fieldset>
  );
}

export function AudienceFilters({ kind, value, onChange, placeLabel, onPlaceLabelChange, disabled }: Props) {
  const v = value ?? {};
  const set = <K extends keyof AudienceFilterOptions>(key: K, next: AudienceFilterOptions[K] | undefined) => {
    const copy: AudienceFilterOptions = { ...v };
    if (next === undefined || next === "" || (Array.isArray(next) && next.length === 0)) delete copy[key];
    else copy[key] = next;
    onChange(copy);
  };

  // The place picker wants a Location; the API keeps only lat, lng and radius.
  const [place, setPlace] = useState<Location | null>(null);
  useEffect(() => {
    if (!v.location) {
      setPlace(null);
      return;
    }
    setPlace((p) =>
      p && p.lat === v.location!.lat && p.lng === v.location!.lng
        ? p
        : {
            placeId: `saved-${v.location!.lat},${v.location!.lng}`,
            formattedAddress: placeLabel || `Saved place (${v.location!.lat.toFixed(3)}, ${v.location!.lng.toFixed(3)})`,
            lat: v.location!.lat,
            lng: v.location!.lng,
          }
    );
  }, [v.location, placeLabel]);

  const radius = v.location?.radius ?? DEFAULT_RADIUS_M;
  const pickPlace = (loc: Location | null) => {
    setPlace(loc);
    onPlaceLabelChange?.(loc?.formattedAddress ?? null);
    set("location", loc ? { lat: loc.lat, lng: loc.lng, radius } : undefined);
  };
  const active = !!cleanFilters(kind, v);

  return (
    <div className="space-y-5" data-testid="audience-filters">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {active ? "Only people who match every filter." : "No filters: everyone of this kind who can get marketing email."}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setPlace(null);
            onPlaceLabelChange?.(null);
            onChange({});
          }}
          disabled={disabled || !active}
        >
          <RotateCcw className="mr-1 h-4 w-4" /> Clear filters
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="aud-search">Search</Label>
          <Input
            id="aud-search"
            placeholder="Name or email"
            value={v.search ?? ""}
            onChange={(e) => set("search", e.target.value)}
            disabled={disabled}
          />
        </div>

        {kind === "candidates" && (
          <>
            <div className="space-y-2 md:col-span-2">
              <Label>Location</Label>
              <LocationAutocomplete value={place} onChange={pickPlace} placeholder="Search for a city or area" allowManual={false} />
              <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Radius">
                <span className="text-xs text-muted-foreground">Within</span>
                {RADIUS_KM.map((km) => (
                  <Button
                    key={km}
                    type="button"
                    role="radio"
                    aria-checked={radius === km * 1000}
                    variant={radius === km * 1000 ? "default" : "outline"}
                    size="sm"
                    className="h-8 rounded-full px-4"
                    disabled={disabled}
                    onClick={() => v.location && set("location", { ...v.location, radius: km * 1000 })}
                  >
                    {km} km
                  </Button>
                ))}
                {!v.location && <span className="text-xs text-muted-foreground">Pick a place first.</span>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Skills</Label>
              <SuggestionInput
                type="skills"
                value={v.skills ?? []}
                onChange={(skills) => set("skills", skills)}
                placeholder="Add skills"
                maxItems={10}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Job titles</Label>
              <SuggestionInput
                type="job-titles"
                value={v.jobTitles ?? []}
                onChange={(jobTitles) => set("jobTitles", jobTitles)}
                placeholder="Add job titles"
                maxItems={10}
              />
            </div>
            <OptionSelect
              id="aud-plan"
              label="Plan"
              value={v.subscriptionStatus === "all" ? undefined : v.subscriptionStatus}
              onChange={(x) => set("subscriptionStatus", x)}
              anyLabel="Any plan"
              options={[
                { value: "active", label: "Paid plan active" },
                { value: "inactive", label: "No active plan" },
              ]}
              disabled={disabled}
            />
          </>
        )}

        {kind === "recruiters" && (
          <OptionSelect
            id="aud-onboarded"
            label="Onboarding"
            value={v.onboarded}
            onChange={(x) => set("onboarded", x)}
            anyLabel="All recruiters"
            options={[
              { value: "true", label: "Onboarded" },
              { value: "false", label: "Not onboarded" },
            ]}
            disabled={disabled}
          />
        )}

        {(kind === "recruiters" || kind === "employers") && (
          <OptionSelect
            id="aud-company-verified"
            label="Company verification"
            value={v.companyVerified}
            onChange={(x) => set("companyVerified", x)}
            anyLabel="Any company"
            options={[
              { value: "pending", label: "Company pending" },
              { value: "verified", label: "Company verified" },
              { value: "rejected", label: "Company rejected" },
            ]}
            disabled={disabled}
          />
        )}

        {kind === "employers" && (
          <>
            <OptionSelect
              id="aud-source"
              label="Sign-up source"
              value={v.source}
              onChange={(x) => set("source", x)}
              anyLabel="Any source"
              options={[
                { value: "ad_landing", label: "Ad landing (/post-a-job)" },
                { value: "dashboard", label: "Dashboard sign-up" },
                { value: "invite", label: "Recruiter invite" },
              ]}
              disabled={disabled}
            />
            <OptionSelect
              id="aud-channel"
              label="Channel"
              value={v.channel}
              onChange={(x) => set("channel", x)}
              anyLabel="Any channel"
              options={[
                { value: "meta_paid", label: "Meta ads" },
                { value: "direct", label: "Direct" },
                { value: "organic", label: "Organic" },
              ]}
              disabled={disabled}
            />
            <div className="space-y-1.5">
              <Label htmlFor="aud-utm">Campaign (utm_campaign)</Label>
              <Input
                id="aud-utm"
                placeholder="e.g. employer-jobs"
                value={v.utmCampaign ?? ""}
                onChange={(e) => set("utmCampaign", e.target.value)}
                disabled={disabled}
              />
            </div>
            <OptionSelect
              id="aud-has-company"
              label="Company"
              value={v.hasCompany}
              onChange={(x) => set("hasCompany", x)}
              anyLabel="With or without a company"
              options={[
                { value: "true", label: "Has a company" },
                { value: "false", label: "No company yet" },
              ]}
              disabled={disabled}
            />
            <OptionSelect
              id="aud-posted"
              label="Posted a job"
              value={v.posted}
              onChange={(x) => set("posted", x)}
              anyLabel="Posted or not"
              options={[
                { value: "true", label: "Posted a job" },
                { value: "false", label: "Never posted" },
              ]}
              disabled={disabled}
            />
          </>
        )}

        <RangeInputs id="aud-signed-up" label="Signed up" value={v.dateRange} onChange={(r) => set("dateRange", r)} disabled={disabled} />
        <RangeInputs
          id="aud-last-active"
          label="Last active"
          value={v.lastActiveRange}
          onChange={(r) => set("lastActiveRange", r)}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
