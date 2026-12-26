import React, { useState } from 'react';

import {
  ArrowDownwardOutlined,
  ArrowUpwardOutlined,
  BookmarkAddOutlined,
  ContentCopyOutlined,
  DeleteOutlined,
} from '@mui/icons-material';
import { IconButton, Paper, Snackbar, Stack, Tooltip } from '@mui/material';

import DragHandle from '../../../../dnd/DragHandle';
import { useEditorServices } from '../../../../EditorServices';
import { duplicateBlock, moveDown, moveUp, removeBlock } from '../../../editor/blockOps';
import { useDocument, useEditorActions } from '../../../editor/EditorContext';

import SaveSectionDialog from './SaveSectionDialog';
import { TUNE_MENU_DIRECTION, TUNE_MENU_SX } from './tuneMenuSx';

// FitMyJob change (docs/email-marketing-ses 2.9): move, duplicate and delete are the pure
// helpers in blockOps.ts (shared with drag-and-drop and the shortcuts), and each is one undo
// step. Delete also removes the blocks inside the deleted one. The drag handle is on top.
type Props = {
  blockId: string;
};
export default function TuneMenu({ blockId }: Props) {
  const document = useDocument();
  const { getDocument, replaceDocument } = useEditorActions();
  // FitMyJob (2.8): Save as section, on a Container or Columns block.
  const { saveSection } = useEditorServices();
  const [saveOpen, setSaveOpen] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);
  const blockType = document[blockId]?.type;
  const canSaveSection = !!saveSection && (blockType === 'Container' || blockType === 'ColumnsContainer');

  const handleDuplicateClick = () => {
    const result = duplicateBlock(getDocument(), blockId);
    if (result) replaceDocument(result.document, result.blockId);
  };

  const handleDeleteClick = () => {
    replaceDocument(removeBlock(getDocument(), blockId), null);
  };

  const handleMoveClick = (direction: 'up' | 'down') => {
    const current = getDocument();
    const next = direction === 'up' ? moveUp(current, blockId) : moveDown(current, blockId);
    if (next !== current) replaceDocument(next, blockId);
  };

  return (
    <Paper sx={TUNE_MENU_SX} onClick={(ev) => ev.stopPropagation()} data-testid="tune-menu">
      <Stack direction={TUNE_MENU_DIRECTION}>
        <DragHandle blockId={blockId} />
        <Tooltip title="Move up" placement="left-start">
          <IconButton onClick={() => handleMoveClick('up')} sx={{ color: 'text.primary' }} aria-label="Move up">
            <ArrowUpwardOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Move down" placement="left-start">
          <IconButton onClick={() => handleMoveClick('down')} sx={{ color: 'text.primary' }} aria-label="Move down">
            <ArrowDownwardOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Duplicate" placement="left-start">
          <IconButton onClick={handleDuplicateClick} sx={{ color: 'text.primary' }} aria-label="Duplicate">
            <ContentCopyOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        {canSaveSection && (
          <Tooltip title="Save as section" placement="left-start">
            <IconButton
              onClick={() => setSaveOpen(true)}
              sx={{ color: 'text.primary' }}
              aria-label="Save as section"
              data-testid="save-as-section"
            >
              <BookmarkAddOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title="Delete" placement="left-start">
          <IconButton onClick={handleDeleteClick} sx={{ color: 'text.primary' }} aria-label="Delete">
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      {canSaveSection && (
        <SaveSectionDialog
          blockId={blockId}
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          onSaved={(name) => {
            setSaveOpen(false);
            setSavedName(name);
          }}
        />
      )}
      <Snackbar
        open={!!savedName}
        autoHideDuration={4000}
        onClose={() => setSavedName(null)}
        message={`Saved "${savedName ?? ''}" to My sections`}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Paper>
  );
}
