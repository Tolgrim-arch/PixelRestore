import {cloneBuffer, createBuffer} from './color';
import {
  PixelBuffer,
  Rect,
  RGBA,
  SpriteSlice,
  SpritesheetGridConfig,
} from './types';

/**
 * PixelRestore — PixelEditor, SelectionEngine, SpriteSheetProcessor & Fallback Sample Sprites.
 * Todas las herramientas operan estrictamente a resolución lógica 1:1 sin antialiasing.
 */

export function hasAnySelection(mask: Uint8Array | null | undefined): boolean {
  if (!mask) return false;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) return true;
  }
  return false;
}

export function setPixel(
  buf: PixelBuffer,
  x: number,
  y: number,
  color: RGBA,
  symH = false,
  symV = false,
  protectMask?: Uint8Array,
  brushSize: 1 | 2 | 3 = 1,
  selectionMask?: Uint8Array | null,
  wrap = false,
): void {
  const activeSel = hasAnySelection(selectionMask) ? selectionMask : null;
  const plotOne = (rawX: number, rawY: number) => {
    let px = rawX;
    let py = rawY;
    if (wrap) {
      px = ((px % buf.width) + buf.width) % buf.width;
      py = ((py % buf.height) + buf.height) % buf.height;
    } else if (px < 0 || py < 0 || px >= buf.width || py >= buf.height) {
      return;
    }
    const p = py * buf.width + px;
    if (protectMask && protectMask[p]) return;
    if (activeSel && !activeSel[p]) return;
    const i = p * 4;
    buf.data[i] = color[0];
    buf.data[i + 1] = color[1];
    buf.data[i + 2] = color[2];
    buf.data[i + 3] = color[3];
  };
  const plotStamp = (cx: number, cy: number) => {
    if (brushSize === 1) {
      plotOne(cx, cy);
      return;
    }
    const start = brushSize === 3 ? -1 : 0;
    const end = 1;
    for (let dy = start; dy <= end; dy++) {
      for (let dx = start; dx <= end; dx++) {
        plotOne(cx + dx, cy + dy);
      }
    }
  };
  const baseX = wrap ? ((x % buf.width) + buf.width) % buf.width : x;
  const baseY = wrap ? ((y % buf.height) + buf.height) % buf.height : y;
  plotStamp(baseX, baseY);
  if (symH) plotStamp(buf.width - 1 - baseX, baseY);
  if (symV) plotStamp(baseX, buf.height - 1 - baseY);
  if (symH && symV) plotStamp(buf.width - 1 - baseX, buf.height - 1 - baseY);
}

export function getPixel(buf: PixelBuffer, x: number, y: number): RGBA {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return [0, 0, 0, 0];
  const i = (y * buf.width + x) * 4;
  return [buf.data[i], buf.data[i + 1], buf.data[i + 2], buf.data[i + 3]];
}

/** Calcula los puntos discretos de una línea Bresenham */
export function getBresenhamPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Array<{x: number; y: number}> {
  const pts: Array<{x: number; y: number}> = [];
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  for (let steps = 0; steps < 2048; steps++) {
    pts.push({x: cx, y: cy});
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

/**
 * Algoritmo auténtico Pixel-Perfect (eliminación de esquinas en L durante trazos a mano alzada).
 * Elimina píxeles redundantes que forman un codo 90° de 1px entre dos puntos diagonales adyacentes.
 */
export function filterPixelPerfectPoints(
  rawPoints: Array<{x: number; y: number}>,
): Array<{x: number; y: number}> {
  if (rawPoints.length < 3) return rawPoints;
  const out: Array<{x: number; y: number}> = [rawPoints[0]];
  let i = 1;
  while (i < rawPoints.length) {
    if (i < rawPoints.length - 1) {
      const prev = out[out.length - 1];
      const cur = rawPoints[i];
      const next = rawPoints[i + 1];
      const isCorner =
        Math.abs(prev.x - next.x) === 1 &&
        Math.abs(prev.y - next.y) === 1 &&
        ((cur.x === prev.x && cur.y === next.y) ||
          (cur.y === prev.y && cur.x === next.x));
      if (isCorner) {
        i++;
        continue;
      }
    }
    const last = out[out.length - 1];
    if (last.x !== rawPoints[i].x || last.y !== rawPoints[i].y) {
      out.push(rawPoints[i]);
    }
    i++;
  }
  return out;
}

/** Línea Bresenham exacta sin antialiasing */
export function drawLineBresenham(
  buf: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  symH = false,
  symV = false,
  protectMask?: Uint8Array,
  brushSize: 1 | 2 | 3 = 1,
  selectionMask?: Uint8Array | null,
  wrap = false,
): void {
  const pts = getBresenhamPoints(x0, y0, x1, y1);
  for (const pt of pts) {
    setPixel(buf, pt.x, pt.y, color, symH, symV, protectMask, brushSize, selectionMask, wrap);
  }
}

export function drawRectPixel(
  buf: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  filled = false,
  symH = false,
  symV = false,
  protectMask?: Uint8Array,
  wrap = false,
): void {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (filled || x === minX || x === maxX || y === minY || y === maxY) {
        setPixel(buf, x, y, color, symH, symV, protectMask, 1, null, wrap);
      }
    }
  }
}

/** Elipse pixel art por muestreo exacto sin antialiasing */
export function drawEllipsePixel(
  buf: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA,
  symH = false,
  symV = false,
  protectMask?: Uint8Array,
  wrap = false,
): void {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const rx = Math.max(0.5, Math.abs(x1 - x0) * 0.5);
  const ry = Math.max(0.5, Math.abs(y1 - y0) * 0.5);
  const steps = Math.max(16, Math.ceil(Math.PI * 2 * Math.max(rx, ry) * 2));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * rx);
    const py = Math.round(cy + Math.sin(a) * ry);
    setPixel(buf, px, py, color, symH, symV, protectMask, 1, null, wrap);
  }
}

export interface FloodFillOptions {
  mode?: 'paint' | 'erase';
  tolerance?: number; // 0..80 (Euclidean RGB distance scaled cleanly)
  contiguous?: boolean;
  protectMask?: Uint8Array | null;
  selectionMask?: Uint8Array | null;
}

/**
 * Relleno por cubeta (Flood Fill 4-conectado o Global).
 * Soporta modo Pintar y modo Borrar (rgba 0,0,0,0), tolerancia perceptual/euclidiana RGB (0..80),
 * modo contiguo vs global, y respeto estricto de máscaras de selección y protección.
 */
export function floodFillPixel(
  buf: PixelBuffer,
  startX: number,
  startY: number,
  color: RGBA,
  optionsOrProtectMask?: FloodFillOptions | Uint8Array,
): number {
  if (startX < 0 || startY < 0 || startX >= buf.width || startY >= buf.height) return 0;

  const opts: FloodFillOptions =
    optionsOrProtectMask instanceof Uint8Array
      ? {protectMask: optionsOrProtectMask}
      : optionsOrProtectMask ?? {};

  const mode = opts.mode ?? 'paint';
  const fillRGBA: RGBA = mode === 'erase' ? [0, 0, 0, 0] : color;
  const tolerance = Math.max(0, Math.min(80, opts.tolerance ?? 4));
  const contiguous = opts.contiguous ?? true;
  const protectMask = opts.protectMask ?? null;
  const selectionMask = hasAnySelection(opts.selectionMask) ? opts.selectionMask! : null;

  const startP = startY * buf.width + startX;
  if (protectMask && protectMask[startP]) return 0;
  if (selectionMask && !selectionMask[startP]) return 0;

  const target = getPixel(buf, startX, startY);
  if (mode === 'erase' && target[3] === 0) return 0;
  if (
    tolerance === 0 &&
    target[0] === fillRGBA[0] &&
    target[1] === fillRGBA[1] &&
    target[2] === fillRGBA[2] &&
    target[3] === fillRGBA[3]
  ) {
    return 0;
  }

  // Perceptual/Euclidean RGB tolerance threshold (0 => exact, 80 => ~192 Euclidean RGB)
  const maxRgbDist = tolerance === 0 ? 0 : tolerance * 2.4;
  const maxAlphaDiff = tolerance === 0 ? 0 : Math.min(240, 12 + tolerance * 2.5);
  const seedTransparent = target[3] < 16;

  const {width, height, data} = buf;
  const matchesSeed = (i: number): boolean => {
    const a = data[i + 3];
    if (seedTransparent) {
      return a < 16 + tolerance * 1.5;
    }
    if (a < 16) return false;
    if (Math.abs(a - target[3]) > maxAlphaDiff) return false;
    const dr = data[i] - target[0];
    const dg = data[i + 1] - target[1];
    const db = data[i + 2] - target[2];
    return Math.hypot(dr, dg, db) <= maxRgbDist;
  };

  let modified = 0;

  if (!contiguous) {
    const total = width * height;
    for (let p = 0; p < total; p++) {
      if (protectMask && protectMask[p]) continue;
      if (selectionMask && !selectionMask[p]) continue;
      const i = p * 4;
      if (!matchesSeed(i)) continue;
      if (
        data[i] !== fillRGBA[0] ||
        data[i + 1] !== fillRGBA[1] ||
        data[i + 2] !== fillRGBA[2] ||
        data[i + 3] !== fillRGBA[3]
      ) {
        data[i] = fillRGBA[0];
        data[i + 1] = fillRGBA[1];
        data[i + 2] = fillRGBA[2];
        data[i + 3] = fillRGBA[3];
        modified++;
      }
    }
    return modified;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [startP];

  while (stack.length > 0) {
    const p = stack.pop()!;
    if (visited[p]) continue;
    visited[p] = 1;
    if (protectMask && protectMask[p]) continue;
    if (selectionMask && !selectionMask[p]) continue;

    const i = p * 4;
    if (!matchesSeed(i)) continue;

    if (
      data[i] !== fillRGBA[0] ||
      data[i + 1] !== fillRGBA[1] ||
      data[i + 2] !== fillRGBA[2] ||
      data[i + 3] !== fillRGBA[3]
    ) {
      data[i] = fillRGBA[0];
      data[i + 1] = fillRGBA[1];
      data[i + 2] = fillRGBA[2];
      data[i + 3] = fillRGBA[3];
      modified++;
    }

    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) stack.push(p - 1);
    if (x + 1 < width) stack.push(p + 1);
    if (y > 0) stack.push(p - width);
    if (y + 1 < height) stack.push(p + width);
  }
  return modified;
}

/** Borra todos los píxeles de una máscara de selección a transparencia total rgba(0,0,0,0) */
export function eraseSelection(
  buf: PixelBuffer,
  selectionMask: Uint8Array,
  protectMask?: Uint8Array | null,
): {buffer: PixelBuffer; clearedCount: number} {
  const out = cloneBuffer(buf);
  const total = out.width * out.height;
  let clearedCount = 0;
  for (let p = 0; p < total; p++) {
    if (!selectionMask[p]) continue;
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (out.data[i + 3] > 0) {
      out.data[i] = 0;
      out.data[i + 1] = 0;
      out.data[i + 2] = 0;
      out.data[i + 3] = 0;
      clearedCount++;
    }
  }
  return {buffer: out, clearedCount};
}

/** Invierte una máscara de selección */
export function invertSelectionMask(
  selectionMask: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const next = new Uint8Array(width * height);
  for (let i = 0; i < next.length; i++) {
    next[i] = selectionMask[i] ? 0 : 1;
  }
  return next;
}

/** Reemplazo global de color */
export function replaceGlobalColor(
  buf: PixelBuffer,
  from: RGBA,
  to: RGBA,
  tolerance = 8,
  protectMask?: Uint8Array,
): PixelBuffer {
  const out = cloneBuffer(buf);
  const d = out.data;
  for (let p = 0; p < out.width * out.height; p++) {
    if (protectMask && protectMask[p]) continue;
    const i = p * 4;
    if (from[3] < 16 && d[i + 3] < 16) continue;
    const diff =
      Math.abs(d[i] - from[0]) +
      Math.abs(d[i + 1] - from[1]) +
      Math.abs(d[i + 2] - from[2]);
    if (diff <= tolerance && d[i + 3] >= 32) {
      d[i] = to[0];
      d[i + 1] = to[1];
      d[i + 2] = to[2];
      d[i + 3] = to[3];
    }
  }
  return out;
}

/** Selección por varita mágica contigua o por color global (distancia euclidiana RGB) */
export function buildSelectionMask(
  buf: PixelBuffer,
  startX: number,
  startY: number,
  contiguous: boolean,
  tolerance = 14,
): Uint8Array {
  const {width, height, data} = buf;
  const mask = new Uint8Array(width * height);
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) return mask;
  const target = getPixel(buf, startX, startY);
  const tol = Math.max(0, Math.min(80, tolerance));
  const maxRgbDist = tol === 0 ? 0 : tol * 2.4;
  const seedTransparent = target[3] < 16;

  const match = (i: number) => {
    const a = data[i + 3];
    if (seedTransparent) return a < 16 + tol * 1.5;
    if (a < 16) return false;
    const dr = data[i] - target[0];
    const dg = data[i + 1] - target[1];
    const db = data[i + 2] - target[2];
    return Math.hypot(dr, dg, db) <= maxRgbDist;
  };

  if (!contiguous) {
    for (let p = 0; p < width * height; p++) {
      if (match(p * 4)) mask[p] = 1;
    }
    return mask;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [startY * width + startX];
  while (stack.length > 0) {
    const p = stack.pop()!;
    if (visited[p]) continue;
    visited[p] = 1;
    if (!match(p * 4)) continue;
    mask[p] = 1;
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) stack.push(p - 1);
    if (x + 1 < width) stack.push(p + 1);
    if (y > 0) stack.push(p - width);
    if (y + 1 < height) stack.push(p + width);
  }
  return mask;
}

/** Desplazar píxeles seleccionados dentro del lienzo lógico */
export function moveSelectedPixels(
  buf: PixelBuffer,
  mask: Uint8Array,
  dx: number,
  dy: number,
): {buffer: PixelBuffer; newMask: Uint8Array} {
  const {width, height} = buf;
  const out = cloneBuffer(buf);
  const newMask = new Uint8Array(width * height);

  // Clear old positions
  for (let p = 0; p < width * height; p++) {
    if (mask[p]) {
      const i = p * 4;
      out.data[i] = 0;
      out.data[i + 1] = 0;
      out.data[i + 2] = 0;
      out.data[i + 3] = 0;
    }
  }
  // Paste at offset
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (!mask[p]) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const np = ny * width + nx;
      const si = p * 4;
      const di = np * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
      newMask[np] = 1;
    }
  }
  return {buffer: out, newMask};
}

/** Ajusta un rectángulo de recorte de forma segura dentro de los límites [0..maxW, 0..maxH] */
export function clampRectToBounds(rect: Rect, maxW: number, maxH: number): Rect {
  const safeMaxW = Math.max(1, Math.floor(maxW));
  const safeMaxH = Math.max(1, Math.floor(maxH));
  const x = Math.max(0, Math.min(safeMaxW - 1, Math.round(rect.x)));
  const y = Math.max(0, Math.min(safeMaxH - 1, Math.round(rect.y)));
  const w = Math.max(1, Math.min(safeMaxW - x, Math.round(rect.w)));
  const h = Math.max(1, Math.min(safeMaxH - y, Math.round(rect.h)));
  return {x, y, w, h};
}

/** Recorte de buffer */
export function cropBuffer(buf: PixelBuffer, rect: Rect): PixelBuffer {
  const clamped = clampRectToBounds(rect, buf.width, buf.height);
  const {x: x0, y: y0, w, h} = clamped;
  const out = createBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((y0 + y) * buf.width + (x0 + x)) * 4;
      const di = (y * w + x) * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
    }
  }
  return out;
}

/** Recorte de máscara binaria (Uint8Array) alineada a un PixelBuffer */
export function cropMask(
  mask: Uint8Array | null,
  srcW: number,
  srcH: number,
  rect: Rect,
): Uint8Array {
  const clamped = clampRectToBounds(rect, srcW, srcH);
  const out = new Uint8Array(clamped.w * clamped.h);
  if (!mask || mask.length !== srcW * srcH) return out;
  for (let y = 0; y < clamped.h; y++) {
    for (let x = 0; x < clamped.w; x++) {
      out[y * clamped.w + x] = mask[(clamped.y + y) * srcW + (clamped.x + x)];
    }
  }
  return out;
}

/** Recorte automático eliminando bordes transparentes */
export function autoTrimTransparent(buf: PixelBuffer, alphaCut = 16): Rect {
  let minX = buf.width;
  let minY = buf.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      if (buf.data[(y * buf.width + x) * 4 + 3] >= alphaCut) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return {x: 0, y: 0, w: buf.width, h: buf.height};
  }
  return {x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1};
}

/**
 * Auto-bordes inteligente:
 * 1) Si el perímetro tiene transparencia real, recorta los márgenes transparentes.
 * 2) Si el perímetro es opaco con color de fondo uniforme (capturas, fondos blancos/negros/verdes),
 *    detecta el color dominante de las esquinas/bordes y recorta al bounding box del contenido.
 */
export function autoTrimSmart(
  buf: PixelBuffer,
  alphaCut = 16,
  colorTolerance = 26,
): Rect {
  const {width, height, data} = buf;
  if (width <= 1 || height <= 1) {
    return {x: 0, y: 0, w: width, h: height};
  }

  let borderTotal = 0;
  let borderTrans = 0;
  const checkBorderPixel = (x: number, y: number) => {
    borderTotal++;
    if (data[(y * width + x) * 4 + 3] < alphaCut) {
      borderTrans++;
    }
  };
  for (let x = 0; x < width; x++) {
    checkBorderPixel(x, 0);
    if (height > 1) checkBorderPixel(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    checkBorderPixel(0, y);
    if (width > 1) checkBorderPixel(width - 1, y);
  }

  if (borderTotal > 0 && borderTrans / borderTotal >= 0.15) {
    return autoTrimTransparent(buf, alphaCut);
  }

  // Opaque border: sample 4 corners + border midpoints to detect uniform background color
  const sampleCoords: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  const samples = sampleCoords.map(([x, y]) => getPixel(buf, x, y));

  // Pick the sample with the most consensus among border samples
  let bestRef = samples[0];
  let bestMatches = 0;
  for (const cand of samples) {
    let matches = 0;
    for (const other of samples) {
      const dist = Math.hypot(
        cand[0] - other[0],
        cand[1] - other[1],
        cand[2] - other[2],
      );
      if (dist <= colorTolerance) matches++;
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      bestRef = cand;
    }
  }

  // Require at least 4 of 8 border samples (or >= 50%) to agree on background color
  if (bestMatches < 4) {
    return {x: 0, y: 0, w: width, h: height};
  }

  const bgR = bestRef[0];
  const bgG = bestRef[1];
  const bgB = bestRef[2];
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a < alphaCut) continue;
      const dist = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB);
      if (dist > colorTolerance) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {x: 0, y: 0, w: width, h: height};
  }
  return {x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1};
}

// ============================================================================
// SPRITESHEET PROCESSOR (Grid, Cell Dimensions, Live Preview & Connected Components)
// ============================================================================
export interface ComputedSpritesheetCell {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createDefaultSpritesheetConfig(
  srcW = 64,
  srcH = 64,
): SpritesheetGridConfig {
  return {
    mode: 'grid',
    cols: 2,
    rows: 2,
    marginX: 0,
    marginY: 0,
    spacingX: 0,
    spacingY: 0,
    cellW: Math.max(4, Math.min(512, Math.floor(srcW / 2) || 32)),
    cellH: Math.max(4, Math.min(512, Math.floor(srcH / 2) || 32)),
    offsetX: 0,
    offsetY: 0,
    previewEnabled: false,
    excludedCells: [],
  };
}

export function computeSpritesheetCells(
  srcW: number,
  srcH: number,
  cfg: SpritesheetGridConfig,
): {
  cells: ComputedSpritesheetCell[];
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
} {
  const safeW = Math.max(1, Math.floor(srcW));
  const safeH = Math.max(1, Math.floor(srcH));
  const cells: ComputedSpritesheetCell[] = [];

  if (cfg.mode === 'cellSize') {
    const cw = Math.max(1, Math.min(safeW, Math.floor(cfg.cellW)));
    const ch = Math.max(1, Math.min(safeH, Math.floor(cfg.cellH)));
    const ox = Math.max(0, Math.min(safeW - 1, Math.floor(cfg.offsetX)));
    const oy = Math.max(0, Math.min(safeH - 1, Math.floor(cfg.offsetY)));
    const sx = Math.max(0, Math.floor(cfg.spacingX));
    const sy = Math.max(0, Math.floor(cfg.spacingY));
    const stepX = Math.max(1, cw + sx);
    const stepY = Math.max(1, ch + sy);

    const cols = Math.max(
      1,
      Math.min(32, Math.floor((safeW - ox + sx) / stepX)),
    );
    const rows = Math.max(
      1,
      Math.min(32, Math.floor((safeH - oy + sy) / stepY)),
    );

    let index = 0;
    for (let row = 0; row < rows; row++) {
      const y = oy + row * stepY;
      if (y >= safeH) break;
      const h = Math.min(ch, safeH - y);
      for (let col = 0; col < cols; col++) {
        const x = ox + col * stepX;
        if (x >= safeW) break;
        const w = Math.min(cw, safeW - x);
        cells.push({index: index++, row, col, x, y, w, h});
      }
    }
    return {cells, cols, rows, cellW: cw, cellH: ch};
  }

  const c = Math.max(1, Math.min(32, Math.floor(cfg.cols)));
  const r = Math.max(1, Math.min(32, Math.floor(cfg.rows)));
  const mx = Math.max(0, Math.floor(cfg.marginX));
  const my = Math.max(0, Math.floor(cfg.marginY));
  const sx = Math.max(0, Math.floor(cfg.spacingX));
  const sy = Math.max(0, Math.floor(cfg.spacingY));

  const usableW = Math.max(1, safeW - mx * 2 - sx * (c - 1));
  const usableH = Math.max(1, safeH - my * 2 - sy * (r - 1));
  const cellW = Math.max(1, Math.floor(usableW / c));
  const cellH = Math.max(1, Math.floor(usableH / r));

  let index = 0;
  for (let row = 0; row < r; row++) {
    const y = my + row * (cellH + sy);
    if (y >= safeH) break;
    const h = Math.min(cellH, safeH - y);
    for (let col = 0; col < c; col++) {
      const x = mx + col * (cellW + sx);
      if (x >= safeW) break;
      const w = Math.min(cellW, safeW - x);
      cells.push({index: index++, row, col, x, y, w, h});
    }
  }
  return {cells, cols: c, rows: r, cellW, cellH};
}

export function sliceSpriteSheetByConfig(
  buf: PixelBuffer,
  cfg: SpritesheetGridConfig,
): SpriteSlice[] {
  const {cells} = computeSpritesheetCells(buf.width, buf.height, cfg);
  const excludedSet = new Set(cfg.excludedCells ?? []);
  const slices: SpriteSlice[] = [];
  const stamp = Date.now().toString(36);
  let idx = 1;

  for (const cell of cells) {
    if (excludedSet.has(cell.index)) continue;
    const sub = cropBuffer(buf, {x: cell.x, y: cell.y, w: cell.w, h: cell.h});
    let hasPixels = false;
    for (let i = 3; i < sub.data.length; i += 4) {
      if (sub.data[i] >= 20) {
        hasPixels = true;
        break;
      }
    }
    if (!hasPixels) continue;
    slices.push({
      id: `slice_${stamp}_${idx}`,
      name: `sprite_${String(idx).padStart(2, '0')}`,
      x: cell.x,
      y: cell.y,
      w: cell.w,
      h: cell.h,
      source: sub,
      status: 'pending',
      selected: true,
    });
    idx++;
  }
  return slices;
}

export function alignSlicesCommonDimensions(slices: SpriteSlice[]): SpriteSlice[] {
  const completed = slices.filter(
    (s) => (s.status === 'completed' || s.status === 'done') && s.restored,
  );
  if (completed.length < 2) return slices;
  let maxW = 0;
  let maxH = 0;
  for (const sl of completed) {
    if (sl.restored) {
      if (sl.restored.width > maxW) maxW = sl.restored.width;
      if (sl.restored.height > maxH) maxH = sl.restored.height;
    }
  }
  if (maxW < 1 || maxH < 1) return slices;

  return slices.map((sl) => {
    if ((sl.status !== 'completed' && sl.status !== 'done') || !sl.restored) {
      return sl;
    }
    if (sl.restored.width === maxW && sl.restored.height === maxH) {
      return sl;
    }
    const padded = createBuffer(maxW, maxH);
    const ox = Math.floor((maxW - sl.restored.width) / 2);
    const oy = Math.floor((maxH - sl.restored.height) / 2);
    for (let y = 0; y < sl.restored.height; y++) {
      for (let x = 0; x < sl.restored.width; x++) {
        const si = (y * sl.restored.width + x) * 4;
        const di = ((oy + y) * maxW + (ox + x)) * 4;
        padded.data[di] = sl.restored.data[si];
        padded.data[di + 1] = sl.restored.data[si + 1];
        padded.data[di + 2] = sl.restored.data[si + 2];
        padded.data[di + 3] = sl.restored.data[si + 3];
      }
    }
    return {
      ...sl,
      restored: padded,
      restoredDimensions: {width: maxW, height: maxH},
    };
  });
}

export function sliceSpriteSheetByGrid(
  buf: PixelBuffer,
  cols: number,
  rows: number,
  marginX = 0,
  marginY = 0,
  spacingX = 0,
  spacingY = 0,
): SpriteSlice[] {
  return sliceSpriteSheetByConfig(buf, {
    mode: 'grid',
    cols,
    rows,
    marginX,
    marginY,
    spacingX,
    spacingY,
    cellW: Math.max(1, Math.floor(buf.width / Math.max(1, cols))),
    cellH: Math.max(1, Math.floor(buf.height / Math.max(1, rows))),
    offsetX: 0,
    offsetY: 0,
    previewEnabled: false,
    excludedCells: [],
  });
}

export function sliceSpriteSheetByComponents(
  buf: PixelBuffer,
  minSize = 8,
): SpriteSlice[] {
  const {width, height, data} = buf;
  const visited = new Uint8Array(width * height);
  const slices: SpriteSlice[] = [];
  const queue = new Int32Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const start = y * width + x;
      if (visited[start] || data[start * 4 + 3] < 24) continue;

      let head = 0;
      let tail = 0;
      visited[start] = 1;
      queue[tail++] = start;

      let minX = x, maxX = x, minY = y, maxY = y;
      while (head < tail) {
        const p = queue[head++];
        const px = p % width;
        const py = (p - px) / width;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx;
            const ny = py + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const np = ny * width + nx;
            if (!visited[np] && data[np * 4 + 3] >= 24) {
              visited[np] = 1;
              queue[tail++] = np;
            }
          }
        }
      }

      const w = maxX - minX + 1;
      const h = maxY - minY + 1;
      if (w >= minSize && h >= minSize) {
        slices.push({
          id: `comp_${Date.now().toString(36)}_${slices.length + 1}`,
          name: `objeto_${String(slices.length + 1).padStart(2, '0')}`,
          x: minX,
          y: minY,
          w,
          h,
          source: cropBuffer(buf, {x: minX, y: minY, w, h}),
          status: 'pending',
          selected: true,
        });
      }
      if (slices.length >= 48) return slices;
    }
  }
  return slices;
}

// ============================================================================
// SAFE IMAGE -> PIXELBUFFER LOADER + PROCEDURAL FALLBACKS
// ============================================================================
export function imageElementToBuffer(
  img: HTMLImageElement | null | undefined,
  fallbackId?: string,
): PixelBuffer {
  if (img && img.complete && img.naturalWidth > 0) {
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', {willReadFrequently: true});
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const id = ctx.getImageData(0, 0, c.width, c.height);
        return {width: c.width, height: c.height, data: new Uint8ClampedArray(id.data)};
      }
    } catch {
      // Cross-origin fallback handled gracefully below
    }
  }
  return generateFallbackSampleBuffer(fallbackId ?? 'sample_crystal_slime');
}

export function bufferToOffscreenCanvas(buf: PixelBuffer): HTMLCanvasElement {
  const w = Math.max(1, buf.width);
  const h = Math.max(1, buf.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx && buf.width > 0 && buf.height > 0 && buf.data.length === buf.width * buf.height * 4) {
    const id = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height);
    ctx.putImageData(id, 0, 0);
  }
  return c;
}

/**
 * Fallback procedural en caso de que un entorno restrinja lectura de píxeles CORS.
 */
export function generateFallbackSampleBuffer(id: string): PixelBuffer {
  const w = 160;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return createBuffer(16, 16);

  // Draw crisp 16x16 sprite first then upscale with bilinear smoothing to simulate real input
  const small = document.createElement('canvas');
  small.width = 16;
  small.height = 16;
  const sctx = small.getContext('2d')!;
  const art =
    id === 'sample_amber_potion'
      ? [
          '......OOOO......',
          '.....OCCCCO.....',
          '......OOOO......',
          '.....OGGGGO.....',
          '....OGWGGGO.....',
          '...OGGGGGGO.....',
          '..OGWAAAAAGO....',
          '..OGAAAAAAAO....',
          '..OAAYAAAAAO....',
          '..OAAAAAAAAO....',
          '..OAAAYAAWOO....',
          '..OAAAAAAAOO....',
          '...OAAAAAAO.....',
          '....OOOOOO......',
          '................',
          '................',
        ]
      : id === 'sample_relic_blade'
        ? [
            '.......OO.......',
            '......OSSO......',
            '......OWSO......',
            '......OSSO......',
            '......OSSO......',
            '......OSSO......',
            '......OSSO......',
            '......OSSO......',
            '......OSSO......',
            '...OOBBBBBBOO...',
            '...OBBGGGGGBO...',
            '....OOBBBBOO....',
            '......OSSO......',
            '......OSSO......',
            '.....ORRRRO.....',
            '......OOOO......',
          ]
        : [
            '................',
            '.....OOOOOO.....',
            '...OOLLLLLLOO...',
            '..OLLTTTTTTLLO..',
            '.OLLTTTTTTTTLLO.',
            '.OLTTWWTTWWTTLO.',
            '.OLTTWOTTWOTTLO.',
            '.OLTTOOTTOOTTLO.',
            '.OLTTTTTTTTTTLO.',
            '.ODTTTTTTTTTTDO.',
            '.ODDDDDDDDDDDDO.',
            '..OODDDDDDDDOO..',
            '....OOOOOOOO....',
            '................',
            '................',
            '................',
          ];

  const pal: Record<string, string> = {
    O: '#131626',
    L: '#7AF5EE',
    T: '#2DD4BF',
    D: '#0F766E',
    W: '#FFFFFF',
    C: '#D6A46E',
    G: '#38BDF8',
    A: '#F59E0B',
    Y: '#FDE047',
    S: '#94A3B8',
    B: '#B45309',
    R: '#EF4444',
  };

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y]?.[x];
      if (ch && pal[ch]) {
        sctx.fillStyle = pal[ch];
        sctx.fillRect(x, y, 1, 1);
      }
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, w, h);
  const idata = ctx.getImageData(0, 0, w, h);
  return {width: w, height: h, data: new Uint8ClampedArray(idata.data)};
}
