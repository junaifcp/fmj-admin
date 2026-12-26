import React from 'react';

import { MonitorOutlined, PhoneIphoneOutlined } from '@mui/icons-material';
import { Box, Stack, SxProps, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import { Reader } from '@usewaypoint/email-builder';

import EditorDndProvider from '../../dnd/EditorDndProvider';
import EditorBlock from '../../documents/editor/EditorBlock';
import {
  useDocument,
  useEditorActions,
  useSelectedMainTab,
  useSelectedScreenSize,
} from '../../documents/editor/EditorContext';
import ToggleInspectorPanelButton from '../InspectorDrawer/ToggleInspectorPanelButton';

import DownloadJson from './DownloadJson';
import ImportJson from './ImportJson';
import JsonPanel from './JsonPanel';
import MainTabsGroup from './MainTabsGroup';
import UndoRedoButtons from './UndoRedoButtons';

// FitMyJob change: no samples toggle, share button or HTML panel, and the canvas fills
// the editor container (upstream: 100vh). The canvas carries `fmj-email-canvas`, where
// editor.css undoes the admin's Tailwind reset so the email looks as it will be sent.
// 2.9: Undo and Redo in the toolbar, and drag-and-drop on the canvas.
export default function TemplatePanel() {
  const document = useDocument();
  const selectedMainTab = useSelectedMainTab();
  const selectedScreenSize = useSelectedScreenSize();
  const { setSelectedScreenSize } = useEditorActions();

  let mainBoxSx: SxProps = {
    height: '100%',
  };
  if (selectedScreenSize === 'mobile') {
    mainBoxSx = {
      ...mainBoxSx,
      margin: '32px auto',
      width: 370,
      maxWidth: '100%',
      height: 800,
      boxShadow:
        'rgba(33, 36, 67, 0.04) 0px 10px 20px, rgba(33, 36, 67, 0.04) 0px 2px 6px, rgba(33, 36, 67, 0.04) 0px 0px 1px',
    };
  }

  const handleScreenSizeChange = (_: unknown, value: unknown) => {
    switch (value) {
      case 'mobile':
      case 'desktop':
        setSelectedScreenSize(value);
        return;
      default:
        setSelectedScreenSize('desktop');
    }
  };

  const renderMainPanel = () => {
    switch (selectedMainTab) {
      case 'editor':
        return (
          <EditorDndProvider>
            <Box sx={mainBoxSx} className="fmj-email-canvas">
              <EditorBlock id="root" />
            </Box>
          </EditorDndProvider>
        );
      case 'preview':
        return (
          <Box sx={mainBoxSx} className="fmj-email-canvas">
            {/* FitMyJob: cast, as zod's tuple types widen under the admin's non-strict tsconfig. */}
            <Reader document={document as React.ComponentProps<typeof Reader>['document']} rootBlockId="root" />
          </Box>
        );
      case 'json':
        return <JsonPanel />;
    }
  };

  return (
    <>
      <Stack
        sx={{
          height: 49,
          flexShrink: 0,
          borderBottom: 1,
          borderColor: 'divider',
          backgroundColor: 'white',
          position: 'sticky',
          top: 0,
          zIndex: 'appBar',
          px: { xs: 0.5, sm: 1 },
        }}
        direction="row"
        justifyContent="space-between"
        alignItems="center"
      >
        <Stack
          px={{ xs: 0, sm: 1 }}
          direction="row"
          gap={1}
          width="100%"
          justifyContent="space-between"
          alignItems="center"
        >
          <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} alignItems="center">
            <MainTabsGroup />
            <UndoRedoButtons />
          </Stack>
          {/* FitMyJob: hidden on a phone, where the canvas is already phone-width, so the
              inspector toggle stays on screen. */}
          <Stack direction="row" spacing={1} alignItems="center" sx={{ display: { xs: 'none', sm: 'flex' } }}>
            <DownloadJson />
            <ImportJson />
            <ToggleButtonGroup value={selectedScreenSize} exclusive size="small" onChange={handleScreenSizeChange}>
              <ToggleButton value="desktop" aria-label="Desktop view">
                <Tooltip title="Desktop view">
                  <MonitorOutlined fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton value="mobile" aria-label="Mobile view">
                <Tooltip title="Mobile view">
                  <PhoneIphoneOutlined fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
        <ToggleInspectorPanelButton />
      </Stack>
      <Box sx={{ height: 'calc(100% - 49px)', overflow: 'auto' }}>{renderMainPanel()}</Box>
    </>
  );
}
