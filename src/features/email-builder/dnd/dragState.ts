// FitMyJob addition (docs/email-marketing-ses 2.9): what is being dragged, for the drop
// slots (which turn themselves off inside the dragged block) and the block wrappers (which
// dim it). It changes only when a drag starts or ends, so nothing re-renders as it moves.
import { createContext, useContext } from 'react';

import type { BlockPlace } from '../documents/editor/blockOps';

export type DragState = {
  /** The block being dragged; null when nothing is. */
  blockId: string | null;
  /** Where it was when the drag started. */
  from: BlockPlace | null;
  /** The block and every block inside it: no slot of theirs takes the drop. */
  blocked: ReadonlySet<string>;
};

export const IDLE: DragState = { blockId: null, from: null, blocked: new Set() };

export const DragStateContext = createContext<DragState>(IDLE);

export function useDragState(): DragState {
  return useContext(DragStateContext);
}

/** A slot that would take the drop: not inside the dragged block, and not where it already is. */
export function slotTakesDrop(drag: DragState, slot: BlockPlace): boolean {
  if (!drag.blockId) return false;
  if (drag.blocked.has(slot.parentId)) return false;
  const { from } = drag;
  if (from && from.parentId === slot.parentId && (from.columnIndex ?? 0) === (slot.columnIndex ?? 0)) {
    return slot.index !== from.index && slot.index !== from.index + 1;
  }
  return true;
}

export const dragIdOf = (blockId: string) => `block:${blockId}`;
