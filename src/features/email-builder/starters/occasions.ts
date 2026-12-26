// FitMyJob addition (docs/email-marketing-ses 2.7): festival greetings, the monthly
// newsletter and the announcement. The festival greeting's band takes the theme's own
// colours; the header, text and sign-off keep the brand's.
import { CANDIDATE_APP, Composer, pad } from "./blocks";
import { readableOn, tint } from "./brand";
import type { Starter, StarterTheme } from "./types";

interface FestivalTheme extends StarterTheme {
  emoji: string;
  title: string;
  wish: string;
  band: string;
  accent: string;
  backdrop: string;
}

export const FESTIVAL_THEMES: FestivalTheme[] = [
  {
    key: "onam",
    label: "Onam",
    subject: "Happy Onam, {{firstName|there}}!",
    preheader: "Warm wishes from all of us at FitMyJob",
    emoji: "🌼",
    title: "Happy Onam!",
    wish: "Wishing you and your family a joyful Onam, {{firstName|there}}. May the season bring good food, good company and new beginnings.",
    band: "#1B5E20",
    accent: "#F9A825",
    backdrop: "#FFF8E1",
    swatch: "#1B5E20",
  },
  {
    key: "diwali",
    label: "Diwali",
    subject: "Happy Diwali, {{firstName|there}}!",
    preheader: "Warm wishes from all of us at FitMyJob",
    emoji: "🪔",
    title: "Happy Diwali!",
    wish: "May the festival of lights fill your home with joy, {{firstName|there}}, and light up the year ahead.",
    band: "#4A148C",
    accent: "#FFB300",
    backdrop: "#FFF3E0",
    swatch: "#4A148C",
  },
  {
    key: "eid",
    label: "Eid",
    subject: "Eid Mubarak, {{firstName|there}}!",
    preheader: "Warm wishes from all of us at FitMyJob",
    emoji: "🌙",
    title: "Eid Mubarak!",
    wish: "Wishing you and your loved ones peace, happiness and blessings this Eid, {{firstName|there}}.",
    band: "#00695C",
    accent: "#D4AF37",
    backdrop: "#E0F2F1",
    swatch: "#00695C",
  },
  {
    key: "christmas",
    label: "Christmas",
    subject: "Merry Christmas, {{firstName|there}}!",
    preheader: "Warm wishes from all of us at FitMyJob",
    emoji: "🎄",
    title: "Merry Christmas!",
    wish: "Wishing you a warm and joyful Christmas, {{firstName|there}}, with the people you love.",
    band: "#B71C1C",
    accent: "#2E7D32",
    backdrop: "#FFEBEE",
    swatch: "#B71C1C",
  },
  {
    key: "new_year",
    label: "New Year",
    subject: "Happy New Year, {{firstName|there}}!",
    preheader: "Here's to a bright year ahead",
    emoji: "🎉",
    title: "Happy New Year!",
    wish: "Here's to a bright new year, {{firstName|there}}. May it bring the job you've been working towards.",
    band: "#0D1B2A",
    accent: "#FFC107",
    backdrop: "#E3F2FD",
    swatch: "#0D1B2A",
  },
];

const festivalTheme = (key?: string | null) => FESTIVAL_THEMES.find((t) => t.key === key) ?? FESTIVAL_THEMES[0];

export const OCCASION_STARTERS: Starter[] = [
  {
    key: "festival",
    group: "occasions",
    label: "Festival greeting",
    description: "A greeting band in the festival's colours, a short wish and the sign-off.",
    subject: FESTIVAL_THEMES[0].subject,
    preheader: FESTIVAL_THEMES[0].preheader,
    category: "occasions",
    themes: FESTIVAL_THEMES,
    document: (brand, options) => {
      const theme = festivalTheme(options?.theme);
      const c = new Composer(brand, { backdropColor: theme.backdrop });
      const ink = readableOn(theme.band, "#FFFFFF");
      const band = c.container(
        [
          c.text(theme.emoji, { size: 44, align: "center", padding: pad(0, 0, 4, 0) }),
          c.heading(theme.title, { level: "h1", align: "center", color: ink, padding: pad(0, 0, 10, 0) }),
          c.text(theme.wish, { color: ink, size: 17, align: "center", padding: pad(0, 8, 0, 8) }),
        ],
        { backgroundColor: theme.band, padding: pad(40, 28, 40, 28) }
      );
      const stripe = c.container([], { backgroundColor: theme.accent, padding: pad(3, 0, 3, 0) });
      c.add(
        c.header(),
        band,
        stripe,
        c.text("Thank you for being part of FitMyJob.", {
          align: "center",
          padding: pad(24, 24, 0, 24),
        }),
        ...c.closing({ align: "center" })
      );
      return c.document();
    },
  },
  {
    key: "newsletter",
    group: "occasions",
    label: "Monthly newsletter",
    description: "A greeting, two stories with headings and buttons, and a career tip.",
    subject: "This month at FitMyJob",
    preheader: "What's new, and one tip for your next application",
    category: "occasions",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("This month at FitMyJob", { level: "h1", padding: pad(28, 24, 8, 24) }),
        c.text("Hi {{firstName|there}}, here's what's new and one tip to help your next application."),
        c.divider(),
        c.heading("[First story]"),
        c.text("[Two or three sentences about it.]"),
        c.button("Read more", brand.websiteUrl),
        c.divider(),
        c.heading("[Second story]"),
        c.text("[Two or three sentences about it.]"),
        c.button("See jobs", `${CANDIDATE_APP}/jobs`),
        c.card(
          [
            c.heading("💡 Career tip", { level: "h3", padding: pad(0, 0, 6, 0) }),
            c.text("Add a short summary to the top of your profile. Recruiters read it first.", {
              padding: pad(0, 0, 0, 0),
            }),
          ],
          { background: tint(brand.colors.primary, 0.93), border: null }
        ),
        ...c.closing()
      );
      return c.document();
    },
  },
  {
    key: "announcement",
    group: "occasions",
    label: "Announcement",
    description: "One big heading, a short message and a button.",
    subject: "Big news from FitMyJob",
    preheader: "[One line about the news]",
    category: "occasions",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(
        c.header(),
        c.heading("Big news, {{firstName|there}}", { level: "h1", align: "center", padding: pad(36, 24, 8, 24) }),
        c.text("[Tell people what changed and why it matters to them, in two or three short sentences.]", {
          align: "center",
          size: 17,
        }),
        c.button("Find out more", brand.websiteUrl, { align: "center", size: "large", padding: pad(16, 24, 24, 24) }),
        ...c.closing({ align: "center" })
      );
      return c.document();
    },
  },
];
