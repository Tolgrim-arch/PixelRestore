import {CheckerSize, PixelGridConfig} from '../components/StudioUI';
import {cloneBuffer} from '../engine/color';
import {cloneDefects, cloneParams, HistoryManager} from '../engine/history';
import {BackdropMode, ViewMode} from '../engine/types';
import {translate} from '../i18n';
import {formatDuplicateDocumentName} from '../services/documentNaming';
import {DocumentViewState, StudioDocument} from './documentTypes';

/**
 * PixelRestore — Utilidades puras de ciclo de vida y memoria para documentos.
 * Garantiza aislamiento total entre pestañas y liberación explícita de buffers al cerrar.
 */

let docCounter = 1;

export function createDocumentId(): string {
  docCounter += 1;
  return `doc_${Date.now().toString(36)}_${docCounter}`;
}

export function createDefaultDocumentViewState(opts: {
  viewMode?: ViewMode;
  backdrop: BackdropMode;
  customBackdropColor: string;
  checkerSize: CheckerSize;
  showRulers: boolean;
  gridConfig: PixelGridConfig;
}): DocumentViewState {
  return {
    viewMode: opts.viewMode ?? 'slider',
    zoom: 8,
    panX: 0,
    panY: 0,
    splitPos: 0.5,
    overlayOpacity: 0.5,
    tileMode: false,
    showRulers: opts.showRulers,
    gridConfig: {...opts.gridConfig},
    backdrop: opts.backdrop,
    customBackdropColor: opts.customBackdropColor,
    checkerSize: opts.checkerSize,
    hasFittedOnce: false,
  };
}

export function cloneDocumentViewState(vs: DocumentViewState): DocumentViewState {
  return {
    ...vs,
    gridConfig: {...vs.gridConfig},
  };
}

export function computeDocumentDirty(
  history: HistoryManager,
  hasPendingParam = false,
): boolean {
  return hasPendingParam || history.isDirty;
}

/**
 * Duplica un documento compartiendo las referencias inmutables de las imágenes originales
 * de alta resolución (cero duplicación de RAM) y clonando solo el buffer lógico pequeño,
 * máscaras, parámetros y vista.
 */
export function duplicateDocument(
  sourceDoc: StudioDocument,
  existingNames: string[],
): StudioDocument {
  const newName = formatDuplicateDocumentName(sourceDoc.name, existingNames);
  const dupHistory = sourceDoc.history.cloneForDuplicate(
    translate('history.duplicatedFrom', {name: sourceDoc.name}),
  );

  return {
    id: createDocumentId(),
    name: newName,
    sourceFileName: sourceDoc.sourceFileName ?? sourceDoc.metadata.name,
    sourceKind: sourceDoc.sourceKind,
    format: sourceDoc.format,
    sampleId: null, // Independent copy — never collides with sample lookup
    dirty: true, // Unsaved duplicate starts marked as modified until saved
    savedHistoryIndex: -1,
    metadata: {...sourceDoc.metadata, name: newName},
    // Share immutable high-res source references — ZERO duplicate memory!
    masterOriginalImage: sourceDoc.masterOriginalImage,
    masterMetadata: {...sourceDoc.masterMetadata},
    sourceImage: sourceDoc.sourceImage,
    // Clone only the small logical edit buffer & masks
    restoredImage: cloneBuffer(sourceDoc.restoredImage),
    analysis: sourceDoc.analysis,
    config: cloneParams(sourceDoc.config),
    restorationReport: sourceDoc.restorationReport
      ? {...sourceDoc.restorationReport}
      : null,
    palette: sourceDoc.palette.map((p) => ({
      ...p,
      rgba: [p.rgba[0], p.rgba[1], p.rgba[2], p.rgba[3]],
    })),
    defects: cloneDefects(sourceDoc.defects),
    selectedDefectId: sourceDoc.selectedDefectId,
    modifiedMask: sourceDoc.modifiedMask ? new Uint8Array(sourceDoc.modifiedMask) : null,
    protectionMask: new Uint8Array(sourceDoc.protectionMask),
    selectionMask: sourceDoc.selectionMask ? new Uint8Array(sourceDoc.selectionMask) : null,
    cropRect: sourceDoc.cropRect ? {...sourceDoc.cropRect} : null,
    cropTarget: sourceDoc.cropTarget,
    savedCropRegions: sourceDoc.savedCropRegions.map((r) => ({
      ...r,
      rect: {...r.rect},
    })),
    lockAspectRatio: sourceDoc.lockAspectRatio,
    lockedAspectRatio: sourceDoc.lockedAspectRatio,
    activeCuratedPaletteId: sourceDoc.activeCuratedPaletteId,
    hslAdj: {...sourceDoc.hslAdj},
    paletteSortMode: sourceDoc.paletteSortMode,
    customPaletteOrder: [...sourceDoc.customPaletteOrder],
    diagnosticOverlays: {
      ...sourceDoc.diagnosticOverlays,
      hiddenCategories: [...sourceDoc.diagnosticOverlays.hiddenCategories],
    },
    spritesheetConfig: {
      ...sourceDoc.spritesheetConfig,
      excludedCells: [...sourceDoc.spritesheetConfig.excludedCells],
    },
    sprites: sourceDoc.sprites.map((sl) => ({
      ...sl,
      restored: sl.restored ? cloneBuffer(sl.restored) : undefined,
      restoredDimensions: sl.restoredDimensions
        ? {...sl.restoredDimensions}
        : undefined,
    })),
    viewState: cloneDocumentViewState(sourceDoc.viewState),
    history: dupHistory,
    lastActiveAt: Date.now(),
  };
}

/**
 * Reordena pestañas de documentos de forma inmutable.
 */
export function reorderDocuments(
  docs: StudioDocument[],
  fromIndex: number,
  toIndex: number,
): StudioDocument[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= docs.length ||
    toIndex < 0 ||
    toIndex >= docs.length
  ) {
    return docs;
  }
  const next = [...docs];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Libera inmediatamente historial y colecciones asociadas al cerrar un documento.
 */
export function disposeDocument(doc: StudioDocument): void {
  doc.history.dispose();
  doc.sprites.length = 0;
  doc.defects.length = 0;
  doc.palette.length = 0;
  doc.savedCropRegions.length = 0;
  doc.selectionMask = null;
  doc.modifiedMask = null;
}
