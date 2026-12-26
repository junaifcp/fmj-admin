// FitMyJob addition (docs/email-marketing-ses 2.8): pictures sized for email before they
// are uploaded. A JPEG, PNG or WebP over 500 KB or wider than 1,200 px is redrawn at most
// 1,200 px wide (twice the 600 px email, sharp on phones). A PNG stays PNG when the result
// is under 2 MB, else it becomes JPEG at 0.85; JPEG and WebP keep their type at 0.85. A GIF
// is never redrawn (it may be animated). The size goes with the upload, for the library.

export const EMAIL_IMAGE_MAX_WIDTH = 1200;
const REDRAW_OVER_BYTES = 500 * 1024;
const PNG_MAX_BYTES = 2 * 1024 * 1024;
const QUALITY = 0.85;

export type SizedImage = { file: File; width?: number; height?: number };

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function renamed(name: string, type: string): string {
  const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
  const base = name.replace(/\.[A-Za-z0-9]+$/, '') || 'image';
  return `${base}.${ext}`;
}

async function sizeOf(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/**
 * The file to upload and its size. A file the browser can't read goes up as it is (the
 * server checks it), without a size.
 */
export async function resizeForEmail(file: File): Promise<SizedImage> {
  if (file.type === 'image/gif') {
    const size = await sizeOf(file);
    return { file, ...(size ?? {}) };
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return { file };

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { file };
  }
  const { width, height } = bitmap;
  if (file.size <= REDRAW_OVER_BYTES && width <= EMAIL_IMAGE_MAX_WIDTH) {
    bitmap.close();
    return { file, width, height };
  }

  const scale = Math.min(1, EMAIL_IMAGE_MAX_WIDTH / width);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return { file, width, height };
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);

  let blob: Blob | null = null;
  let type = file.type;
  if (type === 'image/png') {
    blob = await canvasToBlob(canvas, 'image/png');
    if (!blob || blob.size >= PNG_MAX_BYTES) {
      // JPEG has no transparency: put the picture on white first.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      type = 'image/jpeg';
      blob = await canvasToBlob(canvas, type, QUALITY);
    }
  } else {
    blob = await canvasToBlob(canvas, type, QUALITY);
  }
  bitmap.close();
  if (!blob) return { file, width, height };
  // A redraw that came out bigger than the original (a small, well-packed file) isn't kept.
  if (blob.size >= file.size && scale === 1) return { file, width, height };
  return { file: new File([blob], renamed(file.name, type), { type }), width: w, height: h };
}
