// FitMyJob addition (docs/email-marketing-ses 2.7): starters for employers. They use the
// custom variable {{companyName|your team}} where it reads naturally (locked 47); a list
// without that column gets the fallback.
import { Composer, EMPLOYER_APP } from "./blocks";
import type { Starter } from "./types";

const POST_A_JOB = `${EMPLOYER_APP}/post-a-job`;
const DASHBOARD = `${EMPLOYER_APP}/employer/dashboard`;

export const EMPLOYER_STARTERS: Starter[] = [
  {
    key: "hire_faster",
    group: "employers",
    label: "Hire faster",
    description: "A hero, a row of figures, a customer quote and a Post a job button.",
    subject: "Hire faster with FitMyJob",
    preheader: "Meet job-ready candidates near {{companyName|your team}}",
    category: "employers",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.hero({
          title: "Hire faster with FitMyJob",
          text: "Hi {{firstName|there}}, find job-ready candidates for {{companyName|your team}} in days, not weeks.",
          button: { label: "Post a job", url: POST_A_JOB },
        }),
        c.spacer(8),
        c.statsRow([
          { value: "[10,000+]", label: "candidates" },
          { value: "[500+]", label: "companies hiring" },
          { value: "[48 hrs]", label: "to first applicants" },
        ]),
        c.heading("What employers say", { level: "h3" }),
        c.testimonial({
          quote: "[We filled three roles in a week. The candidates were ready to start.]",
          name: "[Name]",
          role: "[Role, Company]",
        }),
        c.button("Post a job", POST_A_JOB, {
          align: "center",
          size: "large",
          padding: { top: 20, right: 24, bottom: 24, left: 24 },
        }),
        ...c.closing()
      );
      return c.document();
    },
  },
  {
    key: "post_job_free",
    group: "employers",
    label: "Post a job free",
    description: "An offer box with its end date, how it works and a button.",
    subject: "Post your next job free",
    preheader: "A free job post for {{companyName|your team}}, until [end date]",
    category: "employers",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("Post your next job free, {{firstName|there}}", {
          level: "h1",
          padding: { top: 28, right: 24, bottom: 8, left: 24 },
        }),
        c.text("For a limited time, {{companyName|your team}} can post a job on FitMyJob at no cost."),
        c.offerBox({
          title: "Free job post",
          text: "Reach candidates near you, see their profiles and shortlist them in one place.",
          until: "Offer ends **[31 January 2027]**.",
        }),
        c.heading("How it works"),
        c.steps([
          { title: "Post your job", text: "Add the role, the salary and the place. It takes about five minutes." },
          { title: "Meet candidates", text: "Matching candidates apply, and you see their profiles." },
          { title: "Hire", text: "Shortlist, call and hire, all from your dashboard." },
        ]),
        c.button("Post a free job", POST_A_JOB, {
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
    key: "employer_feature",
    group: "employers",
    label: "New feature for employers",
    description: "Three feature columns, what it means for the company and a Try it button.",
    subject: "New on FitMyJob: [feature name]",
    preheader: "What it means for {{companyName|your team}}",
    category: "employers",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.hero({
          title: "[New feature name]",
          text: "[One line on what it does for employers.]",
        }),
        c.spacer(8),
        c.featureColumns([
          { icon: "⚡", title: "[First benefit]", text: "[A short line about it.]" },
          { icon: "🎯", title: "[Second benefit]", text: "[A short line about it.]" },
          { icon: "📊", title: "[Third benefit]", text: "[A short line about it.]" },
        ]),
        c.heading("What it means for {{companyName|your team}}"),
        c.text("[Two or three sentences on how this helps them hire.]"),
        c.button("Try it now", DASHBOARD, {
          align: "center",
          size: "large",
          padding: { top: 16, right: 24, bottom: 24, left: 24 },
        }),
        ...c.closing()
      );
      return c.document();
    },
  },
];
