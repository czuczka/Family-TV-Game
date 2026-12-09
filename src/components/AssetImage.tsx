import { useState } from 'react';
import type { AssetRef } from '../content/schemas';
import { resolveAssetPath } from '../services/assets';

type AssetImageProps = Readonly<{
  asset: AssetRef | undefined;
  /** Overrides the manifest alt text (e.g. naming the answer after the reveal). */
  alt?: string;
  className?: string;
  /** Offers the round skip right inside the fallback, where the host is already looking. */
  onSkip?: () => void;
}>;

/**
 * A local content image that degrades to a neutral notice when the asset is unknown or fails to
 * load. The notice never names the picture, so a broken image cannot give the answer away.
 */
export function AssetImage({ asset, alt, className, onSkip }: AssetImageProps) {
  const [failedPath, setFailedPath] = useState<string | null>(null);

  if (!asset || failedPath === asset.path) {
    return (
      <div className="image-fallback" role="status" data-testid="image-fallback">
        <span aria-hidden="true">🖼️</span>
        <p>A kép most nem tölthető be.</p>
        {onSkip ? (
          <button className="secondary-button" type="button" onClick={onSkip}>
            Kör kihagyása
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <img
      className={className}
      src={resolveAssetPath(asset.path)}
      alt={alt ?? asset.altHu}
      draggable={false}
      onError={() => setFailedPath(asset.path)}
    />
  );
}
