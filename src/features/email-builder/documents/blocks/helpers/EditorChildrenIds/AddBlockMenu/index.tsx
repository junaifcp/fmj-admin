import React, { useState } from 'react';

import { useEditorServices } from '../../../../../EditorServices';
import DropSlot from '../../../../../dnd/DropSlot';
import JobPickerDialog from '../../../../../JobPickerDialog';
import type { BlockPlace } from '../../../../editor/blockOps';
import { TEditorBlock } from '../../../../editor/core';
import type { DocumentFragment } from '../../../../editor/fragments';

import BlocksMenu from './BlocksMenu';
import DividerButton from './DividerButton';
import PlaceholderButton from './PlaceholderButton';

type Props = {
  placeholder?: boolean;
  onSelect: (block: TEditorBlock) => void;
  /** FitMyJob (2.8): a section or job cards, inserted here with fresh ids. */
  onSelectFragment?: (fragment: DocumentFragment) => void;
  /** FitMyJob (2.8): `parent:column:index`, as data-slot, so a check can find this spot. */
  slotId?: string;
  /** FitMyJob (2.9): this spot is also a drop place for a dragged block. */
  dropTarget?: BlockPlace;
};
export default function AddBlockButton({ onSelect, onSelectFragment, placeholder, slotId, dropTarget }: Props) {
  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [buttonElement, setButtonElement] = useState<HTMLElement | null>(null);
  // FitMyJob (2.8): the job picker lives here, not in the menu, so it stays open after the
  // menu closes.
  const [jobsOpen, setJobsOpen] = useState(false);
  const { searchJobs } = useEditorServices();

  const handleButtonClick = () => {
    setMenuAnchorEl(buttonElement);
  };

  const renderButton = () => {
    if (placeholder) {
      return <PlaceholderButton onClick={handleButtonClick} />;
    } else {
      return <DividerButton buttonElement={buttonElement} onClick={handleButtonClick} />;
    }
  };

  const canInsertJobs = !!onSelectFragment && !!searchJobs;

  return (
    <>
      <div ref={setButtonElement} style={{ position: 'relative' }} data-slot={slotId}>
        {renderButton()}
        {dropTarget && <DropSlot {...dropTarget} fill={placeholder} />}
      </div>
      <BlocksMenu
        anchorEl={menuAnchorEl}
        setAnchorEl={setMenuAnchorEl}
        onSelect={onSelect}
        onSelectFragment={onSelectFragment}
        onInsertJobs={
          canInsertJobs
            ? () => {
                setMenuAnchorEl(null);
                setJobsOpen(true);
              }
            : undefined
        }
      />
      {canInsertJobs && (
        <JobPickerDialog
          open={jobsOpen}
          onClose={() => setJobsOpen(false)}
          onInsert={(fragment) => {
            setJobsOpen(false);
            onSelectFragment(fragment);
          }}
        />
      )}
    </>
  );
}
