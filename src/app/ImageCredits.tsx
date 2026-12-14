import { playablePacks } from '../content/bundledPacks';
import type { AssetRef } from '../content/schemas';

/** Bundled images that carry a third-party licence (they have a recorded source page). */
const licensedAssets: readonly AssetRef[] = playablePacks
  .flatMap((pack) => pack.assets)
  .filter((asset) => asset.sourceUrl)
  .sort((a, b) => a.path.localeCompare(b.path));

/** Attribution for every licensed photo, as the CC licences require; plain text, no links. */
export function ImageCredits() {
  if (licensedAssets.length === 0) return null;
  return (
    <details className="settings-group image-credits">
      <summary>Képek forrása ({licensedAssets.length} fénykép)</summary>
      <p className="settings-note">
        A fényképek a Wikimedia Commonsból származnak, a feltüntetett szabad licencekkel.
        Mindegyiket a játékhoz vágtuk és átméreteztük.
      </p>
      <ul aria-label="Képek forrása">
        {licensedAssets.map((asset) => (
          <li key={asset.id}>
            <strong>{asset.path.replace(/^assets\//, '')}</strong> – {asset.credit}. Licenc:{' '}
            {asset.license}
            {asset.licenseUrl ? ` (${asset.licenseUrl})` : ''}. Forrás: {asset.sourceUrl}
          </li>
        ))}
      </ul>
    </details>
  );
}
