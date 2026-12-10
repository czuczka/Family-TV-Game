import { localPhotoId } from '../content/schemas';
import { resolveAssetPath } from './assets';

const MAX_TRACKED = 48;
/** Holds the image objects so the browser keeps the requests alive until they are cached. */
const preloaded = new Map<string, HTMLImageElement>();

/** Warms the browser cache for upcoming round images. Failures are ignored here on purpose: the
 * round itself shows a neutral fallback if an image is still missing when it is needed. */
export function preloadImages(paths: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const path of paths) {
    // Family photos are already in memory as object URLs; nothing to warm.
    if (!path || preloaded.has(path) || localPhotoId(path) !== null) continue;
    const image = new Image();
    image.decoding = 'async';
    image.src = resolveAssetPath(path);
    preloaded.set(path, image);
    if (preloaded.size > MAX_TRACKED) {
      const oldest = preloaded.keys().next().value;
      if (oldest !== undefined) preloaded.delete(oldest);
    }
  }
}
