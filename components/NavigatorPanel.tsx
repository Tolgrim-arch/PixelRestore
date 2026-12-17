import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {MAX_ZOOM, MIN_ZOOM} from '../constants';
import {CanvasViewportRect} from '../docking/dockTypes';
import {BackdropMode, PixelBuffer, SpriteSlice, ViewMode} from '../engine/types';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {
  drawBackdropOnCanvas,
  getCachedOffscreenCanvas,
  StudioSlider,
} from './StudioUI';
import {
  ToolIconZoom,
  UiIconChevronDown,
  UiIconChevronLeft,
  UiIconChevronRight,
  UiIconLoop,
  UiIconPause,
  UiIconPingPong,
  UiIconPlay,
  UiIconZoomOut,
} from './ToolIcons';

const FPS_OPTIONS = [4, 6, 8, 12, 16, 24] as const;

type NavigatorMode = 'nav' | '1x' | '2x' | '4x';

export interface NavigatorPanelProps {
  logicalBuffer: PixelBuffer;
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  viewMode: ViewMode;
  zoom: number;
  mainCanvasViewportRect: CanvasViewportRect | null;
  onZoomChange: (targetZoom: number) => void;
  onFitView: () => void;
  onToggleNative1x: () => void;
  onPanToLogicalPoint: (lx: number, ly: number) => void;
  horizontalLayout?: boolean;
}

// Smooth logarithmic slider mapping [0..1000] <-> [MIN_ZOOM (0.25)..MAX_ZOOM (32)]
const LOG_MIN = Math.log2(MIN_ZOOM);
const LOG_MAX = Math.log2(MAX_ZOOM);

function zoomToSlider(z: number): number {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
  return Math.round(((Math.log2(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000);
}

function sliderToZoom(val: number): number {
  const t = Math.max(0, Math.min(1, val / 1000));
  const raw = Math.pow(2, LOG_MIN + t * (LOG_MAX - LOG_MIN));
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(raw * 100) / 100));
}

export const NavigatorPanel: React.FC<NavigatorPanelProps> = React.memo(({
  logicalBuffer,
  slices,
  backdrop,
  customBackdropColor,
  viewMode,
  zoom,
  mainCanvasViewportRect,
  onZoomChange,
  onFitView,
  onToggleNative1x,
  onPanToLogicalPoint,
  horizontalLayout = false,
}) => {
  const {t} = useI18n();
  const [navMode, setNavMode] = useState<NavigatorMode>('nav');
  const [animPlaying, setAnimPlaying] = useState(false);
  const [animFps, setAnimFps] = useState<number>(8);
  const [animPingPong, setAnimPingPong] = useState(false);
  const [animFrameIdx, setAnimFrameIdx] = useState(0);
  const [animSourceMode, setAnimSourceMode] = useState<'canvas' | 'anim'>('canvas');
  const [animExpanded, setAnimExpanded] = useState(true);

  const [editingZoom, setEditingZoom] = useState(false);
  const [zoomText, setZoomText] = useState('');

  const previewWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [previewSize, setPreviewSize] = useState({w: 220, h: 120});
  const dirRef = useRef<1 | -1>(1);
  const isPanningNavRef = useRef(false);
  const panPointerIdRef = useRef<number | null>(null);

  // Store image render rectangle inside navigator canvas for exact click/drag -> logical mapping
  const navDrawBoxRef = useRef<{
    ox: number;
    oy: number;
    drawW: number;
    drawH: number;
    imgW: number;
    imgH: number;
  }>({ox: 0, oy: 0, drawW: 1, drawH: 1, imgW: 1, imgH: 1});

  const hasAnimation = slices.length >= 2;
  const effectiveAnimMode = hasAnimation && animSourceMode === 'anim';
  const prevSliceLenRef = useRef(slices.length);

  useEffect(() => {
    if (slices.length >= 2 && prevSliceLenRef.current < 2) {
      setAnimSourceMode('anim');
      setAnimFrameIdx(0);
      dirRef.current = 1;
    } else if (slices.length < 2) {
      setAnimSourceMode('canvas');
      setAnimPlaying(false);
      setAnimFrameIdx(0);
    } else if (animFrameIdx >= slices.length) {
      setAnimFrameIdx(0);
    }
    prevSliceLenRef.current = slices.length;
  }, [slices.length, animFrameIdx]);

  useEffect(() => {
    if (!animPlaying || !effectiveAnimMode || slices.length < 2) return;
    const ms = Math.max(24, Math.round(1000 / Math.max(1, animFps)));
    const timer = window.setInterval(() => {
      setAnimFrameIdx((prev) => {
        const count = slices.length;
        if (count < 2) return 0;
        if (!animPingPong) return (prev + 1) % count;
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
  }, [animPlaying, effectiveAnimMode, slices.length, animFps, animPingPong]);

  // Measure preview container responsively across any dock zone
  useEffect(() => {
    const el = previewWrapRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const nw = Math.max(80, Math.floor(r.width));
      const nh = Math.max(64, Math.floor(r.height));
      setPreviewSize((prev) =>
        prev.w === nw && prev.h === nh ? prev : {w: nw, h: nh},
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeBuffer: PixelBuffer = useMemo(() => {
    if (effectiveAnimMode && slices.length >= 2) {
      const sl = slices[animFrameIdx % slices.length];
      return sl.restored ?? sl.source;
    }
    return logicalBuffer;
  }, [effectiveAnimMode, slices, animFrameIdx, logicalBuffer]);

  const offscreen = useMemo(
    () => getCachedOffscreenCanvas(activeBuffer),
    [activeBuffer],
  );

  // Render crisp pixelated Navigator / 1x / 2x / 4x view + Live Viewport Rectangle
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssW = Math.max(64, previewSize.w);
    const cssH = Math.max(56, previewSize.h);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = TOKENS.bgCanvas;
    ctx.fillRect(0, 0, cssW, cssH);

    const imgW = Math.max(1, activeBuffer.width);
    const imgH = Math.max(1, activeBuffer.height);

    let drawW: number;
    let drawH: number;
    if (navMode === 'nav') {
      const pad = 8;
      const availW = Math.max(16, cssW - pad * 2);
      const availH = Math.max(16, cssH - pad * 2);
      const fitScale = Math.min(availW / imgW, availH / imgH);
      drawW = Math.max(1, Math.round(imgW * fitScale));
      drawH = Math.max(1, Math.round(imgH * fitScale));
    } else {
      const scale = navMode === '1x' ? 1 : navMode === '2x' ? 2 : 4;
      drawW = Math.max(1, imgW * scale);
      drawH = Math.max(1, imgH * scale);
    }

    const ox = Math.floor((cssW - drawW) / 2);
    const oy = Math.floor((cssH - drawH) / 2);
    navDrawBoxRef.current = {ox, oy, drawW, drawH, imgW, imgH};

    // Transparency backdrop under the sprite bounds
    drawBackdropOnCanvas(
      ctx,
      ox,
      oy,
      drawW,
      drawH,
      backdrop,
      customBackdropColor,
      6,
    );

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offscreen, ox, oy, drawW, drawH);

    // Subtle 1px border around full sprite
    ctx.strokeStyle = TOKENS.borderSubtle;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, Math.max(0, drawW - 1), Math.max(0, drawH - 1));

    // In Navegador mode (when viewing main canvas), draw exact live visible-area rectangle
    if (navMode === 'nav' && !effectiveAnimMode && mainCanvasViewportRect) {
      const vr = mainCanvasViewportRect;
      const scaleX = drawW / Math.max(1, vr.imgW);
      const scaleY = drawH / Math.max(1, vr.imgH);

      // Clamp viewport rect intersection inside sprite frame for clean exterior dimming
      const visLeft = Math.max(0, Math.min(vr.imgW, vr.x));
      const visTop = Math.max(0, Math.min(vr.imgH, vr.y));
      const visRight = Math.max(0, Math.min(vr.imgW, vr.x + vr.w));
      const visBottom = Math.max(0, Math.min(vr.imgH, vr.y + vr.h));

      const rx = ox + visLeft * scaleX;
      const ry = oy + visTop * scaleY;
      const rw = Math.max(2, (visRight - visLeft) * scaleX);
      const rh = Math.max(2, (visBottom - visTop) * scaleY);

      const coversWholeSprite =
        visLeft <= 0.1 &&
        visTop <= 0.1 &&
        visRight >= vr.imgW - 0.1 &&
        visBottom >= vr.imgH - 0.1;

      if (!coversWholeSprite && visRight > visLeft && visBottom > visTop) {
        // Subtle exterior darkening strictly inside sprite bounds
        ctx.save();
        ctx.fillStyle = 'rgba(19, 21, 24, 0.48)';
        ctx.beginPath();
        ctx.rect(ox, oy, drawW, drawH);
        ctx.rect(rx, ry, rw, rh);
        ctx.fill('evenodd');
        ctx.restore();
      }

      // Crisp 1.5px --accent live viewport rectangle
      ctx.save();
      ctx.strokeStyle = TOKENS.accent;
      ctx.lineWidth = 1.5;
      const clampedRx = Math.max(1, Math.min(cssW - 3, rx));
      const clampedRy = Math.max(1, Math.min(cssH - 3, ry));
      const clampedRw = Math.max(4, Math.min(cssW - clampedRx - 1, rw));
      const clampedRh = Math.max(4, Math.min(cssH - clampedRy - 1, rh));
      ctx.strokeRect(
        Math.round(clampedRx) + 0.5,
        Math.round(clampedRy) + 0.5,
        Math.max(2, Math.round(clampedRw) - 1),
        Math.max(2, Math.round(clampedRh) - 1),
      );
      ctx.restore();
    }

    ctx.restore();
  }, [
    offscreen,
    activeBuffer.width,
    activeBuffer.height,
    previewSize.w,
    previewSize.h,
    navMode,
    effectiveAnimMode,
    backdrop,
    customBackdropColor,
    mainCanvasViewportRect,
  ]);

  // Direct Canvas Panning via Navigator Click & Drag
  const panFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (navMode !== 'nav' || effectiveAnimMode) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const box = navDrawBoxRef.current;
      if (box.drawW <= 0 || box.drawH <= 0) return;

      const normX = Math.max(0, Math.min(1, (localX - box.ox) / box.drawW));
      const normY = Math.max(0, Math.min(1, (localY - box.oy) / box.drawH));
      const lx = normX * box.imgW;
      const ly = normY * box.imgH;
      onPanToLogicalPoint(lx, ly);
    },
    [navMode, effectiveAnimMode, onPanToLogicalPoint],
  );

  const effZoom = viewMode === 'native1x' ? 1 : zoom;
  const zoomPercent = Math.round(effZoom * 100);
  const sliderVal = zoomToSlider(effZoom);

  const commitZoomEdit = () => {
    setEditingZoom(false);
    const parsed = parseFloat(zoomText.replace('%', '').trim());
    if (!Number.isFinite(parsed)) return;
    const clampedPct = Math.max(
      Math.round(MIN_ZOOM * 100),
      Math.min(Math.round(MAX_ZOOM * 100), Math.round(parsed)),
    );
    onZoomChange(clampedPct / 100);
  };

  return (
    <div
      className={`flex-1 min-h-0 min-w-0 w-full h-full bg-[var(--bg-panel)] p-2 overflow-hidden flex ${
        horizontalLayout ? 'flex-row gap-2.5 items-stretch' : 'flex-col gap-2'
      }`}>
      {/* Mode Strip (Top in vertical, or inside controls column in horizontal) */}
      {!horizontalLayout && (
        <div className="flex items-center justify-between gap-1.5 shrink-0">
          <div className="pr-segment">
            {(
              [
                ['nav', t('navigator.modeNav')],
                ['1x', '1×'],
                ['2x', '2×'],
                ['4x', '4×'],
              ] as Array<[NavigatorMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setNavMode(m)}
                className={`pr-segment-item !h-[20px] !px-1.5 !text-[11px] ${
                  m !== 'nav' ? 'font-mono' : ''
                } ${navMode === m ? 'pr-segment-item-active' : ''}`}>
                {label}
              </button>
            ))}
          </div>
          <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] shrink-0">
            {activeBuffer.width}×{activeBuffer.height}
          </span>
        </div>
      )}

      {/* Interactive Preview Canvas Box */}
      <div
        ref={previewWrapRef}
        className={`relative rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden ${
          horizontalLayout
            ? 'w-[196px] min-w-[140px] max-w-[260px] h-full shrink-0'
            : 'flex-1 min-h-[72px] w-full'
        }`}>
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (e.button !== 0 || navMode !== 'nav' || effectiveAnimMode) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.currentTarget.isConnected) {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic capture failures
              }
            }
            isPanningNavRef.current = true;
            panPointerIdRef.current = e.pointerId;
            panFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (
              !isPanningNavRef.current ||
              (panPointerIdRef.current !== null &&
                panPointerIdRef.current !== e.pointerId)
            ) {
              return;
            }
            panFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (
              panPointerIdRef.current === null ||
              panPointerIdRef.current === e.pointerId
            ) {
              isPanningNavRef.current = false;
              panPointerIdRef.current = null;
            }
          }}
          onPointerCancel={() => {
            isPanningNavRef.current = false;
            panPointerIdRef.current = null;
          }}
          onLostPointerCapture={() => {
            isPanningNavRef.current = false;
            panPointerIdRef.current = null;
          }}
          data-studio-tip={
            navMode === 'nav' && !effectiveAnimMode
              ? t('navigator.panHint')
              : t('navigator.scaleHint', {mode: navMode})
          }
          style={{
            imageRendering: 'pixelated',
            cursor:
              navMode === 'nav' && !effectiveAnimMode ? 'crosshair' : 'default',
          }}
          className="pr-pixel-canvas w-full h-full block touch-none"
        />

        {navMode !== 'nav' && (
          <span className="pointer-events-none absolute top-1 left-1 px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-base)] border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-secondary)] leading-none">
            {t('navigator.scaleBadge', {mode: navMode})}
          </span>
        )}
      </div>

      {/* Integrated Zoom & Optional Animation Controls */}
      <div
        className={`flex flex-col gap-1.5 shrink-0 ${
          horizontalLayout ? 'flex-1 min-w-[200px] justify-center overflow-y-auto' : 'w-full'
        }`}>
        {horizontalLayout && (
          <div className="flex items-center justify-between gap-2">
            <div className="pr-segment">
              {(
                [
                  ['nav', t('navigator.modeNav')],
                  ['1x', '1×'],
                  ['2x', '2×'],
                  ['4x', '4×'],
                ] as Array<[NavigatorMode, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setNavMode(m)}
                  className={`pr-segment-item !h-[20px] !px-1.5 !text-[11px] ${
                    m !== 'nav' ? 'font-mono' : ''
                  } ${navMode === m ? 'pr-segment-item-active' : ''}`}>
                  {label}
                </button>
              ))}
            </div>
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
              {activeBuffer.width}×{activeBuffer.height} px
            </span>
          </div>
        )}

        {/* Zoom Slider Row: - | Slider | + | % */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(MIN_ZOOM, effZoom * 0.75))}
            data-studio-tip={t('canvas.zoomOutTitle')}
            aria-label={t('canvas.zoomOutAria')}
            className="pr-btn !h-[22px] !w-[22px] !p-0 shrink-0">
            <UiIconZoomOut size={14} />
          </button>

          <div className="flex-1 min-w-[56px]">
            <StudioSlider
              compact
              min={0}
              max={1000}
              step={1}
              defaultValue={zoomToSlider(4)}
              value={sliderVal}
              onChange={(v) => onZoomChange(sliderToZoom(v))}
              ariaLabel={t('navigator.zoomSliderAria')}
              trackWidthClass="w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => onZoomChange(Math.min(MAX_ZOOM, effZoom * 1.33))}
            data-studio-tip={t('canvas.zoomInTitle')}
            aria-label={t('canvas.zoomInAria')}
            className="pr-btn !h-[22px] !w-[22px] !p-0 shrink-0">
            <ToolIconZoom size={14} />
          </button>

          {editingZoom ? (
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={zoomText}
              onChange={(e) => setZoomText(e.target.value)}
              onBlur={commitZoomEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitZoomEdit();
                } else if (e.key === 'Escape') {
                  setEditingZoom(false);
                }
              }}
              aria-label={t('canvas.zoomPctAria')}
              className="pr-input !h-[22px] w-[52px] !px-1 font-mono tabular-nums text-[11px] text-right shrink-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setZoomText(String(zoomPercent));
                setEditingZoom(true);
              }}
              data-studio-tip={t('navigator.zoomEditTitle')}
              className="pr-btn !h-[22px] min-w-[50px] !px-1.5 font-mono tabular-nums !text-[11px] shrink-0">
              {zoomPercent}%
            </button>
          )}
        </div>

        {/* Quick Fit / 1:1 Row */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onFitView}
            data-studio-tip={t('context.fitTooltip')}
            className="pr-btn !h-[22px] flex-1 !text-[11px]">
            {t('navigator.fit')}
          </button>
          <button
            type="button"
            onClick={onToggleNative1x}
            data-studio-tip={t('context.native1xTooltip')}
            className={`pr-btn !h-[22px] flex-1 font-mono !text-[11px] ${
              viewMode === 'native1x' ? 'pr-btn-active' : ''
            }`}>
            1:1
          </button>
        </div>

        {/* Collapsible Spritesheet Animation Player (when slices >= 2) */}
        {hasAnimation && (
          <div className="pt-1.5 border-t border-[var(--border-subtle)] space-y-1">
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setAnimExpanded((v) => !v)}
                className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer">
                <span className="inline-flex items-center">
                  {animExpanded ? (
                    <UiIconChevronDown size={12} />
                  ) : (
                    <UiIconChevronRight size={12} />
                  )}
                </span>
                <span>{t('navigator.animation')}</span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                  {animFrameIdx + 1}/{slices.length}
                </span>
              </button>

              <div className="pr-segment">
                <button
                  type="button"
                  onClick={() => setAnimSourceMode('anim')}
                  className={`pr-segment-item !h-[18px] !px-1.5 !text-[10px] ${
                    effectiveAnimMode ? 'pr-segment-item-active' : ''
                  }`}>
                  {t('navigator.animShort')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnimSourceMode('canvas');
                    setAnimPlaying(false);
                  }}
                  className={`pr-segment-item !h-[18px] !px-1.5 !text-[10px] ${
                    !effectiveAnimMode ? 'pr-segment-item-active' : ''
                  }`}>
                  {t('navigator.canvasShort')}
                </button>
              </div>
            </div>

            {animExpanded && effectiveAnimMode && (
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setAnimPlaying(false);
                    setAnimFrameIdx(
                      (prev) => (prev - 1 + slices.length) % slices.length,
                    );
                  }}
                  data-studio-tip={t('navigator.prevFrame')}
                  aria-label={t('navigator.prevFrame')}
                  className="pr-btn !h-[22px] !w-[22px] !p-0">
                  <UiIconChevronLeft size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setAnimPlaying((p) => !p)}
                  data-studio-tip={animPlaying ? t('navigator.pause') : t('navigator.play')}
                  aria-label={
                    animPlaying ? t('navigator.pauseAria') : t('navigator.playAria')
                  }
                  className={
                    animPlaying
                      ? 'pr-btn pr-btn-active !h-[22px] !w-[26px] !p-0'
                      : 'pr-btn-primary !h-[22px] !w-[26px] !p-0'
                  }>
                  {animPlaying ? <UiIconPause size={13} /> : <UiIconPlay size={13} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnimPlaying(false);
                    setAnimFrameIdx((prev) => (prev + 1) % slices.length);
                  }}
                  data-studio-tip={t('navigator.nextFrame')}
                  aria-label={t('navigator.nextFrame')}
                  className="pr-btn !h-[22px] !w-[22px] !p-0">
                  <UiIconChevronRight size={12} />
                </button>
                <select
                  value={animFps}
                  onChange={(e) => setAnimFps(Number(e.target.value))}
                  aria-label={t('navigator.fpsAria')}
                  className="pr-select !h-[22px] !px-1 font-mono !text-[10px]">
                  {FPS_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f} FPS
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setAnimPingPong((v) => !v)}
                  data-studio-tip={animPingPong ? t('navigator.pingPong') : t('navigator.loop')}
                  aria-label={
                    animPingPong
                      ? t('navigator.pingPongAria')
                      : t('navigator.loopAria')
                  }
                  className={`pr-btn !h-[22px] !w-[24px] !p-0 ${
                    animPingPong ? 'pr-btn-active' : ''
                  }`}>
                  {animPingPong ? <UiIconPingPong size={13} /> : <UiIconLoop size={13} />}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
