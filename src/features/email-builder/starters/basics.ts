// FitMyJob addition (docs/email-marketing-ses 2.7): the basics. Blank keeps the brand's
// colours and font but has no blocks; Plain letter looks like a personal email.
import { Composer, pad } from "./blocks";
import type { Starter } from "./types";

export const BASIC_STARTERS: Starter[] = [
  {
    key: "branded_blank",
    group: "basics",
    label: "Branded blank",
    description: "The brand header and sign-off, with room for your own blocks.",
    subject: "",
    preheader: "",
    category: "general",
    document: (brand) => {
      const c = new Composer(brand);
      c.add(c.header(), c.spacer(24), ...c.closing());
      return c.document();
    },
  },
  {
    key: "blank",
    group: "basics",
    label: "Blank",
    description: "An empty email in the brand's colours and font.",
    subject: "",
    preheader: "",
    category: "general",
    document: (brand) => new Composer(brand).document(),
  },
  {
    key: "plain_letter",
    group: "basics",
    label: "Plain letter",
    description: "Text only: a greeting, two paragraphs and your name. Looks personal; good for small sends.",
    subject: "",
    preheader: "",
    category: "general",
    document: (brand) => {
      const c = new Composer(brand, { backdropColor: brand.colors.canvas, borderRadius: 0 });
      const p = (text: string) => c.text(text, { padding: pad(8, 24, 8, 24) });
      c.add(
        c.spacer(16),
        p("Hi {{firstName|there}},"),
        p("[First paragraph: why you're writing.]"),
        p("[Second paragraph: what you'd like them to do, and how.]"),
        p("Best wishes,\n[Your name]\n[Your role], FitMyJob"),
        c.spacer(16)
      );
      return c.document();
    },
  },
];
