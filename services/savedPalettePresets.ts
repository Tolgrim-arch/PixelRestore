import {DitherMode} from '../engine/types';
import {getPlatformAdapter} from '../platform/platformAdapter';

const STORAGE_KEY = 'pixelrestore_saved_palette_presets';

const DITHER_MODES: readonly DitherMode[] = [
  'none',
  'preserve',
  'cleanAccidental',
  'reconstruct',
  'floydSteinberg',
  'bayer2',
  'bayer4',
  'bayer8',
  'atkinson',
  'ordered',
  'adaptive',
];

export interface SavedPalettePreset {
  id: string;
  name: string;
  colors: string[];
  ditherMode: DitherMode;
}

function isSavedPalettePreset(value: unknown): value is SavedPalettePreset {
  if (!value || typeof value !== 'object') return false;
  const preset = value as Partial<SavedPalettePreset>;
  return (
    typeof preset.id === 'string' &&
    typeof preset.name === 'string' &&
    preset.name.trim().length > 0 &&
    Array.isArray(preset.colors) &&
    preset.colors.length > 0 &&
    preset.colors.every(
      (color) => typeof color === 'string' && /^#[\da-f]{6}$/i.test(color),
    ) &&
    typeof preset.ditherMode === 'string' &&
    DITHER_MODES.includes(preset.ditherMode)
  );
}

export function loadSavedPalettePresets(): SavedPalettePreset[] {
  try {
    const raw = getPlatformAdapter().storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(isSavedPalettePreset).map((preset) => ({
          ...preset,
          name: preset.name.trim().slice(0, 60),
          colors: [...new Set(preset.colors.map((color) => color.toUpperCase()))],
        }))
      : [];
  } catch {
    return [];
  }
}

export function saveSavedPalettePresets(presets: SavedPalettePreset[]): void {
  try {
    getPlatformAdapter().storage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota / privacy mode errors, matching studio preferences.
  }
}
