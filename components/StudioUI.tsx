import React, {useEffect, useRef} from 'react';
import {bufferToOffscreenCanvas} from '../engine/editor';
import {BackdropMode, PixelBuffer} from '../engine/types';
import {Locale, translate, TranslationKey, useI18n} from '../i18n';
import {getPlatformAdapter} from '../platform/platformAdapter';
import {TOKENS} from '../styles/tokens';
import {
  CollapsibleSection,
  CollapsibleSectionProps,
  ColorControl,
} from './InspectorControls';

// Re-export the complete specialized inspector control library from StudioUI for seamless imports
export {
  CollapsibleSection,
  ColorControl,
  CompactSelect,
  DimensionField,
  hexToOpaqueRgba,
  InspectorInteractionProvider,
  IntensityControl,
  NumericField,
  ParameterTooltip,
  rgbaToHexOrNull,
  SegmentedControl,
  snapNumericValue,
  StudioCheckbox,
  StudioSlider,
  ToleranceControl,
} from './InspectorControls';
export type {
  CollapsibleSectionProps,
  ColorControlProps,
  CompactSelectOption,
  CompactSelectProps,
  DimensionFieldProps,
  IntensityControlProps,
  NumericFieldProps,
  ParameterContextMenuPayload,
  ParameterTooltipPayload,
  ParameterTooltipProps,
  SegmentedControlProps,
  SegmentedOption,
  StudioCheckboxProps,
  StudioSliderProps,
  ToleranceControlProps,
} from './InspectorControls';

export type CheckerSize = 'small' | 'medium' | 'large';

export const CHECKER_SIZE_OPTIONS: ReadonlyArray<{
  id: CheckerSize;
  label: string;
  cellPx: number;
}> = [
  {id: 'small', label: 'Pequeño', cellPx: 6},
  {id: 'medium', label: 'Medio', cellPx: 12},
  {id: 'large', label: 'Grande', cellPx: 20},
] as const;

export function getCheckerCellPx(size: CheckerSize): number {
  const found = CHECKER_SIZE_OPTIONS.find((o) => o.id === size);
  return found ? found.cellPx : 12;
}

export type GridStep = 1 | 4 | 8 | 16 | 32;
export type GridMajorEvery = 0 | 8 | 16;

export interface PixelGridConfig {
  enabled: boolean;
  autoShowAboveZoom: boolean;
  step: GridStep;
  majorEvery: GridMajorEvery;
  opacity: number; // 10..80
  color: string; // HEX
}

export const GRID_COLOR_PRESETS: ReadonlyArray<{hex: string; label: string}> = [
  {hex: '#FFFFFF', label: 'Claro'},
  {hex: '#000000', label: 'Oscuro'},
  {hex: '#9399A3', label: 'Grafito'},
  {hex: '#78B7D5', label: 'Acento'},
];

export const GRID_STEP_OPTIONS: ReadonlyArray<GridStep> = [1, 4, 8, 16, 32];
export const GRID_MAJOR_OPTIONS: ReadonlyArray<{value: GridMajorEvery; label: string}> = [
  {value: 0, label: 'Ninguna'},
  {value: 8, label: '8 px'},
  {value: 16, label: '16 px'},
];

const GRID_CONFIG_STORAGE_KEY = 'pixelrestore_grid_config';

export const DEFAULT_GRID_CONFIG: PixelGridConfig = {
  enabled: false,
  autoShowAboveZoom: false,
  step: 1,
  majorEvery: 8,
  opacity: 22,
  color: '#FFFFFF',
};

export function loadGridConfig(
  fallbackEnabled = false,
  fallbackAuto = false,
): PixelGridConfig {
  try {
    const raw = getPlatformAdapter().storage.getItem(GRID_CONFIG_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_GRID_CONFIG,
        enabled: fallbackEnabled,
        autoShowAboveZoom: fallbackAuto,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PixelGridConfig>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean' ? parsed.enabled : fallbackEnabled,
      autoShowAboveZoom:
        typeof parsed.autoShowAboveZoom === 'boolean'
          ? parsed.autoShowAboveZoom
          : fallbackAuto,
      step: GRID_STEP_OPTIONS.includes(parsed.step as GridStep)
        ? (parsed.step as GridStep)
        : DEFAULT_GRID_CONFIG.step,
      majorEvery:
        parsed.majorEvery === 0 || parsed.majorEvery === 8 || parsed.majorEvery === 16
          ? parsed.majorEvery
          : DEFAULT_GRID_CONFIG.majorEvery,
      opacity:
        typeof parsed.opacity === 'number' && Number.isFinite(parsed.opacity)
          ? Math.max(10, Math.min(80, Math.round(parsed.opacity)))
          : DEFAULT_GRID_CONFIG.opacity,
      color:
        typeof parsed.color === 'string'
          ? normalizeHexColor(parsed.color, DEFAULT_GRID_CONFIG.color)
          : DEFAULT_GRID_CONFIG.color,
    };
  } catch {
    return {
      ...DEFAULT_GRID_CONFIG,
      enabled: fallbackEnabled,
      autoShowAboveZoom: fallbackAuto,
    };
  }
}

export function saveGridConfig(cfg: PixelGridConfig): void {
  try {
    getPlatformAdapter().storage.setItem(
      GRID_CONFIG_STORAGE_KEY,
      JSON.stringify(cfg),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface BackdropOptionMeta {
  id: BackdropMode;
  label: string;
  shortLabel: string;
  hint: string;
}

export const BACKDROP_OPTIONS: readonly BackdropOptionMeta[] = [
  {
    id: 'checkerDark',
    label: 'Damero oscuro',
    shortLabel: 'Damero osc.',
    hint: 'Cuadrados oscuros ideal para sprites claros o blancos',
  },
  {
    id: 'checkerLight',
    label: 'Damero claro',
    shortLabel: 'Damero claro',
    hint: 'Cuadrados claros ideal para contornos y sombras oscuras',
  },
  {
    id: 'black',
    label: 'Negro',
    shortLabel: 'Negro',
    hint: 'Negro sólido (#000000) para detectar halos claros',
  },
  {
    id: 'white',
    label: 'Blanco',
    shortLabel: 'Blanco',
    hint: 'Blanco sólido (#FFFFFF) para detectar halos oscuros',
  },
  {
    id: 'custom',
    label: 'Color libre',
    shortLabel: 'Color libre',
    hint: 'Color sólido personalizado para contraste chroma',
  },
] as const;

export const BACKDROP_QUICK_SWATCHES: ReadonlyArray<{hex: string; label: string}> = [
  {hex: '#FF00FF', label: 'Magenta (#FF00FF)'},
  {hex: '#00FF66', label: 'Verde Chroma (#00FF66)'},
  {hex: '#64748B', label: 'Gris medio (#64748B)'},
  {hex: '#1D4ED8', label: 'Azul (#1D4ED8)'},
];

export function normalizeHexColor(raw: string, fallback = '#6EA87F'): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function getBackdropCssBackground(
  mode: BackdropMode,
  customColor: string,
  cellPx = 8,
): string {
  const size = Math.max(4, Math.round(cellPx));
  if (mode === 'black') return '#000000';
  if (mode === 'white') return '#FFFFFF';
  if (mode === 'custom') return normalizeHexColor(customColor, '#6EA87F');
  if (mode === 'checkerLight') {
    return `repeating-conic-gradient(${TOKENS.canvasCheckerLightA} 0% 25%, ${TOKENS.canvasCheckerLightB} 0% 50%) 0 0 / ${size * 2}px ${size * 2}px`;
  }
  return `repeating-conic-gradient(${TOKENS.canvasCheckerDarkA} 0% 25%, ${TOKENS.canvasCheckerDarkB} 0% 50%) 0 0 / ${size * 2}px ${size * 2}px`;
}

const BACKDROP_LABEL_KEY: Record<BackdropMode, TranslationKey> = {
  checkerDark: 'backdrop.checkerDark.label',
  checkerLight: 'backdrop.checkerLight.label',
  black: 'backdrop.black.label',
  white: 'backdrop.white.label',
  custom: 'backdrop.custom.label',
};

const BACKDROP_SHORT_KEY: Record<BackdropMode, TranslationKey> = {
  checkerDark: 'backdrop.checkerDark.short',
  checkerLight: 'backdrop.checkerLight.short',
  black: 'backdrop.black.label',
  white: 'backdrop.white.label',
  custom: 'backdrop.custom.short',
};

const BACKDROP_HINT_KEY: Record<BackdropMode, TranslationKey> = {
  checkerDark: 'backdrop.checkerDark.hint',
  checkerLight: 'backdrop.checkerLight.hint',
  black: 'backdrop.black.hint',
  white: 'backdrop.white.hint',
  custom: 'backdrop.custom.hint',
};

const CHECKER_SIZE_KEY: Record<CheckerSize, TranslationKey> = {
  small: 'backdrop.size.small',
  medium: 'backdrop.size.medium',
  large: 'backdrop.size.large',
};

const QUICK_SWATCH_KEY: Record<string, TranslationKey> = {
  '#FF00FF': 'backdrop.swatch.magenta',
  '#00FF66': 'backdrop.swatch.chromaGreen',
  '#64748B': 'backdrop.swatch.midGray',
  '#1D4ED8': 'backdrop.swatch.blue',
};

export function getBackdropLabel(mode: BackdropMode, locale?: Locale): string {
  return translate(BACKDROP_LABEL_KEY[mode], undefined, locale);
}

export function getCheckerSizeLabel(size: CheckerSize, locale?: Locale): string {
  return translate(CHECKER_SIZE_KEY[size], undefined, locale);
}

export function getBackdropButtonLabel(
  mode: BackdropMode,
  customColor: string,
  locale?: Locale,
): string {
  if (mode === 'custom') {
    return normalizeHexColor(customColor, '#6EA87F');
  }
  return translate(BACKDROP_SHORT_KEY[mode], undefined, locale);
}

// WeakMap-backed offscreen canvas cache keyed by PixelBuffer identity (GC-safe, zero redundant ImageData copies)
const offscreenBufferCache = new WeakMap<PixelBuffer, HTMLCanvasElement>();

export function getCachedOffscreenCanvas(buffer: PixelBuffer): HTMLCanvasElement {
  const cached = offscreenBufferCache.get(buffer);
  if (
    cached &&
    cached.width === Math.max(1, buffer.width) &&
    cached.height === Math.max(1, buffer.height)
  ) {
    return cached;
  }
  const created = bufferToOffscreenCanvas(buffer);
  offscreenBufferCache.set(buffer, created);
  return created;
}

// Cached 2x2-cell offscreen tile canvases for silky 60fps crisp checkerboard patterns
const checkerTileCache = new Map<string, HTMLCanvasElement>();

function getCheckerTileCanvas(dark: boolean, cell: number): HTMLCanvasElement {
  const safeCell = Math.max(4, Math.min(32, Math.round(cell)));
  const key = `${dark ? 'd' : 'l'}_${safeCell}`;
  const cached = checkerTileCache.get(key);
  if (cached) return cached;

  const tile = document.createElement('canvas');
  tile.width = safeCell * 2;
  tile.height = safeCell * 2;
  const tctx = tile.getContext('2d');
  if (tctx) {
    const c1 = dark ? TOKENS.canvasCheckerDarkA : TOKENS.canvasCheckerLightA;
    const c2 = dark ? TOKENS.canvasCheckerDarkB : TOKENS.canvasCheckerLightB;
    tctx.fillStyle = c1;
    tctx.fillRect(0, 0, safeCell * 2, safeCell * 2);
    tctx.fillStyle = c2;
    tctx.fillRect(0, 0, safeCell, safeCell);
    tctx.fillRect(safeCell, safeCell, safeCell, safeCell);
  }
  if (checkerTileCache.size > 48) {
    checkerTileCache.clear();
  }
  checkerTileCache.set(key, tile);
  return tile;
}

/**
 * Renders the chosen visual-only transparency backdrop onto any 2D Canvas rectangle.
 * Strictly visual — never alters image pixel buffers or exported alpha channels.
 */
export function drawBackdropOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: BackdropMode,
  customColor: string,
  cellSize = 10,
): void {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (mode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y, w, h);
  } else if (mode === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, w, h);
  } else if (mode === 'custom') {
    ctx.fillStyle = normalizeHexColor(customColor, '#6EA87F');
    ctx.fillRect(x, y, w, h);
  } else {
    const dark = mode === 'checkerDark';
    const safeCell = Math.max(4, Math.min(24, Math.round(cellSize)));
    const tile = getCheckerTileCanvas(dark, safeCell);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      ctx.translate(Math.floor(x), Math.floor(y));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, Math.ceil(w) + 2, Math.ceil(h) + 2);
    } else {
      ctx.fillStyle = dark ? TOKENS.canvasCheckerDarkA : TOKENS.canvasCheckerLightA;
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.restore();
}

export interface BackdropPickerPanelProps {
  backdrop: BackdropMode;
  customBackdropColor: string;
  onBackdropChange: (mode: BackdropMode) => void;
  onCustomBackdropColorChange: (hex: string) => void;
  checkerSize?: CheckerSize;
  onCheckerSizeChange?: (size: CheckerSize) => void;
  compact?: boolean;
}

/**
 * Reusable 5-mode transparency backdrop selector (Damero oscuro, Damero claro, Negro, Blanco, Color libre)
 * with unified ColorControl, 4 quick-contrast chroma swatches, and checkerboard cell size selector.
 */
export const BackdropPickerPanel: React.FC<BackdropPickerPanelProps> = ({
  backdrop,
  customBackdropColor,
  onBackdropChange,
  onCustomBackdropColorChange,
  checkerSize = 'medium',
  onCheckerSizeChange,
}) => {
  const {locale, t} = useI18n();
  const normalizedCustom = normalizeHexColor(customBackdropColor, '#6EA87F');
  const isCheckerMode = backdrop === 'checkerDark' || backdrop === 'checkerLight';

  return (
    <div className="space-y-2">
      {/* 5 Crisp Desktop Visual Selector Buttons */}
      <div className="grid grid-cols-5 gap-1">
        {BACKDROP_OPTIONS.map((opt) => {
          const active = backdrop === opt.id;
          const miniLabel =
            opt.id === 'checkerDark'
              ? t('backdrop.checkerDark.mini')
              : opt.id === 'checkerLight'
                ? t('backdrop.checkerLight.mini')
                : opt.id === 'custom'
                  ? t('backdrop.custom.mini')
                  : getBackdropLabel(opt.id, locale);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onBackdropChange(opt.id)}
              data-studio-tip={t(BACKDROP_HINT_KEY[opt.id])}
              aria-pressed={active}
              className={`flex flex-col items-center gap-1 p-1 rounded-[3px] border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}>
              <span
                className="w-full h-4 rounded-[2px] border border-[var(--border-strong)] block"
                style={{
                  background: getBackdropCssBackground(opt.id, normalizedCustom, 4),
                }}
              />
              <span className="text-[10px] font-medium leading-tight text-center w-full truncate">
                {miniLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Checkerboard Tile Size */}
      {onCheckerSizeChange && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
            {t('backdrop.checkerSize')}
          </span>
          <div className={`pr-segment shrink-0 ${!isCheckerMode ? 'opacity-50' : ''}`}>
            {CHECKER_SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onCheckerSizeChange(opt.id);
                  if (!isCheckerMode) onBackdropChange('checkerDark');
                }}
                aria-pressed={checkerSize === opt.id}
                className={`pr-segment-item !h-[20px] !px-2 !text-[10px] ${
                  checkerSize === opt.id ? 'pr-segment-item-active' : ''
                }`}>
                {getCheckerSizeLabel(opt.id, locale)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Unified ColorControl + 4 One-Click Chroma / Halo Contrast Swatches */}
      <ColorControl
        value={normalizedCustom}
        defaultValue="#6EA87F"
        placeholder="#6EA87F"
        onChange={(nextHex) => {
          onCustomBackdropColorChange(nextHex);
          if (backdrop !== 'custom') {
            onBackdropChange('custom');
          }
        }}
        trailingAction={
          <div className="flex items-center gap-1 shrink-0">
            {BACKDROP_QUICK_SWATCHES.map((sw) => {
              const isSelected =
                backdrop === 'custom' && normalizedCustom === sw.hex;
              const swLabel = QUICK_SWATCH_KEY[sw.hex]
                ? t(QUICK_SWATCH_KEY[sw.hex])
                : sw.label;
              return (
                <button
                  key={sw.hex}
                  type="button"
                  data-studio-tip={t('backdrop.quickSwatch', {label: swLabel})}
                  aria-label={t('backdrop.quickSwatch', {label: swLabel})}
                  onClick={() => {
                    onCustomBackdropColorChange(sw.hex);
                    if (backdrop !== 'custom') {
                      onBackdropChange('custom');
                    }
                  }}
                  className={`w-[20px] h-[20px] rounded-[3px] border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent)] outline outline-1 outline-[var(--text-primary)]'
                      : 'border-[var(--border-strong)] hover:border-[var(--text-primary)]'
                  }`}
                  style={{backgroundColor: sw.hex}}
                />
              );
            })}
          </div>
        }
      />
    </div>
  );
};

/**
 * Tiny crisp pixelated thumbnail renderer for the bottom Sprites tray,
 * displaying the exact active transparency backdrop behind each sprite.
 */
export const SpriteThumbCanvas: React.FC<{
  buffer: PixelBuffer;
  backdrop: BackdropMode;
  customBackdropColor: string;
  size?: number;
}> = ({buffer, backdrop, customBackdropColor, size = 24}) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);
    drawBackdropOnCanvas(ctx, 0, 0, size, size, backdrop, customBackdropColor, 4);

    if (buffer.width <= 0 || buffer.height <= 0) return;
    const off = getCachedOffscreenCanvas(buffer);

    const pad = 2;
    const avail = Math.max(4, size - pad * 2);
    const scale = Math.min(avail / buffer.width, avail / buffer.height);
    const dw = Math.max(1, Math.round(buffer.width * scale));
    const dh = Math.max(1, Math.round(buffer.height * scale));
    const dx = Math.floor((size - dw) / 2);
    const dy = Math.floor((size - dh) / 2);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, dx, dy, dw, dh);
  }, [buffer, backdrop, customBackdropColor, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      style={{imageRendering: 'pixelated', width: `${size}px`, height: `${size}px`}}
      className="rounded-[3px] border border-[var(--border-subtle)] shrink-0 block"
    />
  );
};

export interface StudioSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Crisp 28x16px desktop rectangular toggle switch (rounded-[3px], zero glow).
 */
export const StudioSwitch: React.FC<StudioSwitchProps> = ({
  checked,
  onChange,
  label,
  disabled = false,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`group inline-flex items-center justify-between gap-2 select-none rounded-[3px] ${
      disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
    } ${className}`}>
    {label && (
      <span className="text-[12px] font-medium text-[var(--text-primary)] text-left">
        {label}
      </span>
    )}
    <span
      className={`relative w-[28px] h-[16px] rounded-[3px] border transition-colors shrink-0 ${
        checked
          ? 'bg-[var(--accent)] border-[var(--accent)]'
          : 'bg-[var(--bg-input)] border-[var(--border-subtle)] group-hover:border-[var(--border-strong)]'
      }`}>
      <span
        className={`absolute top-1/2 -translate-y-1/2 w-[10px] h-[10px] rounded-[2px] transition-all ${
          checked
            ? 'left-[14px] bg-[var(--accent-ink)]'
            : 'left-[2px] bg-[var(--text-secondary)]'
        }`}
      />
    </span>
  </button>
);

export type InspectorSectionProps = CollapsibleSectionProps;
export const InspectorSection: React.FC<InspectorSectionProps> = (props) => (
  <CollapsibleSection {...props} />
);

/**
 * Shared DRY dismissible popover hook:
 * Closes popovers/dropdowns on outside pointerdown or Escape without ever
 * swallowing clicks on trigger buttons or portaled menu items.
 */
export function useDismissiblePopover(
  isOpen: boolean,
  onClose: () => void,
  refs: ReadonlyArray<React.RefObject<HTMLElement | null>>,
  options?: {
    closeOnResize?: boolean;
    closeOnScroll?: boolean;
    closeOnBlur?: boolean;
  },
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const refsRef = useRef(refs);
  refsRef.current = refs;

  const closeOnResize = options?.closeOnResize ?? false;
  const closeOnScroll = options?.closeOnScroll ?? false;
  const closeOnBlur = options?.closeOnBlur ?? false;

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      for (const r of refsRef.current) {
        if (r.current?.contains(target)) return;
      }
      onCloseRef.current();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCloseRef.current();
      }
    };

    const dismiss = () => onCloseRef.current();

    window.addEventListener('pointerdown', onPointerDownOutside, true);
    window.addEventListener('keydown', onKeyDown, true);
    if (closeOnResize) window.addEventListener('resize', dismiss);
    if (closeOnScroll) window.addEventListener('scroll', dismiss, true);
    if (closeOnBlur) window.addEventListener('blur', dismiss);

    return () => {
      window.removeEventListener('pointerdown', onPointerDownOutside, true);
      window.removeEventListener('keydown', onKeyDown, true);
      if (closeOnResize) window.removeEventListener('resize', dismiss);
      if (closeOnScroll) window.removeEventListener('scroll', dismiss, true);
      if (closeOnBlur) window.removeEventListener('blur', dismiss);
    };
  }, [isOpen, closeOnResize, closeOnScroll, closeOnBlur]);
}
