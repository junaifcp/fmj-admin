import React, { Fragment } from 'react';

import { TEditorBlock } from '../../../editor/core';
import EditorBlock, { useCurrentBlockId } from '../../../editor/EditorBlock';
import { useDocument, useEditorActions } from '../../../editor/EditorContext';
import { type DocumentFragment, insertFragment, newBlockId } from '../../../editor/fragments';

import AddBlockButton from './AddBlockMenu';

export type EditorChildrenChange = {
  blockId: string;
  block: TEditorBlock;
  childrenIds: string[];
};

export type EditorChildrenIdsProps = {
  childrenIds: string[] | null | undefined;
  onChange: (val: EditorChildrenChange) => void;
  /** FitMyJob (2.8): the column of a Columns block these children are in, for sections. */
  columnIndex?: 0 | 1 | 2;
};
export default function EditorChildrenIds({ childrenIds, onChange, columnIndex }: EditorChildrenIdsProps) {
  // FitMyJob (2.8): sections and job cards go in with fresh ids at the same place a block
  // would (fragments.ts). The parent is the block these children belong to.
  const parentId = useCurrentBlockId();
  const document = useDocument();
  const { setDocument, setSelectedBlockId } = useEditorActions();

  const appendBlock = (block: TEditorBlock) => {
    const blockId = newBlockId();
    return onChange({
      blockId,
      block,
      childrenIds: [...(childrenIds || []), blockId],
    });
  };

  const insertBlock = (block: TEditorBlock, index: number) => {
    const blockId = newBlockId();
    const newChildrenIds = [...(childrenIds || [])];
    newChildrenIds.splice(index, 0, blockId);
    return onChange({
      blockId,
      block,
      childrenIds: newChildrenIds,
    });
  };

  const insertSection = (fragment: DocumentFragment, index: number) => {
    const { document: next, rootId } = insertFragment(document, fragment, { parentId, columnIndex, index });
    setDocument(next);
    setSelectedBlockId(rootId);
  };

  const slot = (index: number) => `${parentId}:${columnIndex ?? 0}:${index}`;
  const place = (index: number) => ({ parentId, columnIndex, index });

  if (!childrenIds || childrenIds.length === 0) {
    return (
      <AddBlockButton
        placeholder
        slotId={slot(0)}
        dropTarget={place(0)}
        onSelect={appendBlock}
        onSelectFragment={(fragment) => insertSection(fragment, 0)}
      />
    );
  }

  return (
    <>
      {childrenIds.map((childId, i) => (
        <Fragment key={childId}>
          <AddBlockButton
            slotId={slot(i)}
            dropTarget={place(i)}
            onSelect={(block) => insertBlock(block, i)}
            onSelectFragment={(fragment) => insertSection(fragment, i)}
          />
          <EditorBlock id={childId} />
        </Fragment>
      ))}
      <AddBlockButton
        slotId={slot(childrenIds.length)}
        dropTarget={place(childrenIds.length)}
        onSelect={appendBlock}
        onSelectFragment={(fragment) => insertSection(fragment, childrenIds.length)}
      />
    </>
  );
}
