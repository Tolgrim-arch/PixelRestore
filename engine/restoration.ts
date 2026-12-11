import {
  clampByte,
  cloneBuffer,
  countUniqueColors,
  createBuffer,
  deltaEOklab,
  hexToRgba,
  oklabToRgb,
  rgbaToHex,
  rgbDeltaE,
  rgbToOklab,
  testCollinearIntermediate,
} from './color';
import {
  AnalysisReport,
  BgRemovalMode,
  DetectedDefect,
  DitherMode,
  OKLab,
  PaletteEntry,
  PipelineParams,
  PipelineStepConfig,
  PixelBuffer,
  ProfileId,
  QuantMethod,
  RGBA,
  RestorationResult,
  SamplingMethod,
} from './types';

/**
 * PixelRestore — Motor de Restauración Completo (12 etapas configurables).
 */

export const DEFAULT_PIPELINE_STEPS: PipelineStepConfig[] = [
  {id: 'alphaPreClean', label: '1. Pre-limpieza Alfa', enabled: true},
  {id: 'bgRemoval', label: '2. Eliminación de Fondo', enabled: false},
  {id: 'gridReconstruct', label: '3. Reconstrucción Cuadrícula', enabled: true},
  {id: 'interpolationRecover', label: '4. Anti-Interpolación OKLab', enabled: true},
  {id: 'jpegDenoise', label: '5. Limpieza Bloques JPEG', enabled: false},
  {id: 'aiClusterNormalize', label: '6. Normalización IA Clusters', enabled: false},
  {id: 'paletteQuantize', label: '7. Cuantización de Paleta', enabled: true},
  {id: 'ditherProcess', label: '8. Motor de Dithering', enabled: true},
  {id: 'outlineRepair', label: '9. Reparación de Contornos', enabled: false},
  {id: 'artifactRepair', label: '10. Reparación de Defectos', enabled: true},
  {id: 'haloDecontaminate', label: '11. Decontaminación Halos', enabled: true},
  {id: 'alphaThreshold', label: '12. Binarización Alfa Final', enabled: true},
];

export const PROFILE_META: Record<ProfileId, {label: string; desc: string}> = {
  conservative: {
    label: 'Conservador',
    desc: 'Reconstruye cuadrícula y alfa preservando máximo detalle original.',
  },
  balanced: {
    label: 'Equilibrado',
    desc: 'Anti-interpolación OKLab, paleta limpia y protección de ojos/1px.',
  },
  aggressive: {
    label: 'Agresivo',
    desc: 'Limpieza profunda de halos, ruido severo y cuantización estricta.',
  },
  bilinearRecovery: {
    label: 'Recuperación Bilineal',
    desc: 'Especializado en sprites reescalados con suavizado bilineal/bicúbico.',
  },
  jpegRecovery: {
    label: 'Recuperación JPEG',
    desc: 'Combate bloques 8×8, ruido cromático y artefactos de compresión.',
  },
  aiCleanup: {
    label: 'IA Pixel Art Cleanup',
    desc: 'Normaliza cuadrículas incoherentes, subpíxeles y gradientes excesivos.',
  },
  spritesheetRecovery: {
    label: 'Spritesheet / Lote',
    desc: 'Alineación consistente y paleta unificada para hojas de sprites.',
  },
  palettePreservation: {
    label: 'Preservación de Paleta',
    desc: 'Respeta colores bloqueados/originales y preserva dithering existente.',
  },
};

export function createParamsForProfile(
  profile: ProfileId,
  logicalW: number,
  logicalH: number,
  offsetX = 0,
  offsetY = 0,
  defaults?: {
    interpStrength?: number;
    targetColors?: number;
    alphaThreshold?: number;
    artifactSensitivity?: number;
    protectDetails?: boolean;
  },
): PipelineParams {
  const steps = DEFAULT_PIPELINE_STEPS.map((s) => ({...s}));
  const setStep = (id: PipelineStepConfig['id'], enabled: boolean) => {
    const f = steps.find((s) => s.id === id);
    if (f) f.enabled = enabled;
  };

  const base: PipelineParams = {
    profile,
    steps,
    logicalW: Math.max(4, logicalW),
    logicalH: Math.max(4, logicalH),
    offsetX,
    offsetY,
    samplingMethod: 'smartHybrid',
    alphaIsolation: true,
    interpStrength: defaults?.interpStrength ?? 65,
    interpTolerance: 50,
    interpProtectDetails: defaults?.protectDetails ?? true,
    interpProtectOutlines: true,
    interpProtectArtAA: false,
    quantMethod: 'kmeansOklab',
    targetColors: defaults?.targetColors ?? 16,
    preserveRareColors: true,
    mergeNearDuplicateThreshold: 4,
    lockedColors: [],
    ditherMode: 'preserve',
    ditherStrength: 50,
    ditherDensity: 50,
    artifactSensitivity: defaults?.artifactSensitivity ?? 55,
    protect1pxDetails: defaults?.protectDetails ?? true,
    aiCleanupStrength: 55,
    bgRemovalEnabled: false,
    bgColor: null,
    bgContiguous: true,
    bgMode: 'borderContiguous',
    bgTolerance: 18,
    bgProtectInterior: true,
    haloDecontaminate: 65,
    alphaThreshold: defaults?.alphaThreshold ?? 128,
  };

  switch (profile) {
    case 'conservative':
      base.samplingMethod = 'centerWeighted';
      base.interpStrength = 35;
      base.quantMethod = 'none';
      base.artifactSensitivity = 25;
      base.haloDecontaminate = 40;
      setStep('paletteQuantize', false);
      setStep('artifactRepair', false);
      break;
    case 'balanced':
      base.samplingMethod = 'smartHybrid';
      base.interpStrength = 65;
      base.quantMethod = 'kmeansOklab';
      base.targetColors = 16;
      break;
    case 'aggressive':
      base.samplingMethod = 'dominant';
      base.interpStrength = 90;
      base.interpTolerance = 70;
      base.quantMethod = 'kmeansOklab';
      base.targetColors = 12;
      base.artifactSensitivity = 80;
      base.haloDecontaminate = 90;
      setStep('jpegDenoise', true);
      setStep('outlineRepair', true);
      setStep('aiClusterNormalize', true);
      break;
    case 'bilinearRecovery':
      base.samplingMethod = 'centerWeighted';
      base.interpStrength = 85;
      base.interpTolerance = 62;
      base.quantMethod = 'perceptual';
      base.targetColors = 16;
      base.haloDecontaminate = 85;
      break;
    case 'jpegRecovery':
      base.samplingMethod = 'median';
      base.interpStrength = 70;
      base.quantMethod = 'kmeansOklab';
      base.targetColors = 16;
      base.ditherMode = 'cleanAccidental';
      base.artifactSensitivity = 75;
      setStep('jpegDenoise', true);
      break;
    case 'aiCleanup':
      base.samplingMethod = 'edgeAdaptive';
      base.interpStrength = 78;
      base.quantMethod = 'adaptive';
      base.targetColors = 24;
      base.aiCleanupStrength = 75;
      setStep('aiClusterNormalize', true);
      setStep('outlineRepair', true);
      break;
    case 'spritesheetRecovery':
      base.samplingMethod = 'smartHybrid';
      base.interpStrength = 60;
      base.quantMethod = 'medianCut';
      base.targetColors = 24;
      break;
    case 'palettePreservation':
      base.samplingMethod = 'paletteVote';
      base.interpStrength = 45;
      base.quantMethod = 'perceptual';
      base.targetColors = 32;
      base.ditherMode = 'preserve';
      base.interpProtectArtAA = true;
      break;
  }

  return base;
}

// ============================================================================
// 1. BACKGROUND REMOVAL (Auto-Border Detection, Border-BFS, Seed-BFS, Global)
// ============================================================================
/** Analiza el perímetro y esquinas del sprite para detectar el color de fondo dominante */
export function detectBorderBackgroundColor(buf: PixelBuffer): RGBA | null {
  const {width, height, data} = buf;
  if (width === 0 || height === 0) return null;

  const buckets = new Map<number, {w: number; r: number; g: number; b: number}>();
  const sample = (x: number, y: number, weight: number) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 32) return;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const prev = buckets.get(key);
    if (prev) {
      prev.w += weight;
      prev.r += r * weight;
      prev.g += g * weight;
      prev.b += b * weight;
    } else {
      buckets.set(key, {w: weight, r: r * weight, g: g * weight, b: b * weight});
    }
  };

  for (let x = 0; x < width; x++) {
    const cornerBoost = x === 0 || x === width - 1 ? 3 : 1;
    sample(x, 0, cornerBoost);
    if (height > 1) sample(x, height - 1, cornerBoost);
  }
  for (let y = 1; y < height - 1; y++) {
    sample(0, y, 1);
    if (width > 1) sample(width - 1, y, 1);
  }

  if (buckets.size === 0) return null;
  let best = {w: -1, r: 0, g: 0, b: 0};
  for (const b of buckets.values()) {
    if (b.w > best.w) best = b;
  }
  if (best.w <= 0) return null;
  return [
    clampByte(best.r / best.w),
    clampByte(best.g / best.w),
    clampByte(best.b / best.w),
    255,
  ];
}

export function removeBackgroundDetailed(
  buf: PixelBuffer,
  bgColor: RGBA,
  tolerance0to100: number,
  mode: BgRemovalMode,
  protectInterior: boolean,
  seed?: {x: number; y: number} | null,
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; clearedCount: number} {
  const out = cloneBuffer(buf);
  const {width, height, data} = out;
  const targetLab = rgbToOklab(bgColor[0], bgColor[1], bgColor[2]);
  const maxDeltaE = 0.012 + (Math.max(0, Math.min(100, tolerance0to100)) / 100) * 0.28;
  const maxRgbDist = 4 + (Math.max(0, Math.min(100, tolerance0to100)) / 100) * 195;

  const isOpaqueMatch = (idx: number): boolean => {
    const a = data[idx + 3];
    if (a < 16) return false;
    const dr = data[idx] - bgColor[0];
    const dg = data[idx + 1] - bgColor[1];
    const db = data[idx + 2] - bgColor[2];
    if (Math.hypot(dr, dg, db) <= maxRgbDist * 0.45) return true;
    const lab = rgbToOklab(data[idx], data[idx + 1], data[idx + 2]);
    return deltaEOklab(lab, targetLab) <= maxDeltaE;
  };

  const canTraverse = (idx: number): boolean => {
    return data[idx + 3] < 16 || isOpaqueMatch(idx);
  };

  let clearedCount = 0;

  if (mode === 'borderContiguous' || mode === 'contiguous') {
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0;
    let tail = 0;

    const push = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const p = y * width + x;
      if (visited[p]) return;
      if (protectMask && protectMask[p]) return;
      if (!canTraverse(p * 4)) return;
      visited[p] = 1;
      queue[tail++] = p;
    };

    if (
      mode === 'contiguous' &&
      seed &&
      seed.x >= 0 &&
      seed.y >= 0 &&
      seed.x < width &&
      seed.y < height
    ) {
      push(seed.x, seed.y);
      // Also seed border matches if the clicked seed didn't match after edits
      if (tail === 0) {
        for (let x = 0; x < width; x++) {
          push(x, 0);
          push(x, height - 1);
        }
        for (let y = 0; y < height; y++) {
          push(0, y);
          push(width - 1, y);
        }
      }
    } else {
      for (let x = 0; x < width; x++) {
        push(x, 0);
        push(x, height - 1);
      }
      for (let y = 0; y < height; y++) {
        push(0, y);
        push(width - 1, y);
      }
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % width;
      const y = (p - x) / width;
      const idx = p * 4;
      if (data[idx + 3] >= 16) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        clearedCount++;
      }

      if (x > 0) push(x - 1, y);
      if (x + 1 < width) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y + 1 < height) push(x, y + 1);
    }
  } else {
    // Global mode: removes matching color across the entire sprite (including enclosed holes).
    // When protectInterior is enabled, preserves tiny 1-2px enclosed interior details (like eyes/highlights).
    const candidate = new Uint8Array(width * height);
    for (let p = 0; p < width * height; p++) {
      if (protectMask && protectMask[p]) continue;
      if (isOpaqueMatch(p * 4)) candidate[p] = 1;
    }

    if (protectInterior) {
      const visited = new Uint8Array(width * height);
      const queue = new Int32Array(width * height);
      for (let p = 0; p < width * height; p++) {
        if (!candidate[p] || visited[p]) continue;
        let head = 0;
        let tail = 0;
        visited[p] = 1;
        queue[tail++] = p;
        let touchesEdgeOrTrans = false;

        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % width;
          const cy = (cur - cx) / width;
          if (cx === 0 || cy === 0 || cx === width - 1 || cy === height - 1) {
            touchesEdgeOrTrans = true;
          }
          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < width ? cur + 1 : -1,
            cy > 0 ? cur - width : -1,
            cy + 1 < height ? cur + width : -1,
          ];
          for (const np of neighbors) {
            if (np < 0) continue;
            if (data[np * 4 + 3] < 16) touchesEdgeOrTrans = true;
            if (candidate[np] && !visited[np]) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }

        // Erase if connected to border/transparency OR a genuine enclosed background pocket (>= 3px)
        if (touchesEdgeOrTrans || tail >= 3) {
          for (let k = 0; k < tail; k++) {
            const idx = queue[k] * 4;
            data[idx] = 0;
            data[idx + 1] = 0;
            data[idx + 2] = 0;
            data[idx + 3] = 0;
            clearedCount++;
          }
        }
      }
    } else {
      for (let p = 0; p < width * height; p++) {
        if (!candidate[p]) continue;
        const idx = p * 4;
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        clearedCount++;
      }
    }
  }

  return {buffer: out, clearedCount};
}

export function removeBackground(
  buf: PixelBuffer,
  bgColor: RGBA,
  tolerance0to100: number,
  contiguous: boolean,
  protectInterior: boolean,
): PixelBuffer {
  const mode: BgRemovalMode = contiguous ? 'borderContiguous' : 'global';
  return removeBackgroundDetailed(
    buf,
    bgColor,
    tolerance0to100,
    mode,
    protectInterior,
  ).buffer;
}

// ============================================================================
// 2. GRID RECONSTRUCTOR & 8 PIXEL SAMPLING METHODS
// ============================================================================
export function reconstructGrid(
  src: PixelBuffer,
  logicalW: number,
  logicalH: number,
  offsetX: number,
  offsetY: number,
  method: SamplingMethod,
  alphaIsolation: boolean,
  alphaThreshold: number,
): PixelBuffer {
  const dst = createBuffer(logicalW, logicalH);
  const scaleX = src.width / logicalW;
  const scaleY = src.height / logicalH;

  // If already exact 1:1 with zero offset, return clean copy
  if (
    src.width === logicalW &&
    src.height === logicalH &&
    Math.abs(offsetX) < 0.01 &&
    Math.abs(offsetY) < 0.01
  ) {
    return cloneBuffer(src);
  }

  const sData = src.data;
  const dData = dst.data;
  const sw = src.width;
  const sh = src.height;

  // Quick global dominant palette if using paletteVote
  let votePalette: RGBA[] = [];
  if (method === 'paletteVote') {
    votePalette = extractPalette(src, 24).map((e) => e.rgba);
  }

  for (let ly = 0; ly < logicalH; ly++) {
    const fy0 = ly * scaleY + offsetY;
    const fy1 = (ly + 1) * scaleY + offsetY;
    const yStart = Math.max(0, Math.floor(fy0));
    const yEnd = Math.min(sh - 1, Math.max(yStart, Math.ceil(fy1) - 1));
    const cy = Math.min(sh - 1, Math.max(0, Math.floor((fy0 + fy1) * 0.5)));

    for (let lx = 0; lx < logicalW; lx++) {
      const fx0 = lx * scaleX + offsetX;
      const fx1 = (lx + 1) * scaleX + offsetX;
      const xStart = Math.max(0, Math.floor(fx0));
      const xEnd = Math.min(sw - 1, Math.max(xStart, Math.ceil(fx1) - 1));
      const cx = Math.min(sw - 1, Math.max(0, Math.floor((fx0 + fx1) * 0.5)));
      const outIdx = (ly * logicalW + lx) * 4;

      if (method === 'center' || method === 'nearest') {
        const si = (cy * sw + cx) * 4;
        dData[outIdx] = sData[si];
        dData[outIdx + 1] = sData[si + 1];
        dData[outIdx + 2] = sData[si + 2];
        dData[outIdx + 3] = sData[si + 3];
        continue;
      }

      // Collect samples inside cell (inset margin avoids bilinear border bleed!)
      const marginX = scaleX >= 4 ? Math.max(0, (fx1 - fx0) * 0.16) : 0;
      const marginY = scaleY >= 4 ? Math.max(0, (fy1 - fy0) * 0.16) : 0;
      const ix0 = Math.min(xEnd, Math.max(xStart, Math.floor(fx0 + marginX)));
      const ix1 = Math.max(ix0, Math.min(xEnd, Math.ceil(fx1 - marginX) - 1));
      const iy0 = Math.min(yEnd, Math.max(yStart, Math.floor(fy0 + marginY)));
      const iy1 = Math.max(iy0, Math.min(yEnd, Math.ceil(fy1 - marginY) - 1));

      const samples: Array<{r: number; g: number; b: number; a: number; w: number}> = [];
      let totalAlpha = 0;
      let sampleCount = 0;
      let opaqueCount = 0;
      const midX = (fx0 + fx1) * 0.5;
      const midY = (fy0 + fy1) * 0.5;

      for (let sy = iy0; sy <= iy1; sy++) {
        for (let sx = ix0; sx <= ix1; sx++) {
          const si = (sy * sw + sx) * 4;
          const a = sData[si + 3];
          totalAlpha += a;
          sampleCount++;
          if (a >= Math.max(32, alphaThreshold * 0.6)) opaqueCount++;
          if (alphaIsolation && a < 32) continue;
          const dx = (sx + 0.5 - midX) / Math.max(1, scaleX * 0.5);
          const dy = (sy + 0.5 - midY) / Math.max(1, scaleY * 0.5);
          const w = Math.exp(-(dx * dx + dy * dy) * 2.2) * (a / 255);
          samples.push({r: sData[si], g: sData[si + 1], b: sData[si + 2], a, w});
        }
      }

      const avgAlpha = sampleCount > 0 ? totalAlpha / sampleCount : 0;
      if (samples.length === 0 || (alphaIsolation && opaqueCount < sampleCount * 0.35 && avgAlpha < alphaThreshold * 0.7)) {
        dData[outIdx] = 0;
        dData[outIdx + 1] = 0;
        dData[outIdx + 2] = 0;
        dData[outIdx + 3] = Math.round(avgAlpha < 20 ? 0 : avgAlpha);
        continue;
      }

      let outR = samples[0].r;
      let outG = samples[0].g;
      let outB = samples[0].b;
      const outA = opaqueCount >= sampleCount * 0.45 ? 255 : clampByte(avgAlpha);

      if (method === 'median') {
        const rs = samples.map((s) => s.r).sort((a, b) => a - b);
        const gs = samples.map((s) => s.g).sort((a, b) => a - b);
        const bs = samples.map((s) => s.b).sort((a, b) => a - b);
        const mid = Math.floor(samples.length / 2);
        outR = rs[mid];
        outG = gs[mid];
        outB = bs[mid];
      } else if (method === 'dominant' || method === 'smartHybrid' || method === 'edgeAdaptive') {
        // Quantized bucket mode inside cell (breaks bilinear transition halos cleanly)
        const buckets = new Map<number, {w: number; r: number; g: number; b: number; count: number}>();
        for (const s of samples) {
          const bk = ((s.r >> 3) << 10) | ((s.g >> 3) << 5) | (s.b >> 3);
          const weight = method === 'dominant' ? 1 : s.w + 0.25;
          const prev = buckets.get(bk);
          if (prev) {
            prev.w += weight;
            prev.r += s.r * weight;
            prev.g += s.g * weight;
            prev.b += s.b * weight;
            prev.count++;
          } else {
            buckets.set(bk, {w: weight, r: s.r * weight, g: s.g * weight, b: s.b * weight, count: 1});
          }
        }
        let best = {w: -1, r: 0, g: 0, b: 0, count: 1};
        for (const b of buckets.values()) {
          if (b.w > best.w) best = b;
        }
        if (method === 'edgeAdaptive' && buckets.size >= 3) {
          // On strong edge cells, prefer sharpest interior center pixel
          const ci = (cy * sw + cx) * 4;
          if (sData[ci + 3] >= 128) {
            outR = sData[ci];
            outG = sData[ci + 1];
            outB = sData[ci + 2];
          } else {
            outR = clampByte(best.r / best.w);
            outG = clampByte(best.g / best.w);
            outB = clampByte(best.b / best.w);
          }
        } else {
          outR = clampByte(best.r / best.w);
          outG = clampByte(best.g / best.w);
          outB = clampByte(best.b / best.w);
        }
      } else if (method === 'centerWeighted') {
        let sumW = 0;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (const s of samples) {
          sumW += s.w;
          sr += s.r * s.w;
          sg += s.g * s.w;
          sb += s.b * s.w;
        }
        if (sumW > 0) {
          outR = clampByte(sr / sumW);
          outG = clampByte(sg / sumW);
          outB = clampByte(sb / sumW);
        }
      } else if (method === 'paletteVote' && votePalette.length > 0) {
        const votes = new Float32Array(votePalette.length);
        for (const s of samples) {
          let bestIdx = 0;
          let bestD = 1e9;
          for (let k = 0; k < votePalette.length; k++) {
            const p = votePalette[k];
            const d =
              (s.r - p[0]) * (s.r - p[0]) +
              (s.g - p[1]) * (s.g - p[1]) +
              (s.b - p[2]) * (s.b - p[2]);
            if (d < bestD) {
              bestD = d;
              bestIdx = k;
            }
          }
          votes[bestIdx] += s.w + 0.3;
        }
        let win = 0;
        for (let k = 1; k < votes.length; k++) if (votes[k] > votes[win]) win = k;
        outR = votePalette[win][0];
        outG = votePalette[win][1];
        outB = votePalette[win][2];
      }

      dData[outIdx] = outR;
      dData[outIdx + 1] = outG;
      dData[outIdx + 2] = outB;
      dData[outIdx + 3] = outA;
    }
  }

  return dst;
}

// ============================================================================
// 3. INTERPOLATION RECOVERY (OKLab collinearity & bicubic halo cleanup)
// ============================================================================
export function recoverInterpolation(
  buf: PixelBuffer,
  strength: number,
  tolerance: number,
  protectDetails: boolean,
  protectOutlines: boolean,
  protectArtAA: boolean,
  protectMask?: Uint8Array,
): PixelBuffer {
  if (strength <= 0) return cloneBuffer(buf);
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;

  // Precompute OKLab buffer for opaque pixels
  const labs: Array<OKLab | null> = new Array(width * height);
  const lumas = new Float32Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    if (data[i + 3] >= 32) {
      const lab = rgbToOklab(data[i], data[i + 1], data[i + 2]);
      labs[p] = lab;
      lumas[p] = lab[0];
    } else {
      labs[p] = null;
      lumas[p] = 0;
    }
  }

  const maxPerp = 0.02 + (tolerance / 100) * 0.055;
  const blendFactor = strength / 100;

  const pairs: Array<[number, number, number, number]> = [
    [-1, 0, 1, 0], // horizontal
    [0, -1, 0, 1], // vertical
    [-1, -1, 1, 1], // diag 1
    [1, -1, -1, 1], // diag 2
  ];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const labC = labs[p];
      if (!labC) continue;

      // Protect crisp dark outlines (low luminance pixels adjacent to transparency)
      if (protectOutlines && labC[0] < 0.24) {
        let touchesTrans = false;
        if (data[(p - 1) * 4 + 3] < 32 || data[(p + 1) * 4 + 3] < 32 ||
            data[(p - width) * 4 + 3] < 32 || data[(p + width) * 4 + 3] < 32) {
          touchesTrans = true;
        }
        if (touchesTrans) continue;
      }

      // Protect bright 1px specular highlights & eye glints
      if (protectDetails && labC[0] > 0.86) {
        let darkNeighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const np = (y + dy) * width + (x + dx);
            if (labs[np] && lumas[np] < 0.45) darkNeighbors++;
          }
        }
        if (darkNeighbors >= 2) continue;
      }

      // Check collinearity across orthogonal/diagonal neighbor pairs
      let bestSnapIdx = -1;
      let bestScore = 0;

      for (const [dx1, dy1, dx2, dy2] of pairs) {
        const p1 = (y + dy1) * width + (x + dx1);
        const p2 = (y + dy2) * width + (x + dx2);
        const lab1 = labs[p1];
        const lab2 = labs[p2];
        if (!lab1 || !lab2) continue;

        const test = testCollinearIntermediate(labC, lab1, lab2, maxPerp);
        if (test.isIntermediate && test.distAB > 0.06) {
          // If protecting artistic AA on diagonal steps, skip mild diagonal intermediates
          if (protectArtAA && dx1 !== 0 && dy1 !== 0 && test.distAB < 0.25) continue;

          const score = (1 - test.perpDist / maxPerp) * test.distAB;
          if (score > bestScore) {
            bestScore = score;
            bestSnapIdx = test.t < 0.5 ? p1 : p2;
          }
        }
      }

      if (bestSnapIdx >= 0) {
        const si = bestSnapIdx * 4;
        const ci = p * 4;
        if (blendFactor >= 0.72) {
          oData[ci] = data[si];
          oData[ci + 1] = data[si + 1];
          oData[ci + 2] = data[si + 2];
        } else {
          oData[ci] = clampByte(data[ci] + (data[si] - data[ci]) * blendFactor);
          oData[ci + 1] = clampByte(data[ci + 1] + (data[si + 1] - data[ci + 1]) * blendFactor);
          oData[ci + 2] = clampByte(data[ci + 2] + (data[si + 2] - data[ci + 2]) * blendFactor);
        }
      }
    }
  }

  return out;
}

// ============================================================================
// 4. JPEG DENOISE & AI CLUSTER NORMALIZATION
// ============================================================================
export function denoiseJpegBlocks(buf: PixelBuffer, protectMask?: Uint8Array): PixelBuffer {
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;

  // Bilateral-like edge-preserving 3x3 smoothing only on low-contrast JPEG ripple regions
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const ci = p * 4;
      if (data[ci + 3] < 128) continue;

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ni = ((y + dy) * width + (x + dx)) * 4;
          if (data[ni + 3] < 128) continue;
          const dist =
            Math.abs(data[ni] - data[ci]) +
            Math.abs(data[ni + 1] - data[ci + 1]) +
            Math.abs(data[ni + 2] - data[ci + 2]);
          if (dist < 42) {
            const w = Math.exp(-dist / 18);
            sr += data[ni] * w;
            sg += data[ni + 1] * w;
            sb += data[ni + 2] * w;
            sw += w;
          }
        }
      }
      if (sw > 1.5) {
        oData[ci] = clampByte(sr / sw);
        oData[ci + 1] = clampByte(sg / sw);
        oData[ci + 2] = clampByte(sb / sw);
      }
    }
  }
  return out;
}

export function aiNormalizeClusters(
  buf: PixelBuffer,
  strength: number,
  protect1px: boolean,
  protectMask?: Uint8Array,
): PixelBuffer {
  if (strength <= 0) return cloneBuffer(buf);
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;
  const threshold = 0.045 + (strength / 100) * 0.08;

  // Clean stray micro-gradients & orphan subpixel clusters using 8-neighbor majority vote
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const ci = p * 4;
      if (data[ci + 3] < 128) continue;
      const cLab = rgbToOklab(data[ci], data[ci + 1], data[ci + 2]);

      const counts = new Map<number, {count: number; r: number; g: number; b: number}>();
      let sameCount = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const ni = ((y + dy) * width + (x + dx)) * 4;
          if (data[ni + 3] < 128) continue;
          const nLab = rgbToOklab(data[ni], data[ni + 1], data[ni + 2]);
          if (deltaEOklab(cLab, nLab) < 0.035) {
            sameCount++;
          } else {
            const key = (data[ni] << 16) | (data[ni + 1] << 8) | data[ni + 2];
            const prev = counts.get(key);
            if (prev) prev.count++;
            else counts.set(key, {count: 1, r: data[ni], g: data[ni + 1], b: data[ni + 2]});
          }
        }
      }

      if (sameCount === 0) {
        let best = {count: 0, r: 0, g: 0, b: 0};
        for (const v of counts.values()) if (v.count > best.count) best = v;
        if (best.count >= 5) {
          const dE = deltaEOklab(cLab, rgbToOklab(best.r, best.g, best.b));
          // Protect intentional high-contrast 1px eyes/highlights
          if (protect1px && dE > 0.28) continue;
          if (dE <= threshold * 2.4) {
            oData[ci] = best.r;
            oData[ci + 1] = best.g;
            oData[ci + 2] = best.b;
          }
        }
      }
    }
  }
  return out;
}

// ============================================================================
// 5. PALETTE EXTRACTOR & 5 QUANTIZATION ALGORITHMS
// ============================================================================
export function extractPalette(
  buf: PixelBuffer,
  maxEntries = 64,
  lockedHexes: string[] = [],
): PaletteEntry[] {
  const lockedSet = new Set(lockedHexes.map((h) => h.toUpperCase()));
  const counts = new Map<number, number>();
  const {data} = buf;
  let totalOpaque = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 32) continue;
    totalOpaque++;
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxEntries);

  const entries: PaletteEntry[] = sorted.map(([key, count], idx) => {
    const r = (key >>> 16) & 255;
    const g = (key >>> 8) & 255;
    const b = key & 255;
    const hex = rgbaToHex(r, g, b);
    const share = totalOpaque > 0 ? count / totalOpaque : 0;
    let role: PaletteEntry['role'] = 'secondary';
    if (idx < 4 || share >= 0.08) role = 'dominant';
    else if (count <= 2 && sorted.length > 12) role = 'interpolated';
    else if (share < 0.015) role = 'accent';

    return {
      rgba: [r, g, b, 255],
      hex,
      count,
      locked: lockedSet.has(hex),
      role,
    };
  });

  return entries;
}

function quantizeMedianCut(
  colors: Array<{r: number; g: number; b: number; count: number}>,
  targetK: number,
): RGBA[] {
  if (colors.length <= targetK) {
    return colors.map((c) => [c.r, c.g, c.b, 255]);
  }
  type Box = Array<{r: number; g: number; b: number; count: number}>;
  const boxes: Box[] = [colors.slice()];

  const rangeOf = (box: Box) => {
    let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
    for (const c of box) {
      if (c.r < minR) minR = c.r;
      if (c.r > maxR) maxR = c.r;
      if (c.g < minG) minG = c.g;
      if (c.g > maxG) maxG = c.g;
      if (c.b < minB) minB = c.b;
      if (c.b > maxB) maxB = c.b;
    }
    const rR = maxR - minR;
    const rG = maxG - minG;
    const rB = maxB - minB;
    const channel: 'r' | 'g' | 'b' =
      rR >= rG && rR >= rB ? 'r' : rG >= rB ? 'g' : 'b';
    return {maxSpan: Math.max(rR, rG, rB), channel};
  };

  while (boxes.length < targetK) {
    let bestIdx = -1;
    let bestSpan = -1;
    let bestCh: 'r' | 'g' | 'b' = 'r';
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].length < 2) continue;
      const r = rangeOf(boxes[i]);
      if (r.maxSpan > bestSpan) {
        bestSpan = r.maxSpan;
        bestIdx = i;
        bestCh = r.channel;
      }
    }
    if (bestIdx < 0 || bestSpan === 0) break;
    const box = boxes[bestIdx];
    box.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = Math.max(1, Math.floor(box.length / 2));
    boxes.splice(bestIdx, 1, box.slice(0, mid), box.slice(mid));
  }

  return boxes.map((box): RGBA => {
    let sr = 0, sg = 0, sb = 0, sw = 0;
    for (const c of box) {
      sr += c.r * c.count;
      sg += c.g * c.count;
      sb += c.b * c.count;
      sw += c.count;
    }
    if (sw === 0) return [0, 0, 0, 255];
    return [clampByte(sr / sw), clampByte(sg / sw), clampByte(sb / sw), 255];
  });
}

function quantizeKMeansOklab(
  colors: Array<{r: number; g: number; b: number; count: number}>,
  targetK: number,
  locked: RGBA[],
  preserveRare: boolean,
): RGBA[] {
  const labs = colors.map((c) => ({
    lab: rgbToOklab(c.r, c.g, c.b),
    count: preserveRare ? Math.pow(c.count, 0.72) : c.count,
    r: c.r,
    g: c.g,
    b: c.b,
  }));

  if (labs.length <= targetK) {
    return colors.map((c) => [c.r, c.g, c.b, 255]);
  }

  // Deterministic K-Means++ initialization in OKLab (starting with locked + most frequent)
  const centroids: OKLab[] = locked.map((c) => rgbToOklab(c[0], c[1], c[2]));
  if (centroids.length === 0) {
    centroids.push([...labs[0].lab]);
  }

  while (centroids.length < targetK) {
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < labs.length; i++) {
      let minD = 1e9;
      for (let k = 0; k < centroids.length; k++) {
        const d = deltaEOklab(labs[i].lab, centroids[k]);
        if (d < minD) minD = d;
      }
      const weight = preserveRare ? Math.sqrt(labs[i].count) : labs[i].count;
      const score = minD * minD * Math.max(1, weight);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    centroids.push([...labs[bestIdx].lab]);
  }

  const lockedCount = locked.length;
  const assign = new Int32Array(labs.length);

  for (let iter = 0; iter < 10; iter++) {
    let changed = false;
    for (let i = 0; i < labs.length; i++) {
      let bestK = 0;
      let bestD = 1e9;
      for (let k = 0; k < centroids.length; k++) {
        const d = deltaEOklab(labs[i].lab, centroids[k]);
        if (d < bestD) {
          bestD = d;
          bestK = k;
        }
      }
      if (assign[i] !== bestK) {
        assign[i] = bestK;
        changed = true;
      }
    }
    if (!changed) break;

    const sumL = new Float64Array(centroids.length);
    const sumA = new Float64Array(centroids.length);
    const sumB = new Float64Array(centroids.length);
    const sumW = new Float64Array(centroids.length);

    for (let i = 0; i < labs.length; i++) {
      const k = assign[i];
      const w = labs[i].count;
      sumL[k] += labs[i].lab[0] * w;
      sumA[k] += labs[i].lab[1] * w;
      sumB[k] += labs[i].lab[2] * w;
      sumW[k] += w;
    }

    for (let k = lockedCount; k < centroids.length; k++) {
      if (sumW[k] > 0) {
        centroids[k] = [sumL[k] / sumW[k], sumA[k] / sumW[k], sumB[k] / sumW[k]];
      }
    }
  }

  return centroids.map((c, idx): RGBA => {
    if (idx < lockedCount) return locked[idx];
    const [r, g, b] = oklabToRgb(c[0], c[1], c[2]);
    return [r, g, b, 255];
  });
}

function quantizeOctree(
  colors: Array<{r: number; g: number; b: number; count: number}>,
  targetK: number,
): RGBA[] {
  // Fast bit-depth adaptive octree clustering
  for (let shift = 1; shift <= 6; shift++) {
    const map = new Map<number, {sr: number; sg: number; sb: number; sw: number}>();
    for (const c of colors) {
      const k = ((c.r >> shift) << 16) | ((c.g >> shift) << 8) | (c.b >> shift);
      const prev = map.get(k);
      if (prev) {
        prev.sr += c.r * c.count;
        prev.sg += c.g * c.count;
        prev.sb += c.b * c.count;
        prev.sw += c.count;
      } else {
        map.set(k, {sr: c.r * c.count, sg: c.g * c.count, sb: c.b * c.count, sw: c.count});
      }
    }
    if (map.size <= targetK || shift === 6) {
      return Array.from(map.values())
        .sort((a, b) => b.sw - a.sw)
        .slice(0, targetK)
        .map((v): RGBA => [
          clampByte(v.sr / v.sw),
          clampByte(v.sg / v.sw),
          clampByte(v.sb / v.sw),
          255,
        ]);
    }
  }
  return colors.slice(0, targetK).map((c) => [c.r, c.g, c.b, 255]);
}

export function buildQuantizedPalette(
  buf: PixelBuffer,
  method: QuantMethod,
  targetColors: number,
  lockedHexes: string[],
  preserveRare: boolean,
  mergeThreshold: number,
): RGBA[] {
  const counts = new Map<number, number>();
  const {data} = buf;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 32) continue;
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const colorList = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k, count]) => ({
      r: (k >>> 16) & 255,
      g: (k >>> 8) & 255,
      b: k & 255,
      count,
    }));

  if (colorList.length === 0) return [];
  const locked = lockedHexes.map((h) => hexToRgba(h, 255));
  const k = Math.max(2, Math.min(256, targetColors));

  let palette: RGBA[];
  if (method === 'medianCut') {
    palette = [...locked, ...quantizeMedianCut(colorList, Math.max(2, k - locked.length))];
  } else if (method === 'octree') {
    palette = [...locked, ...quantizeOctree(colorList, Math.max(2, k - locked.length))];
  } else if (method === 'perceptual' || method === 'adaptive') {
    // Greedy perceptual farthest-first preserving crisp rare accents (eyes, glints)
    const chosen: Array<{rgba: RGBA; lab: OKLab}> = locked.map((rgba) => ({
      rgba,
      lab: rgbToOklab(rgba[0], rgba[1], rgba[2]),
    }));
    const minSep = Math.max(0.03, mergeThreshold / 100);
    for (const c of colorList) {
      if (chosen.length >= k) break;
      const lab = rgbToOklab(c.r, c.g, c.b);
      let tooClose = false;
      for (const ex of chosen) {
        if (deltaEOklab(lab, ex.lab) < minSep) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) chosen.push({rgba: [c.r, c.g, c.b, 255], lab});
    }
    // Fill remaining slots with farthest distinct rare colors if preserveRare
    if (preserveRare && chosen.length < k) {
      for (const c of colorList) {
        if (chosen.length >= k) break;
        const lab = rgbToOklab(c.r, c.g, c.b);
        let minD = 1e9;
        for (const ex of chosen) {
          const d = deltaEOklab(lab, ex.lab);
          if (d < minD) minD = d;
        }
        if (minD > 0.02) chosen.push({rgba: [c.r, c.g, c.b, 255], lab});
      }
    }
    palette = chosen.map((c) => c.rgba);
  } else {
    palette = quantizeKMeansOklab(colorList, k, locked, preserveRare);
  }

  // Merge near-duplicates in OKLab (never merging locked colors)
  if (mergeThreshold > 0) {
    const merged: Array<{rgba: RGBA; lab: OKLab; locked: boolean}> = [];
    const thresh = mergeThreshold / 100;
    for (let i = 0; i < palette.length; i++) {
      const rgba = palette[i];
      const lab = rgbToOklab(rgba[0], rgba[1], rgba[2]);
      const isLocked = i < locked.length;
      const dup = merged.some(
        (m) => !isLocked && deltaEOklab(m.lab, lab) < thresh,
      );
      if (!dup) merged.push({rgba, lab, locked: isLocked});
    }
    return merged.map((m) => m.rgba);
  }

  return palette;
}

// ============================================================================
// 6. DITHERING ENGINE (Preserve, Clean, Reconstruct, Floyd-Steinberg, Bayer, Atkinson)
// ============================================================================
const BAYER_2 = [
  [0, 2],
  [3, 1],
];
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const BAYER_8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

export function mapToPaletteWithDither(
  buf: PixelBuffer,
  palette: RGBA[],
  mode: DitherMode,
  strength: number,
  density: number,
  protectMask?: Uint8Array,
): PixelBuffer {
  if (palette.length === 0) return cloneBuffer(buf);
  const out = cloneBuffer(buf);
  const {width, height, data} = out;
  const palLabs = palette.map((c) => rgbToOklab(c[0], c[1], c[2]));

  const findNearest = (r: number, g: number, b: number): RGBA => {
    const lab = rgbToOklab(r, g, b);
    let best = 0;
    let bestD = 1e9;
    for (let k = 0; k < palLabs.length; k++) {
      const d = deltaEOklab(lab, palLabs[k]);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return palette[best];
  };

  if (mode === 'none' || mode === 'preserve' || mode === 'cleanAccidental' || mode === 'reconstruct') {
    for (let p = 0; p < width * height; p++) {
      if (protectMask && protectMask[p]) continue;
      const i = p * 4;
      if (data[i + 3] < 32) continue;
      const c = findNearest(data[i], data[i + 1], data[i + 2]);
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
    }
    return out;
  }

  const amp = (strength / 100) * (0.5 + (density / 100) * 0.7);

  if (mode === 'floydSteinberg' || mode === 'atkinson') {
    const work = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) work[i] = data[i];

    const spread = (x: number, y: number, er: number, eg: number, eb: number, w: number) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 32) return;
      work[idx] += er * w * amp;
      work[idx + 1] += eg * w * amp;
      work[idx + 2] += eb * w * amp;
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const i = p * 4;
        if (data[i + 3] < 32) continue;
        if (protectMask && protectMask[p]) continue;
        const or = clampByte(work[i]);
        const og = clampByte(work[i + 1]);
        const ob = clampByte(work[i + 2]);
        const c = findNearest(or, og, ob);
        data[i] = c[0];
        data[i + 1] = c[1];
        data[i + 2] = c[2];

        const er = or - c[0];
        const eg = og - c[1];
        const eb = ob - c[2];
        if (mode === 'floydSteinberg') {
          spread(x + 1, y, er, eg, eb, 7 / 16);
          spread(x - 1, y + 1, er, eg, eb, 3 / 16);
          spread(x, y + 1, er, eg, eb, 5 / 16);
          spread(x + 1, y + 1, er, eg, eb, 1 / 16);
        } else {
          const f = 1 / 8;
          spread(x + 1, y, er, eg, eb, f);
          spread(x + 2, y, er, eg, eb, f);
          spread(x - 1, y + 1, er, eg, eb, f);
          spread(x, y + 1, er, eg, eb, f);
          spread(x + 1, y + 1, er, eg, eb, f);
          spread(x, y + 2, er, eg, eb, f);
        }
      }
    }
    return out;
  }

  // Ordered Bayer 2x2 / 4x4 / 8x8 / Adaptive
  const mat = mode === 'bayer2' ? BAYER_2 : mode === 'bayer8' ? BAYER_8 : BAYER_4;
  const n = mat.length;
  const denom = n * n;
  const scale = 42 * amp;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      if (data[i + 3] < 32) continue;
      if (protectMask && protectMask[p]) continue;
      const bVal = mat[y % n][x % n] / denom - 0.5;
      const localScale = mode === 'adaptive' ? scale * 0.75 : scale;
      const c = findNearest(
        clampByte(data[i] + bVal * localScale),
        clampByte(data[i + 1] + bVal * localScale),
        clampByte(data[i + 2] + bVal * localScale),
      );
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
    }
  }
  return out;
}

// ============================================================================
// 7. ARTIFACT DETECTOR & CONSERVATIVE MORPHOLOGICAL REPAIR
// ============================================================================
export function detectArtifacts(
  buf: PixelBuffer,
  sensitivity: number,
  protect1pxDetails: boolean,
  protectMask?: Uint8Array,
): DetectedDefect[] {
  const {width, height, data} = buf;
  const defects: DetectedDefect[] = [];
  const thresh = 0.08 - (sensitivity / 100) * 0.045;
  let idSeq = 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const ci = p * 4;
      const r = data[ci];
      const g = data[ci + 1];
      const b = data[ci + 2];
      const a = data[ci + 3];

      // 1. Partial alpha defect
      if (a > 12 && a < 240) {
        const sev = 1 - Math.abs(a - 128) / 128;
        defects.push({
          id: `def_${idSeq++}`,
          x,
          y,
          kind: 'partialAlpha',
          severity: sev,
          confidence: Math.round(70 + sev * 24),
          reason: `Canal alfa intermedio (α=${a})`,
          originalRGBA: [r, g, b, a],
          suggestedRGBA: a >= 128 ? [r, g, b, 255] : [0, 0, 0, 0],
          status: 'pending',
        });
        continue;
      }

      if (a < 32 || x === 0 || y === 0 || x === width - 1 || y === height - 1) continue;

      // Inspect 8 neighbors
      const cLab = rgbToOklab(r, g, b);
      let opaqueNeighbors = 0;
      let matchingNeighbors = 0;
      const neighborMap = new Map<number, {count: number; rgba: RGBA}>();

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const ni = ((y + dy) * width + (x + dx)) * 4;
          if (data[ni + 3] < 128) continue;
          opaqueNeighbors++;
          const nLab = rgbToOklab(data[ni], data[ni + 1], data[ni + 2]);
          if (deltaEOklab(cLab, nLab) < 0.055) {
            matchingNeighbors++;
          } else {
            const k = (data[ni] << 16) | (data[ni + 1] << 8) | data[ni + 2];
            const prev = neighborMap.get(k);
            if (prev) prev.count++;
            else neighborMap.set(k, {count: 1, rgba: [data[ni], data[ni + 1], data[ni + 2], 255]});
          }
        }
      }

      // 2. Stray isolated floating pixel in empty transparency
      if (opaqueNeighbors === 0) {
        defects.push({
          id: `def_${idSeq++}`,
          x,
          y,
          kind: 'isolated',
          severity: 0.95,
          confidence: 92,
          reason: 'Píxel opaco desconectado sobre transparencia',
          originalRGBA: [r, g, b, a],
          suggestedRGBA: [0, 0, 0, 0],
          status: 'pending',
        });
        continue;
      }

      // 3. Isolated interior noise pixel
      if (matchingNeighbors === 0 && opaqueNeighbors >= 6) {
        let best = {count: 0, rgba: [r, g, b, 255] as RGBA};
        for (const v of neighborMap.values()) if (v.count > best.count) best = v;
        const dE = rgbDeltaE(r, g, b, best.rgba[0], best.rgba[1], best.rgba[2]);
        // Protect intentional 1px eye/glint highlights (very high contrast small dots)
        if (protect1pxDetails && (cLab[0] > 0.85 || dE > 0.34)) continue;
        if (best.count >= 5 && dE > thresh) {
          const sev = Math.min(1, best.count / 8);
          defects.push({
            id: `def_${idSeq++}`,
            x,
            y,
            kind: 'isolated',
            severity: sev,
            confidence: Math.round(58 + sev * 32),
            reason: `Atípico interior rodeado por ${best.count}/8 vecinos (ΔE=${Math.round(dE * 100)})`,
            originalRGBA: [r, g, b, a],
            suggestedRGBA: best.rgba,
            status: 'pending',
          });
          continue;
        }
      }

      // 4. Exterior halo fringe (pale bright/mismatched fringe touching transparency next to dark outline)
      if (opaqueNeighbors <= 3 && cLab[0] > 0.65 && sensitivity >= 45) {
        let darkAdj: RGBA | null = null;
        for (const v of neighborMap.values()) {
          const nLab = rgbToOklab(v.rgba[0], v.rgba[1], v.rgba[2]);
          if (nLab[0] < 0.25) darkAdj = v.rgba;
        }
        if (darkAdj && matchingNeighbors === 0) {
          defects.push({
            id: `def_${idSeq++}`,
            x,
            y,
            kind: 'halo',
            severity: 0.72,
            confidence: 74,
            reason: 'Borde claro residual junto a contorno oscuro',
            originalRGBA: [r, g, b, a],
            suggestedRGBA: [0, 0, 0, 0],
            status: 'pending',
          });
          continue;
        }
      }

      // 5. Mild chromatic ripple / compression block outlier along 8px grid or flat surface
      if (
        sensitivity >= 65 &&
        matchingNeighbors === 0 &&
        opaqueNeighbors >= 5 &&
        (x % 8 === 0 || y % 8 === 0)
      ) {
        let best = {count: 0, rgba: [r, g, b, 255] as RGBA};
        for (const v of neighborMap.values()) if (v.count > best.count) best = v;
        const dE = rgbDeltaE(r, g, b, best.rgba[0], best.rgba[1], best.rgba[2]);
        if (best.count >= 4 && dE > 0.035 && dE < 0.14) {
          defects.push({
            id: `def_${idSeq++}`,
            x,
            y,
            kind: 'jpegNoise',
            severity: 0.56,
            confidence: 61,
            reason: `Variación cromática en frontera 8×8 (ΔE=${Math.round(dE * 100)})`,
            originalRGBA: [r, g, b, a],
            suggestedRGBA: best.rgba,
            status: 'pending',
          });
        }
      }
    }
  }

  // 6. Broken dark outline 1px gap detection (non-mutating diagnostic scan)
  if (sensitivity >= 40 && defects.length < 380) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (defects.length >= 400) break;
        const p = y * width + x;
        if (protectMask && protectMask[p]) continue;
        const ci = p * 4;
        if (data[ci + 3] >= 128) continue;

        const checkPair = (ax: number, ay: number, bx: number, by: number): RGBA | null => {
          const ia = (ay * width + ax) * 4;
          const ib = (by * width + bx) * 4;
          if (data[ia + 3] < 200 || data[ib + 3] < 200) return null;
          const la = rgbToOklab(data[ia], data[ia + 1], data[ia + 2]);
          const lb = rgbToOklab(data[ib], data[ib + 1], data[ib + 2]);
          if (la[0] < 0.28 && lb[0] < 0.28 && deltaEOklab(la, lb) < 0.08) {
            return [data[ia], data[ia + 1], data[ia + 2], 255];
          }
          return null;
        };

        const fill = checkPair(x - 1, y, x + 1, y) ?? checkPair(x, y - 1, x, y + 1);
        if (!fill) continue;
        let opaqueCount = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (data[((y + dy) * width + (x + dx)) * 4 + 3] >= 128) opaqueCount++;
          }
        }
        if (opaqueCount >= 4 && opaqueCount <= 6) {
          defects.push({
            id: `def_${idSeq++}`,
            x,
            y,
            kind: 'brokenOutline',
            severity: 0.68,
            confidence: 68,
            reason: 'Hueco de 1 px entre trazos oscuros colindantes',
            originalRGBA: [0, 0, 0, 0],
            suggestedRGBA: fill,
            status: 'pending',
          });
        }
      }
    }
  }

  return defects.slice(0, 400);
}

/**
 * Calcula una máscara heurística de «Píxeles sospechosos» (candidatos de menor confianza:
 * posibles transiciones interpoladas colineales en OKLab, bordes con alfa incompleto o
 * ligeros atípicos cromáticos no promovidos a defecto estructural confirmado).
 */
export function computeSuspiciousMask(
  buf: PixelBuffer,
  defects: DetectedDefect[],
): Uint8Array {
  const {width, height, data} = buf;
  const total = width * height;
  const mask = new Uint8Array(total);
  if (width < 3 || height < 3) return mask;

  const defectCoords = new Uint8Array(total);
  for (const d of defects) {
    if (d.status !== 'ignored' && d.x >= 0 && d.y >= 0 && d.x < width && d.y < height) {
      defectCoords[d.y * width + d.x] = 1;
    }
  }

  const labs: Array<OKLab | null> = new Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (data[i + 3] >= 24) {
      labs[p] = rgbToOklab(data[i], data[i + 1], data[i + 2]);
    } else {
      labs[p] = null;
    }
  }

  const pairs: Array<[number, number, number, number]> = [
    [-1, 0, 1, 0],
    [0, -1, 0, 1],
  ];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (defectCoords[p]) continue;
      const i = p * 4;
      const a = data[i + 3];
      if (a > 6 && a < 248) {
        mask[p] = 1;
        continue;
      }
      const labC = labs[p];
      if (!labC) continue;

      let flagged = false;
      for (const [dx1, dy1, dx2, dy2] of pairs) {
        const l1 = labs[(y + dy1) * width + (x + dx1)];
        const l2 = labs[(y + dy2) * width + (x + dx2)];
        if (!l1 || !l2) continue;
        const test = testCollinearIntermediate(labC, l1, l2, 0.036);
        if (test.isIntermediate && test.distAB > 0.08) {
          flagged = true;
          break;
        }
      }
      if (flagged) {
        mask[p] = 1;
        continue;
      }

      // Mild chromatic outlier with zero close neighbors among 4 orthogonal neighbors
      let closeOrtho = 0;
      let opaqueOrtho = 0;
      const orthos = [p - 1, p + 1, p - width, p + width];
      for (const np of orthos) {
        const nLab = labs[np];
        if (!nLab) continue;
        opaqueOrtho++;
        if (deltaEOklab(labC, nLab) < 0.09) closeOrtho++;
      }
      if (opaqueOrtho >= 3 && closeOrtho === 0 && labC[0] < 0.85 && labC[0] > 0.14) {
        mask[p] = 1;
      }
    }
  }
  return mask;
}

/**
 * Calcula la máscara real exacta de «Píxeles modificados» comparando el buffer lógico actual
 * frente a la proyección vecino más cercano de la imagen original en la misma cuadrícula.
 */
export function computeModifiedPixelMask(
  source: PixelBuffer,
  logical: PixelBuffer,
  offsetX: number,
  offsetY: number,
  alphaThreshold = 128,
): Uint8Array {
  const ref = reconstructGrid(
    source,
    logical.width,
    logical.height,
    offsetX,
    offsetY,
    'nearest',
    false,
    alphaThreshold,
  );
  const total = logical.width * logical.height;
  const mask = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    const diff =
      Math.abs(logical.data[i] - ref.data[i]) +
      Math.abs(logical.data[i + 1] - ref.data[i + 1]) +
      Math.abs(logical.data[i + 2] - ref.data[i + 2]) +
      Math.abs(logical.data[i + 3] - ref.data[i + 3]);
    if (diff > 6) mask[p] = 1;
  }
  return mask;
}

// ============================================================================
// PALETTE DIRECT EDITING OPERATIONS (OKLab Nearest Remap, Merge, Similar Group)
// ============================================================================

export function replaceColorsInBuffer(
  buf: PixelBuffer,
  fromHexes: string[],
  toRgba: RGBA,
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; replacedPixels: number} {
  const out = cloneBuffer(buf);
  const targets = new Set(fromHexes.map((h) => h.toUpperCase()));
  if (targets.size === 0) return {buffer: out, replacedPixels: 0};
  const d = out.data;
  let replacedPixels = 0;
  for (let p = 0; p < out.width * out.height; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    if (targets.has(hex)) {
      if (
        d[i] !== toRgba[0] ||
        d[i + 1] !== toRgba[1] ||
        d[i + 2] !== toRgba[2] ||
        d[i + 3] !== toRgba[3]
      ) {
        d[i] = toRgba[0];
        d[i + 1] = toRgba[1];
        d[i + 2] = toRgba[2];
        d[i + 3] = toRgba[3];
        replacedPixels++;
      }
    }
  }
  return {buffer: out, replacedPixels};
}

export function deleteColorsFromBuffer(
  buf: PixelBuffer,
  targetHexes: string[],
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; remappedPixels: number; clearedToTransparent: boolean} {
  const out = cloneBuffer(buf);
  const removeSet = new Set(targetHexes.map((h) => h.toUpperCase()));
  if (removeSet.size === 0) {
    return {buffer: out, remappedPixels: 0, clearedToTransparent: false};
  }

  // Gather all remaining distinct opaque colors in the buffer
  const remainingMap = new Map<string, {rgba: RGBA; lab: OKLab}>();
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    if (!removeSet.has(hex) && !remainingMap.has(hex)) {
      remainingMap.set(hex, {
        rgba: [d[i], d[i + 1], d[i + 2], 255],
        lab: rgbToOklab(d[i], d[i + 1], d[i + 2]),
      });
    }
  }
  const remaining = Array.from(remainingMap.values());
  const clearedToTransparent = remaining.length === 0;

  // Precompute nearest OKLab replacement per removed hex
  const remapCache = new Map<string, RGBA>();
  for (const hex of removeSet) {
    if (clearedToTransparent) {
      remapCache.set(hex, [0, 0, 0, 0]);
    } else {
      const rgba = hexToRgba(hex, 255);
      const lab = rgbToOklab(rgba[0], rgba[1], rgba[2]);
      let best = remaining[0].rgba;
      let bestD = Infinity;
      for (const cand of remaining) {
        const dist = deltaEOklab(lab, cand.lab);
        if (dist < bestD) {
          bestD = dist;
          best = cand.rgba;
        }
      }
      remapCache.set(hex, best);
    }
  }

  let remappedPixels = 0;
  for (let p = 0; p < out.width * out.height; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    const target = remapCache.get(hex);
    if (target) {
      d[i] = target[0];
      d[i + 1] = target[1];
      d[i + 2] = target[2];
      d[i + 3] = target[3];
      remappedPixels++;
    }
  }

  return {buffer: out, remappedPixels, clearedToTransparent};
}

export function mergeSelectedColorsInBuffer(
  buf: PixelBuffer,
  selectedHexes: string[],
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; mergedHex: string; mergedPixels: number} {
  const out = cloneBuffer(buf);
  const selSet = new Set(selectedHexes.map((h) => h.toUpperCase()));
  if (selSet.size < 2) {
    return {
      buffer: out,
      mergedHex: selectedHexes[0]?.toUpperCase() ?? '#000000',
      mergedPixels: 0,
    };
  }

  // Compute pixel-weighted average in perceptual OKLab
  let sumL = 0;
  let sumA = 0;
  let sumB = 0;
  let totalW = 0;
  const d = out.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    if (selSet.has(hex)) {
      const lab = rgbToOklab(d[i], d[i + 1], d[i + 2]);
      sumL += lab[0];
      sumA += lab[1];
      sumB += lab[2];
      totalW++;
    }
  }

  if (totalW === 0) {
    return {
      buffer: out,
      mergedHex: selectedHexes[0].toUpperCase(),
      mergedPixels: 0,
    };
  }

  const [mr, mg, mb] = oklabToRgb(sumL / totalW, sumA / totalW, sumB / totalW);
  const mergedRgba: RGBA = [mr, mg, mb, 255];
  const mergedHex = rgbaToHex(mr, mg, mb);

  let mergedPixels = 0;
  for (let p = 0; p < out.width * out.height; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    if (selSet.has(hex)) {
      if (d[i] !== mr || d[i + 1] !== mg || d[i + 2] !== mb) {
        d[i] = mergedRgba[0];
        d[i + 1] = mergedRgba[1];
        d[i + 2] = mergedRgba[2];
        mergedPixels++;
      }
    }
  }

  return {buffer: out, mergedHex, mergedPixels};
}

export function mergeSimilarColorsInBuffer(
  buf: PixelBuffer,
  deltaEThreshold: number,
  lockedHexes: string[] = [],
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; colorsBefore: number; colorsAfter: number; changedPixels: number} {
  const out = cloneBuffer(buf);
  const entries = extractPalette(buf, 256, lockedHexes);
  const colorsBefore = entries.length;
  if (colorsBefore <= 1 || deltaEThreshold <= 0) {
    return {buffer: out, colorsBefore, colorsAfter: colorsBefore, changedPixels: 0};
  }

  const lockedSet = new Set(lockedHexes.map((h) => h.toUpperCase()));
  const thresh = Math.max(0.005, deltaEThreshold / 100);

  // Sort locked first, then by descending pixel count so dominant/locked colors anchor clusters
  const ordered = [...entries].sort((a, b) => {
    if (a.locked !== b.locked) return a.locked ? -1 : 1;
    return b.count - a.count;
  });

  const anchors: Array<{hex: string; rgba: RGBA; lab: OKLab; locked: boolean}> = [];
  const remap = new Map<string, RGBA>();

  for (const e of ordered) {
    const lab = rgbToOklab(e.rgba[0], e.rgba[1], e.rgba[2]);
    if (lockedSet.has(e.hex)) {
      anchors.push({hex: e.hex, rgba: e.rgba, lab, locked: true});
      continue;
    }
    let bestAnchor: {rgba: RGBA; dist: number} | null = null;
    for (const a of anchors) {
      const dist = deltaEOklab(lab, a.lab);
      if (dist <= thresh && (!bestAnchor || dist < bestAnchor.dist)) {
        bestAnchor = {rgba: a.rgba, dist};
      }
    }
    if (bestAnchor) {
      remap.set(e.hex, bestAnchor.rgba);
    } else {
      anchors.push({hex: e.hex, rgba: e.rgba, lab, locked: false});
    }
  }

  if (remap.size === 0) {
    return {buffer: out, colorsBefore, colorsAfter: colorsBefore, changedPixels: 0};
  }

  const d = out.data;
  let changedPixels = 0;
  for (let p = 0; p < out.width * out.height; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (d[i + 3] < 32) continue;
    const hex = rgbaToHex(d[i], d[i + 1], d[i + 2]);
    const target = remap.get(hex);
    if (target) {
      d[i] = target[0];
      d[i + 1] = target[1];
      d[i + 2] = target[2];
      changedPixels++;
    }
  }

  const colorsAfter = countUniqueColors(out);
  return {buffer: out, colorsBefore, colorsAfter, changedPixels};
}

export function repairOutlineGaps(buf: PixelBuffer, protectMask?: Uint8Array): PixelBuffer {
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;

  // Fill 1px gaps in dark silhouettes where opposite neighbors are dark outline pixels
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const ci = p * 4;
      if (data[ci + 3] >= 128) continue;

      const checkPair = (ax: number, ay: number, bx: number, by: number): RGBA | null => {
        const ia = (ay * width + ax) * 4;
        const ib = (by * width + bx) * 4;
        if (data[ia + 3] < 200 || data[ib + 3] < 200) return null;
        const la = rgbToOklab(data[ia], data[ia + 1], data[ia + 2]);
        const lb = rgbToOklab(data[ib], data[ib + 1], data[ib + 2]);
        if (la[0] < 0.28 && lb[0] < 0.28 && deltaEOklab(la, lb) < 0.08) {
          return [data[ia], data[ia + 1], data[ia + 2], 255];
        }
        return null;
      };

      const hGap = checkPair(x - 1, y, x + 1, y);
      const vGap = checkPair(x, y - 1, x, y + 1);
      // Only fill if one side is interior opaque and other side is transparent
      const fill = hGap ?? vGap;
      if (fill) {
        let opaqueCount = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (data[((y + dy) * width + (x + dx)) * 4 + 3] >= 128) opaqueCount++;
          }
        }
        if (opaqueCount >= 4 && opaqueCount <= 6) {
          oData[ci] = fill[0];
          oData[ci + 1] = fill[1];
          oData[ci + 2] = fill[2];
          oData[ci + 3] = 255;
        }
      }
    }
  }
  return out;
}

// ============================================================================
// 8. ALPHA PROCESSOR & HALO DECONTAMINATION
// ============================================================================
export function decontaminateAlphaHalos(
  buf: PixelBuffer,
  strength: number,
  threshold: number,
): PixelBuffer {
  if (strength <= 0) return cloneBuffer(buf);
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;
  const factor = strength / 100;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ci = (y * width + x) * 4;
      const a = data[ci + 3];
      if (a >= threshold && a < 248) {
        // Pull RGB toward solid opaque interior neighbor to kill white/gray matte halos
        let sr = 0, sg = 0, sb = 0, sc = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const ni = (ny * width + nx) * 4;
            if (data[ni + 3] >= 248) {
              sr += data[ni];
              sg += data[ni + 1];
              sb += data[ni + 2];
              sc++;
            }
          }
        }
        if (sc > 0) {
          oData[ci] = clampByte(data[ci] * (1 - factor) + (sr / sc) * factor);
          oData[ci + 1] = clampByte(data[ci + 1] * (1 - factor) + (sg / sc) * factor);
          oData[ci + 2] = clampByte(data[ci + 2] * (1 - factor) + (sb / sc) * factor);
        }
      }
    }
  }
  return out;
}

export function applyAlphaThreshold(buf: PixelBuffer, threshold: number): PixelBuffer {
  const out = cloneBuffer(buf);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < threshold) {
      d[i] = 0;
      d[i + 1] = 0;
      d[i + 2] = 0;
      d[i + 3] = 0;
    } else {
      d[i + 3] = 255;
    }
  }
  return out;
}

// ============================================================================
// 9. MASTER 12-STEP RESTORATION PIPELINE
// ============================================================================
export function runRestorationPipeline(
  source: PixelBuffer,
  params: PipelineParams,
  analysis?: AnalysisReport | null,
  protectMask?: Uint8Array,
): RestorationResult {
  const t0 = performance.now();
  const colorsBefore = countUniqueColors(source);

  let current = cloneBuffer(source);
  let baselineLogical: PixelBuffer | null = null;
  let repairedCount = 0;
  let detectedDefects: DetectedDefect[] = [];
  let activePalette: RGBA[] | null = null;

  for (const step of params.steps) {
    if (!step.enabled) continue;
    const maskForCurrent =
      protectMask && protectMask.length === current.width * current.height
        ? protectMask
        : undefined;

    switch (step.id) {
      case 'alphaPreClean': {
        // Strip invisible noise RGB where alpha < 12
        const d = current.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 12) {
            d[i] = 0;
            d[i + 1] = 0;
            d[i + 2] = 0;
            d[i + 3] = 0;
          }
        }
        break;
      }
      case 'bgRemoval': {
        if (params.bgRemovalEnabled && params.bgColor) {
          const mode: BgRemovalMode =
            params.bgMode ?? (params.bgContiguous ? 'borderContiguous' : 'global');
          current = removeBackgroundDetailed(
            current,
            params.bgColor,
            params.bgTolerance,
            mode,
            params.bgProtectInterior,
            null,
            maskForCurrent,
          ).buffer;
        }
        break;
      }
      case 'gridReconstruct': {
        current = reconstructGrid(
          current,
          params.logicalW,
          params.logicalH,
          params.offsetX,
          params.offsetY,
          params.samplingMethod,
          params.alphaIsolation,
          params.alphaThreshold,
        );
        baselineLogical = cloneBuffer(current);
        break;
      }
      case 'interpolationRecover': {
        current = recoverInterpolation(
          current,
          params.interpStrength,
          params.interpTolerance,
          params.interpProtectDetails,
          params.interpProtectOutlines,
          params.interpProtectArtAA,
          maskForCurrent,
        );
        break;
      }
      case 'jpegDenoise': {
        current = denoiseJpegBlocks(current, maskForCurrent);
        break;
      }
      case 'aiClusterNormalize': {
        current = aiNormalizeClusters(
          current,
          params.aiCleanupStrength,
          params.protect1pxDetails,
          maskForCurrent,
        );
        break;
      }
      case 'paletteQuantize': {
        if (params.quantMethod !== 'none') {
          activePalette = buildQuantizedPalette(
            current,
            params.quantMethod,
            params.targetColors,
            params.lockedColors,
            params.preserveRareColors,
            params.mergeNearDuplicateThreshold,
          );
          if (params.ditherMode === 'none' || params.ditherMode === 'preserve') {
            current = mapToPaletteWithDither(
              current,
              activePalette,
              params.ditherMode,
              params.ditherStrength,
              params.ditherDensity,
              maskForCurrent,
            );
          }
        }
        break;
      }
      case 'ditherProcess': {
        if (
          params.ditherMode !== 'none' &&
          params.ditherMode !== 'preserve' &&
          params.ditherMode !== 'cleanAccidental'
        ) {
          const pal =
            activePalette ??
            extractPalette(current, params.targetColors, params.lockedColors).map(
              (p) => p.rgba,
            );
          current = mapToPaletteWithDither(
            current,
            pal,
            params.ditherMode,
            params.ditherStrength,
            params.ditherDensity,
            maskForCurrent,
          );
        } else if (params.ditherMode === 'cleanAccidental') {
          current = denoiseJpegBlocks(current, maskForCurrent);
        }
        break;
      }
      case 'outlineRepair': {
        current = repairOutlineGaps(current, maskForCurrent);
        break;
      }
      case 'artifactRepair': {
        const preDefects = detectArtifacts(
          current,
          params.artifactSensitivity,
          params.protect1pxDetails,
          maskForCurrent,
        );
        for (const def of preDefects) {
          if (def.kind === 'isolated' || def.kind === 'halo') {
            const idx = (def.y * current.width + def.x) * 4;
            current.data[idx] = def.suggestedRGBA[0];
            current.data[idx + 1] = def.suggestedRGBA[1];
            current.data[idx + 2] = def.suggestedRGBA[2];
            current.data[idx + 3] = def.suggestedRGBA[3];
            def.status = 'accepted';
            repairedCount++;
          }
        }
        detectedDefects = preDefects;
        break;
      }
      case 'haloDecontaminate': {
        current = decontaminateAlphaHalos(
          current,
          params.haloDecontaminate,
          params.alphaThreshold,
        );
        break;
      }
      case 'alphaThreshold': {
        current = applyAlphaThreshold(current, params.alphaThreshold);
        break;
      }
    }
  }

  // Always scan remaining defects on final buffer for interactive defect map
  const finalDefects = detectArtifacts(
    current,
    params.artifactSensitivity,
    params.protect1pxDetails,
    protectMask && protectMask.length === current.width * current.height
      ? protectMask
      : undefined,
  );
  const allDefects = [
    ...detectedDefects.filter((d) => d.status === 'accepted'),
    ...finalDefects,
  ].slice(0, 300);

  // Compute exact modified pixel mask against nearest-neighbor reference of source
  const ref =
    baselineLogical ??
    reconstructGrid(
      source,
      current.width,
      current.height,
      params.offsetX,
      params.offsetY,
      'nearest',
      false,
      params.alphaThreshold,
    );
  const totalPixels = current.width * current.height;
  const modifiedMask = new Uint8Array(totalPixels);
  let pixelsModified = 0;

  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    const diff =
      Math.abs(current.data[i] - ref.data[i]) +
      Math.abs(current.data[i + 1] - ref.data[i + 1]) +
      Math.abs(current.data[i + 2] - ref.data[i + 2]) +
      Math.abs(current.data[i + 3] - ref.data[i + 3]);
    if (diff > 6) {
      modifiedMask[p] = 1;
      pixelsModified++;
    }
  }

  const palette = extractPalette(current, 64, params.lockedColors);
  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));

  return {
    buffer: current,
    palette,
    defects: allDefects,
    modifiedMask,
    metrics: {
      sourceW: source.width,
      sourceH: source.height,
      logicalW: current.width,
      logicalH: current.height,
      colorsBefore,
      colorsAfter: palette.length,
      pixelsModified,
      modifiedPercent:
        totalPixels > 0 ? Math.round((pixelsModified / totalPixels) * 1000) / 10 : 0,
      defectsFound: allDefects.length,
      defectsRepaired: repairedCount,
      confidence: analysis?.bestHypothesis.confidence ?? 85,
      elapsedMs,
    },
  };
}
