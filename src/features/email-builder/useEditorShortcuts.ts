// FitMyJob addition (docs/email-marketing-ses 2.9): the editor's keyboard shortcuts. The
// handler goes on the editor's container (App/index.tsx), so they work only while focus is
// in the editor, and never while it is in a field: there the browser's own undo works.
//
//   Cmd/Ctrl+Z undo · Cmd/Ctrl+Shift+Z or Ctrl+Y redo · Alt+↑/↓ move the selected block
//   Cmd/Ctrl+D duplicate · Delete/Backspace remove · Esc deselect
import type React from 'react';
import { useCallback } from 'react';

import { duplicateBlock, moveDown, moveUp, removeBlock } from './documents/editor/blockOps';
import { useEditorActions } from './documents/editor/EditorContext';

/** Controls that use these keys themselves (a select, a slider, a menu). */
const KEYED_ROLES = new Set(['textbox', 'combobox', 'listbox', 'option', 'slider', 'spinbutton', 'menu', 'menuitem']);

/** Focus in a field, where keys are text, or on a control that has keys of its own. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'color', 'file', 'submit', 'reset'].includes(target.type);
  }
  return KEYED_ROLES.has(target.getAttribute('role') ?? '');
}

export const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** "⌘Z" on a Mac, "Ctrl+Z" elsewhere: for tooltips. */
export function shortcutLabel(key: string, shift = false): string {
  return isMac() ? `${shift ? '⇧' : ''}⌘${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`;
}

export default function useEditorShortcuts() {
  const { undo, redo, getDocument, getSelectedBlockId, replaceDocument, setSelectedBlockId } = useEditorActions();

  return useCallback(
    (ev: React.KeyboardEvent<HTMLElement>) => {
      if (ev.defaultPrevented) return;
      // Keys from a dialog or menu (portalled out of the editor) and from fields are theirs.
      if (!(ev.target instanceof Node) || !ev.currentTarget.contains(ev.target)) return;
      if (isTyping(ev.target)) return;
      // A block being moved with the keyboard: dnd-kit has the keys.
      if (ev.target instanceof HTMLElement && ev.target.getAttribute('aria-pressed') === 'true') return;

      const mod = ev.metaKey || ev.ctrlKey;
      const key = ev.key.toLowerCase();
      const selected = getSelectedBlockId();
      const done = () => {
        ev.preventDefault();
        ev.stopPropagation();
      };

      if (mod && !ev.altKey && key === 'z') {
        done();
        if (ev.shiftKey) redo();
        else undo();
        return;
      }
      if (ev.ctrlKey && !ev.metaKey && !ev.shiftKey && key === 'y') {
        done();
        redo();
        return;
      }
      if (key === 'escape' && selected) {
        done();
        setSelectedBlockId(null);
        return;
      }
      if (!selected || selected === 'root') return;

      if (ev.altKey && !mod && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
        done();
        const document = getDocument();
        const next = ev.key === 'ArrowUp' ? moveUp(document, selected) : moveDown(document, selected);
        if (next !== document) replaceDocument(next, selected);
        return;
      }
      if (mod && !ev.shiftKey && !ev.altKey && key === 'd') {
        done();
        const result = duplicateBlock(getDocument(), selected);
        if (result) replaceDocument(result.document, result.blockId);
        return;
      }
      if (!mod && !ev.altKey && (ev.key === 'Delete' || ev.key === 'Backspace')) {
        done();
        replaceDocument(removeBlock(getDocument(), selected), null);
      }
    },
    [undo, redo, getDocument, getSelectedBlockId, replaceDocument, setSelectedBlockId]
  );
}
