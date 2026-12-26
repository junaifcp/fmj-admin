// FitMyJob addition (docs/email-marketing-ses 2.9): drag-and-drop on the canvas. A block's
// handle (DragHandle) is the draggable; the drop places are the DropSlots at every add-block
// spot. A drop calls moveBlock (blockOps.ts), which refuses the root and any place inside
// the block itself, so the document is always one undo step from where it was.
import React, { useMemo, useState } from 'react';

import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { DragIndicatorOutlined } from '@mui/icons-material';
import { Paper, Stack, Typography } from '@mui/material';

import { type BlockPlace, findParent, moveBlock } from '../documents/editor/blockOps';
import { useEditorActions } from '../documents/editor/EditorContext';
import { descendantIds } from '../documents/editor/fragments';

import { type DragState, DragStateContext, IDLE } from './dragState';

const BLOCK_NAMES: Record<string, string> = {
  Avatar: 'Avatar',
  Button: 'Button',
  ColumnsContainer: 'Columns',
  Container: 'Container',
  Divider: 'Divider',
  Heading: 'Heading',
  Html: 'HTML',
  Image: 'Image',
  Spacer: 'Spacer',
  Text: 'Text',
};

/** How far from the pointer (px, up or down) a slot still takes the drop when none is under it. */
const NEAR = 48;

/**
 * Only the editor's own scroll boxes scroll while dragging, near their top or bottom tenth:
 * the admin page around the editor stays put, so a slot near the bottom stays under the pointer.
 */
const AUTO_SCROLL = {
  threshold: { x: 0, y: 0.1 },
  canScroll: (element: Element) => !!element.closest('.fmj-email-builder'),
};

/** The pointer is over the dragged block itself: a drop there changes nothing. */
function overDraggedBlock(blockId: unknown, x: number, y: number): boolean {
  if (typeof blockId !== 'string') return false;
  const el = document.querySelector(`div[data-block-id="${CSS.escape(blockId)}"]`);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

/**
 * The slot under the pointer; else the nearest one above or below it, across the pointer's
 * x, within NEAR px; nothing over the dragged block itself (its own slots are off). With
 * the keyboard (no pointer) the slot nearest the moved handle.
 */
const collision: CollisionDetection = (args) => {
  const pointer = args.pointerCoordinates;
  if (!pointer) return closestCenter(args);
  const under = pointerWithin(args);
  if (under.length > 0) return under;
  if (overDraggedBlock(args.active.data.current?.blockId, pointer.x, pointer.y)) return [];
  let best: { container: (typeof args.droppableContainers)[number]; distance: number } | null = null;
  for (const container of args.droppableContainers) {
    const rect = args.droppableRects.get(container.id);
    if (!rect || pointer.x < rect.left || pointer.x > rect.right) continue;
    const distance = Math.abs(pointer.y - (rect.top + rect.height / 2));
    if (distance <= NEAR && (!best || distance < best.distance)) best = { container, distance };
  }
  if (!best) return [];
  return [{ id: best.container.id, data: { droppableContainer: best.container, value: best.distance } }];
};

type Props = {
  children: React.ReactNode;
};

export default function EditorDndProvider({ children }: Props) {
  const { getDocument, replaceDocument } = useEditorActions();
  const [drag, setDrag] = useState<DragState>(IDLE);

  const sensors = useSensors(
    // A few pixels of movement first, so a click on the handle stays a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    const blockId = (active.data.current as { blockId?: string } | undefined)?.blockId;
    if (!blockId) return;
    const document = getDocument();
    setDrag({
      blockId,
      from: findParent(document, blockId),
      blocked: new Set([blockId, ...descendantIds(document, blockId)]),
    });
  };

  const onDragEnd = ({ over }: DragEndEvent) => {
    const blockId = drag.blockId;
    setDrag(IDLE);
    const target = over?.data.current as BlockPlace | undefined;
    if (!blockId || !target) return;
    const document = getDocument();
    const next = moveBlock(document, blockId, target);
    if (next !== document) replaceDocument(next, blockId);
  };

  const name = useMemo(() => {
    if (!drag.blockId) return '';
    const type = getDocument()[drag.blockId]?.type ?? '';
    return BLOCK_NAMES[type] ?? type;
  }, [drag.blockId, getDocument]);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      autoScroll={AUTO_SCROLL}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(IDLE)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'To move this block, press Space or Enter, use the arrow keys, then press Space or Enter to drop it. ' +
            'Escape cancels.',
        },
      }}
    >
      <DragStateContext.Provider value={drag}>{children}</DragStateContext.Provider>
      <DragOverlay dropAnimation={null}>
        {drag.blockId ? (
          <Paper
            elevation={6}
            data-testid="drag-overlay"
            sx={{ display: 'inline-flex', px: 1.5, py: 0.75, borderRadius: 2, cursor: 'grabbing', whiteSpace: 'nowrap' }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              <DragIndicatorOutlined fontSize="small" sx={{ color: 'text.secondary' }} />
              <Typography variant="body2" fontWeight={600}>
                {name}
              </Typography>
            </Stack>
          </Paper>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
