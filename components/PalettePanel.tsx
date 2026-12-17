import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {PALETTE_PRESETS} from '../constants';
import {rgbaToHex} from '../engine/color';
import {
  CURATED_PALETTES,
  HslAdjustments,
  isDefaultHsl,
  PaletteSortMode,
  sortPaletteEntries,
} from '../engine/finishing';
import {
  DitherMode,
  PaletteEntry,
  PipelineParams,
  PixelBuffer,
  QuantMethod,
  RGBA,
} from '../engine/types';
import {SavedPalettePreset} from '../services/savedPalettePresets';
import {
  translateCuratedPaletteLabel,
  translateDitherLabel,
  translateQuantLabel,
  useI18n,
} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {gameAudio} from '../utils/helper';
import {
  IconCopy,
  IconDownload,
  IconLock,
  IconPipette,
  IconReplace,
  IconScissors,
  IconUnlock,
  IconUpload,
} from './StudioIcons';
import {
  CollapsibleSection,
  ColorControl,
  CompactSelect,
  IntensityControl,
  ParameterTooltip,
  SegmentedControl,
  StudioCheckbox,
  StudioSlider,
  ToleranceControl,
  useDismissiblePopover,
} from './StudioUI';

const QUANT_OPTIONS: ReadonlyArray<{value: QuantMethod; label: string}> = [
  {value: 'none', label: 'Sin cuantización'},
  {value: 'kmeansOklab', label: 'K-Means en OKLab'},
  {value: 'medianCut', label: 'Median Cut'},
  {value: 'octree', label: 'Octree adaptativo'},
  {value: 'perceptual', label: 'Perceptual por distancia'},
  {value: 'adaptive', label: 'Adaptativa por regiones'},
];

const DITHER_OPTIONS: ReadonlyArray<{value: DitherMode; label: string}> = [
  {value: 'preserve', label: 'Preservar existente'},
  {value: 'none', label: 'Sin dithering'},
  {value: 'cleanAccidental', label: 'Limpiar ruido accidental'},
  {value: 'reconstruct', label: 'Reconstruir patrón'},
  {value: 'floydSteinberg', label: 'Floyd-Steinberg'},
  {value: 'bayer2', label: 'Bayer 2×2'},
  {value: 'bayer4', label: 'Bayer 4×4'},
  {value: 'bayer8', label: 'Bayer 8×8'},
  {value: 'atkinson', label: 'Atkinson'},
  {value: 'ordered', label: 'Ordenado'},
  {value: 'adaptive', label: 'Adaptativo'},
];

const PALETTE_SORT_OPTIONS: ReadonlyArray<{
  value: PaletteSortMode;
  label: string;
  tooltip: string;
}> = [
  {
    value: 'frequency',
    label: 'Frec.',
    tooltip: 'Ordena los colores por cantidad de píxeles que ocupan.',
  },
  {
    value: 'luminance',
    label: 'Luz',
    tooltip: 'Ordena de oscuro a claro según luminancia perceptual OKLab.',
  },
  {
    value: 'hue',
    label: 'Matiz',
    tooltip: 'Agrupa los tonos por ángulo cromático y luminancia.',
  },
  {
    value: 'custom',
    label: 'Manual',
    tooltip: 'Orden personalizado guardado por documento al arrastrar muestras.',
  },
];

export interface PalettePanelProps {
  params: PipelineParams;
  profileDefaults: PipelineParams;
  logicalBuffer: PixelBuffer;
  palette: PaletteEntry[];
  activeColor: RGBA;
  paletteSortMode: PaletteSortMode;
  customPaletteOrder: string[];
  onPaletteSortModeChange: (mode: PaletteSortMode) => void;
  onReorderPaletteOrder: (nextOrder: string[]) => void;
  onPatchParams: (
    partial: Partial<PipelineParams>,
    overrideMeta?: {label?: string; debounce?: boolean},
  ) => void;
  onPickPaletteColor: (rgba: RGBA) => void;
  onSetColorsLocked: (hexes: string[], locked: boolean) => void;
  onReplacePaletteColors: (fromHexes: string[], toHex: string) => void;
  onDeletePaletteColors: (hexes: string[]) => void;
  onMergeSelectedColors: (hexes: string[]) => void;
  onMergeSimilarColors: (deltaE: number) => void;
  onUseColorAsBg: (rgba: RGBA) => void;
  onCopyHexFeedback: (hex: string) => void;
  onImportPaletteText: (text: string) => void;
  onExportPalette: (fmt: 'gpl' | 'json' | 'hex' | 'png') => void;
  activeCuratedPaletteId: string | null;
  onApplyCuratedPalette: (presetId: string | null) => void;
  savedPalettePresets: SavedPalettePreset[];
  onSavePalettePreset: (name: string) => void;
  onRenamePalettePreset: (id: string, name: string) => void;
  onDeletePalettePreset: (id: string) => void;
  onApplyPalettePreset: (id: string) => void;
  hslAdj: HslAdjustments;
  onHslAdjChange: (next: HslAdjustments) => void;
  onApplyHslAdj: () => void;
  onResetHslAdj: () => void;
  interpSectionOpen: boolean;
  onInterpSectionOpenChange: (open: boolean) => void;
  paletteSectionOpen: boolean;
  onPaletteSectionOpenChange: (open: boolean) => void;
  ditherSectionOpen: boolean;
  onDitherSectionOpenChange: (open: boolean) => void;
  interpSectionRef: React.RefObject<HTMLDivElement>;
  paletteSectionRef: React.RefObject<HTMLDivElement>;
  ditherSectionRef: React.RefObject<HTMLDivElement>;
}

interface SwatchContextMenuState {
  x: number;
  y: number;
  targetHex: string;
}

export const PalettePanel: React.FC<PalettePanelProps> = ({
  params,
  profileDefaults,
  logicalBuffer,
  palette,
  activeColor,
  paletteSortMode,
  customPaletteOrder,
  onPaletteSortModeChange,
  onReorderPaletteOrder,
  onPatchParams,
  onPickPaletteColor,
  onSetColorsLocked,
  onReplacePaletteColors,
  onDeletePaletteColors,
  onMergeSelectedColors,
  onMergeSimilarColors,
  onUseColorAsBg,
  onCopyHexFeedback,
  onImportPaletteText,
  onExportPalette,
  activeCuratedPaletteId,
  onApplyCuratedPalette,
  savedPalettePresets,
  onSavePalettePreset,
  onRenamePalettePreset,
  onDeletePalettePreset,
  onApplyPalettePreset,
  hslAdj,
  onHslAdjChange,
  onApplyHslAdj,
  onResetHslAdj,
  interpSectionOpen,
  onInterpSectionOpenChange,
  paletteSectionOpen,
  onPaletteSectionOpenChange,
  ditherSectionOpen,
  onDitherSectionOpenChange,
  interpSectionRef,
  paletteSectionRef,
  ditherSectionRef,
}) => {
  const {locale, t} = useI18n();
  const activeHex = rgbaToHex(activeColor[0], activeColor[1], activeColor[2]);

  const quantOptions = useMemo(
    () =>
      QUANT_OPTIONS.map((o) => ({
        value: o.value,
        label: translateQuantLabel(o.value, locale),
      })),
    [locale],
  );

  const ditherOptions = useMemo(
    () =>
      DITHER_OPTIONS.map((o) => ({
        value: o.value,
        label: translateDitherLabel(o.value, locale),
      })),
    [locale],
  );

  const paletteSortOptions = useMemo<
    ReadonlyArray<{value: PaletteSortMode; label: string; tooltip: string}>
  >(
    () => [
      {
        value: 'frequency',
        label: t('palette.sort.frequency'),
        tooltip: t('palette.sort.frequencyTip'),
      },
      {
        value: 'luminance',
        label: t('palette.sort.luminance'),
        tooltip: t('palette.sort.luminanceTip'),
      },
      {
        value: 'hue',
        label: t('palette.sort.hue'),
        tooltip: t('palette.sort.hueTip'),
      },
      {
        value: 'custom',
        label: t('palette.sort.custom'),
        tooltip: t('palette.sort.customTip'),
      },
    ],
    [t],
  );

  const sortedPalette = useMemo(
    () => sortPaletteEntries(palette, paletteSortMode, customPaletteOrder),
    [palette, paletteSortMode, customPaletteOrder],
  );

  // Total non-transparent pixel count computed directly from real logicalBuffer
  const totalOpaquePixels = useMemo(() => {
    const d = logicalBuffer.data;
    let count = 0;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i] >= 32) count++;
    }
    return count;
  }, [logicalBuffer]);

  // Multi-selection state (synchronized cleanly when palette entries change)
  const [selectedHexes, setSelectedHexes] = useState<string[]>([]);
  const [anchorHex, setAnchorHex] = useState<string | null>(null);
  const [hoveredHex, setHoveredHex] = useState<string | null>(null);
  const [showReplaceInline, setShowReplaceInline] = useState(false);
  const [replaceTargetHex, setReplaceTargetHex] = useState('#78B7D5');
  const [newPresetName, setNewPresetName] = useState('');
  const [presetNameDrafts, setPresetNameDrafts] = useState<Record<string, string>>({});
  const [contextMenu, setContextMenu] = useState<SwatchContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const palImportRef = useRef<HTMLInputElement>(null);

  // Pointer-event swatch reordering state (zero HTML5 DnD quirks)
  const [dragState, setDragState] = useState<{
    sourceHex: string;
    hoverHex: string | null;
    clientX: number;
    clientY: number;
    active: boolean;
  } | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    sourceHex: string;
    startX: number;
    startY: number;
    active: boolean;
    hoverHex: string | null;
  }>({
    pointerId: null,
    sourceHex: '',
    startX: 0,
    startY: 0,
    active: false,
    hoverHex: null,
  });
  const suppressNextClickRef = useRef(false);

  // Prune selection when colors disappear from active logical image
  const paletteHexSet = useMemo(
    () => new Set(sortedPalette.map((p) => p.hex)),
    [sortedPalette],
  );

  useEffect(() => {
    setSelectedHexes((prev) => {
      const filtered = prev.filter((h) => paletteHexSet.has(h));
      if (filtered.length === prev.length) return prev;
      return filtered;
    });
  }, [paletteHexSet]);

  // Effective selection falls back to active foreground swatch if in palette, else first swatch
  const effectiveSelected = useMemo(() => {
    if (selectedHexes.length > 0) return selectedHexes;
    if (paletteHexSet.has(activeHex)) return [activeHex];
    return sortedPalette[0] ? [sortedPalette[0].hex] : [];
  }, [selectedHexes, paletteHexSet, activeHex, sortedPalette]);

  const effectiveSelectedSet = useMemo(
    () => new Set(effectiveSelected),
    [effectiveSelected],
  );

  // Inspector target: hovered swatch takes live priority, else primary focused selection
  const inspectedEntry: PaletteEntry | null = useMemo(() => {
    if (hoveredHex) {
      const h = sortedPalette.find((e) => e.hex === hoveredHex);
      if (h) return h;
    }
    const primaryHex =
      effectiveSelected[effectiveSelected.length - 1] ?? activeHex;
    return (
      sortedPalette.find((e) => e.hex === primaryHex) ??
      sortedPalette[0] ??
      null
    );
  }, [hoveredHex, effectiveSelected, activeHex, sortedPalette]);

  const inspectedPercent = useMemo(() => {
    if (!inspectedEntry || totalOpaquePixels <= 0) return '0.0';
    return ((inspectedEntry.count / totalOpaquePixels) * 100).toFixed(1);
  }, [inspectedEntry, totalOpaquePixels]);

  // Dismiss swatch context menu cleanly via shared DRY hook
  useDismissiblePopover(
    contextMenu !== null,
    () => setContextMenu(null),
    [contextMenuRef],
    {closeOnScroll: true, closeOnBlur: true},
  );

  // Measure and clamp swatch context menu inside viewport bounds
  useLayoutEffect(() => {
    if (!contextMenu || !contextMenuRef.current) return;
    const rect = contextMenuRef.current.getBoundingClientRect();
    const clampedX = Math.max(
      6,
      Math.min(window.innerWidth - rect.width - 6, contextMenu.x),
    );
    const clampedY = Math.max(
      6,
      Math.min(window.innerHeight - rect.height - 6, contextMenu.y),
    );
    if (
      Math.abs(clampedX - contextMenu.x) > 1 ||
      Math.abs(clampedY - contextMenu.y) > 1
    ) {
      setContextMenu((prev) =>
        prev ? {...prev, x: Math.round(clampedX), y: Math.round(clampedY)} : null,
      );
    }
  }, [contextMenu]);

  // Global pointer listeners for smooth swatch drag-reordering
  const isDragMounted = dragState !== null;
  const sortedHexListRef = useRef<string[]>([]);
  sortedHexListRef.current = sortedPalette.map((e) => e.hex);

  useEffect(() => {
    if (!isDragMounted) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (d.pointerId === null || e.pointerId !== d.pointerId) return;
      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.active && dist <= 5) return;
      d.active = true;

      let hoverHex: string | null = null;
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        const attr = (el as HTMLElement).getAttribute?.('data-swatch-hex');
        if (attr) {
          hoverHex = attr;
          break;
        }
      }
      d.hoverHex = hoverHex;
      setDragState({
        sourceHex: d.sourceHex,
        hoverHex,
        clientX: e.clientX,
        clientY: e.clientY,
        active: true,
      });
    };

    const finish = (commit: boolean, pointerId?: number) => {
      const d = dragRef.current;
      if (d.pointerId === null) return;
      if (pointerId !== undefined && eIdMismatch(d.pointerId, pointerId)) return;
      const wasActive = d.active;
      const src = d.sourceHex;
      const dst = d.hoverHex;
      d.pointerId = null;
      d.active = false;
      d.hoverHex = null;
      setDragState(null);

      if (wasActive) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);
        if (commit && dst && src && dst !== src) {
          const order = [...sortedHexListRef.current];
          const fromIdx = order.indexOf(src);
          const toIdx = order.indexOf(dst);
          if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
            const [moved] = order.splice(fromIdx, 1);
            order.splice(toIdx, 0, moved);
            onReorderPaletteOrder(order);
            gameAudio.playCrispClick();
          }
        }
      }
    };

    const onUp = (e: PointerEvent) => finish(true, e.pointerId);
    const onCancel = (e: PointerEvent) => finish(false, e.pointerId);
    const onBlur = () => finish(false);

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [isDragMounted, onReorderPaletteOrder]);

  const handleSwatchClick = useCallback(
    (entry: PaletteEntry, e: React.MouseEvent) => {
      if (suppressNextClickRef.current) return;
      const isToggle = e.ctrlKey || e.metaKey;
      const isRange = e.shiftKey;

      if (isRange && anchorHex) {
        const list = sortedPalette.map((p) => p.hex);
        const startIdx = list.indexOf(anchorHex);
        const endIdx = list.indexOf(entry.hex);
        if (startIdx >= 0 && endIdx >= 0) {
          const lo = Math.min(startIdx, endIdx);
          const hi = Math.max(startIdx, endIdx);
          const range = list.slice(lo, hi + 1);
          setSelectedHexes(range);
          onPickPaletteColor(entry.rgba);
          return;
        }
      }

      if (isToggle) {
        setSelectedHexes((prev) => {
          const base = prev.length > 0 ? prev : effectiveSelected;
          const exists = base.includes(entry.hex);
          const next = exists
            ? base.filter((h) => h !== entry.hex)
            : [...base, entry.hex];
          return next.length > 0 ? next : [entry.hex];
        });
        setAnchorHex(entry.hex);
        onPickPaletteColor(entry.rgba);
        return;
      }

      setSelectedHexes([entry.hex]);
      setAnchorHex(entry.hex);
      onPickPaletteColor(entry.rgba);
    },
    [anchorHex, sortedPalette, effectiveSelected, onPickPaletteColor],
  );

  const handleOpenSwatchContextMenu = useCallback(
    (entry: PaletteEntry, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!effectiveSelectedSet.has(entry.hex)) {
        setSelectedHexes([entry.hex]);
        setAnchorHex(entry.hex);
      }
      const menuW = 216;
      const menuH = 224;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
      setContextMenu({
        x: Math.max(8, Math.min(vw - menuW - 8, e.clientX)),
        y: Math.max(8, Math.min(vh - menuH - 8, e.clientY)),
        targetHex: entry.hex,
      });
    },
    [effectiveSelectedSet],
  );

  const allSelectedLocked = useMemo(() => {
    if (effectiveSelected.length === 0) return false;
    const lockedSet = new Set(params.lockedColors.map((h) => h.toUpperCase()));
    return effectiveSelected.every((h) => lockedSet.has(h.toUpperCase()));
  }, [effectiveSelected, params.lockedColors]);

  const handleCopyHex = useCallback(
    (hex: string) => {
      try {
        void navigator.clipboard?.writeText(hex);
      } catch {
        // Ignore clipboard errors in sandboxed contexts
      }
      gameAudio.playCrispClick();
      onCopyHexFeedback(hex);
    },
    [onCopyHexFeedback],
  );

  const hslModified = !isDefaultHsl(hslAdj);
  const interpModified =
    params.interpStrength !== profileDefaults.interpStrength ||
    params.interpTolerance !== profileDefaults.interpTolerance ||
    params.interpProtectDetails !== profileDefaults.interpProtectDetails ||
    params.interpProtectOutlines !== profileDefaults.interpProtectOutlines ||
    params.interpProtectArtAA !== profileDefaults.interpProtectArtAA;
  const paletteModified =
    params.quantMethod !== profileDefaults.quantMethod ||
    params.targetColors !== profileDefaults.targetColors ||
    params.mergeNearDuplicateThreshold !==
      profileDefaults.mergeNearDuplicateThreshold ||
    params.preserveRareColors !== profileDefaults.preserveRareColors;
  const ditherModified =
    params.ditherMode !== profileDefaults.ditherMode ||
    params.ditherStrength !== profileDefaults.ditherStrength ||
    params.ditherDensity !== profileDefaults.ditherDensity;

  const selectionBadge =
    selectedHexes.length > 1
      ? t('palette.badgeMulti', {total: palette.length, sel: selectedHexes.length})
      : t('palette.badgeSingle', {total: palette.length});

  return (
    <>
      <CollapsibleSection
        title={t('palette.savedPresetsTitle')}
        tooltip={t('palette.savedPresetsTooltip')}
        defaultOpen={true}
        badge={savedPalettePresets.length || undefined}>
        <div className="space-y-2">
          <p className="text-[11px] text-[var(--text-muted)]">
            {t('palette.presetSummary', {
              count: new Set(palette.map((entry) => entry.hex.toUpperCase())).size,
              mode: translateDitherLabel(params.ditherMode, locale),
            })}
          </p>
          <form
            className="flex gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              if (!newPresetName.trim() || !palette.length) return;
              onSavePalettePreset(newPresetName);
              setNewPresetName('');
            }}>
            <input
              type="text"
              maxLength={60}
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              placeholder={t('palette.savedPresetName')}
              aria-label={t('palette.savedPresetName')}
              className="pr-input min-w-0 flex-1 !h-[26px]"
            />
            <button
              type="submit"
              disabled={!newPresetName.trim() || palette.length === 0}
              className="pr-btn-primary pr-btn-sm shrink-0 disabled:opacity-50">
              {t('palette.savedPresetSave')}
            </button>
          </form>
          {savedPalettePresets.map((preset) => {
            const draftName = presetNameDrafts[preset.id] ?? preset.name;
            return (
              <div
                key={preset.id}
                className="rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-base)] p-1.5 space-y-1.5">
                <input
                  type="text"
                  maxLength={60}
                  value={draftName}
                  aria-label={t('palette.savedPresetRename', {name: preset.name})}
                  onChange={(e) =>
                    setPresetNameDrafts((prev) => ({
                      ...prev,
                      [preset.id]: e.target.value,
                    }))
                  }
                  onBlur={() => {
                    if (draftName.trim() && draftName.trim() !== preset.name) {
                      onRenamePalettePreset(preset.id, draftName);
                    }
                    setPresetNameDrafts((prev) => {
                      const next = {...prev};
                      delete next[preset.id];
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="pr-input w-full !h-[25px]"
                />
                <div className="flex h-1.5 w-full overflow-hidden rounded-[2px]">
                  {preset.colors.map((hex) => (
                    <span
                      key={hex}
                      className="h-full flex-1"
                      style={{backgroundColor: hex}}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="min-w-0 truncate font-mono text-[9px] text-[var(--text-muted)]">
                    {translateDitherLabel(preset.ditherMode, locale)}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => onApplyPalettePreset(preset.id)}
                      className="pr-btn-primary pr-btn-sm">
                      {t('palette.savedPresetApply')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePalettePreset(preset.id)}
                      aria-label={t('palette.savedPresetDelete', {name: preset.name})}
                      className="pr-btn pr-btn-sm">
                      {t('palette.savedPresetDeleteShort')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* 1. COMPACT INTERACTIVE PALETTE SWATCHES + INSPECTOR + CONTEXT ACTIONS */}
      <div ref={paletteSectionRef}>
        <CollapsibleSection
          title={t('palette.docTitle')}
          tooltip={t('palette.docTooltip')}
          open={paletteSectionOpen}
          onOpenChange={onPaletteSectionOpenChange}
          badge={selectionBadge}
          right={
            selectedHexes.length > 1 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedHexes(
                    paletteHexSet.has(activeHex) ? [activeHex] : [],
                  );
                  gameAudio.playCrispClick();
                }}
                className="text-[10px] font-medium text-[var(--accent)] hover:underline cursor-pointer px-1">
                {t('palette.clearSel')}
              </button>
            ) : undefined
          }>
          <SegmentedControl<PaletteSortMode>
            label={t('palette.sort')}
            layout="inline"
            value={paletteSortMode}
            defaultValue="frequency"
            options={paletteSortOptions}
            onChange={(mode) => {
              onPaletteSortModeChange(mode);
              gameAudio.playCrispClick();
            }}
          />

          {/* Dense Uniform 22x22px Swatch Grid */}
          {sortedPalette.length === 0 ? (
            <div className="py-2 text-left text-[11px] text-[var(--text-muted)] leading-snug">
              {t('palette.empty')}
            </div>
          ) : (
            <div
              className="max-h-[144px] overflow-y-auto py-1 grid gap-[4px]"
              style={{
                gridTemplateColumns: 'repeat(auto-fill, 22px)',
              }}>
              {sortedPalette.map((entry) => {
                const isSelected = effectiveSelectedSet.has(entry.hex);
                const isPrimaryActive = activeHex === entry.hex;
                const isDragSource =
                  dragState?.active && dragState.sourceHex === entry.hex;
                const isDragTarget =
                  dragState?.active &&
                  dragState.hoverHex === entry.hex &&
                  dragState.sourceHex !== entry.hex;
                const pct =
                  totalOpaquePixels > 0
                    ? ((entry.count / totalOpaquePixels) * 100).toFixed(1)
                    : '0.0';

                return (
                  <button
                    key={entry.hex}
                    type="button"
                    data-swatch-hex={entry.hex}
                    onMouseEnter={() => setHoveredHex(entry.hex)}
                    onMouseLeave={() =>
                      setHoveredHex((prev) => (prev === entry.hex ? null : prev))
                    }
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      dragRef.current = {
                        pointerId: e.pointerId,
                        sourceHex: entry.hex,
                        startX: e.clientX,
                        startY: e.clientY,
                        active: false,
                        hoverHex: null,
                      };
                      setDragState({
                        sourceHex: entry.hex,
                        hoverHex: null,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        active: false,
                      });
                    }}
                    onClick={(e) => handleSwatchClick(entry, e)}
                    onContextMenu={(e) => handleOpenSwatchContextMenu(entry, e)}
                    data-studio-tip={`${entry.hex} · ${entry.count} px (${pct}%)${
                      entry.locked ? ` · ${t('palette.protectedTag')}` : ''
                    }${entry.role === 'interpolated' ? ` · ${t('palette.possibleInterp')}` : ''}`}
                    style={{
                      backgroundColor: entry.hex,
                      outline: isDragTarget
                        ? `2px solid ${TOKENS.textPrimary}`
                        : isSelected
                          ? `2px solid ${TOKENS.accent}`
                          : undefined,
                      outlineOffset: isSelected || isDragTarget ? '1px' : undefined,
                    }}
                    className={`relative w-[22px] h-[22px] rounded-[3px] border border-[var(--border-subtle)] cursor-pointer select-none transition-opacity ${
                      isDragSource ? 'opacity-40' : 'opacity-100'
                    }`}>
                    {/* Crisp inner white corner frame for active drawing color */}
                    {isPrimaryActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[2px] rounded-[1px] border border-white/90"
                      />
                    )}
                    {/* Subtle lock indicator dot/corner */}
                    {entry.locked && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-[2px] -right-[2px] w-[9px] h-[9px] rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--semantic-warn)]">
                        <IconLock size={7} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Real Color Inspector Readout Strip (Flat — Zero Nested Cards) */}
          {inspectedEntry && (
            <div className="-mx-3 px-3 py-2 bg-[var(--bg-base)] border-y border-[var(--border-subtle)] space-y-1.5 leading-snug">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-[18px] h-[18px] rounded-[3px] border border-[var(--border-strong)] shrink-0"
                    style={{backgroundColor: inspectedEntry.hex}}
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyHex(inspectedEntry.hex)}
                    data-studio-tip={t('palette.copyHexTitle')}
                    className="font-mono tabular-nums text-[12px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer">
                    <span>{inspectedEntry.hex}</span>
                    <IconCopy size={11} className="text-[var(--text-secondary)]" />
                  </button>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0">
                  RGB({inspectedEntry.rgba[0]}, {inspectedEntry.rgba[1]},{' '}
                  {inspectedEntry.rgba[2]})
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)] font-medium">
                    {inspectedEntry.count} px
                  </strong>{' '}
                  · {inspectedPercent}%
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  {inspectedEntry.locked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[var(--semantic-warn)]">
                      <IconLock size={10} /> {t('palette.protectedTag')}
                    </span>
                  )}
                  {inspectedEntry.role === 'interpolated' && (
                    <ParameterTooltip
                      title={t('palette.possibleInterp')}
                      description={t('palette.possibleInterpTip')}>
                      <span className="text-[10px] font-mono text-[var(--text-secondary)] cursor-help">
                        {t('palette.possibleInterp')}
                      </span>
                    </ParameterTooltip>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Contextual Actions Bar */}
          <div className="space-y-1.5 pt-0.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!inspectedEntry}
                onClick={() => {
                  const target =
                    sortedPalette.find(
                      (e) =>
                        e.hex ===
                        effectiveSelected[effectiveSelected.length - 1],
                    ) ?? inspectedEntry;
                  if (target) onPickPaletteColor(target.rgba);
                }}
                data-studio-tip={t('palette.paintTip')}
                className="pr-btn pr-btn-sm w-full">
                <IconPipette size={13} className="shrink-0" />
                <span className="truncate">{t('palette.paint')}</span>
              </button>

              <button
                type="button"
                disabled={effectiveSelected.length === 0}
                onClick={() =>
                  onSetColorsLocked(effectiveSelected, !allSelectedLocked)
                }
                data-studio-tip={t('palette.lockTip')}
                className={`pr-btn pr-btn-sm w-full ${
                  allSelectedLocked ? 'pr-btn-active' : ''
                }`}>
                {allSelectedLocked ? (
                  <IconUnlock size={13} className="text-[var(--accent)] shrink-0" />
                ) : (
                  <IconLock size={13} className="shrink-0" />
                )}
                <span className="truncate">
                  {allSelectedLocked ? t('palette.unlock') : t('palette.lock')}
                  {effectiveSelected.length > 1
                    ? ` (${effectiveSelected.length})`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                disabled={effectiveSelected.length === 0}
                onClick={() => {
                  setShowReplaceInline((v) => !v);
                  if (inspectedEntry) setReplaceTargetHex(inspectedEntry.hex);
                  gameAudio.playCrispClick();
                }}
                data-studio-tip={t('palette.replaceTip')}
                className={`pr-btn pr-btn-sm w-full ${
                  showReplaceInline ? 'pr-btn-active' : ''
                }`}>
                <IconReplace size={13} className="shrink-0" />
                <span className="truncate">{t('palette.replace')}</span>
              </button>

              <button
                type="button"
                disabled={effectiveSelected.length === 0}
                onClick={() => {
                  onDeletePaletteColors(effectiveSelected);
                  setSelectedHexes([]);
                }}
                data-studio-tip={t('palette.deleteTip')}
                className="pr-btn pr-btn-sm w-full">
                <span className="truncate">
                  {t('palette.delete')}
                  {effectiveSelected.length > 1
                    ? ` (${effectiveSelected.length})`
                    : ''}
                </span>
              </button>
            </div>

            {showReplaceInline && (
              <div className="pt-1">
                <ColorControl
                  label={
                    effectiveSelected.length > 1
                      ? t('palette.replaceManyLabel', {
                          count: effectiveSelected.length,
                        })
                      : t('palette.replaceOneLabel', {
                          hex: effectiveSelected[0] ?? '',
                        })
                  }
                  value={replaceTargetHex}
                  defaultValue="#78B7D5"
                  onChange={setReplaceTargetHex}
                  trailingAction={
                    <button
                      type="button"
                      onClick={() => {
                        onReplacePaletteColors(
                          effectiveSelected,
                          replaceTargetHex,
                        );
                        setShowReplaceInline(false);
                      }}
                      className="pr-btn-primary pr-btn-sm text-[#131518] font-semibold shrink-0">
                      {t('palette.apply')}
                    </button>
                  }
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-1.5">
              {effectiveSelected.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    onMergeSelectedColors(effectiveSelected);
                    setSelectedHexes([]);
                  }}
                  className="pr-btn-primary pr-btn-sm text-[#131518] font-semibold w-full">
                  {t('palette.mergeSelection', {count: effectiveSelected.length})}
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <ParameterTooltip
                  title={t('palette.mergeSimilarTitle')}
                  description={t('palette.mergeSimilarTip', {
                    de: Math.max(2, params.mergeNearDuplicateThreshold),
                  })}>
                  <button
                    type="button"
                    disabled={palette.length < 2}
                    onClick={() =>
                      onMergeSimilarColors(
                        Math.max(2, params.mergeNearDuplicateThreshold),
                      )
                    }
                    className="pr-btn pr-btn-sm w-full">
                    <span className="truncate">
                      {t('palette.mergeSimilarBtn', {
                        de: Math.max(2, params.mergeNearDuplicateThreshold),
                      })}
                    </span>
                  </button>
                </ParameterTooltip>

                <button
                  type="button"
                  disabled={!inspectedEntry}
                  onClick={() => {
                    const target =
                      sortedPalette.find(
                        (e) =>
                          e.hex ===
                          effectiveSelected[effectiveSelected.length - 1],
                      ) ?? inspectedEntry;
                    if (target) onUseColorAsBg(target.rgba);
                  }}
                  data-studio-tip={t('palette.setAsBgTip')}
                  className="pr-btn pr-btn-sm w-full">
                  <IconScissors size={13} className="shrink-0" />
                  <span className="truncate">{t('palette.setAsBg')}</span>
                </button>
              </div>
            </div>

            {/* Clean Import / Export Palette Row */}
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
              <div className="flex items-center gap-1">
                <input
                  ref={palImportRef}
                  type="file"
                  accept=".gpl,.hex,.json,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) f.text().then(onImportPaletteText);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => palImportRef.current?.click()}
                  data-studio-tip={t('palette.importTip')}
                  className="pr-btn pr-btn-sm flex-1">
                  <IconUpload size={13} className="shrink-0" />
                  <span>{t('palette.import')}</span>
                </button>
                <span className="text-[10px] font-mono text-[var(--text-muted)] px-1 shrink-0">
                  <IconDownload size={12} className="inline -mt-0.5 mr-0.5" />
                </span>
                {(['gpl', 'json', 'hex', 'png'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onExportPalette(fmt)}
                    data-studio-tip={t('palette.exportFmtTip', {fmt: fmt.toUpperCase()})}
                    className="pr-btn pr-btn-sm !px-1.5 font-mono uppercase !text-[10px]">
                    .{fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CollapsibleSection>
      </div>

      {/* 2. OKLAB ANTI-INTERPOLATION */}
      <div ref={interpSectionRef}>
        <CollapsibleSection
          title={t('palette.antiInterpTitle')}
          tooltip={t('palette.antiInterpTooltip')}
          open={interpSectionOpen}
          onOpenChange={onInterpSectionOpenChange}
          badge={`${params.interpStrength}%`}
          canReset={interpModified}
          resetTooltip={t('palette.resetAntiInterpTip')}
          onReset={() =>
            onPatchParams(
              {
                interpStrength: profileDefaults.interpStrength,
                interpTolerance: profileDefaults.interpTolerance,
                interpProtectDetails: profileDefaults.interpProtectDetails,
                interpProtectOutlines: profileDefaults.interpProtectOutlines,
                interpProtectArtAA: profileDefaults.interpProtectArtAA,
              },
              {label: t('history.resetAntiInterp'), debounce: false},
            )
          }>
          <IntensityControl
            label={t('palette.strength')}
            value={params.interpStrength}
            defaultValue={profileDefaults.interpStrength}
            tooltip={t('palette.strengthTip')}
            onChange={(v) => onPatchParams({interpStrength: v})}
          />
          <ToleranceControl
            label={t('palette.collinearTol')}
            value={params.interpTolerance}
            min={0}
            max={100}
            defaultValue={profileDefaults.interpTolerance}
            unit="%"
            tooltip={t('palette.collinearTolTip')}
            onChange={(v) => onPatchParams({interpTolerance: v})}
          />
          <div className="space-y-1.5 pt-0.5">
            <StudioCheckbox
              checked={params.interpProtectDetails}
              defaultValue={profileDefaults.interpProtectDetails}
              onChange={(v) => onPatchParams({interpProtectDetails: v})}
              label={t('palette.protectGlints')}
              tooltip={t('palette.protectGlintsTip')}
            />
            <StudioCheckbox
              checked={params.interpProtectOutlines}
              defaultValue={profileDefaults.interpProtectOutlines}
              onChange={(v) => onPatchParams({interpProtectOutlines: v})}
              label={t('palette.preserveOutlines')}
              tooltip={t('palette.preserveOutlinesTip')}
            />
            <StudioCheckbox
              checked={params.interpProtectArtAA}
              defaultValue={profileDefaults.interpProtectArtAA}
              onChange={(v) => onPatchParams({interpProtectArtAA: v})}
              label={t('palette.protectArtAA')}
              tooltip={t('palette.protectArtAATip')}
            />
          </div>
        </CollapsibleSection>
      </div>

      {/* 3. QUANTIZATION */}
      <CollapsibleSection
        title={t('palette.quantTitle')}
        tooltip={t('palette.quantTooltip')}
        defaultOpen={false}
        badge={t('palette.maxBadge', {count: params.targetColors})}
        canReset={paletteModified}
        resetTooltip={t('palette.resetQuantTip')}
        onReset={() =>
          onPatchParams(
            {
              quantMethod: profileDefaults.quantMethod,
              targetColors: profileDefaults.targetColors,
              mergeNearDuplicateThreshold:
                profileDefaults.mergeNearDuplicateThreshold,
              preserveRareColors: profileDefaults.preserveRareColors,
            },
            {label: t('history.resetQuant'), debounce: false},
          )
        }>
        <CompactSelect
          label={t('palette.quantAlgorithm')}
          value={params.quantMethod}
          defaultValue={profileDefaults.quantMethod}
          options={quantOptions}
          tooltip={t('palette.quantAlgorithmTip')}
          onChange={(v) => onPatchParams({quantMethod: v})}
        />

        <StudioSlider
          label={t('palette.targetColors')}
          value={params.targetColors}
          min={2}
          max={256}
          step={1}
          defaultValue={profileDefaults.targetColors}
          unit={t('palette.colUnit')}
          tooltip={t('palette.targetColorsTip')}
          onChange={(v) => onPatchParams({targetColors: v})}
        />

        <div className="flex flex-wrap gap-1">
          {PALETTE_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPatchParams({targetColors: n})}
              className={`h-[22px] px-1.5 rounded-[3px] border font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                params.targetColors === n
                  ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                  : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}>
              {n}
            </button>
          ))}
        </div>

        <ToleranceControl
          label={t('palette.mergeNearDup')}
          value={params.mergeNearDuplicateThreshold}
          min={0}
          max={20}
          step={1}
          defaultValue={profileDefaults.mergeNearDuplicateThreshold}
          unit="ΔE"
          tooltip={t('palette.mergeNearDupTip')}
          onChange={(v) => onPatchParams({mergeNearDuplicateThreshold: v})}
        />

        <StudioCheckbox
          checked={params.preserveRareColors}
          defaultValue={profileDefaults.preserveRareColors}
          onChange={(v) => onPatchParams({preserveRareColors: v})}
          label={t('palette.preserveRare')}
          tooltip={t('palette.preserveRareTip')}
        />
      </CollapsibleSection>

      {/* 4. PRESET PALETTES */}
      <CollapsibleSection
        title={t('palette.presetsTitle')}
        tooltip={t('palette.presetsTooltip')}
        defaultOpen={false}
        badge={
          activeCuratedPaletteId
            ? t('palette.activeBadge')
            : t('palette.originalBadge')
        }
        canReset={activeCuratedPaletteId !== null}
        resetTooltip={t('palette.resetPresetTip')}
        onReset={() => onApplyCuratedPalette(null)}>
        <div className="grid grid-cols-2 gap-1">
          {CURATED_PALETTES.map((preset) => {
            const isSelected = activeCuratedPaletteId === preset.id;
            const presetLabel = translateCuratedPaletteLabel(
              preset.id,
              preset.label,
              locale,
            );
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyCuratedPalette(preset.id)}
                data-studio-tip={t('palette.presetRemapTip', {
                  label: presetLabel,
                  count: preset.colors.length,
                })}
                className={`text-left p-1.5 rounded-[3px] border transition-colors space-y-1 cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                }`}>
                <div className="text-[11px] font-medium truncate leading-tight">
                  {presetLabel}
                </div>
                <div className="flex h-1.5 w-full rounded-[2px] overflow-hidden">
                  {preset.colors.map((hex) => (
                    <span
                      key={hex}
                      className="flex-1 h-full"
                      style={{backgroundColor: hex}}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* 5. HSL ADJUSTMENT */}
      <CollapsibleSection
        title={t('palette.hslTitle')}
        tooltip={t('palette.hslTooltip')}
        defaultOpen={false}
        badge={
          hslModified ? (
            <span style={{color: TOKENS.semanticWarn}}>
              {t('palette.previewBadge')}
            </span>
          ) : undefined
        }
        canReset={hslModified}
        resetTooltip={t('palette.resetHslTip')}
        onReset={onResetHslAdj}>
        <StudioSlider
          label={t('palette.hue')}
          value={hslAdj.hue}
          min={-180}
          max={180}
          step={1}
          defaultValue={0}
          unit="°"
          tooltip={t('palette.hueTip')}
          onChange={(hue) => onHslAdjChange({...hslAdj, hue})}
        />
        <StudioSlider
          label={t('palette.saturation')}
          value={hslAdj.saturation}
          min={-100}
          max={100}
          step={1}
          defaultValue={0}
          unit="%"
          tooltip={t('palette.saturationTip')}
          onChange={(saturation) => onHslAdjChange({...hslAdj, saturation})}
        />
        <StudioSlider
          label={t('palette.lightness')}
          value={hslAdj.lightness}
          min={-50}
          max={50}
          step={1}
          defaultValue={0}
          unit="%"
          tooltip={t('palette.lightnessTip')}
          onChange={(lightness) => onHslAdjChange({...hslAdj, lightness})}
        />
        <StudioSlider
          label={t('palette.contrast')}
          value={hslAdj.contrast}
          min={-50}
          max={50}
          step={1}
          defaultValue={0}
          unit="%"
          tooltip={t('palette.contrastTip')}
          onChange={(contrast) => onHslAdjChange({...hslAdj, contrast})}
        />
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            type="button"
            disabled={!hslModified}
            onClick={onApplyHslAdj}
            className="pr-btn-primary pr-btn-sm text-[#131518] font-semibold">
            {t('palette.applyAdj')}
          </button>
          <button
            type="button"
            disabled={!hslModified}
            onClick={onResetHslAdj}
            className="pr-btn pr-btn-sm">
            {t('palette.reset')}
          </button>
        </div>
      </CollapsibleSection>

      {/* 6. DITHERING */}
      <div ref={ditherSectionRef}>
        <CollapsibleSection
          title={t('palette.ditherTitle')}
          tooltip={t('palette.ditherTooltip')}
          open={ditherSectionOpen}
          onOpenChange={onDitherSectionOpenChange}
          badge={translateDitherLabel(params.ditherMode, locale).split(' ')[0]}
          canReset={ditherModified}
          resetTooltip={t('palette.resetDitherTip')}
          onReset={() =>
            onPatchParams(
              {
                ditherMode: profileDefaults.ditherMode,
                ditherStrength: profileDefaults.ditherStrength,
                ditherDensity: profileDefaults.ditherDensity,
              },
              {label: t('history.resetDither'), debounce: false},
            )
          }>
          <CompactSelect
            label={t('palette.ditherMode')}
            value={params.ditherMode}
            defaultValue={profileDefaults.ditherMode}
            options={ditherOptions}
            tooltip={t('palette.ditherModeTip')}
            onChange={(v) => onPatchParams({ditherMode: v})}
          />
          {params.ditherMode !== 'none' && params.ditherMode !== 'preserve' && (
            <>
              <IntensityControl
                label={t('palette.ditherStrength')}
                value={params.ditherStrength}
                defaultValue={profileDefaults.ditherStrength}
                tooltip={t('palette.ditherStrengthTip')}
                onChange={(v) => onPatchParams({ditherStrength: v})}
              />
              <IntensityControl
                label={t('palette.ditherDensity')}
                value={params.ditherDensity}
                defaultValue={profileDefaults.ditherDensity}
                tooltip={t('palette.ditherDensityTip')}
                onChange={(v) => onPatchParams({ditherDensity: v})}
              />
            </>
          )}
        </CollapsibleSection>
      </div>

      {/* Floating Drag Ghost for Swatch Reordering */}
      {typeof document !== 'undefined' &&
        dragState?.active &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: `${dragState.clientX + 10}px`,
              top: `${dragState.clientY + 10}px`,
              zIndex: 96,
              backgroundColor: dragState.sourceHex,
              boxShadow: TOKENS.shadowFloating,
            }}
            className="pointer-events-none w-[22px] h-[22px] rounded-[3px] border-2 border-[var(--accent)]"
          />,
          document.body,
        )}

      {/* Right-Click Swatch Context Menu Portal */}
      {typeof document !== 'undefined' &&
        contextMenu &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            style={{
              position: 'fixed',
              left: `${contextMenu.x}px`,
              top: `${contextMenu.y}px`,
              zIndex: 95,
              boxShadow: TOKENS.shadowFloating,
            }}
            className="min-w-[214px] rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-1 select-none">
            <div className="px-2 py-1 border-b border-[var(--border-subtle)] mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-[2px] border border-[var(--border-strong)] shrink-0"
                  style={{backgroundColor: contextMenu.targetHex}}
                />
                <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                  {contextMenu.targetHex}
                </span>
              </div>
              {effectiveSelected.length > 1 && (
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  {effectiveSelected.length} sel.
                </span>
              )}
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const entry = sortedPalette.find(
                  (p) => p.hex === contextMenu.targetHex,
                );
                if (entry) onPickPaletteColor(entry.rgba);
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>{t('palette.ctxPaint')}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSetColorsLocked(effectiveSelected, !allSelectedLocked);
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>
                {allSelectedLocked
                  ? t('palette.ctxUnlock')
                  : t('palette.ctxLock')}
                {effectiveSelected.length > 1
                  ? ` (${effectiveSelected.length})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setReplaceTargetHex(contextMenu.targetHex);
                setShowReplaceInline(true);
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>{t('palette.ctxReplace')}</span>
            </button>

            {effectiveSelected.length >= 2 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onMergeSelectedColors(effectiveSelected);
                  setSelectedHexes([]);
                  setContextMenu(null);
                }}
                className="pr-menu-item">
                <span>
                  {t('palette.ctxMergeSel', {count: effectiveSelected.length})}
                </span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onMergeSimilarColors(
                  Math.max(2, params.mergeNearDuplicateThreshold),
                );
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>
                {t('palette.ctxMergeSimilar', {
                  de: Math.max(2, params.mergeNearDuplicateThreshold),
                })}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const entry = sortedPalette.find(
                  (p) => p.hex === contextMenu.targetHex,
                );
                if (entry) onUseColorAsBg(entry.rgba);
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>{t('palette.ctxUseAsBg')}</span>
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                handleCopyHex(contextMenu.targetHex);
                setContextMenu(null);
              }}
              className="pr-menu-item">
              <span>{t('palette.ctxCopyHex')}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onDeletePaletteColors(effectiveSelected);
                setSelectedHexes([]);
                setContextMenu(null);
              }}
              className="pr-menu-item !text-[var(--semantic-error)]">
              <span>
                {t('palette.ctxDelete')}
                {effectiveSelected.length > 1
                  ? ` (${effectiveSelected.length})`
                  : ''}
              </span>
            </button>
          </div>,
          document.body,
        )}
    </>
  );
};

function eIdMismatch(activeId: number, eventId: number): boolean {
  return activeId !== eventId;
}
