import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  computeSpritesheetCells,
  createDefaultSpritesheetConfig,
} from '../engine/editor';
import {
  BackdropMode,
  CropRegion,
  CropTarget,
  SpriteSlice,
  SpritesheetGridConfig,
  SpritesheetSliceMode,
  ViewMode,
} from '../engine/types';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {gameAudio} from '../utils/helper';
import {IconCrop, IconEye, IconPencil} from './StudioIcons';
import {
  CollapsibleSection,
  NumericField,
  ParameterTooltip,
  SegmentedControl,
  SpriteThumbCanvas,
  StudioCheckbox,
} from './StudioUI';
import {
  UiIconChevronDown,
  UiIconChevronUp,
  UiIconClose,
  UiIconGripVertical,
  UiIconPackage,
  UiIconRestore,
} from './ToolIcons';

const SLICE_MODE_OPTIONS: ReadonlyArray<{
  value: SpritesheetSliceMode;
  label: string;
  tooltip: string;
}> = [
  {
    value: 'grid',
    label: 'Filas × Col.',
    tooltip:
      'Divide la imagen en una cuadrícula regular especificando columnas, filas, márgenes y espaciado.',
  },
  {
    value: 'cellSize',
    label: 'Dim. celda',
    tooltip:
      'Divide la imagen especificando el tamaño exacto en píxeles de cada celda, desplazamiento inicial y espaciado.',
  },
];

/* ============================================================================
 * 1. PANEL DE SPRITESHEET (División, vista previa en lienzo, recorte y componentes)
 * ============================================================================ */

export interface SpritesheetPanelProps {
  sourceWidth: number;
  sourceHeight: number;
  viewMode: ViewMode;
  onViewOriginal: () => void;
  config: SpritesheetGridConfig;
  onConfigChange: (next: SpritesheetGridConfig) => void;
  onExtractCells: () => void;
  onSliceComponents: () => void;
  isHorizontalZone: boolean;
  isSourceCropped: boolean;
  masterSourceWidth: number;
  masterSourceHeight: number;
  savedCropRegions: CropRegion[];
  onActivateCropTool: (target?: CropTarget) => void;
  onRestoreFullOriginal: () => void;
  onFocusSavedCropRegion: (region: CropRegion) => void;
  onRemoveSavedCropRegion: (id: string) => void;
  onExtractAllSavedCropRegions: () => void;
  slices: SpriteSlice[];
  onFocusBatchPanel: () => void;
}

export const SpritesheetPanel: React.FC<SpritesheetPanelProps> = ({
  sourceWidth,
  sourceHeight,
  viewMode,
  onViewOriginal,
  config,
  onConfigChange,
  onExtractCells,
  onSliceComponents,
  isHorizontalZone,
  isSourceCropped,
  masterSourceWidth,
  masterSourceHeight,
  savedCropRegions,
  onActivateCropTool,
  onRestoreFullOriginal,
  onFocusSavedCropRegion,
  onRemoveSavedCropRegion,
  onExtractAllSavedCropRegions,
  slices,
  onFocusBatchPanel,
}) => {
  const {t} = useI18n();
  const sliceModeOptions = useMemo<
    ReadonlyArray<{value: SpritesheetSliceMode; label: string; tooltip: string}>
  >(
    () => [
      {
        value: 'grid',
        label: t('spritesheet.mode.grid'),
        tooltip: t('spritesheet.mode.gridTip'),
      },
      {
        value: 'cellSize',
        label: t('spritesheet.mode.cellSize'),
        tooltip: t('spritesheet.mode.cellSizeTip'),
      },
    ],
    [t],
  );
  const computed = useMemo(
    () => computeSpritesheetCells(sourceWidth, sourceHeight, config),
    [sourceWidth, sourceHeight, config],
  );

  const excludedCount = config.excludedCells.filter(
    (idx) => idx >= 0 && idx < computed.cells.length,
  ).length;
  const activeCellCount = Math.max(0, computed.cells.length - excludedCount);

  const defaults = useMemo(
    () => createDefaultSpritesheetConfig(sourceWidth, sourceHeight),
    [sourceWidth, sourceHeight],
  );

  const isModified =
    config.mode !== defaults.mode ||
    config.cols !== defaults.cols ||
    config.rows !== defaults.rows ||
    config.marginX !== defaults.marginX ||
    config.marginY !== defaults.marginY ||
    config.spacingX !== defaults.spacingX ||
    config.spacingY !== defaults.spacingY ||
    config.cellW !== defaults.cellW ||
    config.cellH !== defaults.cellH ||
    config.offsetX !== defaults.offsetX ||
    config.offsetY !== defaults.offsetY ||
    config.excludedCells.length > 0;

  const patchCfg = (partial: Partial<SpritesheetGridConfig>) => {
    const next: SpritesheetGridConfig = {...config, ...partial};
    // Auto-enable live preview when user tweaks slicing dimensions while viewing original image
    if (
      !config.previewEnabled &&
      partial.previewEnabled === undefined &&
      viewMode === 'original'
    ) {
      next.previewEnabled = true;
    }
    onConfigChange(next);
  };

  return (
    <div
      className={
        isHorizontalZone
          ? 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)] h-full'
          : ''
      }>
      {/* Slicing Controls Section */}
      <CollapsibleSection
        title={t('spritesheet.title')}
        tooltip={t('spritesheet.tooltip')}
        badge={t('spritesheet.cellsBadge', {count: activeCellCount})}
        canReset={isModified}
        resetTooltip={t('spritesheet.resetTip')}
        onReset={() => onConfigChange({...defaults, previewEnabled: config.previewEnabled})}>
        <SegmentedControl<SpritesheetSliceMode>
          value={config.mode}
          defaultValue="grid"
          options={sliceModeOptions}
          onChange={(mode) => {
            patchCfg({mode, excludedCells: []});
            gameAudio.playCrispClick();
          }}
        />

        {config.mode === 'grid' ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumericField
                label={t('spritesheet.columns')}
                layout="stacked"
                value={config.cols}
                min={1}
                max={32}
                step={1}
                defaultValue={2}
                onChange={(cols) => patchCfg({cols, excludedCells: []})}
              />
              <NumericField
                label={t('spritesheet.rows')}
                layout="stacked"
                value={config.rows}
                min={1}
                max={32}
                step={1}
                defaultValue={2}
                onChange={(rows) => patchCfg({rows, excludedCells: []})}
              />
              <NumericField
                label={t('spritesheet.marginX')}
                layout="stacked"
                value={config.marginX}
                min={0}
                max={Math.max(0, Math.floor(sourceWidth / 2) - 1)}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(marginX) => patchCfg({marginX})}
              />
              <NumericField
                label={t('spritesheet.marginY')}
                layout="stacked"
                value={config.marginY}
                min={0}
                max={Math.max(0, Math.floor(sourceHeight / 2) - 1)}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(marginY) => patchCfg({marginY})}
              />
              <NumericField
                label={t('spritesheet.spacingX')}
                layout="stacked"
                value={config.spacingX}
                min={0}
                max={128}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(spacingX) => patchCfg({spacingX})}
              />
              <NumericField
                label={t('spritesheet.spacingY')}
                layout="stacked"
                value={config.spacingY}
                min={0}
                max={128}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(spacingY) => patchCfg({spacingY})}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] py-1 border-y border-[var(--border-subtle)]/60">
              <span className="text-[var(--text-secondary)]">
                {t('spritesheet.estCell')}
              </span>
              <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                {computed.cellW} × {computed.cellH} px
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumericField
                label={t('spritesheet.cellW')}
                layout="stacked"
                value={config.cellW}
                min={1}
                max={Math.max(1, sourceWidth)}
                step={1}
                defaultValue={defaults.cellW}
                unit="px"
                onChange={(cellW) => patchCfg({cellW, excludedCells: []})}
              />
              <NumericField
                label={t('spritesheet.cellH')}
                layout="stacked"
                value={config.cellH}
                min={1}
                max={Math.max(1, sourceHeight)}
                step={1}
                defaultValue={defaults.cellH}
                unit="px"
                onChange={(cellH) => patchCfg({cellH, excludedCells: []})}
              />
              <NumericField
                label={t('spritesheet.offsetX')}
                layout="stacked"
                value={config.offsetX}
                min={0}
                max={Math.max(0, sourceWidth - 1)}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(offsetX) => patchCfg({offsetX})}
              />
              <NumericField
                label={t('spritesheet.offsetY')}
                layout="stacked"
                value={config.offsetY}
                min={0}
                max={Math.max(0, sourceHeight - 1)}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(offsetY) => patchCfg({offsetY})}
              />
              <NumericField
                label={t('spritesheet.spacingX')}
                layout="stacked"
                value={config.spacingX}
                min={0}
                max={128}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(spacingX) => patchCfg({spacingX})}
              />
              <NumericField
                label={t('spritesheet.spacingY')}
                layout="stacked"
                value={config.spacingY}
                min={0}
                max={128}
                step={1}
                defaultValue={0}
                unit="px"
                onChange={(spacingY) => patchCfg({spacingY})}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] py-1 border-y border-[var(--border-subtle)]/60">
              <span className="text-[var(--text-secondary)]">
                {t('spritesheet.resultGrid')}
              </span>
              <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                {t('spritesheet.resultGridVal', {
                  cols: computed.cols,
                  rows: computed.rows,
                  count: computed.cells.length,
                })}
              </span>
            </div>
          </>
        )}

        {/* Live On-Canvas Cell Preview Toggle + Quick View Original */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <StudioCheckbox
              checked={config.previewEnabled}
              defaultValue={false}
              onChange={(previewEnabled) => {
                onConfigChange({...config, previewEnabled});
                gameAudio.playCrispClick();
              }}
              label={t('spritesheet.previewCells')}
              tooltip={t('spritesheet.previewCellsTip')}
            />
          </div>

          {viewMode !== 'original' && (
            <button
              type="button"
              onClick={onViewOriginal}
              className="pr-btn pr-btn-sm w-full">
              <IconEye size={13} className="text-[var(--text-secondary)] shrink-0" />
              <span>{t('spritesheet.viewOriginal')}</span>
            </button>
          )}

          {excludedCount > 0 && (
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span className="font-mono tabular-nums">
                {t('spritesheet.activeSummary', {
                  active: activeCellCount,
                  total: computed.cells.length,
                  excluded: excludedCount,
                })}
              </span>
              <button
                type="button"
                onClick={() => {
                  onConfigChange({...config, excludedCells: []});
                  gameAudio.playCrispClick();
                }}
                className="text-[var(--accent)] hover:underline cursor-pointer">
                {t('spritesheet.includeAll')}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={activeCellCount === 0}
              onClick={onExtractCells}
              className="pr-btn-primary pr-btn-sm w-full text-[#131518] font-semibold">
              {t('spritesheet.extractCells', {count: activeCellCount})}
            </button>
            <button
              type="button"
              onClick={onSliceComponents}
              className="pr-btn pr-btn-sm w-full">
              {t('spritesheet.detectComponents')}
            </button>
          </div>
        </div>

        {/* Inline Summary Link to Batch */}
        {slices.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[var(--text-secondary)] font-mono tabular-nums">
              {t('spritesheet.inQueue', {count: slices.length})}
            </span>
            <button
              type="button"
              onClick={onFocusBatchPanel}
              className="text-[var(--accent)] hover:underline font-medium cursor-pointer">
              {t('spritesheet.openBatch')}
            </button>
          </div>
        )}
      </CollapsibleSection>

      {/* Image Crop Section */}
      <CollapsibleSection
        title={t('spritesheet.cropTitle')}
        tooltip={t('spritesheet.cropTooltip')}
        defaultOpen={!isHorizontalZone ? false : true}
        badge={`${sourceWidth}×${sourceHeight}`}>
        <div className={isHorizontalZone ? 'grid grid-cols-2 gap-1.5' : 'space-y-1.5'}>
          <button
            type="button"
            onClick={() => onActivateCropTool('source')}
            className="pr-btn pr-btn-sm w-full">
            <IconCrop size={14} className="shrink-0" />
            <span className="truncate">{t('spritesheet.cropImported')}</span>
          </button>
          <button
            type="button"
            onClick={() => onActivateCropTool('logical')}
            className="pr-btn pr-btn-sm w-full">
            <span className="truncate">{t('spritesheet.cropLogical')}</span>
          </button>
          {isSourceCropped && (
            <button
              type="button"
              onClick={onRestoreFullOriginal}
              className={`pr-btn pr-btn-sm w-full ${isHorizontalZone ? 'col-span-2' : ''}`}>
              {t('spritesheet.restoreFull', {
                w: masterSourceWidth,
                h: masterSourceHeight,
              })}
            </button>
          )}
        </div>

        {savedCropRegions.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {t('spritesheet.savedRegions', {count: savedCropRegions.length})}
              </span>
              <button
                type="button"
                onClick={onExtractAllSavedCropRegions}
                className="pr-btn !h-[22px] !px-2 !text-[11px]">
                {t('spritesheet.extractAll')}
              </button>
            </div>
            <div className="space-y-0.5 max-h-24 overflow-y-auto">
              {savedCropRegions.map((reg, idx) => (
                <div
                  key={reg.id}
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-[3px] hover:bg-[var(--bg-control)] text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => onFocusSavedCropRegion(reg)}
                    className="flex-1 text-left text-[var(--text-primary)] hover:text-[var(--accent)] truncate">
                    #{idx + 1} {reg.rect.w}×{reg.rect.h} ({reg.rect.x},{reg.rect.y})
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSavedCropRegion(reg.id)}
                    aria-label={t('spritesheet.removeRegionAria', {idx: idx + 1})}
                    className="pr-btn-ghost !w-[20px] !h-[20px] !p-0">
                    <UiIconClose size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
};

/* ============================================================================
 * 2. PANEL DE LOTES (Compact Extracted Sprite List + Async Batch Progress)
 * ============================================================================ */

function normalizeSliceStatus(
  status: SpriteSlice['status'],
): 'pending' | 'processing' | 'completed' | 'error' {
  if (status === 'done' || status === 'completed') return 'completed';
  if (status === 'processing') return 'processing';
  if (status === 'error') return 'error';
  return 'pending';
}

export interface BatchProgressState {
  running: boolean;
  current: number;
  total: number;
}

export interface BatchQueuePanelProps {
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  isHorizontalZone: boolean;
  alignCommonDims: boolean;
  onAlignCommonDimsChange: (align: boolean) => void;
  batchProgress: BatchProgressState;
  onProcessSelected: () => void;
  onCancelBatch: () => void;
  onExportBatchZip: () => void;
  onToggleSelectSlice: (id: string, selected: boolean) => void;
  onSelectAllSlices: (selected: boolean) => void;
  onRenameSlice: (id: string, newName: string) => void;
  onReorderSlices: (fromIdx: number, toIdx: number) => void;
  onRestoreSingleSlice: (id: string) => void;
  onOpenSliceInTab: (slice: SpriteSlice) => void;
  onRemoveSlice: (id: string) => void;
  onOpenSpritesheetsPanel?: () => void;
}

export const BatchQueuePanel: React.FC<BatchQueuePanelProps> = ({
  slices,
  backdrop,
  customBackdropColor,
  isHorizontalZone,
  alignCommonDims,
  onAlignCommonDimsChange,
  batchProgress,
  onProcessSelected,
  onCancelBatch,
  onExportBatchZip,
  onToggleSelectSlice,
  onSelectAllSlices,
  onRenameSlice,
  onReorderSlices,
  onRestoreSingleSlice,
  onOpenSliceInTab,
  onRemoveSlice,
  onOpenSpritesheetsPanel,
}) => {
  const {t} = useI18n();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  // Pointer-event drag reordering state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const dragPtrRef = useRef<{
    pointerId: number | null;
    fromIdx: number;
    hoverIdx: number;
  }>({pointerId: null, fromIdx: -1, hoverIdx: -1});

  const isDragMounted = dragIdx !== null;
  useEffect(() => {
    if (!isDragMounted) return;
    const onMove = (e: PointerEvent) => {
      const d = dragPtrRef.current;
      if (d.pointerId === null || e.pointerId !== d.pointerId) return;
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        const raw = (el as HTMLElement).getAttribute?.('data-batch-idx');
        if (raw !== null && raw !== undefined) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed) && parsed !== d.hoverIdx) {
            d.hoverIdx = parsed;
            setHoverIdx(parsed);
          }
          break;
        }
      }
    };
    const finish = (commit: boolean, pointerId?: number) => {
      const d = dragPtrRef.current;
      if (d.pointerId === null) return;
      if (pointerId !== undefined && d.pointerId !== pointerId) return;
      const from = d.fromIdx;
      const to = d.hoverIdx;
      d.pointerId = null;
      d.fromIdx = -1;
      d.hoverIdx = -1;
      setDragIdx(null);
      setHoverIdx(null);
      if (commit && from >= 0 && to >= 0 && from !== to) {
        onReorderSlices(from, to);
        gameAudio.playCrispClick();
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
  }, [isDragMounted, onReorderSlices]);

  const selectedCount = useMemo(
    () => slices.filter((s) => s.selected !== false).length,
    [slices],
  );
  const completedCount = useMemo(
    () => slices.filter((s) => normalizeSliceStatus(s.status) === 'completed').length,
    [slices],
  );

  const commitRename = (id: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) onRenameSlice(id, trimmed);
    setEditingId(null);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--bg-panel)]">
      {/* Compact Batch Header Controls */}
      <div className="px-2.5 py-1.5 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] space-y-1.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0 text-[11px]">
            <span className="font-mono tabular-nums text-[var(--text-secondary)] truncate">
              {slices.length > 0
                ? t('batch.summary', {
                    sel: selectedCount,
                    total: slices.length,
                    done: completedCount,
                  })
                : t('batch.emptyHeader')}
            </span>
            {slices.length > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectAllSlices(true)}
                  className="text-[10px] text-[var(--accent)] hover:underline cursor-pointer">
                  {t('batch.selectAll')}
                </button>
                <span className="text-[var(--text-muted)]">·</span>
                <button
                  type="button"
                  onClick={() => onSelectAllSlices(false)}
                  className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer">
                  {t('batch.selectNone')}
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {batchProgress.running ? (
              <button
                type="button"
                onClick={onCancelBatch}
                className="pr-btn !h-[22px] !px-2 !text-[11px] !border-[var(--semantic-error)] !text-[var(--semantic-error)]">
                {t('batch.cancel')}
              </button>
            ) : (
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onProcessSelected}
                className="pr-btn-primary !h-[22px] !px-2 !text-[11px] text-[#131518] font-semibold">
                <UiIconRestore size={13} className="text-[#131518]" />
                <span className="text-[#131518]">
                  {t('batch.processSelected', {count: selectedCount})}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={selectedCount === 0 || batchProgress.running}
              onClick={onExportBatchZip}
              data-studio-tip={t('batch.exportZipTip')}
              className="pr-btn !h-[22px] !px-2 !text-[11px]">
              <UiIconPackage size={13} />
              <span>{t('batch.zipAtlas')}</span>
            </button>
          </div>
        </div>

        {slices.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StudioCheckbox
              checked={alignCommonDims}
              defaultValue={false}
              onChange={(v) => {
                onAlignCommonDimsChange(v);
                gameAudio.playCrispClick();
              }}
              label={t('batch.alignDims')}
              labelClassName="!text-[11px]"
              tooltip={t('batch.alignDimsTip')}
            />

            {batchProgress.running && (
              <div className="flex items-center gap-1.5 min-w-[110px]">
                <div className="w-20 h-[4px] rounded-[2px] bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{
                      width: `${
                        batchProgress.total > 0
                          ? Math.round(
                              (batchProgress.current / batchProgress.total) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <span className="font-mono tabular-nums text-[10px] text-[var(--accent)]">
                  {batchProgress.current}/{batchProgress.total}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dense Extracted Sprite List (Starts Clean & Empty until User Extracts Cells) */}
      <div
        className={`flex-1 min-h-0 ${
          slices.length > 0
            ? isHorizontalZone
              ? 'flex items-stretch gap-1.5 p-1.5 overflow-x-auto touch-auto'
              : 'overflow-y-auto touch-auto divide-y divide-[var(--border-subtle)]/70'
            : 'p-3 overflow-y-auto touch-auto'
        }`}>
        {slices.length > 0
          ? slices.map((sl, idx) => {
              const normStatus = normalizeSliceStatus(sl.status);
              const isSelected = sl.selected !== false;
              const isEditing = editingId === sl.id;
              const isDragOrigin = dragIdx === idx;
              const isDragHover =
                dragIdx !== null && hoverIdx === idx && dragIdx !== idx;

              const restoredDim =
                sl.restoredDimensions ??
                (sl.restored
                  ? {width: sl.restored.width, height: sl.restored.height}
                  : null);

              const statusColor =
                normStatus === 'completed'
                  ? TOKENS.semanticOk
                  : normStatus === 'processing'
                    ? TOKENS.accent
                    : normStatus === 'error'
                      ? TOKENS.semanticError
                      : TOKENS.textMuted;

              const statusLabel =
                normStatus === 'completed'
                  ? t('batch.status.completed')
                  : normStatus === 'processing'
                    ? t('batch.status.processing')
                    : normStatus === 'error'
                      ? t('batch.status.error')
                      : t('batch.status.pending');

              return (
                <div
                  key={sl.id}
                  data-batch-idx={idx}
                  className={`flex items-center gap-1.5 px-2 py-1.5 transition-colors ${
                    isHorizontalZone
                      ? 'shrink-0 w-[262px] rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-base)]'
                      : 'w-full bg-[var(--bg-panel)] hover:bg-[var(--bg-control)]'
                  } ${isDragOrigin ? 'opacity-45' : ''} ${
                    isDragHover
                      ? 'outline outline-1 outline-[var(--accent)] bg-[var(--bg-control)]'
                      : ''
                  }`}>
                  {/* Drag Reorder Handle */}
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (e.button !== 0 || batchProgress.running) return;
                      e.preventDefault();
                      dragPtrRef.current = {
                        pointerId: e.pointerId,
                        fromIdx: idx,
                        hoverIdx: idx,
                      };
                      setDragIdx(idx);
                      setHoverIdx(idx);
                    }}
                    data-studio-tip={t('batch.reorderTip')}
                    aria-label={t('batch.reorderAria', {name: sl.name})}
                    className="w-[14px] h-[28px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing shrink-0">
                    <UiIconGripVertical size={12} />
                  </button>

                  {/* Selection Checkbox */}
                  <StudioCheckbox
                    checked={isSelected}
                    disabled={batchProgress.running}
                    onChange={(checked) => onToggleSelectSlice(sl.id, checked)}
                    label=""
                    className="shrink-0"
                  />

                  {/* Crisp Nearest-Neighbor Thumbnail (34x34px) */}
                  <button
                    type="button"
                    onClick={() => onOpenSliceInTab(sl)}
                    data-studio-tip={t('batch.openInTabTip')}
                    className="shrink-0 cursor-pointer">
                    <SpriteThumbCanvas
                      buffer={sl.restored ?? sl.source}
                      backdrop={backdrop}
                      customBackdropColor={customBackdropColor}
                      size={34}
                    />
                  </button>

                  {/* Editable Name + Real Dimensions + Discrete Status */}
                  <div className="flex-1 min-w-0 space-y-0.5 leading-tight">
                    <div className="flex items-center gap-1 min-w-0">
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onBlur={() => commitRename(sl.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename(sl.id);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingId(null);
                            }
                          }}
                          aria-label={t('batch.renameAria')}
                          className="pr-input !h-[20px] w-full !px-1 font-mono text-[11px]"
                        />
                      ) : (
                        <>
                          <span
                            onDoubleClick={() => {
                              setEditingId(sl.id);
                              setEditDraft(sl.name);
                            }}
                            data-studio-tip={t('batch.dblClickRename')}
                            className="font-mono text-[11px] font-medium text-[var(--text-primary)] truncate cursor-text">
                            {sl.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(sl.id);
                              setEditDraft(sl.name);
                            }}
                            data-studio-tip={t('batch.renameTitle')}
                            aria-label={`${t('batch.renameTitle')}: ${sl.name}`}
                            className="w-[16px] h-[16px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer">
                            <IconPencil size={10} />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono tabular-nums">
                      <span className="text-[var(--text-secondary)] truncate">
                        {restoredDim
                          ? `${sl.w}×${sl.h} → ${restoredDim.width}×${restoredDim.height}`
                          : `${sl.w}×${sl.h}`}
                      </span>

                      {normStatus === 'error' && sl.errorMessage ? (
                        <ParameterTooltip
                          title={t('batch.errorTitle')}
                          description={sl.errorMessage}>
                          <span
                            className="inline-flex items-center gap-1 shrink-0 cursor-help"
                            style={{color: statusColor}}>
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{backgroundColor: statusColor}}
                            />
                            <span>{statusLabel}</span>
                          </span>
                        </ParameterTooltip>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 shrink-0"
                          style={{color: statusColor}}>
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{backgroundColor: statusColor}}
                          />
                          <span>{statusLabel}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Compact Per-Sprite Action Buttons */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    <div className="flex flex-col">
                      <button
                        type="button"
                        disabled={idx === 0 || batchProgress.running}
                        onClick={() => onReorderSlices(idx, idx - 1)}
                        aria-label={`${t('batch.moveUp')}: ${sl.name}`}
                        data-studio-tip={t('batch.moveUp')}
                        className="pr-btn-ghost !w-[16px] !h-[14px] !p-0">
                        <UiIconChevronUp size={10} />
                      </button>
                      <button
                        type="button"
                        disabled={
                          idx === slices.length - 1 || batchProgress.running
                        }
                        onClick={() => onReorderSlices(idx, idx + 1)}
                        aria-label={`${t('batch.moveDown')}: ${sl.name}`}
                        data-studio-tip={t('batch.moveDown')}
                        className="pr-btn-ghost !w-[16px] !h-[14px] !p-0">
                        <UiIconChevronDown size={10} />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={
                        normStatus === 'processing' || batchProgress.running
                      }
                      onClick={() => onRestoreSingleSlice(sl.id)}
                      data-studio-tip={t('batch.restoreSingleTip')}
                      className="pr-btn !h-[22px] !px-1.5 !text-[10px]">
                      {t('batch.restoreShort')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSliceInTab(sl)}
                      data-studio-tip={t('batch.openTabTitle')}
                      className="pr-btn !h-[22px] !px-1.5 !text-[10px]">
                      {t('batch.openTabShort')}
                    </button>
                    <button
                      type="button"
                      disabled={batchProgress.running}
                      onClick={() => onRemoveSlice(sl.id)}
                      data-studio-tip={t('batch.removeTip')}
                      aria-label={t('batch.removeAria', {name: sl.name})}
                      className="pr-btn-ghost !h-[22px] !w-[20px] !p-0 text-[var(--text-secondary)] hover:text-[var(--semantic-error)]">
                      <UiIconClose size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          : (
              <div className="max-w-md text-left space-y-2 leading-snug">
                <div className="text-[12px] font-medium text-[var(--text-primary)]">
                  {t('batch.emptyTitle')}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {t('batch.emptyDesc')}
                </p>
                {onOpenSpritesheetsPanel && (
                  <button
                    type="button"
                    onClick={onOpenSpritesheetsPanel}
                    className="pr-btn pr-btn-sm">
                    {t('batch.openSpritesheets')}
                  </button>
                )}
              </div>
            )}
      </div>
    </div>
  );
};
