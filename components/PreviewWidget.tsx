import React, {useEffect, useMemo, useRef, useState} from 'react';
import {BackdropMode, PixelBuffer, SpriteSlice} from '../engine/types';
import {drawBackdropOnCanvas, getCachedOffscreenCanvas} from './StudioUI';
import {
  UiIconChevronLeft,
  UiIconChevronRight,
  UiIconClose,
  UiIconLoop,
  UiIconPause,
  UiIconPingPong,
  UiIconPlay,
} from './ToolIcons';

export interface PreviewWidgetProps {
  logicalBuffer: PixelBuffer;
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  bottomOffsetClass?: string;
  onClose: () => void;
}

const FPS_OPTIONS = [4, 6, 8, 12, 16, 24] as const;

export const PreviewWidget: React.FC<PreviewWidgetProps> = ({
  logicalBuffer,
  slices,
  backdrop,
  customBackdropColor,
  bottomOffsetClass = 'bottom-3',
  onClose,
}) => {
  const [scale, setScale] = useState<1 | 2 | 4>(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [fps, setFps] = useState<number>(8);
  const [pingPong, setPingPong] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [sourceMode, setSourceMode] = useState<'canvas' | 'anim'>('canvas');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirRef = useRef<1 | -1>(1);

  const hasAnimation = slices.length >= 2;
  const effectiveAnimMode = hasAnimation && sourceMode === 'anim';

  // Auto-switch to animation mode when user slices a spritesheet with >= 2 frames
  const prevSliceLenRef = useRef(slices.length);
  useEffect(() => {
    if (slices.length >= 2 && prevSliceLenRef.current < 2) {
      setSourceMode('anim');
      setFrameIdx(0);
      dirRef.current = 1;
    } else if (slices.length < 2) {
      setSourceMode('canvas');
      setIsPlaying(false);
      setFrameIdx(0);
    } else if (frameIdx >= slices.length) {
      setFrameIdx(0);
    }
    prevSliceLenRef.current = slices.length;
  }, [slices.length, frameIdx]);

  // Animation playback interval
  useEffect(() => {
    if (!isPlaying || !effectiveAnimMode || slices.length < 2) return;
    const ms = Math.max(24, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        const count = slices.length;
        if (count < 2) return 0;
        if (!pingPong) {
          return (prev + 1) % count;
        }
        let next = prev + dirRef.current;
        if (next >= count) {
          dirRef.current = -1;
          next = Math.max(0, count - 2);
        } else if (next < 0) {
          dirRef.current = 1;
          next = Math.min(count - 1, 1);
        }
        return next;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, effectiveAnimMode, slices.length, fps, pingPong]);

  const activeBuffer: PixelBuffer = useMemo(() => {
    if (effectiveAnimMode && slices.length >= 2) {
      const sl = slices[frameIdx % slices.length];
      return sl.restored ?? sl.source;
    }
    return logicalBuffer;
  }, [effectiveAnimMode, slices, frameIdx, logicalBuffer]);

  const offscreen = useMemo(
    () => getCachedOffscreenCanvas(activeBuffer),
    [activeBuffer],
  );

  // Render crisp nearest-neighbor 1x / 2x / 4x preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const boxW = 148;
    const boxH = 112;
    if (canvas.width !== boxW || canvas.height !== boxH) {
      canvas.width = boxW;
      canvas.height = boxH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, boxW, boxH);

    // Backdrop matching main canvas
    drawBackdropOnCanvas(ctx, 0, 0, boxW, boxH, backdrop, customBackdropColor, 8);

    const drawW = Math.max(1, activeBuffer.width * scale);
    const drawH = Math.max(1, activeBuffer.height * scale);
    const ox = Math.floor((boxW - drawW) / 2);
    const oy = Math.floor((boxH - drawH) / 2);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offscreen, ox, oy, drawW, drawH);
    ctx.restore();
  }, [offscreen, activeBuffer.width, activeBuffer.height, scale, backdrop, customBackdropColor]);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`pr-popover pointer-events-auto absolute ${bottomOffsetClass} left-3 z-20 w-[172px] overflow-hidden select-none`}>
      {/* Compact Opaque Desktop Header */}
      <div className="flex items-center justify-between gap-1 px-2 h-[28px] bg-[var(--bg-base)] border-b border-[var(--border-subtle)]">
        <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
          Vista previa
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          {([1, 2, 4] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScale(sc)}
              data-studio-tip={`Escala real ${sc}×`}
              className={`px-1 h-[20px] rounded-[3px] border font-mono text-[11px] font-medium leading-none transition-colors ${
                scale === sc
                  ? 'bg-[var(--accent-muted)] border-[var(--accent)] text-[var(--text-primary)]'
                  : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)]'
              }`}>
              {sc}×
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            data-studio-tip="Ocultar vista previa"
            aria-label="Ocultar vista previa"
            className="ml-0.5 w-[20px] h-[20px] rounded-[3px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] transition-colors">
            <UiIconClose size={13} />
          </button>
        </div>
      </div>

      {/* Crisp Pixelated Viewport */}
      <div className="p-2 flex flex-col items-center gap-2">
        <div className="relative rounded-[3px] border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-canvas)]">
          <canvas
            ref={canvasRef}
            width={148}
            height={112}
            style={{imageRendering: 'pixelated'}}
            className="block w-[148px] h-[112px]"
          />
          <span className="pointer-events-none absolute bottom-1 right-1 px-1.5 py-0.5 rounded-[3px] bg-[var(--bg-base)] border border-[var(--border-subtle)] font-mono tabular-nums text-[11px] text-[var(--text-secondary)] leading-none">
            {activeBuffer.width}×{activeBuffer.height}
          </span>
        </div>

        {/* Live Spritesheet Animation Player (auto-appears when >= 2 sprites exist) */}
        {hasAnimation && (
          <div className="w-full space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-1">
              <div className="pr-segment">
                <button
                  type="button"
                  onClick={() => setSourceMode('anim')}
                  className={`pr-segment-item !h-[20px] !px-1.5 !text-[11px] ${
                    effectiveAnimMode ? 'pr-segment-item-active' : ''
                  }`}>
                  Anim.
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('canvas');
                    setIsPlaying(false);
                  }}
                  className={`pr-segment-item !h-[20px] !px-1.5 !text-[11px] ${
                    !effectiveAnimMode ? 'pr-segment-item-active' : ''
                  }`}>
                  Lienzo
                </button>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)] font-medium">
                {frameIdx + 1}/{slices.length}
              </span>
            </div>

            {effectiveAnimMode && (
              <>
                <div className="flex items-center justify-between gap-1">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setFrameIdx((prev) => (prev - 1 + slices.length) % slices.length);
                      }}
                      data-studio-tip="Fotograma anterior"
                      className="pr-btn !h-[24px] !w-[24px] !p-0">
                      <UiIconChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      data-studio-tip={isPlaying ? 'Pausar animación' : 'Reproducir animación'}
                      className={
                        isPlaying
                          ? 'pr-btn pr-btn-active !h-[24px] !w-[28px] !p-0'
                          : 'pr-btn-primary !h-[24px] !w-[28px] !p-0'
                      }>
                      {isPlaying ? <UiIconPause size={13} /> : <UiIconPlay size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setFrameIdx((prev) => (prev + 1) % slices.length);
                      }}
                      data-studio-tip="Fotograma siguiente"
                      className="pr-btn !h-[24px] !w-[24px] !p-0">
                      <UiIconChevronRight size={13} />
                    </button>
                  </div>

                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    aria-label="FPS de animación"
                    className="pr-select !h-[24px] !px-1.5 font-mono !text-[11px]">
                    {FPS_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f} FPS
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setPingPong((v) => !v)}
                  className={`pr-btn w-full !h-[24px] !text-[11px] ${
                    pingPong ? 'pr-btn-active' : ''
                  }`}>
                  {pingPong ? <UiIconPingPong size={13} /> : <UiIconLoop size={13} />}
                  <span>{pingPong ? 'Modo: Ping-Pong' : 'Modo: Bucle'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
