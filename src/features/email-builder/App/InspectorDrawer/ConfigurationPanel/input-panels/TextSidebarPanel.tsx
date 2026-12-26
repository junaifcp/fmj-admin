import React, { useState } from 'react';
import { ZodError } from 'zod';

import { TextProps, TextPropsSchema } from '@usewaypoint/block-text';

import MergeTagMenu from '../../../../MergeTagMenu';

import BaseSidebarPanel from './helpers/BaseSidebarPanel';
import MarkdownToolbar from './helpers/MarkdownToolbar';
import BooleanInput from './helpers/inputs/BooleanInput';
import TextInput from './helpers/inputs/TextInput';
import MultiStylePropertyPanel from './helpers/style-inputs/MultiStylePropertyPanel';

type TextSidebarPanelProps = {
  data: TextProps;
  setData: (v: TextProps) => void;
};
export default function TextSidebarPanel({ data, setData }: TextSidebarPanelProps) {
  const [, setErrors] = useState<ZodError | null>(null);

  const updateData = (d: unknown) => {
    const res = TextPropsSchema.safeParse(d);
    if (res.success) {
      setData(res.data);
      setErrors(null);
    } else {
      setErrors(res.error);
    }
  };

  return (
    <BaseSidebarPanel title="Text block">
      <TextInput
        label="Content"
        rows={5}
        defaultValue={data.props?.text ?? ''}
        // FitMyJob (2.8): a toolbar change writes Markdown, so it turns Markdown on.
        onChange={(text, meta) =>
          updateData({ ...data, props: { ...data.props, text, ...(meta?.tool ? { markdown: true } : {}) } })
        }
        renderInsertMenu={(insert) => <MergeTagMenu onInsert={insert} />}
        renderToolbar={(apply) => <MarkdownToolbar apply={apply} />}
      />
      <BooleanInput
        key={String(data.props?.markdown ?? false)}
        label="Markdown (GitHub flavored)"
        defaultValue={data.props?.markdown ?? false}
        onChange={(markdown) => updateData({ ...data, props: { ...data.props, markdown } })}
      />

      <MultiStylePropertyPanel
        names={['color', 'backgroundColor', 'fontFamily', 'fontSize', 'fontWeight', 'textAlign', 'padding']}
        value={data.style}
        onChange={(style) => updateData({ ...data, style })}
      />
    </BaseSidebarPanel>
  );
}
