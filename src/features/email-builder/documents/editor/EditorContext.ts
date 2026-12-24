// FitMyJob change (docs/email-marketing-ses 2.1): upstream keeps one module-level zustand
// store. Here every <EmailBuilderEditor> creates its own store and passes it down through
// React context, so two templates never share state. The selectors keep their upstream
// names; the setters moved into useEditorActions(), bound to this editor's store.
import { createContext, useContext, useMemo } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';

import getConfiguration from '../../getConfiguration';

import { TEditorConfiguration } from './core';

type TValue = {
  document: TEditorConfiguration;

  selectedBlockId: string | null;
  selectedSidebarTab: 'block-configuration' | 'styles';
  selectedMainTab: 'editor' | 'preview' | 'json';
  selectedScreenSize: 'desktop' | 'mobile';

  inspectorDrawerOpen: boolean;
};

export type EditorStore = StoreApi<TValue>;

/** A fresh store for one editor. The inspector starts closed on narrow screens. */
export function createEditorStore(document?: TEditorConfiguration, inspectorOpen = true): EditorStore {
  return createStore<TValue>(() => ({
    document: document ?? getConfiguration(),
    selectedBlockId: null,
    selectedSidebarTab: 'styles',
    selectedMainTab: 'editor',
    selectedScreenSize: 'desktop',

    inspectorDrawerOpen: inspectorOpen,
  }));
}

const EditorStoreContext = createContext<EditorStore | null>(null);

/** `<EditorStoreProvider value={createEditorStore()}>`: the store for everything inside. */
export const EditorStoreProvider = EditorStoreContext.Provider;

function useEditorStore(): EditorStore {
  const store = useContext(EditorStoreContext);
  if (!store) {
    throw new Error('The email editor store is missing: render inside <EmailBuilderEditor>.');
  }
  return store;
}

export function useDocument() {
  return useStore(useEditorStore(), (s) => s.document);
}

export function useSelectedBlockId() {
  return useStore(useEditorStore(), (s) => s.selectedBlockId);
}

export function useSelectedScreenSize() {
  return useStore(useEditorStore(), (s) => s.selectedScreenSize);
}

export function useSelectedMainTab() {
  return useStore(useEditorStore(), (s) => s.selectedMainTab);
}

export function useSelectedSidebarTab() {
  return useStore(useEditorStore(), (s) => s.selectedSidebarTab);
}

export function useInspectorDrawerOpen() {
  return useStore(useEditorStore(), (s) => s.inspectorDrawerOpen);
}

function editorActions(store: EditorStore) {
  return {
    setSelectedMainTab(selectedMainTab: TValue['selectedMainTab']) {
      return store.setState({ selectedMainTab });
    },

    setSelectedBlockId(selectedBlockId: TValue['selectedBlockId']) {
      const selectedSidebarTab = selectedBlockId === null ? 'styles' : 'block-configuration';
      const options: Partial<TValue> = {};
      if (selectedBlockId !== null) {
        options.inspectorDrawerOpen = true;
      }
      return store.setState({
        selectedBlockId,
        selectedSidebarTab,
        ...options,
      });
    },

    setSidebarTab(selectedSidebarTab: TValue['selectedSidebarTab']) {
      return store.setState({ selectedSidebarTab });
    },

    resetDocument(document: TValue['document']) {
      return store.setState({
        document,
        selectedSidebarTab: 'styles',
        selectedBlockId: null,
      });
    },

    setDocument(document: TValue['document']) {
      const originalDocument = store.getState().document;
      return store.setState({
        document: {
          ...originalDocument,
          ...document,
        },
      });
    },

    toggleInspectorDrawerOpen() {
      const inspectorDrawerOpen = !store.getState().inspectorDrawerOpen;
      return store.setState({ inspectorDrawerOpen });
    },

    setSelectedScreenSize(selectedScreenSize: TValue['selectedScreenSize']) {
      return store.setState({ selectedScreenSize });
    },
  };
}

/** The setters upstream exported as module functions, bound to this editor's store. */
export function useEditorActions() {
  const store = useEditorStore();
  return useMemo(() => editorActions(store), [store]);
}
