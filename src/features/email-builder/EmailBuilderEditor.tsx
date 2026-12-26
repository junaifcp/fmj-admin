// FitMyJob addition (docs/email-marketing-ses 2.1): the one component pages use. It wraps
// the copied EmailBuilder.js editor (App/) in its own zustand store, the FitMyJob MUI
// theme (no CssBaseline) and a scoped container, so MUI never restyles the admin.
//
//   <EmailBuilderEditor value={document} onChange={setDocument} onUploadImage={upload} />
//
// `customVariables` (2.6) fills the merge-tag menus' "This template's variables", and
// `allowCustomVariables` adds "Custom variable…". `designServices` (2.8) gives the design
// tools the brand kit, sections, job search and the image library; pass a stable object.
//
// `value` seeds the editor; a different object passed later replaces the editor's
// document. `onChange` gets every change.
//
// A ref (2.10) gives `selectBlock(id)`: it selects the block, opens its settings and
// scrolls it into view (the Email check's Show).
import './editor.css';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { ThemeProvider } from '@mui/material/styles';

import type { CustomVariable } from '@/components/admin/marketing/mergeTags';

import App from './App';
import type { TEditorConfiguration } from './documents/editor/core';
import { createEditorStore, editorActions, EditorStoreProvider, replacedByPage } from './documents/editor/EditorContext';
import { type DesignServices, type EditorServices, EditorServicesProvider, type ImageSize } from './EditorServices';
import theme from './theme';

export type EmailBuilderDocument = TEditorConfiguration;

export type EmailBuilderEditorHandle = {
  /** Select a block, open its settings and scroll it into view. False when there's no such block. */
  selectBlock: (blockId: string) => boolean;
};

type Props = {
  value: TEditorConfiguration;
  onChange: (document: TEditorConfiguration) => void;
  /** Uploads one image (with its size, when known) and resolves to its public URL (Upload in the Image panel). */
  onUploadImage?: (file: File, size?: ImageSize) => Promise<string>;
  customVariables?: CustomVariable[];
  allowCustomVariables?: boolean;
  designServices?: DesignServices;
  className?: string;
};

const WIDE_QUERY = '(min-width: 900px)';

const EmailBuilderEditor = forwardRef<EmailBuilderEditorHandle, Props>(function EmailBuilderEditor(
  { value, onChange, onUploadImage, customVariables, allowCustomVariables, designServices, className },
  ref
) {
  const [store] = useState(() => createEditorStore(value, window.matchMedia(WIDE_QUERY).matches));
  const boxRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      selectBlock(blockId) {
        if (blockId === 'root' || !store.getState().document[blockId]) return false;
        const actions = editorActions(store);
        actions.setSelectedMainTab('editor');
        actions.setSelectedBlockId(blockId);
        // After the canvas has drawn the editor tab and the selection.
        window.requestAnimationFrame(() => {
          const el = boxRef.current?.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`);
          el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        return true;
      },
    }),
    [store]
  );

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(
    () =>
      store.subscribe((state, prev) => {
        if (state.document !== prev.document) {
          onChangeRef.current(state.document);
        }
      }),
    [store]
  );

  // A document the page replaced (not one the editor just reported) resets the editor.
  useEffect(() => {
    if (value !== store.getState().document) {
      // A document from the page (a restored draft or version) starts a new history.
      store.setState(replacedByPage(value));
    }
  }, [store, value]);

  const services = useMemo<EditorServices>(
    () => ({ ...designServices, onUploadImage, customVariables, allowCustomVariables }),
    [designServices, onUploadImage, customVariables, allowCustomVariables]
  );

  return (
    <EditorStoreProvider value={store}>
      <EditorServicesProvider value={services}>
        <ThemeProvider theme={theme}>
          <div ref={boxRef} className={['fmj-email-builder', className].filter(Boolean).join(' ')} data-testid="email-builder">
            <App />
          </div>
        </ThemeProvider>
      </EditorServicesProvider>
    </EditorStoreProvider>
  );
});

export default EmailBuilderEditor;
