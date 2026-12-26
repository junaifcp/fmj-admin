// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): the built-in sections of the
// editor's Sections tab, made from the starters' pieces (starters/blocks.ts) with the brand
// kit. Each is a fragment under one Container or Columns block, so it is inserted, saved
// and rendered like anything hand-made. Placeholder text is in [brackets]; pictures start
// as the editor's placeholder (no URL) and the Email check (2.10) flags both.
import type { DocumentFragment } from './documents/editor/fragments';
import type { SectionCategory } from './EditorServices';
import { type BrandKitFields, tint } from './starters/brand';
import { CANDIDATE_APP, Composer, pad, SIDE } from './starters/blocks';

export type SectionItem = {
  key: string;
  label: string;
  /** Builds the fragment with the brand. Missing for an action (Insert jobs…). */
  build?: (brand: BrandKitFields) => DocumentFragment;
  action?: 'insert-jobs';
};

export type SectionGroup = {
  key: SectionCategory;
  label: string;
  items: SectionItem[];
};

/** A one-off Composer whose last piece is the section. */
function section(make: (c: Composer, brand: BrandKitFields) => string): (brand: BrandKitFields) => DocumentFragment {
  return (brand) => {
    const c = new Composer(brand);
    return c.fragment(make(c, brand));
  };
}

const FEATURES = [
  { icon: '⚡', title: '[First point]', text: '[One line about it.]' },
  { icon: '🎯', title: '[Second point]', text: '[One line about it.]' },
  { icon: '🤝', title: '[Third point]', text: '[One line about it.]' },
];

export const SECTION_GROUPS: SectionGroup[] = [
  {
    key: 'headers',
    label: 'Headers',
    items: [
      { key: 'header_logo', label: 'Logo', build: section((c) => c.header()) },
      {
        key: 'header_logo_link',
        label: 'Logo + link',
        build: section((c, brand) => {
          const mark = brand.logo.url
            ? c.image({
                url: brand.logo.url,
                alt: brand.logo.alt || 'FitMyJob',
                width: Math.min(brand.logo.width, 160),
                href: brand.websiteUrl,
                align: 'left',
                padding: pad(0, 0, 0, 0),
              })
            : c.heading(brand.logo.alt || 'FitMyJob', { level: 'h3', padding: pad(0, 0, 0, 0) });
          const link = c.htmlLink('Open FitMyJob →', CANDIDATE_APP, { align: 'right', padding: pad(0, 0, 0, 0) });
          return c.columns([[mark], [link]], { align: 'middle', style: { padding: pad(20, SIDE, 20, SIDE) } });
        }),
      },
    ],
  },
  {
    key: 'heroes',
    label: 'Heroes',
    items: [
      {
        key: 'hero_band',
        label: 'Colour band',
        build: section((c, brand) =>
          c.hero({
            title: '[Your headline]',
            text: '[One or two lines on what this email is about.]',
            button: { label: '[Button text]', url: brand.websiteUrl },
          })
        ),
      },
      {
        key: 'hero_image',
        label: 'Image + heading',
        build: section((c, brand) =>
          c.container(
            [
              c.image({ url: null, alt: '', padding: pad(0, 0, 0, 0) }),
              c.heading('[Your headline]', { level: 'h1', padding: pad(24, SIDE, 8, SIDE) }),
              c.text('[One or two lines on what this email is about.]'),
              c.button('[Button text]', brand.websiteUrl),
            ],
            { padding: pad(0, 0, 8, 0) }
          )
        ),
      },
      {
        key: 'hero_centred',
        label: 'Centred',
        build: section((c, brand) =>
          c.container(
            [
              c.heading('[Your headline]', { level: 'h1', align: 'center', padding: pad(32, SIDE, 8, SIDE) }),
              c.text('[One or two lines on what this email is about.]', { align: 'center', size: 17 }),
              c.button('[Button text]', brand.websiteUrl, { align: 'center', size: 'large', padding: pad(16, SIDE, 32, SIDE) }),
            ],
            { padding: pad(0, 0, 0, 0) }
          )
        ),
      },
    ],
  },
  {
    key: 'content',
    label: 'Content',
    items: [
      {
        key: 'content_heading_text',
        label: 'Heading + text',
        build: section((c) =>
          c.container([c.heading('[Heading]'), c.text('[A short paragraph. Keep it to two or three sentences.]')], {
            padding: pad(0, 0, 8, 0),
          })
        ),
      },
      {
        key: 'content_image_text',
        label: 'Image + text',
        build: section((c, brand) =>
          c.columns(
            [
              [c.image({ url: null, alt: '', padding: pad(0, 0, 0, 0) })],
              [
                c.heading('[Heading]', { level: 'h3', padding: pad(0, 0, 6, 0) }),
                c.text('[Two or three lines about the picture.]', { padding: pad(0, 0, 8, 0) }),
                c.button('[Button text]', brand.websiteUrl, { size: 'small', padding: pad(0, 0, 0, 0) }),
              ],
            ],
            { align: 'middle', gap: 20 }
          )
        ),
      },
      { key: 'content_features_2', label: '2 feature columns', build: section((c) => c.featureColumns(FEATURES.slice(0, 2))) },
      { key: 'content_features_3', label: '3 feature columns', build: section((c) => c.featureColumns(FEATURES)) },
    ],
  },
  {
    key: 'jobs',
    label: 'Jobs',
    items: [{ key: 'jobs_insert', label: 'Insert jobs…', action: 'insert-jobs' }],
  },
  {
    key: 'social_proof',
    label: 'Social proof',
    items: [
      {
        key: 'proof_stats',
        label: 'Stats row',
        build: section((c) =>
          c.statsRow([
            { value: '[10,000+]', label: '[candidates]' },
            { value: '[500+]', label: '[companies hiring]' },
            { value: '[48 hrs]', label: '[to first applicants]' },
          ])
        ),
      },
      {
        key: 'proof_testimonial',
        label: 'Testimonial',
        build: section((c) =>
          c.testimonial({ quote: '[What they said, in one or two sentences.]', name: '[Name]', role: '[Role, Company]' })
        ),
      },
    ],
  },
  {
    key: 'cta',
    label: 'Calls to action',
    items: [
      {
        key: 'cta_banner',
        label: 'CTA banner',
        build: section((c, brand) =>
          c.card(
            [
              c.heading('[Ready to start?]', { level: 'h2', align: 'center', padding: pad(0, 0, 6, 0) }),
              c.text('[One line on what happens when they click.]', { align: 'center', padding: pad(0, 0, 12, 0) }),
              c.button('[Button text]', brand.websiteUrl, { align: 'center', padding: pad(0, 0, 0, 0) }),
            ],
            { background: tint(brand.colors.primary, 0.9), border: null, radius: 12, padding: pad(24, 24, 24, 24) }
          )
        ),
      },
      {
        key: 'cta_offer',
        label: 'Offer box',
        build: section((c) =>
          c.offerBox({ title: '[The offer]', text: '[What they get, in one line.]', until: '[Until 31 January]' })
        ),
      },
      {
        key: 'cta_app',
        label: 'App line',
        build: section((c) =>
          c.card(
            [
              c.text(
                '**FitMyJob on your phone.** Open app.fitmyjob.com and tap Install (or Add to Home Screen) for job alerts and one-tap applying.',
                { padding: pad(0, 0, 10, 0) }
              ),
              c.button('Open FitMyJob', CANDIDATE_APP, { size: 'small', padding: pad(0, 0, 0, 0) }),
            ],
            { padding: pad(16, 20, 16, 20) }
          )
        ),
      },
    ],
  },
  {
    key: 'events',
    label: 'Events',
    items: [
      {
        key: 'event_card',
        label: 'Event card',
        build: section((c) =>
          c.eventCard({
            name: '[Event name]',
            date: '[Saturday, 10 January 2027]',
            time: '[9:30 am – 4 pm]',
            place: '[Venue address]',
            map: true,
            calendar: true,
          })
        ),
      },
      {
        key: 'event_agenda',
        label: 'Agenda',
        build: section((c) => {
          const rows = [
            ['[9:30 am]', '[Doors open]', '[Registration and coffee.]'],
            ['[10:00 am]', '[First session]', '[Who speaks and about what.]'],
            ['[1:00 pm]', '[Lunch]', '[Where it is served.]'],
          ].map(([time, title, line]) =>
            c.columns(
              [
                [c.text(`**${time}**`, { padding: pad(0, 0, 0, 0) })],
                [c.text(`**${title}**\n${line}`, { padding: pad(0, 0, 0, 0) })],
              ],
              { widths: [96, null, null], gap: 12, style: { padding: pad(6, 0, 6, 0) } }
            )
          );
          return c.container([c.heading('[Agenda]', { padding: pad(16, 0, 4, 0) }), ...rows], {
            padding: pad(0, SIDE, 8, SIDE),
          });
        }),
      },
    ],
  },
  {
    key: 'signoffs',
    label: 'Sign-offs',
    items: [
      {
        key: 'signoff_social',
        label: 'Sign-off + social row',
        build: section((c) => c.container(c.closing(), { padding: pad(0, 0, 0, 0) })),
      },
      {
        key: 'signoff_avatar',
        label: 'Sign-off with photo',
        build: section((c, brand) =>
          c.columns(
            [
              [c.avatar({ url: brand.logo.url || `${CANDIDATE_APP}/images/android-chrome-192x192.png`, alt: '[Your name]' })],
              [c.text(`Best wishes,\n**[Your name]**\n[Your role], ${brand.signOff || 'Team FitMyJob'}`, { padding: pad(0, 0, 0, 0) })],
            ],
            { widths: [64, null, null], gap: 12, align: 'middle', style: { padding: pad(16, SIDE, 16, SIDE) } }
          )
        ),
      },
    ],
  },
];

/** Every built-in section that is a fragment (not an action), for checks and previews. */
export function allSectionItems(): SectionItem[] {
  return SECTION_GROUPS.flatMap((g) => g.items);
}
