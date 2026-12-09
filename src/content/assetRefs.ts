/**
 * Every asset ID a question references, at any depth (`assetId` or `<name>AssetId` keys), in
 * document order. Used for manifest validation and for preloading round images.
 */
export function collectAssetIds(value: unknown): string[] {
  const ids: string[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) {
      if ((key === 'assetId' || key.endsWith('AssetId')) && typeof child === 'string') {
        ids.push(child);
      } else {
        visit(child);
      }
    }
  };
  visit(value);
  return ids;
}
