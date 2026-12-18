import {applyAutoOutline, applyHslContrast, remapBufferToPalettePreset} from './finishing';
import {extractPalette, runRestorationPipeline} from './restoration';
import type {AnalysisReport, FinishOperation, PipelineParams, PixelBuffer} from './types';

export function readFinishes(value: unknown): FinishOperation[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Invalid effects');
  return value.map(edit => {
    switch (edit?.kind) {
      case 'palette':
        if (Array.isArray(edit.colors) && edit.colors.every((c: unknown) =>
          typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) return edit;
        break;
      case 'pixels':
        if (Number.isInteger(edit.width) && Number.isInteger(edit.height) &&
          edit.width > 0 && edit.height > 0 &&
          Array.isArray(edit.changes) && edit.changes.length % 2 === 0 &&
          edit.changes.every(Number.isInteger)) {
          return {...edit, changes: Uint32Array.from(edit.changes)};
        }
        break;
      case 'hsl':
        if (['hue', 'saturation', 'lightness', 'contrast'].every(
          key => Number.isFinite(edit.adjustment?.[key]))) return edit;
        break;
      case 'outline':
        if (Number.isInteger(edit.options?.thickness) &&
          Array.isArray(edit.options.fixedColor) && edit.options.fixedColor.length === 4 &&
          edit.options.fixedColor.every(Number.isFinite)) return edit;
    }
    throw new Error('Invalid effect');
  });
}

export function composeSprite(
  source: PixelBuffer,
  params: PipelineParams,
  report: AnalysisReport | null,
  mask: Uint8Array | undefined,
  finishes: readonly FinishOperation[],
) {
  // Apply ordered/error-diffusion dithering once, against the final palette.
  const preset = finishes.find(edit => edit.kind === 'palette');
  const base = preset && params.ditherMode !== 'cleanAccidental'
    ? {...params, ditherMode: 'none' as const}
    : params;
  const result = runRestorationPipeline(source, base, report, mask);
  const {width, height} = result.buffer;
  const protection = mask?.length === width * height ? mask : undefined;
  for (const edit of finishes) {
    switch (edit.kind) {
      case 'palette':
        result.buffer = remapBufferToPalettePreset(
          result.buffer, edit.colors, params.lockedColors,
          params.steps.some(step => step.id === 'ditherProcess' && step.enabled)
            ? params.ditherMode : 'none',
          params.ditherStrength, params.ditherDensity, protection,
        );
        break;
      case 'hsl':
        result.buffer = applyHslContrast(result.buffer, edit.adjustment, protection);
        break;
      case 'outline':
        result.buffer = applyAutoOutline(result.buffer, edit.options, protection).buffer;
        break;
      case 'pixels': {
        const pixels = new Uint32Array(result.buffer.data.buffer, result.buffer.data.byteOffset, width * height);
        for (let i = 0; i < edit.changes.length; i += 2) {
          const index = edit.changes[i];
          if (edit.width === width && edit.height === height) {
            pixels[index] = edit.changes[i + 1];
            continue;
          }
          // Resample just the edited cells when the logical grid changes.
          const x = index % edit.width;
          const y = Math.floor(index / edit.width);
          const left = Math.round(x * width / edit.width);
          const right = Math.round((x + 1) * width / edit.width);
          const bottom = Math.round((y + 1) * height / edit.height);
          for (let row = Math.round(y * height / edit.height); row < bottom; row++) {
            pixels.fill(edit.changes[i + 1], row * width + left, row * width + right);
          }
        }
        break;
      }
    }
  }
  if (finishes.length) {
    result.palette = extractPalette(result.buffer, 64, params.lockedColors);
    result.metrics.colorsAfter = result.palette.length;
  }
  return result;
}
