// FitMyJob addition (docs/email-marketing-ses 2.8): the Text panel's formatting bar.
// Each tool takes the field's value and selection and gives the new value and selection.
// Pure, so it is easy to check.

export type TextEdit = { value: string; start: number; end: number };

/**
 * Wraps the selection in a marker (`**` bold, `*` italic). With nothing selected it puts
 * the pair at the cursor and leaves the cursor between them. Spaces at the selection's
 * edges stay outside, as Markdown ignores `** bold**`.
 */
export function wrapSelection({ value, start, end }: TextEdit, marker: string): TextEdit {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(value[s])) s++;
  while (e > s && /\s/.test(value[e - 1])) e--;
  const inner = value.slice(s, e);
  const next = value.slice(0, s) + marker + inner + marker + value.slice(e);
  return { value: next, start: s + marker.length, end: e + marker.length };
}

/** `[selection](url)`; with nothing selected the link text is "link text", selected for typing over. */
export function linkSelection({ value, start, end }: TextEdit, url: string): TextEdit {
  const label = value.slice(start, end).trim() || 'link text';
  const inserted = `[${label}](${url})`;
  const next = value.slice(0, start) + inserted + value.slice(end);
  return { value: next, start: start + 1, end: start + 1 + label.length };
}

/**
 * Starts every line the selection touches with `- ` (or, when all of them already do,
 * takes it off). Markdown needs an empty line before a list, so one is added when the
 * line above has text.
 */
export function bulletLines({ value, start, end }: TextEdit): TextEdit {
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  // A selection that ends just after a line break doesn't take in the next line.
  const last = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const endIndex = value.indexOf('\n', last);
  const lineEnd = endIndex === -1 ? value.length : endIndex;
  const lines = value.slice(lineStart, lineEnd).split('\n');
  const listed = lines.every((l) => /^\s*[-*] /.test(l) || l.trim() === '');
  const changed = lines
    .map((l) => {
      if (l.trim() === '') return l;
      return listed ? l.replace(/^(\s*)[-*] /, '$1') : `- ${l}`;
    })
    .join('\n');
  const before = value.slice(0, lineStart);
  const gap = !listed && before.length > 0 && !before.endsWith('\n\n') ? '\n' : '';
  const next = before + gap + changed + value.slice(lineEnd);
  return { value: next, start: lineStart + gap.length, end: lineStart + gap.length + changed.length };
}

/** An https link, or a merge tag that is a whole link (`{{unsubscribeUrl}}`, a custom variable). */
export function isLinkTarget(url: string): boolean {
  const u = url.trim();
  return /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u) || /^\{\{\s*[A-Za-z][A-Za-z0-9]*(\|[^}]*)?\s*\}\}$/.test(u) || /^mailto:[^\s@]+@[^\s@]+$/i.test(u);
}
