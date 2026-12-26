// FitMyJob addition (docs/email-marketing-ses 2.7): starters for candidates. Greetings
// use {{firstName|there}} (locked 27); anything to fill in is in [square brackets].
import { CANDIDATE_APP, Composer } from "./blocks";
import type { Starter } from "./types";

const JOBS = `${CANDIDATE_APP}/jobs`;
const EDIT_PROFILE = `${CANDIDATE_APP}/profile/edit`;
const CV_CHECK = `${CANDIDATE_APP}/ats-score-checker`;

export const CANDIDATE_STARTERS: Starter[] = [
  {
    key: "welcome",
    group: "candidates",
    label: "Welcome to FitMyJob",
    description: "A welcome band, three steps to a first job and a Complete profile button.",
    subject: "Welcome to FitMyJob, {{firstName|there}}",
    preheader: "Three steps to your first interview",
    category: "candidates",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.hero({
          title: "Welcome, {{firstName|there}}!",
          text: "Your next job is closer than you think. Here's how to get noticed by employers on FitMyJob.",
          button: { label: "Complete my profile", url: EDIT_PROFILE },
        }),
        c.heading("Three steps to your first job"),
        c.steps([
          { title: "Complete your profile", text: "Add your skills, experience and the job you want. Employers search by these." },
          { title: "Add your CV", text: "With a CV on your profile, applying takes one tap." },
          { title: "Apply to jobs near you", text: "Pick the jobs that fit and follow every application in one place." },
        ]),
        c.button("Find jobs", JOBS, { align: "center", padding: { top: 16, right: 24, bottom: 24, left: 24 } }),
        ...c.closing()
      );
      return c.document();
    },
  },
  {
    key: "job_alert",
    group: "candidates",
    label: "Job alert",
    description: "Jobs picked for the reader, as three job cards, and See all jobs.",
    subject: "New jobs for you, {{firstName|there}}",
    preheader: "Openings that match your profile",
    category: "candidates",
    document: (brand) => {
      const c = new Composer(brand);
      const job = (n: number) =>
        c.jobCard({ title: `[Job title ${n}]`, meta: "[Company] · [City] · [Salary]", url: JOBS });
      c.add(
        c.header(),
        c.hero({
          title: "Jobs picked for you",
          text: "Hi {{firstName|there}}, we found openings that match your profile. Open a job to see the details and apply.",
        }),
        c.spacer(12),
        job(1),
        job(2),
        job(3),
        c.button("See all jobs", JOBS, { align: "center", padding: { top: 16, right: 24, bottom: 8, left: 24 } }),
        c.muted("Tip: a complete profile helps employers find you.", { align: "center" }),
        ...c.closing()
      );
      return c.document();
    },
  },
  {
    key: "complete_profile",
    group: "candidates",
    label: "Complete your profile",
    description: "Why a complete profile matters, three steps and a Finish my profile button.",
    subject: "{{firstName|there}}, your profile is almost there",
    preheader: "Finish it and start applying",
    category: "candidates",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("Your profile is almost there", { level: "h1", padding: { top: 28, right: 24, bottom: 8, left: 24 } }),
        c.text(
          "Hi {{firstName|there}}, a few more details and your FitMyJob profile is ready. Employers look at your profile before they call."
        ),
        c.heading("Why it matters"),
        c.featureColumns([
          { icon: "✅", title: "Apply to jobs", text: "You can apply once your profile is 80% complete." },
          { icon: "👀", title: "Get invited", text: "Recruiters invite candidates whose profiles are complete." },
          { icon: "🎯", title: "Better matches", text: "Your skills and preferences decide the jobs we show you." },
        ]),
        c.heading("Three quick steps", { level: "h3" }),
        c.steps([
          { title: "Add your skills", text: "Pick the skills you use at work." },
          { title: "Add your experience and education", text: "Where you worked and studied, with dates." },
          { title: "Choose your dream job", text: "The role and places you want, so we can match you." },
        ]),
        c.button("Finish my profile", EDIT_PROFILE, {
          align: "center",
          size: "large",
          padding: { top: 16, right: 24, bottom: 24, left: 24 },
        }),
        ...c.closing()
      );
      return c.document();
    },
  },
  {
    key: "we_miss_you",
    group: "candidates",
    label: "We miss you",
    description: "A short note, what's new in three columns and a Come back button.",
    subject: "We miss you, {{firstName|there}}",
    preheader: "New jobs are waiting on FitMyJob",
    category: "candidates",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("It's been a while, {{firstName|there}}", {
          level: "h1",
          align: "center",
          padding: { top: 28, right: 24, bottom: 8, left: 24 },
        }),
        c.text("New companies have started hiring on FitMyJob since your last visit. Here's what's new.", {
          align: "center",
        }),
        c.heading("What's new", { align: "center" }),
        c.featureColumns([
          { icon: "💼", title: "New jobs every day", text: "Fresh openings near you, from companies hiring now." },
          { icon: "📄", title: "Free CV check", text: "See how your CV scores and what to fix." },
          { icon: "📱", title: "Apply in one tap", text: "Your saved profile makes applying quick." },
        ]),
        c.button("Come back to FitMyJob", JOBS, {
          align: "center",
          size: "large",
          padding: { top: 16, right: 24, bottom: 24, left: 24 },
        }),
        ...c.closing({ align: "center" })
      );
      return c.document();
    },
  },
  {
    key: "career_tips",
    group: "candidates",
    label: "Career tips",
    description: "A newsletter with three tips, each with a heading and a link.",
    subject: "3 tips for your job search this week",
    preheader: "Small changes that get you more interviews",
    category: "candidates",
    document: (brand) => {
      const c = new Composer(brand);
      const tip = (title: string, text: string, link: string) => [
        c.heading(title, { level: "h3", padding: { top: 16, right: 24, bottom: 4, left: 24 } }),
        c.text(`${text}\n\n${link}`),
      ];
      c.add(
        c.header(),
        c.heading("Career tips", { level: "h1", padding: { top: 28, right: 24, bottom: 8, left: 24 } }),
        c.text("Hi {{firstName|there}}, here are three small things that make a big difference."),
        c.divider(),
        ...tip(
          "1. Write a short summary",
          "Two lines about what you do best and the job you want. Recruiters read it first.",
          `[Edit my summary →](${EDIT_PROFILE})`
        ),
        c.divider(),
        ...tip(
          "2. Check your CV score",
          "Our free checker shows what an applicant tracking system sees in your CV, and what to fix.",
          `[Check my CV →](${CV_CHECK})`
        ),
        c.divider(),
        ...tip(
          "3. Apply early",
          "A job gets most of its applications in its first few days. Look at new jobs often and apply soon after they're posted.",
          `[See new jobs →](${JOBS})`
        ),
        ...c.closing()
      );
      return c.document();
    },
  },
];
