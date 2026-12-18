import {cloneBuffer} from './color';
import {
  DetectedDefect,
  HistoryCategory,
  HistorySnapshot,
  PipelineParams,
  PixelBuffer,
} from './types';

/**
 * PixelRestore — Gestor de Historial Atómico y Eficiente en Memoria (HistoryManager).
 * - Cada documento posee su propia instancia independiente.
 * - Clona únicamente el buffer lógico pequeño y las máscaras/parámetros.
 * - Comparte `sourceBuffer` por referencia inmutable (NUNCA duplica originales multi-MB en cada trazo).
 * - Rastrea el punto de guardado (`savedHistoryIndex`) para estado `dirty` preciso.
 */

export const DOCUMENT_HISTORY_LIMIT = 80;

export interface HistorySummary {
  id: string;
  label: string;
  category: HistoryCategory;
  detail?: string;
  width: number;
  height: number;
  timestamp: number;
}

let historyEntrySeq = 1;
function nextHistoryEntryId(): string {
  historyEntrySeq += 1;
  return `hist_${Date.now().toString(36)}_${historyEntrySeq}`;
}

/** Infiere la categoría visual a partir de la etiqueta cuando no se especifica explícitamente */
export function inferHistoryCategory(label: string): HistoryCategory {
  const lower = label.toLowerCase();
  if (
    lower.includes('imagen original') ||
    lower.startsWith('original') ||
    lower.includes('proyecto cargado') ||
    lower.includes('duplicado')
  ) {
    return 'init';
  }
  if (
    lower.includes('recorte') ||
    lower.includes('recortar') ||
    lower.includes('re-recortar') ||
    lower.includes('restaurar original')
  ) {
    return 'crop';
  }
  if (
    lower.includes('lápiz') ||
    lower.includes('borrador') ||
    lower.includes('cubeta') ||
    lower.includes('relleno') ||
    lower.includes('línea') ||
    lower.includes('rectángulo') ||
    lower.includes('elipse') ||
    lower.includes('máscara') ||
    lower.includes('pegar') ||
    lower.includes('cortar') ||
    lower.includes('eliminar selección') ||
    lower.includes('mover selección')
  ) {
    return 'draw';
  }
  if (
    lower.includes('voltear') ||
    lower.includes('rotar') ||
    lower.includes('centrar') ||
    lower.includes('cuadrado') ||
    lower.includes('potencia de 2') ||
    lower.includes('desplazar') ||
    lower.includes('redimensionar') ||
    lower.includes('lienzo')
  ) {
    return 'transform';
  }
  if (
    lower.includes('defecto') ||
    lower.includes('isla') ||
    lower.includes('halo') ||
    lower.includes('contorno') ||
    lower.includes('fondo') ||
    lower.includes('umbral alfa') ||
    lower.includes('ia cleanup')
  ) {
    return 'repair';
  }
  if (
    lower.includes('paleta') ||
    lower.includes('color') ||
    lower.includes('hsl') ||
    lower.includes('dither') ||
    lower.includes('cuantización') ||
    lower.includes('fusión') ||
    lower.includes('reemplazar') ||
    lower.includes('bloquear') ||
    lower.includes('desbloquear')
  ) {
    return 'color';
  }
  return 'restore';
}

/** Comprueba igualdad exacta píxel a píxel entre dos PixelBuffer */
export function buffersEqual(a: PixelBuffer | null, b: PixelBuffer | null): boolean {
  if (a === b && a !== null) return true;
  if (!a || !b) return false;
  if (a.width !== b.width || a.height !== b.height) return false;
  const da = a.data;
  const db = b.data;
  if (da.length !== db.length) return false;
  for (let i = 0; i < da.length; i++) {
    if (da[i] !== db[i]) return false;
  }
  return true;
}

/** Comprueba igualdad exacta entre dos máscaras binarias */
export function masksEqual(a: Uint8Array | null, b: Uint8Array | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** Clonación profunda de PipelineParams */
export function cloneParams(p: PipelineParams): PipelineParams {
  return {
    ...p,
    steps: p.steps.map((s) => ({...s})),
    lockedColors: [...p.lockedColors],
    bgColor: p.bgColor ? [p.bgColor[0], p.bgColor[1], p.bgColor[2], p.bgColor[3]] : null,
  };
}

/** Clonación profunda de la lista de defectos */
export function cloneDefects(defects: DetectedDefect[]): DetectedDefect[] {
  return defects.map((d) => ({
    ...d,
    originalRGBA: [d.originalRGBA[0], d.originalRGBA[1], d.originalRGBA[2], d.originalRGBA[3]],
    suggestedRGBA: [
      d.suggestedRGBA[0],
      d.suggestedRGBA[1],
      d.suggestedRGBA[2],
      d.suggestedRGBA[3],
    ],
  }));
}

/**
 * Clonación eficiente de un HistorySnapshot:
 * Clona el buffer lógico pequeño y las máscaras, mientras preserva `sourceBuffer`
 * por referencia inmutable para evitar duplicar imágenes originales de alta resolución.
 */
export function cloneSnapshot(snap: HistorySnapshot): HistorySnapshot {
  return {
    id: snap.id ?? nextHistoryEntryId(),
    label: snap.label,
    category: snap.category ?? inferHistoryCategory(snap.label),
    detail: snap.detail,
    buffer: cloneBuffer(snap.buffer),
    finishes: snap.finishes,
    protectMask: new Uint8Array(snap.protectMask),
    selectionMask: snap.selectionMask ? new Uint8Array(snap.selectionMask) : null,
    params: cloneParams(snap.params),
    defects: cloneDefects(snap.defects),
    modifiedMask: snap.modifiedMask ? new Uint8Array(snap.modifiedMask) : null,
    activeCuratedPaletteId: snap.activeCuratedPaletteId,
    // Immutable reference sharing — NEVER deep-copy high-res source images on every stroke!
    sourceBuffer: snap.sourceBuffer,
    metadata: snap.metadata ? {...snap.metadata} : undefined,
    analysis: snap.analysis,
    timestamp: snap.timestamp,
  };
}

/**
 * Describe con precisión en español qué parámetro del pipeline cambió
 * e indica si conviene consolidar cambios continuos (sliders) mediante debounce.
 */
export function describeParamsDiff(
  prev: PipelineParams,
  next: PipelineParams,
): {label: string; debounce: boolean; key: string; category: HistoryCategory; detail?: string} {
  if (prev.logicalW !== next.logicalW || prev.logicalH !== next.logicalH) {
    return {
      label: `Ajuste de resolución lógica (${next.logicalW}×${next.logicalH})`,
      debounce: false,
      key: 'resolution',
      category: 'restore',
      detail: `${next.logicalW}×${next.logicalH}`,
    };
  }
  if (prev.offsetX !== next.offsetX || prev.offsetY !== next.offsetY) {
    return {
      label: `Alineación subpíxel (${next.offsetX.toFixed(1)}, ${next.offsetY.toFixed(1)})`,
      debounce: true,
      key: 'offset',
      category: 'restore',
      detail: `${next.offsetX.toFixed(1)}, ${next.offsetY.toFixed(1)}`,
    };
  }
  if (prev.samplingMethod !== next.samplingMethod) {
    return {
      label: `Muestreo: ${next.samplingMethod}`,
      debounce: false,
      key: 'sampling',
      category: 'restore',
    };
  }
  if (prev.alphaIsolation !== next.alphaIsolation) {
    return {
      label: 'Aislamiento alfa',
      debounce: false,
      key: 'alphaIsolation',
      category: 'repair',
    };
  }
  if (prev.interpStrength !== next.interpStrength) {
    return {
      label: `Anti-interpolación (${next.interpStrength}%)`,
      debounce: true,
      key: 'interpStrength',
      category: 'restore',
      detail: `${next.interpStrength}%`,
    };
  }
  if (prev.interpTolerance !== next.interpTolerance) {
    return {
      label: `Tolerancia interpolación (${next.interpTolerance}%)`,
      debounce: true,
      key: 'interpTolerance',
      category: 'restore',
      detail: `${next.interpTolerance}%`,
    };
  }
  if (
    prev.interpProtectDetails !== next.interpProtectDetails ||
    prev.interpProtectOutlines !== next.interpProtectOutlines ||
    prev.interpProtectArtAA !== next.interpProtectArtAA
  ) {
    return {
      label: 'Protección anti-interpolación',
      debounce: false,
      key: 'interpProtect',
      category: 'restore',
    };
  }
  if (prev.quantMethod !== next.quantMethod) {
    return {
      label: `Cuantización: ${next.quantMethod}`,
      debounce: false,
      key: 'quantMethod',
      category: 'color',
    };
  }
  if (prev.targetColors !== next.targetColors) {
    return {
      label: `Paleta objetivo (${next.targetColors} col.)`,
      debounce: true,
      key: 'targetColors',
      category: 'color',
      detail: `${next.targetColors} col.`,
    };
  }
  if (prev.mergeNearDuplicateThreshold !== next.mergeNearDuplicateThreshold) {
    return {
      label: `Fusión casi duplicados (ΔE ${next.mergeNearDuplicateThreshold})`,
      debounce: true,
      key: 'mergeDup',
      category: 'color',
      detail: `ΔE ${next.mergeNearDuplicateThreshold}`,
    };
  }
  if (prev.preserveRareColors !== next.preserveRareColors) {
    return {
      label: 'Conservar colores raros',
      debounce: false,
      key: 'rareColors',
      category: 'color',
    };
  }
  if (
    prev.lockedColors.length !== next.lockedColors.length ||
    prev.lockedColors.some((c, i) => c !== next.lockedColors[i])
  ) {
    return {
      label: 'Colores bloqueados',
      debounce: false,
      key: 'lockedColors',
      category: 'color',
      detail: `${next.lockedColors.length} bloq.`,
    };
  }
  if (prev.ditherMode !== next.ditherMode) {
    return {
      label: `Dithering: ${next.ditherMode}`,
      debounce: false,
      key: 'ditherMode',
      category: 'color',
    };
  }
  if (prev.ditherStrength !== next.ditherStrength || prev.ditherDensity !== next.ditherDensity) {
    return {
      label: `Ajuste de dithering (${next.ditherStrength}%)`,
      debounce: true,
      key: 'ditherParams',
      category: 'color',
      detail: `${next.ditherStrength}%`,
    };
  }
  if (prev.artifactSensitivity !== next.artifactSensitivity) {
    return {
      label: `Sensibilidad de defectos (${next.artifactSensitivity}%)`,
      debounce: true,
      key: 'artifactSens',
      category: 'repair',
      detail: `${next.artifactSensitivity}%`,
    };
  }
  if (prev.aiCleanupStrength !== next.aiCleanupStrength) {
    return {
      label: `Normalización IA (${next.aiCleanupStrength}%)`,
      debounce: true,
      key: 'aiCleanup',
      category: 'repair',
      detail: `${next.aiCleanupStrength}%`,
    };
  }
  if (prev.protect1pxDetails !== next.protect1pxDetails) {
    return {
      label: 'Protección detalles 1px',
      debounce: false,
      key: 'protect1px',
      category: 'repair',
    };
  }
  if (prev.bgRemovalEnabled !== next.bgRemovalEnabled) {
    return {
      label: next.bgRemovalEnabled ? 'Activar borrado de fondo' : 'Desactivar borrado de fondo',
      debounce: false,
      key: 'bgEnabled',
      category: 'repair',
    };
  }
  if (prev.bgTolerance !== next.bgTolerance) {
    return {
      label: `Tolerancia de fondo (${next.bgTolerance}%)`,
      debounce: true,
      key: 'bgTolerance',
      category: 'repair',
      detail: `${next.bgTolerance}%`,
    };
  }
  if (prev.haloDecontaminate !== next.haloDecontaminate) {
    return {
      label: `Descontaminación de halos (${next.haloDecontaminate}%)`,
      debounce: true,
      key: 'haloDecontam',
      category: 'repair',
      detail: `${next.haloDecontaminate}%`,
    };
  }
  if (prev.alphaThreshold !== next.alphaThreshold) {
    return {
      label: `Umbral alfa (${next.alphaThreshold})`,
      debounce: true,
      key: 'alphaThresh',
      category: 'repair',
      detail: `α${next.alphaThreshold}`,
    };
  }
  if (prev.steps !== next.steps) {
    return {
      label: 'Etapas del pipeline',
      debounce: false,
      key: 'steps',
      category: 'restore',
    };
  }
  return {
    label: 'Ajuste de parámetros',
    debounce: true,
    key: 'params',
    category: 'restore',
  };
}

export class HistoryManager {
  private entries: HistorySnapshot[] = [];
  private cursor = -1;
  private savedIndex = 0;
  private readonly maxEntries: number;

  constructor(maxEntries = DOCUMENT_HISTORY_LIMIT) {
    this.maxEntries = Math.max(20, Math.min(120, maxEntries));
  }

  /** Resuelve la última referencia inmutable de sourceBuffer hasta un índice dado */
  private findLatestSourceRef(upToIdx: number): PixelBuffer | undefined {
    for (let i = Math.min(upToIdx, this.entries.length - 1); i >= 0; i--) {
      if (this.entries[i].sourceBuffer) {
        return this.entries[i].sourceBuffer;
      }
    }
    return undefined;
  }

  /** Reinicia la pila con una instantánea base (solo al cargar/importar un documento nuevo) */
  reset(initial: HistorySnapshot): void {
    const cloned = cloneSnapshot(initial);
    this.entries = [cloned];
    this.cursor = 0;
    this.savedIndex = 0;
  }

  /** Añade una entrada atómica truncando cualquier rama futura de Rehacer */
  push(entry: HistorySnapshot): void {
    const cloned = cloneSnapshot(entry);
    const previous = this.entries[this.cursor];
    // A direct edit only owns the pixels it changed. Pipeline snapshots already
    // carry their complete effect list, including an explicit empty list.
    if (previous && !entry.finishes && !entry.sourceBuffer) {
      const before = previous.buffer;
      const after = entry.buffer;
      const finishes = previous.finishes ?? [];
      cloned.finishes = finishes;
      if (before.width === after.width && before.height === after.height) {
        const a = new Uint32Array(before.data.buffer, before.data.byteOffset, before.width * before.height);
        const b = new Uint32Array(after.data.buffer, after.data.byteOffset, after.width * after.height);
        const changes: number[] = [];
        for (let i = 0; i < b.length; i++) {
          if (a[i] !== b[i]) changes.push(i, b[i]);
        }
        if (changes.length) cloned.finishes = [...finishes, {
          kind: 'pixels', width: after.width, height: after.height,
          changes: Uint32Array.from(changes),
        }];
      }
    }
    if (this.cursor < this.entries.length - 1) {
      this.entries = this.entries.slice(0, this.cursor + 1);
      if (this.savedIndex > this.cursor) {
        this.savedIndex = -1;
      }
    }

    // Deduplicate unchanged immutable sourceBuffer references so brush strokes store zero source refs
    if (cloned.sourceBuffer) {
      const latestSrc = this.findLatestSourceRef(this.entries.length - 1);
      if (latestSrc && latestSrc === cloned.sourceBuffer) {
        cloned.sourceBuffer = undefined;
      }
    }

    this.entries.push(cloned);
    if (this.entries.length > this.maxEntries) {
      const overflow = this.entries.length - this.maxEntries;
      const evicted = this.entries.splice(0, overflow);
      if (this.savedIndex >= 0) {
        this.savedIndex -= overflow;
        if (this.savedIndex < 0) this.savedIndex = -1;
      }
      if (this.entries.length > 0 && !this.entries[0].sourceBuffer) {
        for (let i = evicted.length - 1; i >= 0; i--) {
          if (evicted[i].sourceBuffer) {
            this.entries[0].sourceBuffer = evicted[i].sourceBuffer;
            if (!this.entries[0].metadata && evicted[i].metadata) {
              this.entries[0].metadata = evicted[i].metadata;
            }
            if (
              this.entries[0].analysis === undefined &&
              evicted[i].analysis !== undefined
            ) {
              this.entries[0].analysis = evicted[i].analysis;
            }
            break;
          }
        }
      }
    }
    this.cursor = this.entries.length - 1;
  }

  /** Marca el paso actual como guardado/exportado (dirty -> false) */
  markSaved(): void {
    this.savedIndex = this.cursor;
  }

  /** Marca el documento como no guardado (p. ej. al duplicar una pestaña) */
  markUnsaved(): void {
    this.savedIndex = -1;
  }

  /** Resuelve el sourceBuffer/metadata/analysis efectivo por referencia inmutable */
  private withResolvedSource(targetIdx: number): HistorySnapshot {
    const snap = cloneSnapshot(this.entries[targetIdx]);
    if (!snap.sourceBuffer) {
      for (let i = targetIdx - 1; i >= 0; i--) {
        const prev = this.entries[i];
        if (prev.sourceBuffer) {
          snap.sourceBuffer = prev.sourceBuffer;
          if (!snap.metadata && prev.metadata) snap.metadata = {...prev.metadata};
          if (snap.analysis === undefined && prev.analysis !== undefined) {
            snap.analysis = prev.analysis;
          }
          break;
        }
      }
    }
    return snap;
  }

  /** Retrocede un paso y devuelve una copia fresca e inmutable + la etiqueta deshecha */
  undo(): {snapshot: HistorySnapshot; undoneLabel: string} | null {
    if (!this.canUndo) return null;
    const undoneLabel = this.entries[this.cursor]?.label ?? 'Cambio';
    this.cursor -= 1;
    return {
      snapshot: this.withResolvedSource(this.cursor),
      undoneLabel,
    };
  }

  /** Avanza un paso y devuelve una copia fresca e inmutable + la etiqueta rehecha */
  redo(): {snapshot: HistorySnapshot; redoneLabel: string} | null {
    if (!this.canRedo) return null;
    this.cursor += 1;
    const entry = this.entries[this.cursor];
    return {
      snapshot: this.withResolvedSource(this.cursor),
      redoneLabel: entry.label,
    };
  }

  /** Salta directamente a un índice del historial y devuelve una copia fresca */
  jumpTo(targetIdx: number): HistorySnapshot | null {
    if (targetIdx < 0 || targetIdx >= this.entries.length) return null;
    this.cursor = targetIdx;
    return this.withResolvedSource(this.cursor);
  }

  getCurrentFinishes() {
    return this.entries[this.cursor]?.finishes ?? [];
  }

  getCurrent(): HistorySnapshot | null {
    if (this.cursor < 0 || this.cursor >= this.entries.length) return null;
    return this.withResolvedSource(this.cursor);
  }

  /** Crea un HistoryManager independiente para un documento duplicado sin clonar toda la historia previa */
  cloneForDuplicate(label = 'Documento duplicado'): HistoryManager {
    const next = new HistoryManager(this.maxEntries);
    const cur = this.getCurrent();
    if (cur) {
      next.reset({
        ...cur,
        id: nextHistoryEntryId(),
        label,
        category: 'init',
        detail: `${cur.buffer.width}×${cur.buffer.height}`,
        timestamp: Date.now(),
      });
      next.markUnsaved();
    }
    return next;
  }

  /** Libera inmediatamente todas las referencias de memoria al cerrar un documento */
  dispose(): void {
    this.entries.length = 0;
    this.cursor = -1;
    this.savedIndex = -1;
  }

  get canUndo(): boolean {
    return this.cursor > 0;
  }

  get canRedo(): boolean {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  }

  get index(): number {
    return this.cursor;
  }

  get savedHistoryIndex(): number {
    return this.savedIndex;
  }

  get isDirty(): boolean {
    return this.cursor !== this.savedIndex;
  }

  get length(): number {
    return this.entries.length;
  }

  /** Resumen ligero para el panel Historial sin exponer buffers */
  getSummaries(): HistorySummary[] {
    return this.entries.map((e, idx) => ({
      id: e.id ?? `entry_${idx}_${e.timestamp}`,
      label: e.label,
      category: e.category ?? inferHistoryCategory(e.label),
      detail: e.detail,
      width: e.buffer.width,
      height: e.buffer.height,
      timestamp: e.timestamp,
    }));
  }
}
