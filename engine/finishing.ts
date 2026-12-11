import {
  clampByte,
  cloneBuffer,
  createBuffer,
  deltaEOklab,
  hexToRgba,
  oklabToRgb,
  rgbToOklab,
} from './color';
import {mapToPaletteWithDither} from './restoration';
import {DitherMode, PaletteEntry, PixelBuffer, RGBA} from './types';

/**
 * PixelRestore — Módulo de Acabado 1px, Limpieza Estructural, Transformaciones Lossless 1:1,
 * Paletas Curadas (OKLab), Ordenación de Paleta y Ajuste No Destructivo HSL + Contraste.
 */

export type OutlineNeighborMode = '4-way' | '8-way';
export type OutlineColorStyle = 'fixed' | 'selout';

export interface AutoOutlineOptions {
  mode: OutlineNeighborMode;
  style: OutlineColorStyle;
  fixedColor: RGBA;
  autoExpand: boolean;
}

export interface HslAdjustments {
  hue: number; // -180..180
  saturation: number; // -100..100
  lightness: number; // -50..50
  contrast: number; // -50..50
}

export const DEFAULT_HSL_ADJUSTMENTS: HslAdjustments = {
  hue: 0,
  saturation: 0,
  lightness: 0,
  contrast: 0,
};

export function isDefaultHsl(adj: HslAdjustments): boolean {
  return (
    adj.hue === 0 &&
    adj.saturation === 0 &&
    adj.lightness === 0 &&
    adj.contrast === 0
  );
}

// ============================================================================
// 1. AUTO-OUTLINE 1PX (4-way / 8-way, Fixed Color or Smart OKLab Sel-Out)
// ============================================================================
export function applyAutoOutline(
  buf: PixelBuffer,
  options: AutoOutlineOptions,
): {buffer: PixelBuffer; pixelsAdded: number; expanded: boolean} {
  let work = cloneBuffer(buf);
  let expanded = false;

  // Check if any opaque pixel touches the border and expand by 1px all around if requested
  if (options.autoExpand) {
    let touchesBorder = false;
    for (let x = 0; x < work.width && !touchesBorder; x++) {
      if (work.data[x * 4 + 3] >= 32) touchesBorder = true;
      if (work.data[((work.height - 1) * work.width + x) * 4 + 3] >= 32) {
        touchesBorder = true;
      }
    }
    for (let y = 0; y < work.height && !touchesBorder; y++) {
      if (work.data[y * work.width * 4 + 3] >= 32) touchesBorder = true;
      if (work.data[(y * work.width + work.width - 1) * 4 + 3] >= 32) {
        touchesBorder = true;
      }
    }
    if (touchesBorder && work.width + 2 <= 512 && work.height + 2 <= 512) {
      const nw = work.width + 2;
      const nh = work.height + 2;
      const padded = createBuffer(nw, nh);
      for (let y = 0; y < work.height; y++) {
        for (let x = 0; x < work.width; x++) {
          const si = (y * work.width + x) * 4;
          const di = ((y + 1) * nw + (x + 1)) * 4;
          padded.data[di] = work.data[si];
          padded.data[di + 1] = work.data[si + 1];
          padded.data[di + 2] = work.data[si + 2];
          padded.data[di + 3] = work.data[si + 3];
        }
      }
      work = padded;
      expanded = true;
    }
  }

  const out = cloneBuffer(work);
  const {width, height, data} = work;
  const oData = out.data;

  const offsets: Array<[number, number]> =
    options.mode === '4-way'
      ? [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]
      : [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ];

  let pixelsAdded = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ci = (y * width + x) * 4;
      if (data[ci + 3] >= 32) continue;

      let adjCount = 0;
      let sumL = 0;
      let sumA = 0;
      let sumB = 0;

      for (const [dx, dy] of offsets) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const ni = (ny * width + nx) * 4;
        if (data[ni + 3] >= 128) {
          adjCount++;
          if (options.style === 'selout') {
            const lab = rgbToOklab(data[ni], data[ni + 1], data[ni + 2]);
            sumL += lab[0];
            sumA += lab[1];
            sumB += lab[2];
          }
        }
      }

      if (adjCount === 0) continue;

      if (options.style === 'fixed') {
        oData[ci] = options.fixedColor[0];
        oData[ci + 1] = options.fixedColor[1];
        oData[ci + 2] = options.fixedColor[2];
        oData[ci + 3] = 255;
      } else {
        // Intelligent OKLab Sel-Out: darker luminance + subtle hue-shift toward rich cool shadow
        const avgL = sumL / adjCount;
        const avgA = sumA / adjCount;
        const avgB = sumB / adjCount;

        const outL = Math.max(0.11, Math.min(0.42, avgL * 0.43 + 0.04));
        const chroma = Math.hypot(avgA, avgB);
        const angle = Math.atan2(avgB, avgA);
        // Subtle hue shift toward deep indigo/violet shadow (-0.18 rad if warm, +0.12 if cool green)
        const shift = avgB > 0 ? -0.22 : 0.14;
        const nextChroma = Math.min(0.16, chroma * 0.88 + 0.015);
        const outA = Math.cos(angle + shift) * nextChroma;
        const outB = Math.sin(angle + shift) * nextChroma - 0.014;
        const [r, g, b] = oklabToRgb(outL, outA, outB);

        oData[ci] = r;
        oData[ci + 1] = g;
        oData[ci + 2] = b;
        oData[ci + 3] = 255;
      }
      pixelsAdded++;
    }
  }

  return {buffer: out, pixelsAdded, expanded};
}

// ============================================================================
// 2. FLOATING DUST / ISOLATED ISLAND CLEANER
// ============================================================================
export function cleanFloatingIslands(
  buf: PixelBuffer,
  maxIslandPixels: number,
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; removedIslands: number; removedPixels: number} {
  const out = cloneBuffer(buf);
  const {width, height, data} = out;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const components: number[][] = [];

  for (let p = 0; p < total; p++) {
    if (visited[p] || data[p * 4 + 3] < 32) continue;
    let head = 0;
    let tail = 0;
    visited[p] = 1;
    queue[tail++] = p;
    const pixels: number[] = [];

    while (head < tail) {
      const cur = queue[head++];
      pixels.push(cur);
      const cx = cur % width;
      const cy = (cur - cx) / width;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const np = ny * width + nx;
          if (!visited[np] && data[np * 4 + 3] >= 32) {
            visited[np] = 1;
            queue[tail++] = np;
          }
        }
      }
    }
    components.push(pixels);
  }

  if (components.length <= 1) {
    return {buffer: out, removedIslands: 0, removedPixels: 0};
  }

  // Always keep the main (largest) component intact
  let largestIdx = 0;
  for (let i = 1; i < components.length; i++) {
    if (components[i].length > components[largestIdx].length) {
      largestIdx = i;
    }
  }

  const limit = Math.max(1, Math.min(24, Math.round(maxIslandPixels)));
  let removedIslands = 0;
  let removedPixels = 0;

  for (let i = 0; i < components.length; i++) {
    if (i === largestIdx) continue;
    const comp = components[i];
    if (comp.length <= limit) {
      let anyProtected = false;
      if (protectMask && protectMask.length === total) {
        for (const p of comp) {
          if (protectMask[p]) {
            anyProtected = true;
            break;
          }
        }
      }
      if (anyProtected) continue;
      removedIslands++;
      for (const p of comp) {
        const idx = p * 4;
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        removedPixels++;
      }
    }
  }

  return {buffer: out, removedIslands, removedPixels};
}

// ============================================================================
// 3. EDGE HALO DECONTAMINATION (Un-premultiply & Interior Spill Replacement)
// ============================================================================
export function decontaminateEdgeFringe(
  buf: PixelBuffer,
  bgColor: RGBA | null,
  strength0to100 = 85,
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; cleanedPixels: number} {
  const out = cloneBuffer(buf);
  const {width, height, data} = buf;
  const oData = out.data;
  const factor = Math.max(0, Math.min(1, strength0to100 / 100));
  if (factor <= 0) return {buffer: out, cleanedPixels: 0};

  const bgLab = bgColor ? rgbToOklab(bgColor[0], bgColor[1], bgColor[2]) : null;

  // Identify interior solid pixels (opaque pixels NOT touching transparency)
  const isInterior = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (data[p * 4 + 3] < 248) continue;
      let touchesTrans = false;
      for (let dy = -1; dy <= 1 && !touchesTrans; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            touchesTrans = true;
            break;
          }
          if (data[(ny * width + nx) * 4 + 3] < 240) {
            touchesTrans = true;
            break;
          }
        }
      }
      if (!touchesTrans) isInterior[p] = 1;
    }
  }

  let cleanedPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (protectMask && protectMask[p]) continue;
      const ci = p * 4;
      const a = data[ci + 3];
      if (a < 16) continue;

      const isSemiAlpha = a < 248;
      const isEdgePixel = !isInterior[p];

      if (!isSemiAlpha && !isEdgePixel) continue;

      // Gather interior solid neighbors (prefer strictly interior, fallback to solid non-matching-bg)
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const np = ny * width + nx;
          const ni = np * 4;
          if (data[ni + 3] < 248) continue;
          const w = isInterior[np] ? 3 : 1;
          sr += data[ni] * w;
          sg += data[ni + 1] * w;
          sb += data[ni + 2] * w;
          sw += w;
        }
      }

      if (isSemiAlpha) {
        let nr = data[ci];
        let ng = data[ci + 1];
        let nb = data[ci + 2];

        if (bgColor && a >= 40) {
          // Exact matte un-premultiplication against selected bgColor
          const af = a / 255;
          nr = clampByte((data[ci] - (1 - af) * bgColor[0]) / af);
          ng = clampByte((data[ci + 1] - (1 - af) * bgColor[1]) / af);
          nb = clampByte((data[ci + 2] - (1 - af) * bgColor[2]) / af);
        }

        if (sw > 0) {
          const ir = sr / sw;
          const ig = sg / sw;
          const ib = sb / sw;
          const blend = bgColor ? factor * 0.55 : factor;
          nr = clampByte(nr * (1 - blend) + ir * blend);
          ng = clampByte(ng * (1 - blend) + ig * blend);
          nb = clampByte(nb * (1 - blend) + ib * blend);
        }

        oData[ci] = nr;
        oData[ci + 1] = ng;
        oData[ci + 2] = nb;
        oData[ci + 3] = a >= 128 ? 255 : 0;
        if (oData[ci + 3] === 0) {
          oData[ci] = 0;
          oData[ci + 1] = 0;
          oData[ci + 2] = 0;
        }
        cleanedPixels++;
      } else if (isEdgePixel && sw > 0) {
        // Check if this opaque edge pixel is contaminated by background matte (bright/pale fringe or close to bgColor)
        const cLab = rgbToOklab(data[ci], data[ci + 1], data[ci + 2]);
        const ir = clampByte(sr / sw);
        const ig = clampByte(sg / sw);
        const ib = clampByte(sb / sw);
        const iLab = rgbToOklab(ir, ig, ib);

        let contaminated = false;
        if (bgLab) {
          const dToBg = deltaEOklab(cLab, bgLab);
          const iToBg = deltaEOklab(iLab, bgLab);
          // Closer to background than the interior is, indicating matte spill
          if (dToBg < 0.24 && dToBg < iToBg * 0.85) {
            contaminated = true;
          }
        } else {
          // Without explicit bgColor: detect washed-out light/white fringe bordering darker interior
          if (cLab[0] > iLab[0] + 0.16 && cLab[0] > 0.62) {
            contaminated = true;
          }
        }

        if (contaminated) {
          oData[ci] = clampByte(data[ci] * (1 - factor) + ir * factor);
          oData[ci + 1] = clampByte(data[ci + 1] * (1 - factor) + ig * factor);
          oData[ci + 2] = clampByte(data[ci + 2] * (1 - factor) + ib * factor);
          cleanedPixels++;
        }
      }
    }
  }

  return {buffer: out, cleanedPixels};
}

// ============================================================================
// 4. LOSSLESS 1:1 CANVAS TRANSFORMS
// ============================================================================
export function flipBufferHorizontal(buf: PixelBuffer): PixelBuffer {
  const {width, height, data} = buf;
  const out = createBuffer(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const di = (y * width + (width - 1 - x)) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function flipBufferVertical(buf: PixelBuffer): PixelBuffer {
  const {width, height, data} = buf;
  const out = createBuffer(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const di = ((height - 1 - y) * width + x) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function rotateBuffer90CW(buf: PixelBuffer): PixelBuffer {
  const {width, height, data} = buf;
  const nw = height;
  const nh = width;
  const out = createBuffer(nw, nh);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const nx = height - 1 - y;
      const ny = x;
      const di = (ny * nw + nx) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function rotateBuffer90CCW(buf: PixelBuffer): PixelBuffer {
  const {width, height, data} = buf;
  const nw = height;
  const nh = width;
  const out = createBuffer(nw, nh);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const nx = y;
      const ny = width - 1 - x;
      const di = (ny * nw + nx) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function trimBufferWithMargin(buf: PixelBuffer, margin = 0): PixelBuffer {
  const {width, height, data} = buf;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] >= 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return cloneBuffer(buf);

  const m = Math.max(0, Math.min(8, Math.round(margin)));
  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const nw = Math.min(512, contentW + m * 2);
  const nh = Math.min(512, contentH + m * 2);
  const out = createBuffer(nw, nh);

  for (let y = 0; y < contentH; y++) {
    for (let x = 0; x < contentW; x++) {
      const si = ((minY + y) * width + (minX + x)) * 4;
      const dx = x + m;
      const dy = y + m;
      if (dx >= nw || dy >= nh) continue;
      const di = (dy * nw + dx) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function centerSpriteInBuffer(buf: PixelBuffer): PixelBuffer {
  const {width, height, data} = buf;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] >= 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return cloneBuffer(buf);

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const targetX = Math.floor((width - contentW) / 2);
  const targetY = Math.floor((height - contentH) / 2);

  if (targetX === minX && targetY === minY) return cloneBuffer(buf);

  const out = createBuffer(width, height);
  for (let y = 0; y < contentH; y++) {
    for (let x = 0; x < contentW; x++) {
      const si = ((minY + y) * width + (minX + x)) * 4;
      const di = ((targetY + y) * width + (targetX + x)) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

export function padBufferToCanvas(
  buf: PixelBuffer,
  mode: 'square' | 'pow2',
): PixelBuffer {
  const maxDim = Math.max(buf.width, buf.height);
  let targetW = maxDim;
  let targetH = maxDim;

  if (mode === 'pow2') {
    let p2 = 8;
    while (p2 < maxDim && p2 < 512) p2 *= 2;
    targetW = p2;
    targetH = p2;
  }

  targetW = Math.min(512, Math.max(buf.width, targetW));
  targetH = Math.min(512, Math.max(buf.height, targetH));

  if (targetW === buf.width && targetH === buf.height) {
    return cloneBuffer(buf);
  }

  const out = createBuffer(targetW, targetH);
  const ox = Math.floor((targetW - buf.width) / 2);
  const oy = Math.floor((targetH - buf.height) / 2);

  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const si = (y * buf.width + x) * 4;
      const di = ((oy + y) * targetW + (ox + x)) * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
    }
  }
  return out;
}

export function nudgeBuffer1px(
  buf: PixelBuffer,
  dx: number,
  dy: number,
  wrap: boolean,
): PixelBuffer {
  const {width, height, data} = buf;
  const out = createBuffer(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let nx = x + dx;
      let ny = y + dy;
      if (wrap) {
        nx = ((nx % width) + width) % width;
        ny = ((ny % height) + height) % height;
      } else if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        continue;
      }
      const si = (y * width + x) * 4;
      const di = (ny * width + nx) * 4;
      out.data[di] = data[si];
      out.data[di + 1] = data[si + 1];
      out.data[di + 2] = data[si + 2];
      out.data[di + 3] = data[si + 3];
    }
  }
  return out;
}

// ============================================================================
// 5. PALETTE SORTING & CURATED GAME-DEV PALETTES (OKLab Remap)
// ============================================================================
export type PaletteSortMode = 'frequency' | 'luminance' | 'hue' | 'custom';

function rgbToHslRaw(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

export function sortPaletteEntries(
  palette: PaletteEntry[],
  mode: PaletteSortMode,
  customOrder?: string[],
): PaletteEntry[] {
  const copy = [...palette];
  if (mode === 'custom' && customOrder && customOrder.length > 0) {
    const orderIndex = new Map<string, number>();
    customOrder.forEach((hex, idx) => orderIndex.set(hex.toUpperCase(), idx));
    return copy.sort((a, b) => {
      const ia = orderIndex.get(a.hex.toUpperCase());
      const ib = orderIndex.get(b.hex.toUpperCase());
      if (ia !== undefined && ib !== undefined) return ia - ib;
      if (ia !== undefined) return -1;
      if (ib !== undefined) return 1;
      return b.count - a.count;
    });
  }
  if (mode === 'frequency') {
    return copy.sort((a, b) => b.count - a.count);
  }
  if (mode === 'luminance') {
    return copy.sort((a, b) => {
      const la = rgbToOklab(a.rgba[0], a.rgba[1], a.rgba[2])[0];
      const lb = rgbToOklab(b.rgba[0], b.rgba[1], b.rgba[2])[0];
      return la - lb;
    });
  }
  // Hue sort: group near-neutrals cleanly at the start sorted by luminance, then chromatic by hue -> luma
  return copy.sort((a, b) => {
    const [ha, sa, la] = rgbToHslRaw(a.rgba[0], a.rgba[1], a.rgba[2]);
    const [hb, sb, lb] = rgbToHslRaw(b.rgba[0], b.rgba[1], b.rgba[2]);
    const aNeutral = sa < 0.09;
    const bNeutral = sb < 0.09;
    if (aNeutral && bNeutral) return la - lb;
    if (aNeutral) return -1;
    if (bNeutral) return 1;
    if (Math.abs(ha - hb) > 0.02) return ha - hb;
    return la - lb;
  });
}

export interface CuratedPalettePreset {
  id: string;
  label: string;
  colors: string[];
}

export const CURATED_PALETTES: CuratedPalettePreset[] = [
  {
    id: 'retro16',
    label: 'Retro 16',
    colors: [
      '#14101B',
      '#2E294E',
      '#544F7A',
      '#8D89A6',
      '#D6D4E0',
      '#F7F6FB',
      '#9E2A2B',
      '#E05A47',
      '#F4A259',
      '#F6E27F',
      '#2B6E4C',
      '#58B368',
      '#22577A',
      '#38A3A5',
      '#72DDF7',
      '#C77DFF',
    ],
  },
  {
    id: 'handheldGreen4',
    label: 'Portátil Verde 4',
    colors: ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'],
  },
  {
    id: 'fantasy16',
    label: 'Fantasía 16',
    colors: [
      '#120F1D',
      '#2A1E3D',
      '#4B366B',
      '#7C5FA3',
      '#C9B6E4',
      '#FBF5E6',
      '#6E1D33',
      '#BF3B4E',
      '#E68A3E',
      '#F7D154',
      '#264D3E',
      '#4E9A6E',
      '#1D3E66',
      '#367BB5',
      '#6EC6E6',
      '#A66E4E',
    ],
  },
  {
    id: 'warmEarth16',
    label: 'Tierra Cálida 16',
    colors: [
      '#1A1412',
      '#362620',
      '#593D31',
      '#845A45',
      '#B58363',
      '#DFB895',
      '#F7E4CE',
      '#7A2E2A',
      '#B84A39',
      '#DE7B42',
      '#EAB559',
      '#3D4F35',
      '#647D4E',
      '#94A86B',
      '#4A5D6E',
      '#8299A8',
    ],
  },
  {
    id: 'pastel16',
    label: 'Pastel 16',
    colors: [
      '#2E293A',
      '#544B66',
      '#8C82A1',
      '#CFC9DB',
      '#FFF9F5',
      '#F5A3B7',
      '#FFCAD4',
      '#F8B89A',
      '#FDE2A8',
      '#C7E8B6',
      '#99D9C2',
      '#9CD3F5',
      '#B8C0FF',
      '#D7B5F8',
      '#E899DC',
      '#D6A99A',
    ],
  },
  {
    id: 'grayscale8',
    label: 'Escala Grises 8',
    colors: [
      '#0D0F14',
      '#222732',
      '#3D4556',
      '#5F6A7E',
      '#8490A5',
      '#ACB6C8',
      '#D4DCE8',
      '#F4F7FB',
    ],
  },
];

export function remapBufferToPalettePreset(
  buf: PixelBuffer,
  presetHexes: string[],
  lockedHexes: string[],
  ditherMode: DitherMode,
  ditherStrength: number,
  ditherDensity: number,
  protectMask?: Uint8Array,
): PixelBuffer {
  const uniqueHexes = Array.from(
    new Set([
      ...lockedHexes.map((h) => h.toUpperCase()),
      ...presetHexes.map((h) => h.toUpperCase()),
    ]),
  );
  const rgbaList: RGBA[] = uniqueHexes.map((h) => hexToRgba(h, 255));
  return mapToPaletteWithDither(
    buf,
    rgbaList,
    ditherMode,
    ditherStrength,
    ditherDensity,
    protectMask,
  );
}

// ============================================================================
// 6. NON-DESTRUCTIVE HSL + CONTRAST COLOR GRADING
// ============================================================================
function hslToRgbUnit(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(hue + 1 / 3), hue2rgb(hue), hue2rgb(hue - 1 / 3)];
}

export function applyHslContrast(
  buf: PixelBuffer,
  adj: HslAdjustments,
  protectMask?: Uint8Array | null,
): PixelBuffer {
  if (isDefaultHsl(adj)) return cloneBuffer(buf);
  const out = cloneBuffer(buf);
  const d = out.data;
  const total = out.width * out.height;

  const hShift = adj.hue / 360;
  const sShift = adj.saturation / 100;
  const lShift = adj.lightness / 100;
  // Smooth perceptual contrast curve: -50 -> 0.5x, 0 -> 1.0x, +50 -> 1.85x
  const cFactor =
    adj.contrast >= 0
      ? 1 + (adj.contrast / 50) * 0.85
      : Math.max(0.25, 1 + (adj.contrast / 50) * 0.65);

  for (let p = 0; p < total; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (d[i + 3] < 16) continue;

    const [h, s, l] = rgbToHslRaw(d[i], d[i + 1], d[i + 2]);
    const nh = h + hShift;
    const ns =
      sShift >= 0
        ? Math.min(1, s + (1 - s) * sShift)
        : Math.max(0, s * (1 + sShift));
    const nl = Math.max(0, Math.min(1, l + lShift));

    let [r, g, b] = hslToRgbUnit(nh, ns, nl);
    if (adj.contrast !== 0) {
      r = (r - 0.5) * cFactor + 0.5;
      g = (g - 0.5) * cFactor + 0.5;
      b = (b - 0.5) * cFactor + 0.5;
    }

    d[i] = clampByte(r * 255);
    d[i + 1] = clampByte(g * 255);
    d[i + 2] = clampByte(b * 255);
  }

  return out;
}
