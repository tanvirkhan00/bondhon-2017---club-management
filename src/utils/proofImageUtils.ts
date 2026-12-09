/**
 * Utilities for handling dynamic external image proof links (no file upload)
 * Safely validates HTTP/HTTPS URLs and normalizes common share links (e.g., Google Drive)
 * so bank deposit slips and transfer receipts render cleanly in previews & modals.
 */

export function sanitizeProofImageUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidProofUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return sanitizeProofImageUrl(trimmed) !== null;
}

/**
 * Resolves a renderable image src from a dynamic link.
 * Converts standard Google Drive share links into embeddable thumbnail previews
 * while preserving normal direct image URLs (ImgBB, Postimages, Cloudinary, CDN, etc.).
 */
export function resolveRenderableProofImageUrl(raw?: string | null): string | null {
  const safeUrl = sanitizeProofImageUrl(raw);
  if (!safeUrl) return null;

  try {
    const parsed = new URL(safeUrl);
    if (parsed.hostname.includes('drive.google.com')) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = fileMatch?.[1] || idParam;
      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1600`;
      }
    }
    return safeUrl;
  } catch {
    return safeUrl;
  }
}
