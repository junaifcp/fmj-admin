import React, { CSSProperties } from 'react';

import { Box, Paper } from '@mui/material';

import DragHandle from '../../../../dnd/DragHandle';
import { useDragState } from '../../../../dnd/dragState';
import { useCurrentBlockId } from '../../../editor/EditorBlock';
import { useEditorActions, useIsHovered, useSelectedBlockId } from '../../../editor/EditorContext';

import TuneMenu from './TuneMenu';
import { HOVER_HANDLE_SX } from './tuneMenuSx';

type TEditorBlockWrapperProps = {
  children: JSX.Element;
};

// FitMyJob change (docs/email-marketing-ses 2.9): the hover outline and the drag handle
// follow the innermost block under the mouse (upstream outlined every block around it too).
// The selected block's handle is in its menu; another block shows a handle of its own while
// hovered, and keeps it while it is dragged.
export default function EditorBlockWrapper({ children }: TEditorBlockWrapperProps) {
  const selectedBlockId = useSelectedBlockId();
  const { setSelectedBlockId, setHoveredBlockId } = useEditorActions();
  const blockId = useCurrentBlockId();
  const hovered = useIsHovered(blockId);
  const drag = useDragState();
  const selected = selectedBlockId === blockId;
  const dragged = drag.blockId === blockId;

  let outline: CSSProperties['outline'];
  if (selected) {
    outline = '2px solid rgba(0,121,204, 1)';
  } else if (hovered && !drag.blockId) {
    outline = '2px solid rgba(0,121,204, 0.3)';
  }

  const showHandle = !selected && (drag.blockId ? dragged : hovered);

  return (
    <Box
      sx={{
        position: 'relative',
        maxWidth: '100%',
        outlineOffset: '-1px',
        outline,
        opacity: dragged ? 0.4 : undefined,
      }}
      data-block-id={blockId}
      onMouseOver={(ev) => {
        ev.stopPropagation();
        setHoveredBlockId(blockId);
      }}
      onMouseLeave={() => {
        setHoveredBlockId(null);
      }}
      onClick={(ev) => {
        setSelectedBlockId(blockId);
        ev.stopPropagation();
        ev.preventDefault();
      }}
    >
      {selected && <TuneMenu blockId={blockId} />}
      {showHandle && (
        <Box sx={HOVER_HANDLE_SX} data-testid="hover-handle">
          <Paper sx={{ borderRadius: 64, px: 0.5, py: 0.25 }}>
            <DragHandle blockId={blockId} />
          </Paper>
        </Box>
      )}
      {children}
    </Box>
  );
}
