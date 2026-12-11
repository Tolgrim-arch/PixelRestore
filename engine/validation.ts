import {analyzeImage} from './analysis';
import {clampByte, countUniqueColors, createBuffer, rgbDeltaE} from './color';
import {createParamsForProfile, runRestorationPipeline} from './restoration';
import {PixelBuffer, ProfileId, RGBA, ValidationTestResult} from './types';

/**
 * PixelRestore — ValidationSuite & Degradador Sintético Real.
 * Genera sprites de referencia exactos, aplica degradación real (bilineal, no entera,
 * blur, ruido cromático, desplazamiento subpíxel, alfa parcial, JPEG), ejecuta el motor
 * verdadero y reporta métricas reales sin maquillar.
 */

interface ReferenceSprite {
  id: string;
  name: string;
  grid: string[];
  palette: Record<string, RGBA>;
}

const REFERENCE_SPRITES: ReferenceSprite[] = [
  {
    id: 'gem_shield',
    name: 'Escudo Gema 16×16',
    palette: {
      O: [22, 24, 38, 255],
      S: [152, 174, 204, 255],
      H: [226, 238, 252, 255],
      D: [82, 98, 128, 255],
      G: [56, 189, 248, 255],
      W: [255, 255, 255, 255],
    },
    grid: [
      '....OOOOOOOO....',
      '..OOHHHHHHHHOO..',
      '.OHHSSSSSSSSDD0.'.replace('0', 'O'),
      '.OHSSOOOOOOSDD0.'.replace('0', 'O'),
      '.OHSOGGGGGOSDD0.'.replace('0', 'O'),
      '.OHSOGWGGGOSDD0.'.replace('0', 'O'),
      '.OHSOGGGGGOSDD0.'.replace('0', 'O'),
      '.OHSSOOOOOOSDD0.'.replace('0', 'O'),
      '.OHSSSSSSSSSDD0.'.replace('0', 'O'),
      '..OHSSSSSSSDDO..',
      '..OHSSSSSSDDDO..',
      '...OHSSSSDDDO...',
      '....OHSSDDDO....',
      '.....OHDDDO.....',
      '......OOOO......',
      '................',
    ],
  },
  {
    id: 'mech_bot',
    name: 'Bot Retro 16×16',
    palette: {
      O: [20, 22, 30, 255],
      A: [245, 158, 11, 255],
      Y: [253, 224, 71, 255],
      B: [180, 83, 9, 255],
      C: [34, 211, 238, 255],
      W: [255, 255, 255, 255],
      M: [100, 116, 139, 255],
    },
    grid: [
      '.......OO.......',
      '......OYYO......',
      '.......OO.......',
      '...OOOOOOOOOO...',
      '..OYYYYYYYYAAO..',
      '..OYOOCOOOCOYO..',
      '..OYOWCOOWCOYO..',
      '..OAAAAAAAAABO..',
      '...OOOOOOOOOO...',
      '..OMMAAAAAAMMO..',
      '..OMMAYYAAAMMO..',
      '..O..ABBBBA..O..',
      '.....OOOOOO.....',
      '....OOM..MOO....',
      '....OO....OO....',
      '................',
    ],
  },
  {
    id: 'dither_orb',
    name: 'Orbe Dither 16×16',
    palette: {
      O: [26, 16, 44, 255],
      P: [168, 85, 247, 255],
      L: [233, 213, 255, 255],
      V: [107, 33, 168, 255],
      W: [255, 255, 255, 255],
    },
    grid: [
      '.....OOOOOO.....',
      '...OOLLLLLLOO...',
      '..OLLWLLPLPLLO..',
      '.OLLWWLPLPLPPLO.',
      '.OLLLPLPLPLPPLO.',
      '.OLPLPLPPPPPPVO.',
      '.OLPPLPPPPPVPVO.',
      '.OPPPPPPPPVPVVO.',
      '.OPPPPPPPVPVVVO.',
      '.OPPPPVPVPVVVVO.',
      '.OVPVPVVVVVVVVO.',
      '..OVVVVVVVVVVO..',
      '...OOVVVVVVOO...',
      '.....OOOOOO.....',
      '................',
      '................',
    ],
  },
];

function buildRefBuffer(ref: ReferenceSprite): PixelBuffer {
  const h = ref.grid.length;
  const w = ref.grid[0].length;
  const buf = createBuffer(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = ref.grid[y][x];
      const rgba = ref.palette[ch];
      if (!rgba) continue;
      const i = (y * w + x) * 4;
      buf.data[i] = rgba[0];
      buf.data[i + 1] = rgba[1];
      buf.data[i + 2] = rgba[2];
      buf.data[i + 3] = rgba[3];
    }
  }
  return buf;
}

export type DegradationKind =
  | 'bilinear4x'
  | 'nonInteger37x'
  | 'blurAndHalo'
  | 'chromaticNoise'
  | 'subpixelShift'
  | 'jpegCompression';

/**
 * Aplica degradación sintética auténtica a cualquier PixelBuffer (sirve para
 * ValidationSuite y para el Degradador en Vivo del estudio).
 */
export async function applySyntheticDegradation(
  buf: PixelBuffer,
  kind: DegradationKind,
): Promise<PixelBuffer> {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = buf.width;
  srcCanvas.height = buf.height;
  const sctx = srcCanvas.getContext('2d')!;
  sctx.putImageData(
    new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height),
    0,
    0,
  );

  let scale = 4;
  let offsetX = 0;
  let offsetY = 0;
  let noise = 0;
  let jpeg = false;
  let softBlur = false;

  switch (kind) {
    case 'bilinear4x':
      scale = 4;
      break;
    case 'nonInteger37x':
      scale = 3.75;
      break;
    case 'blurAndHalo':
      scale = 4;
      softBlur = true;
      break;
    case 'chromaticNoise':
      scale = 4;
      noise = 18;
      break;
    case 'subpixelShift':
      scale = 4;
      offsetX = 1.4;
      offsetY = 1.3;
      break;
    case 'jpegCompression':
      scale = 4;
      jpeg = true;
      break;
  }

  // Cap live degradation output size for large user images so it stays snappy
  if (buf.width * scale > 512 || buf.height * scale > 512) {
    scale = Math.max(1.5, Math.min(scale, 512 / Math.max(buf.width, buf.height)));
  }

  const nw = Math.max(8, Math.round(buf.width * scale));
  const nh = Math.max(8, Math.round(buf.height * scale));
  const dst = document.createElement('canvas');
  dst.width = nw;
  dst.height = nh;
  const dctx = dst.getContext('2d')!;

  if (jpeg) {
    // JPEG has no alpha: flatten onto dark slate matte then compress
    dctx.fillStyle = '#181B22';
    dctx.fillRect(0, 0, nw, nh);
  }
  dctx.imageSmoothingEnabled = true;
  dctx.imageSmoothingQuality = 'high';
  if (softBlur) {
    dctx.filter = 'blur(1.1px)';
  }
  dctx.drawImage(srcCanvas, offsetX, offsetY, nw, nh);
  dctx.filter = 'none';

  if (jpeg) {
    const jpgUrl = dst.toDataURL('image/jpeg', 0.52);
    const decoded = await new Promise<PixelBuffer>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = nw;
        c.height = nh;
        const cx = c.getContext('2d')!;
        cx.drawImage(img, 0, 0);
        const id = cx.getImageData(0, 0, nw, nh);
        resolve({width: nw, height: nh, data: new Uint8ClampedArray(id.data)});
      };
      img.onerror = () => {
        const id = dctx.getImageData(0, 0, nw, nh);
        resolve({width: nw, height: nh, data: new Uint8ClampedArray(id.data)});
      };
      img.src = jpgUrl;
    });
    return decoded;
  }

  const outData = new Uint8ClampedArray(dctx.getImageData(0, 0, nw, nh).data);

  if (noise > 0) {
    // Deterministic LCG noise for repeatable validation metrics
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    };
    for (let i = 0; i < outData.length; i += 4) {
      if (outData[i + 3] < 24) continue;
      outData[i] = clampByte(outData[i] + rand() * noise * 2);
      outData[i + 1] = clampByte(outData[i + 1] + rand() * noise * 2);
      outData[i + 2] = clampByte(outData[i + 2] + rand() * noise * 2);
    }
  }

  return {width: nw, height: nh, data: outData};
}

/**
 * Ejecuta la suite completa de validación contra sprites de referencia exactos.
 */
export async function runValidationSuite(): Promise<ValidationTestResult[]> {
  const cases: Array<{
    ref: ReferenceSprite;
    degradation: DegradationKind;
    degLabel: string;
    profile: ProfileId;
  }> = [
    {
      ref: REFERENCE_SPRITES[0],
      degradation: 'bilinear4x',
      degLabel: 'Bilineal 4× + Alfa parcial',
      profile: 'bilinearRecovery',
    },
    {
      ref: REFERENCE_SPRITES[1],
      degradation: 'nonInteger37x',
      degLabel: 'Escalado no entero 3.75×',
      profile: 'balanced',
    },
    {
      ref: REFERENCE_SPRITES[0],
      degradation: 'blurAndHalo',
      degLabel: 'Desenfoque + Halos borde',
      profile: 'bilinearRecovery',
    },
    {
      ref: REFERENCE_SPRITES[1],
      degradation: 'chromaticNoise',
      degLabel: 'Ruido cromático + Bilineal',
      profile: 'jpegRecovery',
    },
    {
      ref: REFERENCE_SPRITES[2],
      degradation: 'subpixelShift',
      degLabel: 'Desfase subpíxel + Dither',
      profile: 'palettePreservation',
    },
    {
      ref: REFERENCE_SPRITES[0],
      degradation: 'jpegCompression',
      degLabel: 'Compresión JPEG 52% (8×8)',
      profile: 'jpegRecovery',
    },
  ];

  const results: ValidationTestResult[] = [];

  for (let idx = 0; idx < cases.length; idx++) {
    const tc = cases[idx];
    const gt = buildRefBuffer(tc.ref);
    const degraded = await applySyntheticDegradation(gt, tc.degradation);
    const t0 = performance.now();

    const analysis = analyzeImage(degraded);
    const hyp = analysis.bestHypothesis;
    const params = createParamsForProfile(
      tc.profile,
      hyp.logicalW,
      hyp.logicalH,
      hyp.offsetX,
      hyp.offsetY,
    );
    if (tc.degradation === 'jpegCompression') {
      params.bgRemovalEnabled = true;
      params.bgColor = [24, 27, 34, 255];
      params.bgTolerance = 20;
      const bgStep = params.steps.find((s) => s.id === 'bgRemoval');
      if (bgStep) bgStep.enabled = true;
    }

    const restored = runRestorationPipeline(degraded, params, analysis);
    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));

    // Compare restored vs ground truth
    const dimExact =
      restored.buffer.width === gt.width && restored.buffer.height === gt.height;
    let exactPixels = 0;
    let totalPixels = gt.width * gt.height;
    let sumDeltaE = 0;
    let opaqueCompared = 0;
    let silhouetteMatch = 0;
    let alphaMatch = 0;

    for (let y = 0; y < gt.height; y++) {
      for (let x = 0; x < gt.width; x++) {
        const gi = (y * gt.width + x) * 4;
        const rx = Math.min(
          restored.buffer.width - 1,
          Math.floor((x / gt.width) * restored.buffer.width),
        );
        const ry = Math.min(
          restored.buffer.height - 1,
          Math.floor((y / gt.height) * restored.buffer.height),
        );
        const ri = (ry * restored.buffer.width + rx) * 4;

        const gOpaque = gt.data[gi + 3] >= 128;
        const rOpaque = restored.buffer.data[ri + 3] >= 128;
        if (gOpaque === rOpaque) silhouetteMatch++;
        if (Math.abs(gt.data[gi + 3] - restored.buffer.data[ri + 3]) < 20) alphaMatch++;

        if (!gOpaque && !rOpaque) {
          exactPixels++;
        } else if (gOpaque && rOpaque) {
          const dE = rgbDeltaE(
            gt.data[gi],
            gt.data[gi + 1],
            gt.data[gi + 2],
            restored.buffer.data[ri],
            restored.buffer.data[ri + 1],
            restored.buffer.data[ri + 2],
          );
          sumDeltaE += dE;
          opaqueCompared++;
          if (dE < 0.045) exactPixels++;
        }
      }
    }

    // Original palette preservation
    const gtColors = Object.values(tc.ref.palette);
    let palMatched = 0;
    for (const gc of gtColors) {
      const found = restored.palette.some(
        (rp) => rgbDeltaE(gc[0], gc[1], gc[2], rp.rgba[0], rp.rgba[1], rp.rgba[2]) < 0.055,
      );
      if (found) palMatched++;
    }

    const degColors = countUniqueColors(degraded);
    const resColors = countUniqueColors(restored.buffer);

    results.push({
      id: `val_${idx}`,
      name: tc.ref.name,
      degradation: tc.degLabel,
      expectedDim: `${gt.width}×${gt.height}`,
      detectedDim: `${restored.buffer.width}×${restored.buffer.height}`,
      dimExact,
      pixelAccuracy: Math.round((exactPixels / Math.max(1, totalPixels)) * 1000) / 10,
      meanDeltaE:
        opaqueCompared > 0
          ? Math.round((sumDeltaE / opaqueCompared) * 1000) / 10
          : 0,
      silhouetteScore: Math.round((silhouetteMatch / Math.max(1, totalPixels)) * 1000) / 10,
      alphaScore: Math.round((alphaMatch / Math.max(1, totalPixels)) * 1000) / 10,
      paletteScore: Math.round((palMatched / Math.max(1, gtColors.length)) * 1000) / 10,
      artificialColorsRemoved: Math.max(0, degColors - resColors),
      elapsedMs,
    });
  }

  return results;
}
