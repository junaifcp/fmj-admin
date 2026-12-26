// Users page "Candidate status" filters: the Candidate Dashboard's groups.
// Keys match the backend's SEGMENT_LABELS (services/admin/candidateSegments.service.ts).

export const SEGMENT_GROUPS = [
  {
    title: "Profile",
    options: [
      { key: "profile_completed", label: "Profile Completed (>90%)" },
      { key: "education_not_added", label: "Education Not Added" },
      { key: "dream_job_not_added", label: "Dream Job Not Added" },
      { key: "not_verified", label: "Not Verified" },
    ],
  },
  {
    title: "Experience",
    hint: "Choosing more than one shows people in any of them",
    options: [
      { key: "freshers", label: "Freshers" },
      { key: "experienced", label: "Experienced" },
      { key: "experience_not_added", label: "Experience Not Added" },
    ],
  },
  {
    title: "Jobs & resume",
    options: [
      { key: "saved_jobs", label: "Saved Jobs" },
      { key: "has_resume", label: "Has a Resume" },
      { key: "applied", label: "Has Applied to a Job" },
      { key: "not_applied", label: "Not Applied Any Jobs" },
    ],
  },
  {
    title: "Activity",
    hint: "Choose one",
    options: [
      { key: "active_1d", label: "Active in 24 Hours" },
      { key: "active_7d", label: "Active in 7 Days" },
      { key: "active_30d", label: "Active in 30 Days" },
      { key: "inactive_30d", label: "Inactive Users (30 days)" },
      { key: "inactive_90d", label: "Not Active for 90 Days" },
    ],
  },
] as const;

export type CandidateSegment =
  (typeof SEGMENT_GROUPS)[number]["options"][number]["key"];

/** Only one of each set can be on: choosing another replaces it. */
const ONE_OF: CandidateSegment[][] = [
  ["applied", "not_applied"],
  ["active_1d", "active_7d", "active_30d", "inactive_30d", "inactive_90d"],
];

export const segmentLabel = (key: CandidateSegment): string => {
  for (const group of SEGMENT_GROUPS) {
    for (const option of group.options) {
      if (option.key === key) return option.label;
    }
  }
  return key;
};

export function toggleSegment(
  selected: CandidateSegment[],
  key: CandidateSegment
): CandidateSegment[] {
  if (selected.includes(key)) return selected.filter((s) => s !== key);
  const replaced = ONE_OF.find((set) => set.includes(key)) ?? [];
  return [...selected.filter((s) => !replaced.includes(s)), key];
}
