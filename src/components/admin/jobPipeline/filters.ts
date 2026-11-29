// Admin job pipeline 3.2: ported from employer-frontend/src/components/picks/filters.ts; only imports changed.
// Employer job flow 9.3: Top picks filters. Pure: URL ⇄ PickFilters, the API params,
// a stable cache key, and the chip labels. The URL is the one source of truth, so the
// filters survive opening a candidate and coming back (docs/employer-job-flow, 9.1–9.3).
import type {
  PickEducation,
  PickExperience,
  PickFilters,
  PickRadiusKm,
  PickStatus,
  PickTab,
} from "@/types/jobPipeline";

export const RADIUS_OPTIONS: PickRadiusKm[] = [5, 10, 25, 50, 100];
export const DEFAULT_RADIUS_KM: PickRadiusKm = 25;
export const AGE_MIN = 18;
export const AGE_MAX = 65;

export const EXPERIENCE_OPTIONS: { value: PickExperience; label: string }[] = [
  { value: "fresher", label: "Fresher" },
  { value: "1", label: "1+ yrs" },
  { value: "2", label: "2+ yrs" },
  { value: "3", label: "3+ yrs" },
  { value: "5", label: "5+ yrs" },
  { value: "10", label: "10+ yrs" },
];

/** Highest first; labels as in the recruiter search. */
export const EDUCATION_OPTIONS: { value: PickEducation; label: string }[] = [
  { value: "phd", label: "PhD" },
  { value: "master", label: "Master's" },
  { value: "bachelor", label: "Bachelor's" },
  // 2.1: one "Diploma" chip; the server also matches old `associate` rows.
  { value: "diploma", label: "Diploma" },
  { value: "certificate", label: "Certificate" },
  { value: "high-school", label: "High School" },
  { value: "other", label: "Other" },
];

/** 9.5: the Status row, in the order of the review buttons. */
export const STATUS_OPTIONS: { value: PickStatus; label: string }[] = [
  { value: "not_fit", label: "Not fit" },
  { value: "fit", label: "Fit" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "hired", label: "Hired" },
  { value: "none", label: "Not reviewed" },
];

export const NO_FILTERS: PickFilters = {
  place: null,
  gender: null,
  ageMin: null,
  ageMax: null,
  experience: null,
  education: [],
  skills: [],
  verified: false,
  video: false,
  activeDays: null,
  sort: "match",
  status: [],
};

/** The URL params these filters own (the tab and page are not filters). */
export const FILTER_PARAMS = [
  "lat",
  "lng",
  "radiusKm",
  "place",
  "gender",
  "ageMin",
  "ageMax",
  "experience",
  "education",
  "skills",
  "verified",
  "video",
  "activeDays",
  "sort",
  "status",
] as const;

const int = (v: string | null, min: number, max: number): number | null => {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const list = (v: string | null) =>
  (v ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/** URL → filters. Anything invalid is dropped, so a bad link never makes a 400. */
export function parseFilters(params: URLSearchParams): PickFilters {
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const radius = Number(params.get("radiusKm")) as PickRadiusKm;
  const place =
    params.get("lat") &&
    params.get("lng") &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    RADIUS_OPTIONS.includes(radius)
      ? {
          lat,
          lng,
          radiusKm: radius,
          label: params.get("place") || "Selected place",
        }
      : null;
  const g = params.get("gender");
  let ageMin = int(params.get("ageMin"), AGE_MIN, AGE_MAX);
  let ageMax = int(params.get("ageMax"), AGE_MIN, AGE_MAX);
  if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
    ageMin = null;
    ageMax = null;
  }
  const exp = params.get("experience");
  const days = Number(params.get("activeDays"));
  const levels = new Set(EDUCATION_OPTIONS.map((o) => o.value as string));
  const statuses = new Set(STATUS_OPTIONS.map((o) => o.value as string));
  return {
    place,
    gender: g === "male" || g === "female" ? g : null,
    ageMin,
    ageMax,
    experience: EXPERIENCE_OPTIONS.some((o) => o.value === exp)
      ? (exp as PickExperience)
      : null,
    // An old link's `associate` is the Diploma chip (2.1).
    education: [
      ...new Set(list(params.get("education")).map((e) => (e === "associate" ? "diploma" : e))),
    ]
      .filter((e) => levels.has(e))
      .sort() as PickEducation[],
    skills: [...new Set(list(params.get("skills")))]
      .filter((id) => /^[a-f\d]{24}$/i.test(id))
      .sort(),
    verified: params.get("verified") === "1",
    video: params.get("video") === "1",
    activeDays: days === 7 || days === 30 ? days : null,
    sort: params.get("sort") === "nearest" && place ? "nearest" : "match",
    status: [...new Set(list(params.get("status")))]
      .filter((v) => statuses.has(v))
      .sort() as PickStatus[],
  };
}

/** Filters → URL params (only the ones that are on). `place` is the label, display only. */
export function filtersToParams(f: PickFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.place) {
    out.lat = String(f.place.lat);
    out.lng = String(f.place.lng);
    out.radiusKm = String(f.place.radiusKm);
    out.place = f.place.label;
  }
  if (f.gender) out.gender = f.gender;
  if (f.ageMin !== null) out.ageMin = String(f.ageMin);
  if (f.ageMax !== null) out.ageMax = String(f.ageMax);
  if (f.experience) out.experience = f.experience;
  if (f.education.length) out.education = [...f.education].sort().join(",");
  if (f.skills.length) out.skills = [...f.skills].sort().join(",");
  if (f.verified) out.verified = "1";
  if (f.video) out.video = "1";
  if (f.activeDays) out.activeDays = String(f.activeDays);
  if (f.sort === "nearest" && f.place) out.sort = "nearest";
  if (f.status.length) out.status = [...f.status].sort().join(",");
  return out;
}

/** The API params: the URL params minus the display-only place label. */
export function filtersToApi(f: PickFilters): Record<string, string> {
  const { place: _label, ...api } = filtersToParams(f);
  return api;
}

/** A stable key for the react-query cache (same filters, same key). */
export const filtersKey = (f: PickFilters) =>
  new URLSearchParams(filtersToApi(f)).toString();

/** How many filters are on (sort is not a filter). */
export function activeFilterCount(f: PickFilters): number {
  return (
    (f.status.length ? 1 : 0) +
    (f.place ? 1 : 0) +
    (f.gender ? 1 : 0) +
    (f.ageMin !== null || f.ageMax !== null ? 1 : 0) +
    (f.experience ? 1 : 0) +
    (f.education.length ? 1 : 0) +
    (f.skills.length ? 1 : 0) +
    (f.verified ? 1 : 0) +
    (f.video ? 1 : 0) +
    (f.activeDays ? 1 : 0)
  );
}

export function ageLabel(f: Pick<PickFilters, "ageMin" | "ageMax">): string {
  if (f.ageMin !== null && f.ageMax !== null)
    return `${f.ageMin}–${f.ageMax} yrs`;
  if (f.ageMin !== null) return `${f.ageMin}+ yrs`;
  return `Up to ${f.ageMax} yrs`;
}

export interface FilterChip {
  key: string;
  label: string;
  /** 9.5: a status chip shows that decision's icon. */
  status?: PickStatus;
  /** The filters without this one. */
  without: (f: PickFilters) => PickFilters;
}

/** One removable chip per active filter, in the sheet's order. */
export function filterChips(
  f: PickFilters,
  skillName: (id: string) => string,
): FilterChip[] {
  const chips: FilterChip[] = [];
  for (const o of STATUS_OPTIONS) {
    if (!f.status.includes(o.value)) continue;
    chips.push({
      key: `status-${o.value}`,
      label: o.label,
      status: o.value,
      without: (x) => ({ ...x, status: x.status.filter((y) => y !== o.value) }),
    });
  }
  if (f.place) {
    chips.push({
      key: "place",
      label: `${f.place.label} · ${f.place.radiusKm} km`,
      without: (x) => ({ ...x, place: null, sort: "match" }),
    });
  }
  if (f.gender) {
    chips.push({
      key: "gender",
      label: f.gender === "male" ? "Male" : "Female",
      without: (x) => ({ ...x, gender: null }),
    });
  }
  if (f.ageMin !== null || f.ageMax !== null) {
    chips.push({
      key: "age",
      label: ageLabel(f),
      without: (x) => ({ ...x, ageMin: null, ageMax: null }),
    });
  }
  if (f.experience) {
    chips.push({
      key: "experience",
      label:
        EXPERIENCE_OPTIONS.find((o) => o.value === f.experience)?.label ?? "",
      without: (x) => ({ ...x, experience: null }),
    });
  }
  for (const e of f.education) {
    chips.push({
      key: `education-${e}`,
      label: EDUCATION_OPTIONS.find((o) => o.value === e)?.label ?? e,
      without: (x) => ({ ...x, education: x.education.filter((y) => y !== e) }),
    });
  }
  for (const id of f.skills) {
    chips.push({
      key: `skill-${id}`,
      label: skillName(id) || "Skill",
      without: (x) => ({ ...x, skills: x.skills.filter((y) => y !== id) }),
    });
  }
  if (f.verified) {
    chips.push({
      key: "verified",
      label: "Verified",
      without: (x) => ({ ...x, verified: false }),
    });
  }
  if (f.video) {
    chips.push({
      key: "video",
      label: "Has intro video",
      without: (x) => ({ ...x, video: false }),
    });
  }
  if (f.activeDays) {
    chips.push({
      key: "active",
      label: `Active in ${f.activeDays} days`,
      without: (x) => ({ ...x, activeDays: null }),
    });
  }
  return chips;
}

/**
 * The Top picks query string for a tab and filters: used by the list's own URL and
 * by the candidate review link, so the review queue walks the same list.
 */
export function picksSearch(tab: PickTab, f: PickFilters): string {
  const q = new URLSearchParams(filtersToParams(f));
  if (tab !== "matched") q.set("tab", tab);
  return q.toString();
}
