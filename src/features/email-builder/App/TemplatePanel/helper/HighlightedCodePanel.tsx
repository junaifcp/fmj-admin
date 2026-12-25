import React from 'react';

// FitMyJob change: a plain <pre>. Upstream formats with prettier and colours with
// highlight.js; both are left out of the admin bundle (docs/email-marketing-ses 2.1).
type TextEditorPanelProps = {
  type: 'json' | 'html' | 'javascript';
  value: string;
};
export default function HighlightedCodePanel({ value }: TextEditorPanelProps) {
  return (
    <pre
      className="fmj-eb-code"
      style={{ margin: 0, padding: 16, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 12 }}
      onClick={(ev) => {
        const s = window.getSelection();
        if (s === null) {
          return;
        }
        s.selectAllChildren(ev.currentTarget);
      }}
    >
      {value}
    </pre>
  );
}
