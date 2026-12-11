import {OKLab, PixelBuffer, RGBA} from './types';

/**
 * PixelRestore — Conversión cromática perceptual OKLab y utilidades de color.
 * Implementación exacta de Björn Ottosson (OKLab) sin dependencias externas.
 */

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function packRGBA(r: number, g: number, b: number, a: number): number {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}

export function unpackRGBA(packed: number): RGBA {
  return [
    packed & 255,
    (packed >>> 8) & 255,
    (packed >>> 16) & 255,
    (packed >>> 24) & 255,
  ];
}

export function rgbaToHex(r: number, g: number, b: number): string {
  const h = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
      alpha,
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
    alpha,
  ];
}

// LUT for fast sRGB -> Linear conversion
const SRGB_TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LIN[i] =
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(c: number): number {
  if (c <= 0) return 0;
  if (c >= 1) return 255;
  const s =
    c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clampByte(s * 255);
}

export function rgbToOklab(r: number, g: number, b: number): OKLab {
  const lr = SRGB_TO_LIN[r & 255];
  const lg = SRGB_TO_LIN[g & 255];
  const lb = SRGB_TO_LIN[b & 255];

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return [linearToSrgbByte(lr), linearToSrgbByte(lg), linearToSrgbByte(lb)];
}

export function deltaEOklab(c1: OKLab, c2: OKLab): number {
  const dL = c1[0] - c2[0];
  const da = c1[1] - c2[1];
  const db = c1[2] - c2[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function rgbDeltaE(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  if (r1 === r2 && g1 === g2 && b1 === b2) return 0;
  return deltaEOklab(rgbToOklab(r1, g1, b1), rgbToOklab(r2, g2, b2));
}

/**
 * Determina si el color C es un color interpolado colineal entre A y B en OKLab.
 * Devuelve { isIntermediate, t, perpDist, closerToA }
 */
export function testCollinearIntermediate(
  labC: OKLab,
  labA: OKLab,
  labB: OKLab,
  maxPerpDist: number,
): {isIntermediate: boolean; t: number; perpDist: number; distAB: number} {
  const vx = labB[0] - labA[0];
  const vy = labB[1] - labA[1];
  const vz = labB[2] - labA[2];
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq < 0.0008) {
    return {isIntermediate: false, t: 0, perpDist: 1, distAB: 0};
  }
  const wx = labC[0] - labA[0];
  const wy = labC[1] - labA[1];
  const wz = labC[2] - labA[2];
  const t = (wx * vx + wy * vy + wz * vz) / lenSq;
  if (t <= 0.08 || t >= 0.92) {
    return {isIntermediate: false, t, perpDist: 1, distAB: Math.sqrt(lenSq)};
  }
  const px = labA[0] + t * vx - labC[0];
  const py = labA[1] + t * vy - labC[1];
  const pz = labA[2] + t * vz - labC[2];
  const perpDist = Math.sqrt(px * px + py * py + pz * pz);
  return {
    isIntermediate: perpDist <= maxPerpDist,
    t,
    perpDist,
    distAB: Math.sqrt(lenSq),
  };
}

export function cloneBuffer(buf: PixelBuffer): PixelBuffer {
  return {
    width: buf.width,
    height: buf.height,
    data: new Uint8ClampedArray(buf.data),
  };
}

export function createBuffer(width: number, height: number): PixelBuffer {
  return {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  };
}

export function countUniqueColors(buf: PixelBuffer, alphaCut = 16): number {
  const seen = new Set<number>();
  const d = buf.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < alphaCut) continue;
    seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  }
  return seen.size;
}
