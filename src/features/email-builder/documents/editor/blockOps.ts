// FitMyJob addition (docs/email-marketing-ses 2.9): what the block menu, drag-and-drop and
// the shortcuts do to a document, taken out of upstream's TuneMenu. Pure: each takes a
// document and gives a new one (or the same object when nothing changes), so a refused
// move never makes an undo step.
import cloneDocumentBlock from '../blocks/helpers/cloneDocumentBlock';

import type { TEditorBlock, TEditorConfiguration } from './core';
import { descendantIds } from './fragments';

type TColumn = { childrenIds?: string[] | null };

/** A place among a parent's children: the layout, a Container, or a column of a Columns block. */
export type BlockPlace = {
  parentId: string;
  /** For a Columns block: 0, 1 or 2. */
  columnIndex?: 0 | 1 | 2;
  index: number;
};

const columnsOf = (block: TEditorBlock): TColumn[] =>
  ((block.data as { props?: { columns?: unknown } }).props?.columns as TColumn[] | undefined) ?? [];

/** The children of one list: the layout's, a Container's, or one column's. */
function listOf(block: TEditorBlock | undefined, columnIndex?: number): string[] | null {
  if (!block) return null;
  switch (block.type) {
    case 'EmailLayout':
      return block.data.childrenIds ?? [];
    case 'Container':
      return block.data.props?.childrenIds ?? [];
    case 'ColumnsContainer':
      return columnsOf(block)[columnIndex ?? 0]?.childrenIds ?? [];
    default:
      return null;
  }
}

/** The block with one of its lists replaced. */
function withList(block: TEditorBlock, ids: string[], columnIndex?: number): TEditorBlock {
  switch (block.type) {
    case 'EmailLayout':
      return { ...block, data: { ...block.data, childrenIds: ids } };
    case 'Container':
      return { ...block, data: { ...block.data, props: { ...block.data.props, childrenIds: ids } } };
    case 'ColumnsContainer': {
      const columns = [0, 1, 2].map((i) => ({ childrenIds: [...(columnsOf(block)[i]?.childrenIds ?? [])] }));
      columns[columnIndex ?? 0] = { childrenIds: ids };
      return { ...block, data: { ...block.data, props: { ...block.data.props, columns } } } as TEditorBlock;
    }
    default:
      return block;
  }
}

/** Where the block sits: its parent, the column (in a Columns block) and its position. */
export function findParent(document: TEditorConfiguration, blockId: string): BlockPlace | null {
  for (const [id, block] of Object.entries(document)) {
    if (id === blockId || !block) continue;
    if (block.type === 'ColumnsContainer') {
      const columns = columnsOf(block);
      for (let c = 0; c < columns.length; c++) {
        const index = columns[c]?.childrenIds?.indexOf(blockId) ?? -1;
        if (index >= 0) return { parentId: id, columnIndex: c as 0 | 1 | 2, index };
      }
      continue;
    }
    const index = listOf(block)?.indexOf(blockId) ?? -1;
    if (index >= 0) return { parentId: id, index };
  }
  return null;
}

/** One place up or down in its own list; the same document at either end. */
function shift(document: TEditorConfiguration, blockId: string, by: -1 | 1): TEditorConfiguration {
  const place = findParent(document, blockId);
  if (!place) return document;
  const parent = document[place.parentId];
  const ids = [...(listOf(parent, place.columnIndex) ?? [])];
  const to = place.index + by;
  if (to < 0 || to >= ids.length) return document;
  [ids[place.index], ids[to]] = [ids[to], ids[place.index]];
  return { ...document, [place.parentId]: withList(parent, ids, place.columnIndex) };
}

export const moveUp = (document: TEditorConfiguration, blockId: string) => shift(document, blockId, -1);
export const moveDown = (document: TEditorConfiguration, blockId: string) => shift(document, blockId, 1);

/** A copy of the block (and everything in it) with fresh ids, right after it. */
export function duplicateBlock(
  document: TEditorConfiguration,
  blockId: string
): { document: TEditorConfiguration; blockId: string } | null {
  const place = findParent(document, blockId);
  if (!place || blockId === 'root') return null;
  const { document: cloned, blockId: copyId } = cloneDocumentBlock(document, blockId);
  const parent = cloned[place.parentId];
  const ids = [...(listOf(parent, place.columnIndex) ?? [])];
  ids.splice(place.index + 1, 0, copyId);
  return { document: { ...cloned, [place.parentId]: withList(parent, ids, place.columnIndex) }, blockId: copyId };
}

/** The block and everything inside it go; upstream left the inner blocks behind, unused. */
export function removeBlock(document: TEditorConfiguration, blockId: string): TEditorConfiguration {
  if (blockId === 'root' || !document[blockId]) return document;
  const next: TEditorConfiguration = { ...document };
  const place = findParent(document, blockId);
  if (place) {
    const parent = document[place.parentId];
    const ids = (listOf(parent, place.columnIndex) ?? []).filter((id) => id !== blockId);
    next[place.parentId] = withList(parent, ids, place.columnIndex);
  }
  for (const id of descendantIds(document, blockId)) delete next[id];
  return next;
}

/**
 * Moves the block to `target`, whose index counts the target list as it is now (a drop
 * place between two blocks). Refused, with the same document back, for the root, a
 * target that isn't a list, a target inside the block itself, or a move to where it is.
 */
export function moveBlock(document: TEditorConfiguration, blockId: string, target: BlockPlace): TEditorConfiguration {
  if (blockId === 'root' || !document[blockId]) return document;
  const parent = document[target.parentId];
  if (!listOf(parent, target.columnIndex)) return document;
  if (descendantIds(document, blockId).includes(target.parentId)) return document;
  const from = findParent(document, blockId);
  if (!from) return document;

  const sameList = from.parentId === target.parentId && (from.columnIndex ?? 0) === (target.columnIndex ?? 0);
  let index = target.index;
  if (sameList) {
    // Taking the block out first moves every later place up by one.
    if (index > from.index) index -= 1;
    if (index === from.index) return document;
  }

  const next: TEditorConfiguration = { ...document };
  const oldParent = document[from.parentId];
  next[from.parentId] = withList(
    oldParent,
    (listOf(oldParent, from.columnIndex) ?? []).filter((id) => id !== blockId),
    from.columnIndex
  );
  const newParent = next[target.parentId];
  const ids = [...(listOf(newParent, target.columnIndex) ?? [])];
  ids.splice(Math.max(0, Math.min(index, ids.length)), 0, blockId);
  next[target.parentId] = withList(newParent, ids, target.columnIndex);
  return next;
}
