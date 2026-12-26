// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): the Styles panel's "Style
// the whole email". A theme or Apply brand is one change to the document on screen, with
// Undo in a snackbar until the document changes again. Nothing is saved until Save.
// 2.9: the snackbar's Undo is the editor's undo (the apply is the last step while it shows).
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Box, Button, ButtonBase, Snackbar, Stack, Tooltip, Typography } from '@mui/material';

import type { TEditorConfiguration } from '../../../../documents/editor/core';
import { useDocument, useEditorActions } from '../../../../documents/editor/EditorContext';
import { useEditorBrand } from '../../../../EditorServices';
import { applyBrand, applyTheme, THEMES, themeSwatch } from '../../../../themes';

type Props = {
  /** Called after the document changed, so the fields below can show the new values. */
  onApplied: () => void;
};

export default function ThemeRow({ onApplied }: Props) {
  const document = useDocument();
  const { setDocument, undo: undoLastStep } = useEditorActions();
  const brand = useEditorBrand();
  const themes = useMemo(() => THEMES.map((t) => ({ ...t, theme: t.make(brand) })), [brand]);

  const [toast, setToast] = useState<string | null>(null);
  // The document the apply made (the store merges, so it is the first document seen after
  // the apply). Undo only while that one is on screen.
  const undoRef = useRef<{ after: TEditorConfiguration | null } | null>(null);

  useEffect(() => {
    const saved = undoRef.current;
    if (!saved) return;
    if (saved.after === null) {
      saved.after = document;
    } else if (document !== saved.after) {
      undoRef.current = null;
      setToast(null);
    }
  }, [document]);

  const apply = (next: TEditorConfiguration, message: string) => {
    undoRef.current = { after: null };
    setDocument(next);
    onApplied();
    setToast(message);
  };

  const undo = () => {
    const saved = undoRef.current;
    undoRef.current = null;
    setToast(null);
    if (!saved) return;
    undoLastStep();
    onApplied();
  };

  return (
    <Box data-testid="theme-row">
      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
        Style the whole email
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {themes.map(({ key, label, theme }) => {
          const [band, button, backdrop] = themeSwatch(theme);
          return (
            <Tooltip key={key} title={label}>
              <ButtonBase
                onClick={() => apply(applyTheme(document, theme), `${label} theme applied`)}
                aria-label={`${label} theme`}
                data-testid={`theme-${key}`}
                sx={{
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 0.5,
                  p: 0.5,
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                  width: 64,
                  '&:hover, &:focus-visible': { borderColor: 'primary.main' },
                }}
              >
                <Box sx={{ display: 'flex', width: 48, height: 24, borderRadius: 0.5, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
                  <Box sx={{ flex: 2, bgcolor: band }} />
                  <Box sx={{ flex: 1, bgcolor: button }} />
                  <Box sx={{ flex: 1, bgcolor: backdrop }} />
                </Box>
                <Typography variant="caption" sx={{ lineHeight: 1.2, textAlign: 'center' }}>
                  {label}
                </Typography>
              </ButtonBase>
            </Tooltip>
          );
        })}
      </Stack>
      <Button
        size="small"
        variant="outlined"
        sx={{ mt: 1.5 }}
        onClick={() => apply(applyBrand(document, brand), 'Brand applied')}
        data-testid="apply-brand"
      >
        Apply brand
      </Button>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
        Colours, font and buttons from the brand kit, and its logo in the header.
      </Typography>
      <Snackbar
        open={!!toast}
        autoHideDuration={8000}
        onClose={(_, reason) => reason !== 'clickaway' && setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        action={
          <Button color="inherit" size="small" onClick={undo} data-testid="theme-undo">
            Undo
          </Button>
        }
      />
    </Box>
  );
}
