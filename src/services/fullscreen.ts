/** Fullscreen with graceful fallback: unsupported or refused requests simply leave the page as is. */
export function isFullscreenSupported(doc: Document = document): boolean {
  return (
    doc.fullscreenEnabled === true && typeof doc.documentElement.requestFullscreen === 'function'
  );
}

export function isFullscreen(doc: Document = document): boolean {
  return Boolean(doc.fullscreenElement);
}

/** Resolves to the new fullscreen state; never rejects. */
export async function toggleFullscreen(doc: Document = document): Promise<boolean> {
  if (!isFullscreenSupported(doc)) return false;
  try {
    if (doc.fullscreenElement) {
      await doc.exitFullscreen();
      return false;
    }
    await doc.documentElement.requestFullscreen();
    return true;
  } catch {
    return isFullscreen(doc);
  }
}
