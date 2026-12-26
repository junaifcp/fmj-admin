// A starter or an editor document rendered in the browser with the same renderer the server
// uses (docs/email-marketing-ses 2.7), for thumbnails and the Brand kit sample. It has no
// footer and the merge tags are left as written: the server's preview is the exact email.
// Only lazy pages import this, so react-dom/server stays out of the main and list chunks.
import { renderToStaticMarkup, type TReaderDocument } from "@usewaypoint/email-builder";
import type { TEditorConfiguration } from "@/features/email-builder/documents/editor/core";
import { starterContent, type BrandKitFields, type Starter } from "@/features/email-builder/starters";

export function documentHtml(document: TEditorConfiguration): string {
  return renderToStaticMarkup(document as unknown as TReaderDocument, { rootBlockId: "root" });
}

export function starterHtml(starter: Starter, brand: BrandKitFields, theme?: string | null): string {
  return documentHtml(starterContent(starter, brand, { theme }).document);
}
