import {countUniqueColors, rgbToOklab, testCollinearIntermediate} from './color';
import {AnalysisReport, GridHypothesis, PixelBuffer, RGBA} from './types';

/**
 * PixelRestore — ImageAnalyzer & GridDetector.
 * Análisis determinista real: gradientes direccionales, autocorrelación espacial,
 * espectro periódico, run-length, bloqueo JPEG 8x8, colinealidad de interpolación
 * y detección heurística de dithering vs ruido.
 */

interface GradientProfiles {
  colEnergy: Float32Array; // length width - 1
  rowEnergy: Float32Array; // length height - 1
  meanEdge: number;
}

function computeGradientProfiles(buf: PixelBuffer): GradientProfiles {
  const {width, height, data} = buf;
  const colEnergy = new Float32Array(Math.max(1, width - 1));
  const rowEnergy = new Float32Array(Math.max(1, height - 1));
  let totalEdge = 0;
  let edgeSamples = 0;

  // Compute perceptual-weighted gradient energy along columns and rows
  for (let y = 0; y < height; y++) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width - 1; x++) {
      const i0 = rowOff + x * 4;
      const i1 = i0 + 4;
      const a0 = data[i0 + 3];
      const a1 = data[i1 + 3];
      if (a0 < 8 && a1 < 8) continue;
      const dr = data[i1] - data[i0];
      const dg = data[i1 + 1] - data[i0 + 1];
      const db = data[i1 + 2] - data[i0 + 2];
      const da = (a1 - a0) * 1.4;
      const e = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 + da * da);
      colEnergy[x] += e;
      if (e > 22) {
        totalEdge += e;
        edgeSamples++;
      }
    }
  }

  for (let y = 0; y < height - 1; y++) {
    const row0 = y * width * 4;
    const row1 = (y + 1) * width * 4;
    for (let x = 0; x < width; x++) {
      const i0 = row0 + x * 4;
      const i1 = row1 + x * 4;
      const a0 = data[i0 + 3];
      const a1 = data[i1 + 3];
      if (a0 < 8 && a1 < 8) continue;
      const dr = data[i1] - data[i0];
      const dg = data[i1 + 1] - data[i0 + 1];
      const db = data[i1 + 2] - data[i0 + 2];
      const da = (a1 - a0) * 1.4;
      const e = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 + da * da);
      rowEnergy[y] += e;
    }
  }

  // Normalize profiles
  let maxC = 1e-5;
  for (let i = 0; i < colEnergy.length; i++) if (colEnergy[i] > maxC) maxC = colEnergy[i];
  for (let i = 0; i < colEnergy.length; i++) colEnergy[i] /= maxC;

  let maxR = 1e-5;
  for (let i = 0; i < rowEnergy.length; i++) if (rowEnergy[i] > maxR) maxR = rowEnergy[i];
  for (let i = 0; i < rowEnergy.length; i++) rowEnergy[i] /= maxR;

  return {
    colEnergy,
    rowEnergy,
    meanEdge: edgeSamples > 0 ? totalEdge / edgeSamples : 0,
  };
}

/**
 * Evalúa la alineación de una cuadrícula periódica (incluyendo escalas fraccionarias)
 * sobre un perfil de gradiente 1D. Busca el mejor offset subpíxel [0, period).
 */
function scorePeriodOnProfile(
  profile: Float32Array,
  period: number,
): {score: number; bestOffset: number} {
  const n = profile.length;
  if (period < 1.5 || period > n / 3) return {score: 0, bestOffset: 0};

  const steps = Math.min(24, Math.max(8, Math.ceil(period * 2)));
  let bestRatio = 0;
  let bestOffset = 0;

  // Mean baseline energy
  let total = 0;
  for (let i = 0; i < n; i++) total += profile[i];
  const mean = total / Math.max(1, n);
  if (mean < 1e-6) return {score: 0, bestOffset: 0};

  for (let s = 0; s < steps; s++) {
    const offset = (s / steps) * period;
    let boundarySum = 0;
    let boundaryCount = 0;
    let interiorSum = 0;
    let interiorCount = 0;

    for (let k = 0; ; k++) {
      const pos = offset + k * period - 1;
      const idx = Math.round(pos);
      if (idx >= n) break;
      if (idx >= 0) {
        // Include narrow +/-0.5 neighborhood weight for soft bilinear transitions
        let v = profile[idx];
        if (period >= 4 && idx > 0 && idx < n - 1) {
          v = Math.max(v, 0.45 * (profile[idx - 1] + profile[idx + 1]));
        }
        boundarySum += v;
        boundaryCount++;
      }
      // Midpoint interior
      const midIdx = Math.round(pos + period * 0.5);
      if (midIdx >= 0 && midIdx < n) {
        interiorSum += profile[midIdx];
        interiorCount++;
      }
    }

    if (boundaryCount < 3 || interiorCount < 3) continue;
    const bMean = boundarySum / boundaryCount;
    const iMean = interiorSum / interiorCount;
    // Contrast between cell boundary transitions and cell interiors
    const ratio = (bMean - iMean) / (mean + 0.05);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestOffset = offset;
    }
  }

  return {score: Math.max(0, bestRatio), bestOffset};
}

/**
 * Autocorrelación normalizada 1D para detectar periodicidad fundamental.
 */
function findAutocorrelationPeaks(profile: Float32Array, maxLag: number): Array<{lag: number; score: number}> {
  const n = profile.length;
  const limit = Math.min(maxLag, Math.floor(n / 3));
  if (limit < 2) return [];

  let mean = 0;
  for (let i = 0; i < n; i++) mean += profile[i];
  mean /= n;

  let denom = 0;
  for (let i = 0; i < n; i++) {
    const d = profile[i] - mean;
    denom += d * d;
  }
  if (denom < 1e-6) return [];

  const ac = new Float32Array(limit + 1);
  for (let lag = 2; lag <= limit; lag++) {
    let num = 0;
    const m = n - lag;
    for (let i = 0; i < m; i++) {
      num += (profile[i] - mean) * (profile[i + lag] - mean);
    }
    ac[lag] = num / denom;
  }

  const peaks: Array<{lag: number; score: number}> = [];
  for (let lag = 2; lag < limit; lag++) {
    if (ac[lag] > 0.08 && ac[lag] >= ac[lag - 1] && ac[lag] >= ac[lag + 1]) {
      // Parabolic sub-integer interpolation
      const y0 = ac[lag - 1];
      const y1 = ac[lag];
      const y2 = ac[lag + 1];
      const d = y0 - 2 * y1 + y2;
      const frac = Math.abs(d) > 1e-5 ? 0.5 * (y0 - y2) / d : 0;
      const refined = Math.max(2, lag + Math.max(-0.48, Math.min(0.48, frac)));
      peaks.push({lag: refined, score: y1});
    }
  }

  peaks.sort((a, b) => b.score - a.score);
  return peaks.slice(0, 8);
}

/**
 * Estadística de longitud de segmentos homogéneos (run-length) para refuerzo de escala.
 */
function estimateRunLengthScale(buf: PixelBuffer): {runX: number; runY: number} {
  const {width, height, data} = buf;
  const maxRun = Math.min(48, Math.floor(Math.max(width, height) / 4));
  const histX = new Uint32Array(maxRun + 1);
  const histY = new Uint32Array(maxRun + 1);
  const threshold = 20;

  const stepY = Math.max(1, Math.floor(height / 64));
  for (let y = 0; y < height; y += stepY) {
    let run = 1;
    let pr = data[y * width * 4];
    let pg = data[y * width * 4 + 1];
    let pb = data[y * width * 4 + 2];
    let pa = data[y * width * 4 + 3];
    for (let x = 1; x < width; x++) {
      const i = (y * width + x) * 4;
      const diff =
        Math.abs(data[i] - pr) +
        Math.abs(data[i + 1] - pg) +
        Math.abs(data[i + 2] - pb) +
        Math.abs(data[i + 3] - pa);
      if (diff < threshold) {
        run++;
      } else {
        if (pa >= 32 && run >= 2 && run <= maxRun) histX[run]++;
        run = 1;
        pr = data[i];
        pg = data[i + 1];
        pb = data[i + 2];
        pa = data[i + 3];
      }
    }
  }

  const stepX = Math.max(1, Math.floor(width / 64));
  for (let x = 0; x < width; x += stepX) {
    let run = 1;
    let pr = data[x * 4];
    let pg = data[x * 4 + 1];
    let pb = data[x * 4 + 2];
    let pa = data[x * 4 + 3];
    for (let y = 1; y < height; y++) {
      const i = (y * width + x) * 4;
      const diff =
        Math.abs(data[i] - pr) +
        Math.abs(data[i + 1] - pg) +
        Math.abs(data[i + 2] - pb) +
        Math.abs(data[i + 3] - pa);
      if (diff < threshold) {
        run++;
      } else {
        if (pa >= 32 && run >= 2 && run <= maxRun) histY[run]++;
        run = 1;
        pr = data[i];
        pg = data[i + 1];
        pb = data[i + 2];
        pa = data[i + 3];
      }
    }
  }

  const modeOf = (hist: Uint32Array): number => {
    let best = 2;
    let bestC = 0;
    for (let i = 2; i < hist.length; i++) {
      // slight smoothing across +/-1 for non-integer scales
      const c = hist[i] + (i > 2 ? hist[i - 1] * 0.35 : 0) + (i + 1 < hist.length ? hist[i + 1] * 0.35 : 0);
      if (c > bestC) {
        bestC = c;
        best = i;
      }
    }
    return bestC > 2 ? best : 1;
  };

  return {runX: modeOf(histX), runY: modeOf(histY)};
}

function detectJpegBlocking(colEnergy: Float32Array, rowEnergy: Float32Array): number {
  if (colEnergy.length < 24 || rowEnergy.length < 24) return 0;
  let b8 = 0;
  let b8c = 0;
  let in8 = 0;
  let in8c = 0;
  for (let i = 0; i < colEnergy.length; i++) {
    if ((i + 1) % 8 === 0) {
      b8 += colEnergy[i];
      b8c++;
    } else {
      in8 += colEnergy[i];
      in8c++;
    }
  }
  for (let i = 0; i < rowEnergy.length; i++) {
    if ((i + 1) % 8 === 0) {
      b8 += rowEnergy[i];
      b8c++;
    } else {
      in8 += rowEnergy[i];
      in8c++;
    }
  }
  if (b8c === 0 || in8c === 0) return 0;
  const ratio = (b8 / b8c) / Math.max(1e-4, in8 / in8c);
  if (ratio <= 1.12) return 0;
  return Math.min(100, Math.round((ratio - 1.12) * 140));
}

function detectInterpolationAndDither(buf: PixelBuffer): {
  interpolationScore: number;
  ditherScore: number;
  partialAlphaRatio: number;
  dominantColors: RGBA[];
} {
  const {width, height, data} = buf;
  const stride = Math.max(1, Math.floor(Math.sqrt((width * height) / 14000)));
  let interpHits = 0;
  let edgeTested = 0;
  let ditherHits = 0;
  let ditherTested = 0;
  let opaqueCount = 0;
  let partialAlphaCount = 0;

  const colorFreq = new Map<number, number>();

  for (let y = 1; y < height - 1; y += stride) {
    for (let x = 1; x < width - 1; x += stride) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a > 8 && a < 247) partialAlphaCount++;
      if (a < 32) continue;
      opaqueCount++;

      // Bucketed frequency for quick dominant colors
      const qr = data[i] & 0xf8;
      const qg = data[i + 1] & 0xf8;
      const qb = data[i + 2] & 0xf8;
      const key = (qr << 16) | (qg << 8) | qb;
      colorFreq.set(key, (colorFreq.get(key) ?? 0) + 1);

      // Horizontal collinear interpolation test
      const il = i - 4;
      const ir = i + 4;
      if (data[il + 3] > 200 && data[ir + 3] > 200) {
        const diffLR =
          Math.abs(data[il] - data[ir]) +
          Math.abs(data[il + 1] - data[ir + 1]) +
          Math.abs(data[il + 2] - data[ir + 2]);
        if (diffLR > 45) {
          edgeTested++;
          const labC = rgbToOklab(data[i], data[i + 1], data[i + 2]);
          const labL = rgbToOklab(data[il], data[il + 1], data[il + 2]);
          const labR = rgbToOklab(data[ir], data[ir + 1], data[ir + 2]);
          const res = testCollinearIntermediate(labC, labL, labR, 0.045);
          if (res.isIntermediate) interpHits++;
        }
      }

      // 2x2 checkerboard parity test for ordered dithering
      const iRight = i + 4;
      const iDown = i + width * 4;
      const iDiag = iDown + 4;
      if (data[iRight + 3] > 200 && data[iDown + 3] > 200 && data[iDiag + 3] > 200) {
        const sameDiag1 =
          Math.abs(data[i] - data[iDiag]) +
            Math.abs(data[i + 1] - data[iDiag + 1]) +
            Math.abs(data[i + 2] - data[iDiag + 2]) <
          18;
        const sameDiag2 =
          Math.abs(data[iRight] - data[iDown]) +
            Math.abs(data[iRight + 1] - data[iDown + 1]) +
            Math.abs(data[iRight + 2] - data[iDown + 2]) <
          18;
        const diffCross =
          Math.abs(data[i] - data[iRight]) +
            Math.abs(data[i + 1] - data[iRight + 1]) +
            Math.abs(data[i + 2] - data[iRight + 2]) >
          28;
        ditherTested++;
        if (sameDiag1 && sameDiag2 && diffCross) {
          ditherHits++;
        }
      }
    }
  }

  const sortedDom = Array.from(colorFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k]): RGBA => [(k >>> 16) & 255, (k >>> 8) & 255, k & 255, 255]);

  const interpolationScore =
    edgeTested > 5 ? Math.min(100, Math.round((interpHits / edgeTested) * 140)) : 0;
  const ditherScore =
    ditherTested > 20 ? Math.min(100, Math.round((ditherHits / ditherTested) * 500)) : 0;
  const partialAlphaRatio =
    opaqueCount + partialAlphaCount > 0
      ? partialAlphaCount / (opaqueCount + partialAlphaCount)
      : 0;

  return {
    interpolationScore,
    ditherScore,
    partialAlphaRatio,
    dominantColors: sortedDom,
  };
}

/**
 * Ejecuta el motor de análisis completo y devuelve las mejores hipótesis de cuadrícula
 * ordenadas por puntuación de confianza real.
 */
export function analyzeImage(buf: PixelBuffer): AnalysisReport {
  const {width, height} = buf;
  const {colEnergy, rowEnergy, meanEdge} = computeGradientProfiles(buf);
  const maxPeriod = Math.min(48, Math.floor(Math.min(width, height) / 4));

  const acPeaksX = findAutocorrelationPeaks(colEnergy, maxPeriod);
  const acPeaksY = findAutocorrelationPeaks(rowEnergy, maxPeriod);
  const {runX, runY} = estimateRunLengthScale(buf);
  const jpegBlockScore = detectJpegBlocking(colEnergy, rowEnergy);
  const {interpolationScore, ditherScore, partialAlphaRatio, dominantColors} =
    detectInterpolationAndDither(buf);
  const uniqueColors = countUniqueColors(buf);

  // Build candidate periods from autocorrelation, fine sweep, and run-length
  const candidatePeriods = new Set<number>();

  // Sweep integer and half-integer periods from 2..maxPeriod
  for (let p = 2; p <= maxPeriod; p++) {
    candidatePeriods.add(p);
    if (p < 24) candidatePeriods.add(p + 0.5);
  }
  // Include refined autocorrelation peaks (handles non-integer fractional scales like 9.85, 20.6, 3.7!)
  for (const p of acPeaksX) candidatePeriods.add(Math.round(p.lag * 20) / 20);
  for (const p of acPeaksY) candidatePeriods.add(Math.round(p.lag * 20) / 20);
  if (runX >= 2) candidatePeriods.add(runX);
  if (runY >= 2) candidatePeriods.add(runY);

  // Also test exact rational divisions for common logical widths (12..96)
  for (let lw = 12; lw <= Math.min(128, Math.floor(width / 2)); lw++) {
    const p = width / lw;
    if (p >= 2 && p <= maxPeriod) {
      candidatePeriods.add(Math.round(p * 100) / 100);
    }
  }

  const scored: Array<{
    periodX: number;
    periodY: number;
    offsetX: number;
    offsetY: number;
    rawScore: number;
    method: string;
  }> = [];

  // Score square-pixel grid hypotheses first (most pixel art has scaleX ≈ scaleY)
  for (const p of candidatePeriods) {
    if (p < 1.8 || p > maxPeriod) continue;
    const sx = scorePeriodOnProfile(colEnergy, p);
    const sy = scorePeriodOnProfile(rowEnergy, p);
    if (sx.score <= 0.05 && sy.score <= 0.05) continue;

    // Fine-refine period locally in +/- 0.4 range to lock onto fractional scales!
    let bestP = p;
    let bestCombined = sx.score + sy.score;
    let bestOx = sx.bestOffset;
    let bestOy = sy.bestOffset;

    for (let dp = -0.35; dp <= 0.35; dp += 0.07) {
      const tp = p + dp;
      if (tp < 1.8 || tp > maxPeriod) continue;
      const rx = scorePeriodOnProfile(colEnergy, tp);
      const ry = scorePeriodOnProfile(rowEnergy, tp);
      const comb = rx.score + ry.score;
      if (comb > bestCombined) {
        bestCombined = comb;
        bestP = tp;
        bestOx = rx.bestOffset;
        bestOy = ry.bestOffset;
      }
    }

    // Prefer fundamental period over 2x/3x harmonics: penalize if half-period scores strongly
    let fundamentalBonus = 1.0;
    if (bestP >= 4) {
      const halfX = scorePeriodOnProfile(colEnergy, bestP * 0.5).score;
      const halfY = scorePeriodOnProfile(rowEnergy, bestP * 0.5).score;
      if (halfX + halfY > bestCombined * 0.62) {
        fundamentalBonus *= 0.45;
      }
    }

    // Bonus if close to run-length mode or autocorrelation peak
    const nearRun =
      Math.abs(bestP - runX) < 1.2 || Math.abs(bestP - runY) < 1.2 ? 1.15 : 1.0;
    const nearAc =
      acPeaksX.some((pk) => Math.abs(pk.lag - bestP) < 0.8) ||
      acPeaksY.some((pk) => Math.abs(pk.lag - bestP) < 0.8)
        ? 1.18
        : 1.0;

    // Slight bonus if period cleanly divides width or height
    const divW = Math.abs(width / bestP - Math.round(width / bestP));
    const divH = Math.abs(height / bestP - Math.round(height / bestP));
    const divBonus = divW < 0.08 && divH < 0.08 ? 1.1 : 1.0;

    const finalScore = bestCombined * fundamentalBonus * nearRun * nearAc * divBonus;

    scored.push({
      periodX: bestP,
      periodY: bestP,
      offsetX: bestOx,
      offsetY: bestOy,
      rawScore: finalScore,
      method:
        nearAc > 1.1
          ? 'Autocorrelación + Gradiente'
          : nearRun > 1.1
            ? 'Run-Length + Bordes'
            : 'Periodicidad Espectral',
    });
  }

  // Deduplicate hypotheses with identical logical (W, H)
  scored.sort((a, b) => b.rawScore - a.rawScore);
  const byDim = new Map<string, GridHypothesis>();
  const topRaw = scored[0]?.rawScore ?? 1;

  for (const item of scored) {
    const lw = Math.max(4, Math.min(512, Math.round(width / item.periodX)));
    const lh = Math.max(4, Math.min(512, Math.round(height / item.periodY)));
    const key = `${lw}x${lh}`;
    if (byDim.has(key)) continue;

    const exactScaleX = width / lw;
    const exactScaleY = height / lh;
    const nonInt =
      Math.abs(exactScaleX - Math.round(exactScaleX)) > 0.06 ||
      Math.abs(exactScaleY - Math.round(exactScaleY)) > 0.06;

    // Map rawScore to calibrated 0..99 confidence
    const rel = topRaw > 0 ? item.rawScore / topRaw : 0;
    const absQuality = Math.min(1, item.rawScore / 2.2);
    const confidence = Math.max(
      18,
      Math.min(99, Math.round((absQuality * 0.55 + rel * 0.45) * 96)),
    );

    byDim.set(key, {
      id: `hyp_${lw}_${lh}`,
      logicalW: lw,
      logicalH: lh,
      scaleX: Math.round(exactScaleX * 100) / 100,
      scaleY: Math.round(exactScaleY * 100) / 100,
      offsetX: Math.round((item.offsetX % exactScaleX) * 100) / 100,
      offsetY: Math.round((item.offsetY % exactScaleY) * 100) / 100,
      confidence,
      method: item.method,
      nonInteger: nonInt,
    });
    if (byDim.size >= 5) break;
  }

  // Always include native 1:1 hypothesis if image is already small pixel art (<= 160px)
  if (width <= 160 && height <= 160 && !byDim.has(`${width}x${height}`)) {
    const isLikelyNative = (scored[0]?.rawScore ?? 0) < 0.75 || width <= 64;
    byDim.set(`${width}x${height}`, {
      id: `hyp_native`,
      logicalW: width,
      logicalH: height,
      scaleX: 1,
      scaleY: 1,
      offsetX: 0,
      offsetY: 0,
      confidence: isLikelyNative ? 88 : 42,
      method: 'Resolución Nativa 1:1',
      nonInteger: false,
    });
  }

  const hypotheses = Array.from(byDim.values()).sort((a, b) => b.confidence - a.confidence);

  // Fallback if image is completely flat/blank
  if (hypotheses.length === 0) {
    const lw = Math.min(64, width);
    const lh = Math.max(4, Math.round((height / Math.max(1, width)) * lw));
    hypotheses.push({
      id: 'hyp_fallback',
      logicalW: lw,
      logicalH: lh,
      scaleX: Math.round((width / lw) * 100) / 100,
      scaleY: Math.round((height / lh) * 100) / 100,
      offsetX: 0,
      offsetY: 0,
      confidence: 35,
      method: 'Estimación Proporcional',
      nonInteger: true,
    });
  }

  const best = hypotheses[0];
  const edgeSharpness = Math.min(100, Math.round((meanEdge / 140) * 100));

  const summaryTags: string[] = [];
  if (best.scaleX > 1.2) {
    summaryTags.push(
      best.nonInteger
        ? `Escala no entera (~${best.scaleX.toFixed(2)}×)`
        : `Escalado ${Math.round(best.scaleX)}×`,
    );
  } else {
    summaryTags.push('Resolución nativa 1:1');
  }
  if (interpolationScore >= 25) summaryTags.push('Interpolación detectada');
  if (jpegBlockScore >= 25) summaryTags.push('Artefactos JPEG 8×8');
  if (partialAlphaRatio > 0.015) summaryTags.push('Bordes alfa parciales');
  if (ditherScore >= 25) summaryTags.push('Dithering legítimo');
  if (uniqueColors > 64) summaryTags.push(`Paleta inflada (${uniqueColors} col.)`);

  return {
    hypotheses,
    bestHypothesis: best,
    jpegBlockScore,
    interpolationScore,
    ditherScore,
    partialAlphaRatio,
    nonIntegerScale: best.nonInteger,
    uniqueColors,
    edgeSharpness,
    dominantColors,
    summaryTags,
  };
}
