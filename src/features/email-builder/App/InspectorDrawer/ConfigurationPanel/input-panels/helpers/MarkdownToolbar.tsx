// FitMyJob addition (docs/email-marketing-ses 2.8): the Text panel's formatting bar: Bold,
// Italic, Link and List write Markdown into the field (markdownTools.ts). The panel turns
// Markdown on when a tool is used.
import React, { useState } from 'react';

import { FormatBold, FormatItalic, FormatListBulleted, InsertLinkOutlined } from '@mui/icons-material';
import { Box, Button, IconButton, Popover, Stack, TextField, Tooltip } from '@mui/material';

import { bulletLines, isLinkTarget, linkSelection, type TextEdit, wrapSelection } from '../../../../../markdownTools';

export type ApplyTextEdit = (edit: (current: TextEdit) => TextEdit) => void;

export default function MarkdownToolbar({ apply }: { apply: ApplyTextEdit }) {
  const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
  const [url, setUrl] = useState('https://');
  const valid = isLinkTarget(url);

  const addLink = () => {
    if (!valid) return;
    const target = url.trim();
    setLinkAnchor(null);
    apply((e) => linkSelection(e, target));
  };

  // mousedown keeps the field's selection where it is while a tool is pressed.
  const keepSelection = (ev: React.MouseEvent) => ev.preventDefault();

  return (
    <Box data-testid="text-toolbar" sx={{ alignSelf: 'stretch' }}>
      <Stack direction="row" spacing={0.5}>
        <Tooltip title="Bold">
          <IconButton size="small" aria-label="Bold" data-testid="text-bold" onMouseDown={keepSelection} onClick={() => apply((e) => wrapSelection(e, '**'))}>
            <FormatBold fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Italic">
          <IconButton size="small" aria-label="Italic" data-testid="text-italic" onMouseDown={keepSelection} onClick={() => apply((e) => wrapSelection(e, '*'))}>
            <FormatItalic fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Link">
          <IconButton
            size="small"
            aria-label="Link"
            data-testid="text-link"
            onMouseDown={keepSelection}
            onClick={(ev) => {
              setUrl('https://');
              setLinkAnchor(ev.currentTarget);
            }}
          >
            <InsertLinkOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Bulleted list">
          <IconButton size="small" aria-label="Bulleted list" data-testid="text-list" onMouseDown={keepSelection} onClick={() => apply(bulletLines)}>
            <FormatListBulleted fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      <Popover
        open={!!linkAnchor}
        anchorEl={linkAnchor}
        onClose={() => setLinkAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { p: 1.5, width: 'min(320px, calc(100vw - 16px))' } } }}
      >
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="Link"
          value={url}
          onChange={(ev) => setUrl(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              addLink();
            }
          }}
          error={url.trim() !== 'https://' && !valid}
          helperText={url.trim() !== 'https://' && !valid ? 'Use an https:// link' : 'Selected text becomes the link'}
          inputProps={{ 'data-testid': 'link-url' }}
        />
        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 1 }}>
          <Button size="small" onClick={() => setLinkAnchor(null)}>
            Cancel
          </Button>
          <Button size="small" variant="contained" disabled={!valid} onClick={addLink} data-testid="link-add">
            Add link
          </Button>
        </Stack>
      </Popover>
    </Box>
  );
}
