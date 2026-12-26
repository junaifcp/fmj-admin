import React from 'react';

import { CloseOutlined } from '@mui/icons-material';
import { Box, Drawer, IconButton, Tab, Tabs, Tooltip, useMediaQuery, useTheme } from '@mui/material';

import { useEditorActions, useInspectorDrawerOpen, useSelectedSidebarTab } from '../../documents/editor/EditorContext';

import ConfigurationPanel from './ConfigurationPanel';
import StylesPanel from './StylesPanel';

export const INSPECTOR_DRAWER_WIDTH = 320;

export default function InspectorDrawer() {
  const selectedSidebarTab = useSelectedSidebarTab();
  const inspectorDrawerOpen = useInspectorDrawerOpen();
  const { setSidebarTab, toggleInspectorDrawerOpen } = useEditorActions();
  // FitMyJob (2.9): below md the open panel covers the toolbar's own toggle, so it has a close button.
  const narrow = !useMediaQuery(useTheme().breakpoints.up('md'));

  const renderCurrentSidebarPanel = () => {
    switch (selectedSidebarTab) {
      case 'block-configuration':
        return <ConfigurationPanel />;
      case 'styles':
        return <StylesPanel />;
    }
  };

  // FitMyJob change: the paper is absolute inside the editor container (upstream:
  // fixed to the window), so it never covers the admin's own header or sidebar.
  return (
    <Drawer
      variant="persistent"
      anchor="right"
      open={inspectorDrawerOpen}
      sx={{
        width: inspectorDrawerOpen ? INSPECTOR_DRAWER_WIDTH : 0,
        '& .MuiDrawer-paper': { position: 'absolute', height: '100%', maxWidth: '100%' },
      }}
    >
      <Box sx={{ width: INSPECTOR_DRAWER_WIDTH, maxWidth: '100%', height: 49, borderBottom: 1, borderColor: 'divider' }}>
        <Box px={2} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Tabs value={selectedSidebarTab} onChange={(_, v) => setSidebarTab(v)}>
            <Tab value="styles" label="Styles" />
            <Tab value="block-configuration" label="Inspect" />
          </Tabs>
          {narrow && (
            <Tooltip title="Close settings">
              <IconButton onClick={toggleInspectorDrawerOpen} aria-label="Close settings panel" edge="end">
                <CloseOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>
      <Box sx={{ width: INSPECTOR_DRAWER_WIDTH, maxWidth: '100%', height: 'calc(100% - 49px)', overflow: 'auto' }}>
        {renderCurrentSidebarPanel()}
      </Box>
    </Drawer>
  );
}
