// FitMyJob change (docs/email-marketing-ses 2.1): upstream keeps one module-level zustand
// store. Here every <EmailBuilderEditor> creates its own store and passes it down through
// React context, so two templates never share state. The selectors keep their upstream
// names; the setters moved into useEditorActions(), bound to this editor's store.
//
// 2.9: undo and redo. Every document change made through the actions keeps the document
// before it in `past` (at most 100). A change to the same single block within 600 ms of
// the last one joins that step, so typing a word is one undo. `revision` goes up on undo
// and redo, so the panels (whose fields keep their own state) remount with the values.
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

  /** Undo history (2.9): older documents last, newest at the end. */
  past: TEditorConfiguration[];
  /** Redo history: the next document first. */
  future: TEditorConfiguration[];
  /** The last step: which single block it changed (null: several) and when. */
  lastStep: { key: string | null; at: number } | null;
  /** Goes up on undo and redo. */
  revision: number;
  /** The innermost block under the mouse (2.9: its drag handle shows). */
  hoveredBlockId: string | null;
};

export type EditorStore = StoreApi<TValue>;

export const HISTORY_LIMIT = 100;
/** Changes to one block closer together than this are one undo step. */
export const JOIN_MS = 600;

/** A fresh store for one editor. The inspector starts closed on narrow screens. */
export function createEditorStore(document?: TEditorConfiguration, inspectorOpen = true): EditorStore {
  return createStore<TValue>(() => ({
    document: document ?? getConfiguration(),
    selectedBlockId: null,
    selectedSidebarTab: 'styles',
    selectedMainTab: 'editor',
    selectedScreenSize: 'desktop',

    inspectorDrawerOpen: inspectorOpen,

    past: [],
    future: [],
    lastStep: null,
    revision: 0,
    hoveredBlockId: null,
  }));
}

/** The store's state after the page put in a document of its own: no history, nothing selected. */
export function replacedByPage(document: TEditorConfiguration): Partial<TValue> {
  return {
    document,
    selectedBlockId: null,
    selectedSidebarTab: 'styles',
    past: [],
    future: [],
    lastStep: null,
    hoveredBlockId: null,
  };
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

export function useCanUndo() {
  return useStore(useEditorStore(), (s) => s.past.length > 0);
}

export function useCanRedo() {
  return useStore(useEditorStore(), (s) => s.future.length > 0);
}

/** Goes up on undo and redo: key panels with it so their fields show the values. */
export function useRevision() {
  return useStore(useEditorStore(), (s) => s.revision);
}

export function useIsHovered(blockId: string) {
  return useStore(useEditorStore(), (s) => s.hoveredBlockId === blockId);
}

/**
 * The state for a document change: the old document goes on `past` unless this change
 * joins the last step (same single block, within JOIN_MS), and `future` is dropped.
 */
function withHistory(state: TValue, document: TEditorConfiguration, key: string | null): Partial<TValue> {
  if (document === state.document) return {};
  const now = Date.now();
  const joins = key !== null && state.lastStep?.key === key && now - state.lastStep.at < JOIN_MS;
  return {
    document,
    past: joins ? state.past : [...state.past, state.document].slice(-HISTORY_LIMIT),
    future: [],
    lastStep: { key, at: now },
  };
}

/** A selection that still exists in `document`, else none. */
const keepSelection = (state: TValue, document: TEditorConfiguration) =>
  state.selectedBlockId && document[state.selectedBlockId] ? state.selectedBlockId : null;

/** After undo or redo: the selection if its block is still there, else none (and the Styles tab). */
function selectionAfter(state: TValue, document: TEditorConfiguration): Partial<TValue> {
  const selectedBlockId = keepSelection(state, document);
  return selectedBlockId ? { selectedBlockId } : { selectedBlockId: null, selectedSidebarTab: 'styles' };
}

export function editorActions(store: EditorStore) {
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
      const state = store.getState();
      return store.setState({
        ...withHistory(state, document, null),
        selectedSidebarTab: 'styles',
        selectedBlockId: null,
      });
    },

    setDocument(document: TValue['document']) {
      const state = store.getState();
      const keys = Object.keys(document);
      return store.setState(
        withHistory(state, { ...state.document, ...document }, keys.length === 1 ? keys[0] : null)
      );
    },

    /** FitMyJob (2.9): the whole document (no merge), one undo step; selects `select` when given. */
    replaceDocument(document: TValue['document'], select?: string | null) {
      const state = store.getState();
      const selectedBlockId = select === undefined ? keepSelection(state, document) : select;
      let selectedSidebarTab = state.selectedSidebarTab;
      if (!selectedBlockId) selectedSidebarTab = 'styles';
      else if (select) selectedSidebarTab = 'block-configuration';
      return store.setState({
        ...withHistory(state, document, null),
        selectedBlockId,
        selectedSidebarTab,
      });
    },

    undo() {
      const state = store.getState();
      const previous = state.past[state.past.length - 1];
      if (!previous) return;
      store.setState({
        document: previous,
        past: state.past.slice(0, -1),
        future: [state.document, ...state.future].slice(0, HISTORY_LIMIT),
        lastStep: null,
        revision: state.revision + 1,
        ...selectionAfter(state, previous),
      });
    },

    redo() {
      const state = store.getState();
      const next = state.future[0];
      if (!next) return;
      store.setState({
        document: next,
        past: [...state.past, state.document].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        lastStep: null,
        revision: state.revision + 1,
        ...selectionAfter(state, next),
      });
    },

    /** The document now, for event handlers (drag-and-drop, shortcuts) that act on it. */
    getDocument() {
      return store.getState().document;
    },

    getSelectedBlockId() {
      return store.getState().selectedBlockId;
    },

    setHoveredBlockId(hoveredBlockId: string | null) {
      if (store.getState().hoveredBlockId !== hoveredBlockId) store.setState({ hoveredBlockId });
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
