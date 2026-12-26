// FitMyJob addition (docs/email-marketing-ses 2.10): colour contrast for the Email check.
// No UI code. The maths is the brand kit's (WCAG 2.1, starters/brand.ts); this adds the
// background a block sits on.
import type { TEditorConfiguration } from './documents/editor/core';
import { contrastRatio as brandContrast } from './starters/brand';

/** EmailLayout's defaults when the document leaves them out (EmailLayoutEditor). */
export const DEFAULT_CANVAS = '#FFFFFF';
export const DEFAULT_TEXT = '#262626';

/** `#RGB` or `#RRGGBB` as upper-case `#RRGGBB`; null for anything else. */
export function toHex(color: unknown): string | null {
  if (typeof color !== 'string') return null;
  const c = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(c)) return c.toUpperCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(c)) return `#${[...c.slice(1)].map((d) => d + d).join('')}`.toUpperCase();
  return null;
}

/**
 * WCAG 2.1 contrast ratio of two colours, 1 … 21. NaN when either isn't a hex colour, so
 * a comparison like `ratio < 4.5` is false and nothing is reported.
 */
export function contrastRatio(fg: string, bg: string): number {
  const a = toHex(fg);
  const b = toHex(bg);
  if (!a || !b) return NaN;
  return brandContrast(a, b);
}

/** WCAG's large text: 18 pt (24 px), or 14 pt (about 18.66 px) bold. It needs 3:1, not 4.5:1. */
export function isLargeText(fontSizePx: number, bold: boolean): boolean {
  return fontSizePx >= 24 || (bold && fontSizePx >= 18.66);
}

type Block = TEditorConfiguration[string];

/** The blocks inside `block`: a Container's children, or every Columns column's. */
function childIds(block: Block | undefined): string[] {
  if (!block) return [];
  const data = block.data as Record<string, any> | undefined;
  if (block.type === 'EmailLayout') return data?.childrenIds ?? [];
  if (block.type === 'Container') return data?.props?.childrenIds ?? [];
  if (block.type === 'ColumnsContainer') {
    return ((data?.props?.columns ?? []) as { childrenIds?: string[] }[]).flatMap((c) => c?.childrenIds ?? []);
  }
  return [];
}

const parentCache = new WeakMap<TEditorConfiguration, Map<string, string>>();

/** Child id → parent id, worked out once per document object. */
export function parentsOf(document: TEditorConfiguration): Map<string, string> {
  let parents = parentCache.get(document);
  if (!parents) {
    parents = new Map();
    for (const [id, block] of Object.entries(document)) {
      for (const child of childIds(block)) if (!parents.has(child)) parents.set(child, id);
    }
    parentCache.set(document, parents);
  }
  return parents;
}

/**
 * The colour behind a block: its own background, else the nearest Container's or
 * Columns block's on the way up, else the email's canvas colour.
 */
export function backgroundOf(document: TEditorConfiguration, blockId: string): string {
  const parents = parentsOf(document);
  const seen = new Set<string>();
  let id: string | undefined = blockId;
  while (id && !seen.has(id)) {
    seen.add(id);
    const block: Block | undefined = document[id];
    if (!block) break;
    const data = block.data as Record<string, any> | undefined;
    if (block.type === 'EmailLayout') return toHex(data?.canvasColor) ?? DEFAULT_CANVAS;
    const own = toHex(data?.style?.backgroundColor);
    if (own) return own;
    id = parents.get(id);
  }
  return toHex((document.root?.data as Record<string, any> | undefined)?.canvasColor) ?? DEFAULT_CANVAS;
}

/** The email's text colour (the layout's), for blocks that don't set their own. */
export function layoutTextColor(document: TEditorConfiguration): string {
  return toHex((document.root?.data as Record<string, any> | undefined)?.textColor) ?? DEFAULT_TEXT;
}
