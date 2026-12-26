import React, { useRef, useState } from 'react';

import { InputProps, Stack, TextField } from '@mui/material';

import { insertAtCursor } from '@/components/admin/marketing/mergeTags';

import type { TextEdit } from '../../../../../../markdownTools';

type Props = {
  label: string;
  rows?: number;
  placeholder?: string;
  helperText?: string | JSX.Element;
  InputProps?: InputProps;
  defaultValue: string;
  /** `tool` is true when the change came from the toolbar (FitMyJob, 2.8). */
  onChange: (v: string, meta?: { tool: boolean }) => void;
  /**
   * FitMyJob addition: renders a control (the merge-tag menu) next to the field. Its
   * `insert` puts text at the cursor, or replaces the selection, and reports the change.
   */
  renderInsertMenu?: (insert: (text: string) => void) => React.ReactNode;
  /**
   * FitMyJob addition (2.8): renders a toolbar above the field. Its `apply` gets the value
   * and selection, and the edit's result becomes the value and selection.
   */
  renderToolbar?: (apply: (edit: (current: TextEdit) => TextEdit) => void) => React.ReactNode;
};
export default function TextInput({
  helperText,
  label,
  placeholder,
  rows,
  InputProps,
  defaultValue,
  onChange,
  renderInsertMenu,
  renderToolbar,
}: Props) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const isMultiline = typeof rows === 'number' && rows > 1;

  const insert = (text: string) => {
    const el = inputRef.current;
    const { next, caret } = insertAtCursor(el, value, text);
    setValue(next);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) {
        return;
      }
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const apply = (edit: (current: TextEdit) => TextEdit) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    const result = edit({ value, start, end });
    setValue(result.value);
    onChange(result.value, { tool: true });
    requestAnimationFrame(() => {
      if (!el) {
        return;
      }
      el.focus();
      el.setSelectionRange(result.start, result.end);
    });
  };

  const field = (
    <TextField
      fullWidth
      multiline={isMultiline}
      minRows={rows}
      variant={isMultiline ? 'outlined' : 'standard'}
      label={label}
      placeholder={placeholder}
      helperText={helperText}
      InputProps={InputProps}
      inputRef={inputRef}
      value={value}
      onChange={(ev) => {
        const v = ev.target.value;
        setValue(v);
        onChange(v);
      }}
    />
  );

  if (!renderInsertMenu && !renderToolbar) {
    return field;
  }
  return (
    <Stack spacing={0.5} alignItems="flex-end">
      {renderToolbar?.(apply)}
      {field}
      {renderInsertMenu?.(insert)}
    </Stack>
  );
}
