import React from 'react';

import { RedoOutlined, UndoOutlined } from '@mui/icons-material';
import { IconButton, Stack, Tooltip } from '@mui/material';

import { useCanRedo, useCanUndo, useEditorActions } from '../../documents/editor/EditorContext';
import { shortcutLabel } from '../../useEditorShortcuts';

// FitMyJob addition (docs/email-marketing-ses 2.9): Undo and Redo for the design. Name,
// subject and preheader keep the browser's own undo in their fields.
export default function UndoRedoButtons() {
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();
  const { undo, redo } = useEditorActions();

  return (
    <Stack direction="row" alignItems="center">
      <Tooltip title={`Undo (${shortcutLabel('Z')})`}>
        <span>
          <IconButton size="small" onClick={undo} disabled={!canUndo} aria-label="Undo" data-testid="editor-undo">
            <UndoOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={`Redo (${shortcutLabel('Z', true)})`}>
        <span>
          <IconButton size="small" onClick={redo} disabled={!canRedo} aria-label="Redo" data-testid="editor-redo">
            <RedoOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </Stack>
  );
}
