import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ASSETS_MANIFEST, SAMPLE_SPRITES} from '../constants';
import {rgbaToHex} from '../engine/color';
import {HistorySummary} from '../engine/history';
import {
  BackdropMode,
  PaletteEntry,
  PixelBuffer,
  RGBA,
  SpriteSlice,
} from '../engine/types';
import {AuxPanelId, AuxPanelPlacement} from './MenuBar';
import {
  drawBackdropOnCanvas,
  getBackdropCssBackground,
  getCachedOffscreenCanvas,
  SpriteThumbCanvas,
} from './StudioUI';
import {
  UiIconChevronDown,
  UiIconChevronLeft,
  UiIconChevronRight,
  UiIconClose,
  UiIconDockBottom,
  UiIconLoop,
  UiIconPause,
  UiIconPingPong,
  UiIconPlay,
  UiIconUndock,
} from './ToolIcons';

const FPS_OPTIONS = [4, 6, 8, 12, 16, 24] as const;

export const AUX_PANEL_META: Record<AuxPanelId, {label: string; title: string}> = {
  preview: {label: 'Vista Previa', title: 'Vista Previa / Animación'},
  sprites: {label: 'Sprites', title: 'Cola de Sprites'},
  history: {label: 'Historial', title: 'Historial de cambios'},
  palette: {label: 'Paleta', title: 'Paleta rápida'},
};

export interface AuxSharedDataProps {
  logicalBuffer: PixelBuffer;
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  assets: Record<string, HTMLImageElement | null>;
  activeSampleId: string;
  onLoadSample: (sampleId: string) => void;
  onLoadSlice: (slice: SpriteSlice) => void;
  onBatchRestoreSlices: () => void;
  onOpenSheetTab: () => void;
  historyEntries: HistorySummary[];
  historyIndex: number;
  onJumpHistory: (idx: number) => void;
  palette: PaletteEntry[];
  activeColor: RGBA;
  onPickPaletteColor: (rgba: RGBA) => void;
  onUseColorAsBg: (rgba: RGBA) => void;
}

/* ==================== 1. PREVIEW & ANIMATION PANEL BODY ==================== */
const PreviewPanelBody: React.FC<{
  logicalBuffer: PixelBuffer;
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  compactHorizontal?: boolean;
}> = ({
  logicalBuffer,
  slices,
  backdrop,
  customBackdropColor,
  compactHorizontal = false,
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

  useEffect(() => {
    if (!isPlaying || !effectiveAnimMode || slices.length < 2) return;
    const ms = Math.max(24, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        const count = slices.length;
        if (count < 2) return 0;
        if (!pingPong) return (prev + 1) % count;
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

  const boxW = compactHorizontal ? 132 : 156;
  const boxH = compactHorizontal ? 86 : 112;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== boxW || canvas.height !== boxH) {
      canvas.width = boxW;
      canvas.height = boxH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.clearRect(0, 0, boxW, boxH);
    drawBackdropOnCanvas(ctx, 0, 0, boxW, boxH, backdrop, customBackdropColor, 8);
    const drawW = Math.max(1, activeBuffer.width * scale);
    const drawH = Math.max(1, activeBuffer.height * scale);
    const ox = Math.floor((boxW - drawW) / 2);
    const oy = Math.floor((boxH - drawH) / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offscreen, ox, oy, drawW, drawH);
    ctx.restore();
  }, [
    offscreen,
    activeBuffer.width,
    activeBuffer.height,
    scale,
    backdrop,
    customBackdropColor,
    boxW,
    boxH,
  ]);

  return (
    <div
      className={
        compactHorizontal
          ? 'h-full flex items-center gap-3 px-3 py-1.5 overflow-x-auto touch-auto'
          : 'p-2 flex flex-col items-center gap-2'
      }>
      <div className="relative rounded-[3px] border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-canvas)] shrink-0">
        <canvas
          ref={canvasRef}
          width={boxW}
          height={boxH}
          style={{imageRendering: 'pixelated', width: `${boxW}px`, height: `${boxH}px`}}
          className="block"
        />
        <span className="pointer-events-none absolute bottom-1 right-1 px-1 py-0.5 rounded-[2px] bg-[var(--bg-base)] border border-[var(--border-subtle)] font-mono tabular-nums text-[10px] text-[var(--text-secondary)] leading-none">
          {activeBuffer.width}×{activeBuffer.height}
        </span>
      </div>

      <div
        className={
          compactHorizontal
            ? 'flex flex-col gap-1.5 min-w-[164px]'
            : 'w-full space-y-1.5'
        }>
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[11px] text-[var(--text-secondary)]">Escala</span>
          <div className="pr-segment">
            {([1, 2, 4] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScale(sc)}
                className={`pr-segment-item !h-[20px] !px-1.5 font-mono !text-[11px] ${
                  scale === sc ? 'pr-segment-item-active' : ''
                }`}>
                {sc}×
              </button>
            ))}
          </div>
        </div>

        {hasAnimation ? (
          <>
            <div className="flex items-center justify-between gap-1.5">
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
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)]">
                {frameIdx + 1}/{slices.length}
              </span>
            </div>

            {effectiveAnimMode && (
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setFrameIdx((prev) => (prev - 1 + slices.length) % slices.length);
                  }}
                  data-studio-tip="Fotograma anterior"
                  className="pr-btn !h-[22px] !w-[22px] !p-0">
                  <UiIconChevronLeft size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  data-studio-tip={isPlaying ? 'Pausar' : 'Reproducir'}
                  className={
                    isPlaying
                      ? 'pr-btn pr-btn-active !h-[22px] !w-[26px] !p-0'
                      : 'pr-btn-primary !h-[22px] !w-[26px] !p-0'
                  }>
                  {isPlaying ? <UiIconPause size={12} /> : <UiIconPlay size={12} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setFrameIdx((prev) => (prev + 1) % slices.length);
                  }}
                  data-studio-tip="Fotograma siguiente"
                  className="pr-btn !h-[22px] !w-[22px] !p-0">
                  <UiIconChevronRight size={12} />
                </button>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  aria-label="FPS de animación"
                  className="pr-select !h-[22px] !px-1 font-mono !text-[11px]">
                  {FPS_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f} FPS
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPingPong((v) => !v)}
                  data-studio-tip="Alternar bucle / ping-pong"
                  className={`pr-btn !h-[22px] !w-[24px] !p-0 ${
                    pingPong ? 'pr-btn-active' : ''
                  }`}>
                  {pingPong ? <UiIconPingPong size={12} /> : <UiIconLoop size={12} />}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
            Vista real vecino más cercano. Divide un spritesheet (&ge;2 celdas) para activar el reproductor de animación.
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== 2. SPRITES QUEUE PANEL BODY ==================== */
const SpritesPanelBody: React.FC<{
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  assets: Record<string, HTMLImageElement | null>;
  activeSampleId: string;
  onLoadSample: (id: string) => void;
  onLoadSlice: (sl: SpriteSlice) => void;
  onBatchRestoreSlices: () => void;
  onOpenSheetTab: () => void;
}> = ({
  slices,
  backdrop,
  customBackdropColor,
  assets,
  activeSampleId,
  onLoadSample,
  onLoadSlice,
  onBatchRestoreSlices,
  onOpenSheetTab,
}) => (
  <div className="h-full flex flex-col gap-1.5 px-3 py-1.5 overflow-hidden">
    <div className="flex items-center justify-between gap-2 shrink-0">
      <span className="text-[11px] text-[var(--text-secondary)]">
        {slices.length > 0
          ? `${slices.length} sprites extraídos — clic para abrir en el lienzo`
          : 'Sin celdas extraídas · Muestras rápidas disponibles'}
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        {slices.length > 0 ? (
          <button
            type="button"
            onClick={onBatchRestoreSlices}
            className="pr-btn !h-[22px] !px-2 !text-[11px]">
            Restaurar lote
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSheetTab}
            className="pr-btn !h-[22px] !px-2 !text-[11px]">
            Dividir spritesheet
          </button>
        )}
      </div>
    </div>

    <div className="flex-1 min-h-0 flex items-center gap-1.5 overflow-x-auto touch-auto">
      {slices.length > 0
        ? slices.map((sl) => (
            <button
              key={sl.id}
              type="button"
              onClick={() => onLoadSlice(sl)}
              className="pr-btn !h-[36px] !px-2 shrink-0 flex items-center gap-2">
              <SpriteThumbCanvas
                buffer={sl.restored ?? sl.source}
                backdrop={backdrop}
                customBackdropColor={customBackdropColor}
                size={24}
              />
              <div className="flex flex-col items-start leading-tight">
                <span className="font-mono text-[11px] text-[var(--text-primary)]">
                  {sl.name}
                </span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                  {sl.restored
                    ? `${sl.restored.width}×${sl.restored.height}`
                    : `${sl.w}×${sl.h}`}
                  {sl.status === 'done' ? ' · Listo' : ''}
                </span>
              </div>
            </button>
          ))
        : SAMPLE_SPRITES.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => onLoadSample(sp.id)}
              className={`pr-btn !h-[36px] !px-2 shrink-0 inline-flex items-center gap-2 ${
                activeSampleId === sp.id ? 'pr-btn-active' : ''
              }`}>
              <span
                className="w-[24px] h-[24px] rounded-[3px] border border-[var(--border-subtle)] inline-flex items-center justify-center overflow-hidden shrink-0"
                style={{
                  background: getBackdropCssBackground(backdrop, customBackdropColor, 4),
                }}>
                {assets[sp.id] && (
                  <img
                    src={ASSETS_MANIFEST[sp.id]}
                    alt={sp.label}
                    style={{imageRendering: 'pixelated'}}
                    className="w-[20px] h-[20px] object-contain"
                  />
                )}
              </span>
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[11px] font-medium">{sp.label}</span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                  {sp.expectedW}×{sp.expectedH}
                </span>
              </div>
            </button>
          ))}
    </div>
  </div>
);

/* ==================== 3. HISTORY PANEL BODY ==================== */
const HistoryPanelBody: React.FC<{
  entries: HistorySummary[];
  index: number;
  onJumpHistory: (idx: number) => void;
}> = ({entries, index, onJumpHistory}) => (
  <div className="h-full overflow-y-auto touch-auto p-1.5 space-y-0.5">
    {entries.map((snap, idx) => {
      const isCurrent = idx === index;
      const isFuture = idx > index;
      return (
        <button
          key={`${snap.timestamp}_${idx}`}
          type="button"
          onClick={() => onJumpHistory(idx)}
          className={`w-full text-left px-2 h-[24px] rounded-[3px] flex items-center justify-between gap-2 text-[11px] transition-colors ${
            isCurrent
              ? 'bg-[var(--accent-muted)] text-[var(--text-primary)] font-semibold'
              : isFuture
                ? 'text-[var(--text-muted)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-control)]'
          }`}>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] w-6 shrink-0">
              #{idx + 1}
            </span>
            <span className="truncate">{snap.label}</span>
          </div>
          <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] shrink-0">
            {snap.width}×{snap.height}
          </span>
        </button>
      );
    })}
  </div>
);

/* ==================== 4. QUICK PALETTE PANEL BODY ==================== */
const QuickPalettePanelBody: React.FC<{
  palette: PaletteEntry[];
  activeColor: RGBA;
  onPickPaletteColor: (rgba: RGBA) => void;
  onUseColorAsBg: (rgba: RGBA) => void;
}> = ({palette, activeColor, onPickPaletteColor, onUseColorAsBg}) => {
  const activeHex = rgbaToHex(activeColor[0], activeColor[1], activeColor[2]);
  return (
    <div className="h-full flex flex-col gap-1.5 px-3 py-1.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 shrink-0 text-[11px]">
        <div className="inline-flex items-center gap-1.5">
          <span
            className="w-3.5 h-3.5 rounded-[2px] border border-[var(--border-strong)]"
            style={{backgroundColor: activeHex}}
          />
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            {activeHex}
          </span>
          <span className="text-[var(--text-muted)]">· {palette.length} colores</span>
        </div>
        <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">
          Clic: pincel · Clic der.: fondo
        </span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto touch-auto flex flex-wrap content-start gap-1">
        {palette.map((entry) => {
          const active = entry.hex === activeHex;
          return (
            <button
              key={entry.hex}
              type="button"
              onClick={() => onPickPaletteColor(entry.rgba)}
              onContextMenu={(e) => {
                e.preventDefault();
                onUseColorAsBg(entry.rgba);
              }}
              data-studio-tip={`${entry.hex} (${entry.count} px) · Clic: elegir pincel · Clic der.: fondo`}
              className={`w-[22px] h-[22px] rounded-[3px] border transition-colors shrink-0 ${
                active
                  ? 'border-[var(--accent)] outline outline-1 outline-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--text-primary)]'
              }`}
              style={{backgroundColor: entry.hex}}
            />
          );
        })}
      </div>
    </div>
  );
};

/* ==================== BOTTOM DOCK TRAY (Resizable 110–240px) ==================== */
export interface BottomDockTrayProps extends AuxSharedDataProps {
  open: boolean;
  height: number;
  onHeightChange: (h: number) => void;
  dockedPanels: AuxPanelId[];
  activeTab: AuxPanelId;
  onTabChange: (tab: AuxPanelId) => void;
  onUndockPanel: (id: AuxPanelId) => void;
  onCollapse: () => void;
}

export const BottomDockTray: React.FC<BottomDockTrayProps> = (props) => {
  const {
    open,
    height,
    onHeightChange,
    dockedPanels,
    activeTab,
    onTabChange,
    onUndockPanel,
    onCollapse,
  } = props;

  const [resizing, setResizing] = useState(false);
  const startYRef = useRef(0);
  const startHRef = useRef(height);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: PointerEvent) => {
      const dy = startYRef.current - e.clientY;
      onHeightChange(Math.max(110, Math.min(240, startHRef.current + dy)));
    };
    const onUp = () => setResizing(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [resizing, onHeightChange]);

  if (!open || dockedPanels.length === 0) return null;

  const resolvedTab = dockedPanels.includes(activeTab) ? activeTab : dockedPanels[0];

  return (
    <div
      style={{height: `${height}px`}}
      className="hidden sm:flex flex-col bg-[var(--bg-panel)] border-t border-[var(--border-subtle)] shrink-0 relative select-none">
      {/* Top 4px drag resize handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Redimensionar panel inferior"
        onPointerDown={(e) => {
          e.preventDefault();
          startYRef.current = e.clientY;
          startHRef.current = height;
          setResizing(true);
        }}
        className={`absolute -top-[2px] inset-x-0 h-[5px] z-20 cursor-row-resize transition-colors ${
          resizing ? 'bg-[var(--accent)]' : 'hover:bg-[var(--accent-muted)]'
        }`}
      />

      {/* 24px Panel Tab Header */}
      <div className="h-[24px] min-h-[24px] max-h-[24px] flex items-center justify-between px-1.5 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
        <div className="flex items-center gap-0.5 overflow-x-auto studio-scrollbar-none">
          {dockedPanels.map((id) => {
            const active = id === resolvedTab;
            const badge =
              id === 'sprites'
                ? ` (${props.slices.length || SAMPLE_SPRITES.length})`
                : id === 'history'
                  ? ` (${props.historyEntries.length})`
                  : id === 'palette'
                    ? ` (${props.palette.length})`
                    : '';
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`pr-tab !h-[24px] !px-2 !text-[11px] ${
                  active ? 'pr-tab-active' : ''
                }`}>
                {AUX_PANEL_META[id].label}
                {badge && (
                  <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onUndockPanel(resolvedTab)}
            data-studio-tip={`Desacoplar ${AUX_PANEL_META[resolvedTab].label} como ventana flotante`}
            aria-label="Desacoplar panel"
            className="pr-btn-ghost !h-[20px] !w-[20px] !p-0">
            <UiIconUndock size={12} />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            data-studio-tip="Colapsar panel inferior"
            aria-label="Colapsar panel inferior"
            className="pr-btn-ghost !h-[20px] !w-[20px] !p-0">
            <UiIconChevronDown size={12} />
          </button>
        </div>
      </div>

      {/* Active Docked Body */}
      <div className="flex-1 min-h-0 overflow-hidden bg-[var(--bg-panel)]">
        {resolvedTab === 'preview' && (
          <PreviewPanelBody
            logicalBuffer={props.logicalBuffer}
            slices={props.slices}
            backdrop={props.backdrop}
            customBackdropColor={props.customBackdropColor}
            compactHorizontal
          />
        )}
        {resolvedTab === 'sprites' && (
          <SpritesPanelBody
            slices={props.slices}
            backdrop={props.backdrop}
            customBackdropColor={props.customBackdropColor}
            assets={props.assets}
            activeSampleId={props.activeSampleId}
            onLoadSample={props.onLoadSample}
            onLoadSlice={props.onLoadSlice}
            onBatchRestoreSlices={props.onBatchRestoreSlices}
            onOpenSheetTab={props.onOpenSheetTab}
          />
        )}
        {resolvedTab === 'history' && (
          <HistoryPanelBody
            entries={props.historyEntries}
            index={props.historyIndex}
            onJumpHistory={props.onJumpHistory}
          />
        )}
        {resolvedTab === 'palette' && (
          <QuickPalettePanelBody
            palette={props.palette}
            activeColor={props.activeColor}
            onPickPaletteColor={props.onPickPaletteColor}
            onUseColorAsBg={props.onUseColorAsBg}
          />
        )}
      </div>
    </div>
  );
};

/* ==================== DRAGGABLE FLOATING AUXILIARY WINDOWS ==================== */
interface FloatingWindowProps extends AuxSharedDataProps {
  id: AuxPanelId;
  initialOffset: {x: number; y: number};
  onDockBack: (id: AuxPanelId) => void;
  onClose: (id: AuxPanelId) => void;
}

const FloatingAuxWindow: React.FC<FloatingWindowProps> = (props) => {
  const {id, initialOffset, onDockBack, onClose} = props;
  const [pos, setPos] = useState(initialOffset);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({active: false, startX: 0, startY: 0, origX: 0, origY: 0});

  const widthClass =
    id === 'preview'
      ? 'w-[180px]'
      : id === 'history'
        ? 'w-[240px]'
        : id === 'palette'
          ? 'w-[228px]'
          : 'w-[270px]';

  const bodyHeightClass =
    id === 'preview'
      ? ''
      : id === 'history'
        ? 'h-[196px]'
        : id === 'palette'
          ? 'h-[126px]'
          : 'h-[112px]';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{left: `${pos.x}px`, bottom: `${pos.y}px`}}
      className={`pr-popover pointer-events-auto absolute z-20 ${widthClass} overflow-hidden select-none`}>
      {/* Draggable 24px Titlebar */}
      <div
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          if ((e.target as HTMLElement).closest('button')) return;
          e.preventDefault();
          if (e.currentTarget.isConnected) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore capture error
            }
          }
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          setPos({
            x: Math.max(8, dragRef.current.origX + dx),
            y: Math.max(8, dragRef.current.origY - dy),
          });
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onLostPointerCapture={() => {
          dragRef.current.active = false;
        }}
        className="h-[24px] flex items-center justify-between gap-1 px-2 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] cursor-grab active:cursor-grabbing">
        <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
          {AUX_PANEL_META[id].title}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onDockBack(id)}
            data-studio-tip="Acoplar al panel inferior"
            aria-label="Acoplar al panel inferior"
            className="pr-btn-ghost !h-[18px] !w-[18px] !p-0">
            <UiIconDockBottom size={12} />
          </button>
          <button
            type="button"
            onClick={() => onClose(id)}
            data-studio-tip="Cerrar panel"
            aria-label="Cerrar panel"
            className="pr-btn-ghost !h-[18px] !w-[18px] !p-0">
            <UiIconClose size={12} />
          </button>
        </div>
      </div>

      <div className={`bg-[var(--bg-panel)] ${bodyHeightClass}`}>
        {id === 'preview' && (
          <PreviewPanelBody
            logicalBuffer={props.logicalBuffer}
            slices={props.slices}
            backdrop={props.backdrop}
            customBackdropColor={props.customBackdropColor}
          />
        )}
        {id === 'sprites' && (
          <SpritesPanelBody
            slices={props.slices}
            backdrop={props.backdrop}
            customBackdropColor={props.customBackdropColor}
            assets={props.assets}
            activeSampleId={props.activeSampleId}
            onLoadSample={props.onLoadSample}
            onLoadSlice={props.onLoadSlice}
            onBatchRestoreSlices={props.onBatchRestoreSlices}
            onOpenSheetTab={props.onOpenSheetTab}
          />
        )}
        {id === 'history' && (
          <HistoryPanelBody
            entries={props.historyEntries}
            index={props.historyIndex}
            onJumpHistory={props.onJumpHistory}
          />
        )}
        {id === 'palette' && (
          <QuickPalettePanelBody
            palette={props.palette}
            activeColor={props.activeColor}
            onPickPaletteColor={props.onPickPaletteColor}
            onUseColorAsBg={props.onUseColorAsBg}
          />
        )}
      </div>
    </div>
  );
};

export interface FloatingAuxOverlayProps extends AuxSharedDataProps {
  auxPanels: Record<AuxPanelId, AuxPanelPlacement>;
  sliderBottomOffset?: boolean;
  onDockBack: (id: AuxPanelId) => void;
  onClose: (id: AuxPanelId) => void;
}

export const FloatingAuxOverlay: React.FC<FloatingAuxOverlayProps> = ({
  auxPanels,
  sliderBottomOffset = false,
  onDockBack,
  onClose,
  ...shared
}) => {
  const floatingIds = (['preview', 'sprites', 'history', 'palette'] as AuxPanelId[]).filter(
    (id) => auxPanels[id] === 'floating',
  );
  if (floatingIds.length === 0) return null;

  const baseBottom = sliderBottomOffset ? 48 : 12;

  return (
    <>
      {floatingIds.map((id, idx) => (
        <FloatingAuxWindow
          key={id}
          id={id}
          initialOffset={{x: 12 + idx * 24, y: baseBottom + idx * 20}}
          onDockBack={onDockBack}
          onClose={onClose}
          {...shared}
        />
      ))}
    </>
  );
};
