// FitMyJob addition (docs/email-marketing-ses 2.9): a drop place between two blocks (or in
// an empty list), laid over an add-block spot. It is 24 px tall and takes no clicks, so the
// spot's + button still works; while a block is dragged over it, a 2 px line shows where the
// block will go.
import React from 'react';

import { useDroppable } from '@dnd-kit/core';

import type { BlockPlace } from '../documents/editor/blockOps';

import { slotTakesDrop, useDragState } from './dragState';

type Props = BlockPlace & {
  /** An empty list: the slot covers the whole placeholder. */
  fill?: boolean;
};

export default function DropSlot({ parentId, columnIndex, index, fill }: Props) {
  const drag = useDragState();
  const place: BlockPlace = { parentId, columnIndex, index };
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${parentId}:${columnIndex ?? 0}:${index}`,
    data: place,
    disabled: !slotTakesDrop(drag, place),
  });

  return (
    <div
      ref={setNodeRef}
      data-drop-slot={`${parentId}:${columnIndex ?? 0}:${index}`}
      data-over={isOver ? 'true' : undefined}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: fill ? 0 : -12,
        height: fill ? '100%' : 24,
        pointerEvents: 'none',
        zIndex: 2,
      }}
    >
      {isOver && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(50% - 1px)',
            height: 2,
            background: '#0079CC',
            boxShadow: '0 0 0 1px rgba(255,255,255,0.9)',
          }}
        />
      )}
    </div>
  );
}
