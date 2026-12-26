// FitMyJob change (docs/email-marketing-ses 2.1, moved here in 2.10): an inline placeholder
// for an Image block without a URL (upstream loads one from placehold.co). It is shown in
// the editor only and never saved. A plain .ts file, so the Email check can compare with
// it without loading the editor.
export const IMAGE_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300" viewBox="0 0 600 300">' +
      '<rect width="600" height="300" fill="#F1F5F9"/>' +
      '<text x="300" y="158" font-family="Arial, sans-serif" font-size="22" fill="#94A3B8" text-anchor="middle">' +
      'Upload an image or paste its URL</text></svg>'
  );
