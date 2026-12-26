import { TEditorBlock, TEditorConfiguration } from '../../editor/core';
import { newBlockId } from '../../editor/fragments';

type TResult = {
  document: TEditorConfiguration;
  blockId: string;
};

function cloneChildrenIds(document: TEditorConfiguration, blockIds: string[]): string[] {
  return blockIds.map((blockId) => {
    const newBlock = cloneBlock(document, blockId);
    // FitMyJob (2.8): newBlockId(), so a Container's children can't share an id.
    const id = newBlockId();
    document[id] = newBlock;
    return id;
  });
}

function cloneBlock(document: TEditorConfiguration, blockId: string): TEditorBlock {
  const clone = structuredClone(document[blockId]);
  switch (clone.type) {
    case 'EmailLayout':
      throw new Error('Cloning EmailLayout blocks is not supported.');
    case 'Avatar':
    case 'Button':
    case 'Divider':
    case 'Heading':
    case 'Html':
    case 'Image':
    case 'Spacer':
    case 'Text':
      return clone;
    case 'Container':
      if (clone.data?.props?.childrenIds) {
        clone.data.props.childrenIds = cloneChildrenIds(document, clone.data.props.childrenIds);
      }
      return clone;
    case 'ColumnsContainer':
      if (clone.data?.props?.columns) {
        clone.data.props.columns[0].childrenIds = cloneChildrenIds(document, clone.data.props.columns[0].childrenIds);
        clone.data.props.columns[1].childrenIds = cloneChildrenIds(document, clone.data.props.columns[1].childrenIds);
        clone.data.props.columns[2].childrenIds = cloneChildrenIds(document, clone.data.props.columns[2].childrenIds);
      }
      return clone;
  }
}

export default function cloneDocumentBlock(originalDocument: TEditorConfiguration, originalBlockId: string): TResult {
  const document = { ...originalDocument };
  const blockId = newBlockId();
  document[blockId] = cloneBlock(document, originalBlockId);
  return {
    document,
    blockId,
  };
}
