export function resolveAssetPath(path: string, base = import.meta.env.BASE_URL): string {
  const normalizedPath = path.replace(/^\/+/, '');
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${normalizedPath}`;
}
