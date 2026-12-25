// FitMyJob addition (docs/email-marketing-ses 2.1): the documents a new template can start
// from. None has a footer: the server appends the locked footer (reason, unsubscribe link,
// postal address) when it renders (locked 26). Greetings use {{firstName|there}} (locked 27).
// This file imports no UI code, so the templates list can show the choices cheaply.
import type { TEditorConfiguration } from './documents/editor/core';

export type StarterKey = 'blank' | 'newsletter' | 'job_alert' | 'announcement';

export interface Starter {
  key: StarterKey;
  label: string;
  description: string;
  subject: string;
  preheader: string;
  document: () => TEditorConfiguration;
}

const NAVY = '#051E3A';
const TEXT = '#1F2937';
const MUTED = '#475569';
const CARD = '#F8FAFC';
const CARD_BORDER = '#E2E8F0';
const SITE = 'https://fitmyjob.com';

type Padding = { top: number; right: number; bottom: number; left: number };
const pad = (top: number, right: number, bottom: number, left: number): Padding => ({ top, right, bottom, left });

function layout(childrenIds: string[]): TEditorConfiguration['root'] {
  return {
    type: 'EmailLayout',
    data: {
      backdropColor: '#F1F5F9',
      canvasColor: '#FFFFFF',
      textColor: TEXT,
      fontFamily: 'MODERN_SANS',
      childrenIds,
    },
  };
}

const brandBar = (): TEditorConfiguration[string] => ({
  type: 'Heading',
  data: {
    props: { text: 'FitMyJob', level: 'h3' },
    style: { color: '#FFFFFF', backgroundColor: NAVY, padding: pad(20, 24, 20, 24) },
  },
});

const heading = (text: string, level: 'h1' | 'h2' | 'h3', padding = pad(24, 24, 8, 24)): TEditorConfiguration[string] => ({
  type: 'Heading',
  data: { props: { text, level }, style: { color: NAVY, padding } },
});

const text = (
  value: string,
  opts: { color?: string; fontSize?: number; bold?: boolean; padding?: Padding } = {}
): TEditorConfiguration[string] => ({
  type: 'Text',
  data: {
    props: { text: value },
    style: {
      color: opts.color ?? TEXT,
      fontSize: opts.fontSize ?? 16,
      fontWeight: opts.bold ? 'bold' : 'normal',
      padding: opts.padding ?? pad(8, 24, 8, 24),
    },
  },
});

const button = (
  label: string,
  url: string,
  opts: { size?: 'small' | 'medium'; align?: 'left' | 'center'; padding?: Padding } = {}
): TEditorConfiguration[string] => ({
  type: 'Button',
  data: {
    props: {
      text: label,
      url,
      size: opts.size ?? 'medium',
      buttonStyle: 'rounded',
      buttonBackgroundColor: NAVY,
      buttonTextColor: '#FFFFFF',
    },
    style: { textAlign: opts.align ?? 'left', padding: opts.padding ?? pad(16, 24, 16, 24) },
  },
});

const divider = (): TEditorConfiguration[string] => ({
  type: 'Divider',
  data: { props: { lineColor: CARD_BORDER }, style: { padding: pad(16, 24, 16, 24) } },
});

const spacer = (height: number): TEditorConfiguration[string] => ({
  type: 'Spacer',
  data: { props: { height } },
});

/** One job card: an inset Container holding a bordered Container with Text, Text and a Button. */
function jobCard(n: number, title: string, meta: string): TEditorConfiguration {
  const id = `block-job-${n}`;
  return {
    [`${id}-wrap`]: {
      type: 'Container',
      data: { style: { padding: pad(0, 24, 0, 24) }, props: { childrenIds: [id] } },
    },
    [id]: {
      type: 'Container',
      data: {
        style: { backgroundColor: CARD, borderColor: CARD_BORDER, borderRadius: 8, padding: pad(16, 16, 16, 16) },
        props: { childrenIds: [`${id}-title`, `${id}-meta`, `${id}-button`] },
      },
    },
    [`${id}-title`]: text(title, { bold: true, padding: pad(0, 0, 4, 0) }),
    [`${id}-meta`]: text(meta, { color: MUTED, fontSize: 14, padding: pad(0, 0, 12, 0) }),
    [`${id}-button`]: button('View job', `${SITE}/`, { size: 'small', padding: pad(0, 0, 0, 0) }),
  };
}

function jobAlert(): TEditorConfiguration {
  return {
    root: layout([
      'block-brand',
      'block-title',
      'block-intro',
      'block-job-1-wrap',
      'block-gap-1',
      'block-job-2-wrap',
      'block-gap-2',
      'block-job-3-wrap',
      'block-all-jobs',
    ]),
    'block-brand': brandBar(),
    'block-title': heading('New jobs for you, {{firstName|there}}', 'h2'),
    'block-intro': text(
      'We found openings that match your profile. Open a job to see the details and apply.',
      { color: MUTED, padding: pad(0, 24, 16, 24) }
    ),
    ...jobCard(1, 'Sales Executive', 'Company name · Kochi · ₹3–4 LPA'),
    'block-gap-1': spacer(12),
    ...jobCard(2, 'Customer Support Associate', 'Company name · Bengaluru · ₹2.5–3.5 LPA'),
    'block-gap-2': spacer(12),
    ...jobCard(3, 'Accountant', 'Company name · Kozhikode · ₹3–5 LPA'),
    'block-all-jobs': button('See all jobs', `${SITE}/`, { align: 'center', padding: pad(24, 24, 32, 24) }),
  };
}

function newsletter(): TEditorConfiguration {
  return {
    root: layout([
      'block-brand',
      'block-title',
      'block-greeting',
      'block-intro',
      'block-divider-1',
      'block-section-1',
      'block-section-1-text',
      'block-section-1-button',
      'block-divider-2',
      'block-section-2',
      'block-section-2-text',
      'block-sign-off',
    ]),
    'block-brand': brandBar(),
    'block-title': heading('This month at FitMyJob', 'h2'),
    'block-greeting': text('Hi {{firstName|there}},'),
    'block-intro': text("Here's what's new on FitMyJob this month, and one tip to help your next application."),
    'block-divider-1': divider(),
    'block-section-1': heading('Hiring now', 'h3', pad(8, 24, 0, 24)),
    'block-section-1-text': text('Companies near you are hiring for sales, support and accounts roles. Your profile shows them the skills they are looking for.'),
    'block-section-1-button': button('Browse jobs', `${SITE}/`),
    'block-divider-2': divider(),
    'block-section-2': heading('Career tip', 'h3', pad(8, 24, 0, 24)),
    'block-section-2-text': text('Add a short summary to the top of your profile. Recruiters read it first.'),
    'block-sign-off': text('Team FitMyJob', { color: MUTED, padding: pad(16, 24, 32, 24) }),
  };
}

function announcement(): TEditorConfiguration {
  return {
    root: layout(['block-brand', 'block-title', 'block-body', 'block-cta', 'block-sign-off']),
    'block-brand': brandBar(),
    'block-title': heading('Big news, {{firstName|there}}', 'h1', pad(32, 24, 8, 24)),
    'block-body': text('Tell people what changed and why it matters to them, in two or three short sentences.'),
    'block-cta': button('Find out more', `${SITE}/`, { padding: pad(16, 24, 24, 24) }),
    'block-sign-off': text('Team FitMyJob', { color: MUTED, padding: pad(8, 24, 32, 24) }),
  };
}

function blank(): TEditorConfiguration {
  return { root: layout([]) };
}

export const STARTERS: Starter[] = [
  {
    key: 'blank',
    label: 'Blank',
    description: 'An empty email.',
    subject: '',
    preheader: '',
    document: blank,
  },
  {
    key: 'newsletter',
    label: 'Newsletter',
    description: 'A greeting, two sections with headings and a sign-off.',
    subject: 'This month at FitMyJob',
    preheader: "What's new, and one tip for your next application",
    document: newsletter,
  },
  {
    key: 'job_alert',
    label: 'Job alert',
    description: 'A heading and three job cards, each with a View job button.',
    subject: 'New jobs for you, {{firstName|there}}',
    preheader: 'Openings that match your profile',
    document: jobAlert,
  },
  {
    key: 'announcement',
    label: 'Announcement',
    description: 'One big heading, a short message and a button.',
    subject: 'Big news from FitMyJob',
    preheader: '',
    document: announcement,
  },
];

/** The starter for a `?starter=` value; Blank for anything unknown. */
export function starterFor(key: string | null | undefined): Starter {
  return STARTERS.find((s) => s.key === key) ?? STARTERS[0];
}
