// FitMyJob addition (docs/email-marketing-ses 2.8): the colour picker's swatch rows, in
// place of upstream's generic DEFAULT_PRESET_COLORS: the brand kit's colours, the colours
// already in this email (most used first), then neutrals. Pure, no React.
import type { TEditorConfiguration } from './documents/editor/core';
import { BRAND_COLOR_KEYS, type BrandKitFields, HEX_COLOR } from './starters/brand';

export const NEUTRALS = ['#FFFFFF', '#F5F5F5', '#E5E5E5', '#A3A3A3', '#525252', '#111827'];

export const MAX_DOCUMENT_COLORS = 10;

const norm = (hex: string) => hex.toUpperCase();

/** The kit's six colours, without repeats. */
export function brandColors(brand: BrandKitFields): string[] {
  const out: string[] = [];
  for (const key of BRAND_COLOR_KEYS) {
    const c = brand.colors[key];
    if (typeof c === 'string' && HEX_COLOR.test(c) && !out.includes(norm(c))) out.push(norm(c));
  }
  return out;
}

/**
 * Every `#RRGGBB` set on a block (style, props, and the layout's own colours), most used
 * first; a tie keeps the order they were first seen.
 */
export function documentColors(document: TEditorConfiguration, limit = MAX_DOCUMENT_COLORS): string[] {
  const counts = new Map<string, number>();
  const count = (value: unknown) => {
    if (typeof value === 'string' && HEX_COLOR.test(value)) {
      const c = norm(value);
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  };
  const countAll = (obj: unknown) => {
    if (obj && typeof obj === 'object') for (const v of Object.values(obj)) count(v);
  };
  for (const block of Object.values(document)) {
    const data = block?.data as { style?: unknown; props?: unknown } | undefined;
    if (!data) continue;
    if (block.type === 'EmailLayout') countAll(data);
    countAll(data.style);
    countAll(data.props);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([c]) => c);
}
