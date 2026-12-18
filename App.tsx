import './components/welcome.css';
import {composeSprite, readFinishes} from './engine/compose';
import {WelcomeLandscape} from './components/WelcomeLandscape';
// tslint:disable
/* eslint-disable */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  eventToShortcutString,
  formatShortcutDisplay,
  getEffectiveCommandShortcut,
  isBrowserReservedShortcut,
  isCommandEnabled,
  loadRecentCommandIds,
  loadShortcutOverrides,
  matchCommandForKeyEvent,
  normalizeShortcut,
  saveRecentCommandIds,
  saveShortcutOverrides,
  StudioCommand,
} from './commands/commandRegistry';
import {CommandPalette} from './components/CommandPalette';
import {
  ContextualToolBar,
  EyedropperTarget,
  ProtectBrushMode,
} from './components/ContextualToolBar';
import {DocumentTabBar} from './components/DocumentTabBar';
import {
  DockDragPreviewGhost,
  DockDragSession,
  DockEdgeDropTargets,
  DockSplitter,
  DockZone,
} from './components/DockZone';
import {ErrorBoundary} from './components/ErrorBoundary';
import {ExportDialog} from './components/ExportDialog';
import {ImportCropModal} from './components/ImportCropModal';
import {
  DockPanelBody,
  InspectorFocusSection,
} from './components/InspectorPanel';
import {BatchProgressState} from './components/SpritesheetPanel';
import {
  MenuBar,
  MenuEntry,
  TopLevelMenu,
} from './components/MenuBar';
import {NavigatorPanel} from './components/NavigatorPanel';
import {StudioCanvas} from './components/StudioCanvas';
import {
  ContextMenuItem,
  StudioContextMenu,
} from './components/StudioContextMenu';
import {
  StudioTool,
  ToolIconProtectMask,
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronLeft,
  UiIconChevronUp,
  UiIconClose,
  UiIconDownload,
  UiIconGlobe,
  UiIconHelp,
  UiIconHome,
  UiIconPlay,
  UiIconReset,
  UiIconSettings,
  UiIconUpload,
  UiIconUndo,
  UiIconRedo,
  UiIconImage,
  UiIconArrowRight,
  UiIconVolumeOff,
  UiIconVolumeOn,
} from './components/ToolIcons';
import {
  AboutModal,
  Anchor3x3,
  CanvasSizeModal,
  DEFAULT_PREFERENCES,
  DocumentationModal,
  loadStudioPreferences,
  PreferencesModal,
  PreferencesTabId,
  resizeBufferNearest,
  resizeCanvasWithAnchor,
  ResizeImageModal,
  ResizeMethod,
  SaveAsModal,
  saveStudioPreferences,
  STUDIO_FRAME_RATIOS,
  StudioPreferences,
  UnsavedChangesModal,
} from './components/StudioModals';
import {
  ActiveTaskProgress,
  RecoverableErrorBanner,
  RecoverableErrorState,
  TaskProgressBar,
} from './components/TaskProgressBar';
import {
  BACKDROP_OPTIONS,
  CheckerSize,
  InspectorInteractionProvider,
  loadGridConfig,
  PixelGridConfig,
  saveGridConfig,
  useDismissiblePopover,
} from './components/StudioUI';
import {ToolRail} from './components/ToolRail';
import {ViewModeSelector} from './components/ViewModeSelector';
import {
  activatePanelInZone,
  computeClampedDockMetrics,
  focusPanel,
  hidePanel,
  hideZonePanels,
  isDockPanelId,
  isDockZoneId,
  isPanelHidden,
  isPanelVisuallyActive,
  movePanelToZone,
  showPanel,
  togglePanelVisibility,
  toggleZoneCollapsed,
} from './docking/dockState';
import {
  ALL_DOCK_PANEL_IDS,
  ALL_DOCK_ZONE_IDS,
  CanvasViewportRect,
  DOCK_LIMITS,
  DockLayoutState,
  DockPanelId,
  DockZoneId,
  getDockPanelLabel,
  getDockPanelShortLabel,
  getDockZoneLabel,
  WorkspaceId,
  WorkspacePersistenceState,
} from './docking/dockTypes';
import {
  createAllDefaultWorkspaceLayouts,
  createDefaultWorkspacePersistenceState,
  createWorkspaceDefaultLayout,
  getWorkspaceLabel,
  WORKSPACE_BY_ID,
  WORKSPACES,
} from './docking/workspaces';
import {
  ASSETS_MANIFEST,
  getConfig,
  MAX_ZOOM,
  MIN_ZOOM,
  SAMPLE_SPRITES,
} from './constants';
import {
  computeDocumentDirty,
  createDefaultDocumentViewState,
  createDocumentId,
  disposeDocument,
  duplicateDocument,
  reorderDocuments,
} from './documents/documentStore';
import {DocumentViewState, StudioDocument} from './documents/documentTypes';
import {analyzeImage} from './engine/analysis';
import {
  cloneBuffer,
  countUniqueColors,
  createBuffer,
  hexToRgba,
  rgbaToHex,
} from './engine/color';
import {
  alignSlicesCommonDimensions,
  autoTrimSmart,
  buildSelectionMask,
  clampRectToBounds,
  createDefaultSpritesheetConfig,
  cropBuffer,
  cropMask,
  drawEllipsePixel,
  drawLineBresenham,
  drawRectPixel,
  eraseSelection,
  filterPixelPerfectPoints,
  floodFillPixel,
  getBresenhamPoints,
  getPixel,
  hasAnySelection,
  imageElementToBuffer,
  invertSelectionMask,
  moveSelectedPixels,
  replaceGlobalColor,
  setPixel,
  sliceSpriteSheetByComponents,
  sliceSpriteSheetByConfig,
} from './engine/editor';
import {
  bufferToBlob,
  bufferToDataUrl,
  buildZipBlob,
  dataUrlToBuffer,
  exportPaletteGPL,
  exportPaletteHEX,
  exportPaletteJSON,
  exportPalettePNG,
  packSpriteSheetAndAtlas,
  parseImportedPalette,
  serializeProject,
} from './engine/export';
import {
  applyAutoOutline,
  applyHslContrast,
  AutoOutlineOptions,
  centerSpriteInBuffer,
  cleanFloatingIslands,
  CURATED_PALETTES,
  decontaminateEdgeFringe,
  DEFAULT_HSL_ADJUSTMENTS,
  flipBufferHorizontal,
  flipBufferVertical,
  HslAdjustments,
  isDefaultHsl,
  nudgeBuffer1px,
  padBufferToCanvas,
  PaletteSortMode,
  rotateBuffer90CCW,
  rotateBuffer90CW,
  trimBufferWithMargin,
} from './engine/finishing';
import {
  buffersEqual,
  cloneDefects,
  cloneParams,
  describeParamsDiff,
  DOCUMENT_HISTORY_LIMIT,
  HistoryManager,
  HistorySummary,
  masksEqual,
} from './engine/history';
import {
  applyAlphaThreshold,
  computeModifiedPixelMask,
  computeSuspiciousMask,
  createParamsForProfile,
  decontaminateAlphaHalos,
  deleteColorsFromBuffer,
  detectBorderBackgroundColor,
  extractPalette,
  mergeSelectedColorsInBuffer,
  mergeSimilarColorsInBuffer,
  removeBackgroundDetailed,
  replaceColorsInBuffer,
  runRestorationPipeline,
} from './engine/restoration';
import {
  AnalysisReport,
  BackdropMode,
  BgRemovalMode,
  CropRegion,
  CropTarget,
  DefectKind,
  DetectedDefect,
  DiagnosticOverlayState,
  HistoryCategory,
  HistorySnapshot,
  ImageMetadata,
  PaletteEntry,
  PipelineParams,
  PixelBuffer,
  ProfileId,
  ProjectFile,
  Rect,
  RestorationMetrics,
  RGBA,
  SpriteSlice,
  SpritesheetGridConfig,
  ValidationTestResult,
  ViewMode,
} from './engine/types';
import {
  applySyntheticDegradation,
  DegradationKind,
  runValidationSuite,
} from './engine/validation';
import {
  DocumentSourceKind,
  ensureUniqueDocumentName,
  formatDocumentDisplayName,
  sanitizeExportBaseName,
} from './services/documentNaming';
import {
  loadSavedPalettePresets,
  saveSavedPalettePresets,
  SavedPalettePreset,
} from './services/savedPalettePresets';
import {
  clearWorkspacePersistence,
  loadWorkspacePersistence,
  saveWorkspacePersistence,
} from './services/layoutPersistence';
import {
  formatNumber,
  I18nProvider,
  Locale,
  translateCuratedPaletteLabel,
  translateHistoryLabel,
  translateProfileLabel,
  translateSampleLabel,
  useI18n,
} from './i18n';
import {
  createDefaultDiagnosticOverlays,
  getViewModeMenuLabel,
  hasActiveDiagnosticOverlays,
  isAnalysisViewMode,
  isComparisonViewMode,
  isReadOnlyViewMode,
  MENU_ORDERED_VIEW_MODES,
} from './services/viewModes';
import {getBackdropLabel} from './components/StudioUI';
import {getToolLabel} from './components/ToolRail';
import {getPlatformAdapter} from './platform/platformAdapter';
import {
  applyAppearanceTokens,
  ensureStudioTokensInjected,
  getStudioFrameRect,
  TOKENS,
} from './styles/tokens';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  gameAudio,
  GameState,
  MenuOverlay,
  Overlay,
  useAssets,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const BACKGROUND_MUSIC_URL =
  'https://storage.googleapis.com/assets-gen-playground/musiclibrary/chrome_cobblestone.mp3';

const SHOW_IMPORT_CROP_STORAGE_KEY = 'pixelrestore_show_import_crop';
const RECENT_FILES_STORAGE_KEY = 'pixelrestore_recent_files';
const SHOW_RULERS_STORAGE_KEY = 'pixelrestore_show_rulers';
const CHECKER_SIZE_STORAGE_KEY = 'pixelrestore_checker_size';
const MAX_RECENT_FILES = 8;
const MAX_RECENT_DATAURL_CHARS = 2_000_000;

interface RecentFileEntry {
  id: string;
  name: string;
  width: number;
  height: number;
  timestamp: number;
  sampleId?: string;
  dataUrl?: string;
}

interface InternalPixelClipboard {
  buffer: PixelBuffer;
  originX: number;
  originY: number;
  fromSelection: boolean;
}

type ActiveStudioModal =
  | null
  | 'saveAs'
  | 'preferences'
  | 'resize'
  | 'canvasSize'
  | 'docs'
  | 'about';

function loadRecentFiles(): RecentFileEntry[] {
  try {
    const raw = getPlatformAdapter().storage.getItem(RECENT_FILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentFileEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.width === 'number' &&
          typeof item.height === 'number' &&
          (typeof item.sampleId === 'string' || typeof item.dataUrl === 'string'),
      )
      .slice(0, MAX_RECENT_FILES);
  } catch {
    return [];
  }
}

function saveRecentFiles(entries: RecentFileEntry[]): void {
  const storage = getPlatformAdapter().storage;
  const list = entries.slice(0, MAX_RECENT_FILES);
  while (list.length > 0) {
    try {
      storage.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(list));
      return;
    } catch {
      list.pop();
    }
  }
  try {
    storage.removeItem(RECENT_FILES_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

function extractSelectionRegion(
  buf: PixelBuffer,
  mask: Uint8Array,
): {buffer: PixelBuffer; originX: number; originY: number} | null {
  let minX = buf.width;
  let minY = buf.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      if (mask[y * buf.width + x]) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const out = createBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = minX + x;
      const sy = minY + y;
      if (!mask[sy * buf.width + sx]) continue;
      const si = (sy * buf.width + sx) * 4;
      const di = (y * w + x) * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
    }
  }
  return {buffer: out, originX: minX, originY: minY};
}

interface PendingImportImage {
  buffer: PixelBuffer;
  fileName: string;
  displayLabel: string;
  sourceKind: DocumentSourceKind;
  format: string;
  fileSize: number;
}

function countChangedPixels(a: PixelBuffer | null, b: PixelBuffer | null): number {
  if (!a || !b || a.width !== b.width || a.height !== b.height) return 0;
  let changed = 0;
  const da = a.data;
  const db = b.data;
  for (let i = 0; i < da.length; i += 4) {
    if (
      da[i] !== db[i] ||
      da[i + 1] !== db[i + 1] ||
      da[i + 2] !== db[i + 2] ||
      da[i + 3] !== db[i + 3]
    ) {
      changed += 1;
    }
  }
  return changed;
}

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

// Modular Dockable Layout persistence & clamping handled via docking/dockState & services/layoutPersistence

interface CursorReadoutSnapshot {
  coord: {x: number; y: number} | null;
  rgba: RGBA | null;
}

class CursorReadoutStore {
  private snapshot: CursorReadoutSnapshot = {coord: null, rgba: null};
  private listeners = new Set<() => void>();

  getSnapshot(): CursorReadoutSnapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  update(x: number | null, y: number | null, rgba?: RGBA | null): void {
    const prev = this.snapshot;
    const nextCoord = x === null || y === null ? null : {x, y};
    const nextRgba = !rgba || x === null || y === null ? null : rgba;

    const sameCoord =
      prev.coord === nextCoord ||
      (prev.coord !== null &&
        nextCoord !== null &&
        prev.coord.x === nextCoord.x &&
        prev.coord.y === nextCoord.y);
    const sameRgba =
      prev.rgba === nextRgba ||
      (prev.rgba !== null &&
        nextRgba !== null &&
        prev.rgba[0] === nextRgba[0] &&
        prev.rgba[1] === nextRgba[1] &&
        prev.rgba[2] === nextRgba[2] &&
        prev.rgba[3] === nextRgba[3]);

    if (sameCoord && sameRgba) return;
    this.snapshot = {coord: nextCoord, rgba: nextRgba};
    this.listeners.forEach((fn) => fn());
  }
}

/**
 * Isolated status-bar cursor readout subscriber.
 * Updates at up to 120Hz during canvas pointermove with ZERO re-renders in App or inspector panels!
 */
const StatusBarCursorReadout: React.FC<{store: CursorReadoutStore}> = React.memo(
  ({store}) => {
    const {t} = useI18n();
    const [snap, setSnap] = useState<CursorReadoutSnapshot>(() =>
      store.getSnapshot(),
    );

    useEffect(() => {
      setSnap(store.getSnapshot());
      return store.subscribe(() => setSnap(store.getSnapshot()));
    }, [store]);

    const {coord, rgba} = snap;
    return (
      <>
        <span className="inline-flex items-center gap-1 w-[82px] shrink-0 overflow-hidden whitespace-nowrap">
          <span className="text-[var(--text-secondary)] shrink-0">XY</span>
          <strong
            className={`truncate font-medium ${
              coord ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}>
            {coord ? `${coord.x},${coord.y}` : '—'}
          </strong>
        </span>

        <span className="inline-flex items-center gap-1.5 w-[124px] pl-2.5 border-l border-[var(--border-subtle)] shrink-0 overflow-hidden whitespace-nowrap">
          <i
            className="w-2.5 h-2.5 rounded-[2px] border border-[var(--border-strong)] shrink-0"
            style={{
              background:
                !coord || !rgba
                  ? 'transparent'
                  : rgba[3] < 16
                    ? `repeating-conic-gradient(${TOKENS.canvasCheckerDarkA} 0% 25%, ${TOKENS.canvasCheckerDarkB} 0% 50%) 50% / 5px 5px`
                    : rgbaToHex(rgba[0], rgba[1], rgba[2]),
            }}
          />
          <strong
            className={`w-[58px] shrink-0 truncate font-medium ${
              coord && rgba
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)]'
            }`}>
            {!coord || !rgba
              ? '—'
              : rgba[3] < 16
                ? t('status.transparent')
                : rgbaToHex(rgba[0], rgba[1], rgba[2])}
          </strong>
          <span
            className={`w-[30px] text-right shrink-0 ${
              coord && rgba
                ? 'text-[var(--text-secondary)]'
                : 'text-[var(--text-muted)]'
            }`}>
            {coord && rgba ? `α${rgba[3]}` : 'α—'}
          </span>
        </span>
      </>
    );
  },
);

interface DirectTouchState {
  usingTouch: boolean;
}

const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

function useTouchMode(touch: React.MutableRefObject<DirectTouchState>): boolean {
  const [showTouchMode, setShowTouchMode] = useState(isCoarsePointer);
  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      setShowTouchMode(isTouch);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      touch.current.usingTouch = false;
      setShowTouchMode(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);
  return showTouchMode;
}

function PixelRestoreStudio() {
  // --- MULTILINGUAL (i18n) ---
  const {locale, setLocale, t} = useI18n();

  const degradationLabels = useMemo<Record<DegradationKind, string>>(
    () => ({
      bilinear4x: t('inspector.degrade.bilinear4x'),
      nonInteger37x: t('inspector.degrade.nonInteger37x'),
      blurAndHalo: t('inspector.degrade.blurAndHalo'),
      chromaticNoise: t('inspector.degrade.chromaticNoise'),
      subpixelShift: t('inspector.degrade.subpixelShift'),
      jpegCompression: t('inspector.degrade.jpegCompression'),
    }),
    [t],
  );

  const keyboardShortcuts = useMemo<Array<{keys: string; action: string}>>(
    () => [
      {keys: 'Ctrl+K', action: t('shortcuts.row.palette')},
      {keys: 'Ctrl+O', action: t('shortcuts.row.openImage')},
      {keys: 'Ctrl+Shift+O', action: t('shortcuts.row.openProject')},
      {keys: t('shortcuts.keys.save'), action: t('shortcuts.row.saveProject')},
      {keys: t('shortcuts.keys.export'), action: t('shortcuts.row.export')},
      {keys: 'Ctrl+W', action: t('shortcuts.row.closeDoc')},
      {keys: 'Ctrl+Z / Ctrl+Y', action: t('shortcuts.row.undoRedo')},
      {keys: 'Ctrl+X / C / V', action: t('shortcuts.row.clipboard')},
      {keys: 'Ctrl+,', action: t('shortcuts.row.prefs')},
      {keys: 'Alt+1 – Alt+6', action: t('shortcuts.row.workspaces')},
      {keys: 'Alt+R', action: t('shortcuts.row.autoRestore')},
      {keys: '1 – 9', action: t('shortcuts.row.views')},
      {keys: '0 / Ctrl+1', action: t('shortcuts.row.native1x')},
      {keys: 'Ctrl+0 / Home', action: t('shortcuts.row.fitCenter')},
      {keys: "' / Shift+R", action: t('shortcuts.row.gridRulers')},
      {keys: 'Tab / F11', action: t('shortcuts.row.cleanFullscreen')},
      {keys: 'F2', action: t('shortcuts.row.inspector')},
      {keys: 'B / E / G / I / R', action: t('shortcuts.row.drawTools')},
      {keys: 'L / U / O / P', action: t('shortcuts.row.shapeTools')},
      {keys: 'C / M / W / S / V', action: t('shortcuts.row.selectTools')},
      {keys: t('shortcuts.keys.nav'), action: t('shortcuts.row.navTools')},
      {keys: t('shortcuts.keys.del'), action: t('shortcuts.row.deleteSel')},
      {keys: t('shortcuts.keys.altClick'), action: t('shortcuts.row.altClick')},
      {keys: 'X / D', action: t('shortcuts.row.swapResetColors')},
      {keys: '+ / - / ?', action: t('shortcuts.row.zoomHelp')},
    ],
    [t],
  );

  // --- PLAYGROUND SDK INTEGRATION ---
  const isPlaygroundHost =
    window.location.hostname === 'test.com' ||
    (window as any).__PLAYGROUND_PREVIEW__ === true;
  const {sdk, isReady} = usePlayground({
    enabled: isPlaygroundHost,
  });
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const isMobile = useIsMobile();
  const touchRef = useRef<DirectTouchState>({usingTouch: isCoarsePointer()});
  useTouchMode(touchRef);

  const studioFrameRef = useRef<HTMLDivElement>(null);
  const [frameSize, setFrameSize] = useState<{w: number; h: number}>(() => {
    if (typeof window === 'undefined') return {w: 1280, h: 720};
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const prefs = loadStudioPreferences();
    if (!prefs.lockStudioAspectRatio) return {w: vw, h: vh};
    const ratio = STUDIO_FRAME_RATIOS[prefs.studioAspectRatio];
    const scale = Math.min(
      vw / ratio.width, vh / ratio.height, 'fixed' in ratio ? 1 : Infinity,
    );
    return {
      w: Math.round(ratio.width * scale),
      h: Math.round(ratio.height * scale),
    };
  });
  useEffect(() => {
    const el = studioFrameRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 16 || r.height < 16) return;
      const nw = Math.round(r.width);
      const nh = Math.round(r.height);
      setFrameSize((prev) =>
        prev.w === nw && prev.h === nh ? prev : {w: nw, h: nh},
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const isNarrowDrawerMode = isMobile || frameSize.w < 860;

  // --- PRELOAD SAMPLE ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  useEffect(() => {
    if (!isPlaygroundHost) ensureStudioTokensInjected();
  }, [isPlaygroundHost]);

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- STUDIO OVERLAY & AUDIO STATES ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [helpModalTab, setHelpModalTab] = useState<'shortcuts' | 'guide'>('shortcuts');
  const [sfxMuted, setSfxMuted] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(true);
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  // --- MULTI-DOCUMENT TABS STATE ---
  const [openDocuments, setOpenDocuments] = useState<StudioDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>('');
  const openDocumentsRef = useRef<StudioDocument[]>([]);
  openDocumentsRef.current = openDocuments;
  const activeDocIdRef = useRef<string>('');
  activeDocIdRef.current = activeDocId;

  // --- ACTIVE DOCUMENT STATE ---
  const [metadata, setMetadata] = useState<ImageMetadata>({
    name: 'sample_crystal_slime.png',
    format: 'PNG',
    width: 619,
    height: 414,
    uniqueColors: 0,
    hasTransparency: true,
    partialAlphaCount: 0,
    fileSize: 0,
  });

  const [sourceBuffer, setSourceBuffer] = useState<PixelBuffer>(() =>
    createBuffer(32, 32),
  );
  const [masterSourceBuffer, setMasterSourceBuffer] = useState<PixelBuffer | null>(null);
  const [masterMetadata, setMasterMetadata] = useState<ImageMetadata | null>(null);
  const [logicalBuffer, setLogicalBuffer] = useState<PixelBuffer>(() =>
    createBuffer(32, 32),
  );
  const [modifiedMask, setModifiedMask] = useState<Uint8Array | null>(null);
  const [protectMask, setProtectMask] = useState<Uint8Array>(() => new Uint8Array(32 * 32));
  const [selectionMask, setSelectionMask] = useState<Uint8Array | null>(null);

  const [analysis, setAnalysis] = useState<AnalysisReport | null>(null);
  const [params, setParams] = useState<PipelineParams>(() =>
    createParamsForProfile('balanced', 32, 32, 0, 0, {
      interpStrength: getConfig('defaultInterpolationStrength'),
      targetColors: getConfig('defaultPaletteColors'),
      alphaThreshold: getConfig('defaultAlphaThreshold'),
      artifactSensitivity: getConfig('defaultArtifactSensitivity'),
      protectDetails: getConfig('defaultProtectDetails'),
    }),
  );
  const [metrics, setMetrics] = useState<RestorationMetrics | null>(null);
  const [palette, setPalette] = useState<PaletteEntry[]>([]);
  const [defects, setDefects] = useState<DetectedDefect[]>([]);
  const [selectedDefectId, setSelectedDefectId] = useState<string | null>(null);

  // Independent per-document HistoryManager (capped at 80 steps, reference-shared source)
  const historyManagerRef = useRef<HistoryManager>(
    new HistoryManager(DOCUMENT_HISTORY_LIMIT),
  );
  const [historyUi, setHistoryUi] = useState<{
    entries: HistorySummary[];
    index: number;
    savedIndex: number;
    isDirty: boolean;
    hasPending: boolean;
  }>({entries: [], index: -1, savedIndex: 0, isDirty: false, hasPending: false});

  // Queue of dirty document IDs awaiting unsaved-changes confirmation before closing
  const [pendingCloseQueue, setPendingCloseQueue] = useState<string[]>([]);
  const pendingCloseQueueRef = useRef<string[]>([]);
  pendingCloseQueueRef.current = pendingCloseQueue;

  // Aspect Ratio Lock
  const [lockAspectRatio, setLockAspectRatio] = useState<boolean>(true);
  const [lockedAspectRatio, setLockedAspectRatio] = useState<number>(619 / 414);

  // Curated palettes, custom palette sort/order & non-destructive HSL grading
  const [activeCuratedPaletteId, setActiveCuratedPaletteId] = useState<string | null>(null);
  const [paletteSortMode, setPaletteSortMode] = useState<PaletteSortMode>('frequency');
  const [customPaletteOrder, setCustomPaletteOrder] = useState<string[]>([]);
  const [hslAdj, setHslAdj] = useState<HslAdjustments>(DEFAULT_HSL_ADJUSTMENTS);

  // Diagnostic overlays & defect locator reticle (ALWAYS default false)
  const [diagnosticOverlays, setDiagnosticOverlays] =
    useState<DiagnosticOverlayState>(() => createDefaultDiagnosticOverlays());
  const [locateTarget, setLocateTarget] = useState<{
    x: number;
    y: number;
    token: number;
  } | null>(null);

  // Spritesheet slicing config, live preview, slices, async batch & Validation
  const [spritesheetConfig, setSpritesheetConfig] =
    useState<SpritesheetGridConfig>(() => createDefaultSpritesheetConfig(32, 32));
  const [slices, setSlices] = useState<SpriteSlice[]>([]);
  const [alignBatchCommonDims, setAlignBatchCommonDims] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<BatchProgressState>({
    running: false,
    current: 0,
    total: 0,
  });
  const batchCancelRef = useRef<boolean>(false);
  const [validationResults, setValidationResults] = useState<ValidationTestResult[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Persistent Studio Preferences, Recent Files, Modals & Desktop Shell State
  const [preferences, setPreferences] = useState<StudioPreferences>(() =>
    loadStudioPreferences(),
  );
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const [savedPalettePresets, setSavedPalettePresets] = useState<
    SavedPalettePreset[]
  >(() => loadSavedPalettePresets());

  // Apply live appearance tokens (surface theme, restrained accent, density) on mount & update
  useEffect(() => {
    applyAppearanceTokens({
      surfaceTheme: preferences.surfaceTheme,
      accentPreset: preferences.accentPreset,
      uiDensity: preferences.uiDensity,
    });
  }, [preferences.surfaceTheme, preferences.accentPreset, preferences.uiDensity]);

  const [recentGrid, setRecentGrid] = useState(false);
  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>(() =>
    loadRecentFiles(),
  );
  const [activeModal, setActiveModal] = useState<ActiveStudioModal>(null);
  const activeModalRef = useRef<ActiveStudioModal>(null);
  activeModalRef.current = activeModal;
  const [preferencesInitialTab, setPreferencesInitialTab] =
    useState<PreferencesTabId>('general');

  // Command Palette, Export Dialog, Canvas Context Menu, Keybindings & Task Progress
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const commandPaletteOpenRef = useRef(false);
  commandPaletteOpenRef.current = commandPaletteOpen;

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const exportDialogOpenRef = useRef(false);
  exportDialogOpenRef.current = exportDialogOpen;

  const [shortcutOverrides, setShortcutOverrides] = useState<
    Record<string, string>
  >(() => loadShortcutOverrides());
  const shortcutOverridesRef = useRef(shortcutOverrides);
  shortcutOverridesRef.current = shortcutOverrides;

  const [recentCommandIds, setRecentCommandIds] = useState<string[]>(() =>
    loadRecentCommandIds(),
  );

  const [canvasContextMenu, setCanvasContextMenu] = useState<{
    x: number;
    y: number;
    lx: number | null;
    ly: number | null;
    rgba: RGBA | null;
  } | null>(null);
  const canvasContextMenuRef = useRef(canvasContextMenu);
  canvasContextMenuRef.current = canvasContextMenu;

  const [activeTask, setActiveTask] = useState<ActiveTaskProgress | null>(null);
  const activeTaskRef = useRef<ActiveTaskProgress | null>(null);
  activeTaskRef.current = activeTask;
  const taskAbortRef = useRef<AbortController | null>(null);

  const [recoverableError, setRecoverableError] =
    useState<RecoverableErrorState | null>(null);

  const [toolbarVisible, setToolbarVisible] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    getPlatformAdapter().window.isFullscreen(),
  );
  const [inspectorFocusReq, setInspectorFocusReq] = useState<{
    section: InspectorFocusSection;
    token: number;
  } | null>(null);
  const isMenuBarOpenRef = useRef(false);
  const pixelClipboardRef = useRef<InternalPixelClipboard | null>(null);

  // --- PER-WORKSPACE INDEPENDENT DOCKING LAYOUT STATE (v5 Persistence, Zero Doc Side-Effects) ---
  const [workspaceStore, setWorkspaceStore] = useState<WorkspacePersistenceState>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const fw = Math.round(Math.min(vw, (vh * 16) / 9));
    const fh = Math.round(Math.min(vh, (vw * 9) / 16));
    return loadWorkspacePersistence(createDefaultWorkspacePersistenceState(fh, fw));
  });
  const workspaceStoreRef = useRef(workspaceStore);
  workspaceStoreRef.current = workspaceStore;

  const activeWorkspace: WorkspaceId = workspaceStore.activeWorkspace;
  const activeWorkspaceDef = WORKSPACE_BY_ID[activeWorkspace] ?? WORKSPACES[0];
  const dockLayout: DockLayoutState =
    workspaceStore.layoutsByWorkspace[activeWorkspace];
  const dockLayoutRef = useRef(dockLayout);
  dockLayoutRef.current = dockLayout;

  const [showAllToolsOverride, setShowAllToolsOverride] = useState<boolean>(false);

  // Updates ONLY the active workspace's layout inside workspaceStore.layoutsByWorkspace[X]
  const setDockLayout = useCallback(
    (
      updater: DockLayoutState | ((prev: DockLayoutState) => DockLayoutState),
    ) => {
      setWorkspaceStore((prevStore) => {
        const wsId = prevStore.activeWorkspace;
        const currentLayout = prevStore.layoutsByWorkspace[wsId];
        const nextLayout =
          typeof updater === 'function' ? updater(currentLayout) : updater;
        if (nextLayout === currentLayout) return prevStore;
        return {
          ...prevStore,
          layoutsByWorkspace: {
            ...prevStore.layoutsByWorkspace,
            [wsId]: {...nextLayout, activeWorkspace: wsId},
          },
        };
      });
    },
    [],
  );

  // Debounced auto-save (~150ms) on every workspace / layout mutation
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveWorkspacePersistence(workspaceStore);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [workspaceStore]);

  const workspaceBodyRef = useRef<HTMLDivElement>(null);
  const [workspaceSize, setWorkspaceSize] = useState<{w: number; h: number}>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? Math.max(400, window.innerHeight - 112) : 600,
  }));

  useEffect(() => {
    const el = workspaceBodyRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const nw = Math.max(320, Math.round(r.width));
      const nh = Math.max(240, Math.round(r.height));
      setWorkspaceSize((prev) =>
        prev.w === nw && prev.h === nh ? prev : {w: nw, h: nh},
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [mobileDrawerPanel, setMobileDrawerPanel] =
    useState<DockPanelId>('restoration');
  const [panelRecoveryOpen, setPanelRecoveryOpen] = useState<boolean>(false);
  const [panelRecoveryPos, setPanelRecoveryPos] = useState<{left: number; bottom: number}>({
    left: 8,
    bottom: 32,
  });
  const panelRecoveryRef = useRef<HTMLDivElement>(null);
  const panelRecoveryBtnRef = useRef<HTMLButtonElement>(null);

  useDismissiblePopover(
    panelRecoveryOpen,
    () => setPanelRecoveryOpen(false),
    [panelRecoveryRef],
  );

  // Live main canvas viewport rectangle for NavigatorPanel
  const [mainCanvasViewportRect, setMainCanvasViewportRect] =
    useState<CanvasViewportRect | null>(null);
  const mainCanvasViewportRectRef = useRef<CanvasViewportRect | null>(null);
  mainCanvasViewportRectRef.current = mainCanvasViewportRect;

  // Pointer-event Tab Dragging session (zero HTML5 DnD dependency)
  const [dockDrag, setDockDrag] = useState<DockDragSession | null>(null);
  const dockDragRef = useRef<DockDragSession | null>(null);
  dockDragRef.current = dockDrag;

  useEffect(() => {
    return getPlatformAdapter().window.subscribeFullscreen((fs) =>
      setIsFullscreen(fs),
    );
  }, []);

  // Viewport & Tools
  const [viewMode, setViewMode] = useState<ViewMode>('slider');
  const [backdrop, setBackdrop] = useState<BackdropMode>(
    () => loadStudioPreferences().defaultBackdrop,
  );
  const [customBackdropColor, setCustomBackdropColor] = useState('#6EA87F');
  const [checkerSize, setCheckerSize] = useState<CheckerSize>(() => {
    try {
      const saved = getPlatformAdapter().storage.getItem(CHECKER_SIZE_STORAGE_KEY);
      if (saved === 'small' || saved === 'medium' || saved === 'large') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return loadStudioPreferences().checkerSize;
  });
  const [gridConfig, setGridConfig] = useState<PixelGridConfig>(() =>
    loadGridConfig(
      getConfig('defaultShowGrid'),
      loadStudioPreferences().autoPixelGrid,
    ),
  );
  const gridConfigRef = useRef(gridConfig);
  gridConfigRef.current = gridConfig;

  const [showRulers, setShowRulers] = useState<boolean>(() => {
    try {
      return (
        getPlatformAdapter().storage.getItem(SHOW_RULERS_STORAGE_KEY) === 'true'
      );
    } catch {
      return false;
    }
  });
  const [cleanCanvasMode, setCleanCanvasMode] = useState<boolean>(false);
  const cleanCanvasModeRef = useRef(cleanCanvasMode);
  cleanCanvasModeRef.current = cleanCanvasMode;
  const [centerToken, setCenterToken] = useState(0);
  const [overlayOpacity, setOverlayOpacity] = useState(0.5);

  const [activeTool, setActiveTool] = useState<StudioTool>('pencil');
  const [cropTarget, setCropTarget] = useState<CropTarget>('source');
  const [cropRect, setCropRect] = useState<Rect | null>(null);
  const [savedCropRegions, setSavedCropRegions] = useState<CropRegion[]>([]);
  const prevToolBeforeCropRef = useRef<StudioTool>('pencil');
  const [activeColor, setActiveColor] = useState<RGBA>([120, 183, 213, 255]);
  const [secondaryColor, setSecondaryColor] = useState<RGBA>([27, 29, 33, 255]);
  const [symH, setSymH] = useState(false);
  const [symV, setSymV] = useState(false);

  // Contextual tool options
  const [fillMode, setFillMode] = useState<'paint' | 'erase'>('paint');
  const [fillContiguous, setFillContiguous] = useState(true);
  const [fillTolerance, setFillTolerance] = useState(12);
  const [brushSize, setBrushSize] = useState<1 | 2 | 3>(1);
  const [pixelPerfect, setPixelPerfect] = useState(true);
  const [rectFilled, setRectFilled] = useState(false);
  const [replaceTolerance, setReplaceTolerance] = useState(8);
  const [wandTolerance, setWandTolerance] = useState(16);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [eyedropperTarget, setEyedropperTarget] =
    useState<EyedropperTarget>('primary');
  const [protectBrushSize, setProtectBrushSize] = useState<1 | 2 | 3>(1);
  const [protectMode, setProtectMode] = useState<ProtectBrushMode>('protect');
  const [pickingBgColor, setPickingBgColor] = useState(false);
  const [bgSeedCoord, setBgSeedCoord] = useState<{x: number; y: number} | null>(null);
  const [tileMode, setTileMode] = useState(false);

  const [zoom, setZoom] = useState(8);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [splitPos, setSplitPos] = useState(0.5);
  const [fitToken, setFitToken] = useState(0);
  const [cursorReadoutStore] = useState(() => new CursorReadoutStore());
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [altHeld, setAltHeld] = useState(false);

  // Zero-re-render pointermove telemetry dispatch into isolated StatusBarCursorReadout
  const handleHoverCoord = useCallback(
    (x: number | null, y: number | null, rgba?: RGBA | null) => {
      cursorReadoutStore.update(x, y, rgba);
    },
    [cursorReadoutStore],
  );

  const [toast, setToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // Import Crop Modal
  const [pendingImport, setPendingImport] = useState<PendingImportImage | null>(null);
  const pendingImportRef = useRef<PendingImportImage | null>(null);
  pendingImportRef.current = pendingImport;
  const [showImportCropPref, setShowImportCropPref] = useState<boolean>(() => {
    try {
      const prefs = loadStudioPreferences();
      const saved = getPlatformAdapter().storage.getItem(
        SHOW_IMPORT_CROP_STORAGE_KEY,
      );
      if (saved !== null) return saved === 'true';
      return prefs.showCropOnImport;
    } catch {
      return true;
    }
  });
  const showImportCropPrefRef = useRef(showImportCropPref);
  showImportCropPrefRef.current = showImportCropPref;

  const handleToggleShowImportCropPref = useCallback((show: boolean) => {
    setShowImportCropPref(show);
    showImportCropPrefRef.current = show;
    setPreferences((prev) => {
      const next = {...prev, showCropOnImport: show};
      saveStudioPreferences(next);
      return next;
    });
    try {
      getPlatformAdapter().storage.setItem(
        SHOW_IMPORT_CROP_STORAGE_KEY,
        String(show),
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleUpdatePreferences = useCallback((next: StudioPreferences) => {
    const prev = preferencesRef.current;
    setPreferences(next);
    preferencesRef.current = next;
    saveStudioPreferences(next);
    if (next.showCropOnImport !== showImportCropPrefRef.current) {
      setShowImportCropPref(next.showCropOnImport);
      showImportCropPrefRef.current = next.showCropOnImport;
      try {
        getPlatformAdapter().storage.setItem(
          SHOW_IMPORT_CROP_STORAGE_KEY,
          String(next.showCropOnImport),
        );
      } catch {
        // Ignore storage errors
      }
    }
    if (next.defaultBackdrop !== prev.defaultBackdrop) {
      setBackdrop(next.defaultBackdrop);
    }
    if (next.checkerSize !== prev.checkerSize) {
      setCheckerSize(next.checkerSize);
      try {
        getPlatformAdapter().storage.setItem(
          CHECKER_SIZE_STORAGE_KEY,
          next.checkerSize,
        );
      } catch {
        // Ignore storage errors
      }
    }
    if (next.autoPixelGrid !== prev.autoPixelGrid) {
      setGridConfig((cur) => {
        const updated = {...cur, autoShowAboveZoom: next.autoPixelGrid};
        saveGridConfig(updated);
        return updated;
      });
    }
  }, []);

  const handleCheckerSizeChange = useCallback((size: CheckerSize) => {
    setCheckerSize(size);
    setPreferences((prev) => {
      if (prev.checkerSize === size) return prev;
      const next = {...prev, checkerSize: size};
      saveStudioPreferences(next);
      return next;
    });
    try {
      getPlatformAdapter().storage.setItem(CHECKER_SIZE_STORAGE_KEY, size);
    } catch {
      // Ignore storage errors
    }
    gameAudio.playCrispClick();
  }, []);

  const handleGridConfigChange = useCallback((next: PixelGridConfig) => {
    setGridConfig(next);
    gridConfigRef.current = next;
    saveGridConfig(next);
    if (next.autoShowAboveZoom !== preferencesRef.current.autoPixelGrid) {
      const updatedPrefs = {
        ...preferencesRef.current,
        autoPixelGrid: next.autoShowAboveZoom,
      };
      setPreferences(updatedPrefs);
      preferencesRef.current = updatedPrefs;
      saveStudioPreferences(updatedPrefs);
    }
  }, []);

  const handleToggleGrid = useCallback(() => {
    const cur = gridConfigRef.current;
    const next = {...cur, enabled: !cur.enabled};
    handleGridConfigChange(next);
    gameAudio.playCrispClick();
  }, [handleGridConfigChange]);

  const handleToggleRulers = useCallback(() => {
    setShowRulers((prev) => {
      const next = !prev;
      try {
        getPlatformAdapter().storage.setItem(
          SHOW_RULERS_STORAGE_KEY,
          String(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    gameAudio.playCrispClick();
  }, []);

  const handleCenterView = useCallback(() => {
    setPanX(0);
    setPanY(0);
    setCenterToken((t) => t + 1);
    gameAudio.playCrispClick();
  }, []);

  // Single Source of Truth for exiting analysis/comparison/diagnostic overlays cleanly to Restored
  const handleExitToRestored = useCallback(() => {
    setViewMode('restored');
    setDiagnosticOverlays(createDefaultDiagnosticOverlays());
    setSelectedDefectId(null);
    setLocateTarget(null);
    gameAudio.playCrispClick();
  }, []);

  const handleSelectViewMode = useCallback(
    (nextMode: ViewMode, options?: {toggleOffIfSame?: boolean}) => {
      if (options?.toggleOffIfSame && viewModeRef.current === nextMode) {
        handleExitToRestored();
        return;
      }
      if (nextMode === 'restored') {
        handleExitToRestored();
        return;
      }
      if (nextMode === 'original') {
        setViewMode('original');
        setDiagnosticOverlays(createDefaultDiagnosticOverlays());
        setSelectedDefectId(null);
        setLocateTarget(null);
        gameAudio.playCrispClick();
        return;
      }
      setViewMode(nextMode);
      gameAudio.playCrispClick();
    },
    [handleExitToRestored],
  );

  const handleToggleNative1x = useCallback(() => {
    if (viewModeRef.current === 'native1x') {
      handleExitToRestored();
      setFitToken((t) => t + 1);
    } else {
      setViewMode('native1x');
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setCenterToken((t) => t + 1);
      gameAudio.playCrispClick();
    }
  }, [handleExitToRestored]);

  // Clean Canvas Mode (Tab): temporarily hides all dock zones + tool rail without mutating persisted dockLayout
  const handleToggleCleanCanvas = useCallback(() => {
    setCleanCanvasMode((prev) => !prev);
    gameAudio.playCrispClick();
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const strokeBufRef = useRef<PixelBuffer | null>(null);
  const strokeBaseBufRef = useRef<PixelBuffer | null>(null);
  const strokeRawPointsRef = useRef<Array<{x: number; y: number}>>([]);
  const strokeLastRef = useRef<{x: number; y: number} | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  // Refs for fresh state capture inside callbacks & multi-doc switching
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const sourceBufferRef = useRef(sourceBuffer);
  sourceBufferRef.current = sourceBuffer;
  const masterSourceBufferRef = useRef(masterSourceBuffer);
  masterSourceBufferRef.current = masterSourceBuffer;
  const masterMetadataRef = useRef(masterMetadata);
  masterMetadataRef.current = masterMetadata;
  const metadataRef = useRef(metadata);
  metadataRef.current = metadata;
  const logicalBufferRef = useRef(logicalBuffer);
  logicalBufferRef.current = logicalBuffer;
  const protectMaskRef = useRef(protectMask);
  protectMaskRef.current = protectMask;
  const selectionMaskRef = useRef(selectionMask);
  selectionMaskRef.current = selectionMask;
  const defectsRef = useRef(defects);
  defectsRef.current = defects;
  const modifiedMaskRef = useRef(modifiedMask);
  modifiedMaskRef.current = modifiedMask;
  const analysisRef = useRef(analysis);
  analysisRef.current = analysis;
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const paletteRef = useRef(palette);
  paletteRef.current = palette;
  const selectedDefectIdRef = useRef(selectedDefectId);
  selectedDefectIdRef.current = selectedDefectId;
  const slicesRef = useRef(slices);
  slicesRef.current = slices;
  const savedCropRegionsRef = useRef(savedCropRegions);
  savedCropRegionsRef.current = savedCropRegions;
  const lockAspectRatioRef = useRef(lockAspectRatio);
  lockAspectRatioRef.current = lockAspectRatio;
  const lockedAspectRatioRef = useRef(lockedAspectRatio);
  lockedAspectRatioRef.current = lockedAspectRatio;
  const activeCuratedPaletteIdRef = useRef(activeCuratedPaletteId);
  activeCuratedPaletteIdRef.current = activeCuratedPaletteId;
  const paletteSortModeRef = useRef(paletteSortMode);
  paletteSortModeRef.current = paletteSortMode;
  const customPaletteOrderRef = useRef(customPaletteOrder);
  customPaletteOrderRef.current = customPaletteOrder;
  const diagnosticOverlaysRef = useRef(diagnosticOverlays);
  diagnosticOverlaysRef.current = diagnosticOverlays;
  const spritesheetConfigRef = useRef(spritesheetConfig);
  spritesheetConfigRef.current = spritesheetConfig;
  const hslAdjRef = useRef(hslAdj);
  hslAdjRef.current = hslAdj;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panXRef = useRef(panX);
  panXRef.current = panX;
  const panYRef = useRef(panY);
  panYRef.current = panY;
  const splitPosRef = useRef(splitPos);
  splitPosRef.current = splitPos;
  const overlayOpacityRef = useRef(overlayOpacity);
  overlayOpacityRef.current = overlayOpacity;
  const tileModeRef = useRef(tileMode);
  tileModeRef.current = tileMode;
  const showRulersRef = useRef(showRulers);
  showRulersRef.current = showRulers;
  const backdropRef = useRef(backdrop);
  backdropRef.current = backdrop;
  const customBackdropColorRef = useRef(customBackdropColor);
  customBackdropColorRef.current = customBackdropColor;
  const checkerSizeRef = useRef(checkerSize);
  checkerSizeRef.current = checkerSize;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const cropTargetRef = useRef(cropTarget);
  cropTargetRef.current = cropTarget;
  const cropRectRef = useRef(cropRect);
  cropRectRef.current = cropRect;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;

  const isSourceCropped = useMemo(
    () =>
      masterSourceBuffer !== null &&
      sourceBuffer !== masterSourceBuffer &&
      !buffersEqual(sourceBuffer, masterSourceBuffer),
    [sourceBuffer, masterSourceBuffer],
  );

  const suppressPipelineRef = useRef(false);
  const pendingParamCommitRef = useRef<{
    key: string;
    snapshot: HistorySnapshot;
  } | null>(null);
  const paramDebounceTimerRef = useRef<number | null>(null);
  const protectStrokeBaseRef = useRef<Uint8Array | null>(null);
  const protectLastRef = useRef<{x: number; y: number} | null>(null);
  const initializedSampleRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const recordRecentFile = useCallback(
    (entry: {
      name: string;
      buffer: PixelBuffer;
      sampleId?: string | null;
    }) => {
      const id = entry.sampleId
        ? `sample:${entry.sampleId}`
        : `img:${entry.name}:${entry.buffer.width}x${entry.buffer.height}`;

      let dataUrl: string | undefined;
      if (!entry.sampleId) {
        try {
          const url = bufferToDataUrl(entry.buffer, 1, 'image/png');
          if (url.length <= MAX_RECENT_DATAURL_CHARS) {
            dataUrl = url;
          } else {
            return;
          }
        } catch {
          return;
        }
      }

      const nextItem: RecentFileEntry = {
        id,
        name: entry.name,
        width: entry.buffer.width,
        height: entry.buffer.height,
        timestamp: Date.now(),
        sampleId: entry.sampleId ?? undefined,
        dataUrl,
      };

      setRecentFiles((prev) => {
        const filtered = prev.filter((r) => r.id !== id);
        const updated = [nextItem, ...filtered].slice(0, MAX_RECENT_FILES);
        saveRecentFiles(updated);
        return updated;
      });
    },
    [],
  );

  const handleClearRecentFiles = useCallback(() => {
    setRecentFiles([]);
    try {
      getPlatformAdapter().storage.removeItem(RECENT_FILES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    gameAudio.playCrispClick();
    showToast(t('toast.recentCleared'));
  }, [showToast, t]);

  const syncHistoryUi = useCallback(() => {
    const hm = historyManagerRef.current;
    const hasPending = pendingParamCommitRef.current !== null;
    const isDirty = computeDocumentDirty(hm, hasPending);
    setHistoryUi({
      entries: hm.getSummaries(),
      index: hm.index,
      savedIndex: hm.savedHistoryIndex,
      isDirty,
      hasPending,
    });
    const curId = activeDocIdRef.current;
    if (curId) {
      const updated = openDocumentsRef.current.map((doc) =>
        doc.id !== curId
          ? doc
          : doc.dirty === isDirty && doc.savedHistoryIndex === hm.savedHistoryIndex
            ? doc
            : {
                ...doc,
                dirty: isDirty,
                savedHistoryIndex: hm.savedHistoryIndex,
              },
      );
      if (updated !== openDocumentsRef.current) {
        openDocumentsRef.current = updated;
        setOpenDocuments(updated);
      }
    }
  }, []);

  const clearPendingParamTimer = useCallback(() => {
    if (paramDebounceTimerRef.current !== null) {
      window.clearTimeout(paramDebounceTimerRef.current);
      paramDebounceTimerRef.current = null;
    }
  }, []);

  const flushPendingParamHistory = useCallback(() => {
    clearPendingParamTimer();
    const pending = pendingParamCommitRef.current;
    if (!pending) return;
    pendingParamCommitRef.current = null;
    historyManagerRef.current.push(pending.snapshot);
    syncHistoryUi();
  }, [clearPendingParamTimer, syncHistoryUi]);

  useEffect(() => {
    return () => {
      if (paramDebounceTimerRef.current !== null) {
        window.clearTimeout(paramDebounceTimerRef.current);
      }
    };
  }, []);

  // --- MULTI-DOCUMENT HELPER: O(1) ZERO-COPY SNAPSHOT OF ACTIVE TAB ---
  const captureCurrentViewState = useCallback(
    (hasFittedOnce = true): DocumentViewState => ({
      viewMode: viewModeRef.current,
      zoom: zoomRef.current,
      panX: panXRef.current,
      panY: panYRef.current,
      splitPos: splitPosRef.current,
      overlayOpacity: overlayOpacityRef.current,
      tileMode: tileModeRef.current,
      showRulers: showRulersRef.current,
      gridConfig: {...gridConfigRef.current},
      backdrop: backdropRef.current,
      customBackdropColor: customBackdropColorRef.current,
      checkerSize: checkerSizeRef.current,
      hasFittedOnce,
    }),
    [],
  );

  const snapshotActiveDocIntoList = useCallback((): StudioDocument[] => {
    const curId = activeDocIdRef.current;
    if (!curId) return openDocumentsRef.current;
    const hm = historyManagerRef.current;
    const isDirty = computeDocumentDirty(hm, pendingParamCommitRef.current !== null);
    const nextList = openDocumentsRef.current.map((doc) =>
      doc.id !== curId
        ? doc
        : {
            ...doc,
            dirty: isDirty,
            savedHistoryIndex: hm.savedHistoryIndex,
            metadata: metadataRef.current,
            sourceImage: sourceBufferRef.current,
            masterOriginalImage:
              masterSourceBufferRef.current ?? doc.masterOriginalImage,
            masterMetadata: masterMetadataRef.current ?? doc.masterMetadata,
            restoredImage: logicalBufferRef.current,
            modifiedMask: modifiedMaskRef.current,
            protectionMask: protectMaskRef.current,
            selectionMask: selectionMaskRef.current,
            analysis: analysisRef.current,
            config: paramsRef.current,
            restorationReport: metricsRef.current,
            palette: paletteRef.current,
            defects: defectsRef.current,
            selectedDefectId: selectedDefectIdRef.current,
            sprites: slicesRef.current,
            cropRect: cropRectRef.current ? {...cropRectRef.current} : null,
            cropTarget: cropTargetRef.current,
            savedCropRegions: savedCropRegionsRef.current,
            lockAspectRatio: lockAspectRatioRef.current,
            lockedAspectRatio: lockedAspectRatioRef.current,
            activeCuratedPaletteId: activeCuratedPaletteIdRef.current,
            paletteSortMode: paletteSortModeRef.current,
            customPaletteOrder: customPaletteOrderRef.current,
            diagnosticOverlays: diagnosticOverlaysRef.current,
            spritesheetConfig: spritesheetConfigRef.current,
            hslAdj: hslAdjRef.current,
            viewState: captureCurrentViewState(true),
            history: hm,
            lastActiveAt: Date.now(),
          },
    );
    openDocumentsRef.current = nextList;
    setOpenDocuments(nextList);
    return nextList;
  }, [captureCurrentViewState]);

  // Zero-mutation O(1) document hydration (suppresses pipeline re-run & preserves exact view/zoom/pan/crop/selection)
  const activateDocumentRecord = useCallback(
    (doc: StudioDocument, triggerFit = false) => {
      flushPendingParamHistory();
      suppressPipelineRef.current = true;
      try {
        activeDocIdRef.current = doc.id;
        setActiveDocId(doc.id);
        setMetadata(doc.metadata);
        setSourceBuffer(doc.sourceImage);
        setMasterSourceBuffer(doc.masterOriginalImage);
        setMasterMetadata(doc.masterMetadata);
        setLogicalBuffer(doc.restoredImage);
        setModifiedMask(doc.modifiedMask);
        setProtectMask(doc.protectionMask);
        setSelectionMask(doc.selectionMask);
        setAnalysis(doc.analysis);
        setParams(doc.config);
        setMetrics(doc.restorationReport);
        setPalette(doc.palette);
        setDefects(doc.defects);
        setSelectedDefectId(doc.selectedDefectId);
        setSlices(doc.sprites);
        setCropTarget(doc.cropTarget);
        setCropRect(doc.cropRect ? {...doc.cropRect} : null);
        setSavedCropRegions(doc.savedCropRegions);
        setLockAspectRatio(doc.lockAspectRatio);
        setLockedAspectRatio(doc.lockedAspectRatio);
        setActiveCuratedPaletteId(doc.activeCuratedPaletteId);
        setPaletteSortMode(doc.paletteSortMode);
        setCustomPaletteOrder(doc.customPaletteOrder);
        setDiagnosticOverlays(doc.diagnosticOverlays);
        setSpritesheetConfig(doc.spritesheetConfig);
        setLocateTarget(null);
        setHslAdj(doc.hslAdj);
        historyManagerRef.current = doc.history;

        // Hydrate isolated per-document view state without resetting camera!
        const vs = doc.viewState;
        setViewMode(vs.viewMode);
        setZoom(vs.zoom);
        setPanX(vs.panX);
        setPanY(vs.panY);
        setSplitPos(vs.splitPos);
        setOverlayOpacity(vs.overlayOpacity);
        setTileMode(vs.tileMode);
        setShowRulers(vs.showRulers);
        setGridConfig({...vs.gridConfig});
        gridConfigRef.current = {...vs.gridConfig};
        setBackdrop(vs.backdrop);
        setCustomBackdropColor(vs.customBackdropColor);
        setCheckerSize(vs.checkerSize);

        setBgSeedCoord(null);
        setPickingBgColor(false);
        syncHistoryUi();

        if (triggerFit || !vs.hasFittedOnce) {
          setFitToken((t) => t + 1);
        }
      } finally {
        suppressPipelineRef.current = false;
      }
    },
    [flushPendingParamHistory, syncHistoryUi],
  );

  const handleSelectDocumentTab = useCallback(
    (docId: string) => {
      if (docId === activeDocIdRef.current) return;
      flushPendingParamHistory();
      const latestDocs = snapshotActiveDocIntoList();
      const target = latestDocs.find((d) => d.id === docId);
      if (!target) return;
      activateDocumentRecord(target, false);
      gameAudio.playCrispClick();
    },
    [flushPendingParamHistory, snapshotActiveDocIntoList, activateDocumentRecord],
  );

  const markActiveDocSaved = useCallback(() => {
    flushPendingParamHistory();
    historyManagerRef.current.markSaved();
    syncHistoryUi();
  }, [flushPendingParamHistory, syncHistoryUi]);

  const handleRenameDocumentTab = useCallback(
    (docId: string, rawNewName: string) => {
      const trimmed = rawNewName.trim();
      if (!trimmed) return;
      const otherNames = openDocumentsRef.current
        .filter((d) => d.id !== docId)
        .map((d) => d.name);
      const uniqueName = ensureUniqueDocumentName(trimmed, otherNames);
      const nextList = openDocumentsRef.current.map((d) =>
        d.id !== docId
          ? d
          : {
              ...d,
              name: uniqueName,
              metadata: {...d.metadata, name: uniqueName},
            },
      );
      openDocumentsRef.current = nextList;
      setOpenDocuments(nextList);
      if (docId === activeDocIdRef.current) {
        setMetadata((prev) => ({...prev, name: uniqueName}));
      }
      gameAudio.playCrispClick();
      showToast(t('toast.renamed', {name: uniqueName}));
    },
    [showToast, t],
  );

  const handleDuplicateDocumentTab = useCallback(
    (docId: string) => {
      flushPendingParamHistory();
      const latestDocs = snapshotActiveDocIntoList();
      const idx = latestDocs.findIndex((d) => d.id === docId);
      if (idx === -1) return;
      const sourceDoc = latestDocs[idx];
      const existingNames = latestDocs.map((d) => d.name);
      const dup = duplicateDocument(sourceDoc, existingNames);
      const nextList = [...latestDocs];
      nextList.splice(idx + 1, 0, dup);
      openDocumentsRef.current = nextList;
      setOpenDocuments(nextList);
      activateDocumentRecord(dup, false);
      gameAudio.playConfirmSelect();
      showToast(t('toast.duplicated', {name: dup.name}));
    },
    [flushPendingParamHistory, snapshotActiveDocIntoList, activateDocumentRecord, showToast, t],
  );

  const handleReorderDocumentTabs = useCallback(
    (fromIndex: number, toIndex: number) => {
      const nextList = reorderDocuments(openDocumentsRef.current, fromIndex, toIndex);
      if (nextList === openDocumentsRef.current) return;
      openDocumentsRef.current = nextList;
      setOpenDocuments(nextList);
      gameAudio.playCrispClick();
    },
    [],
  );

  const loadSampleSpriteRef = useRef<(sampleId: string) => void>(() => {});

  const closeDocumentImmediately = useCallback(
    (docId: string) => {
      const list = openDocumentsRef.current;
      const idx = list.findIndex((d) => d.id === docId);
      if (idx === -1) return;
      const targetDoc = list[idx];
      const remaining = list.filter((d) => d.id !== docId);

      // Immediately release per-document memory (history snapshots, masks, sprites)
      disposeDocument(targetDoc);

      openDocumentsRef.current = remaining;
      setOpenDocuments(remaining);

      if (remaining.length === 0) {
        activeDocIdRef.current = '';
        setActiveDocId('');
        // Cleanly open a fresh unmodified default sample so workspace stays ready
        loadSampleSpriteRef.current('sample_crystal_slime');
      } else if (docId === activeDocIdRef.current) {
        const nextDoc = remaining[Math.min(idx, remaining.length - 1)];
        if (nextDoc) activateDocumentRecord(nextDoc, false);
      }
      gameAudio.playCrispClick();
    },
    [activateDocumentRecord],
  );

  const handleRequestCloseTab = useCallback(
    (docId: string) => {
      flushPendingParamHistory();
      const latestDocs = snapshotActiveDocIntoList();
      const target = latestDocs.find((d) => d.id === docId);
      if (!target) return;
      if (target.dirty && preferencesRef.current.confirmUnsavedClose) {
        setPendingCloseQueue([docId]);
        gameAudio.playCrispClick();
      } else {
        closeDocumentImmediately(docId);
      }
    },
    [flushPendingParamHistory, snapshotActiveDocIntoList, closeDocumentImmediately],
  );

  const handleRequestCloseOthers = useCallback(
    (keepDocId: string) => {
      flushPendingParamHistory();
      const latestDocs = snapshotActiveDocIntoList();
      const others = latestDocs.filter((d) => d.id !== keepDocId);
      if (others.length === 0) return;

      const confirmUnsaved = preferencesRef.current.confirmUnsavedClose;
      const dirtyIds: string[] = [];
      for (const doc of others) {
        if (doc.dirty && confirmUnsaved) dirtyIds.push(doc.id);
        else disposeDocument(doc);
      }

      const keptDocs = latestDocs.filter(
        (d) => d.id === keepDocId || dirtyIds.includes(d.id),
      );
      openDocumentsRef.current = keptDocs;
      setOpenDocuments(keptDocs);

      if (!keptDocs.some((d) => d.id === activeDocIdRef.current)) {
        const keepDoc = keptDocs.find((d) => d.id === keepDocId) ?? keptDocs[0];
        if (keepDoc) activateDocumentRecord(keepDoc, false);
      }

      if (dirtyIds.length > 0) {
        setPendingCloseQueue(dirtyIds);
      }
      gameAudio.playCrispClick();
    },
    [flushPendingParamHistory, snapshotActiveDocIntoList, activateDocumentRecord],
  );

  const handleRequestCloseSaved = useCallback(() => {
    flushPendingParamHistory();
    const latestDocs = snapshotActiveDocIntoList();
    const cleanDocs = latestDocs.filter((d) => !d.dirty);
    if (cleanDocs.length === 0) {
      showToast(t('toast.allTabsDirty'));
      return;
    }

    const keepActiveId =
      cleanDocs.length === latestDocs.length ? activeDocIdRef.current : null;
    const toClose = cleanDocs.filter((d) => d.id !== keepActiveId);
    if (toClose.length === 0) {
      showToast(t('toast.noOtherSavedTabs'));
      return;
    }

    const closeIds = new Set(toClose.map((d) => d.id));
    for (const d of toClose) disposeDocument(d);
    const remaining = latestDocs.filter((d) => !closeIds.has(d.id));
    openDocumentsRef.current = remaining;
    setOpenDocuments(remaining);

    if (!remaining.some((d) => d.id === activeDocIdRef.current) && remaining[0]) {
      activateDocumentRecord(remaining[0], false);
    }
    gameAudio.playCrispClick();
    showToast(
      t('toast.closedSavedTabs', {
        count: toClose.length,
        unit: toClose.length === 1 ? t('toast.tabSingular') : t('toast.tabPlural'),
      }),
    );
  }, [flushPendingParamHistory, snapshotActiveDocIntoList, activateDocumentRecord, showToast, t]);

  // Browser beforeunload safeguard ONLY when at least one open document has unsaved changes
  const anyDocumentDirty = useMemo(
    () =>
      openDocuments.some((d) =>
        d.id === activeDocId ? historyUi.isDirty || historyUi.hasPending : d.dirty,
      ),
    [openDocuments, activeDocId, historyUi.isDirty, historyUi.hasPending],
  );

  useEffect(() => {
    if (!anyDocumentDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [anyDocumentDirty]);

  const activeDocument = useMemo(
    () => openDocuments.find((d) => d.id === activeDocId) ?? null,
    [openDocuments, activeDocId],
  );
  const activeDocumentName = activeDocument?.name ?? metadata.name;

  // Sync active tab's live logical dimensions & metadata seamlessly
  useEffect(() => {
    const curId = activeDocIdRef.current;
    if (!curId) return;
    const nextList = openDocumentsRef.current.map((d) =>
      d.id !== curId
        ? d
        : d.restoredImage === logicalBuffer &&
            d.sourceImage === sourceBuffer &&
            d.metadata === metadata &&
            d.palette === palette &&
            d.sprites === slices
          ? d
          : {
              ...d,
              restoredImage: logicalBuffer,
              sourceImage: sourceBuffer,
              metadata,
              palette,
              sprites: slices,
            },
    );
    if (nextList !== openDocumentsRef.current) {
      openDocumentsRef.current = nextList;
      setOpenDocuments(nextList);
    }
  }, [logicalBuffer, sourceBuffer, metadata, palette, slices]);

  // --- MODULAR DOCKING ACTIONS & POINTER-EVENT TAB DRAGGING ---
  const focusDockPanel = useCallback(
    (panelId: DockPanelId, section?: InspectorFocusSection) => {
      setCleanCanvasMode(false);
      setDockLayout((prev) => focusPanel(prev, panelId));
      if (isNarrowDrawerMode) {
        setMobileDrawerPanel(panelId);
        setMobileDrawerOpen(true);
      }
      if (section) {
        setInspectorFocusReq({section, token: Date.now()});
      }
      gameAudio.playCrispClick();
    },
    [isNarrowDrawerMode],
  );

  const handleTogglePanelFromMenu = useCallback((panelId: DockPanelId) => {
    setCleanCanvasMode(false);
    setDockLayout((prev) => togglePanelVisibility(prev, panelId));
    gameAudio.playCrispClick();
  }, []);

  const handleActivatePanelInZone = useCallback(
    (zoneId: DockZoneId, panelId: DockPanelId) => {
      setDockLayout((prev) => activatePanelInZone(prev, zoneId, panelId));
      gameAudio.playCrispClick();
    },
    [],
  );

  const handleToggleZoneCollapsed = useCallback((zoneId: DockZoneId) => {
    setDockLayout((prev) => toggleZoneCollapsed(prev, zoneId));
    gameAudio.playCrispClick();
  }, []);

  const handleHidePanel = useCallback(
    (panelId: DockPanelId) => {
      setDockLayout((prev) => hidePanel(prev, panelId));
      gameAudio.playCrispClick();
      showToast(
        t('toast.panelHidden', {label: getDockPanelLabel(panelId, locale)}),
      );
    },
    [showToast, locale, t],
  );

  const handleCloseZone = useCallback(
    (zoneId: DockZoneId) => {
      setDockLayout((prev) => hideZonePanels(prev, zoneId));
      gameAudio.playCrispClick();
      showToast(
        t('toast.zoneClosed', {zone: getDockZoneLabel(zoneId, locale)}),
      );
    },
    [showToast, locale, t],
  );

  const handleToggleLayoutLocked = useCallback(() => {
    setDockDrag(null);
    setDockLayout((prev) => {
      const nextLocked = !prev.layoutLocked;
      showToast(
        nextLocked ? t('toast.layoutLocked') : t('toast.layoutUnlocked'),
      );
      return {...prev, layoutLocked: nextLocked};
    });
    gameAudio.playCrispClick();
  }, [showToast, t]);

  const handleMovePanelToZone = useCallback(
    (panelId: DockPanelId, targetZone: DockZoneId, insertIndex?: number) => {
      setDockLayout((prev) => movePanelToZone(prev, panelId, targetZone, insertIndex));
      gameAudio.playConfirmSelect();
      showToast(
        t('toast.panelDocked', {
          panel: getDockPanelLabel(panelId, locale),
          zone: getDockZoneLabel(targetZone, locale),
        }),
      );
    },
    [showToast, locale, t],
  );

  const handleQuickToggleStatusPanel = useCallback(
    (panelId: DockPanelId) => {
      setCleanCanvasMode(false);
      setDockLayout((prev) => {
        if (isPanelVisuallyActive(prev, panelId)) {
          // If the panel is already open & active, collapse its zone for 1-click toggle
          const zid = ALL_DOCK_ZONE_IDS.find((z) => prev.zones[z].panels.includes(panelId));
          return zid ? toggleZoneCollapsed(prev, zid, true) : prev;
        }
        return focusPanel(prev, panelId);
      });
      gameAudio.playCrispClick();
    },
    [],
  );

  // Pure O(1) layout configuration swap: ZERO document mutations, ZERO history reset, ZERO pipeline re-run!
  const handleSelectWorkspace = useCallback((wsId: WorkspaceId) => {
    if (wsId === workspaceStoreRef.current.activeWorkspace) return;
    setCleanCanvasMode(false);
    setShowAllToolsOverride(false);
    setWorkspaceStore((prev) => ({
      ...prev,
      activeWorkspace: wsId,
    }));
    gameAudio.playCrispClick();
  }, []);

  const handleResetWorkspace = useCallback(() => {
    const wsId = workspaceStoreRef.current.activeWorkspace;
    setCleanCanvasMode(false);
    setToolbarVisible(true);
    setShowAllToolsOverride(false);
    const frame = getStudioFrameRect();
    const freshLayout = createWorkspaceDefaultLayout(
      wsId,
      frame.height,
      frame.width,
    );
    const nextStore: WorkspacePersistenceState = {
      ...workspaceStoreRef.current,
      layoutsByWorkspace: {
        ...workspaceStoreRef.current.layoutsByWorkspace,
        [wsId]: freshLayout,
      },
    };
    setWorkspaceStore(nextStore);
    saveWorkspacePersistence(nextStore);
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.workspaceReset', {label: getWorkspaceLabel(wsId, locale)}),
    );
  }, [showToast, locale, t]);

  const handleResetAllWorkspaces = useCallback(() => {
    const wsId = workspaceStoreRef.current.activeWorkspace;
    setCleanCanvasMode(false);
    setToolbarVisible(true);
    setShowAllToolsOverride(false);
    clearWorkspacePersistence();
    const frame = getStudioFrameRect();
    const nextStore: WorkspacePersistenceState = {
      version: 5,
      activeWorkspace: wsId,
      layoutsByWorkspace: createAllDefaultWorkspaceLayouts(
        frame.height,
        frame.width,
      ),
    };
    setWorkspaceStore(nextStore);
    saveWorkspacePersistence(nextStore);
    gameAudio.playConfirmSelect();
    showToast(t('toast.allWorkspacesReset'));
  }, [showToast, t]);

  const handleStartTabDrag = useCallback(
    (
      panelId: DockPanelId,
      sourceZone: DockZoneId,
      e: React.PointerEvent<HTMLElement>,
    ) => {
      if (dockLayoutRef.current.layoutLocked) return;
      setDockDrag({
        panelId,
        sourceZone,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        active: false,
        hoverZone: null,
        insertIndex: undefined,
      });
    },
    [],
  );

  const isDockDragMounted = dockDrag !== null;

  // Global Pointer-Event tracker for smooth tab reordering & cross-zone docking
  useEffect(() => {
    if (!isDockDragMounted) return;
    const onMove = (e: PointerEvent) => {
      const cur = dockDragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const isNowActive = cur.active || dist > 6;
      if (!isNowActive) return;

      let hoverZone: DockZoneId | null = null;
      let insertIndex: number | undefined = undefined;

      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        const htmlEl = el as HTMLElement;
        const tabAttr = htmlEl.getAttribute?.('data-dock-tab');
        const tabZoneAttr = htmlEl.getAttribute?.('data-dock-zone');
        if (tabAttr && isDockPanelId(tabAttr) && isDockZoneId(tabZoneAttr)) {
          hoverZone = tabZoneAttr;
          const idxRaw = htmlEl.getAttribute('data-dock-tab-index');
          if (idxRaw !== null) {
            const idx = Number(idxRaw);
            if (Number.isFinite(idx)) {
              const r = htmlEl.getBoundingClientRect();
              insertIndex = e.clientX < r.left + r.width * 0.5 ? idx : idx + 1;
            }
          }
          break;
        }
        const dropZoneAttr = htmlEl.getAttribute?.('data-dock-drop-zone');
        if (isDockZoneId(dropZoneAttr)) {
          hoverZone = dropZoneAttr;
          insertIndex = undefined;
          break;
        }
      }

      setDockDrag((prev) =>
        prev
          ? {
              ...prev,
              active: true,
              currentX: e.clientX,
              currentY: e.clientY,
              hoverZone,
              insertIndex,
            }
          : null,
      );
    };

    const finishDrag = (commit: boolean, pointerId?: number) => {
      const cur = dockDragRef.current;
      if (!cur) return;
      if (pointerId !== undefined && cur.pointerId !== pointerId) return;
      setDockDrag(null);
      if (commit && cur.active && cur.hoverZone) {
        setDockLayout((prev) =>
          movePanelToZone(prev, cur.panelId, cur.hoverZone!, cur.insertIndex),
        );
        gameAudio.playConfirmSelect();
      }
    };

    const onUp = (e: PointerEvent) => finishDrag(true, e.pointerId);
    const onCancel = (e: PointerEvent) => finishDrag(false, e.pointerId);
    const onBlur = () => finishDrag(false);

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
  }, [isDockDragMounted]);

  // Bidirectional Navigator panning & zoom handlers
  const handlePanToLogicalPoint = useCallback((lx: number, ly: number) => {
    const vr = mainCanvasViewportRectRef.current;
    const imgW = vr?.imgW ?? logicalBufferRef.current.width;
    const imgH = vr?.imgH ?? logicalBufferRef.current.height;
    const sx = vr?.scaleX ?? (viewModeRef.current === 'native1x' ? 1 : zoomRef.current);
    const sy = vr?.scaleY ?? sx;
    setPanX((imgW * 0.5 - lx) * sx);
    setPanY((imgH * 0.5 - ly) * sy);
  }, []);

  const handleNavigatorZoomChange = useCallback((targetZoom: number) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    if (viewModeRef.current === 'native1x') {
      setViewMode('restored');
    }
    const oldZoom = viewModeRef.current === 'native1x' ? 1 : zoomRef.current;
    const ratio = clamped / Math.max(0.0001, oldZoom);
    setZoom(clamped);
    setPanX((px) => px * ratio);
    setPanY((py) => py * ratio);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const res = await getPlatformAdapter().window.toggleFullscreen();
    if (!res.ok) {
      showToast(res.error ?? t('platform.fullscreenUnavailable'));
      return;
    }
    gameAudio.playCrispClick();
  }, [showToast, t]);

  const buildSnapshot = useCallback(
    (
      label: string,
      buf: PixelBuffer,
      pMask: Uint8Array,
      overrides?: Partial<
        Omit<HistorySnapshot, 'label' | 'buffer' | 'protectMask' | 'timestamp'>
      >,
    ): HistorySnapshot => ({
      label,
      category: overrides?.category,
      detail: overrides?.detail ?? `${buf.width}×${buf.height}`,
      buffer: buf,
      finishes: overrides?.finishes,
      protectMask: pMask,
      selectionMask:
        overrides && 'selectionMask' in overrides
          ? (overrides.selectionMask ?? null)
          : selectionMaskRef.current,
      params: overrides?.params ?? paramsRef.current,
      defects: overrides?.defects ?? defectsRef.current,
      modifiedMask:
        overrides && 'modifiedMask' in overrides
          ? (overrides.modifiedMask ?? null)
          : modifiedMaskRef.current,
      activeCuratedPaletteId:
        overrides && 'activeCuratedPaletteId' in overrides
          ? (overrides.activeCuratedPaletteId ?? null)
          : activeCuratedPaletteIdRef.current,
      sourceBuffer: overrides?.sourceBuffer,
      metadata: overrides?.metadata,
      analysis: overrides?.analysis,
      timestamp: Date.now(),
    }),
    [],
  );

  const pushHistory = useCallback(
    (
      label: string,
      buf: PixelBuffer,
      pMask: Uint8Array,
      overrides?: Partial<
        Omit<HistorySnapshot, 'label' | 'buffer' | 'protectMask' | 'timestamp'>
      >,
    ) => {
      flushPendingParamHistory();
      const snap = buildSnapshot(label, buf, pMask, overrides);
      historyManagerRef.current.push(snap);
      syncHistoryUi();
    },
    [flushPendingParamHistory, buildSnapshot, syncHistoryUi],
  );

  const scheduleDebouncedParamHistory = useCallback(
    (key: string, snapshot: HistorySnapshot) => {
      if (pendingParamCommitRef.current && pendingParamCommitRef.current.key !== key) {
        flushPendingParamHistory();
      }
      pendingParamCommitRef.current = {key, snapshot};
      clearPendingParamTimer();
      paramDebounceTimerRef.current = window.setTimeout(() => {
        flushPendingParamHistory();
      }, 350);
      syncHistoryUi();
    },
    [flushPendingParamHistory, clearPendingParamTimer, syncHistoryUi],
  );

  const currentFinishes = useCallback(() => {
    const pending = pendingParamCommitRef.current;
    return pending ? pending.snapshot.finishes ?? [] : historyManagerRef.current.getCurrentFinishes();
  }, []);

  const executePipeline = useCallback(
    (
      src: PixelBuffer,
      pipeParams: PipelineParams,
      report: AnalysisReport | null,
      pMask?: Uint8Array,
      historyMode:
        | 'none'
        | 'push'
        | {
            debounceKey: string;
            label: string;
            category?: HistoryCategory;
            detail?: string;
          } = 'push',
      historyLabel = t('history.autoRestore'),
      historyMeta?: {category?: HistoryCategory; detail?: string},
      finishes = currentFinishes(),
      paletteId = activeCuratedPaletteIdRef.current,
    ) => {
      setIsProcessing(true);
      const effectiveParams: PipelineParams = assistOnRef.current
        ? {
            ...pipeParams,
            interpProtectDetails: true,
            interpProtectOutlines: true,
            protect1pxDetails: true,
            preserveRareColors: true,
          }
        : pipeParams;

      const res = composeSprite(src, effectiveParams, report, pMask, finishes);
      const nextMask =
        pMask && pMask.length === res.buffer.width * res.buffer.height
          ? new Uint8Array(pMask)
          : new Uint8Array(res.buffer.width * res.buffer.height);

      setLogicalBuffer(res.buffer);
      setPalette(res.palette);
      setDefects(res.defects);
      setModifiedMask(res.modifiedMask);
      setMetrics(res.metrics);
      setProtectMask(nextMask);
      setSelectionMask(null);
      setActiveCuratedPaletteId(paletteId);
      setIsProcessing(false);

      const defaultDetail = `${res.buffer.width}×${res.buffer.height} · ${res.metrics.colorsAfter} col.`;

      if (historyMode === 'push') {
        pushHistory(historyLabel, res.buffer, nextMask, {
          category: historyMeta?.category ?? 'restore',
          detail: historyMeta?.detail ?? defaultDetail,
          params: pipeParams,
          defects: res.defects,
          modifiedMask: res.modifiedMask,
          selectionMask: null,
          activeCuratedPaletteId: paletteId,
          finishes,
        });
      } else if (typeof historyMode === 'object') {
        const snap = buildSnapshot(historyMode.label, res.buffer, nextMask, {
          category: historyMode.category ?? historyMeta?.category ?? 'restore',
          detail: historyMode.detail ?? historyMeta?.detail ?? defaultDetail,
          params: pipeParams,
          defects: res.defects,
          modifiedMask: res.modifiedMask,
          selectionMask: null,
          activeCuratedPaletteId: paletteId,
          finishes,
        });
        scheduleDebouncedParamHistory(historyMode.debounceKey, snap);
      }

      setGameState((prev) => ({
        ...prev,
        score: prev.score + Math.max(10, Math.round(res.metrics.pixelsModified / 4)),
      }));
      return res;
    },
    [pushHistory, buildSnapshot, scheduleDebouncedParamHistory, currentFinishes, t],
  );

  // Load any PixelBuffer into either a brand-new Document Tab (historyMode.type === 'reset')
  // or mutate the current Document Tab non-destructively (historyMode.type === 'push')
  const loadDocumentBuffer = useCallback(
    (
      buf: PixelBuffer,
      name: string,
      format = 'PNG',
      fileSize = 0,
      profileOverride?: ProfileId,
      forceLogicalHint?: {w: number; h: number},
      historyMode:
        | {type: 'reset'}
        | {type: 'push'; label: string; category?: HistoryCategory; detail?: string} = {
        type: 'reset',
      },
      masterOverride?: {buffer: PixelBuffer; metadata: ImageMetadata},
      tabMeta?: {
        title?: string;
        sourceFileName?: string;
        sourceKind?: DocumentSourceKind;
        sampleId?: string | null;
        openInNewTab?: boolean;
      },
    ): string => {
      let partialAlpha = 0;
      let hasTrans = false;
      for (let i = 3; i < buf.data.length; i += 4) {
        const a = buf.data[i];
        if (a < 250) hasTrans = true;
        if (a > 8 && a < 247) partialAlpha++;
      }

      const report = analyzeImage(buf);
      const best = report.bestHypothesis;
      const targetW = forceLogicalHint?.w ?? best.logicalW;
      const targetH = forceLogicalHint?.h ?? best.logicalH;

      const prefProfile = preferencesRef.current.defaultProfile;
      const chosenProfile: ProfileId =
        profileOverride ??
        (prefProfile !== 'balanced'
          ? prefProfile
          : report.jpegBlockScore >= 30
            ? 'jpegRecovery'
            : report.interpolationScore >= 30
              ? 'bilinearRecovery'
              : 'balanced');

      const updating = historyMode.type === 'push';
      const nextParams = updating ? {
        ...paramsRef.current, logicalW: targetW, logicalH: targetH,
        offsetX: best.offsetX, offsetY: best.offsetY,
      } : createParamsForProfile(
        chosenProfile,
        targetW,
        targetH,
        best.offsetX,
        best.offsetY,
        {
          interpStrength: getConfig('defaultInterpolationStrength'),
          targetColors: getConfig('defaultPaletteColors'),
          alphaThreshold: getConfig('defaultAlphaThreshold'),
          artifactSensitivity: getConfig('defaultArtifactSensitivity'),
          protectDetails: getConfig('defaultProtectDetails'),
        },
      );

      const autoBg = detectBorderBackgroundColor(buf);
      if (!updating && autoBg) nextParams.bgColor = autoBg;

      const existingNames = openDocumentsRef.current.map((d) => d.name);
      const sourceKind: DocumentSourceKind = tabMeta?.sourceKind ?? 'file';
      const resolvedDisplayName =
        historyMode.type === 'push'
          ? name
          : formatDocumentDisplayName(tabMeta?.title ?? name, existingNames, sourceKind);

      const nextMeta: ImageMetadata = {
        name: resolvedDisplayName,
        format,
        width: buf.width,
        height: buf.height,
        uniqueColors: countUniqueColors(buf),
        hasTransparency: hasTrans,
        partialAlphaCount: partialAlpha,
        fileSize,
      };

      const emptyMask = new Uint8Array(targetW * targetH);
      const finishes = updating ? currentFinishes().filter(edit => edit.kind !== 'pixels') : [];
      const res = composeSprite(buf, nextParams, report, emptyMask, finishes);

      const snapshot: HistorySnapshot = {
        label:
          historyMode.type === 'push'
            ? historyMode.label
            : t('history.originalImage'),
        category:
          historyMode.type === 'push'
            ? historyMode.category ?? 'crop'
            : 'init',
        detail:
          historyMode.type === 'push'
            ? historyMode.detail ?? `${buf.width}×${buf.height}`
            : `${res.buffer.width}×${res.buffer.height}`,
        buffer: res.buffer,
        protectMask: emptyMask,
        selectionMask: null,
        params: nextParams,
        defects: res.defects,
        modifiedMask: res.modifiedMask,
        activeCuratedPaletteId: updating ? activeCuratedPaletteIdRef.current : null,
        finishes,
        sourceBuffer: buf,
        metadata: nextMeta,
        analysis: report,
        timestamp: Date.now(),
      };

      if (historyMode.type === 'push') {
        setSourceBuffer(buf);
        setAnalysis(report);
        setParams(nextParams);
        setBgSeedCoord(null);
        setPickingBgColor(false);
        setMetadata(nextMeta);
        setLockAspectRatio(true);
        setLockedAspectRatio(buf.width / Math.max(1, buf.height));
        setLogicalBuffer(res.buffer);
        setPalette(res.palette);
        setDefects(res.defects);
        setModifiedMask(res.modifiedMask);
        setMetrics(res.metrics);
        setProtectMask(emptyMask);
        setSelectionMask(null);
        setSelectedDefectId(null);
        flushPendingParamHistory();
        historyManagerRef.current.push(snapshot);
      } else {
        // Save currently active tab in O(1) before opening the new document tab
        if (tabMeta?.openInNewTab !== false && activeDocIdRef.current) {
          flushPendingParamHistory();
          snapshotActiveDocIntoList();
        }

        const docHistory = new HistoryManager(DOCUMENT_HISTORY_LIMIT);
        docHistory.reset(snapshot);

        // ZERO duplicate memory when uncropped: sourceImage & masterOriginalImage share exact same reference!
        const nextMasterBuf = masterOverride ? masterOverride.buffer : buf;
        const nextMasterMeta = masterOverride
          ? {...masterOverride.metadata, name: resolvedDisplayName}
          : {...nextMeta};

        const initialViewState = createDefaultDocumentViewState({
          viewMode: 'slider',
          backdrop: preferencesRef.current.defaultBackdrop,
          customBackdropColor: customBackdropColorRef.current,
          checkerSize: checkerSizeRef.current,
          showRulers: showRulersRef.current,
          gridConfig: {...gridConfigRef.current},
        });

        const docId = createDocumentId();
        const newDoc: StudioDocument = {
          id: docId,
          name: resolvedDisplayName,
          sourceFileName: tabMeta?.sourceFileName ?? name,
          sourceKind,
          format,
          sampleId: tabMeta?.sampleId ?? null,
          dirty: false,
          savedHistoryIndex: 0,
          metadata: nextMeta,
          masterOriginalImage: nextMasterBuf,
          masterMetadata: nextMasterMeta,
          sourceImage: buf,
          restoredImage: res.buffer,
          modifiedMask: res.modifiedMask,
          protectionMask: emptyMask,
          selectionMask: null,
          analysis: report,
          config: nextParams,
          restorationReport: res.metrics,
          palette: res.palette,
          defects: res.defects,
          selectedDefectId: null,
          cropRect: null,
          cropTarget: 'source',
          savedCropRegions: [],
          lockAspectRatio: true,
          lockedAspectRatio: buf.width / Math.max(1, buf.height),
          activeCuratedPaletteId: null,
          paletteSortMode: 'frequency',
          customPaletteOrder: [],
          diagnosticOverlays: {
            showSuspicious: false,
            showDetectedDefects: false,
            showModifiedPixels: false,
            hiddenCategories: [],
          },
          spritesheetConfig: createDefaultSpritesheetConfig(buf.width, buf.height),
          hslAdj: DEFAULT_HSL_ADJUSTMENTS,
          sprites: [],
          viewState: initialViewState,
          history: docHistory,
          lastActiveAt: Date.now(),
        };

        clearPendingParamTimer();
        pendingParamCommitRef.current = null;
        historyManagerRef.current = docHistory;

        const nextList = [...openDocumentsRef.current, newDoc];
        openDocumentsRef.current = nextList;
        setOpenDocuments(nextList);

        suppressPipelineRef.current = true;
        try {
          activeDocIdRef.current = docId;
          setActiveDocId(docId);

          setSourceBuffer(buf);
          setMasterSourceBuffer(nextMasterBuf);
          setMasterMetadata(nextMasterMeta);
          setSavedCropRegions([]);
          setSlices([]);
          setAnalysis(report);
          setParams(nextParams);
          setBgSeedCoord(null);
          setPickingBgColor(false);
          setMetadata(nextMeta);
          setLockAspectRatio(true);
          setLockedAspectRatio(buf.width / Math.max(1, buf.height));
          setLogicalBuffer(res.buffer);
          setPalette(res.palette);
          setDefects(res.defects);
          setModifiedMask(res.modifiedMask);
          setMetrics(res.metrics);
          setProtectMask(emptyMask);
          setSelectionMask(null);
          setSelectedDefectId(null);
          setActiveCuratedPaletteId(null);
          setPaletteSortMode('frequency');
          setCustomPaletteOrder([]);
          setDiagnosticOverlays({
            showSuspicious: false,
            showDetectedDefects: false,
            showModifiedPixels: false,
            hiddenCategories: [],
          });
          setSpritesheetConfig(createDefaultSpritesheetConfig(buf.width, buf.height));
          setLocateTarget(null);
          setHslAdj(DEFAULT_HSL_ADJUSTMENTS);

          setViewMode(initialViewState.viewMode);
          setSplitPos(initialViewState.splitPos);
          setOverlayOpacity(initialViewState.overlayOpacity);
          setTileMode(initialViewState.tileMode);
          setBackdrop(initialViewState.backdrop);
          setCropTarget('source');
        } finally {
          suppressPipelineRef.current = false;
        }
      }

      if (activeToolRef.current === 'crop') {
        setCropRect(
          cropTargetRef.current === 'source'
            ? {x: 0, y: 0, w: buf.width, h: buf.height}
            : {x: 0, y: 0, w: res.buffer.width, h: res.buffer.height},
        );
      } else {
        setCropRect(null);
      }
      syncHistoryUi();
      setFitToken((t) => t + 1);
      return resolvedDisplayName;
    },
    [
      clearPendingParamTimer,
      currentFinishes,
      flushPendingParamHistory,
      snapshotActiveDocIntoList,
      syncHistoryUi,
      t,
    ],
  );

  // Load one of the 3 built-in sample sprites ALWAYS in a new document tab (never overwrites open work)
  const loadSampleSprite = useCallback(
    (sampleId: string) => {
      const sample = SAMPLE_SPRITES.find((s) => s.id === sampleId) ?? SAMPLE_SPRITES[0];
      const localizedSampleName = translateSampleLabel(sample.id, locale);
      const img = assets[sample.id];
      const buf = imageElementToBuffer(img, sample.id);
      const displayName = loadDocumentBuffer(
        buf,
        localizedSampleName,
        t('naming.formatSample'),
        0,
        undefined,
        undefined,
        {type: 'reset'},
        undefined,
        {
          title: localizedSampleName,
          sourceFileName: `${sample.id}.png`,
          sourceKind: 'sample',
          sampleId: sample.id,
          openInNewTab: true,
        },
      );
      recordRecentFile({name: displayName, buffer: buf, sampleId: sample.id});
      gameAudio.playCrispClick();
    },
    [assets, loadDocumentBuffer, recordRecentFile, locale, t],
  );
  loadSampleSpriteRef.current = loadSampleSprite;

  const handleOpenRecentFile = useCallback(
    async (entry: RecentFileEntry) => {
      if (entry.sampleId) {
        const sampleName = translateSampleLabel(entry.sampleId, locale);
        loadSampleSprite(entry.sampleId);
        showToast(t('toast.sampleOpened', {name: sampleName}));
        return;
      }
      if (!entry.dataUrl) return;
      try {
        const buf = await dataUrlToBuffer(entry.dataUrl);
        loadDocumentBuffer(
          buf,
          entry.name,
          'PNG',
          0,
          undefined,
          undefined,
          {type: 'reset'},
          undefined,
          {title: entry.name, sampleId: null, openInNewTab: true},
        );
        recordRecentFile({name: entry.name, buffer: buf});
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.reopened', {
            name: entry.name,
            w: buf.width,
            h: buf.height,
          }),
        );
      } catch {
        gameAudio.playErrorBuzz();
        showToast(t('toast.reopenFailed'));
      }
    },
    [loadSampleSprite, loadDocumentBuffer, recordRecentFile, showToast, locale, t],
  );

  useEffect(() => {
    if (assetsReady && !initializedSampleRef.current) {
      initializedSampleRef.current = true;
      loadSampleSprite('sample_crystal_slime');
    }
  }, [assetsReady, loadSampleSprite]);

  useEffect(() => {
    if (!isNarrowDrawerMode) setMobileDrawerOpen(false);
  }, [isNarrowDrawerMode]);

  // --- PLAYGROUND LIFECYCLE FUNCTIONS ---
  const startRun = useCallback(
    (level: number, score: number) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level,
        score,
      }));
      setFitToken((t) => t + 1);
      if (sdk) sdk.startGame();
      gameAudio.playConfirmSelect();
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      assetsReady &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [assetsReady, initGame]);

  // --- FILE IMPORT (File Picker, Drag-Drop, Clipboard Paste — via PlatformAdapter) ---
  const importImageFile = useCallback(
    (
      file: File,
      displayLabel?: string,
      sourceKindOverride?: DocumentSourceKind,
    ) => {
      const platform = getPlatformAdapter();
      const validation = platform.files.validateImageFile(file);
      if (!validation.ok) {
        gameAudio.playErrorBuzz();
        setRecoverableError({
          title: t('error.unsupportedFileTitle'),
          message: validation.error ?? t('error.unsupportedFileMsg'),
          primaryActionLabel: t('error.openAnotherFile'),
          onPrimaryAction: () => fileInputRef.current?.click(),
        });
        return;
      }

      if (validation.isProject) {
        void platform.files.readFileAsText(file).then(async (readRes) => {
          if (!readRes.ok || !readRes.data) {
            gameAudio.playErrorBuzz();
            setRecoverableError({
              title: t('error.projectReadTitle'),
              message: readRes.error ?? t('error.projectReadMsg'),
              primaryActionLabel: t('error.openAnotherFile'),
              onPrimaryAction: () => projectInputRef.current?.click(),
            });
            return;
          }
          try {
            const proj = JSON.parse(readRes.data) as ProjectFile;
            const finishes = readFinishes(proj.finishes);
            const paletteId = CURATED_PALETTES.find(p => p.id === proj.activeCuratedPaletteId)?.id ?? null;
            if (!proj?.sourceBase64 || !proj?.logicalBase64 || !proj?.params) {
              throw new Error('Missing required project data.');
            }
            const src = await dataUrlToBuffer(proj.sourceBase64);
            const log = await dataUrlToBuffer(proj.logicalBase64);
            const report = analyzeImage(src);
            const emptyMask = new Uint8Array(log.width * log.height);
            const existingNames = openDocumentsRef.current.map((d) => d.name);
            const displayName = formatDocumentDisplayName(
              proj.name || file.name,
              existingNames,
              'project',
            );
            const nextMeta: ImageMetadata = {
              name: displayName,
              format: t('naming.formatProject'),
              width: src.width,
              height: src.height,
              uniqueColors: countUniqueColors(src),
              hasTransparency: true,
              partialAlphaCount: 0,
              fileSize: file.size,
            };
            const pal = extractPalette(log, 64, proj.lockedColors ?? []);
            const docHistory = new HistoryManager(DOCUMENT_HISTORY_LIMIT);
            docHistory.reset({
              label: t('history.projectLoaded'),
              category: 'init',
              detail: `${log.width}×${log.height}`,
              buffer: log,
              finishes,
              protectMask: emptyMask,
              selectionMask: null,
              params: proj.params,
              defects: [],
              modifiedMask: null,
              activeCuratedPaletteId: paletteId,
              sourceBuffer: src,
              metadata: nextMeta,
              analysis: report,
              timestamp: Date.now(),
            });

            if (activeDocIdRef.current) {
              flushPendingParamHistory();
              snapshotActiveDocIntoList();
            }

            const initialViewState = createDefaultDocumentViewState({
              viewMode: 'slider',
              backdrop: preferencesRef.current.defaultBackdrop,
              customBackdropColor: customBackdropColorRef.current,
              checkerSize: checkerSizeRef.current,
              showRulers: showRulersRef.current,
              gridConfig: {...gridConfigRef.current},
            });

            const docId = createDocumentId();
            const newDoc: StudioDocument = {
              id: docId,
              name: displayName,
              sourceFileName: file.name,
              sourceKind: 'project',
              format: t('naming.formatProject'),
              sampleId: null,
              dirty: false,
              savedHistoryIndex: 0,
              metadata: nextMeta,
              // Immutable shared reference — zero duplicate source memory
              masterOriginalImage: src,
              masterMetadata: {...nextMeta},
              sourceImage: src,
              restoredImage: log,
              modifiedMask: null,
              protectionMask: emptyMask,
              selectionMask: null,
              analysis: report,
              config: proj.params,
              restorationReport: null,
              palette: pal,
              defects: [],
              selectedDefectId: null,
              cropRect: null,
              cropTarget: 'source',
              savedCropRegions: [],
              lockAspectRatio: true,
              lockedAspectRatio: src.width / Math.max(1, src.height),
              activeCuratedPaletteId: paletteId,
              paletteSortMode: 'frequency',
              customPaletteOrder: [],
              diagnosticOverlays: {
                showSuspicious: false,
                showDetectedDefects: false,
                showModifiedPixels: false,
                hiddenCategories: [],
              },
              spritesheetConfig: createDefaultSpritesheetConfig(src.width, src.height),
              hslAdj: DEFAULT_HSL_ADJUSTMENTS,
              sprites: [],
              viewState: initialViewState,
              history: docHistory,
              lastActiveAt: Date.now(),
            };

            const nextList = [...openDocumentsRef.current, newDoc];
            openDocumentsRef.current = nextList;
            setOpenDocuments(nextList);
            activateDocumentRecord(newDoc, true);
            setRecoverableError(null);
            gameAudio.playConfirmSelect();
            showToast(t('toast.projectLoaded', {name: displayName}));
          } catch {
            gameAudio.playErrorBuzz();
            setRecoverableError({
              title: t('error.projectCorruptTitle'),
              message: t('error.projectCorruptMsg', {name: file.name}),
              primaryActionLabel: t('error.openAnotherProject'),
              onPrimaryAction: () => projectInputRef.current?.click(),
            });
          }
        });
        return;
      }

      void platform.files.readFileAsArrayBuffer(file).then((bufRes) => {
        if (!bufRes.ok || !bufRes.data) {
          gameAudio.playErrorBuzz();
          setRecoverableError({
            title: t('error.fileReadTitle'),
            message:
              bufRes.error ?? t('error.fileReadMsg', {name: file.name}),
            primaryActionLabel: t('error.openAnotherFile'),
            onPrimaryAction: () => fileInputRef.current?.click(),
          });
          return;
        }

        const bytes = new Uint8Array(bufRes.data);
        const headerCheck = platform.files.validateImageBytes(bytes, file.name);
        if (!headerCheck.ok) {
          gameAudio.playErrorBuzz();
          setRecoverableError({
            title: t('error.imageCorruptTitle'),
            message: headerCheck.error ?? t('error.unsupportedFileMsg'),
            primaryActionLabel: t('error.openAnotherFile'),
            onPrimaryAction: () => fileInputRef.current?.click(),
          });
          return;
        }

        const blobUrl = URL.createObjectURL(
          new Blob([bytes], {type: file.type || 'image/png'}),
        );
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(blobUrl);
          if (img.naturalWidth < 1 || img.naturalHeight < 1) {
            gameAudio.playErrorBuzz();
            setRecoverableError({
              title: t('error.emptyImageTitle'),
              message: t('error.emptyImageMsg', {name: file.name}),
              primaryActionLabel: t('error.openAnotherFile'),
              onPrimaryAction: () => fileInputRef.current?.click(),
            });
            return;
          }
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0);
          const id = ctx.getImageData(0, 0, c.width, c.height);
          const format = headerCheck.format ?? validation.format ?? 'PNG';
          const sourceKind: DocumentSourceKind = sourceKindOverride ?? 'file';
          const existingNames = openDocumentsRef.current.map((d) => d.name);
          const cleanLabel = formatDocumentDisplayName(
            displayLabel ?? file.name,
            existingNames,
            sourceKind,
          );
          const fullBuf: PixelBuffer = {
            width: c.width,
            height: c.height,
            data: new Uint8ClampedArray(id.data),
          };
          setRecoverableError(null);
          if (showImportCropPrefRef.current) {
            setPendingImport({
              buffer: fullBuf,
              fileName: file.name,
              displayLabel: cleanLabel,
              sourceKind,
              format,
              fileSize: file.size,
            });
            gameAudio.playCrispClick();
          } else {
            const finalName = loadDocumentBuffer(
              fullBuf,
              file.name,
              format,
              file.size,
              undefined,
              undefined,
              {type: 'reset'},
              undefined,
              {
                title: cleanLabel,
                sourceFileName: file.name,
                sourceKind,
                sampleId: null,
                openInNewTab: true,
              },
            );
            recordRecentFile({name: finalName, buffer: fullBuf});
            gameAudio.playConfirmSelect();
            showToast(
              t('toast.imported', {name: finalName, w: c.width, h: c.height}),
            );
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          gameAudio.playErrorBuzz();
          setRecoverableError({
            title: t('error.decodeFailedTitle'),
            message: t('error.decodeFailedMsg', {name: file.name}),
            primaryActionLabel: t('error.openAnotherFile'),
            onPrimaryAction: () => fileInputRef.current?.click(),
          });
        };
        img.src = blobUrl;
      });
    },
    [
      activateDocumentRecord,
      flushPendingParamHistory,
      loadDocumentBuffer,
      recordRecentFile,
      showToast,
      snapshotActiveDocIntoList,
      t,
    ],
  );

  const handleConfirmImportCrop = useCallback(
    (rect: Rect) => {
      const pending = pendingImportRef.current;
      if (!pending) return;
      const full = pending.buffer;
      const clamped = clampRectToBounds(rect, full.width, full.height);
      const isModified =
        clamped.x > 0 ||
        clamped.y > 0 ||
        clamped.w < full.width ||
        clamped.h < full.height;

      let partialAlpha = 0;
      let hasTrans = false;
      for (let i = 3; i < full.data.length; i += 4) {
        const a = full.data[i];
        if (a < 250) hasTrans = true;
        if (a > 8 && a < 247) partialAlpha++;
      }
      const fullMeta: ImageMetadata = {
        name: pending.displayLabel,
        format: pending.format,
        width: full.width,
        height: full.height,
        uniqueColors: countUniqueColors(full),
        hasTransparency: hasTrans,
        partialAlphaCount: partialAlpha,
        fileSize: pending.fileSize,
      };

      setPendingImport(null);
      if (gameStateRef.current.status === 'START') {
        initGame();
      }

      if (isModified) {
        const cropped = cropBuffer(full, clamped);
        const finalName = loadDocumentBuffer(
          cropped,
          pending.fileName,
          pending.format,
          pending.fileSize,
          undefined,
          undefined,
          {type: 'reset'},
          {buffer: full, metadata: fullMeta},
          {
            title: pending.displayLabel,
            sourceFileName: pending.fileName,
            sourceKind: pending.sourceKind,
            sampleId: null,
            openInNewTab: true,
          },
        );
        recordRecentFile({name: finalName, buffer: cropped});
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.importedCropped', {
            name: finalName,
            w: clamped.w,
            h: clamped.h,
          }),
        );
      } else {
        const finalName = loadDocumentBuffer(
          full,
          pending.fileName,
          pending.format,
          pending.fileSize,
          undefined,
          undefined,
          {type: 'reset'},
          undefined,
          {
            title: pending.displayLabel,
            sourceFileName: pending.fileName,
            sourceKind: pending.sourceKind,
            sampleId: null,
            openInNewTab: true,
          },
        );
        recordRecentFile({name: finalName, buffer: full});
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.imported', {
            name: finalName,
            w: full.width,
            h: full.height,
          }),
        );
      }
    },
    [loadDocumentBuffer, initGame, recordRecentFile, showToast, t],
  );

  const handleUseFullImport = useCallback(() => {
    const pending = pendingImportRef.current;
    if (!pending) return;
    setPendingImport(null);
    if (gameStateRef.current.status === 'START') {
      initGame();
    }
    const finalName = loadDocumentBuffer(
      pending.buffer,
      pending.fileName,
      pending.format,
      pending.fileSize,
      undefined,
      undefined,
      {type: 'reset'},
      undefined,
      {
        title: pending.displayLabel,
        sourceFileName: pending.fileName,
        sourceKind: pending.sourceKind,
        sampleId: null,
        openInNewTab: true,
      },
    );
    recordRecentFile({name: finalName, buffer: pending.buffer});
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.imported', {
        name: finalName,
        w: pending.buffer.width,
        h: pending.buffer.height,
      }),
    );
  }, [loadDocumentBuffer, initGame, recordRecentFile, showToast, t]);

  const handleCancelImportCrop = useCallback(() => {
    setPendingImport(null);
    gameAudio.playCrispClick();
  }, []);

  const handlePasteFromMenu = useCallback(async () => {
    const res = await getPlatformAdapter().clipboard.readImageBlob();
    if (res.ok && res.data) {
      importImageFile(
        new File([res.data.blob], 'portapapeles.png', {type: res.data.mimeType}),
        undefined,
        'clipboard',
      );
      return;
    }
    setRecoverableError({
      title: t('error.clipboardReadTitle'),
      message: res.error ?? t('error.clipboardReadMsg'),
      primaryActionLabel: t('error.openFile'),
      onPrimaryAction: () => fileInputRef.current?.click(),
    });
  }, [importImageFile, t]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        pendingImportRef.current ||
        activeModalRef.current ||
        pendingCloseQueueRef.current.length > 0
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (pixelClipboardRef.current) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            importImageFile(
              new File([blob], 'portapapeles.png', {type: blob.type}),
              undefined,
              'clipboard',
            );
            e.preventDefault();
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [importImageFile]);

  const displayLogicalBuffer = useMemo(
    () =>
      isDefaultHsl(hslAdj)
        ? logicalBuffer
        : applyHslContrast(logicalBuffer, hslAdj, protectMask),
    [logicalBuffer, hslAdj, protectMask],
  );

  // Real-time visual analysis masks computed directly from active pixel buffers
  const suspiciousMask = useMemo(
    () => computeSuspiciousMask(displayLogicalBuffer, defects),
    [displayLogicalBuffer, defects],
  );
  const suspiciousCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < suspiciousMask.length; i++) if (suspiciousMask[i]) n++;
    return n;
  }, [suspiciousMask]);

  const liveModifiedMask = useMemo(
    () =>
      computeModifiedPixelMask(
        sourceBuffer,
        displayLogicalBuffer,
        params.offsetX,
        params.offsetY,
        params.alphaThreshold,
      ),
    [
      sourceBuffer,
      displayLogicalBuffer,
      params.offsetX,
      params.offsetY,
      params.alphaThreshold,
    ],
  );
  const modifiedCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < liveModifiedMask.length; i++) {
      if (liveModifiedMask[i]) n++;
    }
    return n;
  }, [liveModifiedMask]);

  // --- UNDO / REDO / DIRECT SNAPSHOT JUMP ---
  const canUndo = historyUi.index > 0 || historyUi.hasPending;
  const canRedo =
    !historyUi.hasPending &&
    historyUi.index >= 0 &&
    historyUi.index < historyUi.entries.length - 1;

  const applyRestoredSnapshot = useCallback((snap: HistorySnapshot) => {
    suppressPipelineRef.current = true;
    try {
      const clonedBuf = cloneBuffer(snap.buffer);
      const clonedMask = new Uint8Array(snap.protectMask);
      const clonedSel = snap.selectionMask ? new Uint8Array(snap.selectionMask) : null;
      const clonedParams = cloneParams(snap.params);
      const clonedDefects = cloneDefects(snap.defects);
      const clonedModMask = snap.modifiedMask ? new Uint8Array(snap.modifiedMask) : null;

      const dimChanged =
        clonedBuf.width !== logicalBufferRef.current.width ||
        clonedBuf.height !== logicalBufferRef.current.height;
      const sourceChanged =
        snap.sourceBuffer !== undefined &&
        snap.sourceBuffer !== sourceBufferRef.current &&
        !buffersEqual(sourceBufferRef.current, snap.sourceBuffer);

      if (sourceChanged && snap.sourceBuffer) {
        // Preserve immutable reference without duplicating high-res source image
        setSourceBuffer(snap.sourceBuffer);
        setLockedAspectRatio(
          snap.sourceBuffer.width / Math.max(1, snap.sourceBuffer.height),
        );
      }
      if (sourceChanged && snap.metadata) {
        setMetadata({...snap.metadata, name: metadataRef.current.name});
      }
      if (sourceChanged && snap.analysis !== undefined) {
        setAnalysis(snap.analysis);
      }

      setParams(clonedParams);
      setLogicalBuffer(clonedBuf);
      setProtectMask(clonedMask);
      setSelectionMask(clonedSel);
      setDefects(clonedDefects);
      setModifiedMask(clonedModMask);
      setActiveCuratedPaletteId(snap.activeCuratedPaletteId);
      setHslAdj(DEFAULT_HSL_ADJUSTMENTS);
      setPalette(extractPalette(clonedBuf, 64, clonedParams.lockedColors));

      if (dimChanged || sourceChanged) {
        if (activeToolRef.current === 'crop') {
          const tBuf =
            cropTargetRef.current === 'source'
              ? snap.sourceBuffer ?? sourceBufferRef.current
              : clonedBuf;
          setCropRect({x: 0, y: 0, w: tBuf.width, h: tBuf.height});
        } else {
          setCropRect(null);
        }
        setFitToken((t) => t + 1);
      }
    } finally {
      suppressPipelineRef.current = false;
    }
  }, []);

  const handleUndo = useCallback(() => {
    if (pendingParamCommitRef.current) flushPendingParamHistory();
    const res = historyManagerRef.current.undo();
    if (!res) return;
    syncHistoryUi();
    applyRestoredSnapshot(res.snapshot);
    gameAudio.playCrispClick();
    showToast(
      t('toast.undone', {label: translateHistoryLabel(res.undoneLabel, locale)}),
    );
  }, [flushPendingParamHistory, syncHistoryUi, applyRestoredSnapshot, showToast, locale, t]);

  const handleRedo = useCallback(() => {
    if (pendingParamCommitRef.current) flushPendingParamHistory();
    const res = historyManagerRef.current.redo();
    if (!res) return;
    syncHistoryUi();
    applyRestoredSnapshot(res.snapshot);
    gameAudio.playCrispClick();
    showToast(
      t('toast.redone', {label: translateHistoryLabel(res.redoneLabel, locale)}),
    );
  }, [flushPendingParamHistory, syncHistoryUi, applyRestoredSnapshot, showToast, locale, t]);

  const handleJumpHistory = useCallback(
    (targetIdx: number) => {
      if (pendingParamCommitRef.current) flushPendingParamHistory();
      const snap = historyManagerRef.current.jumpTo(targetIdx);
      if (!snap) return;
      syncHistoryUi();
      applyRestoredSnapshot(snap);
      gameAudio.playCrispClick();
      showToast(
        t('toast.historyJump', {label: translateHistoryLabel(snap.label, locale)}),
      );
    },
    [flushPendingParamHistory, syncHistoryUi, applyRestoredSnapshot, showToast, locale, t],
  );

  // --- CANCELLABLE TASK RUNNER HELPERS ---
  const handleCancelActiveTask = useCallback(() => {
    taskAbortRef.current?.abort();
    batchCancelRef.current = true;
    gameAudio.playCrispClick();
  }, []);

  // --- EXPORT & CLIPBOARD COPY HANDLERS (via PlatformAdapter) ---
  const handleExportImage = useCallback(
    async (scale: number, format: 'png' | 'webp') => {
      try {
        const targetBuf = displayLogicalBuffer;
        const mime = format === 'webp' ? 'image/webp' : 'image/png';
        const blob = await bufferToBlob(targetBuf, scale, mime);
        const base = sanitizeExportBaseName(activeDocumentName);
        const suffix = scale === 1 ? '1x' : `${scale}x`;
        const res = await getPlatformAdapter().files.saveBlob(
          blob,
          `${base}_restored_${suffix}.${format}`,
          mime,
        );
        if (!res.ok) {
          throw new Error(res.error ?? t('error.exportImageMsg'));
        }
        markActiveDocSaved();
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.exportedImage', {
            fmt: format.toUpperCase(),
            scale: scale === 1 ? '1:1' : `${scale}×`,
            w: targetBuf.width * scale,
            h: targetBuf.height * scale,
          }),
        );
      } catch (err) {
        gameAudio.playErrorBuzz();
        setRecoverableError({
          title: t('error.exportImageTitle'),
          message:
            err instanceof Error ? err.message : t('error.exportImageMsg'),
          primaryActionLabel: t('error.openExportDialog'),
          onPrimaryAction: () => setExportDialogOpen(true),
        });
      }
    },
    [displayLogicalBuffer, activeDocumentName, markActiveDocSaved, showToast, t],
  );

  const handleCopyPngClipboard = useCallback(async () => {
    try {
      const targetBuf = displayLogicalBuffer;
      const blob = await bufferToBlob(targetBuf, 1, 'image/png');
      const res = await getPlatformAdapter().clipboard.writePngBlob(blob);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        setRecoverableError({
          title: t('error.copyClipboardTitle'),
          message: res.error ?? t('error.copyClipboardMsg'),
          primaryActionLabel: t('cmd.file.exportDialog'),
          onPrimaryAction: () => setExportDialogOpen(true),
        });
        return;
      }
      gameAudio.playConfirmSelect();
      showToast(
        t('toast.copiedPng', {w: targetBuf.width, h: targetBuf.height}),
      );
    } catch {
      gameAudio.playErrorBuzz();
      setRecoverableError({
        title: t('error.copyPngTitle'),
        message: t('error.copyPngMsg'),
        primaryActionLabel: t('cmd.file.exportDialog'),
        onPrimaryAction: () => setExportDialogOpen(true),
      });
    }
  }, [displayLogicalBuffer, showToast, t]);

  const handleExportPalette = useCallback(
    async (fmt: 'gpl' | 'json' | 'hex' | 'png') => {
      try {
        const base = sanitizeExportBaseName(activeDocumentName);
        const filesApi = getPlatformAdapter().files;
        let res;
        if (fmt === 'png') {
          const blob = await exportPalettePNG(palette);
          res = await filesApi.saveBlob(blob, `${base}_palette.png`, 'image/png');
        } else if (fmt === 'gpl') {
          const txt = exportPaletteGPL(palette, base);
          res = await filesApi.saveBlob(
            new Blob([txt], {type: 'text/plain'}),
            `${base}.gpl`,
            'text/plain',
          );
        } else if (fmt === 'hex') {
          const txt = exportPaletteHEX(palette);
          res = await filesApi.saveBlob(
            new Blob([txt], {type: 'text/plain'}),
            `${base}.hex`,
            'text/plain',
          );
        } else {
          const txt = exportPaletteJSON(palette, base);
          res = await filesApi.saveBlob(
            new Blob([txt], {type: 'application/json'}),
            `${base}_palette.json`,
            'application/json',
          );
        }
        if (!res.ok) throw new Error(res.error);
        gameAudio.playCrispClick();
        showToast(t('toast.exportedPalette', {fmt: fmt.toUpperCase()}));
      } catch (err) {
        gameAudio.playErrorBuzz();
        setRecoverableError({
          title: t('error.exportPaletteTitle'),
          message:
            err instanceof Error ? err.message : t('error.exportPaletteMsg'),
        });
      }
    },
    [activeDocumentName, palette, showToast, t],
  );

  const handleExportSheetZip = useCallback(
    async (scale: number) => {
      const controller = new AbortController();
      taskAbortRef.current = controller;
      const base = sanitizeExportBaseName(activeDocumentName);
      const enc = new TextEncoder();
      const files: Array<{name: string; data: Uint8Array}> = [];

      const activeSlices: SpriteSlice[] =
        slices.length > 0
          ? slices
          : [
              {
                id: 'single',
                name: base,
                x: 0,
                y: 0,
                w: logicalBuffer.width,
                h: logicalBuffer.height,
                source: sourceBuffer,
                restored: logicalBuffer,
                status: 'done',
              },
            ];

      try {
        for (let i = 0; i < activeSlices.length; i++) {
          if (controller.signal.aborted) {
            showToast(t('toast.zipCancelled'));
            return;
          }
          const sl = activeSlices[i];
          setActiveTask({
            id: 'zip-export',
            title: t('task.zipTitle'),
            stepText: t('task.zipSpriteStep', {
              cur: i + 1,
              total: activeSlices.length,
              name: sl.name,
            }),
            percent: Math.round(((i + 0.5) / (activeSlices.length + 1)) * 100),
            cancellable: true,
          });
          await new Promise((r) => window.setTimeout(r, 8));
          if (controller.signal.aborted) {
            showToast(t('toast.zipCancelled'));
            return;
          }
          const blob = await bufferToBlob(sl.restored ?? sl.source, scale, 'image/png');
          files.push({
            name: `sprites/${sl.name}.png`,
            data: new Uint8Array(await blob.arrayBuffer()),
          });
        }

        if (controller.signal.aborted) {
          showToast(t('toast.zipCancelled'));
          return;
        }
        setActiveTask({
          id: 'zip-export',
          title: t('task.zipTitle'),
          stepText: t('task.zipFinalStep'),
          percent: 92,
          cancellable: true,
        });
        await new Promise((r) => window.setTimeout(r, 8));
        if (controller.signal.aborted) {
          showToast(t('toast.zipCancelled'));
          return;
        }

        const {sheet, atlasJson} = packSpriteSheetAndAtlas(activeSlices, scale);
        const sheetBlob = await bufferToBlob(sheet, 1, 'image/png');
        files.push({
          name: `${base}_spritesheet.png`,
          data: new Uint8Array(await sheetBlob.arrayBuffer()),
        });
        files.push({name: `${base}_atlas.json`, data: enc.encode(atlasJson)});
        files.push({
          name: `${base}_palette.gpl`,
          data: enc.encode(exportPaletteGPL(palette, base)),
        });

        const zipBlob = buildZipBlob(files);
        const res = await getPlatformAdapter().files.saveBlob(
          zipBlob,
          `${base}_pixelrestore_pack.zip`,
          'application/zip',
        );
        if (!res.ok) throw new Error(res.error);
        markActiveDocSaved();
        gameAudio.playLevelUpStinger();
        showToast(t('toast.zipGenerated', {count: files.length}));
      } catch (err) {
        gameAudio.playErrorBuzz();
        setRecoverableError({
          title: t('error.zipTitle'),
          message: err instanceof Error ? err.message : t('error.zipMsg'),
          primaryActionLabel: t('error.retry'),
          onPrimaryAction: () => {
            void handleExportSheetZip(scale);
          },
        });
      } finally {
        setActiveTask(null);
        if (taskAbortRef.current === controller) {
          taskAbortRef.current = null;
        }
      }
    },
    [
      slices,
      logicalBuffer,
      sourceBuffer,
      activeDocumentName,
      palette,
      markActiveDocSaved,
      showToast,
      t,
    ],
  );

  // --- SELECTION & BACKGROUND REMOVAL ACTIONS ---
  const selectionActive = useMemo(() => hasAnySelection(selectionMask), [selectionMask]);

  const writeBufferToOsClipboard = useCallback(async (buf: PixelBuffer) => {
    try {
      const blob = await bufferToBlob(buf, 1, 'image/png');
      await getPlatformAdapter().clipboard.writePngBlob(blob);
    } catch {
      // OS clipboard may be blocked in sandboxed iframe; internal clipboard still works
    }
  }, []);

  const handleCopyPixels = useCallback(() => {
    const sel = selectionMaskRef.current;
    const buf = displayLogicalBuffer;
    if (sel && hasAnySelection(sel)) {
      const extracted = extractSelectionRegion(buf, sel);
      if (extracted) {
        pixelClipboardRef.current = {
          buffer: extracted.buffer,
          originX: extracted.originX,
          originY: extracted.originY,
          fromSelection: true,
        };
        void writeBufferToOsClipboard(extracted.buffer);
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.selectionCopied', {
            w: extracted.buffer.width,
            h: extracted.buffer.height,
          }),
        );
        return;
      }
    }
    const fullCopy = cloneBuffer(buf);
    pixelClipboardRef.current = {
      buffer: fullCopy,
      originX: 0,
      originY: 0,
      fromSelection: false,
    };
    void writeBufferToOsClipboard(fullCopy);
    gameAudio.playConfirmSelect();
    showToast(t('toast.pngCopied', {w: fullCopy.width, h: fullCopy.height}));
  }, [displayLogicalBuffer, writeBufferToOsClipboard, showToast, t]);

  const handleCutSelection = useCallback(() => {
    const sel = selectionMaskRef.current;
    if (!sel || !hasAnySelection(sel)) return;
    const extracted = extractSelectionRegion(displayLogicalBuffer, sel);
    if (!extracted) return;
    pixelClipboardRef.current = {
      buffer: extracted.buffer,
      originX: extracted.originX,
      originY: extracted.originY,
      fromSelection: true,
    };
    void writeBufferToOsClipboard(extracted.buffer);
    const {buffer, clearedCount} = eraseSelection(logicalBuffer, sel, protectMask);
    setLogicalBuffer(buffer);
    setPalette(extractPalette(buffer, 64, paramsRef.current.lockedColors));
    pushHistory(t('history.cutSelection'), buffer, protectMask);
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.selectionCut', {
        w: extracted.buffer.width,
        h: extracted.buffer.height,
        count: clearedCount,
      }),
    );
  }, [
    displayLogicalBuffer,
    logicalBuffer,
    protectMask,
    pushHistory,
    writeBufferToOsClipboard,
    showToast,
    t,
  ]);

  const handlePasteAction = useCallback(async () => {
    const clip = pixelClipboardRef.current;
    if (clip) {
      const base = logicalBufferRef.current;
      const pMask = protectMaskRef.current;
      const sel = selectionMaskRef.current;
      const next = cloneBuffer(base);

      let ox = Math.floor((base.width - clip.buffer.width) / 2);
      let oy = Math.floor((base.height - clip.buffer.height) / 2);

      if (sel && hasAnySelection(sel)) {
        let minX = base.width;
        let minY = base.height;
        for (let y = 0; y < base.height; y++) {
          for (let x = 0; x < base.width; x++) {
            if (sel[y * base.width + x]) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
            }
          }
        }
        if (minX < base.width && minY < base.height) {
          ox = minX;
          oy = minY;
        }
      } else if (
        clip.fromSelection &&
        clip.originX + clip.buffer.width <= base.width &&
        clip.originY + clip.buffer.height <= base.height
      ) {
        ox = clip.originX;
        oy = clip.originY;
      }

      const nextSel = new Uint8Array(base.width * base.height);
      let pastedPixels = 0;
      for (let y = 0; y < clip.buffer.height; y++) {
        const ty = oy + y;
        if (ty < 0 || ty >= base.height) continue;
        for (let x = 0; x < clip.buffer.width; x++) {
          const tx = ox + x;
          if (tx < 0 || tx >= base.width) continue;
          const si = (y * clip.buffer.width + x) * 4;
          const a = clip.buffer.data[si + 3];
          if (a === 0) continue;
          const pIdx = ty * base.width + tx;
          if (pMask && pMask[pIdx]) continue;
          const di = pIdx * 4;
          next.data[di] = clip.buffer.data[si];
          next.data[di + 1] = clip.buffer.data[si + 1];
          next.data[di + 2] = clip.buffer.data[si + 2];
          next.data[di + 3] = a;
          nextSel[pIdx] = 1;
          pastedPixels++;
        }
      }

      setLogicalBuffer(next);
      setSelectionMask(pastedPixels > 0 ? nextSel : null);
      setPalette(extractPalette(next, 64, paramsRef.current.lockedColors));
      pushHistory(
        t('history.paste', {w: clip.buffer.width, h: clip.buffer.height}),
        next,
        pMask,
        {selectionMask: pastedPixels > 0 ? nextSel : null},
      );
      gameAudio.playConfirmSelect();
      showToast(
        t('toast.pastedAt', {
          x: ox,
          y: oy,
          w: clip.buffer.width,
          h: clip.buffer.height,
        }),
      );
      return;
    }

    await handlePasteFromMenu();
  }, [pushHistory, showToast, handlePasteFromMenu, t]);

  const handleEraseSelection = useCallback(() => {
    if (!selectionMask || !hasAnySelection(selectionMask)) return;
    const {buffer, clearedCount} = eraseSelection(logicalBuffer, selectionMask, protectMask);
    if (clearedCount === 0) {
      showToast(t('toast.selectionAlreadyTransp'));
      return;
    }
    setLogicalBuffer(buffer);
    setPalette(extractPalette(buffer, 64, paramsRef.current.lockedColors));
    pushHistory(t('history.deleteSelection'), buffer, protectMask);
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.selectionDeleted', {count: formatNumber(clearedCount, locale)}),
    );
  }, [selectionMask, logicalBuffer, protectMask, pushHistory, showToast, locale, t]);

  const handleInvertSelection = useCallback(() => {
    if (!selectionMask) return;
    setSelectionMask(
      invertSelectionMask(selectionMask, logicalBuffer.width, logicalBuffer.height),
    );
    gameAudio.playCrispClick();
  }, [selectionMask, logicalBuffer.width, logicalBuffer.height]);

  const handleSetBgColor = useCallback(
    (rgba: RGBA) => {
      const solid: RGBA = [rgba[0], rgba[1], rgba[2], 255];
      const nextParams: PipelineParams = {...paramsRef.current, bgColor: solid};
      setParams(nextParams);
      if (nextParams.bgRemovalEnabled) {
        executePipeline(sourceBuffer, nextParams, analysis, protectMask, {
          debounceKey: 'bgColor',
          label: t('history.bgColor', {
            hex: rgbaToHex(solid[0], solid[1], solid[2]),
          }),
        });
      }
    },
    [sourceBuffer, analysis, protectMask, executePipeline, t],
  );

  const handlePickBgColorFromCanvas = useCallback(
    (rgba: RGBA, lx: number, ly: number) => {
      const solid: RGBA = [rgba[0], rgba[1], rgba[2], 255];
      const hex = rgbaToHex(solid[0], solid[1], solid[2]);
      setBgSeedCoord({x: lx, y: ly});
      setPickingBgColor(false);
      const nextParams: PipelineParams = {...paramsRef.current, bgColor: solid};
      setParams(nextParams);
      if (nextParams.bgRemovalEnabled) {
        executePipeline(
          sourceBuffer,
          nextParams,
          analysis,
          protectMask,
          'push',
          t('history.bgColor', {hex}),
        );
      }
      gameAudio.playConfirmSelect();
      showToast(t('toast.bgPicked', {hex}));
    },
    [sourceBuffer, analysis, protectMask, executePipeline, showToast, t],
  );

  const handleAutoDetectBgColor = useCallback(() => {
    const detected =
      detectBorderBackgroundColor(logicalBuffer) ??
      detectBorderBackgroundColor(sourceBuffer);
    if (!detected) {
      gameAudio.playErrorBuzz();
      showToast(t('toast.bordersAlreadyTransp'));
      return;
    }
    setBgSeedCoord(null);
    handleSetBgColor(detected);
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.borderDetected', {
        hex: rgbaToHex(detected[0], detected[1], detected[2]),
      }),
    );
  }, [logicalBuffer, sourceBuffer, handleSetBgColor, showToast, t]);

  const handleApplyBackgroundRemoval = useCallback(() => {
    const p = paramsRef.current;
    let targetColor = p.bgColor;
    if (!targetColor) {
      targetColor =
        detectBorderBackgroundColor(logicalBuffer) ??
        detectBorderBackgroundColor(sourceBuffer);
      if (!targetColor) {
        setPickingBgColor(true);
        gameAudio.playCrispClick();
        showToast(t('toast.clickCanvasBg'));
        return;
      }
      setParams((prev) => ({...prev, bgColor: targetColor}));
    }

    const mode: BgRemovalMode =
      p.bgMode ?? (p.bgContiguous ? 'borderContiguous' : 'global');
    const {buffer, clearedCount} = removeBackgroundDetailed(
      logicalBuffer,
      targetColor,
      p.bgTolerance,
      mode,
      p.bgProtectInterior,
      bgSeedCoord,
      protectMask,
    );

    const hex = rgbaToHex(targetColor[0], targetColor[1], targetColor[2]);
    if (clearedCount === 0) {
      gameAudio.playCrispClick();
      showToast(t('toast.bgNoMatch', {hex}));
      return;
    }

    let finalBuf = buffer;
    if (p.haloDecontaminate > 0) {
      finalBuf = decontaminateAlphaHalos(finalBuf, p.haloDecontaminate, p.alphaThreshold);
    }
    finalBuf = applyAlphaThreshold(finalBuf, p.alphaThreshold);

    const countStr = formatNumber(clearedCount, locale);
    setLogicalBuffer(finalBuf);
    setPalette(extractPalette(finalBuf, 64, p.lockedColors));
    pushHistory(
      t('history.bgRemoved', {count: countStr}),
      finalBuf,
      protectMask,
      {category: 'repair', detail: `−${countStr} px`},
    );
    gameAudio.playConfirmSelect();
    showToast(t('toast.bgRemoved', {count: countStr}));
  }, [logicalBuffer, sourceBuffer, bgSeedCoord, protectMask, pushHistory, showToast, locale, t]);

  const handleUseColorAsBg = useCallback(
    (rgba: RGBA) => {
      handleSetBgColor(rgba);
      focusDockPanel('properties', 'bg');
      const hex = rgbaToHex(rgba[0], rgba[1], rgba[2]);
      showToast(t('toast.bgPicked', {hex}));
    },
    [handleSetBgColor, focusDockPanel, showToast, t],
  );

  // --- CURATED PALETTES, HSL COLOR GRADING, FINISHING & TRANSFORMS ---
  const commitLogicalEdit = useCallback(
    (
      nextBuf: PixelBuffer,
      historyLabel: string,
      toastMsg: string,
      dimsChanged = false,
      curatedPaletteOverride?: string | null,
      historyMeta?: {category?: HistoryCategory; detail?: string},
      paramsOverride?: PipelineParams,
      finishes?: HistorySnapshot['finishes'],
    ) => {
      const nextMask = dimsChanged
        ? new Uint8Array(nextBuf.width * nextBuf.height)
        : protectMask;
      const nextParams =
        paramsOverride ??
        (dimsChanged
          ? {
              ...paramsRef.current,
              logicalW: nextBuf.width,
              logicalH: nextBuf.height,
            }
          : paramsRef.current);
      setLogicalBuffer(nextBuf);
      setProtectMask(nextMask);
      if (dimsChanged || paramsOverride) {
        setParams(nextParams);
        paramsRef.current = nextParams;
      }
      if (dimsChanged) {
        setSelectionMask(null);
        setFitToken((t) => t + 1);
      }
      setPalette(extractPalette(nextBuf, 64, nextParams.lockedColors));
      pushHistory(historyLabel, nextBuf, nextMask, {
        finishes,
        category: historyMeta?.category,
        detail: historyMeta?.detail ?? `${nextBuf.width}×${nextBuf.height}`,
        params: nextParams,
        selectionMask: dimsChanged ? null : selectionMaskRef.current,
        activeCuratedPaletteId:
          curatedPaletteOverride !== undefined
            ? curatedPaletteOverride
            : activeCuratedPaletteIdRef.current,
      });
      gameAudio.playConfirmSelect();
      showToast(toastMsg);
    },
    [protectMask, pushHistory, showToast],
  );

  const applyPalette = useCallback((
    colors: string[] | null, id: string | null, label: string, next: PipelineParams,
  ) => {
    const finishes = currentFinishes().filter(edit => edit.kind !== 'palette');
    setParams(next);
    paramsRef.current = next;
    executePipeline(sourceBuffer, next, analysis, protectMask, 'push',
      colors ? t('history.palettePreset', {label}) : t('history.originalPalette'),
      {category: 'color'},
      colors ? [{kind: 'palette', colors}, ...finishes] : finishes, id);
    gameAudio.playConfirmSelect();
    showToast(colors ? t('toast.remappedPalette', {label, count: colors.length})
      : t('toast.originalPaletteRestored'));
  }, [analysis, currentFinishes, executePipeline, protectMask, showToast, sourceBuffer, t]);

  const handleApplyCuratedPalette = useCallback((presetId: string | null) => {
    const preset = CURATED_PALETTES.find(p => p.id === presetId);
    if (preset) {
      applyPalette(preset.colors, preset.id,
        translateCuratedPaletteLabel(preset.id, preset.label, locale), paramsRef.current);
    } else if (presetId === null) {
      applyPalette(null, null, '', paramsRef.current);
    }
  }, [applyPalette, locale]);

  const handleSavePalettePreset = useCallback(
    (name: string) => {
      const colors = [...new Set(palette.map((entry) => entry.hex.toUpperCase()))];
      const trimmedName = name.trim().slice(0, 60);
      if (!trimmedName || colors.length === 0) return;
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `palette-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setSavedPalettePresets((prev) => {
        const next = [
          ...prev,
          {id, name: trimmedName, colors, ditherMode: paramsRef.current.ditherMode},
        ];
        saveSavedPalettePresets(next);
        return next;
      });
    },
    [palette],
  );

  const handleRenamePalettePreset = useCallback((id: string, name: string) => {
    const trimmedName = name.trim().slice(0, 60);
    if (!trimmedName) return;
    setSavedPalettePresets((prev) => {
      const next = prev.map((preset) =>
        preset.id === id ? {...preset, name: trimmedName} : preset,
      );
      saveSavedPalettePresets(next);
      return next;
    });
  }, []);

  const handleDeletePalettePreset = useCallback((id: string) => {
    setSavedPalettePresets((prev) => {
      const next = prev.filter((preset) => preset.id !== id);
      saveSavedPalettePresets(next);
      return next;
    });
  }, []);

  const handleApplyPalettePreset = useCallback(
    (id: string) => {
      const preset = savedPalettePresets.find((candidate) => candidate.id === id);
      if (!preset) return;
      applyPalette(preset.colors, null, preset.name, {
        ...paramsRef.current, ditherMode: preset.ditherMode,
      });
    },
    [savedPalettePresets, applyPalette],
  );

  const handleApplyHslAdj = useCallback(() => {
    if (isDefaultHsl(hslAdj)) return;
    setHslAdj(DEFAULT_HSL_ADJUSTMENTS);
    commitLogicalEdit(
      displayLogicalBuffer,
      t('history.hslAdjust'),
      t('toast.hslApplied'),
      false,
      undefined,
      {category: 'color'},
      undefined,
      [...currentFinishes(), {kind: 'hsl', adjustment: hslAdj}],
    );
  }, [hslAdj, displayLogicalBuffer, commitLogicalEdit, currentFinishes, t]);

  const handleResetHslAdj = useCallback(() => {
    setHslAdj(DEFAULT_HSL_ADJUSTMENTS);
    gameAudio.playCrispClick();
    showToast(t('toast.hslReset'));
  }, [showToast, t]);

  const handleApplyAutoOutline = useCallback(
    (opts: AutoOutlineOptions) => {
      const {buffer, changed} = applyAutoOutline(displayLogicalBuffer, opts, protectMask);
      if (!changed) {
        showToast(t(opts.remove ? 'toast.noOutlinePixels' : 'toast.noOutlineEdges'));
        return;
      }
      const label = t(opts.remove ? 'inspector.removeOutline' : 'inspector.applyOutline');
      const finishes = [...currentFinishes()];
      if (!isDefaultHsl(hslAdj)) {
        finishes.push({kind: 'hsl', adjustment: hslAdj});
        setHslAdj(DEFAULT_HSL_ADJUSTMENTS);
      }
      finishes.push({kind: 'outline', options: opts});
      commitLogicalEdit(
        buffer, `${label} · ${opts.thickness} px`, `${label} · ${opts.thickness} px`,
        false, undefined,
        {category: 'repair', detail: `${opts.remove ? '−' : '+'}${changed} px`},
        undefined, finishes,
      );
    },
    [displayLogicalBuffer, hslAdj, protectMask, commitLogicalEdit, currentFinishes, showToast, t],
  );

  const handleCleanFloatingIslands = useCallback(
    (maxPixels: number) => {
      const {buffer, removedIslands, removedPixels} = cleanFloatingIslands(
        logicalBuffer,
        maxPixels,
        protectMask,
      );
      if (removedIslands === 0) {
        gameAudio.playCrispClick();
        showToast(t('toast.noIslands', {max: maxPixels}));
        return;
      }
      commitLogicalEdit(
        buffer,
        t('history.cleanIslands', {count: removedIslands}),
        t('toast.islandsCleaned', {
          islands: removedIslands,
          px: removedPixels,
        }),
        false,
        undefined,
        {category: 'repair', detail: `−${removedPixels} px`},
      );
    },
    [logicalBuffer, protectMask, commitLogicalEdit, showToast, t],
  );

  const handleDecontaminateHalosNow = useCallback(
    (strength: number) => {
      const {buffer, cleanedPixels} = decontaminateEdgeFringe(
        logicalBuffer,
        paramsRef.current.bgColor,
        strength,
        protectMask,
      );
      if (cleanedPixels === 0) {
        gameAudio.playCrispClick();
        showToast(t('toast.noHalos'));
        return;
      }
      commitLogicalEdit(
        buffer,
        t('history.decontaminateHalos'),
        t('toast.halosCleaned', {px: cleanedPixels}),
      );
    },
    [logicalBuffer, protectMask, commitLogicalEdit, showToast, t],
  );

  const handleTransformCanvas = useCallback(
    (
      op:
        | 'flipH'
        | 'flipV'
        | 'rotCCW'
        | 'rotCW'
        | 'rot180'
        | 'center'
        | 'square'
        | 'pow2',
    ) => {
      let next: PixelBuffer;
      let label = '';
      let dimsChanged = false;
      switch (op) {
        case 'flipH':
          next = flipBufferHorizontal(logicalBuffer);
          label = t('history.flipH');
          break;
        case 'flipV':
          next = flipBufferVertical(logicalBuffer);
          label = t('history.flipV');
          break;
        case 'rotCCW':
          next = rotateBuffer90CCW(logicalBuffer);
          label = t('history.rotCCW');
          dimsChanged =
            next.width !== logicalBuffer.width || next.height !== logicalBuffer.height;
          break;
        case 'rotCW':
          next = rotateBuffer90CW(logicalBuffer);
          label = t('history.rotCW');
          dimsChanged =
            next.width !== logicalBuffer.width || next.height !== logicalBuffer.height;
          break;
        case 'rot180':
          next = rotateBuffer90CW(rotateBuffer90CW(logicalBuffer));
          label = t('history.rot180');
          break;
        case 'center':
          next = centerSpriteInBuffer(logicalBuffer);
          label = t('history.centerSprite');
          break;
        case 'square':
          next = padBufferToCanvas(logicalBuffer, 'square');
          label = t('history.squareCanvas', {w: next.width, h: next.height});
          dimsChanged =
            next.width !== logicalBuffer.width || next.height !== logicalBuffer.height;
          break;
        case 'pow2':
          next = padBufferToCanvas(logicalBuffer, 'pow2');
          label = t('history.pow2Canvas', {w: next.width, h: next.height});
          dimsChanged =
            next.width !== logicalBuffer.width || next.height !== logicalBuffer.height;
          break;
      }
      commitLogicalEdit(
        next,
        label,
        t('toast.transformApplied', {label, w: next.width, h: next.height}),
        dimsChanged,
        undefined,
        {category: 'transform'},
      );
    },
    [logicalBuffer, commitLogicalEdit, t],
  );

  const handleApplyResizeModal = useCallback(
    (targetW: number, targetH: number, method: ResizeMethod) => {
      setActiveModal(null);
      if (method === 'reconstruct') {
        const clampedW = Math.max(1, Math.min(512, Math.round(targetW)));
        const clampedH = Math.max(1, Math.min(512, Math.round(targetH)));
        const nextParams: PipelineParams = {
          ...paramsRef.current,
          logicalW: clampedW,
          logicalH: clampedH,
        };
        setParams(nextParams);
        executePipeline(
          sourceBufferRef.current,
          nextParams,
          analysisRef.current,
          protectMaskRef.current,
          'push',
          t('history.reconstruct', {w: clampedW, h: clampedH}),
        );
        setFitToken((v) => v + 1);
        gameAudio.playConfirmSelect();
        showToast(t('toast.reconstructedGrid', {w: clampedW, h: clampedH}));
        return;
      }

      const resized = resizeBufferNearest(logicalBufferRef.current, targetW, targetH);
      const dimsChanged =
        resized.width !== logicalBufferRef.current.width ||
        resized.height !== logicalBufferRef.current.height;
      commitLogicalEdit(
        resized,
        t('history.resize', {w: resized.width, h: resized.height}),
        t('toast.resizedNearest', {w: resized.width, h: resized.height}),
        dimsChanged,
      );
    },
    [executePipeline, commitLogicalEdit, showToast, t],
  );

  const handleApplyCanvasSizeModal = useCallback(
    (targetW: number, targetH: number, anchor: Anchor3x3) => {
      setActiveModal(null);
      const resized = resizeCanvasWithAnchor(
        logicalBufferRef.current,
        targetW,
        targetH,
        anchor,
      );
      const dimsChanged =
        resized.width !== logicalBufferRef.current.width ||
        resized.height !== logicalBufferRef.current.height;
      commitLogicalEdit(
        resized,
        t('history.canvasSize', {w: resized.width, h: resized.height}),
        t('toast.canvasSizeApplied', {w: resized.width, h: resized.height}),
        dimsChanged,
      );
    },
    [commitLogicalEdit, t],
  );

  const handleTrimWithMargin = useCallback(
    (margin: number) => {
      const next = trimBufferWithMargin(logicalBuffer, margin);
      const dimsChanged =
        next.width !== logicalBuffer.width || next.height !== logicalBuffer.height;
      commitLogicalEdit(
        next,
        t('history.autoTrim', {margin}),
        t('toast.trimmed', {w: next.width, h: next.height, margin}),
        dimsChanged,
      );
    },
    [logicalBuffer, commitLogicalEdit, t],
  );

  const handleNudge1px = useCallback(
    (dx: number, dy: number, wrap: boolean) => {
      const next = nudgeBuffer1px(logicalBuffer, dx, dy, wrap);
      const dirLabel = dx < 0 ? '←' : dx > 0 ? '→' : dy < 0 ? '↑' : '↓';
      commitLogicalEdit(
        next,
        t('history.nudge', {
          dir: dirLabel,
          wrap: wrap ? t('history.nudgeWrap') : '',
        }),
        t('toast.nudged', {
          dir: dirLabel,
          wrap: wrap ? t('toast.nudgedWrap') : '',
        }),
      );
    },
    [logicalBuffer, commitLogicalEdit, t],
  );

  const handleAltPickColor = useCallback(
    (rgba: RGBA) => {
      if (rgba[3] < 16) {
        showToast(t('toast.transparentPixel'));
        return;
      }
      const solid: RGBA = [rgba[0], rgba[1], rgba[2], 255];
      setActiveColor(solid);
      gameAudio.playCrispClick();
      showToast(
        t('toast.altPicked', {hex: rgbaToHex(solid[0], solid[1], solid[2])}),
      );
    },
    [showToast, t],
  );

  // --- INTERACTIVE CROP SYSTEM ---
  const activateCropTool = useCallback((targetOverride?: CropTarget) => {
    if (activeToolRef.current !== 'crop') {
      prevToolBeforeCropRef.current = activeToolRef.current;
    }
    const nextTarget: CropTarget = targetOverride ?? 'source';
    const targetBuf =
      nextTarget === 'source' ? sourceBufferRef.current : logicalBufferRef.current;
    setActiveTool('crop');
    setCropTarget(nextTarget);
    setCropRect({x: 0, y: 0, w: targetBuf.width, h: targetBuf.height});
    if (nextTarget === 'source') {
      if (viewModeRef.current !== 'original') setViewMode('original');
    } else if (viewModeRef.current !== 'restored') {
      setViewMode('restored');
    }
    gameAudio.playCrispClick();
  }, []);

  const handleChangeCropTarget = useCallback((nextTarget: CropTarget) => {
    const targetBuf =
      nextTarget === 'source' ? sourceBufferRef.current : logicalBufferRef.current;
    setCropTarget(nextTarget);
    setCropRect({x: 0, y: 0, w: targetBuf.width, h: targetBuf.height});
    if (nextTarget === 'source') {
      if (viewModeRef.current !== 'original') setViewMode('original');
    } else if (viewModeRef.current !== 'restored') {
      setViewMode('restored');
    }
    gameAudio.playCrispClick();
  }, []);

  const handleCropFieldChange = useCallback(
    (field: 'x' | 'y' | 'w' | 'h', rawVal: number) => {
      if (!Number.isFinite(rawVal)) return;
      const targetBuf =
        cropTargetRef.current === 'source'
          ? sourceBufferRef.current
          : logicalBufferRef.current;
      const maxW = Math.max(1, targetBuf.width);
      const maxH = Math.max(1, targetBuf.height);
      const cur = cropRectRef.current ?? {x: 0, y: 0, w: maxW, h: maxH};
      const val = Math.round(rawVal);

      let next: Rect = {...cur};
      if (field === 'x') {
        const nx = Math.max(0, Math.min(maxW - 1, val));
        next = {x: nx, y: cur.y, w: Math.max(1, Math.min(cur.w, maxW - nx)), h: cur.h};
      } else if (field === 'y') {
        const ny = Math.max(0, Math.min(maxH - 1, val));
        next = {x: cur.x, y: ny, w: cur.w, h: Math.max(1, Math.min(cur.h, maxH - ny))};
      } else if (field === 'w') {
        next = {...cur, w: Math.max(1, Math.min(maxW - cur.x, val))};
      } else {
        next = {...cur, h: Math.max(1, Math.min(maxH - cur.y, val))};
      }
      setCropRect(clampRectToBounds(next, maxW, maxH));
    },
    [],
  );

  const handleCropAutoBounds = useCallback(() => {
    const targetBuf =
      cropTargetRef.current === 'source'
        ? sourceBufferRef.current
        : logicalBufferRef.current;
    const trimmed = autoTrimSmart(targetBuf, 16, 26);
    setCropRect(trimmed);
    gameAudio.playCrispClick();
    if (trimmed.w === targetBuf.width && trimmed.h === targetBuf.height) {
      showToast(t('toast.autoBoundsFull'));
    } else {
      showToast(
        t('toast.autoBoundsFit', {
          w: trimmed.w,
          h: trimmed.h,
          x: trimmed.x,
          y: trimmed.y,
        }),
      );
    }
  }, [showToast, t]);

  const handleAddCropRegion = useCallback(() => {
    const target = cropTargetRef.current;
    const targetBuf =
      target === 'source' ? sourceBufferRef.current : logicalBufferRef.current;
    const rect = clampRectToBounds(
      cropRectRef.current ?? {x: 0, y: 0, w: targetBuf.width, h: targetBuf.height},
      targetBuf.width,
      targetBuf.height,
    );
    setSavedCropRegions((prev) => {
      const nextIdx = prev.length + 1;
      return [
        ...prev,
        {
          id: `crop_reg_${Date.now()}_${nextIdx}`,
          label: `region_${String(nextIdx).padStart(2, '0')}`,
          rect,
          target,
        },
      ];
    });
    gameAudio.playConfirmSelect();
    showToast(t('toast.regionSaved', {w: rect.w, h: rect.h}));
  }, [showToast, t]);

  const handleExtractSingleCrop = useCallback(() => {
    const target = cropTargetRef.current;
    const targetBuf =
      target === 'source' ? sourceBufferRef.current : logicalBufferRef.current;
    const rect = clampRectToBounds(
      cropRectRef.current ?? {x: 0, y: 0, w: targetBuf.width, h: targetBuf.height},
      targetBuf.width,
      targetBuf.height,
    );
    const sub = cropBuffer(targetBuf, rect);
    setSlices((prev) => {
      const idx = prev.length + 1;
      const slice: SpriteSlice = {
        id: `crop_slice_${Date.now()}_${idx}`,
        name:
          target === 'source'
            ? `recorte_${String(idx).padStart(2, '0')}`
            : `sprite1x_${String(idx).padStart(2, '0')}`,
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: rect.h,
        source: sub,
        restored: target === 'logical' ? cloneBuffer(sub) : undefined,
        restoredDimensions:
          target === 'logical' ? {width: sub.width, height: sub.height} : undefined,
        status: target === 'logical' ? 'completed' : 'pending',
        selected: true,
      };
      return [...prev, slice];
    });
    focusDockPanel('batch');
    gameAudio.playConfirmSelect();
    showToast(t('toast.spriteExtracted', {w: rect.w, h: rect.h}));
  }, [focusDockPanel, showToast, t]);

  const handleExtractAllSavedCropRegions = useCallback(() => {
    if (savedCropRegions.length === 0) return;
    const count = savedCropRegions.length;
    setSlices((prev) => {
      const baseIdx = prev.length;
      const added: SpriteSlice[] = savedCropRegions.map((reg, i) => {
        const targetBuf =
          reg.target === 'source' ? sourceBufferRef.current : logicalBufferRef.current;
        const clamped = clampRectToBounds(reg.rect, targetBuf.width, targetBuf.height);
        const sub = cropBuffer(targetBuf, clamped);
        return {
          id: `crop_multi_${Date.now()}_${i}`,
          name: `region_${String(baseIdx + i + 1).padStart(2, '0')}`,
          x: clamped.x,
          y: clamped.y,
          w: clamped.w,
          h: clamped.h,
          source: sub,
          restored: reg.target === 'logical' ? cloneBuffer(sub) : undefined,
          restoredDimensions:
            reg.target === 'logical'
              ? {width: sub.width, height: sub.height}
              : undefined,
          status: reg.target === 'logical' ? 'completed' : 'pending',
          selected: true,
        };
      });
      return [...prev, ...added];
    });
    setSavedCropRegions([]);
    focusDockPanel('batch');
    gameAudio.playLevelUpStinger();
    showToast(t('toast.spritesExtracted', {count}));
  }, [savedCropRegions, focusDockPanel, showToast, t]);

  const handleFocusSavedCropRegion = useCallback((region: CropRegion) => {
    if (activeToolRef.current !== 'crop') {
      prevToolBeforeCropRef.current = activeToolRef.current;
    }
    setActiveTool('crop');
    setCropTarget(region.target);
    setCropRect({...region.rect});
    setViewMode(region.target === 'source' ? 'original' : 'restored');
    gameAudio.playCrispClick();
  }, []);

  const handleRemoveSavedCropRegion = useCallback((id: string) => {
    setSavedCropRegions((prev) => prev.filter((r) => r.id !== id));
    gameAudio.playCrispClick();
  }, []);

  const handleCancelCrop = useCallback(() => {
    setCropRect(null);
    const prev = prevToolBeforeCropRef.current;
    setActiveTool(prev === 'crop' ? 'pencil' : prev);
    gameAudio.playCrispClick();
  }, []);

  const handleApplyActiveCrop = useCallback(() => {
    const target = cropTargetRef.current;
    const rawRect = cropRectRef.current;
    if (!rawRect) return;

    if (target === 'source') {
      const src = sourceBufferRef.current;
      const clamped = clampRectToBounds(rawRect, src.width, src.height);
      if (
        clamped.x === 0 &&
        clamped.y === 0 &&
        clamped.w === src.width &&
        clamped.h === src.height
      ) {
        gameAudio.playCrispClick();
        showToast(t('toast.adjustCropFirst'));
        return;
      }
      const srcCropped = cropBuffer(src, clamped);
      loadDocumentBuffer(
        srcCropped,
        metadata.name,
        metadata.format,
        metadata.fileSize,
        paramsRef.current.profile,
        undefined,
        {
          type: 'push',
          label: t('history.cropImage', {w: clamped.w, h: clamped.h}),
          category: 'crop',
          detail: `${clamped.w}×${clamped.h}`,
        },
      );
      setSavedCropRegions((prev) => prev.filter((r) => r.target !== 'source'));
      setCropRect(null);
      const prevTool = prevToolBeforeCropRef.current;
      setActiveTool(prevTool === 'crop' ? 'pencil' : prevTool);
      setViewMode('restored');
      gameAudio.playConfirmSelect();
      showToast(t('toast.imageCropped', {w: clamped.w, h: clamped.h}));
      return;
    }

    const log = logicalBufferRef.current;
    const clamped = clampRectToBounds(rawRect, log.width, log.height);
    if (
      clamped.x === 0 &&
      clamped.y === 0 &&
      clamped.w === log.width &&
      clamped.h === log.height
    ) {
      gameAudio.playCrispClick();
      showToast(t('toast.adjustCropFirst'));
      return;
    }
    const logCropped = cropBuffer(log, clamped);
    const maskCropped = cropMask(protectMaskRef.current, log.width, log.height, clamped);
    const nextParams: PipelineParams = {
      ...paramsRef.current,
      logicalW: logCropped.width,
      logicalH: logCropped.height,
    };
    setLogicalBuffer(logCropped);
    setProtectMask(maskCropped);
    setSelectionMask(null);
    setParams(nextParams);
    setLockedAspectRatio(logCropped.width / Math.max(1, logCropped.height));
    setPalette(extractPalette(logCropped, 64, nextParams.lockedColors));
    pushHistory(
      t('history.cropLogical', {w: logCropped.width, h: logCropped.height}),
      logCropped,
      maskCropped,
      {
        category: 'crop',
        detail: `${logCropped.width}×${logCropped.height}`,
        params: nextParams,
        selectionMask: null,
      },
    );
    setSavedCropRegions((prev) => prev.filter((r) => r.target !== 'logical'));
    setCropRect(null);
    const prevTool = prevToolBeforeCropRef.current;
    setActiveTool(prevTool === 'crop' ? 'pencil' : prevTool);
    setViewMode('restored');
    setFitToken((v) => v + 1);
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.logicalCropped', {w: logCropped.width, h: logCropped.height}),
    );
  }, [metadata, loadDocumentBuffer, pushHistory, showToast, t]);

  const handleRestoreFullOriginal = useCallback(() => {
    if (!masterSourceBuffer || !isSourceCropped) return;
    const full = masterSourceBuffer;
    loadDocumentBuffer(
      full,
      masterMetadata?.name ?? metadata.name,
      masterMetadata?.format ?? metadata.format,
      masterMetadata?.fileSize ?? metadata.fileSize,
      paramsRef.current.profile,
      undefined,
      {
        type: 'push',
        label: t('history.restoreFull', {w: full.width, h: full.height}),
        category: 'crop',
        detail: `${full.width}×${full.height}`,
      },
    );
    setSavedCropRegions((prev) => prev.filter((r) => r.target !== 'source'));
    if (activeToolRef.current === 'crop' && cropTargetRef.current === 'source') {
      setCropRect({x: 0, y: 0, w: full.width, h: full.height});
    }
    gameAudio.playConfirmSelect();
    showToast(
      t('toast.fullOriginalRestored', {w: full.width, h: full.height}),
    );
  }, [
    masterSourceBuffer,
    masterMetadata,
    isSourceCropped,
    metadata,
    loadDocumentBuffer,
    showToast,
    t,
  ]);

  const handleRecropFullOriginal = useCallback(() => {
    if (!masterSourceBuffer) return;
    const full = masterSourceBuffer;
    if (isSourceCropped) {
      loadDocumentBuffer(
        full,
        masterMetadata?.name ?? metadata.name,
        masterMetadata?.format ?? metadata.format,
        masterMetadata?.fileSize ?? metadata.fileSize,
        paramsRef.current.profile,
        undefined,
        {
          type: 'push',
          label: t('history.recropFull', {w: full.width, h: full.height}),
          category: 'crop',
          detail: `${full.width}×${full.height}`,
        },
      );
      setSavedCropRegions((prev) => prev.filter((r) => r.target !== 'source'));
    }
    if (activeToolRef.current !== 'crop') {
      prevToolBeforeCropRef.current = activeToolRef.current;
    }
    setActiveTool('crop');
    setCropTarget('source');
    setViewMode('original');
    setCropRect({x: 0, y: 0, w: full.width, h: full.height});
    gameAudio.playConfirmSelect();
    showToast(t('toast.recroppingFull', {w: full.width, h: full.height}));
  }, [
    masterSourceBuffer,
    masterMetadata,
    isSourceCropped,
    metadata,
    loadDocumentBuffer,
    showToast,
    t,
  ]);

  // --- COMMAND REGISTRY DISPATCH REF (Populated below once all studio handlers exist) ---
  const studioCommandsRef = useRef<readonly StudioCommand[]>([]);
  const executeRegisteredCommandRef = useRef<(cmd: StudioCommand) => void>(() => {});
  const cropKeyHandlersRef = useRef({
    handleCancelCrop,
    handleApplyActiveCrop,
    handleToggleCleanCanvas,
    handleExitToRestored,
    handleCancelActiveTask,
  });
  cropKeyHandlersRef.current = {
    handleCancelCrop,
    handleApplyActiveCrop,
    handleToggleCleanCanvas,
    handleExitToRestored,
    handleCancelActiveTask,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(true);

      // Escape cancels active cancellable operation first
      if (e.key === 'Escape' && activeTaskRef.current?.cancellable) {
        e.preventDefault();
        cropKeyHandlersRef.current.handleCancelActiveTask();
        return;
      }

      // Yield cleanly when any modal, popover menu, context menu, or palette is open
      if (
        pendingImportRef.current ||
        activeModalRef.current ||
        isMenuBarOpenRef.current ||
        commandPaletteOpenRef.current ||
        exportDialogOpenRef.current ||
        canvasContextMenuRef.current ||
        pendingCloseQueueRef.current.length > 0
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (isHowToPlayOpen) {
          setIsHowToPlayOpen(false);
          return;
        }
        if (pickingBgColor) {
          setPickingBgColor(false);
          showToast(t('toast.bgPickCancelled'));
          return;
        }
        if (activeToolRef.current === 'crop') {
          e.preventDefault();
          cropKeyHandlersRef.current.handleCancelCrop();
          return;
        }
        if (cleanCanvasModeRef.current) {
          e.preventDefault();
          cropKeyHandlersRef.current.handleToggleCleanCanvas();
          return;
        }
        const curView = viewModeRef.current;
        if (
          isAnalysisViewMode(curView) ||
          isComparisonViewMode(curView) ||
          hasActiveDiagnosticOverlays(diagnosticOverlaysRef.current)
        ) {
          e.preventDefault();
          cropKeyHandlersRef.current.handleExitToRestored();
          showToast(t('toast.restoredView'));
          return;
        }
        if (selectionMask && hasAnySelection(selectionMask)) {
          setSelectionMask(null);
          gameAudio.playCrispClick();
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen((open) => !open);
          return;
        }
        if (gameStateRef.current.status === 'START') {
          exitChat({}).catch(() => {});
          return;
        }
      }

      if (gameStateRef.current.status !== 'PLAYING' || isGameMenuOpen || isHowToPlayOpen) {
        return;
      }

      // Enter commits active in-canvas crop rectangle when not in an input
      const target = e.target as HTMLElement | null;
      const inTextInput = Boolean(
        target &&
          (target.isContentEditable ||
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT'),
      );

      if (!inTextInput && e.key === 'Enter' && activeToolRef.current === 'crop' && cropRectRef.current) {
        e.preventDefault();
        cropKeyHandlersRef.current.handleApplyActiveCrop();
        return;
      }

      if (!inTextInput && e.code === 'Space') {
        e.preventDefault();
        setSpaceHeld(true);
        return;
      }

      // Unified Centralized Command Registry lookup (respects input focus, smart Tab & user overrides)
      const matchedCmd = matchCommandForKeyEvent(
        e,
        studioCommandsRef.current,
        shortcutOverridesRef.current,
      );
      if (matchedCmd) {
        const combo = eventToShortcutString(e) ?? '';
        // Never preventDefault on Ctrl+V if internal pixel clipboard is empty (so OS image paste event fires)
        if (matchedCmd.id === 'edit.paste' && !pixelClipboardRef.current) {
          return;
        }
        if (isCommandEnabled(matchedCmd)) {
          if (!isBrowserReservedShortcut(combo) || matchedCmd.id) {
            e.preventDefault();
          }
          executeRegisteredCommandRef.current(matchedCmd);
        } else if (!isBrowserReservedShortcut(combo)) {
          e.preventDefault();
        }
        return;
      }

      // Secondary convenience aliases that don't clash with browser-reserved combos
      if (!inTextInput) {
        if (e.altKey && e.key.toLowerCase() === 'g') {
          e.preventDefault();
          const gridCmd = studioCommandsRef.current.find((c) => c.id === 'view.pixelGrid');
          if (gridCmd) executeRegisteredCommandRef.current(gridCmd);
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          const redoCmd = studioCommandsRef.current.find((c) => c.id === 'edit.redo');
          if (redoCmd && isCommandEnabled(redoCmd)) {
            executeRegisteredCommandRef.current(redoCmd);
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key === '1') {
          e.preventDefault();
          const nativeCmd = studioCommandsRef.current.find((c) => c.id === 'view.native1x');
          if (nativeCmd) executeRegisteredCommandRef.current(nativeCmd);
          return;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
      if (e.key === 'Alt') setAltHeld(false);
    };

    const onBlur = () => {
      setSpaceHeld(false);
      setAltHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    isHowToPlayOpen,
    isGameMenuOpen,
    pickingBgColor,
    selectionMask,
    showToast,
    exitChat,
    t,
  ]);

  // --- FLOOD FILL / FLOOD ERASE ---
  const handleFillAt = useCallback(
    (lx: number, ly: number, forceErase = false) => {
      const mode: 'paint' | 'erase' = forceErase ? 'erase' : fillMode;
      const next = cloneBuffer(logicalBuffer);
      const modified = floodFillPixel(next, lx, ly, activeColor, {
        mode,
        tolerance: fillTolerance,
        contiguous: fillContiguous,
        protectMask,
        selectionMask,
      });
      if (modified === 0) {
        gameAudio.playCrispClick();
        return;
      }
      setLogicalBuffer(next);
      setPalette(extractPalette(next, 64, paramsRef.current.lockedColors));
      pushHistory(
        mode === 'erase'
          ? t('history.bucketErase', {count: modified})
          : t('history.bucketFill', {count: modified}),
        next,
        protectMask,
        {
          category: 'draw',
          detail: mode === 'erase' ? `−${modified} px` : `${modified} px`,
        },
      );
      gameAudio.playConfirmSelect();
      if (mode === 'erase') {
        showToast(
          t('toast.bucketErased', {count: formatNumber(modified, locale)}),
        );
      }
    },
    [
      fillMode,
      fillTolerance,
      fillContiguous,
      logicalBuffer,
      activeColor,
      protectMask,
      selectionMask,
      pushHistory,
      showToast,
      locale,
      t,
    ],
  );

  // --- MANUAL PIXEL EDITOR STROKE HANDLERS ---
  const handleStrokeStart = useCallback(
    (lx: number, ly: number) => {
      if (isReadOnlyViewMode(viewMode)) return;
      if (activeTool === 'eyedropper') {
        const picked = getPixel(logicalBuffer, lx, ly);
        if (picked[3] > 0) {
          const solid: RGBA = [picked[0], picked[1], picked[2], 255];
          const hex = rgbaToHex(solid[0], solid[1], solid[2]);
          if (eyedropperTarget === 'bg') {
            handlePickBgColorFromCanvas(solid, lx, ly);
            focusDockPanel('properties', 'bg');
          } else if (eyedropperTarget === 'secondary') {
            setSecondaryColor(solid);
            showToast(t('toast.secondaryColorSet', {hex}));
            gameAudio.playCrispClick();
          } else {
            setActiveColor(solid);
            showToast(t('toast.primaryColorSet', {hex}));
            gameAudio.playCrispClick();
          }
        }
        return;
      }

      if (activeTool === 'bgPick') {
        const picked = getPixel(logicalBuffer, lx, ly);
        if (picked[3] < 16) {
          showToast(t('toast.pixelAlreadyTransp'));
          return;
        }
        const solid: RGBA = [picked[0], picked[1], picked[2], 255];
        const hex = rgbaToHex(solid[0], solid[1], solid[2]);
        setBgSeedCoord({x: lx, y: ly});
        const p = paramsRef.current;
        const mode: BgRemovalMode =
          p.bgMode ?? (p.bgContiguous ? 'borderContiguous' : 'global');
        setParams((prev) => ({...prev, bgColor: solid}));
        const {buffer, clearedCount} = removeBackgroundDetailed(
          logicalBuffer,
          solid,
          p.bgTolerance,
          mode,
          p.bgProtectInterior,
          {x: lx, y: ly},
          protectMask,
        );
        if (clearedCount > 0) {
          let finalBuf = buffer;
          if (p.haloDecontaminate > 0) {
            finalBuf = decontaminateAlphaHalos(
              finalBuf,
              p.haloDecontaminate,
              p.alphaThreshold,
            );
          }
          finalBuf = applyAlphaThreshold(finalBuf, p.alphaThreshold);
          const countStr = formatNumber(clearedCount, locale);
          setLogicalBuffer(finalBuf);
          setPalette(extractPalette(finalBuf, 64, p.lockedColors));
          pushHistory(
            t('history.bgRemoved', {count: countStr}),
            finalBuf,
            protectMask,
            {
              category: 'repair',
              detail: `−${countStr} px`,
            },
          );
          showToast(t('toast.bgHexRemoved', {hex, count: countStr}));
        } else {
          showToast(t('toast.bgPicked', {hex}));
        }
        focusDockPanel('properties', 'bg');
        gameAudio.playConfirmSelect();
        return;
      }

      if (activeTool === 'wand' || activeTool === 'selectColor') {
        const isContig = activeTool === 'selectColor' ? false : wandContiguous;
        const mask = buildSelectionMask(
          logicalBuffer,
          lx,
          ly,
          isContig,
          wandTolerance,
        );
        setSelectionMask(mask);
        gameAudio.playCrispClick();
        return;
      }

      if (activeTool === 'replaceColor') {
        const target = getPixel(logicalBuffer, lx, ly);
        const replaced = replaceGlobalColor(
          logicalBuffer,
          target,
          activeColor,
          replaceTolerance,
          protectMask,
        );
        if (!buffersEqual(logicalBuffer, replaced)) {
          setLogicalBuffer(replaced);
          setPalette(extractPalette(replaced, 64, params.lockedColors));
          pushHistory(t('history.replaceColor'), replaced, protectMask);
          gameAudio.playConfirmSelect();
        }
        return;
      }

      if (activeTool === 'fill') {
        handleFillAt(lx, ly, false);
        return;
      }

      if (activeTool === 'protectMask') {
        protectStrokeBaseRef.current = new Uint8Array(protectMask);
        protectLastRef.current = {x: lx, y: ly};
        const nextMask = new Uint8Array(protectMask);
        const val = protectMode === 'protect' ? 1 : 0;
        const start = protectBrushSize === 3 ? -1 : 0;
        const end = protectBrushSize === 1 ? 0 : 1;
        for (let dy = start; dy <= end; dy++) {
          for (let dx = start; dx <= end; dx++) {
            const px = lx + dx;
            const py = ly + dy;
            if (
              px >= 0 &&
              py >= 0 &&
              px < logicalBuffer.width &&
              py < logicalBuffer.height
            ) {
              nextMask[py * logicalBuffer.width + px] = val;
            }
          }
        }
        protectMaskRef.current = nextMask;
        setProtectMask(nextMask);
        return;
      }

      if (activeTool === 'pencil' || activeTool === 'eraser') {
        const wrapStroke = tileMode && viewMode === 'restored';
        const baseSnap = cloneBuffer(logicalBuffer);
        const next = cloneBuffer(logicalBuffer);
        const col: RGBA = activeTool === 'eraser' ? [0, 0, 0, 0] : activeColor;
        setPixel(
          next,
          lx,
          ly,
          col,
          symH,
          symV,
          protectMask,
          brushSize,
          selectionMask,
          wrapStroke,
        );
        strokeBaseBufRef.current = baseSnap;
        strokeRawPointsRef.current = [{x: lx, y: ly}];
        strokeBufRef.current = next;
        strokeLastRef.current = {x: lx, y: ly};
        setLogicalBuffer(next);
      }
    },
    [
      viewMode,
      activeTool,
      logicalBuffer,
      params,
      protectMask,
      selectionMask,
      activeColor,
      brushSize,
      tileMode,
      symH,
      symV,
      eyedropperTarget,
      replaceTolerance,
      protectBrushSize,
      protectMode,
      wandContiguous,
      wandTolerance,
      handlePickBgColorFromCanvas,
      focusDockPanel,
      handleFillAt,
      pushHistory,
      showToast,
      locale,
      t,
    ],
  );

  const handleStrokeMove = useCallback(
    (lx: number, ly: number) => {
      if (isReadOnlyViewMode(viewMode)) return;
      if (activeTool === 'protectMask') {
        const next = new Uint8Array(protectMaskRef.current);
        const last = protectLastRef.current ?? {x: lx, y: ly};
        const pts = getBresenhamPoints(last.x, last.y, lx, ly);
        const val = protectMode === 'protect' ? 1 : 0;
        const start = protectBrushSize === 3 ? -1 : 0;
        const end = protectBrushSize === 1 ? 0 : 1;
        let changed = false;
        for (const pt of pts) {
          for (let dy = start; dy <= end; dy++) {
            for (let dx = start; dx <= end; dx++) {
              const px = pt.x + dx;
              const py = pt.y + dy;
              if (
                px >= 0 &&
                py >= 0 &&
                px < logicalBuffer.width &&
                py < logicalBuffer.height
              ) {
                const idx = py * logicalBuffer.width + px;
                if (next[idx] !== val) {
                  next[idx] = val;
                  changed = true;
                }
              }
            }
          }
        }
        protectLastRef.current = {x: lx, y: ly};
        if (changed) {
          protectMaskRef.current = next;
          setProtectMask(next);
        }
        return;
      }

      if ((activeTool === 'pencil' || activeTool === 'eraser') && strokeBufRef.current) {
        const wrapStroke = tileMode && viewMode === 'restored';
        const col: RGBA = activeTool === 'eraser' ? [0, 0, 0, 0] : activeColor;
        const last = strokeLastRef.current ?? {x: lx, y: ly};

        if (
          activeTool === 'pencil' &&
          pixelPerfect &&
          brushSize === 1 &&
          strokeBaseBufRef.current &&
          !wrapStroke
        ) {
          const stepPts = getBresenhamPoints(last.x, last.y, lx, ly);
          const raw = strokeRawPointsRef.current;
          for (const pt of stepPts) {
            const tail = raw[raw.length - 1];
            if (!tail || tail.x !== pt.x || tail.y !== pt.y) raw.push(pt);
          }
          const cleanPts = filterPixelPerfectPoints(raw);
          const redrawn = cloneBuffer(strokeBaseBufRef.current);
          for (const pt of cleanPts) {
            setPixel(
              redrawn,
              pt.x,
              pt.y,
              col,
              symH,
              symV,
              protectMask,
              1,
              selectionMask,
              false,
            );
          }
          strokeBufRef.current = redrawn;
          strokeLastRef.current = {x: lx, y: ly};
          setLogicalBuffer(redrawn);
          return;
        }

        const next = cloneBuffer(strokeBufRef.current);
        const jumpedWrap =
          wrapStroke &&
          (Math.abs(lx - last.x) > logicalBuffer.width / 2 ||
            Math.abs(ly - last.y) > logicalBuffer.height / 2);
        if (jumpedWrap) {
          setPixel(
            next,
            lx,
            ly,
            col,
            symH,
            symV,
            protectMask,
            brushSize,
            selectionMask,
            wrapStroke,
          );
        } else {
          drawLineBresenham(
            next,
            last.x,
            last.y,
            lx,
            ly,
            col,
            symH,
            symV,
            protectMask,
            brushSize,
            selectionMask,
            wrapStroke,
          );
        }
        strokeBufRef.current = next;
        strokeLastRef.current = {x: lx, y: ly};
        setLogicalBuffer(next);
      }
    },
    [
      viewMode,
      activeTool,
      logicalBuffer.width,
      logicalBuffer.height,
      activeColor,
      brushSize,
      protectBrushSize,
      protectMode,
      pixelPerfect,
      tileMode,
      symH,
      symV,
      protectMask,
      selectionMask,
    ],
  );

  const handleStrokeEnd = useCallback(
    (lx: number, ly: number, startX: number, startY: number) => {
      if (isReadOnlyViewMode(viewMode)) {
        strokeBufRef.current = null;
        strokeBaseBufRef.current = null;
        strokeRawPointsRef.current = [];
        strokeLastRef.current = null;
        return;
      }
      if (activeTool === 'protectMask') {
        const baseMask = protectStrokeBaseRef.current;
        protectStrokeBaseRef.current = null;
        protectLastRef.current = null;
        if (baseMask && !masksEqual(baseMask, protectMaskRef.current)) {
          pushHistory(
            protectMode === 'protect'
              ? t('history.protectMask')
              : t('history.unprotectMask'),
            logicalBufferRef.current,
            protectMaskRef.current,
          );
        }
        return;
      }

      if ((activeTool === 'pencil' || activeTool === 'eraser') && strokeBufRef.current) {
        const baseBuf = strokeBaseBufRef.current;
        const finalBuf = strokeBufRef.current;
        strokeBufRef.current = null;
        strokeBaseBufRef.current = null;
        strokeRawPointsRef.current = [];
        strokeLastRef.current = null;
        if (!buffersEqual(baseBuf, finalBuf)) {
          const changedPx = countChangedPixels(baseBuf, finalBuf);
          const pxSuffix = changedPx > 0 ? ` (${changedPx} px)` : '';
          setPalette(extractPalette(finalBuf, 64, params.lockedColors));
          pushHistory(
            activeTool === 'pencil'
              ? pixelPerfect && brushSize === 1
                ? t('history.pencilStroke', {suffix: pxSuffix})
                : t('history.pencilStrokeSize', {
                    size: brushSize,
                    suffix: pxSuffix,
                  })
              : t('history.eraserStroke', {suffix: pxSuffix}),
            finalBuf,
            protectMask,
            {
              category: 'draw',
              detail:
                changedPx > 0
                  ? activeTool === 'eraser'
                    ? `−${changedPx} px`
                    : `${changedPx} px`
                  : `${finalBuf.width}×${finalBuf.height}`,
            },
          );
        }
        return;
      }

      const wrapStroke = tileMode && viewMode === 'restored';
      if (activeTool === 'line' || activeTool === 'rect' || activeTool === 'ellipse') {
        const next = cloneBuffer(logicalBuffer);
        if (activeTool === 'line') {
          drawLineBresenham(
            next,
            startX,
            startY,
            lx,
            ly,
            activeColor,
            symH,
            symV,
            protectMask,
            1,
            selectionMask,
            wrapStroke,
          );
        } else if (activeTool === 'rect') {
          drawRectPixel(
            next,
            startX,
            startY,
            lx,
            ly,
            activeColor,
            rectFilled,
            symH,
            symV,
            protectMask,
            wrapStroke,
          );
        } else {
          drawEllipsePixel(
            next,
            startX,
            startY,
            lx,
            ly,
            activeColor,
            symH,
            symV,
            protectMask,
            wrapStroke,
          );
        }
        if (!buffersEqual(logicalBuffer, next)) {
          setLogicalBuffer(next);
          setPalette(extractPalette(next, 64, params.lockedColors));
          pushHistory(getToolLabel(activeTool, locale), next, protectMask);
          gameAudio.playCrispClick();
        }
        return;
      }

      if (activeTool === 'selectRect') {
        const mask = new Uint8Array(logicalBuffer.width * logicalBuffer.height);
        const minX = Math.min(startX, lx);
        const maxX = Math.max(startX, lx);
        const minY = Math.min(startY, ly);
        const maxY = Math.max(startY, ly);
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            mask[y * logicalBuffer.width + x] = 1;
          }
        }
        setSelectionMask(mask);
        gameAudio.playCrispClick();
        return;
      }

      if (activeTool === 'move' && selectionMask) {
        const dx = lx - startX;
        const dy = ly - startY;
        if (dx !== 0 || dy !== 0) {
          const moved = moveSelectedPixels(logicalBuffer, selectionMask, dx, dy);
          if (!buffersEqual(logicalBuffer, moved.buffer)) {
            setLogicalBuffer(moved.buffer);
            setSelectionMask(moved.newMask);
            pushHistory(t('history.moveSelection'), moved.buffer, protectMask, {
              selectionMask: moved.newMask,
            });
            gameAudio.playCrispClick();
          }
        }
      }
    },
    [
      viewMode,
      activeTool,
      logicalBuffer,
      activeColor,
      brushSize,
      rectFilled,
      protectMode,
      pixelPerfect,
      tileMode,
      symH,
      symV,
      protectMask,
      selectionMask,
      params.lockedColors,
      pushHistory,
      locale,
      t,
    ],
  );

  // --- PARAMETER, ASPECT RATIO LOCK & DEFECT HANDLERS ---
  const handleParamsChange = useCallback(
    (
      next: PipelineParams,
      overrideMeta?: {label?: string; debounce?: boolean},
    ) => {
      if (suppressPipelineRef.current) return;
      const prev = paramsRef.current;
      let resolved = next;
      if (next.bgRemovalEnabled && !next.bgColor) {
        const detected =
          detectBorderBackgroundColor(logicalBuffer) ??
          detectBorderBackgroundColor(sourceBuffer);
        if (detected) resolved = {...next, bgColor: detected};
      }
      setParams(resolved);

      const onlyBgSettingsChanged =
        !resolved.bgRemovalEnabled &&
        !prev.bgRemovalEnabled &&
        resolved.steps === prev.steps &&
        resolved.logicalW === prev.logicalW &&
        resolved.logicalH === prev.logicalH &&
        resolved.offsetX === prev.offsetX &&
        resolved.offsetY === prev.offsetY &&
        resolved.samplingMethod === prev.samplingMethod &&
        resolved.alphaIsolation === prev.alphaIsolation &&
        resolved.interpStrength === prev.interpStrength &&
        resolved.interpTolerance === prev.interpTolerance &&
        resolved.interpProtectDetails === prev.interpProtectDetails &&
        resolved.interpProtectOutlines === prev.interpProtectOutlines &&
        resolved.interpProtectArtAA === prev.interpProtectArtAA &&
        resolved.quantMethod === prev.quantMethod &&
        resolved.targetColors === prev.targetColors &&
        resolved.preserveRareColors === prev.preserveRareColors &&
        resolved.mergeNearDuplicateThreshold === prev.mergeNearDuplicateThreshold &&
        resolved.lockedColors === prev.lockedColors &&
        resolved.ditherMode === prev.ditherMode &&
        resolved.ditherStrength === prev.ditherStrength &&
        resolved.ditherDensity === prev.ditherDensity &&
        resolved.artifactSensitivity === prev.artifactSensitivity &&
        resolved.protect1pxDetails === prev.protect1pxDetails &&
        resolved.aiCleanupStrength === prev.aiCleanupStrength &&
        resolved.haloDecontaminate === prev.haloDecontaminate &&
        resolved.alphaThreshold === prev.alphaThreshold;

      if (!onlyBgSettingsChanged) {
        const diff = describeParamsDiff(prev, resolved);
        const label = overrideMeta?.label ?? diff.label;
        const shouldDebounce = overrideMeta?.debounce ?? diff.debounce;
        executePipeline(
          sourceBuffer,
          resolved,
          analysis,
          protectMask,
          shouldDebounce
            ? {
                debounceKey: diff.key,
                label,
                category: diff.category,
                detail: diff.detail,
              }
            : 'push',
          label,
          {category: diff.category, detail: diff.detail},
        );
      }
    },
    [logicalBuffer, sourceBuffer, analysis, protectMask, executePipeline],
  );

  const handleToggleLockAspectRatio = useCallback(() => {
    setLockAspectRatio((wasLocked) => {
      if (wasLocked) {
        gameAudio.playCrispClick();
        showToast(t('toast.aspectUnlocked'));
        return false;
      }
      const src = sourceBufferRef.current;
      const srcRatio = src.width / Math.max(1, src.height);
      const curW = Math.max(1, paramsRef.current.logicalW);
      const curH = Math.max(1, paramsRef.current.logicalH);
      const nextRatio =
        Math.abs(Math.round(curW / srcRatio) - curH) <= 1 ? srcRatio : curW / curH;
      setLockedAspectRatio(nextRatio);
      gameAudio.playCrispClick();
      showToast(t('toast.aspectLocked', {ratio: nextRatio.toFixed(2)}));
      return true;
    });
  }, [showToast, t]);

  const handleResetLockedAspectRatio = useCallback(() => {
    const src = sourceBufferRef.current;
    const srcRatio = src.width / Math.max(1, src.height);
    setLockAspectRatio(true);
    setLockedAspectRatio(srcRatio);
    const curW = Math.max(1, paramsRef.current.logicalW);
    const snappedH = Math.max(1, Math.min(512, Math.round(curW / srcRatio)));
    if (snappedH !== paramsRef.current.logicalH) {
      handleParamsChange(
        {...paramsRef.current, logicalH: snappedH},
        {label: t('history.aspectRatio', {w: curW, h: snappedH}), debounce: false},
      );
    }
    gameAudio.playCrispClick();
    showToast(t('toast.aspectRestored', {w: src.width, h: src.height}));
  }, [handleParamsChange, showToast, t]);

  const handleChangeLogicalDimensions = useCallback(
    (w: number, h: number, options?: {label?: string; debounce?: boolean}) => {
      const clampedW = Math.max(1, Math.min(512, Math.round(w)));
      const clampedH = Math.max(1, Math.min(512, Math.round(h)));
      if (
        clampedW === paramsRef.current.logicalW &&
        clampedH === paramsRef.current.logicalH
      ) {
        return;
      }
      handleParamsChange(
        {...paramsRef.current, logicalW: clampedW, logicalH: clampedH},
        options,
      );
    },
    [handleParamsChange],
  );

  const handleSelectProfile = useCallback(
    (profile: ProfileId) => {
      const next = createParamsForProfile(
        profile,
        params.logicalW,
        params.logicalH,
        params.offsetX,
        params.offsetY,
      );
      next.lockedColors = [...params.lockedColors];
      next.ditherMode = params.ditherMode;
      next.ditherStrength = params.ditherStrength;
      next.ditherDensity = params.ditherDensity;
      setParams(next);
      const profileLabel = translateProfileLabel(profile, locale);
      const res = executePipeline(
        sourceBuffer,
        next,
        analysis,
        protectMask,
        'push',
        t('history.profileLabel', {profile: profileLabel}),
      );
      gameAudio.playConfirmSelect();
      showToast(
        t('toast.profileApplied', {
          label: profileLabel,
          colors: res.metrics.colorsAfter,
          ms: res.metrics.elapsedMs,
        }),
      );
    },
    [params, sourceBuffer, analysis, protectMask, executePipeline, showToast, locale, t],
  );

  // --- PALETTE DIRECT ACTIONS (100% REAL WITH ATOMIC UNDO) ---
  const handleReorderPaletteOrder = useCallback((nextOrder: string[]) => {
    setCustomPaletteOrder(nextOrder);
    setPaletteSortMode('custom');
  }, []);

  const handleSetColorsLocked = useCallback(
    (hexes: string[], locked: boolean) => {
      if (hexes.length === 0) return;
      const targetSet = new Set(hexes.map((h) => h.toUpperCase()));
      const curLocked = paramsRef.current.lockedColors.map((h) => h.toUpperCase());
      const nextLocked = locked
        ? Array.from(new Set([...curLocked, ...targetSet]))
        : curLocked.filter((h) => !targetSet.has(h));
      handleParamsChange(
        {...paramsRef.current, lockedColors: nextLocked},
        {
          label: locked
            ? hexes.length > 1
              ? t('history.lockColors', {count: hexes.length})
              : t('history.lockColor', {hex: hexes[0]})
            : hexes.length > 1
              ? t('history.unlockColors', {count: hexes.length})
              : t('history.unlockColor', {hex: hexes[0]}),
          debounce: false,
        },
      );
      gameAudio.playCrispClick();
    },
    [handleParamsChange, t],
  );

  const handleReplacePaletteColors = useCallback(
    (fromHexes: string[], toHex: string) => {
      if (fromHexes.length === 0) return;
      const toRgba = hexToRgba(toHex, 255);
      const {buffer, replacedPixels} = replaceColorsInBuffer(
        logicalBufferRef.current,
        fromHexes,
        toRgba,
        protectMaskRef.current,
      );
      if (replacedPixels === 0) {
        showToast(t('toast.noModifiableReplace'));
        return;
      }
      commitLogicalEdit(
        buffer,
        t('history.replaceColor'),
        t('toast.replacedPx', {
          count: formatNumber(replacedPixels, locale),
          hex: toHex.toUpperCase(),
        }),
        false,
        undefined,
        {category: 'color', detail: `${replacedPixels} px`},
      );
    },
    [commitLogicalEdit, showToast, locale, t],
  );

  const handleDeletePaletteColors = useCallback(
    (hexes: string[]) => {
      if (hexes.length === 0) return;
      const {buffer, remappedPixels, clearedToTransparent} = deleteColorsFromBuffer(
        logicalBufferRef.current,
        hexes,
        protectMaskRef.current,
      );
      if (remappedPixels === 0) {
        showToast(t('toast.noModifiableDelete'));
        return;
      }
      const removedSet = new Set(hexes.map((h) => h.toUpperCase()));
      const nextLocked = paramsRef.current.lockedColors.filter(
        (h) => !removedSet.has(h.toUpperCase()),
      );
      if (nextLocked.length !== paramsRef.current.lockedColors.length) {
        setParams((prev) => ({...prev, lockedColors: nextLocked}));
      }
      commitLogicalEdit(
        buffer,
        t('history.deletePaletteColor'),
        clearedToTransparent
          ? t('toast.clearedToTransp', {count: remappedPixels})
          : t('toast.deletedColors', {
              count: hexes.length,
              unit:
                hexes.length === 1
                  ? t('toast.colorSingular')
                  : t('toast.colorPlural'),
              px: remappedPixels,
            }),
        false,
        undefined,
        {category: 'color', detail: `${remappedPixels} px`},
      );
    },
    [commitLogicalEdit, showToast, t],
  );

  const handleMergeSelectedColors = useCallback(
    (hexes: string[]) => {
      if (hexes.length < 2) return;
      const {buffer, mergedHex, mergedPixels} = mergeSelectedColorsInBuffer(
        logicalBufferRef.current,
        hexes,
        protectMaskRef.current,
      );
      if (mergedPixels === 0) {
        showToast(t('toast.noMergePx'));
        return;
      }
      commitLogicalEdit(
        buffer,
        t('history.mergeTones'),
        t('toast.mergedTones', {
          count: hexes.length,
          hex: mergedHex,
          px: mergedPixels,
        }),
        false,
        undefined,
        {category: 'color', detail: `→ ${mergedHex}`},
      );
    },
    [commitLogicalEdit, showToast, t],
  );

  const handleMergeSimilarColors = useCallback(
    (deltaE: number) => {
      const {buffer, colorsBefore, colorsAfter, changedPixels} =
        mergeSimilarColorsInBuffer(
          logicalBufferRef.current,
          deltaE,
          paramsRef.current.lockedColors,
          protectMaskRef.current,
        );
      if (changedPixels === 0 || colorsAfter >= colorsBefore) {
        gameAudio.playCrispClick();
        showToast(t('toast.noSimilarTones', {de: deltaE}));
        return;
      }
      commitLogicalEdit(
        buffer,
        t('history.mergeSimilar'),
        t('toast.mergedSimilar', {
          before: colorsBefore,
          after: colorsAfter,
          de: deltaE,
        }),
        false,
        undefined,
        {category: 'color', detail: `${colorsBefore}→${colorsAfter} col.`},
      );
    },
    [commitLogicalEdit, showToast, t],
  );

  // --- DIAGNOSTICS: LOCATE ON CANVAS + PER-CATEGORY REPAIR ---
  const handleLocateDefect = useCallback((def: DetectedDefect) => {
    setSelectedDefectId(def.id);
    setDiagnosticOverlays((prev) => ({
      ...prev,
      showDetectedDefects: true,
      hiddenCategories: prev.hiddenCategories.filter((k) => k !== def.kind),
    }));
    if (viewModeRef.current === 'original' || viewModeRef.current === 'native1x') {
      setViewMode('restored');
    }
    const targetZoom = Math.max(
      6,
      viewModeRef.current === 'native1x' ? 6 : zoomRef.current,
    );
    const imgW = Math.max(1, logicalBufferRef.current.width);
    const imgH = Math.max(1, logicalBufferRef.current.height);
    setZoom(targetZoom);
    setPanX((imgW * 0.5 - (def.x + 0.5)) * targetZoom);
    setPanY((imgH * 0.5 - (def.y + 0.5)) * targetZoom);
    setLocateTarget({x: def.x, y: def.y, token: Date.now()});
    gameAudio.playCrispClick();
  }, []);

  const handleResolveDefect = useCallback(
    (id: string, action: 'accepted' | 'ignored') => {
      const def = defects.find((d) => d.id === id);
      if (!def) return;
      const nextDefects = defects.map((d) =>
        d.id === id ? {...d, status: action} : d,
      );
      setDefects(nextDefects);
      if (action === 'accepted') {
        const next = cloneBuffer(logicalBuffer);
        setPixel(next, def.x, def.y, def.suggestedRGBA);
        setLogicalBuffer(next);
        setPalette(extractPalette(next, 64, params.lockedColors));
        pushHistory(t('history.repairDefect'), next, protectMask, {
          category: 'repair',
          detail: `(${def.x},${def.y})`,
          defects: nextDefects,
        });
      } else {
        pushHistory(
          t('history.ignoreDefect', {x: def.x, y: def.y}),
          logicalBuffer,
          protectMask,
          {
            category: 'repair',
            detail: `(${def.x},${def.y})`,
            defects: nextDefects,
          },
        );
      }
      gameAudio.playCrispClick();
    },
    [defects, logicalBuffer, params.lockedColors, protectMask, pushHistory, t],
  );

  const handleRepairCategory = useCallback(
    (kind: DefectKind) => {
      const pending = defects.filter(
        (d) => d.kind === kind && d.status === 'pending',
      );
      if (pending.length === 0) return;
      const next = cloneBuffer(logicalBuffer);
      for (const def of pending) {
        setPixel(next, def.x, def.y, def.suggestedRGBA);
      }
      const nextDefects = defects.map((d) =>
        d.kind === kind && d.status === 'pending'
          ? {...d, status: 'accepted' as const}
          : d,
      );
      setLogicalBuffer(next);
      setPalette(extractPalette(next, 64, params.lockedColors));
      setDefects(nextDefects);
      pushHistory(
        t('history.repairCategory', {count: pending.length}),
        next,
        protectMask,
        {
          category: 'repair',
          detail: `${pending.length} px`,
          defects: nextDefects,
        },
      );
      gameAudio.playConfirmSelect();
      showToast(t('toast.categoryRepaired', {count: pending.length}));
    },
    [defects, logicalBuffer, params.lockedColors, protectMask, pushHistory, showToast, t],
  );

  const handleAcceptAllDefects = useCallback(() => {
    const pending = defects.filter((d) => d.status === 'pending');
    if (pending.length === 0) return;
    const next = cloneBuffer(logicalBuffer);
    for (const def of pending) {
      setPixel(next, def.x, def.y, def.suggestedRGBA);
    }
    const nextDefects = defects.map((d) =>
      d.status === 'pending' ? {...d, status: 'accepted' as const} : d,
    );
    setLogicalBuffer(next);
    setPalette(extractPalette(next, 64, params.lockedColors));
    setDefects(nextDefects);
    pushHistory(
      t('history.repairDefects', {count: pending.length}),
      next,
      protectMask,
      {
        category: 'repair',
        detail: `${pending.length} px`,
        defects: nextDefects,
      },
    );
    gameAudio.playConfirmSelect();
    showToast(t('toast.allDefectsRepaired', {count: pending.length}));
  }, [defects, logicalBuffer, params.lockedColors, protectMask, pushHistory, showToast, t]);

  // --- SPRITESHEET & ASYNC BATCH PROCESSING ---
  const handleToggleSpritesheetCell = useCallback((cellIndex: number) => {
    setSpritesheetConfig((prev) => {
      const exists = prev.excludedCells.includes(cellIndex);
      const nextExcluded = exists
        ? prev.excludedCells.filter((i) => i !== cellIndex)
        : [...prev.excludedCells, cellIndex];
      return {...prev, excludedCells: nextExcluded};
    });
    gameAudio.playCrispClick();
  }, []);

  const handleExtractSpritesheetCells = useCallback(() => {
    const found = sliceSpriteSheetByConfig(
      sourceBufferRef.current,
      spritesheetConfigRef.current,
    );
    if (found.length === 0) {
      gameAudio.playErrorBuzz();
      showToast(t('toast.noVisibleCells'));
      return;
    }
    setSlices(found);
    setSpritesheetConfig((prev) => ({...prev, previewEnabled: false}));
    focusDockPanel('batch');
    gameAudio.playConfirmSelect();
    showToast(t('toast.cellsExtracted', {count: found.length}));
  }, [focusDockPanel, showToast, t]);

  const handleToggleSelectSlice = useCallback((id: string, selected: boolean) => {
    setSlices((prev) =>
      prev.map((sl) => (sl.id === id ? {...sl, selected} : sl)),
    );
  }, []);

  const handleSelectAllSlices = useCallback((selected: boolean) => {
    setSlices((prev) => prev.map((sl) => ({...sl, selected})));
    gameAudio.playCrispClick();
  }, []);

  const handleRenameSlice = useCallback(
    (id: string, newName: string) => {
      const clean = newName.trim();
      if (!clean) return;
      setSlices((prev) =>
        prev.map((sl) => (sl.id === id ? {...sl, name: clean} : sl)),
      );
      gameAudio.playCrispClick();
    },
    [],
  );

  const handleReorderSlices = useCallback((fromIdx: number, toIdx: number) => {
    setSlices((prev) => {
      if (
        fromIdx === toIdx ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= prev.length ||
        toIdx >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const handleRemoveSlice = useCallback((id: string) => {
    setSlices((prev) => prev.filter((sl) => sl.id !== id));
    gameAudio.playCrispClick();
  }, []);

  const handleRestoreSingleSlice = useCallback(
    async (id: string) => {
      const target = slicesRef.current.find((s) => s.id === id);
      if (!target) return;
      setSlices((prev) =>
        prev.map((s) =>
          s.id === id
            ? {...s, status: 'processing', errorMessage: undefined}
            : s,
        ),
      );
      await new Promise((resolve) => window.setTimeout(resolve, 16));
      try {
        const rep = analyzeImage(target.source);
        const p = createParamsForProfile(
          'spritesheetRecovery',
          rep.bestHypothesis.logicalW,
          rep.bestHypothesis.logicalH,
          rep.bestHypothesis.offsetX,
          rep.bestHypothesis.offsetY,
        );
        const res = runRestorationPipeline(target.source, p, rep);
        setSlices((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  restored: res.buffer,
                  restoredDimensions: {
                    width: res.buffer.width,
                    height: res.buffer.height,
                  },
                  status: 'completed',
                  errorMessage: undefined,
                }
              : s,
          ),
        );
        gameAudio.playConfirmSelect();
        showToast(
          t('toast.sliceRestored', {
            name: target.name,
            w: res.buffer.width,
            h: res.buffer.height,
          }),
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : t('error.autoRestoreMsg');
        setSlices((prev) =>
          prev.map((s) =>
            s.id === id ? {...s, status: 'error', errorMessage: msg} : s,
          ),
        );
        gameAudio.playErrorBuzz();
        showToast(t('toast.sliceError', {name: target.name}));
      }
    },
    [showToast, t],
  );

  const handleCancelBatch = useCallback(() => {
    batchCancelRef.current = true;
    gameAudio.playCrispClick();
    showToast(t('toast.cancellingBatch'));
  }, [showToast, t]);

  const handleProcessBatchSelected = useCallback(async () => {
    const selectedIds = slicesRef.current
      .filter((sl) => sl.selected !== false)
      .map((sl) => sl.id);
    if (selectedIds.length === 0) return;

    const controller = new AbortController();
    taskAbortRef.current = controller;
    batchCancelRef.current = false;
    setBatchProgress({running: true, current: 0, total: selectedIds.length});
    setActiveTask({
      id: 'batch',
      title: t('task.batchTitle'),
      stepText: t('task.batchPrepare', {count: selectedIds.length}),
      percent: 0,
      cancellable: true,
    });

    let completedCount = 0;
    let errorCount = 0;

    try {
      for (let i = 0; i < selectedIds.length; i++) {
        if (batchCancelRef.current || controller.signal.aborted) break;
        const targetId = selectedIds[i];
        const currentSlice = slicesRef.current.find((s) => s.id === targetId);
        if (!currentSlice) continue;

        setActiveTask({
          id: 'batch',
          title: t('task.batchTitle'),
          stepText: t('task.batchProcessing', {
            cur: i + 1,
            total: selectedIds.length,
            name: currentSlice.name,
          }),
          percent: Math.round((i / selectedIds.length) * 100),
          cancellable: true,
        });

        setSlices((prev) =>
          prev.map((s) =>
            s.id === targetId
              ? {...s, status: 'processing', errorMessage: undefined}
              : s,
          ),
        );

        // Yield cleanly so UI paints live status + progress bar + Cancel responsiveness
        await new Promise((resolve) => window.setTimeout(resolve, 16));
        if (batchCancelRef.current || controller.signal.aborted) {
          setSlices((prev) =>
            prev.map((s) =>
              s.id === targetId && s.status === 'processing'
                ? {...s, status: s.restored ? 'completed' : 'pending'}
                : s,
            ),
          );
          break;
        }

        try {
          if (currentSlice.source.width < 1 || currentSlice.source.height < 1) {
            throw new Error(t('error.emptyImageTitle'));
          }
          const rep = analyzeImage(currentSlice.source);
          const p = createParamsForProfile(
            'spritesheetRecovery',
            rep.bestHypothesis.logicalW,
            rep.bestHypothesis.logicalH,
            rep.bestHypothesis.offsetX,
            rep.bestHypothesis.offsetY,
          );
          const res = runRestorationPipeline(currentSlice.source, p, rep);
          setSlices((prev) =>
            prev.map((s) =>
              s.id === targetId
                ? {
                    ...s,
                    restored: res.buffer,
                    restoredDimensions: {
                      width: res.buffer.width,
                      height: res.buffer.height,
                    },
                    status: 'completed',
                    errorMessage: undefined,
                  }
                : s,
            ),
          );
          completedCount++;
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : t('error.autoRestoreMsg');
          setSlices((prev) =>
            prev.map((s) =>
              s.id === targetId
                ? {...s, status: 'error', errorMessage: msg}
                : s,
            ),
          );
          errorCount++;
        }

        setBatchProgress({
          running: true,
          current: i + 1,
          total: selectedIds.length,
        });
        setActiveTask({
          id: 'batch',
          title: t('task.batchTitle'),
          stepText: t('task.batchCompleted', {
            cur: i + 1,
            total: selectedIds.length,
          }),
          percent: Math.round(((i + 1) / selectedIds.length) * 100),
          cancellable: true,
        });
      }

      if (alignBatchCommonDims && !batchCancelRef.current && !controller.signal.aborted) {
        setSlices((prev) => alignSlicesCommonDimensions(prev));
      }

      const wasCancelled = batchCancelRef.current || controller.signal.aborted;
      if (wasCancelled) {
        showToast(t('toast.batchCancelled', {count: completedCount}));
      } else if (errorCount > 0) {
        gameAudio.playErrorBuzz();
        showToast(
          t('toast.batchFinishedErrors', {
            done: completedCount,
            errors: errorCount,
          }),
        );
      } else {
        gameAudio.playLevelUpStinger();
        showToast(
          t('toast.batchCompleted', {
            count: completedCount,
            aligned: alignBatchCommonDims ? t('toast.batchAligned') : '',
          }),
        );
      }
    } finally {
      setBatchProgress({running: false, current: 0, total: 0});
      batchCancelRef.current = false;
      setActiveTask(null);
      if (taskAbortRef.current === controller) {
        taskAbortRef.current = null;
      }
    }
  }, [alignBatchCommonDims, showToast, t]);

  const handleLoadSliceAsDoc = useCallback(
    (sl: SpriteSlice) => {
      const displayName = loadDocumentBuffer(
        sl.source,
        sl.name,
        'PNG',
        0,
        undefined,
        undefined,
        {type: 'reset'},
        undefined,
        {
          title: sl.name,
          sourceFileName: `${sl.name}.png`,
          sourceKind: 'sprite',
          sampleId: null,
          openInNewTab: true,
        },
      );
      gameAudio.playCrispClick();
      showToast(t('toast.sliceOpenedTab', {name: displayName}));
    },
    [loadDocumentBuffer, showToast, t],
  );

  const saveDocumentById = useCallback(
    (docId: string, customFileName?: string) => {
      const isActive = docId === activeDocIdRef.current;
      if (isActive) flushPendingParamHistory();
      const latestDocs = snapshotActiveDocIntoList();
      const targetDoc = latestDocs.find((d) => d.id === docId);
      if (!targetDoc) return;

      const validCustom =
        typeof customFileName === 'string' && customFileName.trim().length > 0
          ? customFileName.trim()
          : undefined;
      const base = validCustom
        ? validCustom.replace(/\.pxr\.json$/i, '').replace(/\.[^.]+$/, '')
        : sanitizeExportBaseName(targetDoc.name);
      const cleanBase = base || 'proyecto_pixelrestore';
      const finalFile = `${cleanBase}.pxr.json`;

      const json = serializeProject(
        finalFile,
        targetDoc.sourceImage,
        targetDoc.restoredImage,
        targetDoc.config,
        targetDoc.history.getCurrentFinishes(),
        targetDoc.activeCuratedPaletteId,
      );
      void getPlatformAdapter().files.saveBlob(
        new Blob([json], {type: 'application/json'}),
        finalFile,
        'application/json',
      );

      targetDoc.history.markSaved();
      const nextSavedIdx = targetDoc.history.savedHistoryIndex;
      const nextDisplayName = validCustom ? cleanBase : targetDoc.name;

      const nextList = openDocumentsRef.current.map((d) =>
        d.id !== docId
          ? d
          : {
              ...d,
              name: nextDisplayName,
              dirty: false,
              savedHistoryIndex: nextSavedIdx,
              metadata: {...d.metadata, name: nextDisplayName},
            },
      );
      openDocumentsRef.current = nextList;
      setOpenDocuments(nextList);

      if (isActive) {
        if (validCustom) {
          setMetadata((prev) => ({...prev, name: nextDisplayName}));
        }
        syncHistoryUi();
      }

      gameAudio.playConfirmSelect();
      showToast(t('toast.projectSaved', {file: finalFile}));
    },
    [snapshotActiveDocIntoList, syncHistoryUi, showToast, t, flushPendingParamHistory],
  );

  const handleSaveProjectFile = useCallback(
    (customFileName?: string) => {
      const curId = activeDocIdRef.current;
      if (!curId) return;
      saveDocumentById(curId, customFileName);
    },
    [saveDocumentById],
  );

  const handleExportBatchSlices = useCallback(async () => {
    const selectedSlices = slices.filter((sl) => sl.selected !== false);
    if (selectedSlices.length === 0) {
      showToast(t('toast.selectAtLeastOneBatch'));
      return;
    }

    const updatedAll = slices.map((sl) => {
      if (sl.selected === false) return sl;
      if ((sl.status === 'completed' || sl.status === 'done') && sl.restored) {
        return sl;
      }
      const rep = analyzeImage(sl.source);
      const p = createParamsForProfile(
        'spritesheetRecovery',
        rep.bestHypothesis.logicalW,
        rep.bestHypothesis.logicalH,
        rep.bestHypothesis.offsetX,
        rep.bestHypothesis.offsetY,
      );
      const res = runRestorationPipeline(sl.source, p, rep);
      return {
        ...sl,
        restored: res.buffer,
        restoredDimensions: {
          width: res.buffer.width,
          height: res.buffer.height,
        },
        status: 'completed' as const,
      };
    });

    const finalAll = alignBatchCommonDims
      ? alignSlicesCommonDimensions(updatedAll)
      : updatedAll;
    setSlices(finalAll);

    const exportList = finalAll.filter((sl) => sl.selected !== false);
    const base = sanitizeExportBaseName(activeDocumentName);
    const enc = new TextEncoder();
    const files: Array<{name: string; data: Uint8Array}> = [];
    for (const sl of exportList) {
      const blob = await bufferToBlob(sl.restored ?? sl.source, 1, 'image/png');
      files.push({
        name: `sprites/${sl.name}.png`,
        data: new Uint8Array(await blob.arrayBuffer()),
      });
    }
    const {sheet, atlasJson} = packSpriteSheetAndAtlas(exportList, 1);
    const sheetBlob = await bufferToBlob(sheet, 1, 'image/png');
    files.push({
      name: `${base}_lote_spritesheet.png`,
      data: new Uint8Array(await sheetBlob.arrayBuffer()),
    });
    files.push({name: `${base}_lote_atlas.json`, data: enc.encode(atlasJson)});
    files.push({
      name: `${base}_palette.gpl`,
      data: enc.encode(exportPaletteGPL(palette, base)),
    });
    const zipBlob = buildZipBlob(files);
    const saveRes = await getPlatformAdapter().files.saveBlob(
      zipBlob,
      `${base}_lote_${exportList.length}_sprites.zip`,
      'application/zip',
    );
    if (!saveRes.ok) {
      gameAudio.playErrorBuzz();
      setRecoverableError({
        title: t('error.batchExportTitle'),
        message: saveRes.error ?? t('error.batchExportMsg'),
      });
      return;
    }
    markActiveDocSaved();
    gameAudio.playLevelUpStinger();
    showToast(t('toast.batchExported', {count: exportList.length}));
  }, [
    slices,
    alignBatchCommonDims,
    activeDocumentName,
    palette,
    markActiveDocSaved,
    showToast,
    t,
  ]);

  const handleRunAutoRestore = useCallback(async () => {
    const controller = new AbortController();
    taskAbortRef.current = controller;
    const p = paramsRef.current;
    const profileLabel = translateProfileLabel(p.profile, locale);
    setActiveTask({
      id: 'auto-restore',
      title: t('task.autoRestoreTitle'),
      stepText: t('task.autoRestoreStep', {profile: profileLabel}),
      percent: 35,
      cancellable: true,
    });
    await new Promise((r) => window.setTimeout(r, 12));
    if (controller.signal.aborted) {
      setActiveTask(null);
      if (taskAbortRef.current === controller) taskAbortRef.current = null;
      showToast(t('toast.autoRestoreCancelled'));
      return;
    }
    try {
      const res = executePipeline(
        sourceBufferRef.current,
        p,
        analysisRef.current,
        protectMaskRef.current,
        'push',
        t('history.autoRestoreProfile', {profile: profileLabel}),
        {category: 'restore'},
      );
      gameAudio.playConfirmSelect();
      showToast(
        t('toast.autoRestoreDone', {
          w: res.metrics.logicalW,
          h: res.metrics.logicalH,
          colors: res.metrics.colorsAfter,
        }),
      );
    } catch (err) {
      gameAudio.playErrorBuzz();
      setRecoverableError({
        title: t('error.autoRestoreTitle'),
        message:
          err instanceof Error ? err.message : t('error.autoRestoreMsg'),
        primaryActionLabel: t('error.retry'),
        onPrimaryAction: () => {
          void handleRunAutoRestore();
        },
      });
    } finally {
      setActiveTask(null);
      if (taskAbortRef.current === controller) taskAbortRef.current = null;
    }
  }, [executePipeline, showToast, locale, t]);

  const handleSelectRailTool = useCallback(
    (tool: StudioTool) => {
      if (tool === 'crop') {
        activateCropTool('source');
        return;
      }
      setActiveTool(tool);
      if (tool === 'bgPick') focusDockPanel('properties', 'bg');
      gameAudio.playCrispClick();
    },
    [activateCropTool, focusDockPanel],
  );

  const handleSwapColors = useCallback(() => {
    const prevFg = activeColor;
    setActiveColor(secondaryColor);
    setSecondaryColor(prevFg);
    gameAudio.playCrispClick();
  }, [activeColor, secondaryColor]);

  const handleResetColors = useCallback(() => {
    setActiveColor([223, 225, 229, 255]);
    setSecondaryColor([19, 21, 24, 255]);
    gameAudio.playCrispClick();
  }, []);

  const handleFitCanvasView = useCallback(() => {
    if (viewModeRef.current === 'native1x') setViewMode('restored');
    setFitToken((t) => t + 1);
    gameAudio.playCrispClick();
  }, []);

  const handleToggleInspectorPanels = useCallback(() => {
    setDockLayout((prev) => {
      const rt = prev.zones['right-top'];
      const rb = prev.zones['right-bottom'];
      if (rt.panels.length === 0 && rb.panels.length === 0) {
        return showPanel(prev, 'restoration', 'right-top');
      }
      const anyExpanded =
        (rt.panels.length > 0 && !rt.collapsed) ||
        (rb.panels.length > 0 && !rb.collapsed);
      let next = prev;
      if (rt.panels.length > 0)
        next = toggleZoneCollapsed(next, 'right-top', anyExpanded);
      if (rb.panels.length > 0)
        next = toggleZoneCollapsed(next, 'right-bottom', anyExpanded);
      return next;
    });
    gameAudio.playCrispClick();
  }, [setDockLayout]);

  const handleSetShortcutOverride = useCallback(
    (
      commandId: string,
      shortcut: string,
      reassignFromCommandId?: string,
    ) => {
      const norm = shortcut === '' ? '' : normalizeShortcut(shortcut);
      setShortcutOverrides((prev) => {
        const next = {...prev, [commandId]: norm};
        if (reassignFromCommandId) {
          next[reassignFromCommandId] = '';
        }
        saveShortcutOverrides(next);
        return next;
      });
      gameAudio.playConfirmSelect();
      showToast(
        norm
          ? t('toast.shortcutUpdated', {
              combo: formatShortcutDisplay(norm, locale),
            })
          : t('toast.shortcutCleared'),
      );
    },
    [showToast, locale, t],
  );

  const handleResetSingleShortcut = useCallback(
    (commandId: string) => {
      setShortcutOverrides((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev, commandId)) return prev;
        const next = {...prev};
        delete next[commandId];
        saveShortcutOverrides(next);
        return next;
      });
      gameAudio.playCrispClick();
      showToast(t('toast.shortcutReset'));
    },
    [showToast, t],
  );

  const handleResetAllShortcuts = useCallback(() => {
    setShortcutOverrides({});
    saveShortcutOverrides({});
    gameAudio.playConfirmSelect();
    showToast(t('toast.allShortcutsReset'));
  }, [showToast, t]);

  const handleResetAppearance = useCallback(() => {
    handleUpdatePreferences({
      ...preferencesRef.current,
      surfaceTheme: DEFAULT_PREFERENCES.surfaceTheme,
      accentPreset: DEFAULT_PREFERENCES.accentPreset,
      uiDensity: DEFAULT_PREFERENCES.uiDensity,
      defaultBackdrop: DEFAULT_PREFERENCES.defaultBackdrop,
      checkerSize: DEFAULT_PREFERENCES.checkerSize,
      showTooltips: DEFAULT_PREFERENCES.showTooltips,
    });
    gameAudio.playConfirmSelect();
    showToast(t('toast.appearanceReset'));
  }, [handleUpdatePreferences, showToast, t]);

  const handleSwitchLocale = useCallback(
    (nextLocale: Locale) => {
      if (nextLocale === locale) return;
      setLocale(nextLocale);
      gameAudio.playCrispClick();
    },
    [locale, setLocale],
  );

  // --- CENTRALIZED COMMAND REGISTRY (Single Source of Truth for MenuBar, Shortcuts, Context Menu & Command Palette) ---
  const studioCommands = useMemo<StudioCommand[]>(() => {
    const profileIds: ProfileId[] = [
      'conservative',
      'balanced',
      'aggressive',
      'bilinearRecovery',
      'jpegRecovery',
      'aiCleanup',
      'spritesheetRecovery',
      'palettePreservation',
    ];

    const list: StudioCommand[] = [
      // FILE
      {
        id: 'file.openImage',
        label: t('cmd.file.openImage'),
        category: 'file',
        keywords: ['open', 'import', 'importar', 'archivo', 'png', 'jpg', 'sprite', 'abrir'],
        defaultShortcut: 'Ctrl+O',
        execute: () => fileInputRef.current?.click(),
      },
      {
        id: 'file.openProject',
        label: t('cmd.file.openProject'),
        category: 'file',
        keywords: ['project', 'proyecto', 'pxr', 'json', 'load', 'cargar'],
        defaultShortcut: 'Ctrl+Shift+O',
        execute: () => projectInputRef.current?.click(),
      },
      {
        id: 'file.saveProject',
        label: t('cmd.file.saveProject'),
        category: 'file',
        keywords: ['save', 'guardar', 'project', 'proyecto', 'pxr'],
        defaultShortcut: 'Ctrl+S',
        execute: () => handleSaveProjectFile(),
      },
      {
        id: 'file.saveProjectAs',
        label: t('cmd.file.saveProjectAs'),
        category: 'file',
        keywords: ['save as', 'guardar como', 'rename', 'renombrar'],
        defaultShortcut: 'Ctrl+Shift+S',
        execute: () => {
          setActiveModal('saveAs');
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'file.exportDialog',
        label: t('cmd.file.exportDialog'),
        category: 'file',
        keywords: ['export', 'exportar', 'download', 'descargar', 'png', 'webp', 'zip', 'atlas'],
        defaultShortcut: 'Ctrl+E',
        execute: () => {
          setExportDialogOpen(true);
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'file.quickExportPng',
        label: t('cmd.file.quickExportPng'),
        category: 'file',
        keywords: ['quick export', 'exportar rapido', 'png', '1:1', 'download'],
        defaultShortcut: 'Ctrl+Shift+E',
        execute: () => handleExportImage(1, 'png'),
      },
      {
        id: 'file.exportZip',
        label: t('cmd.file.exportZip'),
        category: 'file',
        keywords: ['zip', 'pack', 'paquete', 'spritesheet', 'atlas'],
        isEnabled: () => logicalBuffer.width > 0 && logicalBuffer.height > 0,
        disabledReason: t('cmd.file.exportZipDisabled'),
        execute: () => handleExportSheetZip(1),
      },
      {
        id: 'file.exportBatch',
        label: t('cmd.file.exportBatch'),
        category: 'file',
        keywords: ['batch', 'lote', 'zip', 'sprites'],
        isEnabled: () => slices.length > 0,
        disabledReason: t('cmd.file.exportBatchDisabled'),
        execute: () => handleExportBatchSlices(),
      },
      {
        id: 'file.closeDoc',
        label: t('cmd.file.closeDoc'),
        category: 'file',
        keywords: ['close', 'cerrar', 'tab', 'pestaña', 'document', 'documento'],
        defaultShortcut: 'Ctrl+W',
        isEnabled: () => Boolean(activeDocId),
        disabledReason: t('cmd.file.closeDocDisabled'),
        execute: () => {
          if (activeDocId) handleRequestCloseTab(activeDocId);
        },
      },

      // EDIT
      {
        id: 'edit.undo',
        label: t('cmd.edit.undo'),
        category: 'edit',
        keywords: ['undo', 'deshacer', 'history', 'historial'],
        defaultShortcut: 'Ctrl+Z',
        isEnabled: () => canUndo,
        disabledReason: t('cmd.edit.undoDisabled'),
        execute: handleUndo,
      },
      {
        id: 'edit.redo',
        label: t('cmd.edit.redo'),
        category: 'edit',
        keywords: ['redo', 'rehacer', 'history', 'historial'],
        defaultShortcut: 'Ctrl+Y',
        isEnabled: () => canRedo,
        disabledReason: t('cmd.edit.redoDisabled'),
        execute: handleRedo,
      },
      {
        id: 'edit.cut',
        label: t('cmd.edit.cut'),
        category: 'edit',
        keywords: ['cut', 'cortar', 'selection', 'seleccion', 'clipboard'],
        defaultShortcut: 'Ctrl+X',
        isEnabled: () => selectionActive,
        disabledReason: t('cmd.edit.requiresSelection'),
        execute: handleCutSelection,
      },
      {
        id: 'edit.copy',
        label: t('cmd.edit.copy'),
        category: 'edit',
        keywords: ['copy', 'copiar', 'clipboard', 'portapapeles'],
        defaultShortcut: 'Ctrl+C',
        execute: handleCopyPixels,
      },
      {
        id: 'edit.paste',
        label: t('cmd.edit.paste'),
        category: 'edit',
        keywords: ['paste', 'pegar', 'clipboard', 'portapapeles'],
        defaultShortcut: 'Ctrl+V',
        execute: handlePasteAction,
      },
      {
        id: 'edit.delete',
        label: t('cmd.edit.delete'),
        category: 'edit',
        keywords: ['delete', 'borrar', 'suprimir', 'selection', 'seleccion'],
        defaultShortcut: 'Delete',
        isEnabled: () => selectionActive,
        disabledReason: t('cmd.edit.requiresSelection'),
        execute: handleEraseSelection,
      },
      {
        id: 'edit.copyPng',
        label: t('cmd.edit.copyPng'),
        category: 'edit',
        keywords: ['copy png', 'copiar png', 'clipboard', 'portapapeles'],
        execute: handleCopyPngClipboard,
      },
      {
        id: 'edit.preferences',
        label: t('cmd.edit.preferences'),
        category: 'edit',
        keywords: ['preferences', 'settings', 'preferencias', 'ajustes', 'theme', 'language', 'idioma'],
        defaultShortcut: 'Ctrl+,',
        execute: () => {
          setPreferencesInitialTab('general');
          setActiveModal('preferences');
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'edit.shortcuts',
        label: t('cmd.edit.shortcuts'),
        category: 'edit',
        keywords: ['keybindings', 'shortcuts', 'atajos', 'teclas'],
        execute: () => {
          setPreferencesInitialTab('shortcuts');
          setActiveModal('preferences');
          gameAudio.playCrispClick();
        },
      },

      // IMAGE
      {
        id: 'image.crop',
        label: t('cmd.image.crop'),
        category: 'image',
        keywords: ['crop', 'recorte', 'recortar', 'trim'],
        defaultShortcut: 'C',
        execute: () => activateCropTool('source'),
      },
      {
        id: 'image.restoreOriginal',
        label: t('cmd.image.restoreOriginal'),
        category: 'image',
        keywords: ['restore original', 'deshacer recorte', 'original'],
        isEnabled: () => isSourceCropped,
        disabledReason: t('cmd.image.restoreOriginalDisabled'),
        execute: handleRestoreFullOriginal,
      },
      {
        id: 'image.resize',
        label: t('cmd.image.resize'),
        category: 'image',
        keywords: ['resize', 'scale', 'redimensionar', 'escala', 'resolution'],
        execute: () => {
          setActiveModal('resize');
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'image.canvasSize',
        label: t('cmd.image.canvasSize'),
        category: 'image',
        keywords: ['canvas size', 'lienzo', 'anchor', 'square', 'pow2'],
        execute: () => {
          setActiveModal('canvasSize');
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'image.rotCW',
        label: t('cmd.image.rotCW'),
        category: 'image',
        keywords: ['rotate', 'rotar', '90', 'cw'],
        execute: () => handleTransformCanvas('rotCW'),
      },
      {
        id: 'image.rotCCW',
        label: t('cmd.image.rotCCW'),
        category: 'image',
        keywords: ['rotate', 'rotar', '90', 'ccw'],
        execute: () => handleTransformCanvas('rotCCW'),
      },
      {
        id: 'image.rot180',
        label: t('cmd.image.rot180'),
        category: 'image',
        keywords: ['rotate', 'rotar', '180'],
        execute: () => handleTransformCanvas('rot180'),
      },
      {
        id: 'image.flipH',
        label: t('cmd.image.flipH'),
        category: 'image',
        keywords: ['flip', 'mirror', 'voltear', 'horizontal'],
        execute: () => handleTransformCanvas('flipH'),
      },
      {
        id: 'image.flipV',
        label: t('cmd.image.flipV'),
        category: 'image',
        keywords: ['flip', 'mirror', 'voltear', 'vertical'],
        execute: () => handleTransformCanvas('flipV'),
      },
      {
        id: 'image.transparency',
        label: t('cmd.image.transparency'),
        category: 'image',
        keywords: ['alpha', 'background', 'transparency', 'alfa', 'fondo', 'transparencia', 'halos'],
        execute: () => focusDockPanel('properties', 'bg'),
      },

      // RESTORATION
      {
        id: 'restore.auto',
        label: t('cmd.restore.auto'),
        category: 'restoration',
        keywords: ['auto restore', 'restaurar', 'pipeline', 'clean', 'limpiar'],
        defaultShortcut: 'Alt+R',
        isEnabled: () => !isProcessing,
        disabledReason: t('cmd.restore.autoDisabled'),
        execute: handleRunAutoRestore,
      },
      ...profileIds.map((pid) => {
        const pLabel = translateProfileLabel(pid, locale);
        return {
          id: `restore.profile.${pid}`,
          label: t('cmd.restore.profile', {label: pLabel}),
          category: 'restoration' as const,
          keywords: ['profile', 'perfil', pid.toLowerCase(), pLabel.toLowerCase()],
          isChecked: () => params.profile === pid,
          execute: () => handleSelectProfile(pid),
        };
      }),
      {
        id: 'restore.grid',
        label: t('cmd.restore.grid'),
        category: 'restoration',
        keywords: ['grid', 'cuadricula', 'resolution', 'hypotheses', 'sampling'],
        execute: () => focusDockPanel('properties', 'grid'),
      },
      {
        id: 'restore.pixels',
        label: t('cmd.restore.pixels'),
        category: 'restoration',
        keywords: ['defects', 'artifacts', 'diagnostics', 'defectos', 'diagnostico'],
        execute: () => focusDockPanel('diagnostics', 'defects'),
      },
      {
        id: 'restore.interp',
        label: t('cmd.restore.interp'),
        category: 'restoration',
        keywords: ['bilinear', 'bicubic', 'oklab', 'anti-interpolation', 'interpolacion'],
        execute: () => focusDockPanel('palettes', 'interp'),
      },
      {
        id: 'restore.outline',
        label: t('cmd.restore.outline'),
        category: 'restoration',
        keywords: ['selout', 'outline', 'contorno', 'islands', 'islas'],
        execute: () => focusDockPanel('properties', 'outline'),
      },
      {
        id: 'restore.palette',
        label: t('cmd.restore.palette'),
        category: 'restoration',
        keywords: ['quantization', 'palette', 'colors', 'cuantizacion', 'paleta'],
        execute: () => focusDockPanel('palettes', 'palette'),
      },
      {
        id: 'restore.dither',
        label: t('cmd.restore.dither'),
        category: 'restoration',
        keywords: ['bayer', 'floyd', 'atkinson', 'dither', 'dithering'],
        execute: () => focusDockPanel('palettes', 'dither'),
      },
      {
        id: 'restore.validate',
        label: t('cmd.restore.validate'),
        category: 'restoration',
        keywords: ['validation', 'benchmark', 'tests', 'metrics', 'validacion', 'pruebas'],
        execute: () => focusDockPanel('diagnostics', 'validate'),
      },

      // VIEW
      ...MENU_ORDERED_VIEW_MODES.map((m) => {
        const mLabel = getViewModeMenuLabel(m.id, locale);
        return {
          id: `view.${m.id}`,
          label: t('cmd.view.mode', {label: mLabel}),
          category: 'view' as const,
          keywords: ['view', 'mode', 'compare', 'vista', 'modo', mLabel.toLowerCase()],
          defaultShortcut: m.shortcut,
          isChecked: () => viewMode === m.id,
          execute: () => handleSelectViewMode(m.id),
        };
      }),
      {
        id: 'view.native1x',
        label: t('cmd.view.native1x'),
        category: 'view',
        keywords: ['1:1', '100%', 'native', 'nativa'],
        defaultShortcut: '0',
        isChecked: () => viewMode === 'native1x',
        execute: handleToggleNative1x,
      },
      {
        id: 'view.fit',
        label: t('cmd.view.fit'),
        category: 'view',
        keywords: ['fit', 'ajustar', 'zoom'],
        defaultShortcut: 'Ctrl+0',
        execute: handleFitCanvasView,
      },
      {
        id: 'view.center',
        label: t('cmd.view.center'),
        category: 'view',
        keywords: ['center', 'centrar', 'home', 'pan'],
        defaultShortcut: 'Home',
        execute: handleCenterView,
      },
      {
        id: 'view.pixelGrid',
        label: t('cmd.view.pixelGrid'),
        category: 'view',
        keywords: ['grid', 'pixel grid', 'cuadricula', 'rejilla'],
        defaultShortcut: "'",
        isChecked: () => gridConfig.enabled,
        execute: handleToggleGrid,
      },
      {
        id: 'view.rulers',
        label: t('cmd.view.rulers'),
        category: 'view',
        keywords: ['rulers', 'reglas', 'coordinates', 'coordenadas'],
        defaultShortcut: 'Shift+R',
        isChecked: () => showRulers,
        execute: handleToggleRulers,
      },
      {
        id: 'view.tileMode',
        label: t('cmd.view.tileMode'),
        category: 'view',
        keywords: ['tile', 'tileset', 'mosaico', 'seamless'],
        isChecked: () => tileMode,
        execute: () => {
          setTileMode((prev) => {
            const next = !prev;
            if (next && viewModeRef.current !== 'restored') setViewMode('restored');
            showToast(next ? t('toast.tileOn') : t('toast.tileOff'));
            return next;
          });
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'view.cleanCanvas',
        label: t('cmd.view.cleanCanvas'),
        category: 'view',
        keywords: ['clean canvas', 'lienzo limpio', 'zen', 'focus', 'hide panels'],
        defaultShortcut: 'Tab',
        isChecked: () => cleanCanvasMode,
        execute: handleToggleCleanCanvas,
      },
      {
        id: 'view.fullscreen',
        label: t('cmd.view.fullscreen'),
        category: 'view',
        keywords: ['fullscreen', 'pantalla completa', 'maximize'],
        defaultShortcut: 'F11',
        isChecked: () => isFullscreen,
        execute: handleToggleFullscreen,
      },
      {
        id: 'view.zoomIn',
        label: t('cmd.view.zoomIn'),
        category: 'view',
        keywords: ['zoom in', 'acercar', 'ampliar'],
        defaultShortcut: '+',
        execute: () => setZoom((z) => Math.min(MAX_ZOOM, z * 1.25)),
      },
      {
        id: 'view.zoomOut',
        label: t('cmd.view.zoomOut'),
        category: 'view',
        keywords: ['zoom out', 'alejar', 'reducir'],
        defaultShortcut: '-',
        execute: () => setZoom((z) => Math.max(MIN_ZOOM, z * 0.8)),
      },

      // WORKSPACES
      ...WORKSPACES.map((ws) => {
        const wsLabel = getWorkspaceLabel(ws.id, locale);
        return {
          id: `workspace.${ws.id}`,
          label: t('cmd.workspace.item', {label: wsLabel}),
          category: 'workspaces' as const,
          keywords: ['workspace', 'espacio', 'layout', ws.id, wsLabel.toLowerCase()],
          defaultShortcut: ws.shortcut,
          isChecked: () => activeWorkspace === ws.id,
          execute: () => handleSelectWorkspace(ws.id),
        };
      }),

      // TOOLS
      {
        id: 'tool.pencil',
        label: t('cmd.tool.pencil'),
        category: 'tools',
        keywords: ['pencil', 'draw', 'paint', 'lapiz', 'pintar'],
        defaultShortcut: 'B',
        isChecked: () => activeTool === 'pencil',
        execute: () => handleSelectRailTool('pencil'),
      },
      {
        id: 'tool.eraser',
        label: t('cmd.tool.eraser'),
        category: 'tools',
        keywords: ['eraser', 'borrador', 'erase', 'borrar'],
        defaultShortcut: 'E',
        isChecked: () => activeTool === 'eraser',
        execute: () => handleSelectRailTool('eraser'),
      },
      {
        id: 'tool.eyedropper',
        label: t('cmd.tool.eyedropper'),
        category: 'tools',
        keywords: ['eyedropper', 'pipette', 'cuentagotas', 'sample', 'color'],
        defaultShortcut: 'I',
        isChecked: () => activeTool === 'eyedropper',
        execute: () => handleSelectRailTool('eyedropper'),
      },
      {
        id: 'tool.fill',
        label: t('cmd.tool.fill'),
        category: 'tools',
        keywords: ['fill', 'bucket', 'relleno', 'cubeta'],
        defaultShortcut: 'G',
        isChecked: () => activeTool === 'fill',
        execute: () => handleSelectRailTool('fill'),
      },
      {
        id: 'tool.line',
        label: t('cmd.tool.line'),
        category: 'tools',
        keywords: ['line', 'linea', 'bresenham'],
        defaultShortcut: 'L',
        isChecked: () => activeTool === 'line',
        execute: () => handleSelectRailTool('line'),
      },
      {
        id: 'tool.rect',
        label: t('cmd.tool.rect'),
        category: 'tools',
        keywords: ['rectangle', 'rect', 'rectangulo', 'box'],
        defaultShortcut: 'U',
        isChecked: () => activeTool === 'rect',
        execute: () => handleSelectRailTool('rect'),
      },
      {
        id: 'tool.ellipse',
        label: t('cmd.tool.ellipse'),
        category: 'tools',
        keywords: ['ellipse', 'circle', 'elipse', 'circulo'],
        defaultShortcut: 'O',
        isChecked: () => activeTool === 'ellipse',
        execute: () => handleSelectRailTool('ellipse'),
      },
      {
        id: 'tool.replaceColor',
        label: t('cmd.tool.replaceColor'),
        category: 'tools',
        keywords: ['replace', 'reemplazar', 'global', 'color'],
        defaultShortcut: 'R',
        isChecked: () => activeTool === 'replaceColor',
        execute: () => handleSelectRailTool('replaceColor'),
      },
      {
        id: 'tool.selectRect',
        label: t('cmd.tool.selectRect'),
        category: 'tools',
        keywords: ['select', 'marquee', 'seleccion', 'rectangular'],
        defaultShortcut: 'M',
        isChecked: () => activeTool === 'selectRect',
        execute: () => handleSelectRailTool('selectRect'),
      },
      {
        id: 'tool.wand',
        label: t('cmd.tool.wand'),
        category: 'tools',
        keywords: ['wand', 'magic wand', 'varita'],
        defaultShortcut: 'W',
        isChecked: () => activeTool === 'wand',
        execute: () => handleSelectRailTool('wand'),
      },
      {
        id: 'tool.selectColor',
        label: t('cmd.tool.selectColor'),
        category: 'tools',
        keywords: ['color select', 'seleccion color'],
        defaultShortcut: 'S',
        isChecked: () => activeTool === 'selectColor',
        execute: () => handleSelectRailTool('selectColor'),
      },
      {
        id: 'tool.move',
        label: t('cmd.tool.move'),
        category: 'tools',
        keywords: ['move', 'mover', 'selection'],
        defaultShortcut: 'V',
        isChecked: () => activeTool === 'move',
        execute: () => handleSelectRailTool('move'),
      },
      {
        id: 'tool.pan',
        label: t('cmd.tool.pan'),
        category: 'tools',
        keywords: ['pan', 'hand', 'mano', 'navigate'],
        defaultShortcut: 'H',
        isChecked: () => activeTool === 'pan',
        execute: () => handleSelectRailTool('pan'),
      },
      {
        id: 'tool.zoom',
        label: t('cmd.tool.zoom'),
        category: 'tools',
        keywords: ['zoom', 'magnify', 'lupa'],
        defaultShortcut: 'Z',
        isChecked: () => activeTool === 'zoom',
        execute: () => handleSelectRailTool('zoom'),
      },
      {
        id: 'tool.protectMask',
        label: t('cmd.tool.protectMask'),
        category: 'tools',
        keywords: ['mask', 'protect', 'mascara', 'proteccion'],
        defaultShortcut: 'P',
        isChecked: () => activeTool === 'protectMask',
        execute: () => handleSelectRailTool('protectMask'),
      },
      {
        id: 'tool.bgPick',
        label: t('cmd.tool.bgPick'),
        category: 'tools',
        keywords: ['background', 'remove bg', 'quitar fondo'],
        isChecked: () => activeTool === 'bgPick',
        execute: () => handleSelectRailTool('bgPick'),
      },
      {
        id: 'tool.swapColors',
        label: t('cmd.tool.swapColors'),
        category: 'tools',
        keywords: ['swap', 'intercambiar', 'colors', 'colores'],
        defaultShortcut: 'X',
        execute: handleSwapColors,
      },
      {
        id: 'tool.resetColors',
        label: t('cmd.tool.resetColors'),
        category: 'tools',
        keywords: ['reset', 'restablecer', 'colors', 'colores'],
        defaultShortcut: 'D',
        execute: handleResetColors,
      },

      // WINDOW
      {
        id: 'window.toggleInspector',
        label: t('cmd.window.toggleInspector'),
        category: 'window',
        keywords: ['inspector', 'panel', 'right', 'derecho'],
        defaultShortcut: 'F2',
        execute: handleToggleInspectorPanels,
      },
      {
        id: 'window.toggleToolbar',
        label: t('cmd.window.toggleToolbar'),
        category: 'window',
        keywords: ['toolbar', 'tool rail', 'herramientas'],
        isChecked: () => toolbarVisible,
        execute: () => {
          setToolbarVisible((v) => !v);
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'window.toggleLayoutLock',
        label: t('cmd.window.toggleLayoutLock'),
        category: 'window',
        keywords: ['lock', 'unlock', 'dock', 'bloquear', 'paneles'],
        isChecked: () => !dockLayout.layoutLocked,
        execute: handleToggleLayoutLocked,
      },
      {
        id: 'window.resetWorkspace',
        label: t('cmd.window.resetWorkspace'),
        category: 'window',
        keywords: ['reset', 'layout', 'workspace', 'restaurar espacio'],
        execute: handleResetWorkspace,
      },
      {
        id: 'window.resetAllWorkspaces',
        label: t('cmd.window.resetAllWorkspaces'),
        category: 'window',
        keywords: ['reset all', 'workspaces', 'espacios'],
        execute: handleResetAllWorkspaces,
      },
      ...ALL_DOCK_PANEL_IDS.map((pid) => {
        const pLabel = getDockPanelLabel(pid, locale);
        return {
          id: `window.panel.${pid}`,
          label: t('cmd.window.panel', {label: pLabel}),
          category: 'window' as const,
          keywords: ['panel', 'dock', pid, pLabel.toLowerCase()],
          isChecked: () => !isPanelHidden(dockLayout, pid),
          execute: () => handleTogglePanelFromMenu(pid),
        };
      }),

      // HELP + LANGUAGE COMMANDS
      {
        id: 'app.locale.en',
        label: t('lang.cmdEnglish'),
        category: 'help',
        keywords: ['language', 'idioma', 'english', 'ingles', 'en', 'locale'],
        isChecked: () => locale === 'en',
        execute: () => handleSwitchLocale('en'),
      },
      {
        id: 'app.locale.es',
        label: t('lang.cmdSpanish'),
        category: 'help',
        keywords: ['language', 'idioma', 'spanish', 'espanol', 'es', 'locale'],
        isChecked: () => locale === 'es',
        execute: () => handleSwitchLocale('es'),
      },
      {
        id: 'app.locale.zh-CN',
        label: t('lang.cmdChinese'),
        category: 'help',
        keywords: ['language', 'idioma', 'chinese', 'chino', 'zh', 'zh-CN', 'locale', '中文', '简体中文'],
        isChecked: () => locale === 'zh-CN',
        execute: () => handleSwitchLocale('zh-CN'),
      },
      {
        id: 'app.locale.ja',
        label: t('lang.cmdJapanese'),
        category: 'help',
        keywords: ['language', 'idioma', 'japanese', 'japones', 'ja', 'locale', '日本語'],
        isChecked: () => locale === 'ja',
        execute: () => handleSwitchLocale('ja'),
      },
      {
        id: 'app.locale.ru',
        label: t('lang.cmdRussian'),
        category: 'help',
        keywords: ['language', 'idioma', 'russian', 'ruso', 'ru', 'locale', 'русский'],
        isChecked: () => locale === 'ru',
        execute: () => handleSwitchLocale('ru'),
      },
      {
        id: 'app.locale.ko',
        label: t('lang.cmdKorean'),
        category: 'help',
        keywords: ['language', 'idioma', 'korean', 'coreano', 'ko', 'locale', '한국어'],
        isChecked: () => locale === 'ko',
        execute: () => handleSwitchLocale('ko'),
      },
      {
        id: 'app.locale.de',
        label: t('lang.cmdGerman'),
        category: 'help',
        keywords: ['language', 'idioma', 'german', 'aleman', 'deutsch', 'de', 'locale'],
        isChecked: () => locale === 'de',
        execute: () => handleSwitchLocale('de'),
      },
      {
        id: 'help.commandPalette',
        label: t('cmd.help.commandPalette'),
        category: 'help',
        keywords: ['command palette', 'buscador', 'search', 'comandos'],
        defaultShortcut: 'Ctrl+K',
        allowInInput: true,
        execute: () => {
          setCommandPaletteOpen((open) => !open);
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'help.shortcuts',
        label: t('cmd.help.shortcuts'),
        category: 'help',
        keywords: ['shortcuts', 'keys', 'atajos', 'teclas', 'help', 'ayuda'],
        defaultShortcut: '?',
        execute: () => {
          setHelpModalTab('shortcuts');
          setIsHowToPlayOpen(true);
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'help.docs',
        label: t('cmd.help.docs'),
        category: 'help',
        keywords: ['docs', 'documentation', 'manual', 'guide', 'guia', 'ayuda'],
        execute: () => {
          setActiveModal('docs');
          gameAudio.playCrispClick();
        },
      },
      {
        id: 'help.about',
        label: t('cmd.help.about'),
        category: 'help',
        keywords: ['about', 'acerca de', 'info', 'version'],
        execute: () => {
          setActiveModal('about');
          gameAudio.playCrispClick();
        },
      },
    ];

    return list;
  }, [
    locale,
    t,
    handleSwitchLocale,
    handleSaveProjectFile,
    handleExportImage,
    logicalBuffer.width,
    logicalBuffer.height,
    handleExportSheetZip,
    slices.length,
    handleExportBatchSlices,
    activeDocId,
    handleRequestCloseTab,
    canUndo,
    canRedo,
    handleUndo,
    handleRedo,
    selectionActive,
    handleCutSelection,
    handleCopyPixels,
    handlePasteAction,
    handleEraseSelection,
    handleCopyPngClipboard,
    activateCropTool,
    isSourceCropped,
    handleRestoreFullOriginal,
    handleTransformCanvas,
    focusDockPanel,
    isProcessing,
    handleRunAutoRestore,
    params.profile,
    handleSelectProfile,
    viewMode,
    handleSelectViewMode,
    handleToggleNative1x,
    handleFitCanvasView,
    handleCenterView,
    gridConfig.enabled,
    handleToggleGrid,
    showRulers,
    handleToggleRulers,
    tileMode,
    showToast,
    cleanCanvasMode,
    handleToggleCleanCanvas,
    isFullscreen,
    handleToggleFullscreen,
    activeWorkspace,
    handleSelectWorkspace,
    activeTool,
    handleSelectRailTool,
    handleSwapColors,
    handleResetColors,
    handleToggleInspectorPanels,
    toolbarVisible,
    dockLayout,
    handleToggleLayoutLocked,
    handleResetWorkspace,
    handleResetAllWorkspaces,
    handleTogglePanelFromMenu,
  ]);

  const commandMap = useMemo(() => {
    const map = new Map<string, StudioCommand>();
    for (const c of studioCommands) map.set(c.id, c);
    return map;
  }, [studioCommands]);

  const executeRegisteredCommand = useCallback((cmd: StudioCommand) => {
    if (!isCommandEnabled(cmd)) return;
    if (cmd.id !== 'help.commandPalette') {
      setRecentCommandIds((prev) => {
        const next = [cmd.id, ...prev.filter((id) => id !== cmd.id)].slice(0, 8);
        saveRecentCommandIds(next);
        return next;
      });
    }
    void cmd.execute();
  }, []);

  const executeCommandById = useCallback(
    (id: string) => {
      const cmd = commandMap.get(id);
      if (cmd) executeRegisteredCommand(cmd);
    },
    [commandMap, executeRegisteredCommand],
  );

  studioCommandsRef.current = studioCommands;
  executeRegisteredCommandRef.current = executeRegisteredCommand;

  const getShortcutBadgeForId = useCallback(
    (id: string): string => {
      const cmd = commandMap.get(id);
      if (!cmd) return '';
      return formatShortcutDisplay(
        getEffectiveCommandShortcut(cmd, shortcutOverrides),
        locale,
      );
    },
    [commandMap, shortcutOverrides, locale],
  );

  // DRY helper to convert a registered command ID into a MenuBar item
  const menuCmd = useCallback(
    (id: string, labelOverride?: string): MenuEntry => {
      const cmd = commandMap.get(id);
      if (!cmd) {
        return {id, label: labelOverride ?? id, disabled: true};
      }
      const eff = getEffectiveCommandShortcut(cmd, shortcutOverrides);
      return {
        id: cmd.id,
        label: labelOverride ?? cmd.label,
        shortcut: eff ? formatShortcutDisplay(eff, locale) : undefined,
        checked: cmd.isChecked ? cmd.isChecked() : undefined,
        disabled: !isCommandEnabled(cmd),
        onSelect: () => executeRegisteredCommand(cmd),
      };
    },
    [commandMap, shortcutOverrides, executeRegisteredCommand, locale],
  );

  // --- TRADITIONAL 7-CATEGORY DESKTOP MENU BAR (100% Powered by Centralized Command Registry) ---
  const desktopMenus = useMemo<TopLevelMenu[]>(() => {
    const sampleOrder = [
      'sample_crystal_slime',
      'sample_relic_blade',
      'sample_amber_potion',
    ];
    const orderedSamples = sampleOrder
      .map((id) => SAMPLE_SPRITES.find((s) => s.id === id))
      .filter((s): s is (typeof SAMPLE_SPRITES)[number] => Boolean(s));

    const recentChildren: MenuEntry[] =
      recentFiles.length === 0
        ? [
            {
              id: 'recent-empty',
              label: t('menu.noRecentFiles'),
              disabled: true,
            },
          ]
        : [
            ...recentFiles.map((item) => ({
              id: `recent-${item.id}`,
              label: item.sampleId
                ? translateSampleLabel(item.sampleId, locale)
                : item.name,
              shortcut: `${item.width}×${item.height}`,
              onSelect: () => {
                void handleOpenRecentFile(item);
              },
            })),
            {type: 'separator', id: 'recent-sep'},
            {
              id: 'recent-clear',
              label: t('menu.clearRecent'),
              onSelect: handleClearRecentFiles,
            },
          ];

    const profileIds: ProfileId[] = [
      'conservative',
      'balanced',
      'aggressive',
      'bilinearRecovery',
      'jpegRecovery',
      'aiCleanup',
      'spritesheetRecovery',
      'palettePreservation',
    ];

    return [
      {
        id: 'archivo',
        label: t('menu.file'),
        items: [
          menuCmd('file.openImage'),
          {
            id: 'file-open-sample',
            label: t('menu.openSample'),
            children: orderedSamples.map((sp) => {
              const sLabel = translateSampleLabel(sp.id, locale);
              return {
                id: `sample-${sp.id}`,
                label: sLabel,
                shortcut: `${sp.expectedW}×${sp.expectedH}`,
                onSelect: () => {
                  loadSampleSprite(sp.id);
                  showToast(t('toast.sampleOpened', {name: sLabel}));
                },
              };
            }),
          },
          menuCmd('file.openProject', t('menu.openProject')),
          {type: 'separator', id: 'file-sep-1'},
          menuCmd('file.saveProject'),
          menuCmd('file.saveProjectAs', t('menu.saveAs')),
          {
            id: 'file-recent',
            label: t('menu.recentFiles'),
            children: recentChildren,
          },
          {type: 'separator', id: 'file-sep-2'},
          menuCmd('file.exportDialog'),
          menuCmd('file.quickExportPng'),
          menuCmd('file.exportZip'),
          menuCmd('file.exportBatch', t('menu.exportBatchShort')),
          {type: 'separator', id: 'file-sep-3'},
          menuCmd('file.closeDoc'),
        ],
      },
      {
        id: 'editar',
        label: t('menu.edit'),
        items: [
          menuCmd('edit.undo'),
          menuCmd('edit.redo'),
          {type: 'separator', id: 'edit-sep-1'},
          menuCmd('edit.cut'),
          menuCmd('edit.copy'),
          menuCmd('edit.paste'),
          menuCmd('edit.delete', t('menu.delete')),
          {type: 'separator', id: 'edit-sep-2'},
          menuCmd('edit.preferences'),
        ],
      },
      {
        id: 'imagen',
        label: t('menu.image'),
        items: [
          menuCmd('image.crop', t('menu.crop')),
          menuCmd('image.restoreOriginal'),
          {type: 'separator', id: 'img-sep-1'},
          menuCmd('image.resize'),
          {
            id: 'img-rotate',
            label: t('menu.rotate'),
            children: [
              menuCmd('image.rotCW'),
              menuCmd('image.rotCCW'),
              menuCmd('image.rot180'),
            ],
          },
          {
            id: 'img-flip',
            label: t('menu.flip'),
            children: [menuCmd('image.flipH'), menuCmd('image.flipV')],
          },
          menuCmd('image.canvasSize'),
          {type: 'separator', id: 'img-sep-2'},
          menuCmd('image.transparency', t('menu.manageTransparency')),
        ],
      },
      {
        id: 'restauracion',
        label: t('menu.restoration'),
        items: [
          menuCmd('restore.auto'),
          {
            id: 'rest-profiles',
            label: t('menu.profiles'),
            children: profileIds.map((pid) =>
              menuCmd(
                `restore.profile.${pid}`,
                translateProfileLabel(pid, locale),
              ),
            ),
          },
          {type: 'separator', id: 'rest-sep-1'},
          menuCmd('restore.grid'),
          menuCmd('restore.pixels', t('menu.pixelRepair')),
          menuCmd('restore.interp', t('menu.interpolationRemoval')),
          menuCmd('restore.outline', t('menu.outlineCorrection')),
          menuCmd('restore.palette', t('menu.paletteReduction')),
          menuCmd('restore.dither', t('menu.dithering')),
          {type: 'separator', id: 'rest-sep-2'},
          menuCmd('restore.validate'),
        ],
      },
      {
        id: 'vista',
        label: t('menu.view'),
        items: [
          ...MENU_ORDERED_VIEW_MODES.map((m) =>
            menuCmd(`view.${m.id}`, getViewModeMenuLabel(m.id, locale)),
          ),
          {type: 'separator', id: 'view-sep-1'},
          menuCmd('view.native1x'),
          menuCmd('view.fit'),
          menuCmd('view.center'),
          {type: 'separator', id: 'view-sep-guides'},
          menuCmd('view.pixelGrid'),
          menuCmd('view.rulers'),
          menuCmd('view.tileMode'),
          {
            id: 'view-backdrop',
            label: t('menu.transparencyBackdrop'),
            children: BACKDROP_OPTIONS.map((opt) => ({
              id: `backdrop-${opt.id}`,
              label: getBackdropLabel(opt.id, locale),
              checked: backdrop === opt.id,
              onSelect: () => {
                setBackdrop(opt.id);
                gameAudio.playCrispClick();
              },
            })),
          },
          {type: 'separator', id: 'view-sep-2'},
          menuCmd('view.cleanCanvas'),
          menuCmd('view.fullscreen'),
        ],
      },
      {
        id: 'ventana',
        label: t('menu.window'),
        items: [
          {
            id: 'win-panels',
            label: t('menu.panels'),
            children: [
              ...ALL_DOCK_PANEL_IDS.map((pid) =>
                menuCmd(`window.panel.${pid}`, getDockPanelLabel(pid, locale)),
              ),
              {type: 'separator', id: 'panel-sep'},
              menuCmd('window.toggleToolbar', t('menu.toolbar')),
            ],
          },
          {
            id: 'win-workspaces',
            label: t('menu.workspaces'),
            children: WORKSPACES.map((ws) =>
              menuCmd(`workspace.${ws.id}`, getWorkspaceLabel(ws.id, locale)),
            ),
          },
          {type: 'separator', id: 'win-sep-1'},
          menuCmd('window.toggleLayoutLock'),
          menuCmd('window.resetWorkspace'),
          menuCmd('window.resetAllWorkspaces'),
        ],
      },
      {
        id: 'ayuda',
        label: t('menu.help'),
        items: [
          menuCmd('help.commandPalette'),
          menuCmd('help.shortcuts'),
          menuCmd('help.docs'),
          {
            id: 'help-language',
            label: t('lang.menu'),
            children: [
              menuCmd('app.locale.en', t('lang.english')),
              menuCmd('app.locale.es', t('lang.spanish')),
            ],
          },
          {
            id: 'help-github',
            label: t('menu.githubRepo'),
            onSelect: () => {
              window.open(
                'https://github.com/Tolgrim-arch/PixelRestore',
                '_blank',
                'noopener,noreferrer',
              );
            },
          },
          {type: 'separator', id: 'help-sep-1'},
          menuCmd('help.about'),
        ],
      },
    ];
  }, [
    menuCmd,
    recentFiles,
    handleOpenRecentFile,
    handleClearRecentFiles,
    loadSampleSprite,
    showToast,
    backdrop,
    locale,
    t,
  ]);

  // --- UNIFIED MAIN CANVAS RIGHT-CLICK CONTEXT MENU ITEMS (Command Registry + Pixel Sampling) ---
  const canvasContextMenuItems = useMemo<ContextMenuItem[]>(() => {
    if (!canvasContextMenu) return [];
    const ctxCmd = (id: string, labelOverride?: string): ContextMenuItem => {
      const cmd = commandMap.get(id);
      if (!cmd) {
        return {
          id,
          label: labelOverride ?? id,
          disabled: true,
          onSelect: () => {},
        };
      }
      const enabled = isCommandEnabled(cmd);
      const eff = getEffectiveCommandShortcut(cmd, shortcutOverrides);
      return {
        id: cmd.id,
        label: labelOverride ?? cmd.label,
        shortcut: eff ? formatShortcutDisplay(eff, locale) : undefined,
        checked: cmd.isChecked ? cmd.isChecked() : undefined,
        disabled: !enabled,
        disabledReason:
          typeof cmd.disabledReason === 'function'
            ? cmd.disabledReason()
            : cmd.disabledReason,
        onSelect: () => executeRegisteredCommand(cmd),
      };
    };

    const sampledRgba = canvasContextMenu.rgba;
    const hasOpaquePixel = Boolean(sampledRgba && sampledRgba[3] >= 16);
    const sampledHex =
      hasOpaquePixel && sampledRgba
        ? rgbaToHex(sampledRgba[0], sampledRgba[1], sampledRgba[2])
        : null;

    const items: ContextMenuItem[] = [
      ctxCmd('edit.undo'),
      ctxCmd('edit.redo'),
      {type: 'separator', id: 'ctx-sep-1'},
      ctxCmd('edit.cut'),
      ctxCmd('edit.copy'),
      ctxCmd('edit.paste'),
      ctxCmd('edit.delete'),
      {type: 'separator', id: 'ctx-sep-2'},
    ];

    if (hasOpaquePixel && sampledRgba && sampledHex) {
      const solidRgba: RGBA = [
        sampledRgba[0],
        sampledRgba[1],
        sampledRgba[2],
        255,
      ];
      items.push(
        {
          id: 'ctx-sample-color',
          label: t('canvas.ctxSampleColor', {hex: sampledHex}),
          swatchHex: sampledHex,
          onSelect: () => {
            setActiveColor(solidRgba);
            gameAudio.playCrispClick();
            showToast(t('toast.colorSampled', {hex: sampledHex}));
          },
        },
        {
          id: 'ctx-use-bg',
          label: t('canvas.ctxUseAsBg'),
          swatchHex: sampledHex,
          onSelect: () => {
            if (
              canvasContextMenu.lx !== null &&
              canvasContextMenu.ly !== null
            ) {
              handlePickBgColorFromCanvas(
                solidRgba,
                canvasContextMenu.lx,
                canvasContextMenu.ly,
              );
              focusDockPanel('properties', 'bg');
            } else {
              handleUseColorAsBg(solidRgba);
            }
          },
        },
        {type: 'separator', id: 'ctx-sep-pixel'},
      );
    }

    items.push(
      ctxCmd('image.crop'),
      ctxCmd('restore.auto'),
      {type: 'separator', id: 'ctx-sep-3'},
      ctxCmd('view.fit'),
      ctxCmd('view.center'),
      ctxCmd('view.native1x'),
      ctxCmd('view.cleanCanvas'),
      {type: 'separator', id: 'ctx-sep-4'},
      ctxCmd('file.exportDialog'),
    );

    return items;
  }, [
    canvasContextMenu,
    commandMap,
    shortcutOverrides,
    executeRegisteredCommand,
    showToast,
    handlePickBgColorFromCanvas,
    focusDockPanel,
    handleUseColorAsBg,
    locale,
    t,
  ]);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const dockMetrics = useMemo(
    () =>
      computeClampedDockMetrics(
        dockLayout,
        Math.max(400, workspaceSize.w - (toolbarVisible ? 40 : 0)),
        workspaceSize.h,
      ),
    [dockLayout, workspaceSize.w, workspaceSize.h, toolbarVisible],
  );

  const isNavigatorOpen = isPanelVisuallyActive(dockLayout, 'navigator');
  const pendingDefectsCount = useMemo(
    () => defects.filter((d) => d.status === 'pending').length,
    [defects],
  );

  const dockPanelBadges = useMemo<Partial<Record<DockPanelId, React.ReactNode>>>(
    () => ({
      diagnostics:
        pendingDefectsCount > 0 ? (
          <span
            data-studio-tip={t('dock.pendingDefectsBadge', {count: pendingDefectsCount})}
            className="w-1.5 h-1.5 rounded-full bg-[var(--semantic-warn)] shrink-0"
          />
        ) : undefined,
      batch:
        slices.length > 0 ? (
          <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
            ({slices.length})
          </span>
        ) : undefined,
      history: (
        <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
          ({historyUi.entries.length})
        </span>
      ),
    }),
    [pendingDefectsCount, slices.length, historyUi.entries.length, t],
  );

  const renderDockPanel = useCallback(
    (panelId: DockPanelId, zoneId: DockZoneId): React.ReactNode => {
      if (panelId === 'navigator') {
        return (
          <NavigatorPanel
            logicalBuffer={displayLogicalBuffer}
            slices={slices}
            backdrop={backdrop}
            customBackdropColor={customBackdropColor}
            viewMode={viewMode}
            zoom={zoom}
            mainCanvasViewportRect={mainCanvasViewportRect}
            onZoomChange={handleNavigatorZoomChange}
            onFitView={() => {
              if (viewMode === 'native1x') setViewMode('restored');
              setFitToken((t) => t + 1);
              gameAudio.playCrispClick();
            }}
            onToggleNative1x={handleToggleNative1x}
            onPanToLogicalPoint={handlePanToLogicalPoint}
            horizontalLayout={zoneId === 'bottom'}
          />
        );
      }

      return (
        <DockPanelBody
          panelId={panelId}
          zoneId={zoneId}
          focusRequest={inspectorFocusReq}
          params={params}
          onParamsChange={handleParamsChange}
          sourceWidth={sourceBuffer.width}
          sourceHeight={sourceBuffer.height}
          lockAspectRatio={lockAspectRatio}
          lockedAspectRatio={lockedAspectRatio}
          onToggleLockAspectRatio={handleToggleLockAspectRatio}
          onResetLockedAspectRatio={handleResetLockedAspectRatio}
          onChangeLogicalDimensions={handleChangeLogicalDimensions}
          onSelectProfile={handleSelectProfile}
          onRunRestore={handleRunAutoRestore}
          analysis={analysis}
          metrics={metrics}
          logicalBuffer={displayLogicalBuffer}
          viewMode={viewMode}
          onSelectViewMode={handleSelectViewMode}
          onViewOriginal={() => handleSelectViewMode('original')}
          palette={palette}
          activeColor={activeColor}
          paletteSortMode={paletteSortMode}
          customPaletteOrder={customPaletteOrder}
          onPaletteSortModeChange={setPaletteSortMode}
          onReorderPaletteOrder={handleReorderPaletteOrder}
          onPickPaletteColor={(rgba) => {
            setActiveColor(rgba);
            gameAudio.playCrispClick();
          }}
          onSetColorsLocked={handleSetColorsLocked}
          onReplacePaletteColors={handleReplacePaletteColors}
          onDeletePaletteColors={handleDeletePaletteColors}
          onMergeSelectedColors={handleMergeSelectedColors}
          onMergeSimilarColors={handleMergeSimilarColors}
          onCopyHexFeedback={(hex) => showToast(t('toast.colorCopied', {hex}))}
          onUseColorAsBg={handleUseColorAsBg}
          activeCuratedPaletteId={activeCuratedPaletteId}
          onApplyCuratedPalette={handleApplyCuratedPalette}
          savedPalettePresets={savedPalettePresets}
          onSavePalettePreset={handleSavePalettePreset}
          onRenamePalettePreset={handleRenamePalettePreset}
          onDeletePalettePreset={handleDeletePalettePreset}
          onApplyPalettePreset={handleApplyPalettePreset}
          hslAdj={hslAdj}
          onHslAdjChange={setHslAdj}
          onApplyHslAdj={handleApplyHslAdj}
          onResetHslAdj={handleResetHslAdj}
          backdrop={backdrop}
          customBackdropColor={customBackdropColor}
          checkerSize={checkerSize}
          onBackdropChange={(nextMode) => {
            setBackdrop(nextMode);
            gameAudio.playCrispClick();
          }}
          onCustomBackdropColorChange={(hex) => setCustomBackdropColor(hex)}
          onCheckerSizeChange={handleCheckerSizeChange}
          pickingBgColor={pickingBgColor}
          onTogglePickBgColor={() => {
            setPickingBgColor((prev) => !prev);
            gameAudio.playCrispClick();
          }}
          onSetBgColor={handleSetBgColor}
          onAutoDetectBgColor={handleAutoDetectBgColor}
          onApplyBackgroundRemoval={handleApplyBackgroundRemoval}
          onApplyAutoOutline={handleApplyAutoOutline}
          onCleanFloatingIslands={handleCleanFloatingIslands}
          onDecontaminateHalosNow={handleDecontaminateHalosNow}
          onTransformCanvas={handleTransformCanvas}
          onTrimWithMargin={handleTrimWithMargin}
          onNudge1px={handleNudge1px}
          onImportPaletteText={(text) => {
            const hexes = parseImportedPalette(text);
            if (hexes.length === 0) {
              gameAudio.playErrorBuzz();
              setRecoverableError({
                title: t('error.invalidPaletteTitle'),
                message: t('error.invalidPaletteMsg'),
              });
              return;
            }
            setRecoverableError(null);
            handleParamsChange({
              ...params,
              lockedColors: hexes,
              targetColors: Math.max(hexes.length, 4),
              quantMethod: 'perceptual',
            });
            gameAudio.playConfirmSelect();
            showToast(t('toast.paletteImported', {count: hexes.length}));
          }}
          onExportPalette={handleExportPalette}
          defects={defects}
          selectedDefectId={selectedDefectId}
          suspiciousCount={suspiciousCount}
          modifiedCount={modifiedCount}
          diagnosticOverlays={diagnosticOverlays}
          onChangeDiagnosticOverlays={setDiagnosticOverlays}
          onLocateDefect={handleLocateDefect}
          onResolveDefect={handleResolveDefect}
          onRepairCategory={handleRepairCategory}
          onAcceptAllDefects={handleAcceptAllDefects}
          isSourceCropped={isSourceCropped}
          masterSourceWidth={masterSourceBuffer?.width ?? sourceBuffer.width}
          masterSourceHeight={masterSourceBuffer?.height ?? sourceBuffer.height}
          savedCropRegions={savedCropRegions}
          onActivateCropTool={activateCropTool}
          onRestoreFullOriginal={handleRestoreFullOriginal}
          onFocusSavedCropRegion={handleFocusSavedCropRegion}
          onRemoveSavedCropRegion={handleRemoveSavedCropRegion}
          onExtractAllSavedCropRegions={handleExtractAllSavedCropRegions}
          spritesheetConfig={spritesheetConfig}
          onSpritesheetConfigChange={setSpritesheetConfig}
          onExtractSpritesheetCells={handleExtractSpritesheetCells}
          onFocusBatchPanel={() => focusDockPanel('batch')}
          onFocusSpritesheetsPanel={() => focusDockPanel('spritesheets')}
          slices={slices}
          onSliceComponents={() => {
            const found = sliceSpriteSheetByComponents(sourceBuffer, 8);
            setSlices(found);
            if (found.length >= 1) focusDockPanel('batch');
            gameAudio.playConfirmSelect();
            showToast(t('toast.componentsDetected', {count: found.length}));
          }}
          alignBatchCommonDims={alignBatchCommonDims}
          onAlignBatchCommonDimsChange={setAlignBatchCommonDims}
          batchProgress={batchProgress}
          onProcessBatchSelected={() => {
            void handleProcessBatchSelected();
          }}
          onCancelBatch={handleCancelBatch}
          onExportBatchSlices={() => {
            void handleExportBatchSlices();
          }}
          onToggleSelectSlice={handleToggleSelectSlice}
          onSelectAllSlices={handleSelectAllSlices}
          onRenameSlice={handleRenameSlice}
          onReorderSlices={handleReorderSlices}
          onRestoreSingleSlice={(id) => {
            void handleRestoreSingleSlice(id);
          }}
          onRemoveSlice={handleRemoveSlice}
          onLoadSlice={handleLoadSliceAsDoc}
          documentName={activeDocumentName}
          historyEntries={historyUi.entries}
          historyIndex={historyUi.index}
          savedHistoryIndex={historyUi.savedIndex}
          isDocumentDirty={historyUi.isDirty || historyUi.hasPending}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onJumpHistory={handleJumpHistory}
          onExportImage={handleExportImage}
          onOpenExportDialog={() => {
            setExportDialogOpen(true);
            gameAudio.playCrispClick();
          }}
          onCopyPngClipboard={handleCopyPngClipboard}
          onExportSheetZip={handleExportSheetZip}
          onSaveProject={() => handleSaveProjectFile()}
          onLoadProjectFile={(f) => importImageFile(f)}
          onLiveDegrade={async (kind: DegradationKind) => {
            setIsProcessing(true);
            const deg = await applySyntheticDegradation(logicalBuffer, kind);
            loadDocumentBuffer(
              deg,
              activeDocumentName,
              'PNG',
              0,
              undefined,
              undefined,
              {
                type: 'push',
                label: t('history.degradation', {
                  label: degradationLabels[kind],
                }),
                category: 'restore',
                detail: `${deg.width}×${deg.height}`,
              },
            );
            setIsProcessing(false);
            gameAudio.playCrispClick();
            showToast(
              t('toast.degradationApplied', {label: degradationLabels[kind]}),
            );
          }}
          validationResults={validationResults}
          isValidating={isValidating}
          onRunValidation={async () => {
            const controller = new AbortController();
            taskAbortRef.current = controller;
            setIsValidating(true);
            setActiveTask({
              id: 'validation',
              title: t('task.validationTitle'),
              stepText: t('task.validationStep'),
              percent: 25,
              cancellable: true,
            });
            gameAudio.playCrispClick();
            await new Promise((r) => window.setTimeout(r, 16));
            if (controller.signal.aborted) {
              setIsValidating(false);
              setActiveTask(null);
              if (taskAbortRef.current === controller) taskAbortRef.current = null;
              showToast(t('toast.validationCancelled'));
              return;
            }
            try {
              const results = await runValidationSuite();
              if (controller.signal.aborted) {
                showToast(t('toast.validationCancelled'));
                return;
              }
              setValidationResults(results);
              gameAudio.playLevelUpStinger();
              showToast(t('toast.validationDone', {count: results.length}));
            } catch (err) {
              gameAudio.playErrorBuzz();
              setRecoverableError({
                title: t('error.validationTitle'),
                message:
                  err instanceof Error
                    ? err.message
                    : t('error.validationMsg'),
              });
            } finally {
              setIsValidating(false);
              setActiveTask(null);
              if (taskAbortRef.current === controller) taskAbortRef.current = null;
            }
          }}
          isProcessing={isProcessing}
        />
      );
    },
    [
      displayLogicalBuffer,
      slices,
      backdrop,
      customBackdropColor,
      viewMode,
      zoom,
      mainCanvasViewportRect,
      handleNavigatorZoomChange,
      handleToggleNative1x,
      handlePanToLogicalPoint,
      inspectorFocusReq,
      params,
      handleParamsChange,
      sourceBuffer,
      lockAspectRatio,
      lockedAspectRatio,
      handleToggleLockAspectRatio,
      handleResetLockedAspectRatio,
      handleChangeLogicalDimensions,
      handleSelectProfile,
      handleRunAutoRestore,
      analysis,
      metrics,
      handleSelectViewMode,
      palette,
      activeColor,
      paletteSortMode,
      customPaletteOrder,
      handleReorderPaletteOrder,
      handleSetColorsLocked,
      handleReplacePaletteColors,
      handleDeletePaletteColors,
      handleMergeSelectedColors,
      handleMergeSimilarColors,
      logicalBuffer,
      protectMask,
      pushHistory,
      showToast,
      handleUseColorAsBg,
      activeCuratedPaletteId,
      handleApplyCuratedPalette,
      savedPalettePresets,
      handleSavePalettePreset,
      handleRenamePalettePreset,
      handleDeletePalettePreset,
      handleApplyPalettePreset,
      hslAdj,
      handleApplyHslAdj,
      handleResetHslAdj,
      checkerSize,
      handleCheckerSizeChange,
      pickingBgColor,
      handleSetBgColor,
      handleAutoDetectBgColor,
      handleApplyBackgroundRemoval,
      handleApplyAutoOutline,
      handleCleanFloatingIslands,
      handleDecontaminateHalosNow,
      handleTransformCanvas,
      handleTrimWithMargin,
      handleNudge1px,
      handleExportPalette,
      defects,
      selectedDefectId,
      suspiciousCount,
      modifiedCount,
      diagnosticOverlays,
      handleLocateDefect,
      handleResolveDefect,
      handleRepairCategory,
      handleAcceptAllDefects,
      isSourceCropped,
      masterSourceBuffer,
      savedCropRegions,
      activateCropTool,
      handleRestoreFullOriginal,
      handleFocusSavedCropRegion,
      handleRemoveSavedCropRegion,
      handleExtractAllSavedCropRegions,
      spritesheetConfig,
      handleExtractSpritesheetCells,
      focusDockPanel,
      alignBatchCommonDims,
      batchProgress,
      handleProcessBatchSelected,
      handleCancelBatch,
      handleExportBatchSlices,
      handleToggleSelectSlice,
      handleSelectAllSlices,
      handleRenameSlice,
      handleReorderSlices,
      handleRestoreSingleSlice,
      handleRemoveSlice,
      handleLoadSliceAsDoc,
      activeDocumentName,
      historyUi.entries,
      historyUi.index,
      historyUi.savedIndex,
      historyUi.isDirty,
      historyUi.hasPending,
      canUndo,
      canRedo,
      handleUndo,
      handleRedo,
      handleJumpHistory,
      handleExportImage,
      handleCopyPngClipboard,
      handleExportSheetZip,
      handleSaveProjectFile,
      importImageFile,
      metadata.name,
      loadDocumentBuffer,
      validationResults,
      isValidating,
      isProcessing,
      degradationLabels,
      locale,
      t,
    ],
  );

  const ratio = STUDIO_FRAME_RATIOS[preferences.studioAspectRatio];
  const recentImages = recentFiles.filter((file) => !file.sampleId && file.dataUrl);
  const studioFrameStyle: React.CSSProperties & {
    '--studio-ratio-w': number;
    '--studio-ratio-h': number;
  } = {
    fontFamily: TOKENS.fontSans,
    ...(preferences.lockStudioAspectRatio && 'fixed' in ratio
      ? {maxWidth: ratio.width, maxHeight: ratio.height}
      : {}),
    '--studio-ratio-w': ratio.width,
    '--studio-ratio-h': ratio.height,
  };

  return (
    <div className="pr-stage-outer">
      <div
        ref={studioFrameRef}
        data-studio-frame="app"
        className={`pr-app-frame ${
          preferences.lockStudioAspectRatio ? 'pr-app-frame-locked' : ''
        } select-none text-[var(--text-primary)]`}
        style={studioFrameStyle}
        onDragEnter={(e) => {
        e.preventDefault();
        dragDepthRef.current += 1;
        setDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) {
          if (gameState.status === 'START') initGame();
          importImageFile(f);
        }
      }}>
      {/* Hidden Image File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,.json,.pxr.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (gameState.status === 'START') initGame();
            importImageFile(f);
          }
          e.target.value = '';
        }}
      />

      {/* Hidden Project (.pxr.json) File Input */}
      <input
        ref={projectInputRef}
        type="file"
        accept=".json,.pxr.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (gameState.status === 'START') initGame();
            importImageFile(f);
          }
          e.target.value = '';
        }}
      />

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
      />

      {/* Loading screen until sample assets preload */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-base)] text-[var(--text-primary)] gap-3">
          <div className="w-7 h-7 border-2 border-[var(--accent)] border-t-transparent rounded-[3px] animate-spin" />
          <div className="text-[12px] font-mono text-[var(--text-secondary)]">
            {t('app.initializing')}
          </div>
        </div>
      )}

      {/* Drag & Drop Opaque Overlay */}
      {dragOver && (
        <div
          style={{backgroundColor: TOKENS.scrimModal}}
          className="absolute inset-0 z-50 p-6 flex items-center justify-center pointer-events-none">
          <div className="pr-popover w-full max-w-md border-dashed border-[var(--accent)] px-6 py-6 flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-[var(--bg-control)] border border-[var(--border-subtle)] text-[var(--accent)] flex items-center justify-center">
              <UiIconUpload size={18} />
            </div>
            <div className="text-[14px] font-semibold text-[var(--text-primary)] text-center">
              {t('app.dragDropTitle')}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-secondary)] text-center">
              {t('app.dragDropFormats')}
            </div>
          </div>
        </div>
      )}

      <ErrorBoundary onRecoverWorkspace={handleResetWorkspace}>
      {/* ================= REGION 1: TRADITIONAL DESKTOP MENU BAR (28px) + BLENDER WORKSPACE TABS ================= */}
      {!cleanCanvasMode && (
        <MenuBar
          menus={desktopMenus}
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={handleSelectWorkspace}
          onOpenCommandPalette={() => executeCommandById('help.commandPalette')}
          onToggleLocale={() =>
            handleSwitchLocale(
              locale === 'en'
                ? 'es'
                : locale === 'es'
                  ? 'zh-CN'
                  : locale === 'zh-CN'
                    ? 'ja'
                    : locale === 'ja'
                      ? 'ru'
                      : locale === 'ru'
                        ? 'ko'
                        : locale === 'ko'
                          ? 'de'
                          : 'en',
            )
          }
          containerWidth={frameSize.w}
          onQuickImport={() => executeCommandById('file.openImage')}
          onQuickRestore={() => executeCommandById('restore.auto')}
          onQuickExport={() => executeCommandById('file.exportDialog')}
          commandPaletteShortcut={getShortcutBadgeForId('help.commandPalette') || 'Ctrl+K'}
          importShortcut={getShortcutBadgeForId('file.openImage') || 'Ctrl+O'}
          restoreShortcut={getShortcutBadgeForId('restore.auto') || 'Alt+R'}
          exportShortcut={getShortcutBadgeForId('file.exportDialog') || 'Ctrl+E'}
          isProcessing={isProcessing}
          onMenuOpenChange={(open) => {
            isMenuBarOpenRef.current = open;
          }}
        />
      )}

      {/* ================= REGION 2: PHOTOSHOP/ASEPRITE DOCUMENT TABS BAR + GROUPED VIEW MODE SELECTOR (28px) ================= */}
      {!cleanCanvasMode && (
        <DocumentTabBar
          documents={openDocuments}
          activeDocId={activeDocId}
          activeDocDirty={historyUi.isDirty || historyUi.hasPending}
          activeDocLogicalW={logicalBuffer.width}
          activeDocLogicalH={logicalBuffer.height}
          activeDocSourceW={sourceBuffer.width}
          activeDocSourceH={sourceBuffer.height}
          activeDocPaletteCount={palette.length}
          activeDocSpritesCount={slices.length}
          onSelectTab={handleSelectDocumentTab}
          onRequestCloseTab={handleRequestCloseTab}
          onRequestCloseOthers={handleRequestCloseOthers}
          onRequestCloseSaved={handleRequestCloseSaved}
          onRenameTab={handleRenameDocumentTab}
          onDuplicateTab={handleDuplicateDocumentTab}
          onReorderTabs={handleReorderDocumentTabs}
          onNewImport={() => executeCommandById('file.openImage')}
          disableTooltips={isMobile || !preferences.showTooltips}
          rightSlot={
            <>
              {[
                {id: 'edit.undo', label: t('cmd.edit.undo'), enabled: canUndo, Icon: UiIconUndo, action: handleUndo},
                {id: 'edit.redo', label: t('cmd.edit.redo'), enabled: canRedo, Icon: UiIconRedo, action: handleRedo},
              ].map(({id, label, enabled, Icon, action}) => (
                <button key={id} type="button" aria-label={label} data-studio-tip={label}
                  className="pr-btn-ghost shrink-0 !w-8 !h-7 disabled:opacity-40"
                  disabled={!enabled} onClick={action}>
                  <Icon size={17} />
                </button>
              ))}
              <ViewModeSelector
                viewMode={viewMode}
                diagnosticOverlays={diagnosticOverlays}
                onSelectViewMode={handleSelectViewMode}
                onExitToRestored={handleExitToRestored}
                onToggleNative1x={handleToggleNative1x}
                overlayOpacity={overlayOpacity}
                onOverlayOpacityChange={setOverlayOpacity}
              />

              {(isNarrowDrawerMode ||
                (!dockMetrics.rightExpanded && !dockMetrics.leftExpanded)) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isNarrowDrawerMode) {
                      setMobileDrawerOpen((v) => !v);
                    } else {
                      setDockLayout((prev) => {
                        const rt = prev.zones['right-top'];
                        const rb = prev.zones['right-bottom'];
                        if (rt.panels.length === 0 && rb.panels.length === 0) {
                          return showPanel(prev, 'restoration', 'right-top');
                        }
                        let next = prev;
                        if (rt.panels.length > 0)
                          next = toggleZoneCollapsed(next, 'right-top', false);
                        if (rb.panels.length > 0)
                          next = toggleZoneCollapsed(next, 'right-bottom', false);
                        return next;
                      });
                    }
                    gameAudio.playCrispClick();
                  }}
                  data-studio-tip={t('dock.showDockablePanels')}
                  aria-label={t('dock.showPanelsAria')}
                  className="pr-btn-ghost !h-[26px] !px-2 !text-[11px] border-l border-[var(--border-subtle)] !rounded-none shrink-0">
                  <UiIconSettings size={14} />
                  <span className="hidden sm:inline">{t('dock.panelsBtn')}</span>
                </button>
              )}
            </>
          }
        />
      )}

      {/* ================= REGION 3: DYNAMIC CONTEXTUAL TOOL BAR (30px) ================= */}
      {!cleanCanvasMode && (
        <ContextualToolBar
          activeTool={activeTool}
          viewMode={viewMode}
          isReadOnlyView={isReadOnlyViewMode(viewMode)}
          overlayOpacity={overlayOpacity}
          onOverlayOpacityChange={setOverlayOpacity}
          primaryColor={activeColor}
          secondaryColor={secondaryColor}
          onChangePrimaryColor={setActiveColor}
          onChangeSecondaryColor={setSecondaryColor}
          brushSize={brushSize}
          onBrushSizeChange={(sz) => {
            setBrushSize(sz);
            gameAudio.playCrispClick();
          }}
          symH={symH}
          symV={symV}
          onToggleSymH={() => {
            setSymH((v) => !v);
            gameAudio.playCrispClick();
          }}
          onToggleSymV={() => {
            setSymV((v) => !v);
            gameAudio.playCrispClick();
          }}
          pixelPerfect={pixelPerfect}
          onTogglePixelPerfect={(checked) => {
            setPixelPerfect(checked);
            if (checked) setBrushSize(1);
            gameAudio.playCrispClick();
          }}
          rectFilled={rectFilled}
          onRectFilledChange={(filled) => {
            setRectFilled(filled);
            gameAudio.playCrispClick();
          }}
          fillMode={fillMode}
          onFillModeChange={(mode) => {
            setFillMode(mode);
            gameAudio.playCrispClick();
          }}
          fillContiguous={fillContiguous}
          onFillContiguousChange={(contiguous) => {
            setFillContiguous(contiguous);
            gameAudio.playCrispClick();
          }}
          fillTolerance={fillTolerance}
          onFillToleranceChange={setFillTolerance}
          eyedropperTarget={eyedropperTarget}
          onEyedropperTargetChange={(target) => {
            setEyedropperTarget(target);
            gameAudio.playCrispClick();
          }}
          bgColor={params.bgColor}
          replaceTolerance={replaceTolerance}
          onReplaceToleranceChange={setReplaceTolerance}
          wandTolerance={wandTolerance}
          onWandToleranceChange={setWandTolerance}
          wandContiguous={wandContiguous}
          onWandContiguousChange={(contiguous) => {
            setWandContiguous(contiguous);
            gameAudio.playCrispClick();
          }}
          selectionActive={selectionActive}
          onEraseSelection={handleEraseSelection}
          onInvertSelection={handleInvertSelection}
          onClearSelection={() => {
            setSelectionMask(null);
            gameAudio.playCrispClick();
          }}
          cropTarget={cropTarget}
          onChangeCropTarget={handleChangeCropTarget}
          sourceBuffer={sourceBuffer}
          logicalBuffer={logicalBuffer}
          cropRect={cropRect}
          onCropFieldChange={handleCropFieldChange}
          onCropAutoBounds={handleCropAutoBounds}
          onAddCropRegion={handleAddCropRegion}
          savedCropRegions={savedCropRegions}
          onExtractAllSavedCropRegions={handleExtractAllSavedCropRegions}
          onExtractSingleCrop={handleExtractSingleCrop}
          onApplyActiveCrop={handleApplyActiveCrop}
          onCancelCrop={handleCancelCrop}
          isSourceCropped={isSourceCropped}
          masterSourceBuffer={masterSourceBuffer}
          onRestoreFullOriginal={handleRestoreFullOriginal}
          protectBrushSize={protectBrushSize}
          onProtectBrushSizeChange={(sz) => {
            setProtectBrushSize(sz);
            gameAudio.playCrispClick();
          }}
          protectMode={protectMode}
          onProtectModeChange={(mode) => {
            setProtectMode(mode);
            gameAudio.playCrispClick();
          }}
          onClearProtectMask={() => {
            const empty = new Uint8Array(logicalBuffer.width * logicalBuffer.height);
            if (!masksEqual(protectMask, empty)) {
              setProtectMask(empty);
              pushHistory(t('history.clearMask'), logicalBuffer, empty);
            }
            gameAudio.playCrispClick();
            showToast(t('toast.maskCleared'));
          }}
          bgTolerance={params.bgTolerance}
          onBgToleranceChange={(v) =>
            setParams((prev) => ({...prev, bgTolerance: v}))
          }
          onAutoDetectBgColor={handleAutoDetectBgColor}
          onApplyBackgroundRemoval={handleApplyBackgroundRemoval}
          zoom={zoom}
          onFitView={() => {
            if (viewMode === 'native1x') setViewMode('restored');
            setFitToken((t) => t + 1);
            gameAudio.playCrispClick();
          }}
          onCenterView={handleCenterView}
          onZoom1to1={handleToggleNative1x}
        />
      )}

      {/* ================= MAIN WORKSPACE BODY (TOOL RAIL + 4 DOCK ZONES + PREDOMINANT CANVAS) ================= */}
      <ErrorBoundary onRecoverWorkspace={handleResetWorkspace}>
      <InspectorInteractionProvider showTooltips={preferences.showTooltips}>
        <div
          ref={workspaceBodyRef}
          className="flex-1 min-h-0 min-w-0 w-full flex relative overflow-hidden">
          {/* LEFT VERTICAL TOOL RAIL (40px, workspace-focused with 1-click expand-all toggle) */}
          {!cleanCanvasMode && toolbarVisible && (
            <ToolRail
              activeTool={activeTool}
              onSelectTool={handleSelectRailTool}
              primaryColor={activeColor}
              secondaryColor={secondaryColor}
              onChangePrimaryColor={setActiveColor}
              onChangeSecondaryColor={setSecondaryColor}
              onSwapColors={handleSwapColors}
              onResetColors={handleResetColors}
              workspaceToolFilter={activeWorkspaceDef.toolFilter}
              showAllTools={showAllToolsOverride}
              onToggleShowAllTools={() => {
                setShowAllToolsOverride((v) => !v);
                gameAudio.playCrispClick();
              }}
              showColorSwatches={activeWorkspaceDef.showColorSwatches}
              disableTooltips={isMobile || !preferences.showTooltips}
            />
          )}

          {/* DOCK AREA 1: LEFT-AUX (Optional left dock column to the right of ToolRail) */}
          {!cleanCanvasMode && !isNarrowDrawerMode && dockMetrics.leftVisible && (
            <>
              <DockZone
                zoneId="left-aux"
                zone={dockLayout.zones['left-aux']}
                dockLayout={dockLayout}
                layoutLocked={dockLayout.layoutLocked}
                verticalCollapseRail
                style={{width: `${dockMetrics.leftWidth}px`}}
                className="shrink-0 h-full border-r border-[var(--border-subtle)]"
                dragSession={dockDrag}
                panelBadges={dockPanelBadges}
                onStartTabDrag={handleStartTabDrag}
                onActivatePanel={handleActivatePanelInZone}
                onToggleCollapse={handleToggleZoneCollapsed}
                onCloseZone={handleCloseZone}
                onHidePanel={handleHidePanel}
                onMovePanelToZone={handleMovePanelToZone}
                onToggleLayoutLocked={handleToggleLayoutLocked}
                onResetLayout={handleResetWorkspace}
                renderPanel={renderDockPanel}
              />
              {dockMetrics.leftExpanded && (
                <DockSplitter
                  orientation="vertical"
                  ariaLabel={t('dock.resizeLeftAria')}
                  onResizeStart={() => dockMetrics.leftWidth}
                  onResizeDelta={(startW, dx) => {
                    const nextW = Math.max(
                      DOCK_LIMITS.minSideWidth,
                      Math.min(DOCK_LIMITS.maxSideWidth, Math.round(startW + dx)),
                    );
                    setDockLayout((prev) => ({
                      ...prev,
                      dimensions: {...prev.dimensions, leftWidth: nextW},
                    }));
                  }}
                  onDoubleClickReset={() =>
                    setDockLayout((prev) => ({
                      ...prev,
                      dimensions: {...prev.dimensions, leftWidth: 256},
                    }))
                  }
                />
              )}
            </>
          )}

          {/* CENTER COLUMN: PREDOMINANT CENTRAL CANVAS + DOCK AREA 4 (BOTTOM) */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden bg-[var(--bg-canvas)]">
            {/* PREDOMINANT CENTRAL CANVAS */}
            <div className="flex-1 min-h-0 min-w-0 relative flex flex-col overflow-hidden">
              <StudioCanvas
                sourceBuffer={sourceBuffer}
                logicalBuffer={displayLogicalBuffer}
                modifiedMask={liveModifiedMask}
                suspiciousMask={suspiciousMask}
                diagnosticOverlays={diagnosticOverlays}
                locateTarget={locateTarget}
                spritesheetConfig={spritesheetConfig}
                onToggleSpritesheetCell={handleToggleSpritesheetCell}
                onCloseSpritesheetPreview={() =>
                  setSpritesheetConfig((prev) => ({
                    ...prev,
                    previewEnabled: false,
                  }))
                }
                defects={defects}
                selectedDefectId={selectedDefectId}
                protectMask={protectMask}
                selectionMask={selectionMask}
                viewMode={viewMode}
                backdrop={backdrop}
                customBackdropColor={customBackdropColor}
                checkerSize={checkerSize}
                onBackdropChange={(nextMode) => {
                  setBackdrop(nextMode);
                  gameAudio.playCrispClick();
                }}
                onCustomBackdropColorChange={(hex) => setCustomBackdropColor(hex)}
                onCheckerSizeChange={handleCheckerSizeChange}
                gridConfig={gridConfig}
                onGridConfigChange={handleGridConfigChange}
                showGrid={gridConfig.enabled}
                autoPixelGrid={gridConfig.autoShowAboveZoom}
                onToggleGrid={handleToggleGrid}
                showRulers={showRulers}
                onToggleRulers={handleToggleRulers}
                cleanCanvasMode={cleanCanvasMode}
                onToggleCleanCanvas={handleToggleCleanCanvas}
                tileMode={tileMode}
                onToggleTileMode={() => {
                  setTileMode((prev) => {
                    const next = !prev;
                    if (next && viewMode !== 'restored') setViewMode('restored');
                    showToast(
                      next ? t('toast.tileOnCanvas') : t('toast.tileOff'),
                    );
                    return next;
                  });
                  gameAudio.playCrispClick();
                }}
                showPreview={isNavigatorOpen}
                onTogglePreview={() => handleQuickToggleStatusPanel('navigator')}
                slices={slices}
                gridOffsetX={params.offsetX}
                gridOffsetY={params.offsetY}
                overlayOpacity={overlayOpacity}
                syncCompare={preferences.syncSideBySide}
                activeTool={activeTool}
                brushSize={
                  activeTool === 'protectMask' ? protectBrushSize : brushSize
                }
                pickingBgColor={pickingBgColor}
                onCancelBgPick={() => {
                  setPickingBgColor(false);
                  showToast(t('toast.bgPickCancelled'));
                }}
                onPickBgColorFromCanvas={handlePickBgColorFromCanvas}
                altHeld={altHeld}
                onAltPickColor={(rgba) => handleAltPickColor(rgba)}
                onRightClickErase={(lx, ly) => handleFillAt(lx, ly, true)}
                onCanvasContextMenu={(payload) =>
                  setCanvasContextMenu({
                    x: payload.clientX,
                    y: payload.clientY,
                    lx: payload.lx,
                    ly: payload.ly,
                    rgba: payload.rgba,
                  })
                }
                zoom={zoom}
                panX={panX}
                panY={panY}
                splitPos={splitPos}
                onSplitPosChange={setSplitPos}
                fitToken={fitToken}
                centerToken={centerToken}
                onFitView={() => {
                  setFitToken((t) => t + 1);
                  gameAudio.playCrispClick();
                }}
                onCenterView={handleCenterView}
                onZoomPanChange={(z, px, py) => {
                  setZoom(z);
                  setPanX(px);
                  setPanY(py);
                }}
                onViewportRectChange={setMainCanvasViewportRect}
                onHoverCoord={handleHoverCoord}
                onStrokeStart={handleStrokeStart}
                onStrokeMove={handleStrokeMove}
                onStrokeEnd={handleStrokeEnd}
                onSelectDefect={(def) => {
                  handleLocateDefect(def);
                  focusDockPanel('diagnostics', 'defects');
                }}
                cropTarget={cropTarget}
                cropRect={cropRect}
                savedCropRegions={savedCropRegions}
                isSourceCropped={isSourceCropped}
                masterSourceWidth={masterSourceBuffer?.width}
                masterSourceHeight={masterSourceBuffer?.height}
                onCropRectChange={setCropRect}
                onApplyCrop={handleApplyActiveCrop}
                onAutoBoundsCrop={handleCropAutoBounds}
                onExtractCrop={handleExtractSingleCrop}
                onCancelCrop={handleCancelCrop}
                onRecropFullOriginal={handleRecropFullOriginal}
                onActivateCrop={() => activateCropTool('source')}
                onViewModeChange={handleSelectViewMode}
                onExitInspection={handleExitToRestored}
                spaceHeld={spaceHeld}
              />

              {/* Slim Edge Drop Targets — ONLY shown when user unlocks layout reorganization & drags */}
              {!cleanCanvasMode && !isNarrowDrawerMode && (
                <DockEdgeDropTargets
                  dragSession={dockDrag}
                  layoutLocked={dockLayout.layoutLocked}
                  showLeftEdge={!dockMetrics.leftVisible}
                  showRightTopEdge={!dockMetrics.rightTopVisible}
                  showRightBottomEdge={!dockMetrics.rightBottomVisible}
                  showBottomEdge={!dockMetrics.bottomVisible}
                />
              )}

              {/* Recoverable Error Banner (top-center of canvas) */}
              {recoverableError && (
                <RecoverableErrorBanner
                  error={recoverableError}
                  onDismiss={() => setRecoverableError(null)}
                />
              )}

              {/* Live Cancellable Task Progress Overlay (zero layout shift) */}
              {activeTask && (
                <TaskProgressBar
                  task={activeTask}
                  onCancel={handleCancelActiveTask}
                />
              )}

              {/* Opaque Toast Notification */}
              {toast && !recoverableError && (
                <div className="pr-popover pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-2 max-w-[90%] truncate">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-[var(--accent)] shrink-0" />
                  <span className="truncate">{toast}</span>
                </div>
              )}
            </div>

            {/* DOCK AREA 4: BOTTOM (Horizontal dock zone below central canvas) */}
            {!cleanCanvasMode && !isNarrowDrawerMode && dockMetrics.bottomVisible && (
              <>
                {dockMetrics.bottomExpanded && (
                  <DockSplitter
                    orientation="horizontal"
                    ariaLabel={t('dock.resizeBottomAria')}
                    onResizeStart={() => dockMetrics.bottomHeight}
                    onResizeDelta={(startH, dy) => {
                      const nextH = Math.max(
                        DOCK_LIMITS.minBottomHeight,
                        Math.min(DOCK_LIMITS.maxBottomHeight, Math.round(startH - dy)),
                      );
                      setDockLayout((prev) => ({
                        ...prev,
                        dimensions: {...prev.dimensions, bottomHeight: nextH},
                      }));
                    }}
                    onDoubleClickReset={() =>
                      setDockLayout((prev) => ({
                        ...prev,
                        dimensions: {...prev.dimensions, bottomHeight: 176},
                      }))
                    }
                  />
                )}
                <DockZone
                  zoneId="bottom"
                  zone={dockLayout.zones.bottom}
                  dockLayout={dockLayout}
                  layoutLocked={dockLayout.layoutLocked}
                  style={{height: `${dockMetrics.bottomHeight}px`}}
                  className="w-full shrink-0 border-t border-[var(--border-subtle)]"
                  dragSession={dockDrag}
                  panelBadges={dockPanelBadges}
                  onStartTabDrag={handleStartTabDrag}
                  onActivatePanel={handleActivatePanelInZone}
                  onToggleCollapse={handleToggleZoneCollapsed}
                  onCloseZone={handleCloseZone}
                  onHidePanel={handleHidePanel}
                  onMovePanelToZone={handleMovePanelToZone}
                  onToggleLayoutLocked={handleToggleLayoutLocked}
                  onResetLayout={handleResetWorkspace}
                  renderPanel={renderDockPanel}
                />
              </>
            )}
          </div>

          {/* DOCK AREAS 2 & 3: RIGHT COLUMN (right-top + horizontal splitter + right-bottom) */}
          {!cleanCanvasMode && !isNarrowDrawerMode && dockMetrics.rightVisible && (
            <>
              {dockMetrics.rightExpanded && (
                <DockSplitter
                  orientation="vertical"
                  ariaLabel={t('dock.resizeRightAria')}
                  onResizeStart={() => dockMetrics.rightWidth}
                  onResizeDelta={(startW, dx) => {
                    const nextW = Math.max(
                      DOCK_LIMITS.minSideWidth,
                      Math.min(DOCK_LIMITS.maxSideWidth, Math.round(startW - dx)),
                    );
                    setDockLayout((prev) => ({
                      ...prev,
                      dimensions: {...prev.dimensions, rightWidth: nextW},
                    }));
                  }}
                  onDoubleClickReset={() =>
                    setDockLayout((prev) => ({
                      ...prev,
                      dimensions: {
                        ...prev.dimensions,
                        rightWidth: createWorkspaceDefaultLayout(
                          activeWorkspace,
                          window.innerHeight,
                          window.innerWidth,
                        ).dimensions.rightWidth,
                      },
                    }))
                  }
                />
              )}

              {dockMetrics.rightExpanded ? (
                <div
                  style={{width: `${dockMetrics.rightWidth}px`}}
                  className="shrink-0 h-full flex flex-col min-h-0 border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden">
                  {dockMetrics.rightTopVisible && (
                    <DockZone
                      zoneId="right-top"
                      zone={dockLayout.zones['right-top']}
                      dockLayout={dockLayout}
                      layoutLocked={dockLayout.layoutLocked}
                      className={
                        dockMetrics.rightTopExpanded
                          ? 'w-full flex-1 min-h-0 overflow-hidden'
                          : 'w-full shrink-0 border-b border-[var(--border-subtle)]'
                      }
                      dragSession={dockDrag}
                      panelBadges={dockPanelBadges}
                      onStartTabDrag={handleStartTabDrag}
                      onActivatePanel={handleActivatePanelInZone}
                      onToggleCollapse={handleToggleZoneCollapsed}
                      onHidePanel={handleHidePanel}
                      onMovePanelToZone={handleMovePanelToZone}
                      onToggleLayoutLocked={handleToggleLayoutLocked}
                      onResetLayout={handleResetWorkspace}
                      renderPanel={renderDockPanel}
                    />
                  )}

                  {dockMetrics.rightTopExpanded && dockMetrics.rightBottomExpanded && (
                    <DockSplitter
                      orientation="horizontal"
                      ariaLabel={t('dock.resizeRightSplitAria')}
                      onResizeStart={() => dockMetrics.rightBottomHeight}
                      onResizeDelta={(startBottomH, dy) => {
                        const availH = Math.max(290, workspaceSize.h - 5);
                        const minBottom = Math.min(
                          DOCK_LIMITS.minRightPaneHeight,
                          Math.floor(availH * 0.42),
                        );
                        const maxBottom = Math.max(
                          minBottom,
                          Math.min(DOCK_LIMITS.maxBottomHeight, availH - 150),
                        );
                        const nextBottomH = Math.max(
                          minBottom,
                          Math.min(maxBottom, Math.round(startBottomH - dy)),
                        );
                        setDockLayout((prev) => ({
                          ...prev,
                          dimensions: {
                            ...prev.dimensions,
                            rightBottomHeight: nextBottomH,
                            rightTopRatio: (availH - nextBottomH) / availH,
                          },
                        }));
                      }}
                      onDoubleClickReset={() =>
                        setDockLayout((prev) => ({
                          ...prev,
                          dimensions: {
                            ...prev.dimensions,
                            rightBottomHeight: 200,
                            rightTopRatio: 0.68,
                          },
                        }))
                      }
                    />
                  )}

                  {dockMetrics.rightBottomVisible && (
                    <DockZone
                      zoneId="right-bottom"
                      zone={dockLayout.zones['right-bottom']}
                      dockLayout={dockLayout}
                      layoutLocked={dockLayout.layoutLocked}
                      style={
                        dockMetrics.rightTopExpanded && dockMetrics.rightBottomExpanded
                          ? {height: `${dockMetrics.rightBottomHeight}px`}
                          : undefined
                      }
                      className={
                        dockMetrics.rightTopExpanded && dockMetrics.rightBottomExpanded
                          ? 'w-full shrink-0 min-h-[160px] overflow-hidden border-t border-[var(--border-subtle)]'
                          : dockMetrics.rightBottomExpanded
                            ? 'w-full flex-1 min-h-0 overflow-hidden'
                            : 'w-full shrink-0 border-t border-[var(--border-subtle)]'
                      }
                      dragSession={dockDrag}
                      panelBadges={dockPanelBadges}
                      onStartTabDrag={handleStartTabDrag}
                      onActivatePanel={handleActivatePanelInZone}
                      onToggleCollapse={handleToggleZoneCollapsed}
                      onHidePanel={handleHidePanel}
                      onMovePanelToZone={handleMovePanelToZone}
                      onToggleLayoutLocked={handleToggleLayoutLocked}
                      onResetLayout={handleResetWorkspace}
                      renderPanel={renderDockPanel}
                    />
                  )}
                </div>
              ) : (
                /* Sleek 24px vertical collapsed rail when ALL right zones are collapsed */
                <div
                  data-dock-drop-zone="right-top"
                  className="w-[24px] min-w-[24px] max-w-[24px] h-full shrink-0 flex flex-col items-center bg-[var(--bg-base)] border-l border-[var(--border-subtle)] select-none overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setDockLayout((prev) => {
                        let next = prev;
                        if (next.zones['right-top'].panels.length > 0) {
                          next = toggleZoneCollapsed(next, 'right-top', false);
                        }
                        if (next.zones['right-bottom'].panels.length > 0) {
                          next = toggleZoneCollapsed(next, 'right-bottom', false);
                        }
                        return next;
                      });
                      gameAudio.playCrispClick();
                    }}
                    data-studio-tip={t('dock.expandRightPanels')}
                    aria-label={t('dock.expandRightPanelsAria')}
                    className="w-full h-[24px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] border-b border-[var(--border-subtle)] cursor-pointer shrink-0">
                    <UiIconChevronLeft size={13} />
                  </button>
                  <div className="flex-1 min-h-0 flex flex-col items-center gap-1 py-1.5 overflow-y-auto studio-scrollbar-none">
                    {(
                      [
                        ['right-top', dockLayout.zones['right-top'].panels],
                        ['right-bottom', dockLayout.zones['right-bottom'].panels],
                      ] as Array<[DockZoneId, DockPanelId[]]>
                    ).map(([zid, panels]) =>
                      panels.map((pid) => {
                        const pLabel = getDockPanelLabel(pid, locale);
                        return (
                          <button
                            key={pid}
                            type="button"
                            data-dock-tab={pid}
                            data-dock-zone={zid}
                            onClick={() => handleActivatePanelInZone(zid, pid)}
                            data-studio-tip={t('dock.expandPanel', {label: pLabel})}
                            style={{writingMode: 'vertical-rl'}}
                            className="px-0.5 py-2 rounded-[3px] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] cursor-pointer transition-colors whitespace-nowrap">
                            {pLabel}
                          </button>
                        );
                      }),
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* NARROW / MOBILE DRAWER MODE (<900px) */}
          {!cleanCanvasMode && isNarrowDrawerMode && mobileDrawerOpen && (
            <div
              style={{boxShadow: TOKENS.shadowFloating}}
              className="absolute inset-y-0 right-0 z-30 w-[86vw] max-w-[310px] flex flex-col bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] overflow-hidden">
              <div className="h-[28px] flex items-center justify-between gap-1 px-2 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
                <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                  {getDockPanelLabel(mobileDrawerPanel, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label={t('dock.closePanelAria')}
                  className="pr-btn-ghost !h-[22px] !w-[22px] !p-0">
                  <UiIconClose size={14} />
                </button>
              </div>
              <div className="flex items-center gap-0.5 px-1 py-1 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] overflow-x-auto touch-auto studio-scrollbar-none shrink-0">
                {ALL_DOCK_PANEL_IDS.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setMobileDrawerPanel(pid)}
                    className={`pr-btn-ghost !h-[22px] !px-2 !text-[11px] shrink-0 ${
                      mobileDrawerPanel === pid ? 'pr-btn-active' : ''
                    }`}>
                    {getDockPanelShortLabel(pid, locale)}
                  </button>
                ))}
              </div>
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {renderDockPanel(mobileDrawerPanel, 'right-top')}
              </div>
            </div>
          )}
        </div>
      </InspectorInteractionProvider>
      </ErrorBoundary>

      {/* Main Canvas Right-Click Context Menu */}
      {canvasContextMenu && (
        <StudioContextMenu
          x={canvasContextMenu.x}
          y={canvasContextMenu.y}
          ariaLabel={t('canvas.contextMenuAria')}
          items={canvasContextMenuItems}
          onClose={() => setCanvasContextMenu(null)}
        />
      )}

      {/* Command Palette (Ctrl+K) */}
      {commandPaletteOpen && (
        <CommandPalette
          commands={studioCommands}
          shortcutOverrides={shortcutOverrides}
          recentCommandIds={recentCommandIds}
          onExecuteCommand={executeRegisteredCommand}
          onClose={() => setCommandPaletteOpen(false)}
        />
      )}

      {/* Professional Export Dialog (Ctrl+E) */}
      {exportDialogOpen && (
        <ExportDialog
          documentName={activeDocumentName}
          logicalBuffer={displayLogicalBuffer}
          sourceBuffer={sourceBuffer}
          palette={palette}
          slices={slices}
          backdrop={backdrop}
          customBackdropColor={customBackdropColor}
          checkerSize={checkerSize}
          onExportSuccess={(msg, markSaved) => {
            if (markSaved) markActiveDocSaved();
            showToast(msg);
          }}
          onClose={() => setExportDialogOpen(false)}
        />
      )}

      {/* Pointer-Event Floating Drag Ghost */}
      <DockDragPreviewGhost dragSession={dockDrag} />

      {/* ================= REGION 8: FIXED BOTTOM STATUS BAR (Strictly 26px, Calm & Zero-Jitter) ================= */}
      {!cleanCanvasMode && (
      <div
        role="status"
        aria-live="off"
        className="hidden sm:flex h-[26px] min-h-[26px] max-h-[26px] w-full shrink-0 items-center justify-between flex-nowrap overflow-hidden whitespace-nowrap gap-2 px-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] font-mono tabular-nums text-[11px] leading-none text-[var(--text-secondary)] z-30">
        {/* Left: Single Clean "Paneles" Popover + Minimal Monospace Document Telemetry */}
        <div className="flex items-center flex-nowrap gap-2.5 min-w-0 overflow-hidden">
          <div
            ref={panelRecoveryRef}
            className="inline-flex items-center shrink-0 pr-2 border-r border-[var(--border-subtle)]">
            <button
              ref={panelRecoveryBtnRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={panelRecoveryOpen}
              onClick={() => {
                const r = panelRecoveryBtnRef.current?.getBoundingClientRect();
                if (r) {
                  const frame = getStudioFrameRect();
                  setPanelRecoveryPos({
                    left: Math.max(
                      frame.left + 4,
                      Math.min(frame.right - 252, r.left),
                    ),
                    bottom: Math.max(
                      window.innerHeight - frame.bottom + 30,
                      window.innerHeight - r.top + 6,
                    ),
                  });
                }
                setPanelRecoveryOpen((v) => !v);
                gameAudio.playCrispClick();
              }}
              data-studio-tip={t('status.panelsTip')}
              className={`h-[18px] px-2 rounded-[3px] border text-[11px] font-sans font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                panelRecoveryOpen
                  ? 'bg-[var(--accent-muted)] border-[var(--accent)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}>
              <span>{t('status.panels')}</span>
              {panelRecoveryOpen ? (
                <UiIconChevronDown size={11} className="text-[var(--text-secondary)]" />
              ) : (
                <UiIconChevronUp size={11} className="text-[var(--text-secondary)]" />
              )}
            </button>

            {panelRecoveryOpen && (
              <div
                role="dialog"
                aria-label={t('status.panelsDialogAria')}
                style={{
                  left: `${panelRecoveryPos.left}px`,
                  bottom: `${panelRecoveryPos.bottom}px`,
                }}
                className="pr-popover fixed z-[70] w-[248px] p-1.5 space-y-1 font-sans text-left bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between px-1.5 py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {t('status.panelsHeading')}
                  </span>
                </div>
                <div className="space-y-0.5 max-h-[300px] overflow-y-auto">
                  {(
                    [
                      'restoration',
                      'properties',
                      'palettes',
                      'diagnostics',
                      'export',
                      'navigator',
                      'history',
                      'spritesheets',
                      'batch',
                    ] as DockPanelId[]
                  ).map((pid) => {
                    const hidden = isPanelHidden(dockLayout, pid);
                    const zoneId = ALL_DOCK_ZONE_IDS.find((z) =>
                      dockLayout.zones[z].panels.includes(pid),
                    );
                    const isCollapsed =
                      zoneId !== undefined && dockLayout.zones[zoneId].collapsed;
                    const isVisible = !hidden && !isCollapsed;

                    return (
                      <button
                        key={pid}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={isVisible}
                        onClick={() => {
                          if (isVisible) {
                            handleHidePanel(pid);
                          } else {
                            focusDockPanel(pid);
                          }
                        }}
                        className="w-full h-[26px] px-2 rounded-[3px] flex items-center justify-between gap-2 text-left text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-control)] bg-transparent border-0 cursor-pointer transition-colors">
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className={`w-[14px] h-[14px] rounded-[2px] border inline-flex items-center justify-center shrink-0 transition-colors ${
                              isVisible
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[#131518]'
                                : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-transparent'
                            }`}>
                            <UiIconCheck size={11} />
                          </span>
                          <span className="truncate font-medium">
                            {getDockPanelLabel(pid, locale)}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-secondary)] shrink-0">
                          {isVisible
                            ? zoneId === 'bottom'
                              ? t('status.zoneBottom')
                              : zoneId === 'left-aux'
                                ? t('status.zoneLeft')
                                : t('status.zoneOpen')
                            : t('status.zoneHidden')}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => {
                      setPanelRecoveryOpen(false);
                      handleResetWorkspace();
                    }}
                    className="pr-btn pr-btn-sm w-full !text-[11px]">
                    {t('status.resetWorkspace')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <span className="whitespace-nowrap shrink-0 hidden md:inline">
            {t('status.orig')}{' '}
            <strong className="text-[var(--text-primary)] font-medium">
              {sourceBuffer.width}×{sourceBuffer.height}
            </strong>
          </span>
          <span className="whitespace-nowrap shrink-0">
            1:1{' '}
            <strong className="text-[var(--text-primary)] font-semibold">
              {logicalBuffer.width}×{logicalBuffer.height}
            </strong>
          </span>
          <span className="whitespace-nowrap shrink-0 hidden md:inline">
            {t('status.palette')}{' '}
            <strong className="text-[var(--text-primary)] font-medium">
              {palette.length}
            </strong>
          </span>
        </div>

        {/* Right: Permanently Mounted Fixed-Width Readout Slots + Compact EN/ES Toggle (0px jitter) */}
        <div className="flex items-center flex-nowrap gap-2.5 shrink-0">
          <StatusBarCursorReadout store={cursorReadoutStore} />

          <span className="inline-flex items-center justify-end gap-1 w-[74px] pl-2.5 border-l border-[var(--border-subtle)] shrink-0 whitespace-nowrap">
            <span className="text-[var(--text-secondary)]">{t('status.zoom')}</span>
            <strong className="text-[var(--text-primary)] font-medium w-[38px] text-right">
              {Math.round((viewMode === 'native1x' ? 1 : zoom) * 100)}%
            </strong>
          </span>

          <div className="pl-2 border-l border-[var(--border-subtle)] inline-flex items-center shrink-0">
            <button
              type="button"
              onClick={() =>
                handleSwitchLocale(
                  locale === 'en'
                    ? 'es'
                    : locale === 'es'
                      ? 'zh-CN'
                      : locale === 'zh-CN'
                        ? 'ja'
                        : locale === 'ja'
                          ? 'ru'
                          : locale === 'ru'
                            ? 'ko'
                            : locale === 'ko'
                              ? 'de'
                              : 'en',
                )
              }
              data-studio-tip={t('lang.statusTooltip')}
              aria-label={t('lang.statusTooltip')}
              className="w-[28px] h-[18px] rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] hover:border-[var(--border-strong)] font-mono text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center justify-center leading-none cursor-pointer transition-colors shrink-0">
              {locale.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
      )}

      {/* ================= ZERO-FRICTION IMPORT CROP MODAL ================= */}
      {pendingImport && (
        <ImportCropModal
          buffer={pendingImport.buffer}
          fileName={pendingImport.displayLabel}
          backdrop={backdrop}
          customBackdropColor={customBackdropColor}
          showOnImport={showImportCropPref}
          onToggleShowOnImport={handleToggleShowImportCropPref}
          onConfirmCrop={handleConfirmImportCrop}
          onUseFullImage={handleUseFullImport}
          onCancel={handleCancelImportCrop}
        />
      )}

      {/* ================= DESKTOP MENU BAR MODALS ================= */}
      {activeModal === 'saveAs' && (
        <SaveAsModal
          currentName={activeDocumentName}
          onConfirm={(fileName) => {
            setActiveModal(null);
            handleSaveProjectFile(fileName);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'preferences' && (
        <PreferencesModal
          preferences={preferences}
          onChange={handleUpdatePreferences}
          onResetDefaults={() => {
            handleUpdatePreferences({...DEFAULT_PREFERENCES});
            gameAudio.playConfirmSelect();
            showToast(t('toast.prefsReset'));
          }}
          onResetAppearance={handleResetAppearance}
          commands={studioCommands}
          shortcutOverrides={shortcutOverrides}
          onSetShortcutOverride={handleSetShortcutOverride}
          onResetSingleShortcut={handleResetSingleShortcut}
          onResetAllShortcuts={handleResetAllShortcuts}
          initialTab={preferencesInitialTab}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'resize' && (
        <ResizeImageModal
          currentW={logicalBuffer.width}
          currentH={logicalBuffer.height}
          sourceW={sourceBuffer.width}
          sourceH={sourceBuffer.height}
          onApply={handleApplyResizeModal}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'canvasSize' && (
        <CanvasSizeModal
          currentW={logicalBuffer.width}
          currentH={logicalBuffer.height}
          onApply={handleApplyCanvasSizeModal}
          onQuickPreset={(preset) => {
            setActiveModal(null);
            if (preset === 'trim') {
              handleTrimWithMargin(0);
            } else {
              handleTransformCanvas(preset);
            }
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'docs' && (
        <DocumentationModal onClose={() => setActiveModal(null)} />
      )}

      {activeModal === 'about' && (
        <AboutModal
          docName={activeDocumentName}
          sourceW={sourceBuffer.width}
          sourceH={sourceBuffer.height}
          logicalW={logicalBuffer.width}
          logicalH={logicalBuffer.height}
          paletteCount={palette.length}
          confidence={analysis ? analysis.bestHypothesis.confidence : null}
          openDocsCount={openDocuments.length}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* ================= UNSAVED CHANGES CLOSE CONFIRMATION MODAL ================= */}
      {pendingCloseQueue.length > 0 && (() => {
        const closingId = pendingCloseQueue[0];
        const closingDoc = openDocuments.find((d) => d.id === closingId);
        if (!closingDoc) return null;
        const opCount = Math.max(
          1,
          closingDoc.id === activeDocId
            ? Math.max(0, historyUi.index) + (historyUi.hasPending ? 1 : 0)
            : Math.max(0, closingDoc.history.index),
        );
        return (
          <UnsavedChangesModal
            documentName={closingDoc.name}
            operationCount={opCount}
            extraDirtyCount={Math.max(0, pendingCloseQueue.length - 1)}
            onSaveAndClose={() => {
              saveDocumentById(closingDoc.id);
              setPendingCloseQueue((prev) => prev.slice(1));
              closeDocumentImmediately(closingDoc.id);
            }}
            onDiscardAndClose={() => {
              setPendingCloseQueue((prev) => prev.slice(1));
              closeDocumentImmediately(closingDoc.id);
            }}
            onCancel={() => {
              setPendingCloseQueue([]);
              gameAudio.playCrispClick();
            }}
          />
        );
      })()}

      {/* ================= START SCREEN (Sober Desktop Entry · Short-Landscape Safe) ================= */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="welcome">
            <div className="welcome-bar">
              <h1>Pixel<span>Restore</span></h1>
              <div
                role="radiogroup"
                aria-label={t('lang.label')}
                data-testid="welcome-language-switcher"
                className="inline-flex items-center gap-1.5 shrink-0">
                <UiIconGlobe
                  size={13}
                  className="text-[var(--text-secondary)] shrink-0"
                />
                <div className="pr-segment !p-[1px]">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'en'}
                    onClick={() => handleSwitchLocale('en')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'en' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.english')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'es'}
                    onClick={() => handleSwitchLocale('es')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'es' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.spanish')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'zh-CN'}
                    onClick={() => handleSwitchLocale('zh-CN')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'zh-CN' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.chinese')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'ja'}
                    onClick={() => handleSwitchLocale('ja')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'ja' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.japanese')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'ru'}
                    onClick={() => handleSwitchLocale('ru')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'ru' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.russian')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'ko'}
                    onClick={() => handleSwitchLocale('ko')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'ko' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.korean')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={locale === 'de'}
                    onClick={() => handleSwitchLocale('de')}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      locale === 'de' ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('lang.german')}
                  </button>
                </div>
              </div>
            </div>

            <WelcomeLandscape />
            <div className="welcome-main">
              <section className="welcome-actions">
                <h2>{t('app.files')}</h2>
                <button autoFocus onClick={() => fileInputRef.current?.click()}>
                  <UiIconImage size={17} />{t('app.importImage')}
                </button>
                <button onClick={() => projectInputRef.current?.click()}>
                  <UiIconUpload size={17} />{t('inspector.openProject')}
                </button>
                <button onClick={initGame} data-testid="start-button">
                  <UiIconArrowRight size={17} />{t('app.openStudio')}
                </button>
                <button
                  onClick={() => {
                    setPreferencesInitialTab('appearance');
                    setActiveModal('preferences');
                  }}
                  data-testid="welcome-preferences-button">
                  <UiIconSettings size={17} />{t('prefs.title')}
                </button>
                <h2>{t('app.examples')}</h2>
                <div className="welcome-examples">
                  {SAMPLE_SPRITES.map(({id}) => (
                    <button key={id} data-studio-tip={translateSampleLabel(id, locale)}
                      onClick={() => {
                        loadSampleSprite(id);
                        initGame();
                      }}>
                      <img src={ASSETS_MANIFEST[id]} alt={translateSampleLabel(id, locale)} />
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <div className="welcome-recent-bar">
                  <h2>{t('app.recentImages')}</h2>
                  {recentImages.length > 0 && (
                    <button className="welcome-toggle" aria-pressed={recentGrid}
                      onClick={() => setRecentGrid(!recentGrid)}
                      aria-label={t('app.thumbnailView')}
                      data-studio-tip={t('app.thumbnailView')}>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                        {recentGrid
                          ? <path d="M1 2h14v2H1zm0 5h14v2H1zm0 5h14v2H1z" />
                          : <path d="M1 1h6v6H1zm8 0h6v6H9zM1 9h6v6H1zm8 0h6v6H9z" />}
                      </svg>
                    </button>
                  )}
                </div>
                {recentImages.length ? (
                  <div className={recentGrid ? 'welcome-list welcome-grid' : 'welcome-list'}>
                    {recentImages.map((file) => (
                      <button key={file.id} onClick={() => {
                        initGame();
                        void handleOpenRecentFile(file);
                      }}>
                        <img src={file.dataUrl} alt="" />
                        <span data-studio-tip={file.name}>{file.name}</span>
                        <small>{file.width} × {file.height}</small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button className="welcome-drop" onClick={() => fileInputRef.current?.click()}>
                    <UiIconUpload size={22} />
                    {t('app.dropFile')}
                    <small>PNG · JPG · WebP · GIF · BMP · .pxr.json</small>
                  </button>
                )}
              </section>
            </div>
            <footer>
              <button onClick={() => setIsHowToPlayOpen(true)}>
                <UiIconHelp size={15} />{t('app.shortcutsAndGuide')}
              </button>
              <a className="welcome-github" href="https://github.com/Tolgrim-arch/PixelRestore" target="_blank"
                rel="noopener noreferrer">
                <svg aria-hidden="true" width="19" height="19" viewBox="0 0 16 16" fill="currentColor">
                  <path fillRule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.42 7.42 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
                </svg>
                GitHub
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"
                  fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M3 13 13 3M5 3h8v8" />
                </svg>
              </a>
            </footer>
          </div>
        </MenuOverlay>
      )}

      {/* ================= GAME MENU / PAUSE OVERLAY (Unified Flat Desktop Chrome) ================= */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="pr-popover w-full max-w-md max-h-[calc(100%-16px)] overflow-y-auto flex flex-col overflow-hidden">
            <div className="h-[36px] min-h-[36px] px-4 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                {t('app.studioMenu')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  gameAudio.playCrispClick();
                }}
                aria-label={t('app.closeStudioMenu')}
                className="pr-btn-ghost !w-[24px] !h-[24px] !p-0">
                <UiIconClose size={14} />
              </button>
            </div>

            <div className="p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 [@media(max-height:450px)]:gap-1.5">
              <button
                autoFocus
                onClick={() => {
                  setIsGameMenuOpen(false);
                  gameAudio.playCrispClick();
                }}
                style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                className="pr-btn-primary w-full !h-auto min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 !text-[13px] !text-[#131518] font-semibold">
                <UiIconPlay size={16} className="!text-[#131518] shrink-0" />
                <span
                  style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                  className="!text-[#131518] font-semibold">
                  {t('app.resumeStudio')}
                </span>
              </button>

              <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                <button
                  onClick={() => {
                    const newMuted = gameAudio.toggleMute();
                    setSfxMuted(newMuted);
                  }}
                  className="pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium">
                  {sfxMuted ? <UiIconVolumeOff size={15} /> : <UiIconVolumeOn size={15} />}
                  <span>SFX: {sfxMuted ? 'Off' : 'On'}</span>
                </button>

                <button
                  onClick={() => setIsMusicMuted((m) => !m)}
                  className="pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium">
                  {isMusicMuted ? <UiIconVolumeOff size={15} /> : <UiIconVolumeOn size={15} />}
                  <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
                </button>

                <button
                  onClick={() => {
                    setAssistOn((a) => !a);
                    gameAudio.playCrispClick();
                  }}
                  className={`pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium ${
                    assistOn ? 'pr-btn-active' : ''
                  }`}>
                  <ToolIconProtectMask size={15} />
                  <span>Assist: {assistOn ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHelpModalTab('shortcuts');
                    setIsHowToPlayOpen(true);
                    gameAudio.playCrispClick();
                  }}
                  className="pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium">
                  <UiIconHelp size={15} />
                  <span>{t('app.shortcutsAndGuide')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsGameMenuOpen(false);
                    handleResetWorkspace();
                    startRun(gameStateRef.current.level, levelStartScoreRef.current);
                  }}
                  className="pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium">
                  <UiIconReset size={15} />
                  <span>{t('app.resetView')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsGameMenuOpen(false);
                    setIsHowToPlayOpen(false);
                    setGameState((prev) => ({...prev, status: 'START'}));
                  }}
                  className="pr-btn !h-auto min-h-[48px] px-3 py-2 !text-[12px] font-medium">
                  <UiIconHome size={15} />
                  <span>{t('app.home')}</span>
                </button>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================= KEYBOARD SHORTCUTS & QUICK GUIDE MODAL (Unified 36px/16px/44px Chrome) ================= */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={55}>
          <div className="pr-popover w-full max-w-[520px] max-h-[calc(100%-16px)] flex flex-col overflow-hidden">
            {/* Unified 36px Flat Header */}
            <div className="h-[36px] min-h-[36px] px-4 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                {t('shortcuts.modalTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setIsHowToPlayOpen(false)}
                aria-label={t('dialog.close')}
                className="pr-btn-ghost !w-[24px] !h-[24px] !p-0 shrink-0">
                <UiIconClose size={14} />
              </button>
            </div>

            {/* Scrollable Flat Body (16px padding) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 [@media(max-height:450px)]:p-3 space-y-3 [@media(max-height:450px)]:space-y-2">
              <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[4px] bg-[var(--bg-base)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setHelpModalTab('shortcuts')}
                  className={`pr-tab !h-[26px] ${
                    helpModalTab === 'shortcuts' ? 'pr-tab-active' : ''
                  }`}>
                  {t('shortcuts.tabShortcuts')}
                </button>
                <button
                  type="button"
                  onClick={() => setHelpModalTab('guide')}
                  className={`pr-tab !h-[26px] ${
                    helpModalTab === 'guide' ? 'pr-tab-active' : ''
                  }`}>
                  {t('shortcuts.tabGuide')}
                </button>
              </div>

              {helpModalTab === 'shortcuts' ? (
                <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-[11px]">
                  {keyboardShortcuts.map((sc) => (
                    <div
                      key={sc.keys}
                      className="flex items-center justify-between gap-3 py-1.5">
                      <span className="text-[var(--text-primary)] text-left truncate">
                        {sc.action}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0 text-right">
                        {sc.keys}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3 text-[12px] text-[var(--text-secondary)] leading-relaxed text-left">
                  <div className="space-y-1.5">
                    <p>
                      <strong className="text-[var(--text-primary)]">
                        {t('shortcuts.guide1Title')}
                      </strong>{' '}
                      {t('shortcuts.guide1Body')}
                    </p>
                    <p>
                      <strong className="text-[var(--text-primary)]">
                        {t('shortcuts.guide2Title')}
                      </strong>{' '}
                      {t('shortcuts.guide2Body')}
                    </p>
                    <p>
                      <strong className="text-[var(--text-primary)]">
                        {t('shortcuts.guide3Title')}
                      </strong>{' '}
                      {t('shortcuts.guide3Body')}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2.5 border-t border-[var(--border-subtle)]">
                    <div className="pr-subtitle">{t('shortcuts.openSampleTab')}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SAMPLE_SPRITES.map((sp) => {
                        const sLabel = translateSampleLabel(sp.id, locale);
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => {
                              loadSampleSprite(sp.id);
                              setIsHowToPlayOpen(false);
                              setIsGameMenuOpen(false);
                              if (gameStateRef.current.status === 'START') initGame();
                              showToast(t('toast.sampleOpened', {name: sLabel}));
                            }}
                            className="pr-btn truncate">
                            <span className="truncate">{sLabel}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pr-subtitle pt-1">
                      {t('shortcuts.projectSection')}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          fileInputRef.current?.click();
                          setIsHowToPlayOpen(false);
                          setIsGameMenuOpen(false);
                        }}
                        className="pr-btn">
                        <UiIconUpload size={14} />
                        <span>{t('shortcuts.openPxr')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveProjectFile();
                          setIsHowToPlayOpen(false);
                        }}
                        className="pr-btn">
                        <UiIconDownload size={14} />
                        <span>{t('shortcuts.save')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleResetWorkspace();
                          setIsHowToPlayOpen(false);
                          setIsGameMenuOpen(false);
                        }}
                        className="pr-btn">
                        <UiIconReset size={14} />
                        <span>{t('shortcuts.reset')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Unified 44px Flat Footer */}
            <div className="min-h-[44px] px-4 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsHowToPlayOpen(false);
                  setPreferencesInitialTab('shortcuts');
                  setActiveModal('preferences');
                  gameAudio.playCrispClick();
                }}
                className="pr-btn">
                {t('shortcuts.customizeBtn')}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setIsHowToPlayOpen(false)}
                className="pr-btn-primary text-[#131518] font-semibold">
                {t('dialog.close')}
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* Template compatibility overlays */}
      {gameState.status === 'PAUSED' && (
        <Overlay
          title={t('app.paused')}
          description={t('app.pausedDesc')}
          actionLabel={t('app.resume')}
          onAction={() => setGameState((prev) => ({...prev, status: 'PLAYING'}))}
          icon={<UiIconPlay size={18} />}
          tone="neutral"
        />
      )}
      {gameState.status === 'GAME_OVER' && (
        <Overlay
          title={t('app.sessionEnded')}
          description={t('app.sessionEndedDesc')}
          actionLabel={t('app.restart')}
          onAction={initGame}
          icon={<UiIconReset size={18} />}
          tone="danger"
        />
      )}
      {gameState.status === 'VICTORY' && (
        <Overlay
          title={t('app.projectComplete')}
          description={t('app.projectCompleteDesc')}
          actionLabel={t('app.newSession')}
          onAction={resetGame}
          icon={<UiIconReset size={18} />}
          tone="victory"
        />
      )}
      </ErrorBoundary>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <PixelRestoreStudio />
    </I18nProvider>
  );
}
