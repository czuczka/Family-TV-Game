import { useEffect, useRef, useState } from 'react';
import { resolveAssetPath } from '../../services/assets';

type PixelCanvasProps = Readonly<{
  assetPath: string;
  neutralAltHu: string;
  answerHu: string;
  stageWidth: number;
  revealed: boolean;
}>;

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;

export function PixelCanvas({
  assetPath,
  neutralAltHu,
  answerHu,
  stageWidth,
  revealed,
}: PixelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let cancelled = false;
    const image = new Image();

    image.onload = () => {
      if (cancelled) return;
      context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      if (revealed) {
        context.imageSmoothingEnabled = true;
        context.drawImage(image, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        const sample = document.createElement('canvas');
        sample.width = stageWidth;
        sample.height = Math.max(1, Math.round(stageWidth * (CANVAS_HEIGHT / CANVAS_WIDTH)));
        const sampleContext = sample.getContext('2d');
        if (!sampleContext) {
          setStatus('error');
          return;
        }
        sampleContext.imageSmoothingEnabled = true;
        sampleContext.drawImage(image, 0, 0, sample.width, sample.height);
        context.imageSmoothingEnabled = false;
        context.drawImage(sample, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      setStatus('ready');
    };
    image.onerror = () => {
      if (!cancelled) setStatus('error');
    };
    image.src = resolveAssetPath(assetPath);

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [assetPath, revealed, stageWidth]);

  return (
    <div className="pixel-canvas-frame" data-status={status}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        role="img"
        aria-label={revealed ? `A megfejtés: ${answerHu}` : neutralAltHu}
      />
      {status === 'loading' ? <p className="canvas-message">Kép betöltése…</p> : null}
      {status === 'error' ? (
        <p className="canvas-message canvas-error">
          A kép most nem tölthető be. Ugorjátok át ezt a kört.
        </p>
      ) : null}
    </div>
  );
}
