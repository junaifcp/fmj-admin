// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): live jobs as job cards, for
// the job picker. A snapshot: the cards don't change when the job does.
import type { DocumentFragment } from './documents/editor/fragments';
import type { JobCardItem } from './EditorServices';
import { CANDIDATE_APP, Composer, escapeMarkdown, pad } from './starters/blocks';
import type { BrandKitFields } from './starters/brand';

export const MAX_JOBS = 6;

const JOB_TYPE_LABELS: Record<string, string> = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
  'work-from-home': 'Work from home',
};
const WORK_MODE_LABELS: Record<string, string> = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' };

/** "Company · City · Salary", as the card and the list show it. */
export function jobMeta(job: JobCardItem): string {
  return [job.companyName, job.city, job.salaryText].filter(Boolean).join(' · ');
}

/** "Full-time · Remote" (work from home already says where). */
export function jobTags(job: JobCardItem): string {
  const type = job.jobType ? JOB_TYPE_LABELS[job.jobType] ?? job.jobType : null;
  const mode = job.workMode && job.jobType !== 'work-from-home' ? WORK_MODE_LABELS[job.workMode] ?? job.workMode : null;
  return [type, mode].filter(Boolean).join(' · ');
}

/** The cards for the ticked jobs, in the order they were ticked, then See all jobs. */
export function jobCardsFragment(jobs: JobCardItem[], brand: BrandKitFields): DocumentFragment {
  const c = new Composer(brand);
  const cards = jobs.map((job) =>
    c.jobCard({
      title: escapeMarkdown(job.title),
      meta: escapeMarkdown(jobMeta(job)),
      tags: jobTags(job) || undefined,
      url: job.publicUrl,
    })
  );
  const seeAll = c.button('See all jobs', `${CANDIDATE_APP}/jobs`, {
    variant: 'soft',
    align: 'center',
    padding: pad(12, 24, 16, 24),
  });
  return c.fragment(c.container([...cards, seeAll], { padding: pad(8, 0, 8, 0) }));
}
