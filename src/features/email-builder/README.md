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
- **Image upload** (`ImageSidebarPanel.tsx`, new `EditorServices.ts`): an Upload button
  calls the page's `onUploadImage(file)` (`POST /admin/marketing/images`). An `http:`
  URL gets a warning.
- **No external placeholders** (`documents/editor/core.tsx`, `AddBlockMenu/buttons.tsx`):
  a new Image block shows an inline SVG instead of placehold.co, and new Button/Avatar
  blocks don't point at Waypoint's sites.
- **`getConfiguration`**: always the empty email (no `#sample/…` or `#code/…` hashes).

### Design tools (2.8, locked 48)

Everything below inserts or restyles the 11 standard blocks; no block type was added.

- **Add menu** (`AddBlockMenu/index.tsx`, `BlocksMenu.tsx`, new `SectionsMenu.tsx`): the
  menu is a Popover (not a Menu, whose type-to-find would steal typing from the rename
  dialog) inside `StopClicks`, with **Blocks** and **Sections** tabs; it opens on the tab
  used last. Sections shows the built-ins (`sections.ts`) and **My sections** (Rename,
  Delete). `AddBlockButton` takes `onSelectFragment` and owns the job picker, so the
  picker outlives the menu. Each spot carries `data-slot="parent:column:index"` for checks.
- **Inserting a fragment** (`EditorChildrenIds/index.tsx`, `ColumnsContainerEditor.tsx`):
  `insertFragment()` at the spot, with fresh ids; each column passes its `columnIndex`.
- **Ids** (`cloneDocumentBlock.ts`, `EditorChildrenIds/index.tsx`): `newBlockId()` from
  `fragments.ts` instead of `block-${Date.now()}`, which repeated within a millisecond.
- **Save as section** (`block-wrappers/TuneMenu.tsx`, new `SaveSectionDialog.tsx`): on a
  Container or Columns block, when the page passes `saveSection`.
- **Themes** (`EmailLayoutSidebarPanel.tsx`, new `ThemeRow.tsx`): "Style the whole email"
  and Apply brand, with Undo in a snackbar. The panel's fields remount after a theme;
  the font field now shows the document's font (upstream always showed Modern sans).
- **Swatches** (`ColorInput/Picker.tsx`, `Swatch.tsx`): Brand, In this email and Neutrals
  rows (`swatches.ts`) replace `DEFAULT_PRESET_COLORS`.
- **Button presets** (`ButtonSidebarPanel.tsx`): chips from `buttonPresets.ts`.
- **Text bar** (`TextSidebarPanel.tsx`, `TextInput.tsx`, new `helpers/MarkdownToolbar.tsx`):
  `TextInput` takes `renderToolbar`; a tool's change reports `{ tool: true }`, which turns
  Markdown on. New Text blocks start with `markdown: true` (`AddBlockMenu/buttons.tsx`).
- **Images** (`ImageSidebarPanel.tsx`, new `ImageLibraryDialog.tsx`): resize before upload
  (`resizeImage.ts`), the size goes to `onUploadImage(file, size)`, Choose from library,
  and an alt-text hint and warning. A new picture of known size sets its width (at most
  600 px less the side padding) and an auto height.
- **`core.tsx`**: the Image placeholder lives in `documents/editor/imagePlaceholder.ts`
  since 2.10 (section previews and the Email check use it without loading the editor).

### Editor comfort (2.9)

- **Undo and redo** (`documents/editor/EditorContext.ts`): the store keeps `past` and
  `future` (100 each). Every document change through the actions is a step, except that a
  change to the same single block within 600 ms of the last one joins it (typing is one
  step). `replaceDocument(doc, select?)` sets the whole document as one step; `undo()`,
  `redo()`, `useCanUndo()`, `useCanRedo()`. Undo and redo bump `revision`, and the panels
  are keyed by it (`ConfigurationPanel/index.tsx`, `StylesPanel.tsx`), because their fields
  keep their own state. A document the page puts in (`EmailBuilderEditor`'s reset:
  another template, a restored draft or version) starts a new history (`replacedByPage`).
  ThemeRow's snackbar Undo is the store's undo.
- **Block operations** (new `documents/editor/blockOps.ts`): `findParent`, `moveUp`,
  `moveDown`, `duplicateBlock`, `removeBlock` and `moveBlock`, pure, taken out of
  `TuneMenu.tsx`. Each gives the same object back when nothing changes, so a refused move
  makes no undo step. Delete now removes the blocks inside the deleted one too (upstream
  left them in the document, unused), and duplicate no longer changes the old document's
  parent in place.
- **Drag-and-drop** (new `dnd/`): `EditorDndProvider` (dnd-kit, around the canvas in
  `TemplatePanel/index.tsx`), with pointer (4 px before it starts) and keyboard sensors
  and an overlay with the block's name. `DropSlot` sits over every add-block spot (24 px,
  no clicks) and shows a 2 px line. The slots inside the dragged block and the two beside
  it are off, a pointer over the dragged block drops nothing, and a drop calls `moveBlock`.
  Only the editor's own scroll boxes auto-scroll. Built on `@dnd-kit/core` only.
- **Handles** (`EditorBlockWrapper.tsx`, `TuneMenu.tsx`, new `tuneMenuSx.ts`,
  `dnd/DragHandle.tsx`): the ⋮⋮ handle is at the top of the selected block's menu; any
  other block shows a handle of its own while it is the innermost block under the mouse
  (`hoveredBlockId` in the store). The hover outline follows the innermost block too.
  Below md the menu is a row inside the block's top-right corner (the canvas is the
  screen's width there, so a menu left of it would be cut off).
- **Shortcuts** (new `useEditorShortcuts.ts`, `App/index.tsx`): on the editor's container
  (`tabIndex -1`, so a click in the editor puts focus there). Not in a field, a control
  that has keys of its own, or a dialog or menu portalled out of the editor.
- **Toolbar** (`TemplatePanel/index.tsx`, new `UndoRedoButtons.tsx`, `MainTabsGroup.tsx`):
  Undo and Redo; on a phone the tabs are narrower so they fit.
- **Phone** (`InspectorDrawer/index.tsx`): below md the open settings panel covers the
  toolbar's toggle, so it has a close button of its own.

### Email check (2.10)

- **Rules** (new `emailCheck.ts`, pure): `checkEmail({ document, subject, preheader,
  serverWarnings?, closedJobUrls?, sizeBytes? })` gives `Issue[]` (`{ id, level: 'problem'
  | 'tip', blockId?, field?, message }`), problems first, each group in reading order.
  Each rule is a small function (`BLOCK_RULES`, `subjectIssues`, `preheaderIssues`,
  `picturesIssue`, `sizeIssue`). It only reads the blocks the email shows (a Columns
  block's unused columns are skipped). Also `jobLinksIn(document)` (the `/jobs/<code>`
  links for `POST /jobs/status`, at most 50), `issueCounts` and `checkSummary`.
- **Contrast** (new `contrast.ts`): `contrastRatio(fg, bg)` (WCAG 2.1, the brand kit's
  maths; NaN for a colour that isn't hex, so nothing is reported), `backgroundOf(doc, id)`
  (the block's own background, else the nearest Container's or Columns block's, else the
  canvas) and `isLargeText` (24 px, or 18.66 px bold, needs 3:1).
- **`EmailBuilderEditor`** takes a ref: `selectBlock(id)` shows the editor tab, selects
  the block (which opens its settings) and scrolls it into view.
- The page side is `components/admin/marketing/EmailCheckPanel.tsx` and
  `useEmailCheck.ts`.

## FitMyJob files

- `EmailBuilderEditor.tsx`: the one component pages use. It wraps `App` in its own store,
  `EditorServicesProvider` and `ThemeProvider`, inside `.fmj-email-builder`.
- `editor.css`: every fix for MUI next to Tailwind, scoped to `.fmj-email-builder`. Never
  put editor fixes in global CSS.
- `starters/` (2.7): the 17 designed starters (Candidates, Employers, Events, Occasions and
  the basics), built from the brand kit with the shared pieces in `blocks.ts`. Every piece
  is an arrangement of the 11 standard blocks (locked 48), and none has a footer: the
  server adds it. No UI code, so the list and the gallery can import it cheaply.
- `MergeTagMenu.tsx`, `EditorServices.ts`: see above. Since 2.8 the services also carry
  the brand kit and the design services (sections, job search, image library);
  `EmailBuilderEditor` takes them as `designServices`. Code under `App/` and `documents/`
  reaches the admin API only through them.
- 2.8, pure (no React): `documents/editor/fragments.ts` (`newBlockId`, `insertFragment`,
  `extractFragment`), `sections.ts` (the built-in sections), `themes.ts` (`applyTheme`,
  `applyBrand`), `jobCards.ts`, `swatches.ts`, `buttonPresets.ts`, `markdownTools.ts`,
  `resizeImage.ts`.
- 2.8, components: `JobPickerDialog.tsx`, `FragmentPreview.tsx` (a section drawn with the
  Reader and scaled to its card), `StopClicks.tsx` (stops a portal's clicks from
  selecting the block around it).
- 2.9: `documents/editor/blockOps.ts` (pure), `dnd/` (`EditorDndProvider`, `DropSlot`,
  `DragHandle`, `dragState.ts`), `useEditorShortcuts.ts`,
  `App/TemplatePanel/UndoRedoButtons.tsx`, `block-wrappers/tuneMenuSx.ts`.
- 2.10, pure: `emailCheck.ts`, `contrast.ts`, `documents/editor/imagePlaceholder.ts`.

When you update from upstream, diff this folder against the new upstream
`examples/vite-emailbuilder-mui/src` and carry the changes above forward.
