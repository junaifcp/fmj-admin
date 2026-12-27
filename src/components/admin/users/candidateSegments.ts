// Users page "Candidate status" filters: the Candidate Dashboard's groups.
// Keys match the backend's SEGMENT_LABELS (services/admin/candidateSegments.service.ts).

const ANY_HINT = "Choosing more than one shows people in any of them";

/** Age today; a birth date that makes someone younger than 14 is one to check. */
export const AGE_OPTIONS = [
  { key: "age_under_18", label: "14–17" },
  { key: "age_18_21", label: "18–21" },
  { key: "age_22_25", label: "22–25" },
  { key: "age_26_30", label: "26–30" },
  { key: "age_31_35", label: "31–35" },
  { key: "age_36_40", label: "36–40" },
  { key: "age_41_50", label: "41–50" },
  { key: "age_over_50", label: "Over 50" },
  { key: "age_check", label: "Check date" },
  { key: "age_none", label: "Not added" },
] as const;
export type AgeSegment = (typeof AGE_OPTIONS)[number]["key"];

export const SEGMENT_GROUPS = [
  {
    title: "Profile",
    options: [
      { key: "profile_completed", label: "Profile Completed (>90%)" },
      { key: "education_not_added", label: "Education Not Added" },
      { key: "dream_job_not_added", label: "Dream Job Not Added" },
    ],
  },
  {
    title: "Age",
    prefix: "Age",
    hint: ANY_HINT,
    options: AGE_OPTIONS,
  },
  {
    title: "Experience",
    hint: ANY_HINT,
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
    title: "Identity",
    prefix: "Identity",
    hint: ANY_HINT,
    options: [
      { key: "identity_approved", label: "Approved" },
      { key: "identity_pending", label: "Pending" },
      { key: "identity_rejected", label: "Rejected" },
      { key: "identity_none", label: "Not Submitted" },
    ],
  },
  {
    title: "Education proof",
    prefix: "Education proof",
    hint: ANY_HINT,
    options: [
      { key: "education_approved", label: "Approved" },
      { key: "education_pending", label: "Pending" },
      { key: "education_rejected", label: "Rejected" },
      { key: "education_none", label: "Not Submitted" },
    ],
  },
  {
    title: "Work experience proof",
    prefix: "Work proof",
    hint: ANY_HINT,
    options: [
      { key: "work_approved", label: "Approved" },
      { key: "work_pending", label: "Pending" },
      { key: "work_rejected", label: "Rejected" },
      { key: "work_none", label: "Not Submitted" },
    ],
  },
  {
    title: "Dream job country",
    prefix: "Dream job",
    hint: ANY_HINT,
    options: [
      { key: "dream_india", label: "India" },
      { key: "dream_uae", label: "UAE" },
      { key: "dream_other", label: "Other Countries" },
      { key: "dream_none", label: "Country Not Added" },
    ],
  },
  {
    title: "Skills",
    prefix: "Skills",
    options: [
      { key: "skills_added", label: "Added" },
      { key: "skills_not_added", label: "Not Added" },
    ],
  },
  {
    title: "Social media",
    prefix: "Social media",
    hint: ANY_HINT,
    options: [
      { key: "social_connected", label: "Connected" },
      { key: "social_none", label: "Not Connected" },
      { key: "social_linkedin", label: "LinkedIn" },
      { key: "social_instagram", label: "Instagram" },
      { key: "social_facebook", label: "Facebook" },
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
  {
    title: "Internal",
    hint: "Test and staff accounts are left out of every other status",
    options: [{ key: "test_accounts", label: "Test Accounts" }],
  },
] as const;

export type CandidateSegment =
  (typeof SEGMENT_GROUPS)[number]["options"][number]["key"];

/** Only one of each set can be on: choosing another replaces it. */
const ONE_OF: CandidateSegment[][] = [
  ["applied", "not_applied"],
  ["skills_added", "skills_not_added"],
  ["active_1d", "active_7d", "active_30d", "inactive_30d", "inactive_90d"],
];

/** Name on its own (chips): "Identity: Pending". */
export const segmentLabel = (key: CandidateSegment): string => {
  for (const group of SEGMENT_GROUPS) {
    for (const option of group.options) {
      if (option.key === key) {
        return "prefix" in group
          ? `${group.prefix}: ${option.label}`
          : option.label;
      }
    }
  }
  return key;
};

export function toggleSegment(
  selected: CandidateSegment[],
  key: CandidateSegment,
): CandidateSegment[] {
  if (selected.includes(key)) return selected.filter((s) => s !== key);
  const replaced = ONE_OF.find((set) => set.includes(key)) ?? [];
  return [...selected.filter((s) => !replaced.includes(s)), key];
}
