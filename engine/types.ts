/**
 * PixelRestore — Tipos estrictos del núcleo de procesamiento gráfico.
 */

export type RGBA = [number, number, number, number];
export type OKLab = [number, number, number];

export interface PixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ImageMetadata {
  name: string;
  format: string;
  width: number;
  height: number;
  uniqueColors: number;
  hasTransparency: boolean;
  partialAlphaCount: number;
  fileSize: number;
}

export interface GridHypothesis {
  id: string;
  logicalW: number;
  logicalH: number;
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
  confidence: number; // 0..100
  method: string;
  nonInteger: boolean;
}

export interface AnalysisReport {
  hypotheses: GridHypothesis[];
  bestHypothesis: GridHypothesis;
  jpegBlockScore: number; // 0..100
  interpolationScore: number; // 0..100
  ditherScore: number; // 0..100
  partialAlphaRatio: number; // 0..1
  nonIntegerScale: boolean;
  uniqueColors: number;
  edgeSharpness: number; // 0..100
  dominantColors: RGBA[];
  summaryTags: string[];
}

export type SamplingMethod =
  | 'center'
  | 'nearest'
  | 'dominant'
  | 'median'
  | 'centerWeighted'
  | 'paletteVote'
  | 'edgeAdaptive'
  | 'smartHybrid';

export type QuantMethod =
  | 'none'
  | 'medianCut'
  | 'kmeansOklab'
  | 'octree'
  | 'perceptual'
  | 'adaptive';

export type DitherMode =
  | 'none'
  | 'preserve'
  | 'cleanAccidental'
  | 'reconstruct'
  | 'floydSteinberg'
  | 'bayer2'
  | 'bayer4'
  | 'bayer8'
  | 'atkinson'
  | 'ordered'
  | 'adaptive';

export type ProfileId =
  | 'conservative'
  | 'balanced'
  | 'aggressive'
  | 'bilinearRecovery'
  | 'jpegRecovery'
  | 'aiCleanup'
  | 'spritesheetRecovery'
  | 'palettePreservation';

export type PipelineStepId =
  | 'alphaPreClean'
  | 'bgRemoval'
  | 'gridReconstruct'
  | 'interpolationRecover'
  | 'jpegDenoise'
  | 'aiClusterNormalize'
  | 'paletteQuantize'
  | 'ditherProcess'
  | 'outlineRepair'
  | 'artifactRepair'
  | 'haloDecontaminate'
  | 'alphaThreshold';

export interface PipelineStepConfig {
  id: PipelineStepId;
  label: string;
  enabled: boolean;
}

export interface PaletteEntry {
  rgba: RGBA;
  hex: string;
  count: number;
  locked: boolean;
  role: 'dominant' | 'secondary' | 'accent' | 'interpolated';
}

export type DefectKind =
  | 'isolated'
  | 'halo'
  | 'brokenOutline'
  | 'partialAlpha'
  | 'jpegNoise';

export interface DetectedDefect {
  id: string;
  x: number;
  y: number;
  kind: DefectKind;
  severity: number; // 0..1
  confidence?: number; // 0..100 estimated heuristic confidence
  reason?: string;
  originalRGBA: RGBA;
  suggestedRGBA: RGBA;
  status: 'pending' | 'accepted' | 'ignored';
}

export interface DiagnosticOverlayState {
  showSuspicious: boolean;
  showDetectedDefects: boolean;
  showModifiedPixels: boolean;
  hiddenCategories: DefectKind[];
}

export type SpritesheetSliceMode = 'grid' | 'cellSize';

export interface SpritesheetGridConfig {
  mode: SpritesheetSliceMode;
  cols: number;
  rows: number;
  marginX: number;
  marginY: number;
  spacingX: number;
  spacingY: number;
  cellW: number;
  cellH: number;
  offsetX: number;
  offsetY: number;
  previewEnabled: boolean;
  excludedCells: number[];
}

export type BgRemovalMode = 'borderContiguous' | 'contiguous' | 'global';

export interface PipelineParams {
  profile: ProfileId;
  steps: PipelineStepConfig[];
  // Grid & sampling
  logicalW: number;
  logicalH: number;
  offsetX: number;
  offsetY: number;
  samplingMethod: SamplingMethod;
  alphaIsolation: boolean;
  // Interpolation removal
  interpStrength: number; // 0..100
  interpTolerance: number; // 0..100
  interpProtectDetails: boolean;
  interpProtectOutlines: boolean;
  interpProtectArtAA: boolean;
  // Palette & quantization
  quantMethod: QuantMethod;
  targetColors: number;
  preserveRareColors: boolean;
  mergeNearDuplicateThreshold: number; // OKLab deltaE * 100
  lockedColors: string[]; // hex
  // Dithering
  ditherMode: DitherMode;
  ditherStrength: number; // 0..100
  ditherDensity: number; // 0..100
  // Artifacts & AI cleanup
  artifactSensitivity: number; // 0..100
  protect1pxDetails: boolean;
  aiCleanupStrength: number; // 0..100
  // Background & transparency
  bgRemovalEnabled: boolean;
  bgColor: RGBA | null;
  bgContiguous: boolean;
  bgMode?: BgRemovalMode;
  bgTolerance: number; // 0..100
  bgProtectInterior: boolean;
  haloDecontaminate: number; // 0..100
  alphaThreshold: number; // 0..255
}

export interface RestorationMetrics {
  sourceW: number;
  sourceH: number;
  logicalW: number;
  logicalH: number;
  colorsBefore: number;
  colorsAfter: number;
  pixelsModified: number;
  modifiedPercent: number;
  defectsFound: number;
  defectsRepaired: number;
  confidence: number;
  elapsedMs: number;
}

export interface RestorationResult {
  buffer: PixelBuffer;
  palette: PaletteEntry[];
  defects: DetectedDefect[];
  metrics: RestorationMetrics;
  modifiedMask: Uint8Array;
}

export type ViewMode =
  | 'restored'
  | 'original'
  | 'sideBySide'
  | 'slider'
  | 'overlay'
  | 'diffMap'
  | 'defectMap'
  | 'modifiedMap'
  | 'gridOverlay'
  | 'paletteView'
  | 'native1x';

export type BackdropMode = 'checkerDark' | 'checkerLight' | 'black' | 'white' | 'custom';

export type EditorTool =
  | 'pencil'
  | 'eraser'
  | 'eyedropper'
  | 'fill'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'selectRect'
  | 'selectColor'
  | 'wand'
  | 'move'
  | 'replaceColor'
  | 'crop'
  | 'bgPick'
  | 'protectMask';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CropTarget = 'source' | 'logical';

export interface CropRegion {
  id: string;
  label: string;
  rect: Rect;
  target: CropTarget;
}

export type SpriteSliceStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'error'
  | 'idle'
  | 'done';

export interface SpriteSlice {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  source: PixelBuffer;
  restored?: PixelBuffer;
  restoredDimensions?: {width: number; height: number};
  status: SpriteSliceStatus;
  errorMessage?: string;
  selected?: boolean;
}

export interface ValidationTestResult {
  id: string;
  name: string;
  degradation: string;
  expectedDim: string;
  detectedDim: string;
  dimExact: boolean;
  pixelAccuracy: number; // 0..100
  meanDeltaE: number; // OKLab deltaE * 100
  silhouetteScore: number; // 0..100
  alphaScore: number; // 0..100
  paletteScore: number; // 0..100
  artificialColorsRemoved: number;
  elapsedMs: number;
}

export type HistoryCategory =
  | 'init'
  | 'restore'
  | 'draw'
  | 'color'
  | 'transform'
  | 'crop'
  | 'repair';

export type FinishOperation =
  | {kind: 'palette'; colors: string[]}
  | {kind: 'pixels'; width: number; height: number; changes: Uint32Array}
  | {kind: 'hsl'; adjustment: import('./finishing').HslAdjustments}
  | {kind: 'outline'; options: import('./finishing').AutoOutlineOptions};

export interface HistorySnapshot {
  finishes?: readonly FinishOperation[];
  id?: string;
  label: string;
  category?: HistoryCategory;
  detail?: string;
  buffer: PixelBuffer;
  protectMask: Uint8Array;
  selectionMask: Uint8Array | null;
  params: PipelineParams;
  defects: DetectedDefect[];
  modifiedMask: Uint8Array | null;
  activeCuratedPaletteId: string | null;
  sourceBuffer?: PixelBuffer;
  metadata?: ImageMetadata;
  analysis?: AnalysisReport | null;
  timestamp: number;
}

export interface ProjectFile {
  finishes?: readonly FinishOperation[];
  activeCuratedPaletteId?: string | null;
  version: string;
  name: string;
  sourceBase64: string;
  logicalBase64: string;
  logicalW: number;
  logicalH: number;
  params: PipelineParams;
  lockedColors: string[];
  savedAt: string;
}
