// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/PicksFiltersSheet.tsx; only imports changed.
// Employer job flow 9.3: the Top picks filters. A drawer on phones and a dialog from md
// (ResponsiveSheet). Edits a draft; Show results writes it to the URL, Clear all empties
// it. Location searches our own city list (GET /employer/location-options), never Google.
import { useEffect, useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  ResponsiveSheet,
  SheetDescription,
  SheetTitle,
} from "./ResponsiveSheet";
import { getLocationOptions } from "@/api/adminJobPipeline";
import type {
  PickEducation,
  PickFilterHints,
  PickFilters,
  PickRadiusKm,
  PickStatus,
  PickTab,
} from "@/types/jobPipeline";
import {
  AGE_MAX,
  AGE_MIN,
  DEFAULT_RADIUS_KM,
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  NO_FILTERS,
  RADIUS_OPTIONS,
  STATUS_OPTIONS,
} from "./filters";
import { STATUS_STYLES } from "./statusStyles";

const pill =
  "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
const on = "bg-primary font-semibold text-primary-foreground";
const off =
  "border-[1.5px] border-input bg-card font-medium text-foreground hover:bg-muted";

function Pill({
  pressed,
  onClick,
  disabled,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(pill, pressed ? on : off)}
    >
      {pressed && <Check className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** 9.5: a decision pill with the review button's icon; filled in its colour when picked. */
function StatusPill({
  status,
  label,
  pressed,
  onClick,
}: {
  status: PickStatus;
  label: string;
  pressed: boolean;
  onClick: () => void;
}) {
  const style = STATUS_STYLES[status];
  const Icon = style.icon;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        pill,
        pressed
          ? cn("font-semibold", style.filled)
          : "border-[1.5px] border-input bg-card font-medium text-foreground hover:bg-muted",
      )}
    >
      <Icon
        className={cn("h-4 w-4", !pressed && style.idleIcon)}
        aria-hidden="true"
      />
      {label}
    </button>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string | null;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id={id} className="text-[15px] font-semibold leading-5">
          {title}
        </h3>
        {hint && (
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {hint}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/** Wait until the employer stops typing. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function PlaceSearch({
  onPick,
}: {
  onPick: (p: { lat: number; lng: number; label: string }) => void;
}) {
  const [text, setText] = useState("");
  const q = useDebounced(text.trim(), 250);
  const listId = useId();
  const options = useQuery({
    queryKey: ["employer-location-options", q],
    queryFn: ({ signal }) => getLocationOptions(q, 8, signal),
    enabled: q.length >= 2,
    staleTime: 5 * 60_000,
  });
  const rows = q.length >= 2 ? (options.data ?? []) : [];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search a city or town"
          aria-label="Search a city or town"
          aria-controls={listId}
          className="h-11 pl-9"
        />
        {options.isFetching && (
          <Loader2
            className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </div>
      {rows.length > 0 && (
        <ul
          id={listId}
          className="flex max-h-48 flex-col overflow-y-auto rounded-xl border bg-card"
        >
          {rows.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => {
                  onPick({ lat: o.lat, lng: o.lng, label: o.label });
                  setText("");
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <MapPin
                  className="h-4 w-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 &&
        !options.isFetching &&
        options.isSuccess &&
        !rows.length && (
          <p className="text-[13px] text-muted-foreground">No place found.</p>
        )}
    </div>
  );
}

const ageValue = (v: string): number | null => {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
};

export function PicksFiltersSheet({
  open,
  onOpenChange,
  tab,
  filters,
  hints,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: PickTab;
  filters: PickFilters;
  hints: PickFilterHints | undefined;
  onApply: (next: PickFilters) => void;
}) {
  const [draft, setDraft] = useState<PickFilters>(filters);
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");

  // Each time the sheet opens, start from the filters in the URL.
  useEffect(() => {
    if (!open) return;
    setDraft(filters);
    setAgeMin(filters.ageMin === null ? "" : String(filters.ageMin));
    setAgeMax(filters.ageMax === null ? "" : String(filters.ageMax));
  }, [open, filters]);

  const set = (patch: Partial<PickFilters>) =>
    setDraft((d) => ({ ...d, ...patch }));

  const min = ageValue(ageMin);
  const max = ageValue(ageMax);
  const ageBad =
    (min !== null && (Number.isNaN(min) || min < AGE_MIN || min > AGE_MAX)) ||
    (max !== null && (Number.isNaN(max) || max < AGE_MIN || max > AGE_MAX)) ||
    (min !== null && max !== null && min > max);

  const apply = () => {
    if (ageBad) return;
    onApply({
      ...draft,
      ageMin: min,
      ageMax: max,
      sort: draft.sort === "nearest" && draft.place ? "nearest" : "match",
    });
    onOpenChange(false);
  };
  const clear = () => {
    setDraft(NO_FILTERS);
    setAgeMin("");
    setAgeMax("");
  };

  const pickPlace = (p: { lat: number; lng: number; label: string }) =>
    set({
      place: { ...p, radiusKm: draft.place?.radiusKm ?? DEFAULT_RADIUS_KM },
    });
  const setRadius = (radiusKm: PickRadiusKm) =>
    draft.place && set({ place: { ...draft.place, radiusKm } });
  const toggleEducation = (e: PickEducation) =>
    set({
      education: draft.education.includes(e)
        ? draft.education.filter((x) => x !== e)
        : [...draft.education, e],
    });
  const toggleStatus = (v: PickStatus) =>
    set({
      status: draft.status.includes(v)
        ? draft.status.filter((x) => x !== v)
        : [...draft.status, v],
    });
  const toggleSkill = (id: string) =>
    set({
      skills: draft.skills.includes(id)
        ? draft.skills.filter((x) => x !== id)
        : [...draft.skills, id],
    });

  const jobGender = hints?.genderPreference;
  const jobYears = hints?.experienceYears ?? 0;

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      // Clear all and Show results stay visible while the filters scroll.
      footer={
        <div className="flex gap-2 md:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 rounded-xl md:h-11 md:flex-none"
            onClick={clear}
          >
            Clear all
          </Button>
          <Button
            type="button"
            className="h-12 flex-1 rounded-xl md:h-11 md:flex-none"
            disabled={ageBad}
            onClick={apply}
          >
            Show results
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-1 md:pr-10">
        <SheetTitle className="text-xl font-semibold leading-7">
          Filters
        </SheetTitle>
        <SheetDescription className="text-sm text-muted-foreground">
          Narrow both Matched and Applied.
        </SheetDescription>
      </div>

      <div className="flex flex-col gap-5">
        {/* 9.5: first, the decisions made on this job. */}
        <Section title="Status" hint="Any of the selected">
          <div
            role="group"
            aria-label="Status"
            className="flex flex-wrap gap-2"
          >
            {STATUS_OPTIONS.map((o) => (
              <StatusPill
                key={o.value}
                status={o.value}
                label={o.label}
                pressed={draft.status.includes(o.value)}
                onClick={() => toggleStatus(o.value)}
              />
            ))}
          </div>
        </Section>

        <Section
          title="Location"
          hint="Where candidates want to work (home if they haven't said)"
        >
          {draft.place ? (
            <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {draft.place.label}
              </span>
              <button
                type="button"
                aria-label="Remove location"
                onClick={() => set({ place: null, sort: "match" })}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-card"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <PlaceSearch onPick={pickPlace} />
          )}
          {!draft.place && hints?.pin && (
            <button
              type="button"
              onClick={() =>
                pickPlace({
                  ...hints.pin!,
                  label: hints.cityLabel || "Job location",
                })
              }
              className="self-start text-sm font-semibold text-primary underline-offset-2 hover:underline"
            >
              Use job location{hints.cityLabel ? ` (${hints.cityLabel})` : ""}
            </button>
          )}
          <div
            role="group"
            aria-label="Distance"
            className="flex flex-wrap gap-2"
          >
            {RADIUS_OPTIONS.map((r) => (
              <Pill
                key={r}
                pressed={!!draft.place && draft.place.radiusKm === r}
                disabled={!draft.place}
                onClick={() => setRadius(r)}
              >
                {r} km
              </Pill>
            ))}
          </div>
        </Section>

        <Section
          title="Gender"
          hint={
            jobGender
              ? `Job preference: ${jobGender === "male" ? "Male" : "Female"}`
              : null
          }
        >
          <div
            role="group"
            aria-label="Gender"
            className="flex flex-wrap gap-2"
          >
            <Pill pressed={!draft.gender} onClick={() => set({ gender: null })}>
              Any
            </Pill>
            <Pill
              pressed={draft.gender === "male"}
              onClick={() => set({ gender: "male" })}
            >
              Male
            </Pill>
            <Pill
              pressed={draft.gender === "female"}
              onClick={() => set({ gender: "female" })}
            >
              Female
            </Pill>
          </div>
        </Section>

        <Section title="Age">
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={AGE_MIN}
              max={AGE_MAX}
              placeholder={String(AGE_MIN)}
              aria-label="Minimum age"
              value={ageMin}
              onChange={(e) => setAgeMin(e.target.value)}
              className="h-11 w-24"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="number"
              inputMode="numeric"
              min={AGE_MIN}
              max={AGE_MAX}
              placeholder={String(AGE_MAX)}
              aria-label="Maximum age"
              value={ageMax}
              onChange={(e) => setAgeMax(e.target.value)}
              className="h-11 w-24"
            />
            <span className="text-sm text-muted-foreground">years</span>
          </div>
          {ageBad && (
            <p role="alert" className="text-[13px] text-destructive">
              Enter ages from {AGE_MIN} to {AGE_MAX}, the first one not above
              the second.
            </p>
          )}
        </Section>

        <Section
          title="Experience"
          hint={jobYears > 0 ? `This job asks for ${jobYears}+ yrs` : null}
        >
          <div
            role="group"
            aria-label="Experience"
            className="flex flex-wrap gap-2"
          >
            <Pill
              pressed={!draft.experience}
              onClick={() => set({ experience: null })}
            >
              Any
            </Pill>
            {EXPERIENCE_OPTIONS.map((o) => (
              <Pill
                key={o.value}
                pressed={draft.experience === o.value}
                onClick={() => set({ experience: o.value })}
              >
                {o.label}
              </Pill>
            ))}
          </div>
        </Section>

        <Section title="Education">
          <div
            role="group"
            aria-label="Education"
            className="flex flex-wrap gap-2"
          >
            {EDUCATION_OPTIONS.map((o) => (
              <Pill
                key={o.value}
                pressed={draft.education.includes(o.value)}
                onClick={() => toggleEducation(o.value)}
              >
                {o.label}
              </Pill>
            ))}
          </div>
        </Section>

        {!!hints?.skills.length && (
          <Section title="Skills" hint="Has any of the selected">
            <div
              role="group"
              aria-label="Skills"
              className="flex flex-wrap gap-2"
            >
              {hints.skills.map((s) => (
                <Pill
                  key={s.id}
                  pressed={draft.skills.includes(s.id)}
                  onClick={() => toggleSkill(s.id)}
                >
                  {s.name}
                </Pill>
              ))}
            </div>
          </Section>
        )}

        <Section title="More">
          <div className="flex flex-wrap gap-2">
            <Pill
              pressed={draft.verified}
              onClick={() => set({ verified: !draft.verified })}
            >
              Verified only
            </Pill>
            <Pill
              pressed={draft.video}
              onClick={() => set({ video: !draft.video })}
            >
              Has intro video
            </Pill>
          </div>
          <div
            role="group"
            aria-label="Last active"
            className="flex flex-wrap gap-2"
          >
            <Pill
              pressed={!draft.activeDays}
              onClick={() => set({ activeDays: null })}
            >
              Active any time
            </Pill>
            <Pill
              pressed={draft.activeDays === 7}
              onClick={() => set({ activeDays: 7 })}
            >
              Last 7 days
            </Pill>
            <Pill
              pressed={draft.activeDays === 30}
              onClick={() => set({ activeDays: 30 })}
            >
              Last 30 days
            </Pill>
          </div>
        </Section>

        {tab === "matched" && (
          <Section
            title="Sort matches"
            hint={draft.place ? null : "Nearest needs a location"}
          >
            <div
              role="group"
              aria-label="Sort"
              className="flex flex-wrap gap-2"
            >
              <Pill
                pressed={draft.sort !== "nearest" || !draft.place}
                onClick={() => set({ sort: "match" })}
              >
                Best match
              </Pill>
              <Pill
                pressed={draft.sort === "nearest" && !!draft.place}
                disabled={!draft.place}
                onClick={() => set({ sort: "nearest" })}
              >
                Nearest
              </Pill>
            </div>
          </Section>
        )}
      </div>
    </ResponsiveSheet>
  );
}
