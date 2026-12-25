import React from 'react';

import { Stack, useMediaQuery, useTheme } from '@mui/material';

import { useInspectorDrawerOpen } from '../documents/editor/EditorContext';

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
export default function App() {
  const inspectorDrawerOpen = useInspectorDrawerOpen();
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));

  const marginRightTransition = useDrawerTransition('margin-right', inspectorDrawerOpen);

  return (
    <>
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
    </>
  );
}
