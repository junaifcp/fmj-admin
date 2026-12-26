import React from 'react';

import { useDocument, useEditorActions, useRevision } from '../../documents/editor/EditorContext';

import EmailLayoutSidebarPanel from './ConfigurationPanel/input-panels/EmailLayoutSidebarPanel';

export default function StylesPanel() {
  const { setDocument } = useEditorActions();
  // FitMyJob (2.9): remount after undo and redo, so the fields show the values.
  const revision = useRevision();
  const block = useDocument().root;
  if (!block) {
    return <p>Block not found</p>;
  }

  const { data, type } = block;
  if (type !== 'EmailLayout') {
    throw new Error('Expected "root" element to be of type EmailLayout');
  }

  return <EmailLayoutSidebarPanel key={`root:${revision}`} data={data} setData={(data) => setDocument({ root: { type, data } })} />;
}
