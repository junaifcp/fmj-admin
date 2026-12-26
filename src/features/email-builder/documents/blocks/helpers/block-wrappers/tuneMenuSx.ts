import type { SxProps } from '@mui/material';

// FitMyJob (docs/email-marketing-ses 2.9): the block menu sits left of the block from md up
// (upstream). Below md the canvas is the screen's width and a menu left of it would be cut
// off, so it is a row inside the block's top-right corner.
export const TUNE_MENU_SX: SxProps = {
  position: 'absolute',
  zIndex: 'fab',
  borderRadius: 64,
  top: { xs: 4, md: 0 },
  left: { xs: 'auto', md: -56 },
  right: { xs: 4, md: 'auto' },
  paddingX: 0.5,
  paddingY: { xs: 0.25, md: 1 },
};

export const TUNE_MENU_DIRECTION = { xs: 'row', md: 'column' } as const;

/**
 * The hover handle's box. From md up it reaches back to the block's edge, so the mouse
 * stays on this block on its way to the handle.
 */
export const HOVER_HANDLE_SX: SxProps = {
  position: 'absolute',
  zIndex: 'fab',
  top: { xs: 4, md: 0 },
  left: 'auto',
  right: { xs: 4, md: '100%' },
  paddingRight: { xs: 0, md: '14px' },
};
