// FitMyJob addition (docs/email-marketing-ses 2.7, locked 48): the pieces the starters are
// built from. Every piece is an arrangement of the 11 standard EmailBuilder blocks, styled
// from the brand kit, so the server validates and renders it like any hand-made design.
// No UI code: the templates list and gallery import this cheaply.
//
//   const c = new Composer(brand);
//   c.add(c.header(), c.heading("Hello"), ...c.closing());
//   return c.document();
//
// Ids are `block-<kind>-<n>`, unique in the document and never like the editor's own
// `block-<timestamp>` ids.
import type { TEditorConfiguration } from "../documents/editor/core";
import { type DocumentFragment, extractFragment } from "../documents/editor/fragments";
import { type BrandKitFields, readableOn, SOCIAL_LABELS, tint } from "./brand";

type Block = TEditorConfiguration[string];
type Padding = { top: number; right: number; bottom: number; left: number };
type Align = "left" | "center" | "right";

export const pad = (top: number, right: number, bottom: number, left: number): Padding => ({
  top,
  right,
  bottom,
  left,
});

/** Side padding of most blocks, so text lines up down the email. */
export const SIDE = 24;
const WHITE = "#FFFFFF";

export const CANDIDATE_APP = "https://app.fitmyjob.com";
export const EMPLOYER_APP = "https://employer.fitmyjob.com";

/** A link that opens a map search for the placeholder text, so it works until it's changed. */
export const mapLink = (place: string) => `https://maps.google.com/?q=${encodeURIComponent(place)}`;
/** A Google Calendar "add event" link with placeholder text the admin replaces. */
export const calendarLink = (name: string, place: string) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(name)}&location=${encodeURIComponent(place)}`;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Text from elsewhere (a job title) shown as itself in a Markdown Text block. */
export const escapeMarkdown = (s: string) => s.replace(/([\\`*_[\]<>#|~])/g, "\\$1");

/** "https://www.fitmyjob.com/x" → "fitmyjob.com/x", for a link's visible text. */
export function displayHost(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

export interface LayoutOverrides {
  backdropColor?: string;
  canvasColor?: string;
  textColor?: string;
  borderRadius?: number;
}

export interface Stat {
  value: string;
  label: string;
}

export interface Feature {
  icon?: string;
  title: string;
  text: string;
}

export interface Step {
  title: string;
  text: string;
}

export interface EventDetails {
  name: string;
  date: string;
  time: string;
  place: string;
  /** "Open map" goes to a map search for `place`. */
  map?: boolean;
  /** "Add to calendar" opens Google Calendar with the name and place. */
  calendar?: boolean;
}

export class Composer {
  readonly brand: BrandKitFields;
  private readonly blocks: Record<string, Block> = {};
  private readonly counts = new Map<string, number>();
  private readonly top: string[] = [];
  private readonly layoutOverrides: LayoutOverrides;

  constructor(brand: BrandKitFields, layoutOverrides: LayoutOverrides = {}) {
    this.brand = brand;
    this.layoutOverrides = layoutOverrides;
  }

  /** A new id for a block of this kind. */
  id(kind: string): string {
    const n = (this.counts.get(kind) ?? 0) + 1;
    this.counts.set(kind, n);
    return `block-${kind}-${n}`;
  }

  private put(kind: string, block: Block): string {
    const id = this.id(kind);
    this.blocks[id] = block;
    return id;
  }

  /** Append blocks to the email body, in order; nulls are skipped. */
  add(...ids: (string | null | undefined)[]): this {
    for (const id of ids) if (id) this.top.push(id);
    return this;
  }

  document(): TEditorConfiguration {
    const { colors, fontFamily } = this.brand;
    return {
      root: {
        type: "EmailLayout",
        data: {
          backdropColor: this.layoutOverrides.backdropColor ?? colors.backdrop,
          canvasColor: this.layoutOverrides.canvasColor ?? colors.canvas,
          textColor: this.layoutOverrides.textColor ?? colors.text,
          fontFamily,
          borderRadius: this.layoutOverrides.borderRadius ?? 12,
          childrenIds: [...this.top],
        },
      },
      ...this.blocks,
    } as TEditorConfiguration;
  }

  /** A section (2.8): the block `rootId` and everything inside it, for the editor to insert. */
  fragment(rootId: string): DocumentFragment {
    return extractFragment(this.blocks as TEditorConfiguration, rootId);
  }

  // ---------- colours ----------

  private get canvas(): string {
    return this.layoutOverrides.canvasColor ?? this.brand.colors.canvas;
  }

  /** Headings: the primary colour when it reads on the canvas, else the text colour. */
  get headingColor(): string {
    return readableOn(this.canvas, this.brand.colors.primary, 3);
  }

  // ---------- basic blocks ----------

  container(children: string[], style: Record<string, unknown> = {}): string {
    return this.put("box", { type: "Container", data: { style, props: { childrenIds: children } } } as Block);
  }

  heading(
    text: string,
    opts: { level?: "h1" | "h2" | "h3"; align?: Align; color?: string; padding?: Padding } = {}
  ): string {
    return this.put("heading", {
      type: "Heading",
      data: {
        props: { text, level: opts.level ?? "h2" },
        style: {
          color: opts.color ?? this.headingColor,
          textAlign: opts.align ?? "left",
          padding: opts.padding ?? pad(24, SIDE, 8, SIDE),
        },
      },
    } as Block);
  }

  /** Markdown on (bold, italics, links and lists work). */
  text(
    value: string,
    opts: {
      color?: string;
      size?: number;
      align?: Align;
      bold?: boolean;
      background?: string;
      padding?: Padding;
      /** Off for a short label on a colour (Markdown wraps it in a paragraph with margins). */
      markdown?: boolean;
    } = {}
  ): string {
    return this.put("text", {
      type: "Text",
      data: {
        props: { text: value, markdown: opts.markdown ?? true },
        style: {
          color: opts.color ?? this.brand.colors.text,
          fontSize: opts.size ?? 16,
          fontWeight: opts.bold ? "bold" : "normal",
          textAlign: opts.align ?? "left",
          ...(opts.background ? { backgroundColor: opts.background } : {}),
          padding: opts.padding ?? pad(8, SIDE, 8, SIDE),
        },
      },
    } as Block);
  }

  muted(value: string, opts: { size?: number; align?: Align; padding?: Padding } = {}): string {
    return this.text(value, { color: this.brand.colors.muted, size: opts.size ?? 14, ...opts });
  }

  button(
    label: string,
    url: string,
    opts: {
      variant?: "primary" | "accent" | "soft";
      align?: Align;
      size?: "small" | "medium" | "large";
      fullWidth?: boolean;
      padding?: Padding;
      on?: string;
    } = {}
  ): string {
    const { primary, accent } = this.brand.colors;
    const variant = opts.variant ?? "primary";
    const background = variant === "accent" ? accent : variant === "soft" ? tint(primary, 0.88) : primary;
    const textColor =
      variant === "soft" ? readableOn(background, primary) : readableOn(background, variant === "accent" ? primary : WHITE);
    return this.put("button", {
      type: "Button",
      data: {
        props: {
          text: label,
          url,
          size: opts.size ?? "medium",
          buttonStyle: this.brand.buttonStyle,
          buttonBackgroundColor: background,
          buttonTextColor: textColor,
          fullWidth: opts.fullWidth ?? false,
        },
        style: {
          fontWeight: "bold",
          textAlign: opts.align ?? "left",
          padding: opts.padding ?? pad(16, SIDE, 16, SIDE),
          ...(opts.on ? { backgroundColor: opts.on } : {}),
        },
      },
    } as Block);
  }

  spacer(height: number): string {
    return this.put("spacer", { type: "Spacer", data: { props: { height } } } as Block);
  }

  divider(opts: { color?: string; padding?: Padding } = {}): string {
    return this.put("divider", {
      type: "Divider",
      data: {
        props: { lineColor: opts.color ?? tint(this.brand.colors.muted, 0.75), lineHeight: 1 },
        style: { padding: opts.padding ?? pad(16, SIDE, 16, SIDE) },
      },
    } as Block);
  }

  /** An Image block. A null `url` shows the editor's placeholder picture until one is chosen. */
  image(opts: {
    url: string | null;
    alt: string;
    width?: number;
    href?: string | null;
    align?: Align;
    padding?: Padding;
  }): string {
    return this.put("image", {
      type: "Image",
      data: {
        props: {
          url: opts.url,
          alt: opts.alt,
          linkHref: opts.href ?? null,
          ...(opts.width ? { width: opts.width } : {}),
          contentAlignment: "middle",
        },
        style: { textAlign: opts.align ?? "center", padding: opts.padding ?? pad(8, SIDE, 8, SIDE) },
      },
    } as Block);
  }

  /** A Columns block: two or three columns of block ids. */
  columns(
    columns: string[][],
    opts: {
      gap?: number;
      align?: "top" | "middle" | "bottom";
      widths?: [number | null, number | null, number | null];
      style?: Record<string, unknown>;
    } = {}
  ): string {
    const count = columns.length >= 3 ? 3 : 2;
    return this.put("columns", {
      type: "ColumnsContainer",
      data: {
        style: opts.style ?? { padding: pad(8, SIDE, 8, SIDE) },
        props: {
          columnsCount: count,
          columnsGap: opts.gap ?? 16,
          contentAlignment: opts.align ?? "top",
          ...(opts.widths ? { fixedWidths: opts.widths } : {}),
          // Always three (the schema's tuple); the unused ones stay empty.
          columns: [0, 1, 2].map((i) => ({ childrenIds: i < count ? columns[i] ?? [] : [] })) as [
            { childrenIds: string[] },
            { childrenIds: string[] },
            { childrenIds: string[] },
          ],
        },
      },
    } as Block);
  }

  /** A round picture of a person (or the logo until one is chosen). */
  avatar(opts: { url: string; alt: string; size?: number; padding?: Padding }): string {
    return this.put("avatar", {
      type: "Avatar",
      data: {
        props: { imageUrl: opts.url, alt: opts.alt, size: opts.size ?? 56, shape: "circle" },
        style: { textAlign: "left", padding: opts.padding ?? pad(0, 0, 0, 0) },
      },
    } as Block);
  }

  /**
   * A bold link in the brand's colour, as an Html block (a Markdown link shows in the
   * email app's default blue). Written the way the server's sanitiser writes it back.
   */
  htmlLink(label: string, url: string, opts: { align?: Align; size?: number; padding?: Padding } = {}): string {
    const link = readableOn(this.canvas, this.brand.colors.primary);
    return this.put("link", {
      type: "Html",
      data: {
        props: {
          contents: `<a href="${escapeHtml(url)}" target="_blank" style="color:${link};font-weight:bold;text-decoration:none">${escapeHtml(label)}</a>`,
        },
        style: { fontSize: opts.size ?? 14, textAlign: opts.align ?? "left", padding: opts.padding ?? pad(8, SIDE, 8, SIDE) },
      },
    } as Block);
  }

  // ---------- pieces ----------

  /** A thin primary stripe, then the logo (linked to the website), or the name when there is no logo. */
  header(): string {
    const { logo, websiteUrl, colors } = this.brand;
    const stripe = this.container([], { backgroundColor: colors.primary, padding: pad(3, 0, 3, 0) });
    const mark = logo.url
      ? this.put("logo", {
          type: "Image",
          data: {
            props: {
              url: logo.url,
              alt: logo.alt || "FitMyJob",
              linkHref: websiteUrl,
              width: logo.width,
              contentAlignment: "middle",
            },
            style: { textAlign: "center", padding: pad(28, SIDE, 12, SIDE) },
          },
        } as Block)
      : this.heading(logo.alt || "FitMyJob", { level: "h2", align: "center", padding: pad(28, SIDE, 12, SIDE) });
    return this.container([stripe, mark], { padding: pad(0, 0, 0, 0) });
  }

  /** A band on the primary colour: title, text and an optional accent button. */
  hero(opts: {
    title: string;
    text: string;
    button?: { label: string; url: string };
    background?: string;
    align?: Align;
  }): string {
    const background = opts.background ?? this.brand.colors.primary;
    const ink = readableOn(background, WHITE);
    const align = opts.align ?? "center";
    const children = [
      this.heading(opts.title, { level: "h1", align, color: ink, padding: pad(0, 0, 8, 0) }),
      this.text(opts.text, { color: ink, size: 17, align, padding: pad(0, 0, opts.button ? 20 : 0, 0) }),
    ];
    if (opts.button) {
      children.push(
        this.button(opts.button.label, opts.button.url, { variant: "accent", align, size: "large", padding: pad(0, 0, 0, 0) })
      );
    }
    return this.container(children, { backgroundColor: background, padding: pad(36, 32, 36, 32) });
  }

  /** An inset card: the outer box gives the side margin, the inner one the colour and border. */
  card(
    children: string[],
    opts: { background?: string; border?: string | null; radius?: number; padding?: Padding; margin?: Padding } = {}
  ): string {
    const inner = this.container(children, {
      backgroundColor: opts.background ?? this.brand.colors.canvas,
      ...(opts.border === null ? {} : { borderColor: opts.border ?? tint(this.brand.colors.muted, 0.7) }),
      borderRadius: opts.radius ?? 10,
      padding: opts.padding ?? pad(18, 20, 18, 20),
    });
    return this.container([inner], { padding: opts.margin ?? pad(8, SIDE, 8, SIDE) });
  }

  /**
   * One job: title, "[Company] · [City] · [Salary]", an optional second line (job type,
   * work mode) and View job. The text is Markdown: escape what comes from elsewhere.
   */
  jobCard(job: { title: string; meta: string; url: string; tags?: string }): string {
    return this.card([
      this.text(job.title, { bold: true, size: 17, padding: pad(0, 0, 4, 0) }),
      this.muted(job.tags ? `${job.meta}\n${job.tags}` : job.meta, { padding: pad(0, 0, 12, 0) }),
      this.button("View job", job.url, { size: "small", padding: pad(0, 0, 0, 0) }),
    ]);
  }

  /** Three figures side by side on a soft band. */
  statsRow(stats: Stat[]): string {
    const columns = [0, 1, 2].map((i) => {
      const s = stats[i];
      if (!s) return { childrenIds: [] as string[] };
      return {
        childrenIds: [
          this.heading(s.value, { level: "h2", align: "center", padding: pad(0, 4, 2, 4) }),
          this.muted(s.label, { align: "center", padding: pad(0, 4, 0, 4) }),
        ],
      };
    });
    const row = this.put("columns", {
      type: "ColumnsContainer",
      data: {
        style: { backgroundColor: tint(this.brand.colors.primary, 0.93), padding: pad(20, 12, 20, 12) },
        props: { columnsCount: 3, columnsGap: 8, contentAlignment: "middle", columns },
      },
    } as Block);
    return this.container([row], { padding: pad(8, SIDE, 8, SIDE) });
  }

  /** A quote with the name under it. */
  testimonial(t: { quote: string; name: string; role: string }): string {
    return this.card(
      [
        this.text(`*${t.quote}*`, { size: 17, padding: pad(0, 0, 10, 0) }),
        this.muted(`**${t.name}**, ${t.role}`, { padding: pad(0, 0, 0, 0) }),
      ],
      { background: tint(this.brand.colors.accent, 0.85), border: null }
    );
  }

  /** Numbered rows: a number badge on the left, the title and a line on the right. */
  steps(steps: Step[]): string {
    const { primary } = this.brand.colors;
    const rows = steps.map((s, i) =>
      this.put("columns", {
        type: "ColumnsContainer",
        data: {
          style: { padding: pad(6, 0, 6, 0) },
          props: {
            columnsCount: 2,
            columnsGap: 14,
            contentAlignment: "top",
            fixedWidths: [44, null, null],
            columns: [
              {
                childrenIds: [
                  this.text(String(i + 1), {
                    color: readableOn(primary, WHITE),
                    background: primary,
                    bold: true,
                    size: 18,
                    align: "center",
                    padding: pad(10, 0, 10, 0),
                    markdown: false,
                  }),
                ],
              },
              {
                childrenIds: [this.text(`**${s.title}**\n${s.text}`, { padding: pad(2, 0, 2, 0) })],
              },
              { childrenIds: [] },
            ],
          },
        },
      } as Block)
    );
    return this.container(rows, { padding: pad(8, SIDE, 8, SIDE) });
  }

  /** Two or three features side by side: an icon, a title and a line each. */
  featureColumns(features: Feature[]): string {
    const count = features.length >= 3 ? 3 : 2;
    const columns = [0, 1, 2].map((i) => {
      const f = i < count ? features[i] : undefined;
      if (!f) return { childrenIds: [] as string[] };
      return {
        childrenIds: [
          ...(f.icon ? [this.text(f.icon, { size: 28, align: "center", padding: pad(0, 4, 4, 4) })] : []),
          this.heading(f.title, { level: "h3", align: "center", padding: pad(0, 4, 4, 4) }),
          this.muted(f.text, { align: "center", padding: pad(0, 4, 0, 4) }),
        ],
      };
    });
    return this.put("columns", {
      type: "ColumnsContainer",
      data: {
        style: { padding: pad(12, 16, 12, 16) },
        props: { columnsCount: count, columnsGap: 16, contentAlignment: "top", columns },
      },
    } as Block);
  }

  /** Date, time and place, with Open map and Add to calendar buttons. */
  eventCard(e: EventDetails): string {
    const { primary } = this.brand.colors;
    const buttons: string[] = [];
    if (e.map) buttons.push(this.button("Open map", mapLink(e.place), { size: "small", padding: pad(4, 0, 4, 0) }));
    if (e.calendar) {
      buttons.push(
        this.button("Add to calendar", calendarLink(e.name, e.place), {
          size: "small",
          variant: "soft",
          padding: pad(4, 0, 4, 0),
        })
      );
    }
    const row =
      buttons.length === 2
        ? this.put("columns", {
            type: "ColumnsContainer",
            data: {
              style: { padding: pad(12, 0, 0, 0) },
              props: {
                columnsCount: 2,
                columnsGap: 8,
                contentAlignment: "middle",
                columns: [{ childrenIds: [buttons[0]] }, { childrenIds: [buttons[1]] }, { childrenIds: [] }],
              },
            },
          } as Block)
        : buttons[0] ?? null;
    const children = [
      this.muted("EVENT", { size: 12, padding: pad(0, 0, 4, 0) }),
      this.heading(e.name, { level: "h2", padding: pad(0, 0, 8, 0) }),
      this.text(`📅 **Date:** ${e.date}\n🕙 **Time:** ${e.time}\n📍 **Where:** ${e.place}`, { padding: pad(0, 0, 0, 0) }),
    ];
    if (row) children.push(row);
    return this.card(children, { border: tint(primary, 0.6), radius: 12, padding: pad(20, 22, 20, 22) });
  }

  /** A highlighted offer on the accent colour, with its end date. */
  offerBox(o: { title: string; text: string; until: string }): string {
    const { accent } = this.brand.colors;
    const ink = readableOn(accent, this.brand.colors.text);
    return this.card(
      [
        this.heading(o.title, { level: "h2", align: "center", color: ink, padding: pad(0, 0, 6, 0) }),
        this.text(o.text, { color: ink, align: "center", padding: pad(0, 0, 8, 0) }),
        this.text(o.until, { color: ink, size: 14, align: "center", padding: pad(0, 0, 0, 0) }),
      ],
      { background: accent, border: null, radius: 12, padding: pad(24, 24, 24, 24) }
    );
  }

  /**
   * The social links as one Html block: a centred row of linked icons, or the network's
   * name as a text link when it has no icon. Null when the kit has no social links. The
   * markup is written the way the server's sanitiser writes it back (`<img … />`), so a
   * saved template is exactly what the editor sent.
   */
  socialRow(): string | null {
    const { socials, colors } = this.brand;
    if (!socials.length) return null;
    const link = readableOn(this.canvas, colors.primary);
    const cells: string[] = [];
    socials.forEach((s, i) => {
      const label = SOCIAL_LABELS[s.network] ?? s.network;
      const href = escapeHtml(s.url);
      const prevText = i > 0 && !socials[i - 1].iconUrl;
      if (!s.iconUrl && prevText) cells.push(`<td style="padding:0 2px;color:${colors.muted}">·</td>`);
      cells.push(
        s.iconUrl
          ? `<td style="padding:0 6px"><a href="${href}" target="_blank"><img src="${escapeHtml(s.iconUrl)}" width="32" height="32" alt="${escapeHtml(label)}" style="display:block;border:0;width:32px;height:32px" /></a></td>`
          : `<td style="padding:0 6px"><a href="${href}" target="_blank" style="color:${link};font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></td>`
      );
    });
    return this.put("social", {
      type: "Html",
      data: {
        props: {
          contents: `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr>${cells.join("")}</tr></table>`,
        },
        style: { fontSize: 14, textAlign: "center", padding: pad(4, SIDE, 8, SIDE) },
      },
    } as Block);
  }

  /** "Best wishes," and the brand's sign-off. */
  signOff(opts: { greeting?: string; align?: Align } = {}): string {
    return this.text(`${opts.greeting ?? "Best wishes,"}\n**${this.brand.signOff || "Team FitMyJob"}**`, {
      align: opts.align ?? "left",
      padding: pad(16, SIDE, 16, SIDE),
    });
  }

  /** The end of every branded email: sign-off, a line, the social row and the website. */
  closing(opts: { align?: Align } = {}): string[] {
    const ids = [
      this.signOff(opts),
      this.divider({ padding: pad(8, SIDE, 8, SIDE) }),
      this.socialRow(),
      this.websiteLine(),
    ];
    return ids.filter((id): id is string => !!id);
  }

  /**
   * The website as a quiet link in the brand's colour. An Html block, because a Markdown
   * link in a Text block shows in the email app's default blue.
   */
  websiteLine(): string {
    const url = this.brand.websiteUrl;
    return this.htmlLink(displayHost(url), url, { align: "center", size: 13, padding: pad(4, SIDE, 24, SIDE) });
  }
}
