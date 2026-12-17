import {useEffect, useRef, useState} from 'react';
import type {PixelBuffer} from '../engine/types';
import {useI18n} from '../i18n';
import './welcome.css';

function Sprite({buffer}: {buffer: PixelBuffer}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const {width, height, data} = buffer;
  useEffect(() => {
    if (!width || !height) return;
    const context = ref.current?.getContext('2d');
    context?.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  }, [width, height, data]);
  return <canvas ref={ref} width={width} height={height} />;
}

export function WelcomeComparison({source, result}: {source: PixelBuffer; result: PixelBuffer}) {
  const {t} = useI18n();
  const [split, setSplit] = useState(45);
  return (
    <div className="welcome-preview">
      <Sprite buffer={result} />
      <div className="welcome-before" style={{clipPath: `inset(0 ${100 - split}% 0 0)`}}>
        <Sprite buffer={source} />
      </div>
      <div className="welcome-labels">
        <span>{t('canvas.original')}</span>
        <span>{t('canvas.restored')}</span>
      </div>
      <div className="welcome-divider" style={{left: split + '%'}} aria-hidden="true">
        <span>‹ ›</span>
      </div>
      <input type="range" aria-label={t('app.compareSprite')} value={split}
        onKeyDown={event => {
          if (event.key.startsWith('Arrow')) event.stopPropagation();
        }}
        min={0} max={100} onChange={event => setSplit(event.target.valueAsNumber)} />
    </div>
  );
}
