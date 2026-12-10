import { localPhotoId } from '../content/schemas';
import { getPhotoUrl } from './photoLibrary';

/**
 * An empty data URL: it never reaches the network and fails to decode as an image, so a missing
 * family photo lands in the same fallback path as any other broken picture.
 */
export const MISSING_IMAGE_URL = 'data:,';

export function resolveAssetPath(path: string, base = import.meta.env.BASE_URL): string {
  const photoId = localPhotoId(path);
  if (photoId !== null) return getPhotoUrl(photoId) ?? MISSING_IMAGE_URL;
  const normalizedPath = path.replace(/^\/+/, '');
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${normalizedPath}`;
}
