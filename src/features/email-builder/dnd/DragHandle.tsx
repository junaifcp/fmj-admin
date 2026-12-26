// FitMyJob addition (docs/email-marketing-ses 2.9): the ⋮⋮ handle a block is dragged by.
// It sits at the top of the block menu on the selected block, and on its own on the block
// under the mouse. touch-action: none lets a finger drag it on a phone.
import React from 'react';

import { useDraggable } from '@dnd-kit/core';
import { DragIndicatorOutlined } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';

import { dragIdOf } from './dragState';

type Props = {
  blockId: string;
};

export default function DragHandle({ blockId }: Props) {
  const { setNodeRef, attributes, listeners } = useDraggable({ id: dragIdOf(blockId), data: { blockId } });

  return (
    <Tooltip title="Drag to move" placement="left-start">
      <IconButton
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        aria-label="Drag to move"
        aria-roledescription="drag handle"
        data-testid="drag-handle"
        data-block-id={blockId}
        sx={{ color: 'text.primary', cursor: 'grab', touchAction: 'none', '&:active': { cursor: 'grabbing' } }}
      >
        <DragIndicatorOutlined fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
