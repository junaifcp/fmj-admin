# Email builder (EmailBuilder.js copy)

The template editor for email marketing (docs/email-marketing-ses, phase 2.1).

## Where it came from

- Repo: https://github.com/usewaypoint/email-builder-js
- Folder: `examples/vite-emailbuilder-mui/src`
- Commit: `ce3e610749fc80d7e999b20e28f6e775bfe09da7` (`main`, 2026-02-09, "Fix directory name in README for local setup (#185)")
- Licence: MIT, © 2024 Waypoint (Metaccountant, Inc.). `LICENSE` here is the upstream file, unchanged.

The npm packages (`@usewaypoint/email-builder`, `block-*`, `document-core`) are the
versions the example's `package.json` pins. `highlight.js` and `prettier` are left out.

## What we kept and dropped

- **Kept:** `App/InspectorDrawer`, `App/TemplatePanel`, `documents/` (blocks + editor store),
  `getConfiguration`, `theme.ts`.
- **Dropped:** `App/SamplesDrawer`, the Waypoint samples (only `empty-email-message.ts` is
  kept), `favicon`, `main.tsx`, `vite-env.d.ts`, `TemplatePanel/ShareButton.tsx`,
  `TemplatePanel/HtmlPanel.tsx` and `helper/highlighters.tsx`.

## What we changed

- **Store per mount** (`documents/editor/EditorContext.tsx`): the module-level zustand
  store is now `createEditorStore()` + `EditorStoreProvider`, so two editors never share
  state. Setters moved to `useEditorActions()`; every call site that imported a setter
  uses that hook now. No samples-drawer state.
- **Layout** (`App/index.tsx`, `App/InspectorDrawer/index.tsx`): the drawer is
  positioned inside the editor container instead of the window. Below 900 px it starts
  closed and overlays the canvas.
- **Tabs** (`App/TemplatePanel/*`): Edit / Quick preview / JSON. No HTML tab and no
  Share button: the admin's Preview dialog is the server render, which is what is sent.
  The JSON panel is a plain `<pre>` (no highlight.js, no prettier).
- **Theme** (`theme.ts`): FitMyJob navy (`#051E3A`) and the admin's Inter font. No
  `MuiCssBaseline` override; the editor never mounts `CssBaseline`.
- **Footer strip** (`documents/blocks/EmailLayout/EmailLayoutEditor.tsx`): a grey,
  non-editable "Footer added when sent" row under the document. It is not part of the
  document: the server adds the real footer when it renders (locked 26).
- **Merge tags** (`TextInput.tsx`, `TextSidebarPanel.tsx`, `HeadingSidebarPanel.tsx`,
  `ButtonSidebarPanel.tsx`, new `MergeTagMenu.tsx`): Text and Heading content get an
  "Insert merge tag" menu; the Button URL field offers only `{{unsubscribeUrl}}`.
- **Image upload** (`ImageSidebarPanel.tsx`, new `EditorServices.tsx`): an Upload button
  calls the page's `onUploadImage(file)` (`POST /admin/marketing/images`). An `http:`
  URL gets a warning.
- **No external placeholders** (`documents/editor/core.tsx`, `AddBlockMenu/buttons.tsx`):
  a new Image block shows an inline SVG instead of placehold.co, and new Button/Avatar
  blocks don't point at Waypoint's sites.
- **`getConfiguration`**: always the empty email (no `#sample/…` or `#code/…` hashes).

## FitMyJob files

- `EmailBuilderEditor.tsx`: the one component pages use. It wraps `App` in its own store,
  `EditorServicesProvider` and `ThemeProvider`, inside `.fmj-email-builder`.
- `editor.css`: every fix for MUI next to Tailwind, scoped to `.fmj-email-builder`. Never
  put editor fixes in global CSS.
- `starters.ts`: Blank, Newsletter, Job alert and Announcement documents (no footer).
- `MergeTagMenu.tsx`, `EditorServices.tsx`: see above.

When you update from upstream, diff this folder against the new upstream
`examples/vite-emailbuilder-mui/src` and carry the changes above forward.
