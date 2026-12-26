import React from 'react';

import { DataObjectOutlined, EditOutlined, PreviewOutlined } from '@mui/icons-material';
import { Tab, Tabs, Tooltip } from '@mui/material';

import { useEditorActions, useSelectedMainTab } from '../../documents/editor/EditorContext';

// FitMyJob change: no "HTML output" tab. The HTML that is sent comes from the server
// (the page's Preview button), so a second, browser-made HTML would only mislead.
export default function MainTabsGroup() {
  const selectedMainTab = useSelectedMainTab();
  const { setSelectedMainTab } = useEditorActions();
  const handleChange = (_: unknown, v: unknown) => {
    switch (v) {
      case 'json':
      case 'preview':
      case 'editor':
        setSelectedMainTab(v);
        return;
      default:
        setSelectedMainTab('editor');
    }
  };

  return (
    // FitMyJob (2.9): narrower icon tabs on a phone, so Undo and Redo fit in the toolbar.
    <Tabs value={selectedMainTab} onChange={handleChange} sx={{ '& .MuiTab-root': { minWidth: { xs: 52, sm: 90 } } }}>
      <Tab
        value="editor"
        aria-label="Edit"
        label={
          <Tooltip title="Edit">
            <EditOutlined fontSize="small" />
          </Tooltip>
        }
      />
      <Tab
        value="preview"
        aria-label="Quick preview"
        label={
          <Tooltip title="Quick preview (in the browser; use Preview above for the email that is sent)">
            <PreviewOutlined fontSize="small" />
          </Tooltip>
        }
      />
      <Tab
        value="json"
        aria-label="JSON"
        label={
          <Tooltip title="JSON">
            <DataObjectOutlined fontSize="small" />
          </Tooltip>
        }
      />
    </Tabs>
  );
}
