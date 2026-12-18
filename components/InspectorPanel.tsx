import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  EXPORT_SCALES,
  PRESET_RESOLUTIONS,
} from '../constants';
import {DockPanelId, DockZoneId} from '../docking/dockTypes';
import {hexToRgba, rgbaToHex} from '../engine/color';
import {
  AutoOutlineOptions,
  HslAdjustments,
  OutlineColorStyle,
  OutlineNeighborMode,
  PaletteSortMode,
} from '../engine/finishing';
import {HistorySummary} from '../engine/history';
import {createParamsForProfile, PROFILE_META} from '../engine/restoration';
import {
  AnalysisReport,
  BackdropMode,
  BgRemovalMode,
  CropRegion,
  CropTarget,
  DefectKind,
  DetectedDefect,
  DiagnosticOverlayState,
  PaletteEntry,
  PipelineParams,
  PipelineStepId,
  PixelBuffer,
  ProfileId,
  RestorationMetrics,
  RGBA,
  SamplingMethod,
  SpriteSlice,
  SpritesheetGridConfig,
  ValidationTestResult,
  ViewMode,
} from '../engine/types';
import {DegradationKind} from '../engine/validation';
import {
  translateAnalysisMethod,
  translatePipelineStepLabel,
  translateProfileDesc,
  translateProfileLabel,
  translateSamplingLabel,
  useI18n,
} from '../i18n';
import {DiagnosticsPanel} from './DiagnosticsPanel';
import {HistoryPanel} from './HistoryPanel';
import {PalettePanel} from './PalettePanel';
import {SavedPalettePreset} from '../services/savedPalettePresets';
import {
  BatchProgressState,
  BatchQueuePanel,
  SpritesheetPanel,
} from './SpritesheetPanel';
import {
  IconCopy,
  IconDownload,
  IconFlipH,
  IconFlipV,
  IconRotateCCW,
  IconRotateCW,
  IconScissors,
  IconUpload,
} from './StudioIcons';
import {
  UiIconArrowDown,
  UiIconArrowLeft,
  UiIconArrowRight,
  UiIconArrowUp,
  UiIconChevronDown,
  UiIconChevronUp,
  UiIconPackage,
  UiIconRestore,
} from './ToolIcons';
import {
  BackdropPickerPanel,
  CheckerSize,
  CollapsibleSection,
  ColorControl,
  CompactSelect,
  DimensionField,
  hexToOpaqueRgba,
  IntensityControl,
  NumericField,
  ParameterTooltip,
  rgbaToHexOrNull,
  SegmentedControl,
  StudioCheckbox,
  StudioSlider,
  ToleranceControl,
} from './StudioUI';

export type InspectorFocusSection =
  | 'grid'
  | 'bg'
  | 'outline'
  | 'interp'
  | 'palette'
  | 'dither'
  | 'defects'
  | 'validate';

export interface DockPanelBodyProps {
  panelId: Exclude<DockPanelId, 'navigator'>;
  zoneId: DockZoneId;
  focusRequest?: {section: InspectorFocusSection; token: number} | null;
  params: PipelineParams;
  onParamsChange: (
    next: PipelineParams,
    overrideMeta?: {label?: string; debounce?: boolean},
  ) => void;
  sourceWidth: number;
  sourceHeight: number;
  lockAspectRatio: boolean;
  lockedAspectRatio: number;
  onToggleLockAspectRatio: () => void;
  onResetLockedAspectRatio: () => void;
  onChangeLogicalDimensions: (
    w: number,
    h: number,
    options?: {label?: string; debounce?: boolean},
  ) => void;
  onSelectProfile: (profile: ProfileId) => void;
  onRunRestore: () => void;
  analysis: AnalysisReport | null;
  metrics: RestorationMetrics | null;
  logicalBuffer: PixelBuffer;
  viewMode: ViewMode;
  onSelectViewMode: (
    mode: ViewMode,
    options?: {toggleOffIfSame?: boolean},
  ) => void;
  onViewOriginal: () => void;
  palette: PaletteEntry[];
  activeColor: RGBA;
  paletteSortMode: PaletteSortMode;
  customPaletteOrder: string[];
  onPaletteSortModeChange: (mode: PaletteSortMode) => void;
  onReorderPaletteOrder: (nextOrder: string[]) => void;
  onPickPaletteColor: (rgba: RGBA) => void;
  onSetColorsLocked: (hexes: string[], locked: boolean) => void;
  onReplacePaletteColors: (fromHexes: string[], toHex: string) => void;
  onDeletePaletteColors: (hexes: string[]) => void;
  onMergeSelectedColors: (hexes: string[]) => void;
  onMergeSimilarColors: (deltaE: number) => void;
  onCopyHexFeedback: (hex: string) => void;
  onUseColorAsBg: (rgba: RGBA) => void;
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
  backdrop: BackdropMode;
  customBackdropColor: string;
  onBackdropChange: (mode: BackdropMode) => void;
  onCustomBackdropColorChange: (hex: string) => void;
  checkerSize?: CheckerSize;
  onCheckerSizeChange?: (size: CheckerSize) => void;
  pickingBgColor: boolean;
  onTogglePickBgColor: () => void;
  onSetBgColor: (rgba: RGBA) => void;
  onAutoDetectBgColor: () => void;
  onApplyBackgroundRemoval: () => void;
  onApplyAutoOutline: (opts: AutoOutlineOptions) => void;
  onCleanFloatingIslands: (maxPixels: number) => void;
  onDecontaminateHalosNow: (strength: number) => void;
  onTransformCanvas: (
    op: 'flipH' | 'flipV' | 'rotCCW' | 'rotCW' | 'center' | 'square' | 'pow2',
  ) => void;
  onTrimWithMargin: (margin: number) => void;
  onNudge1px: (dx: number, dy: number, wrap: boolean) => void;
  defects: DetectedDefect[];
  selectedDefectId: string | null;
  suspiciousCount: number;
  modifiedCount: number;
  diagnosticOverlays: DiagnosticOverlayState;
  onChangeDiagnosticOverlays: (next: DiagnosticOverlayState) => void;
  onLocateDefect: (def: DetectedDefect) => void;
  onResolveDefect: (id: string, action: 'accepted' | 'ignored') => void;
  onRepairCategory: (kind: DefectKind) => void;
  onAcceptAllDefects: () => void;
  isSourceCropped: boolean;
  masterSourceWidth: number;
  masterSourceHeight: number;
  savedCropRegions: CropRegion[];
  onActivateCropTool: (target?: CropTarget) => void;
  onRestoreFullOriginal: () => void;
  onFocusSavedCropRegion: (region: CropRegion) => void;
  onRemoveSavedCropRegion: (id: string) => void;
  onExtractAllSavedCropRegions: () => void;
  spritesheetConfig: SpritesheetGridConfig;
  onSpritesheetConfigChange: (next: SpritesheetGridConfig) => void;
  onExtractSpritesheetCells: () => void;
  onFocusBatchPanel: () => void;
  onFocusSpritesheetsPanel: () => void;
  slices: SpriteSlice[];
  onSliceComponents: () => void;
  alignBatchCommonDims: boolean;
  onAlignBatchCommonDimsChange: (align: boolean) => void;
  batchProgress: BatchProgressState;
  onProcessBatchSelected: () => void;
  onCancelBatch: () => void;
  onExportBatchSlices: () => void;
  onToggleSelectSlice: (id: string, selected: boolean) => void;
  onSelectAllSlices: (selected: boolean) => void;
  onRenameSlice: (id: string, newName: string) => void;
  onReorderSlices: (fromIdx: number, toIdx: number) => void;
  onRestoreSingleSlice: (id: string) => void;
  onRemoveSlice: (id: string) => void;
  onLoadSlice: (slice: SpriteSlice) => void;
  documentName: string;
  historyEntries: HistorySummary[];
  historyIndex: number;
  savedHistoryIndex: number;
  isDocumentDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onJumpHistory: (idx: number) => void;
  onExportImage: (scale: number, format: 'png' | 'webp') => void;
  onOpenExportDialog?: () => void;
  onCopyPngClipboard: () => void;
  onExportSheetZip: (scale: number) => void;
  onSaveProject: () => void;
  onLoadProjectFile: (file: File) => void;
  onLiveDegrade: (kind: DegradationKind) => void;
  validationResults: ValidationTestResult[];
  isValidating: boolean;
  onRunValidation: () => void;
  isProcessing: boolean;
}

const BG_MODE_OPTIONS: ReadonlyArray<{
  value: BgRemovalMode;
  label: string;
  tooltip: string;
}> = [
  {
    value: 'borderContiguous',
    label: 'Desde bordes',
    tooltip: 'Elimina únicamente el fondo conectado al perímetro exterior del sprite.',
  },
  {
    value: 'contiguous',
    label: 'Contiguo',
    tooltip: 'Elimina la región contigua conectada al píxel muestreado en el lienzo.',
  },
  {
    value: 'global',
    label: 'Global',
    tooltip: 'Elimina todas las apariciones del color objetivo, incluidos huecos internos.',
  },
];

const SAMPLING_OPTIONS: ReadonlyArray<{value: SamplingMethod; label: string}> = [
  {value: 'smartHybrid', label: 'Híbrido inteligente'},
  {value: 'centerWeighted', label: 'Ponderado al centro'},
  {value: 'dominant', label: 'Color dominante'},
  {value: 'median', label: 'Mediana cromática'},
  {value: 'edgeAdaptive', label: 'Adaptativo por bordes'},
  {value: 'paletteVote', label: 'Votación de paleta'},
  {value: 'center', label: 'Muestreo central'},
  {value: 'nearest', label: 'Vecino más cercano'},
];

const OUTLINE_NEIGHBOR_OPTIONS: ReadonlyArray<{
  value: OutlineNeighborMode;
  label: string;
  tooltip: string;
}> = [
  {value: '4-way', label: '4 vecinos', tooltip: 'Traza contorno ortogonal (arriba, abajo, izquierda y derecha) más limpio en pixel art.'},
  {value: '8-way', label: '8 vecinos', tooltip: 'Incluye diagonales para generar un contorno más grueso alrededor de esquinas.'},
];

const OUTLINE_STYLE_OPTIONS: ReadonlyArray<{
  value: OutlineColorStyle;
  label: string;
  tooltip: string;
}> = [
  {
    value: 'selout',
    label: 'Contorno inteligente (Sel-Out)',
    tooltip: 'Oscurece automáticamente el color vecino en espacio OKLab para crear contornos tintados naturales.',
  },
  {
    value: 'fixed',
    label: 'Color fijo',
    tooltip: 'Aplica un único color sólido en todo el perímetro del contorno.',
  },
];

const MetricRow: React.FC<{
  label: string;
  value: React.ReactNode;
  valueColor?: string;
}> = ({label, value, valueColor}) => (
  <div className="flex items-center justify-between gap-2 py-1.5 leading-snug border-b border-[var(--border-subtle)]/50 last:border-b-0 text-[12px]">
    <span className="text-[var(--text-secondary)] truncate">{label}</span>
    <span
      className="font-mono tabular-nums text-[12px] font-medium text-[var(--text-primary)] shrink-0"
      style={valueColor ? {color: valueColor} : undefined}>
      {value}
    </span>
  </div>
);

export const DockPanelBody: React.FC<DockPanelBodyProps> = React.memo(({
  panelId,
  zoneId,
  focusRequest = null,
  params,
  onParamsChange,
  sourceWidth,
  sourceHeight,
  lockAspectRatio,
  lockedAspectRatio,
  onToggleLockAspectRatio,
  onResetLockedAspectRatio,
  onChangeLogicalDimensions,
  onSelectProfile,
  onRunRestore,
  analysis,
  metrics,
  logicalBuffer,
  viewMode,
  onSelectViewMode,
  onViewOriginal,
  palette,
  activeColor,
  paletteSortMode,
  customPaletteOrder,
  onPaletteSortModeChange,
  onReorderPaletteOrder,
  onPickPaletteColor,
  onSetColorsLocked,
  onReplacePaletteColors,
  onDeletePaletteColors,
  onMergeSelectedColors,
  onMergeSimilarColors,
  onCopyHexFeedback,
  onUseColorAsBg,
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
  backdrop,
  customBackdropColor,
  onBackdropChange,
  onCustomBackdropColorChange,
  checkerSize = 'medium',
  onCheckerSizeChange,
  pickingBgColor,
  onTogglePickBgColor,
  onSetBgColor,
  onAutoDetectBgColor,
  onApplyBackgroundRemoval,
  onApplyAutoOutline,
  onCleanFloatingIslands,
  onDecontaminateHalosNow,
  onTransformCanvas,
  onTrimWithMargin,
  onNudge1px,
  defects,
  selectedDefectId,
  suspiciousCount,
  modifiedCount,
  diagnosticOverlays,
  onChangeDiagnosticOverlays,
  onLocateDefect,
  onResolveDefect,
  onRepairCategory,
  onAcceptAllDefects,
  isSourceCropped,
  masterSourceWidth,
  masterSourceHeight,
  savedCropRegions,
  onActivateCropTool,
  onRestoreFullOriginal,
  onFocusSavedCropRegion,
  onRemoveSavedCropRegion,
  onExtractAllSavedCropRegions,
  spritesheetConfig,
  onSpritesheetConfigChange,
  onExtractSpritesheetCells,
  onFocusBatchPanel,
  onFocusSpritesheetsPanel,
  slices,
  onSliceComponents,
  alignBatchCommonDims,
  onAlignBatchCommonDimsChange,
  batchProgress,
  onProcessBatchSelected,
  onCancelBatch,
  onExportBatchSlices,
  onToggleSelectSlice,
  onSelectAllSlices,
  onRenameSlice,
  onReorderSlices,
  onRestoreSingleSlice,
  onRemoveSlice,
  onLoadSlice,
  documentName,
  historyEntries,
  historyIndex,
  savedHistoryIndex,
  isDocumentDirty,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onJumpHistory,
  onExportImage,
  onOpenExportDialog,
  onCopyPngClipboard,
  onExportSheetZip,
  onSaveProject,
  onLoadProjectFile,
  onLiveDegrade,
  validationResults,
  isValidating,
  onRunValidation,
  isProcessing,
}) => {
  const {locale, t} = useI18n();
  const [customExportScale, setCustomExportScale] = useState(4);

  const bgModeOptions = useMemo<
    ReadonlyArray<{value: BgRemovalMode; label: string; tooltip: string}>
  >(
    () => [
      {
        value: 'borderContiguous',
        label: t('inspector.bgMode.borderContiguous'),
        tooltip: t('inspector.bgMode.borderContiguousTip'),
      },
      {
        value: 'contiguous',
        label: t('inspector.bgMode.contiguous'),
        tooltip: t('inspector.bgMode.contiguousTip'),
      },
      {
        value: 'global',
        label: t('inspector.bgMode.global'),
        tooltip: t('inspector.bgMode.globalTip'),
      },
    ],
    [t],
  );

  const samplingOptions = useMemo<
    ReadonlyArray<{value: SamplingMethod; label: string}>
  >(
    () =>
      SAMPLING_OPTIONS.map((opt) => ({
        value: opt.value,
        label: translateSamplingLabel(opt.value, locale),
      })),
    [locale],
  );

  const outlineNeighborOptions = useMemo<
    ReadonlyArray<{value: OutlineNeighborMode; label: string; tooltip: string}>
  >(
    () => [
      {
        value: '4-way',
        label: t('inspector.outline4way'),
        tooltip: t('inspector.outline4wayTip'),
      },
      {
        value: '8-way',
        label: t('inspector.outline8way'),
        tooltip: t('inspector.outline8wayTip'),
      },
    ],
    [t],
  );

  const outlineStyleOptions = useMemo<
    ReadonlyArray<{value: OutlineColorStyle; label: string; tooltip: string}>
  >(
    () => [
      {
        value: 'selout',
        label: t('inspector.outlineSelout'),
        tooltip: t('inspector.outlineStyleTip'),
      },
      {
        value: 'fixed',
        label: t('inspector.outlineFixed'),
        tooltip: t('inspector.outlineStyleTip'),
      },
    ],
    [t],
  );

  const [outlineMode, setOutlineMode] = useState<OutlineNeighborMode>('4-way');
  const [outlineStyle, setOutlineStyle] = useState<OutlineColorStyle>('selout');
  const [outlineHex, setOutlineHex] = useState('#131518');
  const [outlineWidth, setOutlineWidth] = useState(1);
  const [islandMaxPx, setIslandMaxPx] = useState(2);
  const [trimMargin, setTrimMargin] = useState(0);
  const [nudgeWrap, setNudgeWrap] = useState(false);

  // Focusable collapsible sections for Restauración / Imagen menu commands
  const [gridSectionOpen, setGridSectionOpen] = useState(true);
  const [bgSectionOpen, setBgSectionOpen] = useState(false);
  const [interpSectionOpen, setInterpSectionOpen] = useState(false);
  const [paletteSectionOpen, setPaletteSectionOpen] = useState(true);
  const [ditherSectionOpen, setDitherSectionOpen] = useState(false);
  const [outlineSectionOpen, setOutlineSectionOpen] = useState(false);
  const [defectsSectionOpen, setDefectsSectionOpen] = useState(false);
  const [validateSectionOpen, setValidateSectionOpen] = useState(false);

  const gridSectionRef = useRef<HTMLDivElement>(null);
  const bgSectionRef = useRef<HTMLDivElement>(null);
  const interpSectionRef = useRef<HTMLDivElement>(null);
  const paletteSectionRef = useRef<HTMLDivElement>(null);
  const ditherSectionRef = useRef<HTMLDivElement>(null);
  const outlineSectionRef = useRef<HTMLDivElement>(null);
  const defectsSectionRef = useRef<HTMLDivElement>(null);
  const validateSectionRef = useRef<HTMLDivElement>(null);
  const projImportRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focusRequest) return;
    const {section} = focusRequest;
    if (section === 'grid') setGridSectionOpen(true);
    else if (section === 'bg') setBgSectionOpen(true);
    else if (section === 'interp') setInterpSectionOpen(true);
    else if (section === 'palette') setPaletteSectionOpen(true);
    else if (section === 'dither') setDitherSectionOpen(true);
    else if (section === 'outline') setOutlineSectionOpen(true);
    else if (section === 'defects') setDefectsSectionOpen(true);
    else if (section === 'validate') setValidateSectionOpen(true);

    const timer = window.setTimeout(() => {
      const targetEl =
        section === 'grid'
          ? gridSectionRef.current
          : section === 'bg'
            ? bgSectionRef.current
            : section === 'interp'
              ? interpSectionRef.current
              : section === 'palette'
                ? paletteSectionRef.current
                : section === 'dither'
                  ? ditherSectionRef.current
                  : section === 'outline'
                    ? outlineSectionRef.current
                    : section === 'validate'
                      ? validateSectionRef.current
                      : defectsSectionRef.current;
      targetEl?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 40);
    return () => window.clearTimeout(timer);
  }, [focusRequest, panelId]);

  // Authentic profile defaults derived directly from the real restoration engine
  const bestHyp = analysis?.bestHypothesis ?? null;
  const defaultLogicalW = bestHyp?.logicalW ?? Math.max(4, Math.min(512, sourceWidth));
  const defaultLogicalH = bestHyp?.logicalH ?? Math.max(4, Math.min(512, sourceHeight));
  const defaultOffsetX = Number((bestHyp?.offsetX ?? 0).toFixed(2));
  const defaultOffsetY = Number((bestHyp?.offsetY ?? 0).toFixed(2));

  const profileDefaults = useMemo(
    () =>
      createParamsForProfile(
        params.profile,
        defaultLogicalW,
        defaultLogicalH,
        defaultOffsetX,
        defaultOffsetY,
      ),
    [params.profile, defaultLogicalW, defaultLogicalH, defaultOffsetX, defaultOffsetY],
  );

  const safeLockedRatio =
    Number.isFinite(lockedAspectRatio) && lockedAspectRatio > 0
      ? lockedAspectRatio
      : sourceWidth / Math.max(1, sourceHeight);

  const applyProportionalWidth = (rawW: number) => {
    const clampedW = Math.max(1, Math.min(512, Math.round(rawW)));
    const nextH = lockAspectRatio
      ? Math.max(1, Math.min(512, Math.round(clampedW / safeLockedRatio)))
      : params.logicalH;
    onChangeLogicalDimensions(clampedW, nextH, {
      label: t('history.resolution', {w: clampedW, h: nextH}),
      debounce: true,
    });
  };

  const applyProportionalHeight = (rawH: number) => {
    const clampedH = Math.max(1, Math.min(512, Math.round(rawH)));
    const nextW = lockAspectRatio
      ? Math.max(1, Math.min(512, Math.round(clampedH * safeLockedRatio)))
      : params.logicalW;
    onChangeLogicalDimensions(nextW, clampedH, {
      label: t('history.resolution', {w: nextW, h: clampedH}),
      debounce: true,
    });
  };

  const getPresetDimensions = (res: number): {w: number; h: number} => {
    if (!lockAspectRatio) return {w: res, h: res};
    if (safeLockedRatio >= 1) {
      return {
        w: res,
        h: Math.max(1, Math.min(512, Math.round(res / safeLockedRatio))),
      };
    }
    return {
      w: Math.max(1, Math.min(512, Math.round(res * safeLockedRatio))),
      h: res,
    };
  };

  const sourceRatio = sourceWidth / Math.max(1, sourceHeight);
  const matchesSourceRatio = Math.abs(safeLockedRatio - sourceRatio) < 0.015;
  const ratioRefW = matchesSourceRatio ? sourceWidth : params.logicalW;
  const ratioRefH = matchesSourceRatio ? sourceHeight : params.logicalH;
  const ratioDisplayLabel = `${ratioRefW}:${ratioRefH} (${safeLockedRatio.toFixed(2)}:1)`;

  const patch = (
    partial: Partial<PipelineParams>,
    overrideMeta?: {label?: string; debounce?: boolean},
  ) => {
    onParamsChange({...params, ...partial}, overrideMeta);
  };

  const toggleStep = (id: PipelineStepId) => {
    patch(
      {
        steps: params.steps.map((s) =>
          s.id === id ? {...s, enabled: !s.enabled} : s,
        ),
      },
      {label: t('history.pipelineStages'), debounce: false},
    );
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const next = [...params.steps];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({steps: next}, {label: t('history.reorderStages'), debounce: false});
  };

  const activeHex = rgbaToHex(activeColor[0], activeColor[1], activeColor[2]);
  const activeBgMode: BgRemovalMode =
    params.bgMode ?? (params.bgContiguous ? 'borderContiguous' : 'global');
  const bgColorHexOrNull = rgbaToHexOrNull(params.bgColor);

  // Section dirty checks for enabling/disabling Section Reset (↺) cleanly
  const stepsModified =
    params.steps.length !== profileDefaults.steps.length ||
    params.steps.some(
      (s, i) =>
        s.id !== profileDefaults.steps[i]?.id ||
        s.enabled !== profileDefaults.steps[i]?.enabled,
    );
  const dimsModified =
    params.logicalW !== defaultLogicalW || params.logicalH !== defaultLogicalH;
  const offsetsModified =
    Math.abs(params.offsetX - defaultOffsetX) > 0.01 ||
    Math.abs(params.offsetY - defaultOffsetY) > 0.01;
  const samplingModified =
    params.samplingMethod !== profileDefaults.samplingMethod ||
    params.alphaIsolation !== profileDefaults.alphaIsolation;
  const bgSectionModified =
    activeBgMode !== (profileDefaults.bgMode ?? 'borderContiguous') ||
    params.bgTolerance !== profileDefaults.bgTolerance ||
    params.bgProtectInterior !== profileDefaults.bgProtectInterior ||
    params.bgRemovalEnabled !== profileDefaults.bgRemovalEnabled;
  const haloSectionModified =
    params.haloDecontaminate !== profileDefaults.haloDecontaminate ||
    params.alphaThreshold !== profileDefaults.alphaThreshold;
  const finishLocalModified =
    outlineMode !== '4-way' ||
    outlineStyle !== 'selout' ||
    outlineHex !== '#131518' ||
    outlineWidth !== 1 ||
    islandMaxPx !== 2 ||
    trimMargin !== 0 ||
    nudgeWrap;

  const isHorizontalZone = zoneId === 'bottom';

  const exportHasTransparency = useMemo(() => {
    const data = logicalBuffer.data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) return true;
    }
    return false;
  }, [logicalBuffer]);

  const quickCompareOptions: ReadonlyArray<{
    id: ViewMode;
    label: string;
    tooltip: string;
  }> = [
    {
      id: 'restored',
      label: t('inspector.quickCompare.restored'),
      tooltip: t('inspector.quickCompare.restoredTip'),
    },
    {
      id: 'slider',
      label: t('inspector.quickCompare.slider'),
      tooltip: t('inspector.quickCompare.sliderTip'),
    },
    {
      id: 'sideBySide',
      label: t('inspector.quickCompare.sideBySide'),
      tooltip: t('inspector.quickCompare.sideBySideTip'),
    },
    {
      id: 'original',
      label: t('inspector.quickCompare.original'),
      tooltip: t('inspector.quickCompare.originalTip'),
    },
  ];

  return (
    <div className="flex-1 min-h-0 min-w-0 w-full h-full overflow-y-auto touch-auto text-[12px] bg-[var(--bg-panel)] text-[var(--text-primary)] select-none">
      {/* ================= PANEL 1: RESTORATION ================= */}
      {panelId === 'restoration' && (
            <>
              <CollapsibleSection
                title={t('inspector.autoRestoreTitle')}
                tooltip={t('inspector.autoRestoreTooltip')}
                badge={translateProfileLabel(params.profile, locale)}>
                <button
                  type="button"
                  onClick={onRunRestore}
                  disabled={isProcessing}
                  style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                  className="pr-btn-primary w-full !text-[#131518] font-semibold">
                  <UiIconRestore
                    size={14}
                    className="!text-[#131518] shrink-0"
                  />
                  <span
                    style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                    className="truncate !text-[#131518] font-semibold">
                    {isProcessing
                      ? t('inspector.processingEngine')
                      : t('inspector.runAutoRestore')}
                  </span>
                </button>

                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    {t('inspector.profilesHeading')}
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(PROFILE_META) as ProfileId[]).map((pid) => {
                      const active = params.profile === pid;
                      const pLabel = translateProfileLabel(pid, locale);
                      const pDesc = translateProfileDesc(pid, locale);
                      return (
                        <ParameterTooltip
                          key={pid}
                          title={pLabel}
                          description={pDesc}>
                          <button
                            type="button"
                            onClick={() => onSelectProfile(pid)}
                            className={`h-[26px] px-1.5 rounded-[3px] border text-[11px] text-left truncate transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)] text-[var(--text-primary)] font-semibold'
                                : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
                            }`}>
                            {pLabel}
                          </button>
                        </ParameterTooltip>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug pt-0.5">
                    {translateProfileDesc(params.profile, locale)}
                  </p>
                </div>

                {/* Compact Quick Comparison Segmented Row */}
                <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    {t('inspector.quickCompare')}
                  </span>
                  <div
                    role="group"
                    aria-label={t('inspector.quickCompare')}
                    className="pr-segment w-full grid grid-cols-4">
                    {quickCompareOptions.map((opt) => {
                      const active = viewMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          data-studio-tip={opt.tooltip}
                          onClick={() => onSelectViewMode(opt.id)}
                          className={`pr-segment-item !px-1 !text-[11px] truncate ${
                            active ? 'pr-segment-item-active' : ''
                          }`}>
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleSection>

              {metrics && (
                <CollapsibleSection
                  title={t('inspector.resultsReport')}
                  tooltip={t('inspector.resultsTooltip')}
                  badge={`${metrics.elapsedMs} ms`}>
                  <div>
                    <MetricRow
                      label={t('inspector.logicalOutput')}
                      value={`${metrics.logicalW}×${metrics.logicalH} px`}
                    />
                    <MetricRow
                      label={t('inspector.colorsBeforeAfter')}
                      value={`${metrics.colorsBefore} → ${metrics.colorsAfter}`}
                    />
                    <MetricRow
                      label={t('inspector.pixelsModified')}
                      value={`${metrics.pixelsModified} (${metrics.modifiedPercent}%)`}
                    />
                    <MetricRow
                      label={t('inspector.defectsRepaired')}
                      value={`${metrics.defectsRepaired} / ${metrics.defectsFound}`}
                    />
                  </div>
                </CollapsibleSection>
              )}

              <CollapsibleSection
                title={t('inspector.pipelineStages')}
                tooltip={t('inspector.pipelineTooltip')}
                defaultOpen={false}
                badge={`${params.steps.filter((s) => s.enabled).length}/12`}
                canReset={stepsModified}
                resetTooltip={t('inspector.resetPipelineTip')}
                onReset={() =>
                  patch(
                    {steps: profileDefaults.steps.map((s) => ({...s}))},
                    {label: t('history.resetPipeline'), debounce: false},
                  )
                }
                bodyClassName="space-y-0.5">
                {params.steps.map((s, idx) => {
                  const stepLabel = translatePipelineStepLabel(s.id, locale);
                  return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-1 py-1 border-b border-[var(--border-subtle)]/40 last:border-b-0">
                    <StudioCheckbox
                      checked={s.enabled}
                      defaultValue={
                        profileDefaults.steps.find((ds) => ds.id === s.id)?.enabled
                      }
                      onChange={() => toggleStep(s.id)}
                      label={stepLabel}
                      className="min-w-0 flex-1"
                      labelClassName={`truncate !text-[12px] ${
                        s.enabled
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] line-through'
                      }`}
                    />
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        className="pr-btn-ghost !w-[20px] !h-[20px] !p-0"
                        aria-label={`${t('inspector.moveStepUp')}: ${stepLabel}`}
                        data-studio-tip={t('inspector.moveStepUp')}>
                        <UiIconChevronUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === params.steps.length - 1}
                        className="pr-btn-ghost !w-[20px] !h-[20px] !p-0"
                        aria-label={`${t('inspector.moveStepDown')}: ${stepLabel}`}
                        data-studio-tip={t('inspector.moveStepDown')}>
                        <UiIconChevronDown size={12} />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.testDegrader')}
                tooltip={t('inspector.testDegraderTooltip')}
                defaultOpen={false}>
                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                  {t('inspector.testDegraderDesc')}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      ['bilinear4x', t('inspector.degrade.bilinear4x')],
                      ['nonInteger37x', t('inspector.degrade.nonInteger37x')],
                      ['jpegCompression', t('inspector.degrade.jpegCompression')],
                      ['chromaticNoise', t('inspector.degrade.chromaticNoise')],
                    ] as Array<[DegradationKind, string]>
                  ).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => onLiveDegrade(kind)}
                      className="pr-btn pr-btn-sm">
                      {label}
                    </button>
                  ))}
                </div>
              </CollapsibleSection>
            </>
          )}

      {/* ================= PANEL 2: PROPERTIES ================= */}
      {panelId === 'properties' && (
        <>
          <div ref={gridSectionRef}>
            {analysis && (
                <CollapsibleSection
                  title={t('inspector.hypothesesTitle')}
                  tooltip={t('inspector.hypothesesTooltip')}
                  badge={t('inspector.candidatesBadge', {
                    count: analysis.hypotheses.length,
                  })}>
                  <div className="-mx-3 -my-2.5 divide-y divide-[var(--border-subtle)]">
                    {analysis.hypotheses.map((h) => {
                      const selected =
                        params.logicalW === h.logicalW &&
                        params.logicalH === h.logicalH;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() =>
                            patch(
                              {
                                logicalW: h.logicalW,
                                logicalH: h.logicalH,
                                offsetX: h.offsetX,
                                offsetY: h.offsetY,
                              },
                              {
                                label: t('history.hypothesis', {
                                  w: h.logicalW,
                                  h: h.logicalH,
                                }),
                                debounce: false,
                              },
                            )
                          }
                          className={`w-full text-left px-3 py-2 transition-colors space-y-1 cursor-pointer ${
                            selected
                              ? 'bg-[var(--bg-control)] border-l-2 border-l-[var(--accent)]'
                              : 'bg-[var(--bg-panel)] hover:bg-[var(--bg-control)] border-l-2 border-l-transparent'
                          }`}>
                          <div className="flex items-center justify-between font-mono tabular-nums text-[12px]">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {h.logicalW}×{h.logicalH} px
                            </span>
                            <span className="text-[var(--text-primary)] font-semibold">
                              {h.confidence}%
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                            <span className="truncate">
                              {translateAnalysisMethod(h.method, locale)}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {h.scaleX.toFixed(2)}× / {h.scaleY.toFixed(2)}×
                            </span>
                          </div>
                          <div className="w-full h-[2px] bg-[var(--bg-input)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent)]"
                              style={{width: `${h.confidence}%`}}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </CollapsibleSection>
              )}

              <CollapsibleSection
                title={t('inspector.dimensionsTitle')}
                tooltip={t('inspector.dimensionsTooltip')}
                open={gridSectionOpen}
                onOpenChange={setGridSectionOpen}
                badge={`${params.logicalW}×${params.logicalH}`}
                canReset={dimsModified}
                resetTooltip={t('inspector.resetDimsTip', {
                  w: defaultLogicalW,
                  h: defaultLogicalH,
                })}
                onReset={() =>
                  onChangeLogicalDimensions(defaultLogicalW, defaultLogicalH, {
                    label: t('history.resetResolution', {
                      w: defaultLogicalW,
                      h: defaultLogicalH,
                    }),
                    debounce: false,
                  })
                }>
                <DimensionField
                  width={params.logicalW}
                  height={params.logicalH}
                  min={1}
                  max={512}
                  defaultWidth={defaultLogicalW}
                  defaultHeight={defaultLogicalH}
                  locked={lockAspectRatio}
                  ratioValue={safeLockedRatio}
                  ratioLabel={ratioDisplayLabel}
                  tooltip={t('inspector.dimFieldTooltip')}
                  onWidthChange={applyProportionalWidth}
                  onHeightChange={applyProportionalHeight}
                  onToggleLock={onToggleLockAspectRatio}
                  onResetRatio={onResetLockedAspectRatio}
                  onResetDimensions={() =>
                    onChangeLogicalDimensions(defaultLogicalW, defaultLogicalH, {
                      label: t('history.resetResolution', {
                        w: defaultLogicalW,
                        h: defaultLogicalH,
                      }),
                      debounce: false,
                    })
                  }
                />

                <div className="space-y-1 pt-1">
                  <span className="text-[11px] text-[var(--text-secondary)] block">
                    {t('inspector.quickResolutions')}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {PRESET_RESOLUTIONS.map((res) => {
                      const target = getPresetDimensions(res);
                      const isActive =
                        params.logicalW === target.w && params.logicalH === target.h;
                      return (
                        <button
                          key={res}
                          type="button"
                          data-studio-tip={
                            lockAspectRatio
                              ? t('inspector.presetLockedTip', {
                                  res,
                                  w: target.w,
                                  h: target.h,
                                })
                              : t('inspector.presetFreeTip', {res})
                          }
                          onClick={() =>
                            onChangeLogicalDimensions(target.w, target.h, {
                              label: t('history.resolution', {
                                w: target.w,
                                h: target.h,
                              }),
                              debounce: false,
                            })
                          }
                          className={`h-[22px] px-1.5 rounded-[3px] border font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                              : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}>
                          {res}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.subpixelTitle')}
                tooltip={t('inspector.subpixelTooltip')}
                badge={`${params.offsetX.toFixed(1)}, ${params.offsetY.toFixed(1)}`}
                right={
                  <button
                    type="button"
                    className="pr-btn pr-btn-sm font-mono"
                    aria-label={t('inspector.zeroOffsets')}
                    data-studio-tip={t('inspector.zeroOffsets')}
                    onClick={(event) => {
                      event.stopPropagation();
                      patch({offsetX: 0, offsetY: 0}, {
                        label: t('inspector.zeroOffsets'), debounce: false,
                      });
                    }}>
                    X/Y 0.0
                  </button>
                }
                canReset={offsetsModified}
                resetTooltip={t('inspector.resetOffsetsTip')}
                onReset={() =>
                  patch(
                    {offsetX: defaultOffsetX, offsetY: defaultOffsetY},
                    {label: t('history.resetSubpixel'), debounce: false},
                  )
                }>
                <StudioSlider
                  label={t('inspector.offsetX')}
                  snapToZero
                  value={Number(params.offsetX.toFixed(2))}
                  min={-16}
                  max={16}
                  step={0.1}
                  defaultValue={defaultOffsetX}
                  unit="px"
                  tooltip={t('inspector.offsetXTip')}
                  onChange={(v) => patch({offsetX: v})}
                />
                <StudioSlider
                  label={t('inspector.offsetY')}
                  snapToZero
                  value={Number(params.offsetY.toFixed(2))}
                  min={-16}
                  max={16}
                  step={0.1}
                  defaultValue={defaultOffsetY}
                  unit="px"
                  tooltip={t('inspector.offsetYTip')}
                  onChange={(v) => patch({offsetY: v})}
                />
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.samplingTitle')}
                tooltip={t('inspector.samplingTooltip')}
                canReset={samplingModified}
                resetTooltip={t('inspector.resetSamplingTip')}
                onReset={() =>
                  patch(
                    {
                      samplingMethod: profileDefaults.samplingMethod,
                      alphaIsolation: profileDefaults.alphaIsolation,
                    },
                    {label: t('history.resetSampling'), debounce: false},
                  )
                }>
                <CompactSelect
                  label={t('inspector.cellAlgorithm')}
                  value={params.samplingMethod}
                  defaultValue={profileDefaults.samplingMethod}
                  options={samplingOptions}
                  tooltip={t('inspector.cellAlgorithmTip')}
                  onChange={(v) => patch({samplingMethod: v})}
                />
                <StudioCheckbox
                  checked={params.alphaIsolation}
                  defaultValue={profileDefaults.alphaIsolation}
                  onChange={(v) => patch({alphaIsolation: v})}
                  label={t('inspector.alphaIsolation')}
                  tooltip={t('inspector.alphaIsolationTip')}
                />
              </CollapsibleSection>
            </div>

            <div ref={bgSectionRef}>
              <CollapsibleSection
                title={t('inspector.bgRemovalTitle')}
                tooltip={t('inspector.bgRemovalTooltip')}
                open={bgSectionOpen}
                onOpenChange={setBgSectionOpen}
                badge={bgColorHexOrNull ?? t('inspector.noColor')}
                canReset={bgSectionModified}
                resetTooltip={t('inspector.resetBgTip')}
                onReset={() =>
                  patch(
                    {
                      bgMode: profileDefaults.bgMode ?? 'borderContiguous',
                      bgContiguous: profileDefaults.bgContiguous,
                      bgTolerance: profileDefaults.bgTolerance,
                      bgProtectInterior: profileDefaults.bgProtectInterior,
                      bgRemovalEnabled: profileDefaults.bgRemovalEnabled,
                      steps: params.steps.map((s) =>
                        s.id === 'bgRemoval'
                          ? {...s, enabled: profileDefaults.bgRemovalEnabled}
                          : s,
                      ),
                    },
                    {label: t('history.resetBgRemoval'), debounce: false},
                  )
                }>
                <ColorControl
                  label={t('inspector.targetColor')}
                  value={bgColorHexOrNull}
                  placeholder="#FFFFFF"
                  tooltip={t('inspector.targetColorTip')}
                  onChange={(hex) => onSetBgColor(hexToOpaqueRgba(hex))}
                  showEyedropper
                  eyedropperActive={pickingBgColor}
                  onToggleEyedropper={onTogglePickBgColor}
                  trailingAction={
                    <ParameterTooltip
                      title={t('inspector.detectBorders')}
                      description={t('inspector.detectBordersTip')}>
                      <button
                        type="button"
                        onClick={onAutoDetectBgColor}
                        className="pr-btn pr-btn-sm shrink-0">
                        {t('inspector.detectBorders')}
                      </button>
                    </ParameterTooltip>
                  }
                />

                {pickingBgColor && (
                  <div className="text-[11px] font-mono text-[var(--semantic-warn)]">
                    {t('inspector.pickBgHint')}
                  </div>
                )}

                <SegmentedControl
                  label={t('inspector.connectivity')}
                  value={activeBgMode}
                  defaultValue={profileDefaults.bgMode ?? 'borderContiguous'}
                  options={bgModeOptions}
                  tooltip={t('inspector.connectivityTip')}
                  onChange={(mode) =>
                    patch({
                      bgMode: mode,
                      bgContiguous: mode !== 'global',
                    })
                  }
                />

                <ToleranceControl
                  label={t('inspector.colorTolerance')}
                  value={params.bgTolerance}
                  min={1}
                  max={100}
                  step={1}
                  defaultValue={profileDefaults.bgTolerance}
                  unit="%"
                  tooltip={t('inspector.colorToleranceTip')}
                  onChange={(v) => patch({bgTolerance: v})}
                />

                <StudioCheckbox
                  checked={params.bgProtectInterior}
                  defaultValue={profileDefaults.bgProtectInterior}
                  onChange={(v) => patch({bgProtectInterior: v})}
                  label={t('inspector.protectInterior')}
                  tooltip={t('inspector.protectInteriorTip')}
                />

                <button
                  type="button"
                  onClick={onApplyBackgroundRemoval}
                  style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                  className="pr-btn-primary w-full !text-[#131518] font-semibold">
                  <IconScissors
                    size={14}
                    className="shrink-0 !text-[#131518]"
                  />
                  <span
                    style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                    className="truncate !text-[#131518] font-semibold">
                    {t('inspector.applyBgRemoval')}
                  </span>
                </button>

                <div className="pt-1.5 border-t border-[var(--border-subtle)]">
                  <StudioCheckbox
                    checked={params.bgRemovalEnabled}
                    defaultValue={profileDefaults.bgRemovalEnabled}
                    onChange={(enabled) => {
                      patch({
                        bgRemovalEnabled: enabled,
                        steps: params.steps.map((s) =>
                          s.id === 'bgRemoval' ? {...s, enabled} : s,
                        ),
                      });
                    }}
                    label={t('inspector.includeInAutoRestore')}
                    tooltip={t('inspector.includeInAutoRestoreTip')}
                  />
                </div>
              </CollapsibleSection>
            </div>

            <CollapsibleSection
              title={t('inspector.haloAlphaTitle')}
              tooltip={t('inspector.haloAlphaTooltip')}
              defaultOpen={false}
              canReset={haloSectionModified}
              resetTooltip={t('inspector.resetHaloTip')}
              onReset={() =>
                patch(
                  {
                    haloDecontaminate: profileDefaults.haloDecontaminate,
                    alphaThreshold: profileDefaults.alphaThreshold,
                  },
                  {label: t('history.resetHaloAlpha'), debounce: false},
                )
              }>
              <IntensityControl
                label={t('inspector.haloDecontam')}
                value={params.haloDecontaminate}
                defaultValue={profileDefaults.haloDecontaminate}
                tooltip={t('inspector.haloDecontamTip')}
                onChange={(v) => patch({haloDecontaminate: v})}
              />
              <ToleranceControl
                label={t('inspector.alphaThreshold')}
                value={params.alphaThreshold}
                min={1}
                max={250}
                step={1}
                defaultValue={profileDefaults.alphaThreshold}
                unit="α"
                tooltip={t('inspector.alphaThresholdTip')}
                onChange={(v) => patch({alphaThreshold: v})}
              />
              <button
                type="button"
                onClick={() =>
                  onDecontaminateHalosNow(Math.max(25, params.haloDecontaminate))
                }
                className="pr-btn pr-btn-sm w-full">
                {t('inspector.decontaminateNow')}
              </button>
            </CollapsibleSection>

            <CollapsibleSection
              title={t('inspector.previewBackdropTitle')}
              tooltip={t('inspector.previewBackdropTooltip')}
              defaultOpen={false}
              badge={t('canvas.viewOnly')}
              canReset={backdrop !== 'checkerDark'}
              resetTooltip={t('inspector.resetBackdropTip')}
              onReset={() => onBackdropChange('checkerDark')}>
              <BackdropPickerPanel
                backdrop={backdrop}
                customBackdropColor={customBackdropColor}
                onBackdropChange={onBackdropChange}
                onCustomBackdropColorChange={onCustomBackdropColorChange}
                checkerSize={checkerSize}
                onCheckerSizeChange={onCheckerSizeChange}
              />
              <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                {t('inspector.previewBackdropHint')}
              </p>
            </CollapsibleSection>

            <div ref={outlineSectionRef}>
              <CollapsibleSection
                title={t('inspector.outlineTitle')}
                tooltip={t('inspector.outlineTooltip')}
                open={outlineSectionOpen}
                onOpenChange={setOutlineSectionOpen}
                badge="1:1"
                canReset={finishLocalModified}
                resetTooltip={t('inspector.resetOutlineTip')}
                onReset={() => {
                  setOutlineMode('4-way');
                  setOutlineStyle('selout');
                  setOutlineHex('#131518');
                  setOutlineWidth(1);
                  setIslandMaxPx(2);
                  setTrimMargin(0);
                  setNudgeWrap(false);
                }}>
                <SegmentedControl<OutlineNeighborMode>
                  label={t('inspector.outlineConnectivity')}
                  value={outlineMode}
                  defaultValue="4-way"
                  options={outlineNeighborOptions}
                  onChange={setOutlineMode}
                />

                <CompactSelect<OutlineColorStyle>
                  label={t('inspector.outlineStyle')}
                  value={outlineStyle}
                  defaultValue="selout"
                  options={outlineStyleOptions}
                  tooltip={t('inspector.outlineStyleTip')}
                  onChange={setOutlineStyle}
                />

                {outlineStyle === 'fixed' && (
                  <ColorControl
                    label={t('inspector.outlineColor')}
                    value={outlineHex}
                    defaultValue="#131518"
                    onChange={setOutlineHex}
                    trailingAction={
                      <button
                        type="button"
                        onClick={() => setOutlineHex(activeHex)}
                        className="pr-btn pr-btn-sm shrink-0">
                        {t('inspector.activeColorBtn')}
                      </button>
                    }
                  />
                )}

                <StudioSlider
                  label={t('inspector.outlineWidth')}
                  value={outlineWidth}
                  onChange={setOutlineWidth}
                  min={1} max={5} step={1} defaultValue={1} unit="px"
                />
                {[false, true].map((remove) => (
                  <button
                    key={String(remove)}
                    type="button"
                    data-studio-tip={remove ? t('inspector.removeOutlineTip') : t('inspector.outlineTooltip')}
                    onClick={() => onApplyAutoOutline({
                      mode: outlineMode,
                      style: outlineStyle,
                      fixedColor: hexToRgba(outlineHex, 255),
                      thickness: outlineWidth,
                      remove,
                    })}
                    className="pr-btn pr-btn-sm w-full">
                    {t(remove ? 'inspector.removeOutline' : 'inspector.applyOutline')}
                  </button>
                ))}

                {/* Dust / Floating Islands Cleaner */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <ToleranceControl
                    label={t('inspector.floatingIslands')}
                    value={islandMaxPx}
                    min={1}
                    max={6}
                    step={1}
                    defaultValue={2}
                    unit="px"
                    tooltip={t('inspector.floatingIslandsTip')}
                    onChange={setIslandMaxPx}
                  />
                  <button
                    type="button"
                    onClick={() => onCleanFloatingIslands(islandMaxPx)}
                    className="pr-btn pr-btn-sm w-full">
                    {t('inspector.cleanIslandsBtn', {max: islandMaxPx})}
                  </button>
                </div>

                {/* Lossless 1:1 Transforms */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    {t('inspector.losslessTransforms')}
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('flipH')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <IconFlipH size={13} className="text-[var(--text-primary)] shrink-0" />
                      <span className="truncate">{t('inspector.flipH')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('flipV')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <IconFlipV size={13} className="text-[var(--text-primary)] shrink-0" />
                      <span className="truncate">{t('inspector.flipV')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('rotCCW')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <IconRotateCCW size={13} className="text-[var(--text-primary)] shrink-0" />
                      <span className="truncate">{t('inspector.rotCCW')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('rotCW')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <IconRotateCW size={13} className="text-[var(--text-primary)] shrink-0" />
                      <span className="truncate">{t('inspector.rotCW')}</span>
                    </button>
                  </div>

                  <NumericField
                    label={t('inspector.trimMargin')}
                    layout="inline"
                    value={trimMargin}
                    min={0}
                    max={4}
                    step={1}
                    defaultValue={0}
                    unit="px"
                    tooltip={t('inspector.trimMarginTip')}
                    onChange={setTrimMargin}
                  />

                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => onTrimWithMargin(trimMargin)}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <span className="truncate">{t('inspector.autoTrim')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('center')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <span className="truncate">{t('inspector.centerSprite')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('square')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <span className="truncate">{t('inspector.squareCanvas')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransformCanvas('pow2')}
                      className="pr-btn pr-btn-sm w-full min-w-0">
                      <span className="truncate">{t('inspector.pow2Canvas')}</span>
                    </button>
                  </div>

                  <div className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] text-[var(--text-secondary)] block">
                        {t('inspector.nudge1px')}
                      </span>
                      <StudioCheckbox
                        checked={nudgeWrap}
                        defaultValue={false}
                        onChange={setNudgeWrap}
                        label={t('inspector.wrapEdges')}
                        labelClassName="!text-[11px]"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNudge1px(-1, 0, nudgeWrap)}
                        data-studio-tip={t('inspector.nudgeLeft')}
                        aria-label={t('inspector.nudgeLeft')}
                        className="pr-btn !w-[24px] !h-[24px] !p-0">
                        <UiIconArrowLeft size={13} />
                      </button>
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => onNudge1px(0, -1, nudgeWrap)}
                          data-studio-tip={t('inspector.nudgeUp')}
                          aria-label={t('inspector.nudgeUp')}
                          className="pr-btn !w-[24px] !h-[22px] !p-0">
                          <UiIconArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNudge1px(0, 1, nudgeWrap)}
                          data-studio-tip={t('inspector.nudgeDown')}
                          aria-label={t('inspector.nudgeDown')}
                          className="pr-btn !w-[24px] !h-[22px] !p-0">
                          <UiIconArrowDown size={13} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNudge1px(1, 0, nudgeWrap)}
                        data-studio-tip={t('inspector.nudgeRight')}
                        aria-label={t('inspector.nudgeRight')}
                        className="pr-btn !w-[24px] !h-[24px] !p-0">
                        <UiIconArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </CollapsibleSection>
            </div>
        </>
      )}

      {/* ================= PANEL 3: PALETAS ================= */}
      {panelId === 'palettes' && (
        <PalettePanel
          params={params}
          profileDefaults={profileDefaults}
          logicalBuffer={logicalBuffer}
          palette={palette}
          activeColor={activeColor}
          paletteSortMode={paletteSortMode}
          customPaletteOrder={customPaletteOrder}
          onPaletteSortModeChange={onPaletteSortModeChange}
          onReorderPaletteOrder={onReorderPaletteOrder}
          onPatchParams={patch}
          onPickPaletteColor={onPickPaletteColor}
          onSetColorsLocked={onSetColorsLocked}
          onReplacePaletteColors={onReplacePaletteColors}
          onDeletePaletteColors={onDeletePaletteColors}
          onMergeSelectedColors={onMergeSelectedColors}
          onMergeSimilarColors={onMergeSimilarColors}
          onUseColorAsBg={onUseColorAsBg}
          onCopyHexFeedback={onCopyHexFeedback}
          onImportPaletteText={onImportPaletteText}
          onExportPalette={onExportPalette}
          activeCuratedPaletteId={activeCuratedPaletteId}
          onApplyCuratedPalette={onApplyCuratedPalette}
          savedPalettePresets={savedPalettePresets}
          onSavePalettePreset={onSavePalettePreset}
          onRenamePalettePreset={onRenamePalettePreset}
          onDeletePalettePreset={onDeletePalettePreset}
          onApplyPalettePreset={onApplyPalettePreset}
          hslAdj={hslAdj}
          onHslAdjChange={onHslAdjChange}
          onApplyHslAdj={onApplyHslAdj}
          onResetHslAdj={onResetHslAdj}
          interpSectionOpen={interpSectionOpen}
          onInterpSectionOpenChange={setInterpSectionOpen}
          paletteSectionOpen={paletteSectionOpen}
          onPaletteSectionOpenChange={setPaletteSectionOpen}
          ditherSectionOpen={ditherSectionOpen}
          onDitherSectionOpenChange={setDitherSectionOpen}
          interpSectionRef={interpSectionRef}
          paletteSectionRef={paletteSectionRef}
          ditherSectionRef={ditherSectionRef}
        />
      )}

      {/* ================= PANEL 4: HISTORIAL ================= */}
      {panelId === 'history' && (
        <HistoryPanel
          documentName={documentName}
          entries={historyEntries}
          currentIndex={historyIndex}
          savedIndex={savedHistoryIndex}
          canUndo={canUndo}
          canRedo={canRedo}
          isDirty={isDocumentDirty}
          onUndo={onUndo}
          onRedo={onRedo}
          onJumpTo={onJumpHistory}
        />
      )}

      {/* ================= PANEL 5: DIAGNÓSTICO (ANÁLISIS + CAPAS + DEFECTOS + VALIDACIÓN) ================= */}
      {panelId === 'diagnostics' && (
        <DiagnosticsPanel
          analysis={analysis}
          viewMode={viewMode}
          onSelectViewMode={onSelectViewMode}
          params={params}
          profileDefaults={profileDefaults}
          onPatchParams={patch}
          defects={defects}
          selectedDefectId={selectedDefectId}
          suspiciousCount={suspiciousCount}
          modifiedCount={modifiedCount}
          overlays={diagnosticOverlays}
          onChangeOverlays={onChangeDiagnosticOverlays}
          onLocateDefect={onLocateDefect}
          onResolveDefect={onResolveDefect}
          onRepairCategory={onRepairCategory}
          onAcceptAllDefects={onAcceptAllDefects}
          validationResults={validationResults}
          isValidating={isValidating}
          onRunValidation={onRunValidation}
          defectsSectionOpen={defectsSectionOpen}
          onDefectsSectionOpenChange={setDefectsSectionOpen}
          validateSectionOpen={validateSectionOpen}
          onValidateSectionOpenChange={setValidateSectionOpen}
          defectsSectionRef={defectsSectionRef}
          validateSectionRef={validateSectionRef}
        />
      )}

      {/* ================= PANEL 6: SPRITESHEETS ================= */}
      {panelId === 'spritesheets' && (
        <SpritesheetPanel
          sourceWidth={sourceWidth}
          sourceHeight={sourceHeight}
          viewMode={viewMode}
          onViewOriginal={onViewOriginal}
          config={spritesheetConfig}
          onConfigChange={onSpritesheetConfigChange}
          onExtractCells={onExtractSpritesheetCells}
          onSliceComponents={onSliceComponents}
          isHorizontalZone={isHorizontalZone}
          isSourceCropped={isSourceCropped}
          masterSourceWidth={masterSourceWidth}
          masterSourceHeight={masterSourceHeight}
          savedCropRegions={savedCropRegions}
          onActivateCropTool={onActivateCropTool}
          onRestoreFullOriginal={onRestoreFullOriginal}
          onFocusSavedCropRegion={onFocusSavedCropRegion}
          onRemoveSavedCropRegion={onRemoveSavedCropRegion}
          onExtractAllSavedCropRegions={onExtractAllSavedCropRegions}
          slices={slices}
          onFocusBatchPanel={onFocusBatchPanel}
        />
      )}

      {/* ================= PANEL 7: LOTES (COLA DE SPRITES + PROCESAMIENTO POR LOTES) ================= */}
      {panelId === 'batch' && (
        <BatchQueuePanel
          slices={slices}
          backdrop={backdrop}
          customBackdropColor={customBackdropColor}
          isHorizontalZone={isHorizontalZone}
          alignCommonDims={alignBatchCommonDims}
          onAlignCommonDimsChange={onAlignBatchCommonDimsChange}
          batchProgress={batchProgress}
          onProcessSelected={onProcessBatchSelected}
          onCancelBatch={onCancelBatch}
          onExportBatchZip={onExportBatchSlices}
          onToggleSelectSlice={onToggleSelectSlice}
          onSelectAllSlices={onSelectAllSlices}
          onRenameSlice={onRenameSlice}
          onReorderSlices={onReorderSlices}
          onRestoreSingleSlice={onRestoreSingleSlice}
          onOpenSliceInTab={onLoadSlice}
          onRemoveSlice={onRemoveSlice}
          onOpenSpritesheetsPanel={onFocusSpritesheetsPanel}
        />
      )}

      {/* ================= PANEL 8: EXPORT ================= */}
      {panelId === 'export' && (
            <>
              <CollapsibleSection
                title={t('inspector.export1xTitle')}
                tooltip={t('inspector.export1xTooltip')}
                badge={`${logicalBuffer.width}×${logicalBuffer.height}`}>
                <div className="mb-1 pb-1 border-b border-[var(--border-subtle)]/60">
                  <MetricRow
                    label={t('inspector.logicalResLabel')}
                    value={`${logicalBuffer.width}×${logicalBuffer.height} px`}
                  />
                  <MetricRow
                    label={t('inspector.alphaTransparency')}
                    value={
                      exportHasTransparency
                        ? t('inspector.alphaActive')
                        : t('inspector.alphaOpaque')
                    }
                  />
                  <MetricRow
                    label={t('inspector.outputColors')}
                    value={`${palette.length}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onExportImage(1, 'png')}
                  style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                  className="pr-btn-primary w-full !text-[#131518] font-semibold">
                  <IconDownload
                    size={14}
                    className="shrink-0 !text-[#131518]"
                  />
                  <span
                    style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                    className="font-mono tabular-nums truncate !text-[#131518] font-semibold">
                    {t('inspector.quickExportPng', {
                      w: logicalBuffer.width,
                      h: logicalBuffer.height,
                    })}
                  </span>
                </button>
                {onOpenExportDialog && (
                  <button
                    type="button"
                    onClick={onOpenExportDialog}
                    className="pr-btn pr-btn-sm w-full">
                    {t('inspector.openExportDialog')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onExportImage(1, 'webp')}
                  className="pr-btn pr-btn-sm w-full">
                  {t('inspector.exportWebp1x')}
                </button>
                <button
                  type="button"
                  onClick={onCopyPngClipboard}
                  className="pr-btn pr-btn-sm w-full">
                  <IconCopy size={14} className="text-[var(--text-secondary)] shrink-0" />
                  <span>{t('inspector.copyPngClipboard')}</span>
                </button>
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.nnScalingTitle')}
                tooltip={t('inspector.nnScalingTooltip')}
                canReset={customExportScale !== 4}
                resetTooltip={t('inspector.resetScaleTip')}
                onReset={() => setCustomExportScale(4)}>
                <div className="grid grid-cols-3 gap-1">
                  {EXPORT_SCALES.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onExportImage(sc, 'png')}
                      className="pr-btn pr-btn-sm font-mono tabular-nums">
                      {sc}× PNG
                    </button>
                  ))}
                </div>

                <div className="pt-1 space-y-1.5">
                  <NumericField
                    label={t('inspector.customScale')}
                    layout="inline"
                    value={customExportScale}
                    min={1}
                    max={32}
                    step={1}
                    defaultValue={4}
                    unit="×"
                    tooltip={t('inspector.customScaleTip')}
                    onChange={setCustomExportScale}
                  />
                  <button
                    type="button"
                    onClick={() => onExportImage(customExportScale, 'png')}
                    className="pr-btn pr-btn-sm w-full font-mono tabular-nums">
                    <IconDownload size={13} className="text-[var(--text-secondary)] shrink-0" />
                    <span className="truncate">
                      {t('inspector.exportCustomScale', {
                        scale: customExportScale,
                        w: params.logicalW * customExportScale,
                        h: params.logicalH * customExportScale,
                      })}
                    </span>
                  </button>
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.packsTitle')}
                tooltip={t('inspector.packsTooltip')}>
                <button
                  type="button"
                  onClick={() => onExportSheetZip(1)}
                  className="pr-btn pr-btn-sm w-full">
                  <UiIconPackage size={14} className="text-[var(--text-secondary)]" />
                  <span className="truncate">{t('inspector.zipPackageBtn')}</span>
                </button>
                <div className="grid grid-cols-4 gap-1">
                  {(['gpl', 'json', 'hex', 'png'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => onExportPalette(fmt)}
                      data-studio-tip={t('inspector.exportPaletteFmt', {
                        fmt: fmt.toUpperCase(),
                      })}
                      className="pr-btn !h-[26px] font-mono uppercase !text-[11px]">
                      .{fmt}
                    </button>
                  ))}
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                title={t('inspector.projectFileTitle')}
                tooltip={t('inspector.projectFileTooltip')}>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onSaveProject}
                    className="pr-btn pr-btn-sm w-full min-w-0">
                    <IconDownload size={13} className="shrink-0" />
                    <span className="truncate">{t('inspector.savePxr')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => projImportRef.current?.click()}
                    className="pr-btn pr-btn-sm w-full min-w-0">
                    <IconUpload size={13} className="shrink-0" />
                    <span className="truncate">{t('inspector.openProject')}</span>
                  </button>
                  <input
                    ref={projImportRef}
                    type="file"
                    accept=".json,.pxr.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onLoadProjectFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </CollapsibleSection>
            </>
          )}

    </div>
  );
});
