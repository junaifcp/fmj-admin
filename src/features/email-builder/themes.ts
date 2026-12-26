// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): "Style the whole email".
// A theme is a set of colours; applyTheme() is a pure walk that sets them by block type
// and role. Nothing but colours, the font and the button style change, and nothing is
// saved until Save. Html blocks (the social row, links) keep their own colours.
import type { TEditorBlock, TEditorConfiguration } from './documents/editor/core';
import { childIdsOf } from './documents/editor/fragments';
import { type BrandButtonStyle, type BrandKitFields, luminance, readableOn, tint } from './starters/brand';

type Ink = { background: string; text: string };

export type EmailTheme = {
  key: string;
  label: string;
  backdrop: string;
  canvas: string;
  text: string;
  muted: string;
  heading: string;
  /** A coloured top-level band (a hero), and what is written on it. */
  band: string;
  bandText: string;
  /** A thin empty Container (the header stripe, a rule under a band). */
  stripe: string;
  /** A pale box: cards, stats rows, quotes. */
  card: string;
  /** A strong box inside the email (an offer box). */
  highlight: string;
  divider: string;
  button: Ink;
  /** A button on a band. */
  bandButton: Ink;
  buttonStyle?: BrandButtonStyle;
  fontFamily?: string | null;
};

const WHITE = '#FFFFFF';

/** The brand kit as a theme: what Apply brand uses. */
export function themeFromBrand(brand: BrandKitFields): EmailTheme {
  const { primary, accent, text, muted, backdrop, canvas } = brand.colors;
  return {
    key: 'brand',
    label: 'Brand',
    backdrop,
    canvas,
    text,
    muted,
    heading: readableOn(canvas, primary, 3),
    band: primary,
    bandText: readableOn(primary, WHITE),
    stripe: primary,
    card: tint(primary, 0.94),
    highlight: accent,
    divider: tint(muted, 0.75),
    button: { background: primary, text: readableOn(primary, WHITE) },
    bandButton: { background: accent, text: readableOn(accent, primary) },
    buttonStyle: brand.buttonStyle,
    fontFamily: brand.fontFamily,
  };
}

function light(brand: BrandKitFields): EmailTheme {
  const { primary, accent } = brand.colors;
  const band = tint(primary, 0.9);
  return {
    key: 'light',
    label: 'Light',
    backdrop: WHITE,
    canvas: WHITE,
    text: '#1F2937',
    muted: '#6B7280',
    heading: readableOn(WHITE, primary, 3),
    band,
    bandText: readableOn(band, primary),
    stripe: primary,
    card: '#F8FAFC',
    highlight: tint(accent, 0.5),
    divider: '#E5E7EB',
    button: { background: primary, text: readableOn(primary, WHITE) },
    bandButton: { background: primary, text: readableOn(primary, WHITE) },
  };
}

function bold(brand: BrandKitFields): EmailTheme {
  const { primary, accent, text, muted } = brand.colors;
  return {
    key: 'bold',
    label: 'Bold colour',
    backdrop: primary,
    canvas: WHITE,
    text,
    muted,
    heading: readableOn(WHITE, primary, 3),
    band: accent,
    bandText: readableOn(accent, text),
    stripe: accent,
    card: tint(accent, 0.85),
    highlight: primary,
    divider: tint(primary, 0.8),
    button: { background: accent, text: readableOn(accent, text) },
    bandButton: { background: primary, text: readableOn(primary, WHITE) },
  };
}

function darkHeader(brand: BrandKitFields): EmailTheme {
  const dark = '#0F172A';
  const { accent } = brand.colors;
  return {
    key: 'dark_header',
    label: 'Dark header',
    backdrop: '#E2E8F0',
    canvas: WHITE,
    text: dark,
    muted: '#475569',
    heading: dark,
    band: dark,
    bandText: WHITE,
    stripe: dark,
    card: '#F1F5F9',
    highlight: accent,
    divider: '#CBD5E1',
    button: { background: dark, text: WHITE },
    bandButton: { background: accent, text: readableOn(accent, dark) },
  };
}

function festive(): EmailTheme {
  return {
    key: 'festive',
    label: 'Festive',
    backdrop: '#FFF7E6',
    canvas: WHITE,
    text: '#1F2937',
    muted: '#6B7280',
    heading: '#9A3412',
    band: '#B91C1C',
    bandText: WHITE,
    stripe: '#F59E0B',
    card: '#FFF1D6',
    highlight: '#F59E0B',
    divider: '#F5D0A9',
    button: { background: '#B91C1C', text: WHITE },
    bandButton: { background: '#F59E0B', text: '#1F2937' },
    buttonStyle: 'pill',
  };
}

/** The themes in the Styles panel, in order. Brand comes from the kit; the others use its colours too. */
export const THEMES: { key: string; label: string; make: (brand: BrandKitFields) => EmailTheme }[] = [
  { key: 'brand', label: 'Brand', make: themeFromBrand },
  { key: 'light', label: 'Light', make: light },
  { key: 'bold', label: 'Bold colour', make: bold },
  { key: 'dark_header', label: 'Dark header', make: darkHeader },
  { key: 'festive', label: 'Festive', make: festive },
];

/** Three colours that show what a theme looks like: its band, its buttons and its backdrop. */
export const themeSwatch = (t: EmailTheme): [string, string, string] => [t.band, t.button.background, t.backdrop];

// ---------- the walk ----------

/** A pale fill reads as a card; a strong one as a band or a highlight. */
const isPale = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) && luminance(hex) >= 0.7;

type Surface = {
  background: string;
  /** The text colour on a band or highlight; null on the canvas or a card. */
  ink: string | null;
  onBand: boolean;
};

const sameColor = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

/**
 * The document in the theme's colours. By block:
 * - the layout: backdrop, canvas, text colour and (when the theme has one) the font;
 * - a Container or Columns block with a fill: an empty one is a stripe; a pale one a card;
 *   a strong top-level one a band (a first-block hero keeps that role); a strong one
 *   inside the email a highlight. Their text follows: band text on a band, readable
 *   text on a highlight. A border becomes the divider colour;
 * - Headings, Text (body or muted, by whether it had the layout's text colour), a Text
 *   with its own fill (a step number) as a button, Buttons (band buttons on a band),
 *   Dividers.
 * Html, Image, Avatar and Spacer blocks are left as they are.
 */
export function applyTheme(document: TEditorConfiguration, theme: EmailTheme): TEditorConfiguration {
  const root = document.root;
  if (!root || root.type !== 'EmailLayout') return document;
  const next: TEditorConfiguration = { ...document };
  const oldText = root.data.textColor;
  next.root = {
    ...root,
    data: {
      ...root.data,
      backdropColor: theme.backdrop,
      canvasColor: theme.canvas,
      textColor: theme.text,
      ...(theme.fontFamily ? { fontFamily: theme.fontFamily as typeof root.data.fontFamily } : {}),
    },
  };

  const seen = new Set<string>();
  const canvas: Surface = { background: theme.canvas, ink: null, onBand: false };

  const visit = (id: string, surface: Surface, topLevel: boolean) => {
    if (seen.has(id) || !document[id]) return;
    seen.add(id);
    const block = structuredClone(document[id]) as TEditorBlock;
    let inner = surface;

    switch (block.type) {
      case 'Container':
      case 'ColumnsContainer': {
        const style = (block.data.style ?? {}) as Record<string, unknown>;
        const fill = style.backgroundColor;
        if (typeof fill === 'string' && fill) {
          const empty = childIdsOf(block).length === 0;
          if (empty) {
            style.backgroundColor = theme.stripe;
          } else if (isPale(fill)) {
            style.backgroundColor = theme.card;
            inner = { background: theme.card, ink: null, onBand: false };
          } else if (topLevel) {
            style.backgroundColor = theme.band;
            inner = { background: theme.band, ink: theme.bandText, onBand: true };
          } else {
            style.backgroundColor = theme.highlight;
            inner = { background: theme.highlight, ink: readableOn(theme.highlight, theme.text), onBand: false };
          }
        }
        if (typeof style.borderColor === 'string' && style.borderColor) style.borderColor = theme.divider;
        (block.data as { style?: unknown }).style = style;
        break;
      }
      case 'Heading': {
        const style = { ...(block.data.style ?? {}) };
        style.color = surface.ink ?? readableOn(surface.background, theme.heading, 3);
        block.data.style = style;
        break;
      }
      case 'Text': {
        const style = { ...(block.data.style ?? {}) };
        if (style.backgroundColor) {
          // A label on its own fill (a step number): styled like a button.
          style.backgroundColor = theme.button.background;
          style.color = theme.button.text;
        } else if (surface.ink) {
          style.color = surface.ink;
        } else {
          const muted = !!style.color && !sameColor(style.color, oldText);
          style.color = muted
            ? readableOn(surface.background, theme.muted, 3)
            : readableOn(surface.background, theme.text);
        }
        block.data.style = style;
        break;
      }
      case 'Button': {
        const ink = surface.onBand ? theme.bandButton : theme.button;
        block.data.props = {
          ...block.data.props,
          buttonBackgroundColor: ink.background,
          buttonTextColor: ink.text,
          ...(theme.buttonStyle ? { buttonStyle: theme.buttonStyle } : {}),
        };
        if (block.data.style?.backgroundColor) {
          block.data.style = { ...block.data.style, backgroundColor: surface.background };
        }
        break;
      }
      case 'Divider':
        block.data.props = { ...block.data.props, lineColor: theme.divider };
        break;
      default:
        break;
    }

    next[id] = block;
    for (const child of childIdsOf(block)) visit(child, inner, false);
  };

  for (const id of root.data.childrenIds ?? []) visit(id, canvas, true);
  return next;
}

/** The first Image inside the email's first block (the logo of a header), if any. */
function firstLogoId(document: TEditorConfiguration): string | null {
  const first = document.root?.type === 'EmailLayout' ? document.root.data.childrenIds?.[0] : undefined;
  if (!first) return null;
  const stack = [first];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.shift() as string;
    if (seen.has(id) || !document[id]) continue;
    seen.add(id);
    if (document[id].type === 'Image') return id;
    stack.unshift(...childIdsOf(document[id]));
  }
  return null;
}

/** Apply brand: the kit's theme, and the kit's logo (link and alt text) in the first block. */
export function applyBrand(document: TEditorConfiguration, brand: BrandKitFields): TEditorConfiguration {
  const next = applyTheme(document, themeFromBrand(brand));
  const logoId = brand.logo.url ? firstLogoId(next) : null;
  if (logoId) {
    const logo = next[logoId];
    if (logo.type === 'Image') {
      next[logoId] = {
        ...logo,
        data: { ...logo.data, props: { ...logo.data.props, url: brand.logo.url, alt: brand.logo.alt || 'FitMyJob' } },
      };
    }
  }
  return next;
}
