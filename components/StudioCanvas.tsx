import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {MAX_ZOOM, MIN_ZOOM} from '../constants';
import {CanvasViewportRect} from '../docking/dockTypes';
import {hexToRgba, rgbDeltaE} from '../engine/color';
import {
  clampRectToBounds,
  computeSpritesheetCells,
  getPixel,
} from '../engine/editor';
import {
  BackdropMode,
  CropRegion,
  CropTarget,
  DetectedDefect,
  DiagnosticOverlayState,
  PixelBuffer,
  Rect,
  RGBA,
  SpriteSlice,
  SpritesheetGridConfig,
  ViewMode,
} from '../engine/types';
import {useI18n} from '../i18n';
import {
  getActiveAnalysisBannerLabel,
  isReadOnlyViewMode,
} from '../services/viewModes';
import {TOKENS} from '../styles/tokens';
import {
  IconCenterFocus,
  IconGrid,
  IconMaximizeFrame,
  IconPipette,
  IconRuler,
  IconTile,
  IconZoomIn,
  IconZoomOut,
} from './StudioIcons';
import {
  BackdropPickerPanel,
  CheckerSize,
  DEFAULT_GRID_CONFIG,
  drawBackdropOnCanvas,
  getBackdropButtonLabel,
  getBackdropCssBackground,
  getCachedOffscreenCanvas,
  getCheckerCellPx,
  GRID_COLOR_PRESETS,
  GRID_MAJOR_OPTIONS,
  GRID_STEP_OPTIONS,
  GridMajorEvery,
  GridStep,
  normalizeHexColor,
  PixelGridConfig,
  StudioCheckbox,
  StudioSlider,
  useDismissiblePopover,
} from './StudioUI';
import {
  StudioTool,
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronUp,
  UiIconClose,
} from './ToolIcons';

export const ZOOM_PRESETS: ReadonlyArray<number> = [
  0.25, 0.5, 1, 2, 4, 8, 16, 32,
];

const RULER_LEFT_W = 26;
const RULER_TOP_H = 20;

export interface StudioCanvasProps {
  sourceBuffer: PixelBuffer;
  logicalBuffer: PixelBuffer;
  modifiedMask: Uint8Array | null;
  suspiciousMask?: Uint8Array | null;
  diagnosticOverlays?: DiagnosticOverlayState;
  locateTarget?: {x: number; y: number; token: number} | null;
  spritesheetConfig?: SpritesheetGridConfig | null;
  onToggleSpritesheetCell?: (cellIndex: number) => void;
  onCloseSpritesheetPreview?: () => void;
  defects: DetectedDefect[];
  selectedDefectId: string | null;
  protectMask: Uint8Array | null;
  selectionMask: Uint8Array | null;
  viewMode: ViewMode;
  backdrop: BackdropMode;
  customBackdropColor: string;
  checkerSize?: CheckerSize;
  onBackdropChange?: (mode: BackdropMode) => void;
  onCustomBackdropColorChange?: (hex: string) => void;
  onCheckerSizeChange?: (size: CheckerSize) => void;
  gridConfig?: PixelGridConfig;
  onGridConfigChange?: (next: PixelGridConfig) => void;
  showGrid?: boolean;
  autoPixelGrid?: boolean;
  onToggleGrid?: () => void;
  showRulers?: boolean;
  onToggleRulers?: () => void;
  cleanCanvasMode?: boolean;
  onToggleCleanCanvas?: () => void;
  tileMode?: boolean;
  onToggleTileMode?: () => void;
  showPreview?: boolean;
  onTogglePreview?: () => void;
  slices?: SpriteSlice[];
  gridOffsetX: number;
  gridOffsetY: number;
  overlayOpacity: number;
  syncCompare: boolean;
  activeTool: StudioTool;
  brushSize?: 1 | 2 | 3;
  pickingBgColor?: boolean;
  onCancelBgPick?: () => void;
  onPickBgColorFromCanvas?: (rgba: RGBA, lx: number, ly: number) => void;
  altHeld?: boolean;
  onAltPickColor?: (rgba: RGBA, lx: number, ly: number) => void;
  onRightClickErase?: (lx: number, ly: number) => void;
  onCanvasContextMenu?: (payload: {
    clientX: number;
    clientY: number;
    lx: number | null;
    ly: number | null;
    rgba: RGBA | null;
  }) => void;
  zoom: number;
  panX: number;
  panY: number;
  splitPos?: number;
  onSplitPosChange?: (pos: number) => void;
  fitToken: number;
  centerToken?: number;
  onFitView?: () => void;
  onCenterView?: () => void;
  onZoomPanChange: (zoom: number, panX: number, panY: number) => void;
  onViewportRectChange?: (rect: CanvasViewportRect) => void;
  onHoverCoord: (x: number | null, y: number | null, rgba?: RGBA | null) => void;
  onStrokeStart: (lx: number, ly: number) => void;
  onStrokeMove: (lx: number, ly: number) => void;
  onStrokeEnd: (lx: number, ly: number, startX: number, startY: number) => void;
  onSelectDefect: (defect: DetectedDefect) => void;
  cropTarget?: CropTarget;
  cropRect?: Rect | null;
  savedCropRegions?: CropRegion[];
  isSourceCropped?: boolean;
  masterSourceWidth?: number;
  masterSourceHeight?: number;
  onCropRectChange?: (rect: Rect | null) => void;
  onApplyCrop?: () => void;
  onAutoBoundsCrop?: () => void;
  onExtractCrop?: () => void;
  onCancelCrop?: () => void;
  onRecropFullOriginal?: () => void;
  onActivateCrop?: () => void;
  onViewModeChange?: (mode: ViewMode) => void;
  onExitInspection?: () => void;
  spaceHeld: boolean;
}

type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type CropHoverZone = CropHandle | 'move' | 'create';
type ActiveHudPopover = null | 'zoom' | 'grid' | 'backdrop';

const CROP_CURSORS: Record<CropHoverZone, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  move: 'move',
  create: 'crosshair',
};

const EMPTY_CROP_REGIONS: CropRegion[] = [];

const RULER_INTERVALS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];

function chooseRulerIntervals(effZoom: number): {major: number; minor: number} {
  let major = 512;
  for (const step of RULER_INTERVALS) {
    if (step * effZoom >= 44) {
      major = step;
      break;
    }
  }
  let minor = 0;
  if (major >= 4 && (major / 4) * effZoom >= 6) {
    minor = major / 4;
  } else if (major >= 2 && (major / 2) * effZoom >= 6) {
    minor = major / 2;
  }
  return {major, minor};
}

export const StudioCanvas: React.FC<StudioCanvasProps> = React.memo(({
  sourceBuffer,
  logicalBuffer,
  modifiedMask,
  suspiciousMask,
  diagnosticOverlays,
  locateTarget,
  spritesheetConfig,
  onToggleSpritesheetCell,
  onCloseSpritesheetPreview,
  defects,
  selectedDefectId,
  protectMask,
  selectionMask,
  viewMode,
  backdrop,
  customBackdropColor,
  checkerSize = 'medium',
  onBackdropChange,
  onCustomBackdropColorChange,
  onCheckerSizeChange,
  gridConfig: gridConfigProp,
  onGridConfigChange,
  showGrid = false,
  autoPixelGrid = false,
  onToggleGrid,
  showRulers = false,
  onToggleRulers,
  cleanCanvasMode = false,
  onToggleCleanCanvas,
  tileMode = false,
  onToggleTileMode,
  gridOffsetX,
  gridOffsetY,
  overlayOpacity,
  syncCompare,
  activeTool,
  brushSize = 1,
  pickingBgColor = false,
  onCancelBgPick,
  onPickBgColorFromCanvas,
  altHeld = false,
  onAltPickColor,
  onRightClickErase,
  onCanvasContextMenu,
  zoom,
  panX,
  panY,
  splitPos: splitPosProp,
  onSplitPosChange,
  fitToken,
  centerToken = 0,
  onFitView,
  onCenterView,
  onZoomPanChange,
  onViewportRectChange,
  onHoverCoord,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
  onSelectDefect,
  cropTarget = 'source',
  cropRect = null,
  savedCropRegions = EMPTY_CROP_REGIONS,
  isSourceCropped = false,
  masterSourceWidth,
  masterSourceHeight,
  onCropRectChange,
  onApplyCrop,
  onAutoBoundsCrop,
  onExtractCrop,
  onCancelCrop,
  onRecropFullOriginal,
  onActivateCrop,
  onViewModeChange,
  onExitInspection,
  spaceHeld,
}) => {
  const {locale, t} = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudBarRef = useRef<HTMLDivElement>(null);
  const [internalSplitPos, setInternalSplitPos] = useState(0.5);
  const splitPos = splitPosProp ?? internalSplitPos;
  const setSplitPos = useCallback(
    (nextOrUpdater: number | ((prev: number) => number)) => {
      if (typeof nextOrUpdater === 'function') {
        const cur = splitPosProp ?? internalSplitPos;
        const resolved = nextOrUpdater(cur);
        if (onSplitPosChange) onSplitPosChange(resolved);
        else setInternalSplitPos(resolved);
      } else {
        if (onSplitPosChange) onSplitPosChange(nextOrUpdater);
        else setInternalSplitPos(nextOrUpdater);
      }
    },
    [splitPosProp, internalSplitPos, onSplitPosChange],
  );
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isHoveringSplit, setIsHoveringSplit] = useState(false);
  const [overMargin, setOverMargin] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [hoverSideBySideLeft, setHoverSideBySideLeft] = useState(false);
  const [hoveredCropZone, setHoveredCropZone] = useState<CropHoverZone>('create');
  const [activeHudPopover, setActiveHudPopover] = useState<ActiveHudPopover>(null);
  const [zoomInputText, setZoomInputText] = useState<string>('');
  const [viewportSize, setViewportSize] = useState({width: 0, height: 0});
  const [leftPanDelta, setLeftPanDelta] = useState<{x: number; y: number}>({
    x: 0,
    y: 0,
  });
  const draggingSplitRef = useRef(false);

  const gridConfig: PixelGridConfig = useMemo(
    () =>
      gridConfigProp ?? {
        ...DEFAULT_GRID_CONFIG,
        enabled: showGrid,
        autoShowAboveZoom: autoPixelGrid,
      },
    [gridConfigProp, showGrid, autoPixelGrid],
  );

  const updateGridConfig = useCallback(
    (patch: Partial<PixelGridConfig>) => {
      if (onGridConfigChange) {
        onGridConfigChange({...gridConfig, ...patch});
      } else if (patch.enabled !== undefined && onToggleGrid) {
        onToggleGrid();
      }
    },
    [gridConfig, onGridConfigChange, onToggleGrid],
  );

  useEffect(() => {
    if (syncCompare) {
      setLeftPanDelta({x: 0, y: 0});
    }
  }, [syncCompare, fitToken, centerToken]);

  // Sync zoom popover numeric text input when opened or zoom changes externally
  const displayedZoomPercent = Math.round(
    (viewMode === 'native1x' ? 1 : zoom) * 100,
  );
  useEffect(() => {
    if (activeHudPopover === 'zoom') {
      setZoomInputText(String(displayedZoomPercent));
    }
  }, [activeHudPopover, displayedZoomPercent]);

  // Close floating HUD popovers cleanly on outside click or Esc (shared DRY hook)
  useDismissiblePopover(
    activeHudPopover !== null,
    () => setActiveHudPopover(null),
    [hudBarRef],
  );

  const splitPointerIdRef = useRef<number | null>(null);
  const isCropInteractive =
    activeTool === 'crop' &&
    !pickingBgColor &&
    viewMode !== 'slider' &&
    viewMode !== 'sideBySide';
  const isCroppingSourceView = isCropInteractive && cropTarget === 'source';
  const isReadOnlyMode = isReadOnlyViewMode(viewMode) && !isCropInteractive;
  const activeAnalysisBanner = !isCropInteractive
    ? getActiveAnalysisBannerLabel(viewMode, diagnosticOverlays, locale)
    : null;
  const isSpritesheetPreviewActive = Boolean(
    spritesheetConfig?.previewEnabled && !isCropInteractive,
  );
  const computedSheetCells = useMemo(() => {
    if (!isSpritesheetPreviewActive || !spritesheetConfig) return null;
    return computeSpritesheetCells(
      sourceBuffer.width,
      sourceBuffer.height,
      spritesheetConfig,
    );
  }, [
    isSpritesheetPreviewActive,
    spritesheetConfig,
    sourceBuffer.width,
    sourceBuffer.height,
  ]);

  // WeakMap-cached offscreen canvases for zero-lag 120Hz zoom/pan/hover rendering
  const sourceCanvas = useMemo(
    () => getCachedOffscreenCanvas(sourceBuffer),
    [sourceBuffer],
  );
  const logicalCanvas = useMemo(
    () => getCachedOffscreenCanvas(logicalBuffer),
    [logicalBuffer],
  );

  // Precompute difference heatmap canvas when viewing diffMap (unified logical space)
  const diffCanvas = useMemo(() => {
    if (viewMode !== 'diffMap') return null;
    const lw = logicalBuffer.width;
    const lh = logicalBuffer.height;
    const c = document.createElement('canvas');
    c.width = lw;
    c.height = lh;
    const ctx = c.getContext('2d')!;
    const out = ctx.createImageData(lw, lh);
    const sx = sourceBuffer.width / Math.max(1, lw);
    const sy = sourceBuffer.height / Math.max(1, lh);

    for (let y = 0; y < lh; y++) {
      const srcY = Math.min(sourceBuffer.height - 1, Math.floor((y + 0.5) * sy));
      for (let x = 0; x < lw; x++) {
        const srcX = Math.min(
          sourceBuffer.width - 1,
          Math.floor((x + 0.5) * sx),
        );
        const li = (y * lw + x) * 4;
        const si = (srcY * sourceBuffer.width + srcX) * 4;
        const dA =
          Math.abs(logicalBuffer.data[li + 3] - sourceBuffer.data[si + 3]) /
          255;
        const dE =
          logicalBuffer.data[li + 3] < 16 && sourceBuffer.data[si + 3] < 16
            ? 0
            : rgbDeltaE(
                logicalBuffer.data[li],
                logicalBuffer.data[li + 1],
                logicalBuffer.data[li + 2],
                sourceBuffer.data[si],
                sourceBuffer.data[si + 1],
                sourceBuffer.data[si + 2],
              );
        const mag = Math.min(1, dE * 3.2 + dA * 0.8);
        if (mag < 0.04) {
          out.data[li] = 27;
          out.data[li + 1] = 29;
          out.data[li + 2] = 33;
          out.data[li + 3] = 255;
        } else {
          out.data[li] = Math.round(120 + mag * 100);
          out.data[li + 1] = Math.round(183 * (1 - mag * 0.55));
          out.data[li + 2] = Math.round(213 * (1 - mag * 0.7));
          out.data[li + 3] = 255;
        }
      }
    }
    ctx.putImageData(out, 0, 0);
    return c;
  }, [viewMode, logicalBuffer, sourceBuffer]);

  const onZoomPanChangeRef = useRef(onZoomPanChange);
  onZoomPanChangeRef.current = onZoomPanChange;
  const onViewportRectChangeRef = useRef(onViewportRectChange);
  onViewportRectChangeRef.current = onViewportRectChange;
  const lastViewportRectRef = useRef<CanvasViewportRect | null>(null);
  const hasInitialFitRef = useRef(false);

  const computeAndApplyFit = useCallback(() => {
    const el = containerRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return false;

    const viewLeft = showRulers ? RULER_LEFT_W : 0;
    const viewTop = showRulers ? RULER_TOP_H : 0;
    const availW = Math.max(40, rect.width - viewLeft);
    const availH = Math.max(40, rect.height - viewTop);

    const padX = Math.max(20, availW * 0.07);
    const padTop = Math.max(22, availH * 0.07);
    const padBottom = 50;
    const usableW =
      viewMode === 'sideBySide'
        ? Math.max(40, (availW - 12) / 2 - padX * 1.4)
        : Math.max(40, availW - padX * 2);
    const usableH = Math.max(40, availH - padTop - padBottom);

    const baseW = Math.max(1, logicalBuffer.width);
    let baseH = Math.max(1, logicalBuffer.height);
    if (
      (viewMode === 'original' || isCroppingSourceView) &&
      sourceBuffer.width > 0 &&
      sourceBuffer.height > 0
    ) {
      const srcAspect = sourceBuffer.width / sourceBuffer.height;
      const logAspect = baseW / baseH;
      if (Math.abs(srcAspect - logAspect) > 0.03) {
        baseH = baseW / srcAspect;
      }
    }
    const rawFit = Math.min(usableW / baseW, usableH / baseH);
    const quantizedFit =
      rawFit >= 1 ? Math.floor(rawFit * 4) / 4 : Math.floor(rawFit * 20) / 20;
    const fitZoom =
      viewMode === 'native1x'
        ? 1
        : Math.max(MIN_ZOOM, Math.min(24, quantizedFit || MIN_ZOOM));

    const safeOffsetY = Math.round((padTop - padBottom) * 0.5);
    setLeftPanDelta({x: 0, y: 0});
    onZoomPanChangeRef.current(fitZoom, 0, safeOffsetY);
    return true;
  }, [
    logicalBuffer.width,
    logicalBuffer.height,
    sourceBuffer.width,
    sourceBuffer.height,
    viewMode,
    isCroppingSourceView,
    showRulers,
  ]);

  const computeAndApplyFitRef = useRef(computeAndApplyFit);
  computeAndApplyFitRef.current = computeAndApplyFit;
  const lastAppliedFitTokenRef = useRef<number>(fitToken);

  useEffect(() => {
    if (fitToken === lastAppliedFitTokenRef.current && hasInitialFitRef.current) {
      return;
    }
    if (computeAndApplyFitRef.current()) {
      hasInitialFitRef.current = true;
      lastAppliedFitTokenRef.current = fitToken;
    }
  }, [fitToken]);

  useEffect(() => {
    if (
      !hasInitialFitRef.current &&
      viewportSize.width > 20 &&
      viewportSize.height > 20
    ) {
      if (computeAndApplyFitRef.current()) {
        hasInitialFitRef.current = true;
        lastAppliedFitTokenRef.current = fitToken;
      }
    }
  }, [viewportSize.width, viewportSize.height, fitToken]);

  const hoverLogicalRef = useRef<{x: number; y: number} | null>(null);
  const lastHoverReportRef = useRef<{
    x: number | null;
    y: number | null;
    r: number;
    g: number;
    b: number;
    a: number;
  }>({x: null, y: null, r: -1, g: -1, b: -1, a: -1});
  const dragToolRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  }>({active: false, pointerId: null, startX: 0, startY: 0, curX: 0, curY: 0});
  const onStrokeEndRef = useRef(onStrokeEnd);
  onStrokeEndRef.current = onStrokeEnd;
  const onCropRectChangeRef = useRef(onCropRectChange);
  onCropRectChangeRef.current = onCropRectChange;
  const cropTargetW =
    cropTarget === 'source' ? sourceBuffer.width : logicalBuffer.width;
  const cropTargetH =
    cropTarget === 'source' ? sourceBuffer.height : logicalBuffer.height;
  const liveCropRectRef = useRef<Rect | null>(cropRect);
  liveCropRectRef.current =
    cropRect ??
    (isCropInteractive ? {x: 0, y: 0, w: cropTargetW, h: cropTargetH} : null);
  const cropDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    mode: CropHoverZone;
    startLocalX: number;
    startLocalY: number;
    origRect: Rect | null;
    startTargetX: number;
    startTargetY: number;
    moved: boolean;
    shiftHeld: boolean;
  }>({
    active: false,
    pointerId: null,
    mode: 'create',
    startLocalX: 0,
    startLocalY: 0,
    origRect: null,
    startTargetX: 0,
    startTargetY: 0,
    moved: false,
    shiftHeld: false,
  });
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const isReadOnlyModeRef = useRef(isReadOnlyMode);
  isReadOnlyModeRef.current = isReadOnlyMode;
  const panDragRef = useRef<{
    active: boolean;
    pane: 'both' | 'leftOnly';
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    pane: 'both',
    startClientX: 0,
    startClientY: 0,
    origPanX: 0,
    origPanY: 0,
  });
  const pointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    anchorImgX: number;
    anchorImgY: number;
    inLeftPane: boolean;
    paneCenterX: number;
    paneCenterY: number;
    aspectRatioY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    startDist: 1,
    startZoom: 1,
    anchorImgX: 0,
    anchorImgY: 0,
    inLeftPane: false,
    paneCenterX: 0,
    paneCenterY: 0,
    aspectRatioY: 1,
    origPanX: 0,
    origPanY: 0,
  });

  const getStageMetrics = useCallback(() => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const viewLeft = showRulers ? RULER_LEFT_W : 0;
    const viewTop = showRulers ? RULER_TOP_H : 0;
    const viewW = Math.max(1, rect.width - viewLeft);
    const viewH = Math.max(1, rect.height - viewTop);

    const lw = Math.max(1, logicalBuffer.width);
    const lh = Math.max(1, logicalBuffer.height);
    const effZoom = viewMode === 'native1x' ? 1 : zoom;
    const drawW = lw * effZoom;
    let drawH = lh * effZoom;

    // Preserve exact source aspect ONLY in standalone original / source-crop mode;
    // in all comparative modes (slider, sideBySide, overlay, diffMap, modifiedMap),
    // original & restored share the exact same logical coordinate space (lw × lh).
    if (
      (viewMode === 'original' || isCroppingSourceView) &&
      sourceBuffer.width > 0 &&
      sourceBuffer.height > 0
    ) {
      const srcAspect = sourceBuffer.width / sourceBuffer.height;
      const logAspect = lw / lh;
      if (Math.abs(srcAspect - logAspect) > 0.03) {
        drawH = drawW / srcAspect;
      }
    }

    if (viewMode === 'sideBySide') {
      const gap = 12;
      const halfW = (viewW - gap) / 2;
      const leftPaneX = viewLeft;
      const rightPaneX = viewLeft + halfW + gap;
      const leftCenterX = leftPaneX + halfW / 2;
      const rightCenterX = rightPaneX + halfW / 2;
      const paneCenterY = viewTop + viewH / 2;
      const leftOx =
        leftCenterX - drawW / 2 + panX + (syncCompare ? 0 : leftPanDelta.x);
      const rightOx = rightCenterX - drawW / 2 + panX;
      const oy = paneCenterY - drawH / 2 + panY;
      const leftOy = oy + (syncCompare ? 0 : leftPanDelta.y);
      return {
        rect,
        viewLeft,
        viewTop,
        viewW,
        viewH,
        effZoom,
        drawW,
        drawH,
        ox: rightOx,
        leftOx,
        oy,
        leftOy,
        halfW,
        gap,
        leftPaneX,
        rightPaneX,
        leftCenterX,
        rightCenterX,
        paneCenterX: rightCenterX,
        paneCenterY,
      };
    }

    const paneCenterX = viewLeft + viewW / 2;
    const paneCenterY = viewTop + viewH / 2;
    const ox = paneCenterX - drawW / 2 + panX;
    const oy = paneCenterY - drawH / 2 + panY;
    return {
      rect,
      viewLeft,
      viewTop,
      viewW,
      viewH,
      effZoom,
      drawW,
      drawH,
      ox,
      leftOx: ox,
      oy,
      leftOy: oy,
      halfW: viewW,
      gap: 0,
      leftPaneX: viewLeft,
      rightPaneX: viewLeft,
      leftCenterX: paneCenterX,
      rightCenterX: paneCenterX,
      paneCenterX,
      paneCenterY,
    };
  }, [
    logicalBuffer.width,
    logicalBuffer.height,
    sourceBuffer.width,
    sourceBuffer.height,
    viewMode,
    isCroppingSourceView,
    showRulers,
    zoom,
    panX,
    panY,
    syncCompare,
    leftPanDelta.x,
    leftPanDelta.y,
  ]);

  // True cursor-centered zoom (works in single-pane, A/B slider, AND both left/right Side-by-Side panes!)
  const zoomAtClientPoint = useCallback(
    (clientX: number, clientY: number, targetZoomRaw: number) => {
      const m = getStageMetrics();
      if (!m) return;
      const oldZoom = m.effZoom;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoomRaw));
      if (Math.abs(nextZoom - oldZoom) < 0.0001 && viewMode !== 'native1x') {
        return;
      }

      if (viewMode === 'native1x') {
        onViewModeChange?.('restored');
      }

      const localX = clientX - m.rect.left;
      const localY = clientY - m.rect.top;
      const ratio = nextZoom / Math.max(0.0001, oldZoom);
      const nextDrawW = m.drawW * ratio;
      const nextDrawH = m.drawH * ratio;

      if (viewMode === 'sideBySide') {
        const inLeftPane = localX < m.viewLeft + m.halfW + m.gap * 0.5;
        const paneCenterX = inLeftPane ? m.leftCenterX : m.rightCenterX;
        const paneCenterY = m.paneCenterY;
        const activeOx = inLeftPane ? m.leftOx : m.ox;
        const activeOy = inLeftPane ? m.leftOy : m.oy;

        // Exact logical coordinate under cursor BEFORE changing zoom
        const imgX = (localX - activeOx) / oldZoom;
        const imgY = (localY - activeOy) / oldZoom;

        // Pin exact logical coordinate beneath cursor AFTER changing zoom
        const nextActiveOx = localX - imgX * nextZoom;
        const nextActiveOy = localY - imgY * nextZoom;

        if (syncCompare || !inLeftPane) {
          const nextPanX = nextActiveOx - (paneCenterX - nextDrawW * 0.5);
          const nextPanY = nextActiveOy - (paneCenterY - nextDrawH * 0.5);
          onZoomPanChange(nextZoom, nextPanX, nextPanY);
        } else {
          const totalLeftPanX = nextActiveOx - (paneCenterX - nextDrawW * 0.5);
          const totalLeftPanY = nextActiveOy - (paneCenterY - nextDrawH * 0.5);
          setLeftPanDelta({
            x: totalLeftPanX - panX,
            y: totalLeftPanY - panY,
          });
          onZoomPanChange(nextZoom, panX, panY);
        }
        return;
      }

      const scaleX = m.drawW / Math.max(1, logicalBuffer.width);
      const scaleY = m.drawH / Math.max(1, logicalBuffer.height);
      const imgX = (localX - m.ox) / Math.max(0.0001, scaleX);
      const imgY = (localY - m.oy) / Math.max(0.0001, scaleY);

      const nextOx = localX - imgX * (scaleX * ratio);
      const nextOy = localY - imgY * (scaleY * ratio);
      const nextPanX = nextOx - (m.paneCenterX - nextDrawW * 0.5);
      const nextPanY = nextOy - (m.paneCenterY - nextDrawH * 0.5);
      onZoomPanChange(nextZoom, nextPanX, nextPanY);
    },
    [
      getStageMetrics,
      viewMode,
      syncCompare,
      panX,
      panY,
      logicalBuffer.width,
      logicalBuffer.height,
      onViewModeChange,
      onZoomPanChange,
    ],
  );

  // Set zoom to an exact preset/numeric value centered around the viewport center (preserving focal point)
  const applyZoomLevel = useCallback(
    (targetZoom: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
      if (viewMode === 'native1x') {
        onViewModeChange?.('restored');
      }
      const oldZoom = viewMode === 'native1x' ? 1 : zoom;
      const ratio = clamped / Math.max(0.0001, oldZoom);
      onZoomPanChange(clamped, panX * ratio, panY * ratio);
    },
    [viewMode, zoom, panX, panY, onViewModeChange, onZoomPanChange],
  );

  const commitZoomInput = useCallback(
    (rawStr: string) => {
      const parsed = parseFloat(rawStr.replace('%', '').trim());
      if (!Number.isFinite(parsed)) {
        setZoomInputText(String(displayedZoomPercent));
        return;
      }
      const clampedPct = Math.max(
        Math.round(MIN_ZOOM * 100),
        Math.min(Math.round(MAX_ZOOM * 100), Math.round(parsed)),
      );
      setZoomInputText(String(clampedPct));
      applyZoomLevel(clampedPct / 100);
    },
    [displayedZoomPercent, applyZoomLevel],
  );

  const getCropScreenGeometry = useCallback(() => {
    const m = getStageMetrics();
    if (!m || m.drawW <= 0 || m.drawH <= 0) return null;
    const scaleX = m.drawW / Math.max(1, cropTargetW);
    const scaleY = m.drawH / Math.max(1, cropTargetH);
    const r =
      liveCropRectRef.current ??
      (isCropInteractive ? {x: 0, y: 0, w: cropTargetW, h: cropTargetH} : null);
    if (!r) {
      return {m, scaleX, scaleY, rect: null, box: null};
    }
    const rx = m.ox + r.x * scaleX;
    const ry = m.oy + r.y * scaleY;
    const rw = r.w * scaleX;
    const rh = r.h * scaleY;
    const handles: Record<CropHandle, {x: number; y: number}> = {
      nw: {x: rx, y: ry},
      n: {x: rx + rw * 0.5, y: ry},
      ne: {x: rx + rw, y: ry},
      e: {x: rx + rw, y: ry + rh * 0.5},
      se: {x: rx + rw, y: ry + rh},
      s: {x: rx + rw * 0.5, y: ry + rh},
      sw: {x: rx, y: ry + rh},
      w: {x: rx, y: ry + rh * 0.5},
    };
    return {m, scaleX, scaleY, rect: r, box: {rx, ry, rw, rh, handles}};
  }, [getStageMetrics, cropTargetW, cropTargetH, isCropInteractive]);

  const hitTestCropZone = useCallback(
    (localX: number, localY: number, isTouchPointer = false): CropHoverZone => {
      const geo = getCropScreenGeometry();
      if (!geo || !geo.box || !geo.rect) return 'create';
      const {rx, ry, rw, rh, handles} = geo.box;
      const hitRadius = isTouchPointer ? 26 : 19;
      const order: CropHandle[] = ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];
      let bestHandle: CropHandle | null = null;
      let bestDist = hitRadius;
      for (const h of order) {
        const pt = handles[h];
        const dist = Math.hypot(localX - pt.x, localY - pt.y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestHandle = h;
        }
      }
      if (bestHandle) return bestHandle;

      const edgeBand = isTouchPointer ? 14 : 9;
      if (localY >= ry - edgeBand && localY <= ry + rh + edgeBand) {
        if (Math.abs(localX - rx) <= edgeBand) return 'w';
        if (Math.abs(localX - (rx + rw)) <= edgeBand) return 'e';
      }
      if (localX >= rx - edgeBand && localX <= rx + rw + edgeBand) {
        if (Math.abs(localY - ry) <= edgeBand) return 'n';
        if (Math.abs(localY - (ry + rh)) <= edgeBand) return 's';
      }

      const isFullImage =
        geo.rect.x === 0 &&
        geo.rect.y === 0 &&
        geo.rect.w >= cropTargetW &&
        geo.rect.h >= cropTargetH;

      if (
        localX >= rx &&
        localX <= rx + rw &&
        localY >= ry &&
        localY <= ry + rh
      ) {
        return isFullImage ? 'create' : 'move';
      }
      return 'create';
    },
    [getCropScreenGeometry, cropTargetW, cropTargetH],
  );

  const isTileRenderActive = tileMode && viewMode === 'restored';
  const isAltEyedropperActive =
    altHeld &&
    !isReadOnlyMode &&
    !pickingBgColor &&
    (activeTool === 'pencil' ||
      activeTool === 'fill' ||
      activeTool === 'line' ||
      activeTool === 'rect' ||
      activeTool === 'ellipse');

  const clientToLogical = useCallback(
    (
      clientX: number,
      clientY: number,
    ): {lx: number; ly: number; inside: boolean} | null => {
      const m = getStageMetrics();
      if (!m) return null;
      const localX = clientX - m.rect.left;
      const localY = clientY - m.rect.top;
      if (localX < m.viewLeft || localY < m.viewTop) {
        return {lx: -1, ly: -1, inside: false};
      }
      if (viewMode === 'sideBySide' && localX < m.rightPaneX) {
        return {lx: -1, ly: -1, inside: false};
      }
      const rawLx = Math.floor((localX - m.ox) / m.effZoom);
      const rawLy = Math.floor((localY - m.oy) / m.effZoom);
      if (isTileRenderActive) {
        const lw = logicalBuffer.width;
        const lh = logicalBuffer.height;
        const in3x3 =
          rawLx >= -lw && rawLx < lw * 2 && rawLy >= -lh && rawLy < lh * 2;
        if (!in3x3) return {lx: rawLx, ly: rawLy, inside: false};
        const lx = ((rawLx % lw) + lw) % lw;
        const ly = ((rawLy % lh) + lh) % lh;
        return {lx, ly, inside: true};
      }
      const inside =
        rawLx >= 0 &&
        rawLy >= 0 &&
        rawLx < logicalBuffer.width &&
        rawLy < logicalBuffer.height;
      return {lx: rawLx, ly: rawLy, inside};
    },
    [
      getStageMetrics,
      logicalBuffer.width,
      logicalBuffer.height,
      viewMode,
      isTileRenderActive,
    ],
  );

  const samplePixelAtClient = useCallback(
    (
      clientX: number,
      clientY: number,
    ): {lx: number; ly: number; rgba: RGBA} | null => {
      const m = getStageMetrics();
      if (!m || m.drawW <= 0 || m.drawH <= 0) return null;
      const localX = clientX - m.rect.left;
      const localY = clientY - m.rect.top;
      if (localX < m.viewLeft || localY < m.viewTop) return null;

      if (isTileRenderActive) {
        const rawLx = Math.floor((localX - m.ox) / m.effZoom);
        const rawLy = Math.floor((localY - m.oy) / m.effZoom);
        const lw = logicalBuffer.width;
        const lh = logicalBuffer.height;
        if (rawLx < -lw || rawLx >= lw * 2 || rawLy < -lh || rawLy >= lh * 2) {
          return null;
        }
        const lx = ((rawLx % lw) + lw) % lw;
        const ly = ((rawLy % lh) + lh) % lh;
        return {lx, ly, rgba: getPixel(logicalBuffer, lx, ly)};
      }

      let refOx = m.ox;
      let refOy = m.oy;
      let sampleFromSource = viewMode === 'original';

      if (viewMode === 'sideBySide' && localX < m.rightPaneX) {
        refOx = m.leftOx;
        refOy = m.leftOy;
        sampleFromSource = true;
      } else if (viewMode === 'slider') {
        const splitX = m.ox + m.drawW * splitPos;
        if (localX < splitX) {
          sampleFromSource = true;
        }
      }

      const normX = (localX - refOx) / m.drawW;
      const normY = (localY - refOy) / m.drawH;
      if (normX < 0 || normY < 0 || normX >= 1 || normY >= 1) return null;

      const lx = Math.max(
        0,
        Math.min(
          logicalBuffer.width - 1,
          Math.floor(normX * logicalBuffer.width),
        ),
      );
      const ly = Math.max(
        0,
        Math.min(
          logicalBuffer.height - 1,
          Math.floor(normY * logicalBuffer.height),
        ),
      );

      if (sampleFromSource) {
        const sx = Math.max(
          0,
          Math.min(
            sourceBuffer.width - 1,
            Math.floor(normX * sourceBuffer.width),
          ),
        );
        const sy = Math.max(
          0,
          Math.min(
            sourceBuffer.height - 1,
            Math.floor(normY * sourceBuffer.height),
          ),
        );
        return {lx, ly, rgba: getPixel(sourceBuffer, sx, sy)};
      }
      return {lx, ly, rgba: getPixel(logicalBuffer, lx, ly)};
    },
    [
      getStageMetrics,
      viewMode,
      splitPos,
      logicalBuffer,
      sourceBuffer,
      isTileRenderActive,
    ],
  );

  const updateSplitFromClientX = useCallback(
    (clientX: number) => {
      const m = getStageMetrics();
      if (!m || m.drawW <= 0) return;
      const localX = clientX - m.rect.left;
      const next = Math.max(0, Math.min(1, (localX - m.ox) / m.drawW));
      setSplitPos(next);
    },
    [getStageMetrics],
  );

  const updateSplitRef = useRef(updateSplitFromClientX);
  updateSplitRef.current = updateSplitFromClientX;
  const onHoverCoordRef = useRef(onHoverCoord);
  onHoverCoordRef.current = onHoverCoord;

  const reportHoverIfChanged = useCallback(
    (x: number | null, y: number | null, rgba: RGBA | null) => {
      const prev = lastHoverReportRef.current;
      const r = rgba ? rgba[0] : -1;
      const g = rgba ? rgba[1] : -1;
      const b = rgba ? rgba[2] : -1;
      const a = rgba ? rgba[3] : -1;
      if (
        prev.x === x &&
        prev.y === y &&
        prev.r === r &&
        prev.g === g &&
        prev.b === b &&
        prev.a === a
      ) {
        return;
      }
      lastHoverReportRef.current = {x, y, r, g, b, a};
      onHoverCoordRef.current(x, y, rgba);
    },
    [],
  );

  useEffect(() => {
    if (viewMode !== 'slider') {
      draggingSplitRef.current = false;
      splitPointerIdRef.current = null;
      setIsDraggingSplit(false);
      setIsHoveringSplit(false);
    }
    if (isReadOnlyViewMode(viewMode)) {
      dragToolRef.current.active = false;
      hoverLogicalRef.current = null;
      reportHoverIfChanged(null, null, null);
    }
  }, [viewMode, reportHoverIfChanged]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const onWinMove = (e: PointerEvent) => {
      if (
        splitPointerIdRef.current !== null &&
        e.pointerId !== splitPointerIdRef.current
      ) {
        return;
      }
      if (pointersRef.current.size >= 2) {
        draggingSplitRef.current = false;
        splitPointerIdRef.current = null;
        setIsDraggingSplit(false);
        return;
      }
      updateSplitRef.current(e.clientX);
    };
    const onWinEnd = (e: PointerEvent) => {
      if (
        splitPointerIdRef.current !== null &&
        e.pointerId !== splitPointerIdRef.current
      ) {
        return;
      }
      draggingSplitRef.current = false;
      splitPointerIdRef.current = null;
      setIsDraggingSplit(false);
    };
    const onWinBlur = () => {
      draggingSplitRef.current = false;
      splitPointerIdRef.current = null;
      setIsDraggingSplit(false);
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinEnd);
    window.addEventListener('pointercancel', onWinEnd);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinEnd);
      window.removeEventListener('pointercancel', onWinEnd);
      window.removeEventListener('blur', onWinBlur);
    };
  }, [isDraggingSplit]);

  const applyCropDragMove = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean) => {
      const geo = getCropScreenGeometry();
      const cd = cropDragRef.current;
      if (!geo || !cd.active) return;
      const localX = clientX - geo.m.rect.left;
      const localY = clientY - geo.m.rect.top;
      cd.shiftHeld = shiftKey;
      const distPx = Math.hypot(
        localX - cd.startLocalX,
        localY - cd.startLocalY,
      );
      if (distPx >= 2) cd.moved = true;

      let nextRect: Rect | null = null;
      const sx = Math.max(0.0001, geo.scaleX);
      const sy = Math.max(0.0001, geo.scaleY);

      if (cd.mode === 'move' && cd.origRect) {
        const dx = Math.round((localX - cd.startLocalX) / sx);
        const dy = Math.round((localY - cd.startLocalY) / sy);
        const nx = Math.max(
          0,
          Math.min(cropTargetW - cd.origRect.w, cd.origRect.x + dx),
        );
        const ny = Math.max(
          0,
          Math.min(cropTargetH - cd.origRect.h, cd.origRect.y + dy),
        );
        nextRect = {x: nx, y: ny, w: cd.origRect.w, h: cd.origRect.h};
      } else if (cd.mode === 'create') {
        if (!cd.moved && cd.origRect) {
          return;
        }
        const sx0 = cd.startTargetX;
        const sy0 = cd.startTargetY;
        let sx1 = Math.max(
          0,
          Math.min(cropTargetW, Math.round((localX - geo.m.ox) / sx)),
        );
        let sy1 = Math.max(
          0,
          Math.min(cropTargetH, Math.round((localY - geo.m.oy) / sy)),
        );
        if (shiftKey) {
          const span = Math.max(Math.abs(sx1 - sx0), Math.abs(sy1 - sy0));
          const dirX = sx1 >= sx0 ? 1 : -1;
          const dirY = sy1 >= sy0 ? 1 : -1;
          const maxSpanX = dirX > 0 ? cropTargetW - sx0 : sx0;
          const maxSpanY = dirY > 0 ? cropTargetH - sy0 : sy0;
          const clampedSpan = Math.max(1, Math.min(span, maxSpanX, maxSpanY));
          sx1 = sx0 + dirX * clampedSpan;
          sy1 = sy0 + dirY * clampedSpan;
        }
        const left = Math.min(sx0, sx1);
        const right = Math.max(sx0, sx1);
        const top = Math.min(sy0, sy1);
        const bottom = Math.max(sy0, sy1);
        nextRect = clampRectToBounds(
          {
            x: left,
            y: top,
            w: Math.max(1, right - left),
            h: Math.max(1, bottom - top),
          },
          cropTargetW,
          cropTargetH,
        );
      } else if (cd.origRect) {
        const orig = cd.origRect;
        const dx = Math.round((localX - cd.startLocalX) / sx);
        const dy = Math.round((localY - cd.startLocalY) / sy);

        const hasW = cd.mode === 'nw' || cd.mode === 'w' || cd.mode === 'sw';
        const hasE = cd.mode === 'ne' || cd.mode === 'e' || cd.mode === 'se';
        const hasN = cd.mode === 'nw' || cd.mode === 'n' || cd.mode === 'ne';
        const hasS = cd.mode === 'sw' || cd.mode === 's' || cd.mode === 'se';

        const anchorX = hasW ? orig.x + orig.w : orig.x;
        const anchorY = hasN ? orig.y + orig.h : orig.y;

        let rawX0 = hasW
          ? Math.max(0, Math.min(cropTargetW, orig.x + dx))
          : orig.x;
        let rawX1 = hasE
          ? Math.max(0, Math.min(cropTargetW, orig.x + orig.w + dx))
          : orig.x + orig.w;
        let rawY0 = hasN
          ? Math.max(0, Math.min(cropTargetH, orig.y + dy))
          : orig.y;
        let rawY1 = hasS
          ? Math.max(0, Math.min(cropTargetH, orig.y + orig.h + dy))
          : orig.y + orig.h;

        if (shiftKey && (hasW || hasE) && (hasN || hasS)) {
          const movingX = hasW ? rawX0 : rawX1;
          const movingY = hasN ? rawY0 : rawY1;
          const dxA = movingX - anchorX;
          const dyA = movingY - anchorY;
          const dirX = dxA >= 0 ? 1 : -1;
          const dirY = dyA >= 0 ? 1 : -1;
          const maxSpanX = dirX > 0 ? cropTargetW - anchorX : anchorX;
          const maxSpanY = dirY > 0 ? cropTargetH - anchorY : anchorY;
          const span = Math.max(
            1,
            Math.min(Math.max(Math.abs(dxA), Math.abs(dyA)), maxSpanX, maxSpanY),
          );
          if (hasW) rawX0 = anchorX + dirX * span;
          else rawX1 = anchorX + dirX * span;
          if (hasN) rawY0 = anchorY + dirY * span;
          else rawY1 = anchorY + dirY * span;
        }

        let left = Math.min(rawX0, rawX1);
        let right = Math.max(rawX0, rawX1);
        let top = Math.min(rawY0, rawY1);
        let bottom = Math.max(rawY0, rawY1);

        if (right - left < 1) {
          if (left >= cropTargetW) left = cropTargetW - 1;
          right = Math.min(cropTargetW, left + 1);
        }
        if (bottom - top < 1) {
          if (top >= cropTargetH) top = cropTargetH - 1;
          bottom = Math.min(cropTargetH, top + 1);
        }

        nextRect = clampRectToBounds(
          {x: left, y: top, w: right - left, h: bottom - top},
          cropTargetW,
          cropTargetH,
        );
      }

      if (nextRect) {
        const prev = liveCropRectRef.current;
        if (
          !prev ||
          prev.x !== nextRect.x ||
          prev.y !== nextRect.y ||
          prev.w !== nextRect.w ||
          prev.h !== nextRect.h
        ) {
          liveCropRectRef.current = nextRect;
          onCropRectChangeRef.current?.(nextRect);
          renderFrameRef.current();
        }
      }
    },
    [getCropScreenGeometry, cropTargetW, cropTargetH],
  );

  const applyCropDragMoveRef = useRef(applyCropDragMove);
  applyCropDragMoveRef.current = applyCropDragMove;

  useEffect(() => {
    const finishActiveStroke = (pointerId?: number) => {
      const dt = dragToolRef.current;
      if (!dt.active) return;
      if (
        pointerId !== undefined &&
        dt.pointerId !== null &&
        dt.pointerId !== pointerId
      ) {
        return;
      }
      const {startX, startY, curX, curY} = dt;
      dt.active = false;
      dt.pointerId = null;
      if (!isReadOnlyModeRef.current && activeToolRef.current !== 'crop') {
        onStrokeEndRef.current(curX, curY, startX, startY);
      }
      renderFrameRef.current();
    };
    const finishCropDrag = (pointerId?: number) => {
      const cd = cropDragRef.current;
      if (!cd.active) return;
      if (
        pointerId !== undefined &&
        cd.pointerId !== null &&
        cd.pointerId !== pointerId
      ) {
        return;
      }
      cd.active = false;
      cd.pointerId = null;
      cd.shiftHeld = false;
      renderFrameRef.current();
    };
    const onWinMove = (e: PointerEvent) => {
      const cd = cropDragRef.current;
      if (
        cd.active &&
        (cd.pointerId === null || cd.pointerId === e.pointerId)
      ) {
        applyCropDragMoveRef.current(e.clientX, e.clientY, e.shiftKey);
      }
    };
    const onWinUp = (e: PointerEvent) => {
      finishActiveStroke(e.pointerId);
      finishCropDrag(e.pointerId);
    };
    const onWinBlur = () => {
      finishActiveStroke();
      finishCropDrag();
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onWinBlur);
    };
  }, []);

  // ================= PIXEL-EXACT RENDER FRAME (100% Centralized TOKENS) =================
  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    const cssW = Math.round(rect.width);
    const cssH = Math.round(rect.height);
    if (cssW < 4 || cssH < 4) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Device-pixel snapping helpers for zero subpixel blurring & crisp 1-device-px lines
    const snapPos = (cssVal: number) => Math.round(cssVal * dpr) / dpr;
    const snapLine = (cssVal: number) => (Math.round(cssVal * dpr) + 0.5) / dpr;
    const dev1px = 1 / dpr;
    const snapRect = (x: number, y: number, w: number, h: number) => ({
      x: Math.round(x * dpr) / dpr,
      y: Math.round(y * dpr) / dpr,
      w: Math.max(dev1px, Math.round(w * dpr) / dpr),
      h: Math.max(dev1px, Math.round(h * dpr) / dpr),
    });

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = TOKENS.bgCanvas;
    ctx.fillRect(0, 0, cssW, cssH);

    const m = getStageMetrics();
    if (!m) {
      ctx.restore();
      return;
    }

    const resolvedCheckerSize: CheckerSize =
      checkerSize === 'small' || checkerSize === 'large'
        ? checkerSize
        : 'medium';
    const checkerCellPx = getCheckerCellPx(resolvedCheckerSize);
    const drawBackdropRect = (x: number, y: number, w: number, h: number) => {
      const sr = snapRect(x, y, w, h);
      drawBackdropOnCanvas(
        ctx,
        sr.x,
        sr.y,
        sr.w,
        sr.h,
        backdrop,
        customBackdropColor,
        checkerCellPx,
      );
      // Crisp 1-device-px outer frame so even tiny 16x16 sprites in 1:1 view anchor cleanly on #131518
      ctx.save();
      ctx.strokeStyle = TOKENS.borderSubtle;
      ctx.lineWidth = dev1px;
      ctx.strokeRect(
        snapLine(sr.x) - dev1px,
        snapLine(sr.y) - dev1px,
        sr.w + dev1px,
        sr.h + dev1px,
      );
      ctx.restore();
    };

    const drawGridLines = (x: number, y: number, w: number, h: number) => {
      const sr = snapRect(x, y, w, h);
      const isDetectedOverlay = viewMode === 'gridOverlay';
      const userGridActive =
        gridConfig.enabled || (gridConfig.autoShowAboveZoom && m.effZoom >= 4);

      if (isDetectedOverlay) {
        if (m.effZoom >= 2) {
          ctx.save();
          ctx.strokeStyle = TOKENS.canvasGridOverlay;
          ctx.lineWidth = dev1px;
          ctx.beginPath();
          const oxOff = (gridOffsetX / Math.max(1, sourceBuffer.width)) * sr.w;
          const oyOff = (gridOffsetY / Math.max(1, sourceBuffer.height)) * sr.h;
          const stepX = sr.w / Math.max(1, logicalBuffer.width);
          const stepY = sr.h / Math.max(1, logicalBuffer.height);
          for (let c = 0; c <= logicalBuffer.width; c++) {
            const gx = snapLine(sr.x + oxOff + c * stepX);
            ctx.moveTo(gx, sr.y);
            ctx.lineTo(gx, sr.y + sr.h);
          }
          for (let r = 0; r <= logicalBuffer.height; r++) {
            const gy = snapLine(sr.y + oyOff + r * stepY);
            ctx.moveTo(sr.x, gy);
            ctx.lineTo(sr.x + sr.w, gy);
          }
          ctx.stroke();
          ctx.restore();
        }
        if (!userGridActive) return;
      }

      if (!userGridActive) return;

      const step = gridConfig.step;
      const major = gridConfig.majorEvery;
      const [gr, gg, gb] = hexToRgba(
        normalizeHexColor(gridConfig.color, '#FFFFFF'),
        255,
      );
      const minorAlpha = Math.max(0.08, Math.min(0.85, gridConfig.opacity / 100));
      const majorAlpha = Math.min(0.94, minorAlpha * 1.65 + 0.14);
      const cellPxX = sr.w / Math.max(1, logicalBuffer.width);
      const cellPxY = sr.h / Math.max(1, logicalBuffer.height);

      // Draw minor grid lines strictly aligned to device-pixel boundaries (1 device px)
      const minSpacingPx = step === 1 ? 3 : 4;
      if (step * cellPxX >= minSpacingPx && step * cellPxY >= minSpacingPx) {
        ctx.save();
        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${minorAlpha.toFixed(3)})`;
        ctx.lineWidth = dev1px;
        ctx.beginPath();
        for (let c = 0; c <= logicalBuffer.width; c += step) {
          if (major > 0 && c % major === 0 && c > 0 && c < logicalBuffer.width) {
            continue;
          }
          const gx = snapLine(sr.x + c * cellPxX);
          ctx.moveTo(gx, sr.y);
          ctx.lineTo(gx, sr.y + sr.h);
        }
        for (let r = 0; r <= logicalBuffer.height; r += step) {
          if (major > 0 && r % major === 0 && r > 0 && r < logicalBuffer.height) {
            continue;
          }
          const gy = snapLine(sr.y + r * cellPxY);
          ctx.moveTo(sr.x, gy);
          ctx.lineTo(sr.x + sr.w, gy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw major subdivision lines (8px / 16px) slightly stronger for tile/sprite alignment
      if (major > 0 && major * cellPxX >= 6 && major * cellPxY >= 6) {
        ctx.save();
        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${majorAlpha.toFixed(3)})`;
        ctx.lineWidth = dev1px;
        ctx.beginPath();
        for (let c = major; c < logicalBuffer.width; c += major) {
          const gx = snapLine(sr.x + c * cellPxX);
          ctx.moveTo(gx, sr.y);
          ctx.lineTo(gx, sr.y + sr.h);
        }
        for (let r = major; r < logicalBuffer.height; r += major) {
          const gy = snapLine(sr.y + r * cellPxY);
          ctx.moveTo(sr.x, gy);
          ctx.lineTo(sr.x + sr.w, gy);
        }
        ctx.stroke();
        ctx.restore();
      }
    };

    // Clip main viewport area inside rulers when coordinate rulers are visible
    ctx.save();
    ctx.beginPath();
    ctx.rect(m.viewLeft, m.viewTop, m.viewW, m.viewH);
    ctx.clip();

    ctx.imageSmoothingEnabled = false;

    const effectiveGrid =
      gridConfig.enabled || (gridConfig.autoShowAboveZoom && m.effZoom >= 4);

    const drawDiagnosticLayers = (targetRect: {
      x: number;
      y: number;
      w: number;
      h: number;
    }) => {
      const cellW = targetRect.w / Math.max(1, logicalBuffer.width);
      const cellH = targetRect.h / Math.max(1, logicalBuffer.height);

      // Layer 3: Modified pixels (exact real diff against original projected on grid)
      const showModLayer =
        viewMode === 'modifiedMap' ||
        Boolean(diagnosticOverlays?.showModifiedPixels && viewMode !== 'original');
      if (showModLayer && modifiedMask) {
        ctx.fillStyle = TOKENS.canvasModifiedFill;
        ctx.strokeStyle = TOKENS.accent;
        ctx.lineWidth = dev1px;
        for (let y = 0; y < logicalBuffer.height; y++) {
          for (let x = 0; x < logicalBuffer.width; x++) {
            if (modifiedMask[y * logicalBuffer.width + x]) {
              const px = snapRect(
                targetRect.x + x * cellW,
                targetRect.y + y * cellH,
                cellW,
                cellH,
              );
              ctx.fillRect(px.x, px.y, px.w, px.h);
              if (cellW >= 5 && cellH >= 5) {
                ctx.strokeRect(
                  snapLine(px.x),
                  snapLine(px.y),
                  Math.max(dev1px, px.w - dev1px),
                  Math.max(dev1px, px.h - dev1px),
                );
              }
            }
          }
        }
      }

      // Layer 1: Suspicious pixels (muted amber #CFA054 — heuristic lower-confidence candidates)
      if (
        diagnosticOverlays?.showSuspicious &&
        suspiciousMask &&
        viewMode !== 'original'
      ) {
        ctx.save();
        ctx.fillStyle = 'rgba(207, 160, 84, 0.22)';
        ctx.strokeStyle = TOKENS.semanticWarn;
        ctx.lineWidth = dev1px;
        for (let y = 0; y < logicalBuffer.height; y++) {
          for (let x = 0; x < logicalBuffer.width; x++) {
            if (suspiciousMask[y * logicalBuffer.width + x]) {
              const px = snapRect(
                targetRect.x + x * cellW,
                targetRect.y + y * cellH,
                cellW,
                cellH,
              );
              ctx.fillRect(px.x, px.y, px.w, px.h);
              if (cellW >= 4 && cellH >= 4) {
                ctx.strokeRect(
                  snapLine(px.x),
                  snapLine(px.y),
                  Math.max(dev1px, px.w - dev1px),
                  Math.max(dev1px, px.h - dev1px),
                );
                const dotSize = Math.max(
                  1.5,
                  Math.min(3, Math.min(px.w, px.h) * 0.25),
                );
                ctx.fillStyle = TOKENS.semanticWarn;
                ctx.fillRect(
                  px.x + (px.w - dotSize) * 0.5,
                  px.y + (px.h - dotSize) * 0.5,
                  dotSize,
                  dotSize,
                );
                ctx.fillStyle = 'rgba(207, 160, 84, 0.22)';
              }
            }
          }
        }
        ctx.restore();
      }

      // Layer 2: Detected structural defects (higher-confidence ArtifactDetector items)
      const showDefectLayer =
        viewMode === 'defectMap' ||
        Boolean(diagnosticOverlays?.showDetectedDefects && viewMode !== 'original');
      if (showDefectLayer) {
        const hiddenCats = new Set(diagnosticOverlays?.hiddenCategories ?? []);
        for (const def of defects) {
          if (def.status === 'ignored') continue;
          if (hiddenCats.has(def.kind)) continue;
          const color =
            def.kind === 'isolated' || def.kind === 'jpegNoise'
              ? TOKENS.semanticError
              : def.kind === 'halo'
                ? TOKENS.semanticWarn
                : def.kind === 'brokenOutline'
                  ? TOKENS.semanticOutline
                  : TOKENS.semanticAlpha;
          const px = snapRect(
            targetRect.x + def.x * cellW,
            targetRect.y + def.y * cellH,
            cellW,
            cellH,
          );
          ctx.fillStyle = color + (def.status === 'accepted' ? '32' : '58');
          ctx.fillRect(px.x, px.y, px.w, px.h);
          ctx.strokeStyle =
            def.id === selectedDefectId ? TOKENS.textPrimary : color;
          ctx.lineWidth =
            def.id === selectedDefectId ? 2 : Math.max(1.25, dev1px);
          ctx.strokeRect(
            snapLine(px.x),
            snapLine(px.y),
            Math.max(dev1px, px.w - dev1px),
            Math.max(dev1px, px.h - dev1px),
          );
        }
      }

      // Crisp high-contrast Locator Reticle for clicked/selected defect
      const locatedDefect = selectedDefectId
        ? defects.find((d) => d.id === selectedDefectId && d.status !== 'ignored')
        : null;
      const reticleCoord =
        locatedDefect && showDefectLayer
          ? {x: locatedDefect.x, y: locatedDefect.y}
          : locateTarget && viewMode !== 'original'
            ? {x: locateTarget.x, y: locateTarget.y}
            : null;
      if (reticleCoord) {
        const px = snapRect(
          targetRect.x + reticleCoord.x * cellW,
          targetRect.y + reticleCoord.y * cellH,
          cellW,
          cellH,
        );
        const cx = snapLine(px.x + px.w * 0.5);
        const cy = snapLine(px.y + px.h * 0.5);
        const pad = Math.max(4, Math.min(10, Math.max(px.w, px.h) * 0.35));
        const arm = Math.max(8, Math.min(18, Math.max(px.w, px.h) * 0.8));

        ctx.save();
        ctx.strokeStyle = TOKENS.bgCanvas;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(px.x - 1, px.y - 1, px.w + 2, px.h + 2);
        ctx.beginPath();
        ctx.moveTo(px.x - pad - arm, cy);
        ctx.lineTo(px.x - pad, cy);
        ctx.moveTo(px.x + px.w + pad, cy);
        ctx.lineTo(px.x + px.w + pad + arm, cy);
        ctx.moveTo(cx, px.y - pad - arm);
        ctx.lineTo(cx, px.y - pad);
        ctx.moveTo(cx, px.y + px.h + pad);
        ctx.lineTo(cx, px.y + px.h + pad + arm);
        ctx.stroke();

        ctx.strokeStyle = TOKENS.textPrimary;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px.x - 1, px.y - 1, px.w + 2, px.h + 2);
        ctx.strokeStyle = TOKENS.accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px.x - pad - arm, cy);
        ctx.lineTo(px.x - pad, cy);
        ctx.moveTo(px.x + px.w + pad, cy);
        ctx.lineTo(px.x + px.w + pad + arm, cy);
        ctx.moveTo(cx, px.y - pad - arm);
        ctx.lineTo(cx, px.y - pad);
        ctx.moveTo(cx, px.y + px.h + pad);
        ctx.lineTo(cx, px.y + px.h + pad + arm);
        ctx.stroke();
        ctx.restore();
      }
    };

    if (viewMode === 'sideBySide') {
      const leftRect = snapRect(m.leftOx, m.leftOy, m.drawW, m.drawH);
      const rightRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);

      // Left pane: Original (unified logical coordinate space)
      ctx.save();
      ctx.beginPath();
      ctx.rect(m.leftPaneX, m.viewTop, m.halfW, m.viewH);
      ctx.clip();
      drawBackdropRect(leftRect.x, leftRect.y, leftRect.w, leftRect.h);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sourceCanvas,
        leftRect.x,
        leftRect.y,
        leftRect.w,
        leftRect.h,
      );
      if (effectiveGrid) {
        drawGridLines(leftRect.x, leftRect.y, leftRect.w, leftRect.h);
      }
      ctx.restore();

      // Right pane: Restored
      ctx.save();
      ctx.beginPath();
      ctx.rect(m.rightPaneX, m.viewTop, m.halfW, m.viewH);
      ctx.clip();
      drawBackdropRect(rightRect.x, rightRect.y, rightRect.w, rightRect.h);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        logicalCanvas,
        rightRect.x,
        rightRect.y,
        rightRect.w,
        rightRect.h,
      );
      drawDiagnosticLayers(rightRect);
      if (effectiveGrid) {
        drawGridLines(rightRect.x, rightRect.y, rightRect.w, rightRect.h);
      }
      ctx.restore();

      // Synchronized Mirror Crosshair Reticle in Side-by-Side Mode
      const hovMirror = hoverLogicalRef.current;
      if (hovMirror && !panDragRef.current.active) {
        const drawMirrorReticle = (
          paneClipX: number,
          paneClipW: number,
          paneRect: {x: number; y: number; w: number; h: number},
          accentColor: string,
        ) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(paneClipX, m.viewTop, paneClipW, m.viewH);
          ctx.clip();
          const pxW = paneRect.w / Math.max(1, logicalBuffer.width);
          const pxH = paneRect.h / Math.max(1, logicalBuffer.height);
          const rx = snapPos(paneRect.x + hovMirror.x * pxW);
          const ry = snapPos(paneRect.y + hovMirror.y * pxH);
          const rw = Math.max(1, snapPos(pxW));
          const rh = Math.max(1, snapPos(pxH));
          const cx = snapLine(rx + rw * 0.5);
          const cy = snapLine(ry + rh * 0.5);
          ctx.strokeStyle = TOKENS.canvasCrosshairGuide;
          ctx.lineWidth = dev1px;
          ctx.beginPath();
          ctx.moveTo(paneRect.x, cy);
          ctx.lineTo(paneRect.x + paneRect.w, cy);
          ctx.moveTo(cx, paneRect.y);
          ctx.lineTo(cx, paneRect.y + paneRect.h);
          ctx.stroke();
          ctx.strokeStyle = TOKENS.bgCanvas;
          ctx.lineWidth = 3;
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.restore();
        };
        drawMirrorReticle(
          m.leftPaneX,
          m.halfW,
          leftRect,
          hoverSideBySideLeft ? TOKENS.accent : TOKENS.semanticWarn,
        );
        drawMirrorReticle(
          m.rightPaneX,
          m.halfW,
          rightRect,
          hoverSideBySideLeft ? TOKENS.semanticWarn : TOKENS.accent,
        );
      }

      // Crisp Pane Divider & Micro-Headers
      const divX = snapLine(m.leftPaneX + m.halfW + m.gap * 0.5);
      ctx.strokeStyle = TOKENS.borderSubtle;
      ctx.lineWidth = dev1px;
      ctx.beginPath();
      ctx.moveTo(divX, m.viewTop);
      ctx.lineTo(divX, m.viewTop + m.viewH);
      ctx.stroke();

      const headerY = m.viewTop + 8;
      const leftHeaderX = m.leftPaneX + 8;
      const rightHeaderX = m.rightPaneX + 8;

      ctx.fillStyle = TOKENS.bgPanel;
      ctx.strokeStyle = TOKENS.borderSubtle;
      ctx.lineWidth = 1;
      ctx.fillRect(leftHeaderX, headerY, 76, 22);
      ctx.strokeRect(leftHeaderX + 0.5, headerY + 0.5, 75, 21);
      ctx.fillRect(rightHeaderX, headerY, 92, 22);
      ctx.strokeRect(rightHeaderX + 0.5, headerY + 0.5, 91, 21);

      ctx.font = `600 11px ${TOKENS.fontMono}`;
      ctx.fillStyle = TOKENS.textSecondary;
      ctx.fillText(t('canvas.original'), leftHeaderX + 10, headerY + 15);
      ctx.fillStyle = TOKENS.textPrimary;
      ctx.fillText(t('canvas.restored'), rightHeaderX + 10, headerY + 15);
    } else if (viewMode === 'slider') {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      drawBackdropRect(mainRect.x, mainRect.y, mainRect.w, mainRect.h);
      const splitX = snapPos(mainRect.x + mainRect.w * splitPos);

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        mainRect.x,
        mainRect.y,
        Math.max(0, splitX - mainRect.x),
        mainRect.h,
      );
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sourceCanvas,
        mainRect.x,
        mainRect.y,
        mainRect.w,
        mainRect.h,
      );
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        splitX,
        mainRect.y,
        Math.max(0, mainRect.x + mainRect.w - splitX),
        mainRect.h,
      );
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        logicalCanvas,
        mainRect.x,
        mainRect.y,
        mainRect.w,
        mainRect.h,
      );
      drawDiagnosticLayers(mainRect);
      ctx.restore();

      if (effectiveGrid) {
        drawGridLines(mainRect.x, mainRect.y, mainRect.w, mainRect.h);
      }
    } else {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      if (isTileRenderActive) {
        drawBackdropRect(
          mainRect.x - mainRect.w,
          mainRect.y - mainRect.h,
          mainRect.w * 3,
          mainRect.h * 3,
        );
        ctx.imageSmoothingEnabled = false;
        for (let ty = -1; ty <= 1; ty++) {
          for (let tx = -1; tx <= 1; tx++) {
            const tileR = snapRect(
              mainRect.x + tx * mainRect.w,
              mainRect.y + ty * mainRect.h,
              mainRect.w,
              mainRect.h,
            );
            ctx.drawImage(logicalCanvas, tileR.x, tileR.y, tileR.w, tileR.h);
          }
        }
        ctx.save();
        ctx.strokeStyle = TOKENS.canvasTileDash;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(
          snapLine(mainRect.x),
          snapLine(mainRect.y),
          mainRect.w,
          mainRect.h,
        );
        ctx.restore();
      } else {
        drawBackdropRect(mainRect.x, mainRect.y, mainRect.w, mainRect.h);
        ctx.imageSmoothingEnabled = false;

        if (viewMode === 'original' || isCroppingSourceView) {
          ctx.drawImage(
            sourceCanvas,
            mainRect.x,
            mainRect.y,
            mainRect.w,
            mainRect.h,
          );
        } else if (viewMode === 'overlay') {
          ctx.drawImage(
            sourceCanvas,
            mainRect.x,
            mainRect.y,
            mainRect.w,
            mainRect.h,
          );
          ctx.save();
          ctx.globalAlpha = overlayOpacity;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(
            logicalCanvas,
            mainRect.x,
            mainRect.y,
            mainRect.w,
            mainRect.h,
          );
          ctx.restore();
        } else if (viewMode === 'diffMap' && diffCanvas) {
          ctx.drawImage(
            diffCanvas,
            mainRect.x,
            mainRect.y,
            mainRect.w,
            mainRect.h,
          );
        } else {
          ctx.drawImage(
            logicalCanvas,
            mainRect.x,
            mainRect.y,
            mainRect.w,
            mainRect.h,
          );
        }
      }

      drawDiagnosticLayers(mainRect);

      if (effectiveGrid || viewMode === 'gridOverlay') {
        drawGridLines(mainRect.x, mainRect.y, mainRect.w, mainRect.h);
      }
    }

    // Live Spritesheet Cell Grid Preview Overlay (aligned to sourceImage coordinates — strictly visual, never exported)
    if (isSpritesheetPreviewActive && computedSheetCells && spritesheetConfig) {
      const targetRect =
        viewMode === 'sideBySide'
          ? snapRect(m.leftOx, m.leftOy, m.drawW, m.drawH)
          : snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const sx = targetRect.w / Math.max(1, sourceBuffer.width);
      const sy = targetRect.h / Math.max(1, sourceBuffer.height);
      const excludedSet = new Set(spritesheetConfig.excludedCells ?? []);

      ctx.save();
      if (viewMode === 'sideBySide') {
        ctx.beginPath();
        ctx.rect(m.leftPaneX, m.viewTop, m.halfW, m.viewH);
        ctx.clip();
      }

      // Dim margins / gutters outside included cells subtly
      ctx.fillStyle = 'rgba(19, 21, 24, 0.36)';
      ctx.beginPath();
      ctx.rect(targetRect.x, targetRect.y, targetRect.w, targetRect.h);
      for (const cell of computedSheetCells.cells) {
        if (excludedSet.has(cell.index)) continue;
        const cx = snapPos(targetRect.x + cell.x * sx);
        const cy = snapPos(targetRect.y + cell.y * sy);
        const cw = Math.max(1, snapPos(cell.w * sx));
        const ch = Math.max(1, snapPos(cell.h * sy));
        ctx.rect(cx, cy, cw, ch);
      }
      ctx.fill('evenodd');

      // Draw each cell frame & crisp index tag
      for (const cell of computedSheetCells.cells) {
        const isExcluded = excludedSet.has(cell.index);
        const cx = snapPos(targetRect.x + cell.x * sx);
        const cy = snapPos(targetRect.y + cell.y * sy);
        const cw = Math.max(1, snapPos(cell.w * sx));
        const ch = Math.max(1, snapPos(cell.h * sy));

        if (isExcluded) {
          ctx.fillStyle = 'rgba(19, 21, 24, 0.45)';
          ctx.fillRect(cx, cy, cw, ch);
          ctx.strokeStyle = 'rgba(147, 153, 163, 0.55)';
          ctx.lineWidth = dev1px;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(
            snapLine(cx),
            snapLine(cy),
            Math.max(dev1px, cw - dev1px),
            Math.max(dev1px, ch - dev1px),
          );
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = TOKENS.bgCanvas;
          ctx.lineWidth = Math.max(2, dev1px * 2);
          ctx.strokeRect(
            snapLine(cx),
            snapLine(cy),
            Math.max(dev1px, cw - dev1px),
            Math.max(dev1px, ch - dev1px),
          );
          ctx.strokeStyle = TOKENS.accent;
          ctx.lineWidth = dev1px;
          ctx.setLineDash([4, 2]);
          ctx.strokeRect(
            snapLine(cx),
            snapLine(cy),
            Math.max(dev1px, cw - dev1px),
            Math.max(dev1px, ch - dev1px),
          );
          ctx.setLineDash([]);
        }

        // Tiny monospace index label in top-left corner of cell
        if (cw >= 16 && ch >= 14) {
          const label = String(cell.index + 1);
          ctx.font = `600 9px ${TOKENS.fontMono}`;
          const tw = Math.ceil(ctx.measureText(label).width) + 6;
          const th = 12;
          if (tw + 2 <= cw && th + 2 <= ch) {
            ctx.fillStyle = isExcluded ? TOKENS.bgBase : TOKENS.bgPanel;
            ctx.fillRect(cx + 1, cy + 1, tw, th);
            ctx.fillStyle = isExcluded ? TOKENS.textMuted : TOKENS.textPrimary;
            ctx.textBaseline = 'top';
            ctx.fillText(label, cx + 4, cy + 2);
          }
        }
      }
      ctx.restore();
    }

    // Protection mask visual tint (snapped to logical pixel grid)
    if (protectMask && viewMode !== 'original') {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const cellW = mainRect.w / Math.max(1, logicalBuffer.width);
      const cellH = mainRect.h / Math.max(1, logicalBuffer.height);
      ctx.fillStyle = TOKENS.canvasProtectFill;
      for (let y = 0; y < logicalBuffer.height; y++) {
        for (let x = 0; x < logicalBuffer.width; x++) {
          if (protectMask[y * logicalBuffer.width + x]) {
            const px = snapRect(
              mainRect.x + x * cellW,
              mainRect.y + y * cellH,
              cellW,
              cellH,
            );
            ctx.fillRect(px.x, px.y, px.w, px.h);
          }
        }
      }
    }

    // Selection mask highlight
    if (selectionMask && viewMode !== 'original') {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const cellW = mainRect.w / Math.max(1, logicalBuffer.width);
      const cellH = mainRect.h / Math.max(1, logicalBuffer.height);
      ctx.fillStyle = TOKENS.canvasSelectionFill;
      for (let y = 0; y < logicalBuffer.height; y++) {
        for (let x = 0; x < logicalBuffer.width; x++) {
          if (selectionMask[y * logicalBuffer.width + x]) {
            const px = snapRect(
              mainRect.x + x * cellW,
              mainRect.y + y * cellH,
              cellW,
              cellH,
            );
            ctx.fillRect(px.x, px.y, px.w, px.h);
          }
        }
      }
    }

    // Live drag preview for SelectRect / Line / Rect / Ellipse
    const dt = dragToolRef.current;
    if (
      dt.active &&
      ['selectRect', 'line', 'rect', 'ellipse'].includes(activeTool)
    ) {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const cellW = mainRect.w / Math.max(1, logicalBuffer.width);
      const cellH = mainRect.h / Math.max(1, logicalBuffer.height);
      const minX = Math.min(dt.startX, dt.curX);
      const maxX = Math.max(dt.startX, dt.curX);
      const minY = Math.min(dt.startY, dt.curY);
      const maxY = Math.max(dt.startY, dt.curY);
      ctx.save();
      ctx.strokeStyle = TOKENS.accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      if (activeTool === 'line') {
        ctx.beginPath();
        ctx.moveTo(
          mainRect.x + (dt.startX + 0.5) * cellW,
          mainRect.y + (dt.startY + 0.5) * cellH,
        );
        ctx.lineTo(
          mainRect.x + (dt.curX + 0.5) * cellW,
          mainRect.y + (dt.curY + 0.5) * cellH,
        );
        ctx.stroke();
      } else {
        ctx.strokeRect(
          snapPos(mainRect.x + minX * cellW),
          snapPos(mainRect.y + minY * cellH),
          snapPos((maxX - minX + 1) * cellW),
          snapPos((maxY - minY + 1) * cellH),
        );
      }
      ctx.restore();
    }

    // Interactive Studio Crop Overlay (centralized TOKENS)
    if (isCropInteractive && m.drawW > 0 && m.drawH > 0) {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const cScaleX = mainRect.w / Math.max(1, cropTargetW);
      const cScaleY = mainRect.h / Math.max(1, cropTargetH);
      const activeCrop = liveCropRectRef.current;

      if (activeCrop) {
        const rx = snapPos(mainRect.x + activeCrop.x * cScaleX);
        const ry = snapPos(mainRect.y + activeCrop.y * cScaleY);
        const rw = Math.max(1, snapPos(activeCrop.w * cScaleX));
        const rh = Math.max(1, snapPos(activeCrop.h * cScaleY));

        ctx.save();
        ctx.fillStyle = TOKENS.canvasCropScrim;
        ctx.beginPath();
        ctx.rect(m.viewLeft, m.viewTop, m.viewW, m.viewH);
        ctx.rect(rx, ry, rw, rh);
        ctx.fill('evenodd');
        ctx.restore();
      }

      const matchingRegions = savedCropRegions.filter(
        (reg) => reg.target === cropTarget,
      );
      if (matchingRegions.length > 0) {
        ctx.save();
        matchingRegions.forEach((reg, idx) => {
          const sx = snapPos(mainRect.x + reg.rect.x * cScaleX);
          const sy = snapPos(mainRect.y + reg.rect.y * cScaleY);
          const sw = Math.max(1, snapPos(reg.rect.w * cScaleX));
          const sh = Math.max(1, snapPos(reg.rect.h * cScaleY));
          ctx.fillStyle = TOKENS.accentMuted;
          ctx.fillRect(sx, sy, sw, sh);
          ctx.strokeStyle = TOKENS.accent;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(sx + 0.5, sy + 0.5, sw, sh);
          ctx.setLineDash([]);

          const tag = `#${idx + 1}`;
          ctx.font = `600 10px ${TOKENS.fontMono}`;
          const tw = Math.ceil(ctx.measureText(tag).width) + 10;
          const th = 16;
          const tx = Math.max(
            m.viewLeft + 4,
            Math.min(cssW - tw - 4, sx + 2),
          );
          const ty = Math.max(
            m.viewTop + 4,
            Math.min(cssH - th - 4, sy + 2),
          );
          ctx.fillStyle = TOKENS.bgPanel;
          ctx.fillRect(tx, ty, tw, th);
          ctx.strokeStyle = TOKENS.borderSubtle;
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
          ctx.fillStyle = TOKENS.textPrimary;
          ctx.fillText(tag, tx + 5, ty + 11.5);
        });
        ctx.restore();
      }

      if (activeCrop) {
        const rx = snapPos(mainRect.x + activeCrop.x * cScaleX);
        const ry = snapPos(mainRect.y + activeCrop.y * cScaleY);
        const rw = Math.max(1, snapPos(activeCrop.w * cScaleX));
        const rh = Math.max(1, snapPos(activeCrop.h * cScaleY));

        ctx.save();

        if (rw >= 36 && rh >= 36) {
          ctx.strokeStyle = TOKENS.canvasCropGuide;
          ctx.lineWidth = dev1px;
          ctx.beginPath();
          ctx.moveTo(snapLine(rx + rw / 3), ry);
          ctx.lineTo(snapLine(rx + rw / 3), ry + rh);
          ctx.moveTo(snapLine(rx + (rw * 2) / 3), ry);
          ctx.lineTo(snapLine(rx + (rw * 2) / 3), ry + rh);
          ctx.moveTo(rx, snapLine(ry + rh / 3));
          ctx.lineTo(rx + rw, snapLine(ry + rh / 3));
          ctx.moveTo(rx, snapLine(ry + (rh * 2) / 3));
          ctx.lineTo(rx + rw, snapLine(ry + (rh * 2) / 3));
          ctx.stroke();

          const cx = snapLine(rx + rw * 0.5);
          const cy = snapLine(ry + rh * 0.5);
          ctx.strokeStyle = TOKENS.accent;
          ctx.beginPath();
          ctx.moveTo(cx - 6, cy);
          ctx.lineTo(cx + 6, cy);
          ctx.moveTo(cx, cy - 6);
          ctx.lineTo(cx, cy + 6);
          ctx.stroke();
        }

        ctx.strokeStyle = TOKENS.bgCanvas;
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.strokeStyle = TOKENS.accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx, ry, rw, rh);

        const arm = Math.max(4, Math.min(14, rw * 0.28, rh * 0.28));
        ctx.strokeStyle = TOKENS.textPrimary;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry + arm);
        ctx.lineTo(rx, ry);
        ctx.lineTo(rx + arm, ry);
        ctx.moveTo(rx + rw - arm, ry);
        ctx.lineTo(rx + rw, ry);
        ctx.lineTo(rx + rw, ry + arm);
        ctx.moveTo(rx + rw, ry + rh - arm);
        ctx.lineTo(rx + rw, ry + rh);
        ctx.lineTo(rx + rw - arm, ry + rh);
        ctx.moveTo(rx + arm, ry + rh);
        ctx.lineTo(rx, ry + rh);
        ctx.lineTo(rx, ry + rh - arm);
        ctx.stroke();

        const handleCoords: Array<{
          id: CropHandle;
          x: number;
          y: number;
          kind: 'corner' | 'h' | 'v';
        }> = [
          {id: 'nw', x: rx, y: ry, kind: 'corner'},
          {id: 'n', x: rx + rw * 0.5, y: ry, kind: 'h'},
          {id: 'ne', x: rx + rw, y: ry, kind: 'corner'},
          {id: 'e', x: rx + rw, y: ry + rh * 0.5, kind: 'v'},
          {id: 'se', x: rx + rw, y: ry + rh, kind: 'corner'},
          {id: 's', x: rx + rw * 0.5, y: ry + rh, kind: 'h'},
          {id: 'sw', x: rx, y: ry + rh, kind: 'corner'},
          {id: 'w', x: rx, y: ry + rh * 0.5, kind: 'v'},
        ];
        const activeZone = cropDragRef.current.active
          ? cropDragRef.current.mode
          : hoveredCropZone;
        for (const h of handleCoords) {
          const isLit = activeZone === h.id;
          const hw =
            h.kind === 'corner'
              ? isLit
                ? 12
                : 10
              : h.kind === 'h'
                ? isLit
                  ? 24
                  : 20
                : isLit
                  ? 8
                  : 6;
          const hh =
            h.kind === 'corner'
              ? isLit
                ? 12
                : 10
              : h.kind === 'v'
                ? isLit
                  ? 24
                  : 20
                : isLit
                  ? 8
                  : 6;
          ctx.fillStyle = isLit ? TOKENS.accent : TOKENS.canvasCropHandleFill;
          ctx.strokeStyle = TOKENS.canvasCropHandleStroke;
          ctx.lineWidth = 1.5;
          ctx.fillRect(h.x - hw * 0.5, h.y - hh * 0.5, hw, hh);
          ctx.strokeRect(h.x - hw * 0.5, h.y - hh * 0.5, hw, hh);
        }

        const ratioSuffix =
          cropDragRef.current.active && cropDragRef.current.shiftHeld
            ? ' · 1:1'
            : '';
        const pillText = `${activeCrop.w} × ${activeCrop.h} px · ${activeCrop.x}, ${activeCrop.y}${ratioSuffix}`;
        ctx.font = `600 11px ${TOKENS.fontMono}`;
        const pillTextW = Math.ceil(ctx.measureText(pillText).width);
        const pillW = pillTextW + 16;
        const pillH = 22;
        const pillX = Math.max(
          m.viewLeft + 8,
          Math.min(cssW - pillW - 8, rx + rw * 0.5 - pillW * 0.5),
        );
        let pillY = ry - pillH - 10;
        if (pillY < m.viewTop + 34) {
          pillY = ry + rh + 10;
          if (pillY + pillH > cssH - 46) {
            pillY = Math.max(
              m.viewTop + 8,
              Math.min(cssH - pillH - 46, ry + 8),
            );
          }
        }
        ctx.fillStyle = TOKENS.bgPanel;
        const pr = 3;
        ctx.beginPath();
        ctx.moveTo(pillX + pr, pillY);
        ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, pr);
        ctx.arcTo(
          pillX + pillW,
          pillY + pillH,
          pillX,
          pillY + pillH,
          pr,
        );
        ctx.arcTo(pillX, pillY + pillH, pillX, pillY, pr);
        ctx.arcTo(pillX, pillY, pillX + pillW, pillY, pr);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = TOKENS.borderSubtle;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = TOKENS.textPrimary;
        ctx.fillText(pillText, pillX + 8, pillY + 14.5);

        ctx.restore();
      }
    }

    // High-contrast pixel / brush cursor preview
    const hov = hoverLogicalRef.current;
    if (
      hov &&
      viewMode !== 'sideBySide' &&
      !isCropInteractive &&
      activeTool !== 'pan' &&
      activeTool !== 'zoom' &&
      (!isReadOnlyMode || pickingBgColor) &&
      !spaceHeld &&
      !panDragRef.current.active &&
      !draggingSplitRef.current
    ) {
      const mainRect = snapRect(m.ox, m.oy, m.drawW, m.drawH);
      const cellW = mainRect.w / Math.max(1, logicalBuffer.width);
      const cellH = mainRect.h / Math.max(1, logicalBuffer.height);
      const isBrushTool =
        !pickingBgColor &&
        !isAltEyedropperActive &&
        (activeTool === 'pencil' ||
          activeTool === 'eraser' ||
          activeTool === 'protectMask');
      const size = isBrushTool ? brushSize : 1;
      const offset = size === 3 ? -1 : 0;
      const hx = snapPos(mainRect.x + (hov.x + offset) * cellW);
      const hy = snapPos(mainRect.y + (hov.y + offset) * cellH);
      const bw = Math.max(1, snapPos(cellW * size));
      const bh = Math.max(1, snapPos(cellH * size));
      ctx.strokeStyle = TOKENS.bgCanvas;
      ctx.lineWidth = 3;
      ctx.strokeRect(hx, hy, bw, bh);
      ctx.strokeStyle =
        pickingBgColor || isAltEyedropperActive
          ? TOKENS.semanticWarn
          : activeTool === 'protectMask'
            ? TOKENS.canvasProtectStroke
            : TOKENS.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hx, hy, bw, bh);
    }

    // End viewport clip
    ctx.restore();

    // ================= OPTIONAL COORDINATE RULERS (Top 20px + Left 26px) =================
    if (showRulers) {
      const {major, minor} = chooseRulerIntervals(m.effZoom);
      const cellPxX = m.drawW / Math.max(1, logicalBuffer.width);
      const cellPxY = m.drawH / Math.max(1, logicalBuffer.height);

      // 1. Top Ruler Strip (height = 20px)
      ctx.save();
      ctx.fillStyle = TOKENS.bgBase;
      ctx.fillRect(m.viewLeft, 0, cssW - m.viewLeft, RULER_TOP_H);

      const drawHorizontalRulerSegment = (
        segLeft: number,
        segWidth: number,
        originX: number,
      ) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(segLeft, 0, segWidth, RULER_TOP_H);
        ctx.clip();

        const startUnit = Math.floor((segLeft - originX) / cellPxX) - major;
        const endUnit =
          Math.ceil((segLeft + segWidth - originX) / cellPxX) + major;

        // Minor ticks
        if (minor > 0) {
          const firstMinor = Math.floor(startUnit / minor) * minor;
          ctx.strokeStyle = TOKENS.borderSubtle;
          ctx.lineWidth = dev1px;
          ctx.beginPath();
          for (let u = firstMinor; u <= endUnit; u += minor) {
            if (u % major === 0) continue;
            const tx = snapLine(originX + u * cellPxX);
            if (tx < segLeft || tx > segLeft + segWidth) continue;
            ctx.moveTo(tx, RULER_TOP_H - 4);
            ctx.lineTo(tx, RULER_TOP_H);
          }
          ctx.stroke();
        }

        // Major ticks + labels
        const firstMajor = Math.floor(startUnit / major) * major;
        ctx.strokeStyle = TOKENS.borderStrong;
        ctx.lineWidth = dev1px;
        ctx.font = `500 10px ${TOKENS.fontMono}`;
        ctx.fillStyle = TOKENS.textSecondary;
        ctx.textBaseline = 'top';
        ctx.beginPath();
        for (let u = firstMajor; u <= endUnit; u += major) {
          const tx = snapLine(originX + u * cellPxX);
          if (tx < segLeft - 36 || tx > segLeft + segWidth + 36) continue;
          ctx.moveTo(tx, RULER_TOP_H - 8);
          ctx.lineTo(tx, RULER_TOP_H);
          ctx.fillText(String(u), tx + 3, 2);
        }
        ctx.stroke();

        // Live 1px --accent hovered pixel X marker
        if (hov) {
          const markerX = snapLine(originX + (hov.x + 0.5) * cellPxX);
          if (markerX >= segLeft && markerX <= segLeft + segWidth) {
            ctx.strokeStyle = TOKENS.accent;
            ctx.lineWidth = dev1px;
            ctx.beginPath();
            ctx.moveTo(markerX, 0);
            ctx.lineTo(markerX, RULER_TOP_H);
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      if (viewMode === 'sideBySide') {
        drawHorizontalRulerSegment(m.leftPaneX, m.halfW, m.leftOx);
        drawHorizontalRulerSegment(m.rightPaneX, m.halfW, m.ox);
        const divX = snapLine(m.leftPaneX + m.halfW + m.gap * 0.5);
        ctx.strokeStyle = TOKENS.borderSubtle;
        ctx.lineWidth = dev1px;
        ctx.beginPath();
        ctx.moveTo(divX, 0);
        ctx.lineTo(divX, RULER_TOP_H);
        ctx.stroke();
      } else {
        drawHorizontalRulerSegment(m.viewLeft, m.viewW, m.ox);
      }

      // Bottom inner edge of top ruler
      ctx.strokeStyle = TOKENS.borderSubtle;
      ctx.lineWidth = dev1px;
      ctx.beginPath();
      ctx.moveTo(m.viewLeft, snapLine(RULER_TOP_H - dev1px));
      ctx.lineTo(cssW, snapLine(RULER_TOP_H - dev1px));
      ctx.stroke();
      ctx.restore();

      // 2. Left Ruler Strip (width = 26px)
      ctx.save();
      ctx.fillStyle = TOKENS.bgBase;
      ctx.fillRect(0, m.viewTop, RULER_LEFT_W, cssH - m.viewTop);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, m.viewTop, RULER_LEFT_W, cssH - m.viewTop);
      ctx.clip();

      const rulerOriginY =
        viewMode === 'sideBySide' && hoverSideBySideLeft ? m.leftOy : m.oy;
      const startY = Math.floor((m.viewTop - rulerOriginY) / cellPxY) - major;
      const endY = Math.ceil((cssH - rulerOriginY) / cellPxY) + major;

      if (minor > 0) {
        const firstMinorY = Math.floor(startY / minor) * minor;
        ctx.strokeStyle = TOKENS.borderSubtle;
        ctx.lineWidth = dev1px;
        ctx.beginPath();
        for (let u = firstMinorY; u <= endY; u += minor) {
          if (u % major === 0) continue;
          const ty = snapLine(rulerOriginY + u * cellPxY);
          if (ty < m.viewTop || ty > cssH) continue;
          ctx.moveTo(RULER_LEFT_W - 4, ty);
          ctx.lineTo(RULER_LEFT_W, ty);
        }
        ctx.stroke();
      }

      const firstMajorY = Math.floor(startY / major) * major;
      ctx.strokeStyle = TOKENS.borderStrong;
      ctx.lineWidth = dev1px;
      ctx.font = `500 10px ${TOKENS.fontMono}`;
      ctx.fillStyle = TOKENS.textSecondary;
      ctx.beginPath();
      for (let u = firstMajorY; u <= endY; u += major) {
        const ty = snapLine(rulerOriginY + u * cellPxY);
        if (ty < m.viewTop - 36 || ty > cssH + 36) continue;
        ctx.moveTo(RULER_LEFT_W - 8, ty);
        ctx.lineTo(RULER_LEFT_W, ty);

        ctx.save();
        ctx.translate(12, ty + 3);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(u), 0, 0);
        ctx.restore();
      }
      ctx.stroke();

      // Live 1px --accent hovered pixel Y marker
      if (hov) {
        const markerY = snapLine(rulerOriginY + (hov.y + 0.5) * cellPxY);
        if (markerY >= m.viewTop && markerY <= cssH) {
          ctx.strokeStyle = TOKENS.accent;
          ctx.lineWidth = dev1px;
          ctx.beginPath();
          ctx.moveTo(0, markerY);
          ctx.lineTo(RULER_LEFT_W, markerY);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Right inner edge of left ruler
      ctx.strokeStyle = TOKENS.borderSubtle;
      ctx.lineWidth = dev1px;
      ctx.beginPath();
      ctx.moveTo(snapLine(RULER_LEFT_W - dev1px), m.viewTop);
      ctx.lineTo(snapLine(RULER_LEFT_W - dev1px), cssH);
      ctx.stroke();
      ctx.restore();

      // 3. Top-Left Ruler Corner Backing
      ctx.fillStyle = TOKENS.bgBase;
      ctx.fillRect(0, 0, RULER_LEFT_W, RULER_TOP_H);
    }

    ctx.restore();
  }, [
    sourceCanvas,
    logicalCanvas,
    diffCanvas,
    sourceBuffer,
    logicalBuffer,
    modifiedMask,
    suspiciousMask,
    diagnosticOverlays,
    locateTarget,
    isSpritesheetPreviewActive,
    computedSheetCells,
    spritesheetConfig,
    defects,
    selectedDefectId,
    protectMask,
    selectionMask,
    viewMode,
    backdrop,
    customBackdropColor,
    checkerSize,
    gridConfig,
    showRulers,
    isTileRenderActive,
    gridOffsetX,
    gridOffsetY,
    overlayOpacity,
    activeTool,
    brushSize,
    pickingBgColor,
    isAltEyedropperActive,
    hoverSideBySideLeft,
    splitPos,
    spaceHeld,
    isReadOnlyMode,
    isCropInteractive,
    isCroppingSourceView,
    cropTarget,
    cropTargetW,
    cropTargetH,
    cropRect,
    savedCropRegions,
    hoveredCropZone,
    getStageMetrics,
    t,
  ]);

  const renderFrameRef = useRef(renderFrame);
  renderFrameRef.current = renderFrame;

  useEffect(() => {
    renderFrame();
  }, [renderFrame]);

  // Report live visible logical rectangle to the dockable NavigatorPanel (strictly gated against loops)
  useEffect(() => {
    const cb = onViewportRectChangeRef.current;
    if (!cb || viewportSize.width < 4 || viewportSize.height < 4) return;
    const m = getStageMetrics();
    if (!m || m.drawW <= 0 || m.drawH <= 0) return;

    const paneLeft = viewMode === 'sideBySide' ? m.rightPaneX : m.viewLeft;
    const paneWidth = viewMode === 'sideBySide' ? m.halfW : m.viewW;
    const paneTop = m.viewTop;
    const paneHeight = m.viewH;

    const imgW = Math.max(1, logicalBuffer.width);
    const imgH = Math.max(1, logicalBuffer.height);
    const scaleX = m.drawW / imgW;
    const scaleY = m.drawH / imgH;

    const nextRect: CanvasViewportRect = {
      x: (paneLeft - m.ox) / Math.max(0.0001, scaleX),
      y: (paneTop - m.oy) / Math.max(0.0001, scaleY),
      w: paneWidth / Math.max(0.0001, scaleX),
      h: paneHeight / Math.max(0.0001, scaleY),
      imgW,
      imgH,
      scaleX,
      scaleY,
    };

    const prev = lastViewportRectRef.current;
    if (
      prev &&
      Math.abs(prev.x - nextRect.x) < 0.05 &&
      Math.abs(prev.y - nextRect.y) < 0.05 &&
      Math.abs(prev.w - nextRect.w) < 0.05 &&
      Math.abs(prev.h - nextRect.h) < 0.05 &&
      prev.imgW === nextRect.imgW &&
      prev.imgH === nextRect.imgH &&
      Math.abs(prev.scaleX - nextRect.scaleX) < 0.005 &&
      Math.abs(prev.scaleY - nextRect.scaleY) < 0.005
    ) {
      return;
    }
    lastViewportRectRef.current = nextRect;
    cb(nextRect);
  }, [
    viewportSize.width,
    viewportSize.height,
    zoom,
    panX,
    panY,
    logicalBuffer.width,
    logicalBuffer.height,
    viewMode,
    showRulers,
    getStageMetrics,
  ]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    setViewportSize((prev) =>
      prev.width !== w || prev.height !== h ? {width: w, height: h} : prev,
    );
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextW = Math.round(
        entry ? entry.contentRect.width : el.getBoundingClientRect().width,
      );
      const nextH = Math.round(
        entry ? entry.contentRect.height : el.getBoundingClientRect().height,
      );
      if (nextW < 4 || nextH < 4) return;
      setViewportSize((prev) =>
        prev.width !== nextW || prev.height !== nextH
          ? {width: nextW, height: nextH}
          : prev,
      );
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        renderFrameRef.current();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const baseZoom = viewMode === 'native1x' ? 1 : zoom;
    const factor = e.deltaY < 0 ? 1.25 : 0.8;
    zoomAtClientPoint(e.clientX, e.clientY, baseZoom * factor);
  };

  const beginPinchIfReady = useCallback(() => {
    if (pointersRef.current.size !== 2) return false;
    const m = getStageMetrics();
    if (!m) return false;

    dragToolRef.current.active = false;
    cropDragRef.current.active = false;
    cropDragRef.current.pointerId = null;
    draggingSplitRef.current = false;
    splitPointerIdRef.current = null;
    setIsDraggingSplit(false);
    panDragRef.current.active = false;
    setIsPanning(false);

    const pts = Array.from(pointersRef.current.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midClientX = (pts[0].x + pts[1].x) * 0.5;
    const midClientY = (pts[0].y + pts[1].y) * 0.5;
    const midLocalX = midClientX - m.rect.left;
    const midLocalY = midClientY - m.rect.top;
    const inLeftPane =
      viewMode === 'sideBySide' &&
      midLocalX < m.viewLeft + m.halfW + m.gap * 0.5;
    const paneCenterX =
      viewMode === 'sideBySide'
        ? inLeftPane
          ? m.leftCenterX
          : m.rightCenterX
        : m.paneCenterX;
    const paneCenterY = m.paneCenterY;
    const activeOx = inLeftPane ? m.leftOx : m.ox;
    const activeOy = inLeftPane ? m.leftOy : m.oy;
    const startZoom = m.effZoom;
    const scaleX = m.drawW / Math.max(1, logicalBuffer.width);
    const scaleY = m.drawH / Math.max(1, logicalBuffer.height);

    pinchRef.current = {
      active: true,
      startDist: Math.max(10, dist),
      startZoom,
      anchorImgX: (midLocalX - activeOx) / Math.max(0.0001, scaleX),
      anchorImgY: (midLocalY - activeOy) / Math.max(0.0001, scaleY),
      inLeftPane,
      paneCenterX,
      paneCenterY,
      aspectRatioY: scaleY / Math.max(0.0001, scaleX),
      origPanX: panX,
      origPanY: panY,
    };
    return true;
  }, [
    getStageMetrics,
    viewMode,
    logicalBuffer.width,
    logicalBuffer.height,
    panX,
    panY,
  ]);

  const applyPinchMove = useCallback(() => {
    const pr = pinchRef.current;
    if (!pr.active || pointersRef.current.size < 2) return false;
    const el = containerRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const pts = Array.from(pointersRef.current.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midLocalX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
    const midLocalY = (pts[0].y + pts[1].y) * 0.5 - rect.top;

    if (viewMode === 'native1x') {
      onViewModeChange?.('restored');
    }

    const nextZoom = Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, pr.startZoom * (dist / pr.startDist)),
    );
    const nextDrawW = logicalBuffer.width * nextZoom;
    const nextDrawH = logicalBuffer.height * nextZoom * pr.aspectRatioY;
    const nextOx = midLocalX - pr.anchorImgX * nextZoom;
    const nextOy = midLocalY - pr.anchorImgY * nextZoom * pr.aspectRatioY;

    if (viewMode === 'sideBySide' && !syncCompare && pr.inLeftPane) {
      const totalLeftPanX = nextOx - (pr.paneCenterX - nextDrawW * 0.5);
      const totalLeftPanY = nextOy - (pr.paneCenterY - nextDrawH * 0.5);
      setLeftPanDelta({
        x: totalLeftPanX - pr.origPanX,
        y: totalLeftPanY - pr.origPanY,
      });
      onZoomPanChange(nextZoom, pr.origPanX, pr.origPanY);
      return true;
    }

    const nextPanX = nextOx - (pr.paneCenterX - nextDrawW * 0.5);
    const nextPanY = nextOy - (pr.paneCenterY - nextDrawH * 0.5);
    onZoomPanChange(nextZoom, nextPanX, nextPanY);
    return true;
  }, [
    viewMode,
    syncCompare,
    logicalBuffer.width,
    logicalBuffer.height,
    onViewModeChange,
    onZoomPanChange,
  ]);

  const startPanDrag = useCallback(
    (clientX: number, clientY: number) => {
      let pane: 'both' | 'leftOnly' = 'both';
      if (viewMode === 'sideBySide' && !syncCompare) {
        const m = getStageMetrics();
        if (m && clientX - m.rect.left < m.rightPaneX) {
          pane = 'leftOnly';
        }
      }
      panDragRef.current = {
        active: true,
        pane,
        startClientX: clientX,
        startClientY: clientY,
        origPanX: pane === 'leftOnly' ? leftPanDelta.x : panX,
        origPanY: pane === 'leftOnly' ? leftPanDelta.y : panY,
      };
      setIsPanning(true);
    },
    [
      viewMode,
      syncCompare,
      getStageMetrics,
      leftPanDelta.x,
      leftPanDelta.y,
      panX,
      panY,
    ],
  );

  const handleDividerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'slider') return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

    e.stopPropagation();
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointers
      }
    }

    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (beginPinchIfReady()) return;

    if (spaceHeld || e.button === 1) {
      startPanDrag(e.clientX, e.clientY);
      return;
    }

    draggingSplitRef.current = true;
    splitPointerIdRef.current = e.pointerId;
    setIsDraggingSplit(true);
    updateSplitFromClientX(e.clientX);
  };

  const handleDividerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    }
    if (applyPinchMove()) return;

    if (panDragRef.current.active) {
      e.stopPropagation();
      const dx = e.clientX - panDragRef.current.startClientX;
      const dy = e.clientY - panDragRef.current.startClientY;
      onZoomPanChange(
        zoom,
        panDragRef.current.origPanX + dx,
        panDragRef.current.origPanY + dy,
      );
      return;
    }

    if (
      draggingSplitRef.current &&
      (splitPointerIdRef.current === null ||
        splitPointerIdRef.current === e.pointerId)
    ) {
      e.stopPropagation();
      updateSplitFromClientX(e.clientX);
    }
  };

  const handleDividerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
    if (panDragRef.current.active) {
      panDragRef.current.active = false;
      setIsPanning(false);
    }
    if (
      splitPointerIdRef.current === null ||
      splitPointerIdRef.current === e.pointerId
    ) {
      draggingSplitRef.current = false;
      splitPointerIdRef.current = null;
      setIsDraggingSplit(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Ignore pointer starts inside the ruler strips themselves
    if (showRulers) {
      const rect = e.currentTarget.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      if (lx < RULER_LEFT_W || ly < RULER_TOP_H) {
        return;
      }
    }

    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore InvalidStateError on synthetic pointers
      }
    }
    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});

    if (beginPinchIfReady()) {
      return;
    }

    // Decide the gesture at pointer-down. Both comparison panes and tiled
    // copies count as image content, even when their pixels are transparent.
    if (
      spaceHeld ||
      e.button === 1 ||
      (e.button === 0 && !samplePixelAtClient(e.clientX, e.clientY))
    ) {
      startPanDrag(e.clientX, e.clientY);
      return;
    }

    if (
      !pickingBgColor &&
      activeTool === 'pan' &&
      (e.pointerType !== 'mouse' || e.button === 0)
    ) {
      startPanDrag(e.clientX, e.clientY);
      return;
    }

    if (
      !pickingBgColor &&
      activeTool === 'zoom' &&
      (e.pointerType !== 'mouse' || e.button === 0)
    ) {
      const baseZoom = viewMode === 'native1x' ? 1 : zoom;
      const zoomOut = e.altKey;
      const factor = zoomOut ? 0.72 : 1.4;
      zoomAtClientPoint(e.clientX, e.clientY, baseZoom * factor);
      return;
    }

    if (pickingBgColor && (e.pointerType !== 'mouse' || e.button === 0)) {
      const sampled = samplePixelAtClient(e.clientX, e.clientY);
      if (sampled && onPickBgColorFromCanvas) {
        onPickBgColorFromCanvas(sampled.rgba, sampled.lx, sampled.ly);
      }
      return;
    }

    if (
      (isAltEyedropperActive || (e.altKey && !isReadOnlyMode)) &&
      (e.pointerType !== 'mouse' || e.button === 0) &&
      (activeTool === 'pencil' ||
        activeTool === 'fill' ||
        activeTool === 'line' ||
        activeTool === 'rect' ||
        activeTool === 'ellipse')
    ) {
      const sampled = samplePixelAtClient(e.clientX, e.clientY);
      if (sampled && onAltPickColor) {
        onAltPickColor(sampled.rgba, sampled.lx, sampled.ly);
      }
      return;
    }

    if (
      e.pointerType === 'mouse' &&
      e.button === 2 &&
      !e.shiftKey &&
      activeTool === 'fill' &&
      !isReadOnlyMode &&
      onRightClickErase
    ) {
      const pos = clientToLogical(e.clientX, e.clientY);
      if (pos && pos.inside) {
        onRightClickErase(pos.lx, pos.ly);
      }
      return;
    }

    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }

    if (isCropInteractive) {
      const geo = getCropScreenGeometry();
      if (!geo) return;
      const localX = e.clientX - geo.m.rect.left;
      const localY = e.clientY - geo.m.rect.top;
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      const zone = hitTestCropZone(localX, localY, isTouch);
      const targetX = Math.max(
        0,
        Math.min(
          cropTargetW,
          Math.round((localX - geo.m.ox) / Math.max(0.0001, geo.scaleX)),
        ),
      );
      const targetY = Math.max(
        0,
        Math.min(
          cropTargetH,
          Math.round((localY - geo.m.oy) / Math.max(0.0001, geo.scaleY)),
        ),
      );
      cropDragRef.current = {
        active: true,
        pointerId: e.pointerId,
        mode: zone,
        startLocalX: localX,
        startLocalY: localY,
        origRect: geo.rect
          ? {...geo.rect}
          : {x: 0, y: 0, w: cropTargetW, h: cropTargetH},
        startTargetX: targetX,
        startTargetY: targetY,
        moved: false,
        shiftHeld: e.shiftKey,
      };
      setHoveredCropZone(zone);
      renderFrame();
      return;
    }

    // Click cell while Spritesheet Live Preview is active -> toggle inclusion/exclusion
    if (
      isSpritesheetPreviewActive &&
      computedSheetCells &&
      onToggleSpritesheetCell
    ) {
      const m = getStageMetrics();
      if (m && m.drawW > 0 && m.drawH > 0) {
        const localX = e.clientX - m.rect.left;
        const localY = e.clientY - m.rect.top;
        const refOx = viewMode === 'sideBySide' ? m.leftOx : m.ox;
        const refOy = viewMode === 'sideBySide' ? m.leftOy : m.oy;
        const inTargetPane =
          viewMode !== 'sideBySide' || localX < m.rightPaneX;
        if (inTargetPane) {
          const srcX = ((localX - refOx) / m.drawW) * sourceBuffer.width;
          const srcY = ((localY - refOy) / m.drawH) * sourceBuffer.height;
          const hitCell = computedSheetCells.cells.find(
            (c) =>
              srcX >= c.x &&
              srcX < c.x + c.w &&
              srcY >= c.y &&
              srcY < c.y + c.h,
          );
          if (hitCell) {
            onToggleSpritesheetCell(hitCell.index);
            return;
          }
        }
      }
    }

    if (isReadOnlyMode) {
      startPanDrag(e.clientX, e.clientY);
      return;
    }

    const pos = clientToLogical(e.clientX, e.clientY);
    if (!pos || !pos.inside) {
      startPanDrag(e.clientX, e.clientY);
      return;
    }

    if (
      viewMode === 'defectMap' ||
      Boolean(diagnosticOverlays?.showDetectedDefects)
    ) {
      const hiddenCats = new Set(diagnosticOverlays?.hiddenCategories ?? []);
      const hit = defects.find(
        (d) =>
          d.status !== 'ignored' &&
          !hiddenCats.has(d.kind) &&
          Math.abs(d.x - pos.lx) <= 1 &&
          Math.abs(d.y - pos.ly) <= 1,
      );
      if (hit) {
        onSelectDefect(hit);
        return;
      }
    }

    dragToolRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: pos.lx,
      startY: pos.ly,
      curX: pos.lx,
      curY: pos.ly,
    };
    onStrokeStart(pos.lx, pos.ly);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    }

    if (applyPinchMove()) {
      return;
    }

    if (draggingSplitRef.current && viewMode === 'slider') {
      if (
        splitPointerIdRef.current === null ||
        splitPointerIdRef.current === e.pointerId
      ) {
        updateSplitFromClientX(e.clientX);
      }
      return;
    }

    if (panDragRef.current.active) {
      const dx = e.clientX - panDragRef.current.startClientX;
      const dy = e.clientY - panDragRef.current.startClientY;
      if (panDragRef.current.pane === 'leftOnly') {
        setLeftPanDelta({
          x: panDragRef.current.origPanX + dx,
          y: panDragRef.current.origPanY + dy,
        });
      } else {
        onZoomPanChange(
          zoom,
          panDragRef.current.origPanX + dx,
          panDragRef.current.origPanY + dy,
        );
      }
      return;
    }

    if (isCropInteractive) {
      const geo = getCropScreenGeometry();
      if (geo) {
        const localX = e.clientX - geo.m.rect.left;
        const localY = e.clientY - geo.m.rect.top;
        const cd = cropDragRef.current;

        const sampledCrop = samplePixelAtClient(e.clientX, e.clientY);
        setOverMargin(!sampledCrop);
        if (sampledCrop) {
          const reportX = Math.max(
            0,
            Math.min(
              cropTargetW - 1,
              Math.floor((localX - geo.m.ox) / geo.scaleX),
            ),
          );
          const reportY = Math.max(
            0,
            Math.min(
              cropTargetH - 1,
              Math.floor((localY - geo.m.oy) / geo.scaleY),
            ),
          );
          hoverLogicalRef.current = {x: sampledCrop.lx, y: sampledCrop.ly};
          reportHoverIfChanged(reportX, reportY, sampledCrop.rgba);
        } else {
          hoverLogicalRef.current = null;
          reportHoverIfChanged(null, null, null);
        }

        if (
          cd.active &&
          (cd.pointerId === null || cd.pointerId === e.pointerId)
        ) {
          applyCropDragMove(e.clientX, e.clientY, e.shiftKey);
          return;
        }

        const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
        const nextZone = hitTestCropZone(localX, localY, isTouch);
        setHoveredCropZone((prev) => (prev === nextZone ? prev : nextZone));
        if (showRulers) renderFrame();
      }
      return;
    }

    if (viewMode === 'sideBySide') {
      const m = getStageMetrics();
      if (m) {
        const localX = e.clientX - m.rect.left;
        const nextLeft = localX < m.rightPaneX;
        setHoverSideBySideLeft((prev) =>
          prev === nextLeft ? prev : nextLeft,
        );
      }
    } else if (hoverSideBySideLeft) {
      setHoverSideBySideLeft(false);
    }

    const prevHov = hoverLogicalRef.current;
    const pos = clientToLogical(e.clientX, e.clientY);
    const sampled = samplePixelAtClient(e.clientX, e.clientY);
    setOverMargin(!sampled);
    let nextHov: {x: number; y: number} | null = null;
    if (sampled) {
      nextHov =
        !isReadOnlyMode ||
        pickingBgColor ||
        viewMode === 'sideBySide' ||
        showRulers
          ? {x: sampled.lx, y: sampled.ly}
          : null;
      reportHoverIfChanged(sampled.lx, sampled.ly, sampled.rgba);
    } else if (pos && pos.inside) {
      nextHov = !isReadOnlyMode || showRulers ? {x: pos.lx, y: pos.ly} : null;
      reportHoverIfChanged(
        pos.lx,
        pos.ly,
        getPixel(logicalBuffer, pos.lx, pos.ly),
      );
    } else {
      nextHov = null;
      reportHoverIfChanged(null, null, null);
    }
    hoverLogicalRef.current = nextHov;

    const hoverChanged =
      prevHov?.x !== nextHov?.x || prevHov?.y !== nextHov?.y;
    let dragChanged = false;

    if (dragToolRef.current.active && !isReadOnlyMode && pos) {
      const nextX = isTileRenderActive
        ? ((pos.lx % logicalBuffer.width) + logicalBuffer.width) %
          logicalBuffer.width
        : Math.max(0, Math.min(logicalBuffer.width - 1, pos.lx));
      const nextY = isTileRenderActive
        ? ((pos.ly % logicalBuffer.height) + logicalBuffer.height) %
          logicalBuffer.height
        : Math.max(0, Math.min(logicalBuffer.height - 1, pos.ly));
      if (
        nextX !== dragToolRef.current.curX ||
        nextY !== dragToolRef.current.curY
      ) {
        dragToolRef.current.curX = nextX;
        dragToolRef.current.curY = nextY;
        dragChanged = true;
        onStrokeMove(nextX, nextY);
      }
    }

    if (hoverChanged || dragChanged) {
      renderFrame();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
    if (
      draggingSplitRef.current &&
      (splitPointerIdRef.current === null ||
        splitPointerIdRef.current === e.pointerId)
    ) {
      draggingSplitRef.current = false;
      splitPointerIdRef.current = null;
      setIsDraggingSplit(false);
    }
    if (panDragRef.current.active) {
      panDragRef.current.active = false;
      setIsPanning(false);
    }
    if (
      cropDragRef.current.active &&
      (cropDragRef.current.pointerId === null ||
        cropDragRef.current.pointerId === e.pointerId)
    ) {
      cropDragRef.current.active = false;
      cropDragRef.current.pointerId = null;
      cropDragRef.current.shiftHeld = false;
      renderFrame();
      return;
    }

    if (
      dragToolRef.current.active &&
      (dragToolRef.current.pointerId === null ||
        dragToolRef.current.pointerId === e.pointerId)
    ) {
      const {startX, startY, curX, curY} = dragToolRef.current;
      dragToolRef.current.active = false;
      dragToolRef.current.pointerId = null;
      if (!isReadOnlyMode && activeTool !== 'crop') {
        onStrokeEnd(curX, curY, startX, startY);
      }
      renderFrame();
    }
  };

  const sliderOverlayGeometry = useMemo(() => {
    if (
      viewMode !== 'slider' ||
      viewportSize.width < 4 ||
      viewportSize.height < 4
    ) {
      return null;
    }
    const viewLeft = showRulers ? RULER_LEFT_W : 0;
    const viewTop = showRulers ? RULER_TOP_H : 0;
    const viewW = Math.max(1, viewportSize.width - viewLeft);
    const viewH = Math.max(1, viewportSize.height - viewTop);
    const drawW = logicalBuffer.width * zoom;
    const drawH = logicalBuffer.height * zoom;
    const ox = viewLeft + viewW / 2 - drawW / 2 + panX;
    const oy = viewTop + viewH / 2 - drawH / 2 + panY;
    const splitX = ox + drawW * splitPos;
    const lineTop = Math.max(viewTop, oy);
    const lineBottom = Math.min(viewportSize.height, oy + drawH);
    const lineHeight = lineBottom - lineTop;
    const inset = Math.min(20, lineHeight / 2);
    const handleY = Math.max(inset, Math.min(lineHeight - inset, oy + drawH / 2 - lineTop));
    return {
      splitX,
      lineTop,
      lineHeight,
      handleY,
      // Clip both the line and the wider handle to the image bounds.
      clipPath: `inset(0 ${5 - (ox + drawW - splitX)}px 0 ${5 - (splitX - ox)}px)`,
      visible: lineHeight > 0 && splitX >= viewLeft && splitX <= viewportSize.width,
    };
  }, [
    viewMode,
    showRulers,
    viewportSize.width,
    viewportSize.height,
    logicalBuffer.width,
    logicalBuffer.height,
    zoom,
    panX,
    panY,
    splitPos,
  ]);

  const cropFloatingBarPos = useMemo(() => {
    if (
      !isCropInteractive ||
      viewportSize.width < 40 ||
      viewportSize.height < 40
    ) {
      return null;
    }
    const viewLeft = showRulers ? RULER_LEFT_W : 0;
    const viewTop = showRulers ? RULER_TOP_H : 0;
    const viewW = Math.max(1, viewportSize.width - viewLeft);
    const viewH = Math.max(1, viewportSize.height - viewTop);
    const effZoom = viewMode === 'native1x' ? 1 : zoom;
    const drawW = logicalBuffer.width * effZoom;
    let drawH = logicalBuffer.height * effZoom;
    if (
      (viewMode === 'original' || isCroppingSourceView) &&
      sourceBuffer.width > 0 &&
      sourceBuffer.height > 0
    ) {
      const srcAspect = sourceBuffer.width / sourceBuffer.height;
      const logAspect =
        logicalBuffer.width / Math.max(1, logicalBuffer.height);
      if (Math.abs(srcAspect - logAspect) > 0.03) {
        drawH = drawW / srcAspect;
      }
    }
    const ox = viewLeft + viewW / 2 - drawW / 2 + panX;
    const oy = viewTop + viewH / 2 - drawH / 2 + panY;
    const r = cropRect ?? {x: 0, y: 0, w: cropTargetW, h: cropTargetH};
    const scaleX = drawW / Math.max(1, cropTargetW);
    const scaleY = drawH / Math.max(1, cropTargetH);
    const rx = ox + r.x * scaleX;
    const ry = oy + r.y * scaleY;
    const rw = Math.max(1, r.w * scaleX);
    const rh = Math.max(1, r.h * scaleY);

    const halfBarGuard = Math.min(viewW * 0.48, 250);
    const centerX = Math.max(
      viewLeft + halfBarGuard,
      Math.min(viewportSize.width - halfBarGuard, rx + rw * 0.5),
    );
    const barH = 44;
    const bottomSafe = 54;
    let topY = ry + rh + 14;
    if (topY + barH > viewportSize.height - bottomSafe) {
      topY = Math.max(viewTop + 38, viewportSize.height - bottomSafe - barH);
    }
    if (topY < viewTop + 38) topY = viewTop + 38;
    return {centerX, topY};
  }, [
    isCropInteractive,
    isCroppingSourceView,
    showRulers,
    viewportSize.width,
    viewportSize.height,
    viewMode,
    zoom,
    panX,
    panY,
    logicalBuffer.width,
    logicalBuffer.height,
    sourceBuffer.width,
    sourceBuffer.height,
    cropRect,
    cropTargetW,
    cropTargetH,
  ]);

  const splitPercent = Math.round(splitPos * 100);
  const canvasCursor = isPanning
    ? 'grabbing'
    : overMargin || spaceHeld || activeTool === 'pan'
      ? 'grab'
      : pickingBgColor || isAltEyedropperActive
        ? 'copy'
        : activeTool === 'zoom'
          ? altHeld
            ? 'zoom-out'
            : 'zoom-in'
          : viewMode === 'slider'
            ? 'grab'
            : isCropInteractive
              ? CROP_CURSORS[
                  cropDragRef.current.active
                    ? cropDragRef.current.mode
                    : hoveredCropZone
                ]
              : isReadOnlyMode ||
                  (viewMode === 'sideBySide' && hoverSideBySideLeft)
                ? 'grab'
                : 'crosshair';

  const badgeTopPx = showRulers ? RULER_TOP_H + 8 : 8;
  const badgeLeftPx = showRulers ? RULER_LEFT_W + 8 : 8;
  const isGridVisuallyOn =
    gridConfig.enabled ||
    (gridConfig.autoShowAboveZoom && (viewMode === 'native1x' ? 1 : zoom) >= 4);

  return (
    <div
      ref={containerRef}
      data-canvas-stage="true"
      onWheel={handleWheel}
      className="flex-1 w-full h-full min-h-0 min-w-0 relative overflow-hidden select-none bg-[var(--bg-canvas)]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        onPointerLeave={() => {
          setOverMargin(false);
          const hadHover = hoverLogicalRef.current !== null;
          hoverLogicalRef.current = null;
          setHoverSideBySideLeft(false);
          reportHoverIfChanged(null, null, null);
          if (hadHover) renderFrame();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (activeTool === 'fill' && !e.shiftKey && !isReadOnlyMode) {
            return;
          }
          if (!onCanvasContextMenu) return;
          const sampled = samplePixelAtClient(e.clientX, e.clientY);
          onCanvasContextMenu({
            clientX: e.clientX,
            clientY: e.clientY,
            lx: sampled?.lx ?? null,
            ly: sampled?.ly ?? null,
            rgba: sampled?.rgba ?? null,
          });
        }}
        style={{
          imageRendering: 'pixelated',
          cursor: canvasCursor,
        }}
        className="pr-pixel-canvas absolute inset-0 w-full h-full block touch-none"
      />

      {/* ================= RULER TOP-LEFT CORNER BUTTON (26×20px) ================= */}
      {showRulers && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (e.shiftKey) {
              onToggleRulers?.();
            } else if (onCenterView) {
              onCenterView();
            } else {
              onZoomPanChange(zoom, 0, 0);
            }
          }}
          data-studio-tip={t('canvas.rulerCornerTitle')}
          aria-label={t('canvas.rulerCornerAria')}
          style={{width: `${RULER_LEFT_W}px`, height: `${RULER_TOP_H}px`}}
          className="absolute top-0 left-0 z-20 flex items-center justify-center bg-[var(--bg-base)] hover:bg-[var(--bg-control)] border-r border-b border-[var(--border-subtle)] font-mono text-[9px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors">
          px
        </button>
      )}

      {/* ================= CLEAN CANVAS MODE EXIT PILL ================= */}
      {cleanCanvasMode && onToggleCleanCanvas && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCleanCanvas();
          }}
          style={{top: `${badgeTopPx}px`, right: '10px'}}
          data-studio-tip={t('canvas.cleanCanvasExitTitle')}
          className="pr-popover absolute z-30 inline-flex items-center gap-1.5 h-[24px] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-control)] cursor-pointer transition-colors">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
          <span>{t('canvas.cleanCanvasExit')}</span>
        </button>
      )}

      {/* ================= BACKGROUND COLOR PICKER BANNER (Opaque) ================= */}
      {pickingBgColor && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{top: `${badgeTopPx + 2}px`}}
          className="pr-popover absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 border-[var(--semantic-warn)] max-w-[92%]">
          <IconPipette
            size={16}
            className="text-[var(--semantic-warn)] shrink-0"
          />
          <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
            {t('canvas.bgPickBanner')}
          </span>
          {onCancelBgPick && (
            <button
              type="button"
              onClick={onCancelBgPick}
              className="pr-btn pr-btn-sm shrink-0">
              {t('context.cancel')}
            </button>
          )}
        </div>
      )}

      {/* ================= BEFORE/AFTER SLIDER INTERACTIVE OVERLAY ================= */}
      {viewMode === 'slider' && (
        <>
          <div
            style={{top: `${badgeTopPx}px`, left: `${badgeLeftPx}px`}}
            className="pointer-events-none absolute z-10 flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-[3px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[11px] font-medium text-[var(--text-secondary)]">
              {t('canvas.original')}
            </span>
          </div>
          {!cleanCanvasMode && (
            <div
              style={{top: `${badgeTopPx}px`, right: '8px'}}
              className="pointer-events-none absolute z-10 flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-[3px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[11px] font-medium text-[var(--text-primary)]">
                {t('canvas.restored')}
              </span>
            </div>
          )}

          {sliderOverlayGeometry && sliderOverlayGeometry.visible && (
            <div
              role="slider"
              tabIndex={0}
              aria-label={t('canvas.sliderAria')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={splitPercent}
              onPointerDown={handleDividerPointerDown}
              onPointerMove={handleDividerPointerMove}
              onPointerUp={handleDividerPointerUp}
              onPointerCancel={handleDividerPointerUp}
              onLostPointerCapture={handleDividerPointerUp}
              onPointerEnter={() => setIsHoveringSplit(true)}
              onPointerLeave={() => setIsHoveringSplit(false)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setSplitPos((p) => Math.max(0, p - 0.02));
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setSplitPos((p) => Math.min(1, p + 0.02));
                }
              }}
              style={{
                left: `${sliderOverlayGeometry.splitX}px`,
                top: sliderOverlayGeometry.lineTop,
                height: sliderOverlayGeometry.lineHeight,
                clipPath: sliderOverlayGeometry.clipPath,
                cursor: isPanning
                  ? 'grabbing'
                  : spaceHeld
                    ? 'grab'
                    : 'ew-resize',
                WebkitTouchCallout: 'none',
              }}
              className={`absolute -translate-x-1/2 w-[10px] z-10 touch-none select-none ${
                pickingBgColor ? 'pointer-events-none' : ''
              }`}>
              {/* Crisp flat divider line in --accent */}
              <div
                style={{top: 0, height: '100%'}}
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[2px] transition-colors ${
                  isDraggingSplit || isHoveringSplit
                    ? 'bg-[var(--accent-hover)]'
                    : 'bg-[var(--accent)]'
                }`}
              />

              {/* Crisp desktop rectangular <> handle */}
              <div
                style={{top: sliderOverlayGeometry.handleY}}
                className={`pr-popover ${pickingBgColor ? 'pointer-events-none' : 'pointer-events-auto'} absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30px] h-[30px] rounded-[4px] border flex items-center justify-center transition-colors ${
                  isDraggingSplit || isHoveringSplit
                    ? 'border-[var(--accent-hover)] bg-[var(--bg-control)] text-[var(--text-primary)]'
                    : 'border-[var(--accent)] bg-[var(--bg-panel)] text-[var(--text-primary)]'
                }`}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true">
                  <path
                    d="M5.5 4L2 8L5.5 12"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M10.5 4L14 8L10.5 12"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          )}

        </>
      )}

      {/* ================= INTERACTIVE CROP MODE BADGE ================= */}
      {isCropInteractive && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{top: `${badgeTopPx}px`, left: `${badgeLeftPx}px`}}
          className="pr-popover pointer-events-none absolute z-20 inline-flex items-center gap-1.5 px-2.5 py-1">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.cropBadge', {
              target:
                cropTarget === 'source'
                  ? t('canvas.cropTargetSource')
                  : t('canvas.cropTargetLogical'),
            })}
          </span>
        </div>
      )}

      {/* ================= ON-CANVAS FLOATING CROP ACTION BAR (Opaque) ================= */}
      {isCropInteractive && cropFloatingBarPos && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            left: `${cropFloatingBarPos.centerX}px`,
            top: `${cropFloatingBarPos.topY}px`,
          }}
          className="pr-popover pointer-events-auto absolute -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 max-w-[calc(100%-16px)]">
          {onApplyCrop && (
            <button
              type="button"
              onClick={onApplyCrop}
              data-studio-tip={t('canvas.applyCropTitle')}
              className="pr-btn-primary">
              <UiIconCheck size={14} />
              <span>{t('canvas.applyCrop')}</span>
            </button>
          )}
          {onAutoBoundsCrop && (
            <button
              type="button"
              onClick={onAutoBoundsCrop}
              data-studio-tip={t('canvas.autoBoundsTitle')}
              className="pr-btn">
              {t('context.autoTrim')}
            </button>
          )}
          {onExtractCrop && (
            <button
              type="button"
              onClick={onExtractCrop}
              data-studio-tip={t('canvas.extractToSpritesTitle')}
              className="pr-btn">
              {t('canvas.extractToSprites')}
            </button>
          )}
          {isSourceCropped && onRecropFullOriginal && (
            <button
              type="button"
              onClick={onRecropFullOriginal}
              data-studio-tip={
                masterSourceWidth && masterSourceHeight
                  ? t('canvas.recropFullTitle', {
                      w: masterSourceWidth,
                      h: masterSourceHeight,
                    })
                  : t('canvas.recropFullTitleGeneric')
              }
              className="pr-btn">
              {t('canvas.recropFull')}
            </button>
          )}
          {onCancelCrop && (
            <button
              type="button"
              onClick={onCancelCrop}
              data-studio-tip={t('canvas.cancelCropTitle')}
              className="pr-btn">
              {t('context.cancel')}
            </button>
          )}
        </div>
      )}

      {/* ================= FLOATING EXIT PILL FOR ANALYSIS VIEWS & DIAGNOSTIC OVERLAYS ================= */}
      {activeAnalysisBanner && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            top: `${badgeTopPx + (viewMode === 'slider' || viewMode === 'sideBySide' ? 30 : 0)}px`,
            left: `${badgeLeftPx}px`,
          }}
          className="pr-popover absolute z-20 flex items-center gap-2 px-2.5 py-1 border-[var(--accent)]">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none whitespace-nowrap">
            {activeAnalysisBanner}
          </span>
          <button
            type="button"
            onClick={() => {
              if (onExitInspection) onExitInspection();
              else onViewModeChange?.('restored');
            }}
            data-studio-tip={t('canvas.backToRestoredTitle')}
            className="pr-btn-primary !h-[20px] !px-2 !text-[11px] text-[#131518] font-semibold shrink-0">
            <UiIconClose size={12} />
            <span>{t('canvas.backToRestored')}</span>
          </button>
        </div>
      )}

      {/* ================= ORIGINAL READ-ONLY BADGE ================= */}
      {viewMode === 'original' && !isCropInteractive && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{top: `${badgeTopPx}px`, left: `${badgeLeftPx}px`}}
          className="pr-popover absolute z-20 flex items-center gap-2 px-2.5 py-1">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--semantic-warn)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.originalReadOnly')}
          </span>
          {onActivateCrop && (
            <button
              type="button"
              onClick={onActivateCrop}
              className="pr-btn !h-[22px] !px-2 !text-[11px]">
              {t('canvas.cropShortcut')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (onExitInspection) onExitInspection();
              else onViewModeChange?.('restored');
            }}
            className="pr-btn !h-[22px] !px-2 !text-[11px]">
            <UiIconClose size={12} />
            <span>{t('canvas.backToRestored')}</span>
          </button>
        </div>
      )}

      {/* ================= SPRITESHEET LIVE CELL PREVIEW BADGE ================= */}
      {isSpritesheetPreviewActive && computedSheetCells && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            top: `${badgeTopPx + (activeAnalysisBanner || viewMode === 'original' ? 34 : 0)}px`,
            left: `${badgeLeftPx}px`,
          }}
          className="pr-popover absolute z-20 flex items-center gap-2 px-2.5 py-1 border-[var(--accent)]">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.cellsBadge', {
              cols: computedSheetCells.cols,
              rows: computedSheetCells.rows,
            })}
          </span>
          {onCloseSpritesheetPreview && (
            <button
              type="button"
              onClick={onCloseSpritesheetPreview}
              className="pr-btn !h-[20px] !px-1.5 !text-[10px]">
              {t('canvas.hide')}
            </button>
          )}
        </div>
      )}

      {/* ================= NATIVE 1:1 BADGE ================= */}
      {viewMode === 'native1x' && !isCropInteractive && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{top: `${badgeTopPx}px`, left: `${badgeLeftPx}px`}}
          className="pr-popover pointer-events-none absolute z-20 inline-flex items-center gap-1.5 px-2.5 py-1">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.native1xBadge', {
              w: logicalBuffer.width,
              h: logicalBuffer.height,
            })}
          </span>
        </div>
      )}

      {/* ================= SEAMLESS 3×3 TILE MODE BADGE ================= */}
      {isTileRenderActive && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{top: `${badgeTopPx}px`, left: `${badgeLeftPx}px`}}
          className="pr-popover pointer-events-none absolute z-20 inline-flex items-center gap-1.5 px-2.5 py-1">
          <IconTile size={14} className="text-[var(--accent)] shrink-0" />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.tileBadge')}
          </span>
        </div>
      )}

      {/* ================= ALT EYEDROPPER LIVE BADGE ================= */}
      {isAltEyedropperActive && (
        <div
          style={{
            top: `${cleanCanvasMode ? badgeTopPx + 30 : badgeTopPx}px`,
            right: '10px',
          }}
          className="pr-popover pointer-events-none absolute z-20 inline-flex items-center gap-1.5 px-2.5 py-1 border-[var(--semantic-warn)]">
          <IconPipette
            size={14}
            className="text-[var(--semantic-warn)] shrink-0"
          />
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] leading-none">
            {t('canvas.altEyedropper')}
          </span>
        </div>
      )}

      {/* ================= UNIFIED FLOATING CANVAS HUD (Single Calm 26px Bottom-Center Strip) ================= */}
      <div
        ref={hudBarRef}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="pr-popover pointer-events-auto absolute bottom-2 [@media(max-height:450px)]:bottom-1 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-0.5 px-1.5 h-[26px] text-[var(--text-primary)] max-w-[calc(100%-16px)]">
        {/* Inline A/B Comparison Readout */}
        {viewMode === 'slider' && (
          <>
            <span className="font-mono text-[10px] font-medium text-[var(--text-secondary)] px-1 max-[640px]:hidden whitespace-nowrap">
              A/B
            </span>
            <StudioSlider
              compact
              min={0}
              max={100}
              step={1}
              defaultValue={50}
              value={splitPercent}
              onChange={(v) => setSplitPos(v / 100)}
              ariaLabel={t('canvas.sliderAriaBar')}
              trackWidthClass="w-14 sm:w-20"
            />
            <button
              type="button"
              onClick={() => setSplitPos(0.5)}
              data-studio-tip={t('canvas.resetSplitTitle')}
              className="pr-btn-ghost !h-[20px] !px-1 font-mono tabular-nums !text-[10px] !text-[var(--text-primary)] min-w-[34px]">
              {splitPercent}%
            </button>
            {onViewModeChange && (
              <button
                type="button"
                onClick={() => onViewModeChange('restored')}
                data-studio-tip={t('canvas.editModeTitle')}
                className="pr-btn-ghost !h-[20px] !px-1.5 !text-[10px] !text-[var(--accent)] font-medium">
                {t('canvas.edit')}
              </button>
            )}
            <div className="pr-divider-v h-3.5 mx-0.5" />
          </>
        )}

        {/* Zoom Out */}
        <button
          type="button"
          onClick={() =>
            applyZoomLevel(
              Math.max(
                MIN_ZOOM,
                (viewMode === 'native1x' ? 1 : zoom) * 0.75,
              ),
            )
          }
          data-studio-tip={t('canvas.zoomOutTitle')}
          aria-label={t('canvas.zoomOutAria')}
          className="pr-btn-ghost !h-[22px] !w-[22px] !p-0">
          <IconZoomOut size={14} />
        </button>

        {/* Zoom Readout + Popover Trigger */}
        <div className="relative inline-flex items-center">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeHudPopover === 'zoom'}
            onClick={() =>
              setActiveHudPopover((p) => (p === 'zoom' ? null : 'zoom'))
            }
            data-studio-tip={t('canvas.zoomMenuTitle')}
            className={`pr-btn-ghost !h-[22px] !px-1.5 font-mono tabular-nums !text-[11px] min-w-[50px] ${
              activeHudPopover === 'zoom'
                ? 'pr-btn-active'
                : '!text-[var(--text-primary)]'
            }`}>
            <span>{displayedZoomPercent}%</span>
            {activeHudPopover === 'zoom' ? (
              <UiIconChevronUp size={11} className="text-[var(--text-secondary)]" />
            ) : (
              <UiIconChevronDown size={11} className="text-[var(--text-secondary)]" />
            )}
          </button>

          {activeHudPopover === 'zoom' && (
            <div
              role="dialog"
              aria-label={t('canvas.zoomDialogAria')}
              style={{bottom: 'calc(100% + 6px)', left: 0}}
              className="pr-popover absolute z-30 w-[240px] max-w-[calc(100vw-24px)] p-2.5 space-y-2 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="pr-section-title">{t('canvas.zoomLevel')}</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  25% – 3200%
                </span>
              </div>

              {/* Editable Numeric Zoom Input */}
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={t('canvas.zoomPctAria')}
                    value={zoomInputText}
                    onChange={(e) => setZoomInputText(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => commitZoomInput(zoomInputText)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitZoomInput(zoomInputText);
                      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        const delta =
                          (e.key === 'ArrowUp' ? 1 : -1) *
                          (e.shiftKey ? 100 : 25);
                        const cur =
                          parseFloat(zoomInputText) || displayedZoomPercent;
                        const next = Math.max(
                          25,
                          Math.min(3200, Math.round(cur + delta)),
                        );
                        setZoomInputText(String(next));
                        applyZoomLevel(next / 100);
                      }
                    }}
                    className="pr-input w-full !h-[26px] pr-6 font-mono tabular-nums text-right"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[var(--text-secondary)]">
                    %
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => commitZoomInput(zoomInputText)}
                  className="pr-btn pr-btn-sm shrink-0">
                  {t('canvas.go')}
                </button>
              </div>

              {/* Predefined Zoom Level Buttons (25% .. 3200%) */}
              <div className="grid grid-cols-4 gap-1">
                {ZOOM_PRESETS.map((z) => {
                  const pct = Math.round(z * 100);
                  const isCurrent =
                    Math.abs((viewMode === 'native1x' ? 1 : zoom) - z) < 0.02;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        applyZoomLevel(z);
                        setActiveHudPopover(null);
                      }}
                      className={`h-[24px] rounded-[3px] border font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}>
                      {pct}%
                    </button>
                  );
                })}
              </div>

              {/* Quick Actions: Fit / Center / 1:1 */}
              <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    if (viewMode === 'native1x') onViewModeChange?.('restored');
                    if (onFitView) onFitView();
                    else computeAndApplyFit();
                    setActiveHudPopover(null);
                  }}
                  data-studio-tip={t('context.fitTooltip')}
                  className="pr-btn !h-[24px] !px-1.5 !text-[11px]">
                  {t('context.fit')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLeftPanDelta({x: 0, y: 0});
                    if (onCenterView) onCenterView();
                    else onZoomPanChange(zoom, 0, 0);
                    setActiveHudPopover(null);
                  }}
                  data-studio-tip={t('context.centerTooltip')}
                  className="pr-btn !h-[24px] !px-1.5 !text-[11px]">
                  {t('context.center')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLeftPanDelta({x: 0, y: 0});
                    onViewModeChange?.('native1x');
                    onZoomPanChange(1, 0, 0);
                    setActiveHudPopover(null);
                  }}
                  data-studio-tip={t('context.native1xTooltip')}
                  className={`pr-btn !h-[24px] !px-1.5 font-mono !text-[11px] ${
                    viewMode === 'native1x' ? 'pr-btn-active' : ''
                  }`}>
                  1:1
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Zoom In */}
        <button
          type="button"
          onClick={() =>
            applyZoomLevel(
              Math.min(
                MAX_ZOOM,
                (viewMode === 'native1x' ? 1 : zoom) * 1.33,
              ),
            )
          }
          data-studio-tip={t('canvas.zoomInTitle')}
          aria-label={t('canvas.zoomInAria')}
          className="pr-btn-ghost !h-[22px] !w-[22px] !p-0">
          <IconZoomIn size={14} />
        </button>

        <div className="pr-divider-v h-3.5 mx-0.5" />

        {/* Quick Fit & Center */}
        <button
          type="button"
          onClick={() => {
            if (viewMode === 'native1x') onViewModeChange?.('restored');
            if (onFitView) onFitView();
            else computeAndApplyFit();
          }}
          data-studio-tip={t('context.fitTooltip')}
          className="pr-btn-ghost !h-[22px] !px-1.5 !text-[11px] !text-[var(--text-primary)] max-[560px]:hidden">
          {t('context.fit')}
        </button>
        <button
          type="button"
          onClick={() => {
            setLeftPanDelta({x: 0, y: 0});
            if (onCenterView) onCenterView();
            else onZoomPanChange(zoom, 0, 0);
          }}
          data-studio-tip={t('canvas.centerImgTitle')}
          aria-label={t('canvas.centerImgAria')}
          className="pr-btn-ghost !h-[22px] !w-[22px] !p-0 !text-[var(--text-primary)]">
          <IconCenterFocus size={14} />
        </button>

        {/* Configurable Pixel Grid Split Control */}
        <div className="pr-divider-v h-3.5 mx-0.5" />
        <div className="relative inline-flex items-center">
          <button
            type="button"
            onClick={() => updateGridConfig({enabled: !gridConfig.enabled})}
            data-studio-tip={t('canvas.gridToggleTitle', {step: gridConfig.step})}
            aria-label={t('canvas.gridToggleAria')}
            aria-pressed={isGridVisuallyOn}
            className={`pr-btn-ghost !h-[22px] !w-[22px] !p-0 !rounded-r-none ${
              isGridVisuallyOn
                ? 'pr-btn-active'
                : '!text-[var(--text-secondary)]'
            }`}>
            <IconGrid size={14} />
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeHudPopover === 'grid'}
            onClick={() =>
              setActiveHudPopover((p) => (p === 'grid' ? null : 'grid'))
            }
            data-studio-tip={t('canvas.gridConfigTitle')}
            aria-label={t('canvas.gridConfigAria')}
            className={`pr-btn-ghost !h-[22px] !w-[14px] !p-0 !rounded-l-none ${
              activeHudPopover === 'grid'
                ? 'pr-btn-active'
                : '!text-[var(--text-secondary)]'
            }`}>
            {activeHudPopover === 'grid' ? (
              <UiIconChevronUp size={11} />
            ) : (
              <UiIconChevronDown size={11} />
            )}
          </button>

          {activeHudPopover === 'grid' && (
            <div
              role="dialog"
              aria-label={t('canvas.gridDialogAria')}
              style={{bottom: 'calc(100% + 6px)', right: 0}}
              className="pr-popover absolute z-30 w-[262px] max-w-[calc(100vw-24px)] p-2.5 space-y-2.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="pr-section-title">{t('canvas.pixelGrid')}</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  &apos; / Alt+G
                </span>
              </div>

              <div className="space-y-1.5">
                <StudioCheckbox
                  checked={gridConfig.enabled}
                  defaultValue={false}
                  onChange={(enabled) => updateGridConfig({enabled})}
                  label={t('canvas.showGrid')}
                />
                <StudioCheckbox
                  checked={gridConfig.autoShowAboveZoom}
                  defaultValue={false}
                  onChange={(autoShowAboveZoom) =>
                    updateGridConfig({autoShowAboveZoom})
                  }
                  label={t('canvas.autoGrid400')}
                />
              </div>

              {/* Grid Step (1, 4, 8, 16, 32 px) */}
              <div className="space-y-1 pt-1.5 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  {t('canvas.gridStep')}
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {GRID_STEP_OPTIONS.map((st: GridStep) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateGridConfig({step: st})}
                      className={`h-[22px] rounded-[3px] border font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                        gridConfig.step === st
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}>
                      {st}px
                    </button>
                  ))}
                </div>
              </div>

              {/* Major Subdivision */}
              <div className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  {t('canvas.gridMajor')}
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {GRID_MAJOR_OPTIONS.map(
                    (opt: {value: GridMajorEvery; label: string}) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateGridConfig({majorEvery: opt.value})
                        }
                        className={`h-[22px] rounded-[3px] border text-[11px] transition-colors cursor-pointer ${
                          gridConfig.majorEvery === opt.value
                            ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                            : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}>
                        {opt.value === 0 ? t('canvas.gridMajorNone') : opt.label}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Opacity Slider (10%-80%) */}
              <StudioSlider
                label={t('view.opacity')}
                value={gridConfig.opacity}
                min={10}
                max={80}
                step={2}
                defaultValue={22}
                unit="%"
                onChange={(opacity) => updateGridConfig({opacity})}
              />

              {/* Neutral Color Presets + Custom Color Picker */}
              <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  {t('canvas.gridLineColor')}
                </span>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {GRID_COLOR_PRESETS.map((preset) => {
                      const active =
                        normalizeHexColor(gridConfig.color, '#FFFFFF') ===
                        preset.hex;
                      const presetLabel =
                        preset.hex === '#FFFFFF'
                          ? t('canvas.gridColorLight')
                          : preset.hex === '#000000'
                            ? t('canvas.gridColorDark')
                            : preset.hex === '#9399A3'
                              ? t('canvas.gridColorGraphite')
                              : t('canvas.gridColorAccent');
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => updateGridConfig({color: preset.hex})}
                          data-studio-tip={`${presetLabel} (${preset.hex})`}
                          className={`h-[22px] px-1.5 rounded-[3px] border inline-flex items-center gap-1 text-[10px] transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--bg-control)] border-[var(--accent)] text-[var(--text-primary)] font-medium'
                              : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}>
                          <span
                            className="w-2.5 h-2.5 rounded-[2px] border border-[var(--border-strong)] shrink-0"
                            style={{backgroundColor: preset.hex}}
                          />
                          <span>{presetLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                  <label
                    data-studio-tip={t('canvas.gridCustomColor')}
                    className="relative w-[22px] h-[22px] rounded-[3px] border border-[var(--border-strong)] hover:border-[var(--text-primary)] cursor-pointer overflow-hidden shrink-0"
                    style={{
                      backgroundColor: normalizeHexColor(
                        gridConfig.color,
                        '#FFFFFF',
                      ),
                    }}>
                    <input
                      type="color"
                      aria-label={t('canvas.gridCustomColor')}
                      value={normalizeHexColor(gridConfig.color, '#FFFFFF')}
                      onChange={(e) =>
                        updateGridConfig({
                          color: normalizeHexColor(e.target.value, '#FFFFFF'),
                        })
                      }
                      className="opacity-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Coordinate Rulers Toggle */}
        {onToggleRulers && (
          <button
            type="button"
            onClick={onToggleRulers}
            data-studio-tip={t('canvas.rulersTitle')}
            aria-label={t('canvas.rulersAria')}
            aria-pressed={showRulers}
            className={`pr-btn-ghost !h-[22px] !px-1 !text-[11px] ${
              showRulers ? 'pr-btn-active' : ''
            }`}>
            <IconRuler size={14} className="shrink-0" />
            <span className="hidden xl:inline">{t('canvas.rulers')}</span>
          </button>
        )}

        {/* Transparency Backdrop Popover */}
        {onBackdropChange && (
          <>
            <div className="pr-divider-v h-3.5 mx-0.5" />
            <div className="relative inline-flex items-center">
              <button
                type="button"
                aria-expanded={activeHudPopover === 'backdrop'}
                aria-haspopup="dialog"
                onClick={() =>
                  setActiveHudPopover((p) =>
                    p === 'backdrop' ? null : 'backdrop',
                  )
                }
                data-studio-tip={t('canvas.backdropTitle', {
                  label: getBackdropButtonLabel(
                    backdrop,
                    customBackdropColor,
                    locale,
                  ),
                })}
                className={`pr-btn-ghost !h-[22px] !px-1 !text-[11px] ${
                  activeHudPopover === 'backdrop'
                    ? 'pr-btn-active'
                    : '!text-[var(--text-primary)]'
                }`}>
                <span
                  className="w-3 h-3 rounded-[2px] border border-[var(--border-strong)] shrink-0"
                  style={{
                    background: getBackdropCssBackground(
                      backdrop,
                      customBackdropColor,
                      4,
                    ),
                  }}
                />
                <span className="max-[640px]:hidden font-mono text-[10px]">
                  {getBackdropButtonLabel(backdrop, customBackdropColor, locale)}
                </span>
                {activeHudPopover === 'backdrop' ? (
                  <UiIconChevronUp size={11} className="text-[var(--text-secondary)]" />
                ) : (
                  <UiIconChevronDown size={11} className="text-[var(--text-secondary)]" />
                )}
              </button>

              {activeHudPopover === 'backdrop' && (
                <div
                  role="dialog"
                  aria-label={t('canvas.backdropDialogAria')}
                  style={{bottom: 'calc(100% + 6px)', right: 0}}
                  className="pr-popover absolute z-30 w-[268px] max-w-[calc(100vw-24px)] p-2.5 space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pr-section-title">
                      {t('canvas.backdropHeading')}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                      {t('canvas.viewOnly')}
                    </span>
                  </div>

                  <BackdropPickerPanel
                    compact
                    backdrop={backdrop}
                    customBackdropColor={customBackdropColor}
                    checkerSize={checkerSize}
                    onBackdropChange={onBackdropChange}
                    onCustomBackdropColorChange={(hex) =>
                      onCustomBackdropColorChange?.(hex)
                    }
                    onCheckerSizeChange={onCheckerSizeChange}
                  />

                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                    {t('canvas.backdropHint')}
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        {/* 3x3 Tile Mode */}
        {onToggleTileMode && (
          <button
            type="button"
            onClick={onToggleTileMode}
            data-studio-tip={t('canvas.tileTitle')}
            aria-label={t('canvas.tileAria')}
            aria-pressed={tileMode}
            className={`pr-btn-ghost !h-[22px] !px-1 font-mono !text-[10px] ${
              tileMode ? 'pr-btn-active' : ''
            }`}>
            <IconTile size={14} className="shrink-0" />
            <span className="hidden lg:inline">3×3</span>
          </button>
        )}

        {/* Clean Canvas Mode Toggle (Tab) */}
        {onToggleCleanCanvas && (
          <>
            <div className="pr-divider-v h-3.5 mx-0.5" />
            <button
              type="button"
              onClick={onToggleCleanCanvas}
              data-studio-tip={
                cleanCanvasMode
                  ? t('canvas.cleanCanvasExitShort')
                  : t('canvas.cleanCanvasEnter')
              }
              aria-label={t('canvas.cleanCanvasAria')}
              aria-pressed={cleanCanvasMode}
              className={`pr-btn-ghost !h-[22px] !w-[22px] !p-0 ${
                cleanCanvasMode ? 'pr-btn-active' : ''
              }`}>
              <IconMaximizeFrame size={14} />
            </button>
          </>
        )}
      </div>
    </div>
  );
});
