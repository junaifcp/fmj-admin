// FitMyJob addition (docs/email-marketing-ses 2.10): the Email check. Pure rules over a
// document, its subject and preheader, and what the server said (render warnings, size,
// closed jobs). No UI code: the template editor and the campaign wizard both use it.
//
//   const issues = checkEmail({ document, subject, preheader, serverWarnings, closedJobUrls, sizeBytes });
//
// It only reads: nothing is blocked, and the server render stays the judge (locked 26).
// A problem is something that is wrong in what recipients get; a tip makes it better.
import { backgroundOf, contrastRatio, isLargeText, layoutTextColor, toHex } from './contrast';
import type { TEditorConfiguration } from './documents/editor/core';
import { IMAGE_PLACEHOLDER } from './documents/editor/imagePlaceholder';

export type IssueLevel = 'problem' | 'tip';
export type IssueField = 'subject' | 'preheader';

export interface Issue {
  /** Unique in one check: `<rule>:<block id or field>`. */
  id: string;
  level: IssueLevel;
  blockId?: string;
  field?: IssueField;
  message: string;
}

export interface CheckInput {
  document: TEditorConfiguration;
  subject: string;
  preheader: string;
  /** The server render's warnings, each a problem. */
  serverWarnings?: string[];
  /** Job links in the email whose job closed (POST /jobs/status). */
  closedJobUrls?: string[];
  /** The rendered size from the server, for the size tip. */
  sizeBytes?: number;
}

// ---------- limits ----------

export const SUBJECT_TIP_LENGTH = 60;
export const MIN_BODY_PX = 14;
/** Text this long is body text (shorter is a label, like "EVENT"). */
const BODY_TEXT_MIN = 40;
const COLUMN_TEXT_MAX = 120;
const PICTURES_TEXT_MIN = 200;
const CHARS_PER_IMAGE = 100;
export const SIZE_TIP_BYTES = 70 * 1024;
/** The server warns from here on (render.service GMAIL_CLIP_BYTES). */
export const SIZE_CLIP_BYTES = 100 * 1024;
/** POST /jobs/status takes 1–50 links of at most 500 characters. */
export const JOB_LINKS_MAX = 50;
const JOB_LINK_LENGTH_MAX = 500;

export const SPAM_PHRASES = ['100% free', 'act now', 'guaranteed', 'risk-free', 'winner', 'earn money', 'click here'];
/** The editor's sample text for new blocks (AddBlockMenu/buttons.tsx), and "Company name". */
const DEFAULT_TEXTS = ['hello friend', 'my new text block', 'button', 'company name', 'hello world'];
const HOME_PAGE = /^https?:\/\/(www\.)?fitmyjob\.com\/?$/i;
/** A button whose words are about the website may go to its home page. */
const ABOUT_WEBSITE = /fitmyjob|website|web site|\bsite\b|home ?page|visit us/i;
const HEADING_PX: Record<string, number> = { h1: 32, h2: 24, h3: 20 };

// ---------- reading blocks ----------

type Block = TEditorConfiguration[string];
type Data = Record<string, any>;

const dataOf = (block: Block): Data => (block.data ?? {}) as Data;
const propsOf = (block: Block): Data => (dataOf(block).props ?? {}) as Data;
const styleOf = (block: Block): Data => (dataOf(block).style ?? {}) as Data;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };

/** The words of an Html block: tags out, the common entities decoded. */
export function htmlText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITIES[e])
    .replace(/\s+/g, ' ')
    .trim();
}

/** The words of a Markdown Text block: link and image text kept, marks and escapes out. */
export function markdownText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\\([\\`*_[\]<>#|~])/g, '$1')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .replace(/^\s{0,3}(#{1,6}\s+|[-+*]\s+|\d+\.\s+|>\s?)/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What a block shows as text; '' for blocks without words. */
export function visibleText(block: Block): string {
  const props = propsOf(block);
  switch (block.type) {
    case 'Heading':
    case 'Button':
      return str(props.text).trim();
    case 'Text':
      return props.markdown ? markdownText(str(props.text)) : str(props.text).replace(/\s+/g, ' ').trim();
    case 'Html':
      return htmlText(str(props.contents));
    default:
      return '';
  }
}

interface Link {
  url: string;
  kind: 'link' | 'image';
}

/** Every link and picture a block carries. */
export function linksOf(block: Block): Link[] {
  const props = propsOf(block);
  const out: Link[] = [];
  const add = (url: unknown, kind: Link['kind']) => {
    const u = str(url).trim();
    if (u) out.push({ url: u, kind });
  };
  switch (block.type) {
    case 'Button':
      add(props.url, 'link');
      break;
    case 'Image':
      add(props.url, 'image');
      add(props.linkHref, 'link');
      break;
    case 'Avatar':
      add(props.imageUrl, 'image');
      break;
    case 'Text':
      if (props.markdown) {
        for (const m of str(props.text).matchAll(/(!?)\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
          add(m[2], m[1] ? 'image' : 'link');
        }
      }
      break;
    case 'Html':
      for (const m of str(props.contents).matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
        add((m[2] ?? m[3] ?? '').replace(/&amp;/g, '&'), m[1].toLowerCase() === 'src' ? 'image' : 'link');
      }
      break;
  }
  return out;
}

/** The blocks the email shows, in reading order (a Columns block's unused columns are skipped). */
export function blocksInOrder(document: TEditorConfiguration): [string, Block][] {
  const out: [string, Block][] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    const block = document[id];
    if (!block || seen.has(id)) return;
    seen.add(id);
    if (id !== 'root') out.push([id, block]);
    const data = dataOf(block);
    if (block.type === 'EmailLayout') (data.childrenIds ?? []).forEach(visit);
    else if (block.type === 'Container') (data.props?.childrenIds ?? []).forEach(visit);
    else if (block.type === 'ColumnsContainer') {
      const count = data.props?.columnsCount === 3 ? 3 : 2;
      ((data.props?.columns ?? []) as { childrenIds?: string[] }[])
        .slice(0, count)
        .forEach((c) => (c?.childrenIds ?? []).forEach(visit));
    }
  };
  visit('root');
  return out;
}

function columnText(document: TEditorConfiguration, ids: string[]): number {
  let n = 0;
  const visit = (id: string, depth: number) => {
    const block = document[id];
    if (!block || depth > 20) return;
    n += visibleText(block).length;
    const data = dataOf(block);
    if (block.type === 'Container') (data.props?.childrenIds ?? []).forEach((c: string) => visit(c, depth + 1));
    if (block.type === 'ColumnsContainer') {
      ((data.props?.columns ?? []) as { childrenIds?: string[] }[]).forEach((c) =>
        (c?.childrenIds ?? []).forEach((cid) => visit(cid, depth + 1))
      );
    }
  };
  ids.forEach((id) => visit(id, 0));
  return n;
}

// ---------- small helpers ----------

/** `s`, cut to `max` characters. */
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
/** A short quote of `s` for a message. */
const quote = (s: string, max = 40) => `"${cut(s, max)}"`;

/** "a", "a and b", "a, b and 2 more". */
function listOf(items: string[], max = 3): string {
  if (items.length <= 1) return items.join('');
  if (items.length <= max) return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  return `${items.slice(0, max - 1).join(', ')} and ${items.length - (max - 1)} more`;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "[Venue address]" placeholders: square brackets around words, not a Markdown link. */
export function placeholdersIn(text: string): string[] {
  const cleaned = text
    .replace(/\\[[\]]/g, ' ') // an escaped bracket is meant to show
    .replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, ' '); // a Markdown link or image
  const found = new Set<string>();
  for (const m of cleaned.matchAll(/\[([^[\]\n]{1,80})\]/g)) {
    if (/[A-Za-z0-9]/.test(m[1])) found.add(`[${m[1].trim()}]`);
  }
  return [...found];
}

/** The placeholder text left in a link (a map search still for "[Venue address]"). */
function placeholdersInLink(url: string): string[] {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url.replace(/\+/g, ' '));
  } catch {
    // a broken escape: look at it as it is
  }
  return placeholdersIn(decoded);
}

/** What the subject shows: a merge tag as its fallback, or about a first name's length. */
function shownText(s: string): string {
  return s.replace(/\{\{\s*([\w.]+)\s*(?:\|([^}]*))?\}\}/g, (_tag: string, _name: string, fallback?: string) => fallback ?? 'Anjali');
}

/** A link to a job on the candidate app (`/jobs/<code>`), as POST /jobs/status reads it. */
export function isJobLink(url: string): boolean {
  if (url.length > JOB_LINK_LENGTH_MAX || url.includes('{{')) return false;
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && /^\/jobs\/[A-Za-z0-9-]+\/?$/.test(u.pathname);
  } catch {
    return false;
  }
}

/** The job links in an email, each once, at most 50 (the jobs/status limit). */
export function jobLinksIn(document: TEditorConfiguration): string[] {
  const links = new Set<string>();
  for (const [, block] of blocksInOrder(document)) {
    for (const l of linksOf(block)) if (l.kind === 'link' && isJobLink(l.url)) links.add(l.url);
  }
  return [...links].slice(0, JOB_LINKS_MAX);
}

// ---------- the rules ----------

interface Ctx {
  document: TEditorConfiguration;
  closed: Set<string>;
  textColor: string;
}

type BlockRule = (id: string, block: Block, ctx: Ctx) => Issue | null;

const problem = (id: string, message: string, at: { blockId?: string; field?: IssueField } = {}): Issue => ({
  id,
  level: 'problem',
  message,
  ...at,
});
const tip = (id: string, message: string, at: { blockId?: string; field?: IssueField } = {}): Issue => ({
  id,
  level: 'tip',
  message,
  ...at,
});

const imageMissing: BlockRule = (id, block) => {
  if (block.type !== 'Image' && block.type !== 'Avatar') return null;
  const props = propsOf(block);
  const url = str(block.type === 'Image' ? props.url : props.imageUrl).trim();
  if (url && url !== IMAGE_PLACEHOLDER) return null;
  return problem(`image-missing:${id}`, `This ${block.type === 'Avatar' ? 'avatar' : 'image'} has no picture yet. Upload one or paste its link.`, {
    blockId: id,
  });
};

const imageAlt: BlockRule = (id, block) => {
  if (block.type !== 'Image' && block.type !== 'Avatar') return null;
  if (str(propsOf(block).alt).trim()) return null;
  return problem(`image-alt:${id}`, "This image has no alt text. Describe it for people whose email app doesn't show pictures.", {
    blockId: id,
  });
};

const placeholderText: BlockRule = (id, block) => {
  if (!['Heading', 'Text', 'Button', 'Html'].includes(block.type)) return null;
  const props = propsOf(block);
  const raw = block.type === 'Html' ? htmlText(str(props.contents)) : str(props.text);
  const found = placeholdersIn(raw);
  if (!found.length) return null;
  return problem(`placeholder:${id}`, `Placeholder text left in: ${listOf(found)}.`, { blockId: id });
};

const linkPlaceholder: BlockRule = (id, block) => {
  const found = [...new Set(linksOf(block).flatMap((l) => placeholdersInLink(l.url)))];
  if (!found.length) return null;
  const what = block.type === 'Button' ? `The ${quote(str(propsOf(block).text).trim() || 'button')} link` : 'A link here';
  return problem(`link-placeholder:${id}`, `${what} still has placeholder text: ${listOf(found)}.`, { blockId: id });
};

const defaultText: BlockRule = (id, block) => {
  if (!['Heading', 'Text', 'Button', 'Html'].includes(block.type)) return null;
  const text = visibleText(block);
  const plain = text.toLowerCase().replace(/[.!?:]+$/, '').trim();
  if (!DEFAULT_TEXTS.includes(plain)) return null;
  return problem(`default-text:${id}`, `${quote(text)} is sample text. Write your own.`, { blockId: id });
};

const buttonLink: BlockRule = (id, block) => {
  if (block.type !== 'Button') return null;
  const props = propsOf(block);
  const label = str(props.text).trim() || 'This button';
  const url = str(props.url).trim();
  if (!url) return problem(`button-link:${id}`, `${quote(label)} has no link.`, { blockId: id });
  if (HOME_PAGE.test(url) && !ABOUT_WEBSITE.test(label)) {
    return problem(`button-link:${id}`, `${quote(label)} still goes to the FitMyJob home page. Add its real link.`, {
      blockId: id,
    });
  }
  return null;
};

const insecure: BlockRule = (id, block) => {
  const http = linksOf(block).find((l) => /^http:/i.test(l.url));
  if (!http) return null;
  return problem(
    `http:${id}`,
    http.kind === 'image'
      ? `A picture here loads over http (${cut(http.url, 48)}). Use its https link.`
      : `A link here uses http (${cut(http.url, 48)}). Use https.`,
    { blockId: id }
  );
};

const closedJob: BlockRule = (id, block, ctx) => {
  if (!ctx.closed.size) return null;
  const closed = linksOf(block).filter((l) => l.kind === 'link' && ctx.closed.has(l.url));
  if (!closed.length) return null;
  return problem(
    `closed-job:${id}`,
    `This job has closed or isn't public any more (${cut(closed[0].url, 56)}). Remove its card or pick another job.`,
    { blockId: id }
  );
};

const textContrast: BlockRule = (id, block, ctx) => {
  // Emoji and symbols carry their own colours: only letters and figures are checked.
  if (!['Heading', 'Text', 'Html'].includes(block.type) || !/[\p{L}\p{N}]/u.test(visibleText(block))) return null;
  const style = styleOf(block);
  const fg = toHex(style.color) ?? ctx.textColor;
  const bg = backgroundOf(ctx.document, id);
  const px = block.type === 'Heading' ? HEADING_PX[str(propsOf(block).level) || 'h2'] ?? 24 : Number(style.fontSize) || 16;
  const bold = block.type === 'Heading' ? style.fontWeight !== 'normal' : style.fontWeight === 'bold';
  const min = isLargeText(px, bold) ? 3 : 4.5;
  const ratio = contrastRatio(fg, bg);
  if (!(ratio < min)) return null;
  return tip(`contrast:${id}`, `This text has ${ratioText(ratio)} contrast with its background. Aim for at least ${min}:1.`, {
    blockId: id,
  });
};

const buttonContrast: BlockRule = (id, block) => {
  if (block.type !== 'Button') return null;
  const props = propsOf(block);
  const ratio = contrastRatio(toHex(props.buttonTextColor) ?? '#FFFFFF', toHex(props.buttonBackgroundColor) ?? '#999999');
  if (!(ratio < 4.5)) return null;
  return tip(`button-contrast:${id}`, `The button's text has ${ratioText(ratio)} contrast with the button. Aim for at least 4.5:1.`, {
    blockId: id,
  });
};

const smallText: BlockRule = (id, block) => {
  if (block.type !== 'Text' && block.type !== 'Html') return null;
  const px = Number(styleOf(block).fontSize);
  if (!px || px >= MIN_BODY_PX || visibleText(block).length < BODY_TEXT_MIN) return null;
  return tip(`small-text:${id}`, `Text at ${px} px is hard to read on phones. Use ${MIN_BODY_PX} px or more.`, { blockId: id });
};

const crampedColumns: BlockRule = (id, block, ctx) => {
  if (block.type !== 'ColumnsContainer') return null;
  const props = propsOf(block);
  if (props.columnsCount !== 3) return null;
  const columns = ((props.columns ?? []) as { childrenIds?: string[] }[]).slice(0, 3);
  if (columns.length < 3 || !columns.every((c) => columnText(ctx.document, c?.childrenIds ?? []) > COLUMN_TEXT_MAX)) return null;
  return tip(`columns:${id}`, 'Three columns of long text get cramped on phones. Use two columns, or shorten the text.', {
    blockId: id,
  });
};

/** One decimal, rounded down, so 4.47 never reads "4.5:1". */
const ratioText = (r: number) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`;

const BLOCK_RULES: BlockRule[] = [
  imageMissing,
  imageAlt,
  placeholderText,
  linkPlaceholder,
  defaultText,
  buttonLink,
  insecure,
  closedJob,
  textContrast,
  buttonContrast,
  smallText,
  crampedColumns,
];

function subjectIssues(subject: string): Issue[] {
  const s = subject.trim();
  if (!s) return [problem('subject-missing', 'There is no subject.', { field: 'subject' })];
  const out: Issue[] = [];
  const found = placeholdersIn(s);
  if (found.length) out.push(problem('subject-placeholder', `The subject still has placeholder text: ${listOf(found)}.`, { field: 'subject' }));
  const shown = shownText(s);
  if (shown.length > SUBJECT_TIP_LENGTH) {
    out.push(tip('subject-long', `The subject is ${shown.length} characters. Phones show about the first 40–60.`, { field: 'subject' }));
  }
  const letters = shown.replace(/[^A-Za-z]/g, '');
  const capitals = letters.replace(/[^A-Z]/g, '').length;
  if (letters.length >= 8 && capitals / letters.length > 0.6) {
    out.push(tip('subject-caps', 'The subject is mostly capitals. It reads as shouting, and spam filters notice it.', { field: 'subject' }));
  }
  if (/!{2,}/.test(s)) out.push(tip('subject-bangs', '"!!" in the subject looks like spam.', { field: 'subject' }));
  const lower = shown.toLowerCase();
  const spam = SPAM_PHRASES.filter((p) => new RegExp(`(^|[^a-z])${escapeRegExp(p)}([^a-z]|$)`).test(lower));
  if (spam.length) {
    out.push(
      tip('subject-spam', `The subject has ${listOf(spam.map((p) => `"${p}"`))}, which spam filters look for.`, { field: 'subject' })
    );
  }
  return out;
}

function preheaderIssues(preheader: string): Issue[] {
  const p = preheader.trim();
  if (!p) {
    return [tip('preheader-missing', 'No preheader. Inboxes then show the first words of the email after the subject.', { field: 'preheader' })];
  }
  const found = placeholdersIn(p);
  return found.length
    ? [problem('preheader-placeholder', `The preheader still has placeholder text: ${listOf(found)}.`, { field: 'preheader' })]
    : [];
}

function picturesIssue(blocks: [string, Block][]): Issue | null {
  const images = blocks.filter(([, b]) => b.type === 'Image').length;
  if (!images) return null;
  const chars = blocks.reduce((n, [, b]) => n + visibleText(b).length, 0);
  if (chars >= PICTURES_TEXT_MIN && images <= chars / CHARS_PER_IMAGE) return null;
  return tip(
    'pictures',
    `The email is mostly pictures: ${plural(images, 'image')} and ${plural(chars, 'character')} of text. Many email apps hide pictures at first, and spam filters prefer more text.`
  );
}

function sizeIssue(sizeBytes: number | undefined): Issue | null {
  if (!sizeBytes || sizeBytes <= SIZE_TIP_BYTES || sizeBytes > SIZE_CLIP_BYTES) return null;
  return tip(
    'size',
    `The email is ${Math.round(sizeBytes / 1024)} KB. Gmail cuts off emails over about 100 KB; keep it lighter.`
  );
}

/** Every issue: problems first, each group in reading order (subject, preheader, blocks, the whole email). */
export function checkEmail(input: CheckInput): Issue[] {
  const { document, subject, preheader, serverWarnings = [], closedJobUrls = [], sizeBytes } = input;
  const ctx: Ctx = { document, closed: new Set(closedJobUrls), textColor: layoutTextColor(document) };
  const blocks = blocksInOrder(document);

  const issues: Issue[] = [...subjectIssues(subject), ...preheaderIssues(preheader)];
  for (const [id, block] of blocks) {
    for (const rule of BLOCK_RULES) {
      const issue = rule(id, block, ctx);
      if (issue) issues.push(issue);
    }
  }
  const whole = [picturesIssue(blocks), sizeIssue(sizeBytes)].filter((i): i is Issue => !!i);
  issues.push(...whole);

  // The server's own words. Its http-picture warning repeats a block's, so that one goes.
  const localHttp = issues.some((i) => i.id.startsWith('http:'));
  serverWarnings.forEach((w, i) => {
    if (localHttp && /loads over http/i.test(w)) return;
    issues.push(problem(`server:${i}`, w));
  });

  return [...issues.filter((i) => i.level === 'problem'), ...issues.filter((i) => i.level === 'tip')];
}

export interface IssueCounts {
  problems: number;
  tips: number;
}

export function issueCounts(issues: Issue[]): IssueCounts {
  const problems = issues.filter((i) => i.level === 'problem').length;
  return { problems, tips: issues.length - problems };
}

/** "2 problems, 3 tips", "1 problem", "No problems, 2 tips" or "All clear". */
export function checkSummary({ problems, tips }: IssueCounts): string {
  if (!problems && !tips) return 'All clear';
  if (!tips) return plural(problems, 'problem');
  return `${problems ? plural(problems, 'problem') : 'No problems'}, ${plural(tips, 'tip')}`;
}
