import React from 'react';

import { Box, Stack, useMediaQuery, useTheme } from '@mui/material';

import { useInspectorDrawerOpen } from '../documents/editor/EditorContext';
import useEditorShortcuts from '../useEditorShortcuts';

import InspectorDrawer, { INSPECTOR_DRAWER_WIDTH } from './InspectorDrawer';
import TemplatePanel from './TemplatePanel';

function useDrawerTransition(cssProperty: 'margin-left' | 'margin-right', open: boolean) {
  const { transitions } = useTheme();
  return transitions.create(cssProperty, {
    easing: !open ? transitions.easing.sharp : transitions.easing.easeOut,
    duration: !open ? transitions.duration.leavingScreen : transitions.duration.enteringScreen,
  });
}

// FitMyJob change: no samples drawer, and the editor fills its container instead of
// the window. Below the md breakpoint the inspector overlays the canvas.
// 2.9: the keyboard shortcuts are bound here. The box takes focus when the canvas or the
// inspector is clicked (tabIndex -1), so the keys reach it.
export default function App() {
  const inspectorDrawerOpen = useInspectorDrawerOpen();
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));

  const marginRightTransition = useDrawerTransition('margin-right', inspectorDrawerOpen);
  const onKeyDown = useEditorShortcuts();

  return (
    <Box tabIndex={-1} onKeyDown={onKeyDown} sx={{ height: '100%', outline: 'none' }} data-testid="editor-keys">
      <InspectorDrawer />

      <Stack
        sx={{
          height: '100%',
          marginRight: inspectorDrawerOpen && wide ? `${INSPECTOR_DRAWER_WIDTH}px` : 0,
          transition: marginRightTransition,
        }}
      >
        <TemplatePanel />
      </Stack>
    </Box>
  );
}
