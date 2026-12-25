import React, { useRef, useState } from 'react';

import { InputProps, Stack, TextField } from '@mui/material';

import { insertAtCursor } from '@/components/admin/marketing/mergeTags';

type Props = {
  label: string;
  rows?: number;
  placeholder?: string;
  helperText?: string | JSX.Element;
  InputProps?: InputProps;
  defaultValue: string;
  onChange: (v: string) => void;
  /**
   * FitMyJob addition: renders a control (the merge-tag menu) next to the field. Its
   * `insert` puts text at the cursor, or replaces the selection, and reports the change.
   */
  renderInsertMenu?: (insert: (text: string) => void) => React.ReactNode;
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

  if (!renderInsertMenu) {
    return field;
  }
  return (
    <Stack spacing={0.5} alignItems="flex-end">
      {field}
      {renderInsertMenu(insert)}
    </Stack>
  );
}
