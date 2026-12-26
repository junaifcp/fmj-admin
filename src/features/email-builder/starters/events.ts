// FitMyJob addition (docs/email-marketing-ses 2.7): starters for job fairs, webinars and
// workshops. The map and calendar buttons search for the placeholder text until the admin
// changes it; Register and Book a stall point at the website until a real link is set
// (2.10's Email check reports both).
import { CANDIDATE_APP, Composer } from "./blocks";
import type { Starter } from "./types";

const JOBS = `${CANDIDATE_APP}/jobs`;

const FAIR = {
  name: "[Event name]",
  date: "[Saturday, 10 January 2027]",
  time: "[9:30 am – 4 pm]",
  place: "[Venue address]",
};

export const EVENT_STARTERS: Starter[] = [
  {
    key: "job_fair_candidates",
    group: "events",
    label: "Job fair for candidates",
    description: "The event card with map and calendar, what to bring and the booth codes.",
    subject: "Job fair: [Event name], [date]",
    preheader: "Meet companies hiring near you, {{firstName|there}}",
    category: "events",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.hero({
          title: "[Event name]",
          text: "Meet companies hiring in [City]. Walk in with your CV, walk out with interviews.",
        }),
        c.spacer(8),
        c.eventCard({ ...FAIR, map: true, calendar: true }),
        c.heading("What to bring"),
        c.text("- A few printed copies of your CV\n- A photo ID\n- Your FitMyJob profile on your phone"),
        c.heading("Look for the booth codes", { level: "h3" }),
        c.text(
          "Each company at the fair has a booth code. Open the job fair's jobs on FitMyJob to see who is coming, and note the codes of the jobs you like."
        ),
        c.button("See the companies hiring", JOBS, {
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
    key: "job_fair_exhibitors",
    group: "events",
    label: "Job fair for exhibitors",
    description: "The event card, why exhibit in figures and a Book a stall button.",
    subject: "Book a stall at [Event name]",
    preheader: "Meet job seekers in one day, {{companyName|your team}}",
    category: "events",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.hero({
          title: "[Event name]",
          text: "Meet job seekers in [City] and interview them on the spot.",
          button: { label: "Book a stall", url: brand.websiteUrl },
        }),
        c.spacer(8),
        c.eventCard({ ...FAIR, map: true, calendar: true }),
        c.heading("Why exhibit"),
        c.statsRow([
          { value: "[2,000+]", label: "visitors expected" },
          { value: "[40+]", label: "companies" },
          { value: "[1 day]", label: "to fill your roles" },
        ]),
        c.text("Stalls are limited. Reply to this email or book online to reserve yours."),
        c.button("Book a stall", brand.websiteUrl, {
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
    key: "webinar",
    group: "events",
    label: "Webinar or workshop",
    description: "The event card, what you'll learn, the speaker and a Register button.",
    subject: "Join us: [Webinar title]",
    preheader: "[Date], online. Free to join.",
    category: "events",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("[Webinar title]", { level: "h1", padding: { top: 28, right: 24, bottom: 8, left: 24 } }),
        c.text("Hi {{firstName|there}}, join our free online session and [what they'll get from it]."),
        c.eventCard({
          name: "[Webinar title]",
          date: "[Wednesday, 14 January 2027]",
          time: "[5 pm – 6 pm IST]",
          place: "Online (the link comes after you register)",
          calendar: true,
        }),
        c.heading("What you'll learn"),
        c.text("- [First thing]\n- [Second thing]\n- [Third thing]"),
        c.text("**Speaker:** [Name], [Role at Company]"),
        c.button("Register free", brand.websiteUrl, {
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
