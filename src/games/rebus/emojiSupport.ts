const cache = new Map<string, boolean>();

/**
 * Whether the system emoji font draws `symbol` in colour. A missing glyph falls back to a
 * monochrome box or text glyph, so no coloured pixel means the clue needs its text fallback.
 * Unknown environments (no canvas, test DOM) count as supported.
 */
export function canRenderEmoji(symbol: string): boolean {
  const known = cache.get(symbol);
  if (known !== undefined) return known;

  let supported = true;
  try {
    const size = 40;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context) {
      context.textBaseline = 'top';
      context.font = `${size - 8}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      context.fillText(symbol, 0, 0);
      const pixels = context.getImageData(0, 0, size, size).data;
      supported = false;
      for (let index = 0; index < pixels.length; index += 4) {
        const [red, green, blue, alpha] = pixels.slice(index, index + 4);
        if (alpha > 0 && (red !== green || green !== blue)) {
          supported = true;
          break;
        }
      }
    }
  } catch {
    supported = true;
  }

  cache.set(symbol, supported);
  return supported;
}
