import {CheckerSize, PixelGridConfig} from '../components/StudioUI';
import {HslAdjustments, PaletteSortMode} from '../engine/finishing';
import {HistoryManager} from '../engine/history';
import {
  AnalysisReport,
  BackdropMode,
  CropRegion,
  CropTarget,
  DetectedDefect,
  DiagnosticOverlayState,
  ImageMetadata,
  PaletteEntry,
  PipelineParams,
  PixelBuffer,
  Rect,
  RestorationMetrics,
  SpriteSlice,
  SpritesheetGridConfig,
  ViewMode,
} from '../engine/types';
import {DocumentSourceKind} from '../services/documentNaming';

/**
 * PixelRestore — Tipos de documento aislado por pestaña.
 * Cada documento posee sus propios buffers por referencia inmutable,
 * historial independiente, configuración de restauración, máscaras,
 * recortes, sprites extraídos y estado exacto de vista/cámara.
 */

export interface DocumentViewState {
  viewMode: ViewMode;
  zoom: number;
  panX: number;
  panY: number;
  splitPos: number;
  overlayOpacity: number;
  tileMode: boolean;
  showRulers: boolean;
  gridConfig: PixelGridConfig;
  backdrop: BackdropMode;
  customBackdropColor: string;
  checkerSize: CheckerSize;
  hasFittedOnce: boolean;
}

export interface StudioDocument {
  /** Identificador interno único — NUNCA se muestra en la interfaz */
  id: string;
  /** Nombre legible y editable mostrado en pestañas, menús y exportaciones */
  name: string;
  /** Nombre técnico/archivo de origen para el tooltip informativo */
  sourceFileName?: string;
  sourceKind: DocumentSourceKind;
  format: string;
  sampleId: string | null;

  /** Estado de guardado y punto de historial sincronizado */
  dirty: boolean;
  savedHistoryIndex: number;

  /** Referencias inmutables a buffers de imagen (cero copias redundantes) */
  metadata: ImageMetadata;
  /** Referencia inmutable al original sin recortar */
  masterOriginalImage: PixelBuffer;
  masterMetadata: ImageMetadata;
  /** Apunta exactamente a masterOriginalImage cuando no hay recorte */
  sourceImage: PixelBuffer;
  /** Buffer lógico actual 1:1 */
  restoredImage: PixelBuffer;

  /** Análisis, configuración del pipeline, resultados, paleta y defectos */
  analysis: AnalysisReport | null;
  config: PipelineParams;
  restorationReport: RestorationMetrics | null;
  palette: PaletteEntry[];
  defects: DetectedDefect[];
  selectedDefectId: string | null;

  /** Máscaras, recorte y ajustes de acabado aislados por documento */
  modifiedMask: Uint8Array | null;
  protectionMask: Uint8Array;
  selectionMask: Uint8Array | null;
  cropRect: Rect | null;
  cropTarget: CropTarget;
  savedCropRegions: CropRegion[];
  lockAspectRatio: boolean;
  lockedAspectRatio: number;
  activeCuratedPaletteId: string | null;
  hslAdj: HslAdjustments;

  /** Orden personalizado de paleta y modo de ordenación por documento */
  paletteSortMode: PaletteSortMode;
  customPaletteOrder: string[];

  /** Capas visuales de diagnóstico aisladas por documento */
  diagnosticOverlays: DiagnosticOverlayState;

  /** Configuración de división y vista previa de spritesheet por documento */
  spritesheetConfig: SpritesheetGridConfig;

  /** Sprites extraídos / cola de lote pertenecientes estrictamente a este documento */
  sprites: SpriteSlice[];

  /** Estado exacto de vista y cámara del documento */
  viewState: DocumentViewState;

  /** Historial independiente por documento */
  history: HistoryManager;

  lastActiveAt: number;
}
