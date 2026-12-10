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
  // Keyed by the resolved URL, so a re-added family photo (new object URL) gets another chance.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = asset ? resolveAssetPath(asset.path) : null;

  if (!asset || !src || failedSrc === src) {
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
      src={src}
      alt={alt ?? asset.altHu}
      draggable={false}
      onError={() => setFailedSrc(src)}
    />
  );
}
