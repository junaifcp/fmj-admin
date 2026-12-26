// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): the block menu's Save as
// section, for a Container or Columns block. It posts the block and everything inside it;
// the server checks it like a template, and its errors show here.
import React, { useEffect, useState } from 'react';

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material';

import { SECTION_CATEGORIES, SECTION_CATEGORY_LABELS, type SectionCategory, useEditorServices } from '../../../../EditorServices';
import StopClicks from '../../../../StopClicks';
import { useDocument } from '../../../editor/EditorContext';
import { extractFragment } from '../../../editor/fragments';

const NAME_MAX = 80;

type Props = {
  blockId: string;
  open: boolean;
  onClose: () => void;
  onSaved: (name: string) => void;
};

export default function SaveSectionDialog({ blockId, open, onClose, onSaved }: Props) {
  const { saveSection } = useEditorServices();
  const document = useDocument();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SectionCategory>('content');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setCategory('content');
      setError(null);
    }
  }, [open]);

  const trimmed = name.trim();
  const valid = trimmed.length > 0 && trimmed.length <= NAME_MAX;

  const save = async () => {
    if (!saveSection || !valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveSection({ name: trimmed, category, ...extractFragment(document, blockId) });
      onSaved(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The section could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <StopClicks>
      <Dialog open={open} onClose={() => !saving && onClose()} fullWidth maxWidth="xs" data-testid="save-section-dialog">
        <DialogTitle>Save as section</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1 }}>
            This block and everything inside it go under My sections in the add menu, for every admin.
          </DialogContentText>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label="Name"
            value={name}
            onChange={(ev) => setName(ev.target.value)}
            onKeyDown={(ev) => ev.key === 'Enter' && void save()}
            error={trimmed.length > NAME_MAX}
            helperText={`${trimmed.length}/${NAME_MAX}`}
            inputProps={{ 'data-testid': 'section-name' }}
          />
          <TextField
            select
            fullWidth
            margin="dense"
            label="Group"
            value={category}
            onChange={(ev) => setCategory(ev.target.value as SectionCategory)}
            SelectProps={{ MenuProps: { onClick: (ev) => ev.stopPropagation() } }}
            inputProps={{ 'data-testid': 'section-category' }}
          >
            {SECTION_CATEGORIES.map((c) => (
              <MenuItem key={c} value={c}>
                {SECTION_CATEGORY_LABELS[c]}
              </MenuItem>
            ))}
          </TextField>
          {error && (
            <Alert severity="error" sx={{ mt: 1 }} data-testid="save-section-error">
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void save()} disabled={!valid || saving} data-testid="save-section">
            {saving ? 'Saving…' : 'Save section'}
          </Button>
        </DialogActions>
      </Dialog>
    </StopClicks>
  );
}
