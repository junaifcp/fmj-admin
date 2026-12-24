// FitMyJob addition (docs/email-marketing-ses 2.1): the one component pages use. It wraps
// the copied EmailBuilder.js editor (App/) in its own zustand store, the FitMyJob MUI
// theme (no CssBaseline) and a scoped container, so MUI never restyles the admin.
//
//   <EmailBuilderEditor value={document} onChange={setDocument} onUploadImage={upload} />
//
// `customVariables` (2.6) fills the merge-tag menus' "This template's variables", and
// `allowCustomVariables` adds "Custom variable…".
//
// `value` seeds the editor; a different object passed later replaces the editor's
// document. `onChange` gets every change.
import './editor.css';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { ThemeProvider } from '@mui/material/styles';

import type { CustomVariable } from '@/components/admin/marketing/mergeTags';

import App from './App';
import type { TEditorConfiguration } from './documents/editor/core';
import { createEditorStore, EditorStoreProvider } from './documents/editor/EditorContext';
import { EditorServicesProvider } from './EditorServices';
import theme from './theme';

export type EmailBuilderDocument = TEditorConfiguration;

type Props = {
  value: TEditorConfiguration;
  onChange: (document: TEditorConfiguration) => void;
  /** Uploads one image and resolves to its public URL (shown as Upload in the Image panel). */
  onUploadImage?: (file: File) => Promise<string>;
  customVariables?: CustomVariable[];
  allowCustomVariables?: boolean;
  className?: string;
};

const WIDE_QUERY = '(min-width: 900px)';

export default function EmailBuilderEditor({
  value,
  onChange,
  onUploadImage,
  customVariables,
  allowCustomVariables,
  className,
}: Props) {
  const [store] = useState(() => createEditorStore(value, window.matchMedia(WIDE_QUERY).matches));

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
      store.setState({ document: value, selectedBlockId: null, selectedSidebarTab: 'styles' });
    }
  }, [store, value]);

  const services = useMemo(
    () => ({ onUploadImage, customVariables, allowCustomVariables }),
    [onUploadImage, customVariables, allowCustomVariables]
  );

  return (
    <EditorStoreProvider value={store}>
      <EditorServicesProvider value={services}>
        <ThemeProvider theme={theme}>
          <div className={['fmj-email-builder', className].filter(Boolean).join(' ')} data-testid="email-builder">
            <App />
          </div>
        </ThemeProvider>
      </EditorServicesProvider>
    </EditorStoreProvider>
  );
}
