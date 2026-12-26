import React, { useEffect, useState } from 'react';

import { Box, Popover, Tab, Tabs } from '@mui/material';

import StopClicks from '../../../../../StopClicks';
import { TEditorBlock } from '../../../../editor/core';
import type { DocumentFragment } from '../../../../editor/fragments';

import BlockButton from './BlockButton';
import { BUTTONS } from './buttons';
import SectionsMenu from './SectionsMenu';

type BlocksMenuProps = {
  anchorEl: HTMLElement | null;
  setAnchorEl: (v: HTMLElement | null) => void;
  onSelect: (block: TEditorBlock) => void;
  /** FitMyJob (2.8): with this, the menu has a Sections tab. */
  onSelectFragment?: (fragment: DocumentFragment) => void;
  onInsertJobs?: () => void;
};

type MenuTab = 'blocks' | 'sections';
// The tab used last, anywhere in the editor: the menu opens there, so several sections in
// a row don't need a tab click each time.
let lastTab: MenuTab = 'blocks';

// FitMyJob (2.8): a Popover, not a Menu, so the Sections tab's dialogs (rename) can take
// typing without the menu's type-to-find moving the focus. The whole menu sits inside
// StopClicks so a pick doesn't also select the block around this spot.
export default function BlocksMenu({ anchorEl, setAnchorEl, onSelect, onSelectFragment, onInsertJobs }: BlocksMenuProps) {
  const [tab, setTabState] = useState<MenuTab>(lastTab);
  const setTab = (next: MenuTab) => {
    lastTab = next;
    setTabState(next);
  };
  const isOpen = anchorEl !== null;
  useEffect(() => {
    if (isOpen) setTabState(lastTab);
  }, [isOpen]);

  const onClose = () => {
    setAnchorEl(null);
  };

  const onClick = (block: TEditorBlock) => {
    onSelect(block);
    setAnchorEl(null);
  };

  const onPickFragment = (fragment: DocumentFragment) => {
    setAnchorEl(null);
    onSelectFragment?.(fragment);
  };

  if (anchorEl === null) {
    return null;
  }

  const withSections = !!onSelectFragment;

  return (
    <StopClicks>
      <Popover
        open
        anchorEl={anchorEl}
        onClose={onClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{
          paper: {
            sx: {
              width: withSections && tab === 'sections' ? 'min(560px, calc(100vw - 32px))' : undefined,
              maxWidth: 'calc(100vw - 32px)',
              maxHeight: 'min(560px, calc(100vh - 32px))',
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        {withSections && (
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="fullWidth"
            sx={{ minHeight: 40, borderBottom: '1px solid', borderColor: 'divider', flexShrink: 0 }}
          >
            <Tab value="blocks" label="Blocks" sx={{ minHeight: 40 }} data-testid="tab-blocks" />
            <Tab value="sections" label="Sections" sx={{ minHeight: 40 }} data-testid="tab-sections" />
          </Tabs>
        )}
        <Box sx={{ overflowY: 'auto', flex: 1 }} data-testid="add-block-menu">
          {tab === 'blocks' || !withSections ? (
            <Box sx={{ p: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr' }}>
              {BUTTONS.map((k, i) => (
                <BlockButton key={i} label={k.label} icon={k.icon} onClick={() => onClick(k.block())} />
              ))}
            </Box>
          ) : (
            <SectionsMenu onSelectFragment={onPickFragment} onInsertJobs={onInsertJobs} />
          )}
        </Box>
      </Popover>
    </StopClicks>
  );
}
