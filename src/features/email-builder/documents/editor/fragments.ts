// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): a fragment is a few blocks
// under one Container or Columns block (a section, a set of job cards). These helpers copy
// one into a document with fresh ids, and copy a block out of one. Pure, no React.
import type { TEditorBlock, TEditorConfiguration } from './core';

/** A block and everything inside it: the shape of a saved section (api-contract 1.8). */
export type DocumentFragment = {
  rootId: string;
  blocks: TEditorConfiguration;
};

/** Where a fragment goes: a parent, a column for a Columns block, and the position. */
export type FragmentTarget = {
  parentId: string;
  columnIndex?: 0 | 1 | 2;
  index: number;
};

type TColumn = { childrenIds?: string[] | null };
const EMPTY_COLUMNS: TColumn[] = [{ childrenIds: [] }, { childrenIds: [] }, { childrenIds: [] }];

let sequence = 0;

/**
 * `block-<time>-<random>`. Upstream's `block-${Date.now()}` repeats when several blocks
 * go in during the same millisecond; the counter and the random part keep them apart.
 */
export function newBlockId(): string {
  sequence = (sequence + 1) % 1_679_616;
  const random = Math.floor(Math.random() * 1_679_616).toString(36);
  return `block-${Date.now()}-${sequence.toString(36)}${random}`;
}

/** The ids a block holds: a Container's children, every column of a Columns block, the layout's. */
export function childIdsOf(block: TEditorBlock | undefined): string[] {
  if (!block) return [];
  switch (block.type) {
    case 'EmailLayout':
      return block.data.childrenIds ?? [];
    case 'Container':
      return block.data.props?.childrenIds ?? [];
    case 'ColumnsContainer':
      return ((block.data.props?.columns as TColumn[] | undefined) ?? []).flatMap((c) => c?.childrenIds ?? []);
    default:
      return [];
  }
}

/** The block and everything under it, in visit order. A loop or a missing block is skipped. */
export function descendantIds(document: TEditorConfiguration, rootId: string): string[] {
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id) || !document[id]) return;
    seen.add(id);
    for (const child of childIdsOf(document[id])) visit(child);
  };
  visit(rootId);
  return [...seen];
}

/** A copy of the block and everything inside it, ids unchanged (Save as section). */
export function extractFragment(document: TEditorConfiguration, rootId: string): DocumentFragment {
  const blocks: TEditorConfiguration = {};
  for (const id of descendantIds(document, rootId)) blocks[id] = structuredClone(document[id]);
  return { rootId, blocks };
}

function withChildren(block: TEditorBlock, rename: (id: string) => string): TEditorBlock {
  const copy = structuredClone(block);
  switch (copy.type) {
    case 'Container':
      if (copy.data.props?.childrenIds) {
        copy.data.props.childrenIds = copy.data.props.childrenIds.map(rename);
      }
      return copy;
    case 'ColumnsContainer': {
      const columns = copy.data.props?.columns as TColumn[] | undefined;
      if (copy.data.props && columns) {
        (copy.data.props as { columns?: unknown }).columns = columns.map((c) => ({
          childrenIds: (c?.childrenIds ?? []).map(rename),
        }));
      }
      return copy;
    }
    default:
      return copy;
  }
}

function insertAt(ids: string[] | null | undefined, index: number, id: string): string[] {
  const next = [...(ids ?? [])];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, id);
  return next;
}

/**
 * Copies the fragment's blocks (those reachable from its root) into the document with
 * fresh ids, rewriting `childrenIds` and `columns`, and puts the new root at the target.
 * The document passed in is not changed. Throws when the parent can't hold blocks.
 */
export function insertFragment(
  document: TEditorConfiguration,
  fragment: DocumentFragment,
  target: FragmentTarget
): { document: TEditorConfiguration; rootId: string } {
  const parent = document[target.parentId];
  if (!parent || !['EmailLayout', 'Container', 'ColumnsContainer'].includes(parent.type)) {
    throw new Error(`Block ${target.parentId} can't hold other blocks.`);
  }
  const ids = descendantIds(fragment.blocks, fragment.rootId);
  if (!ids.length) throw new Error('The section is empty.');

  const taken = new Set(Object.keys(document));
  const renamed = new Map<string, string>();
  for (const id of ids) {
    let fresh = newBlockId();
    while (taken.has(fresh)) fresh = newBlockId();
    taken.add(fresh);
    renamed.set(id, fresh);
  }
  // A child the fragment doesn't hold is dropped rather than left pointing nowhere.
  const rename = (id: string) => renamed.get(id) ?? '';
  const next: TEditorConfiguration = { ...document };
  for (const id of ids) {
    const copy = withChildren(fragment.blocks[id], rename);
    if (copy.type === 'Container' && copy.data.props?.childrenIds) {
      copy.data.props.childrenIds = copy.data.props.childrenIds.filter(Boolean);
    }
    if (copy.type === 'ColumnsContainer' && copy.data.props?.columns) {
      (copy.data.props as { columns?: unknown }).columns = (copy.data.props.columns as TColumn[]).map((c) => ({
        childrenIds: (c.childrenIds ?? []).filter(Boolean),
      }));
    }
    next[renamed.get(id) as string] = copy;
  }

  const rootId = renamed.get(fragment.rootId) as string;
  switch (parent.type) {
    case 'EmailLayout':
      next[target.parentId] = {
        ...parent,
        data: { ...parent.data, childrenIds: insertAt(parent.data.childrenIds, target.index, rootId) },
      };
      break;
    case 'Container':
      next[target.parentId] = {
        ...parent,
        data: {
          ...parent.data,
          props: { ...parent.data.props, childrenIds: insertAt(parent.data.props?.childrenIds, target.index, rootId) },
        },
      };
      break;
    case 'ColumnsContainer': {
      const columns = ((parent.data.props?.columns as TColumn[] | undefined) ?? EMPTY_COLUMNS).map((c) => ({
        childrenIds: [...(c?.childrenIds ?? [])],
      }));
      while (columns.length < 3) columns.push({ childrenIds: [] });
      const column = target.columnIndex ?? 0;
      columns[column] = { childrenIds: insertAt(columns[column].childrenIds, target.index, rootId) };
      next[target.parentId] = {
        ...parent,
        data: { ...parent.data, props: { ...parent.data.props, columns } },
      } as TEditorBlock;
      break;
    }
  }
  return { document: next, rootId };
}
