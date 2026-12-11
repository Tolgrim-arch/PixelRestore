import {TOKENS} from './styles/tokens';
import {SpriteConfig} from './utils/helper';

/**
 * PixelRestore — Configuración central del estudio de restauración de pixel art.
 */
export const CONFIG = {
  // Core application / studio metadata
  title: {
    value: 'PixelRestore',
    type: 'string',
    label: 'Título del Estudio',
    group: 'GAME',
  },
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Sprite de Muestra Activo',
    group: 'Visuals',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Ancho Base del Lienzo',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Alto Base del Lienzo',
    group: 'GAME',
  },

  // System loop constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'FPS Objetivo',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Paso Fijo (ms)',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Máx. Subpasos',
    group: 'SYSTEM',
  },

  // Studio Theme (neutral dark studio palette from centralized TOKENS)
  backgroundColor: {
    value: TOKENS.bgBase,
    type: 'color',
    label: 'Color de Fondo Base',
    group: 'THEME',
  },
  primaryColor: {
    value: TOKENS.accent,
    type: 'color',
    label: 'Color de Acento Técnico',
    group: 'THEME',
  },
  fontFamily: {
    value: TOKENS.fontSans,
    type: 'string',
    label: 'Tipografía UI',
    group: 'THEME',
  },

  // Audio defaults
  defaultMusicVolume: {
    value: 0.25,
    type: 'number',
    label: 'Volumen Música Ambiental',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.45,
    type: 'number',
    label: 'Volumen SFX Interfaz',
    group: 'AUDIO',
  },

  // Restoration Engine Default Parameters (tunable in playground_config.json)
  defaultInterpolationStrength: {
    value: 65,
    type: 'number',
    label: 'Fuerza Anti-Interpolación (%)',
    group: 'RESTORATION',
  },
  defaultPaletteColors: {
    value: 16,
    type: 'number',
    label: 'Colores Objetivo de Paleta',
    group: 'RESTORATION',
  },
  defaultAlphaThreshold: {
    value: 128,
    type: 'number',
    label: 'Umbral de Transparencia Alfa',
    group: 'RESTORATION',
  },
  defaultArtifactSensitivity: {
    value: 55,
    type: 'number',
    label: 'Sensibilidad de Defectos (%)',
    group: 'RESTORATION',
  },
  defaultProtectDetails: {
    value: true,
    type: 'boolean',
    label: 'Proteger Ojos y Detalles 1px',
    group: 'RESTORATION',
  },
  defaultShowGrid: {
    value: false,
    type: 'boolean',
    label: 'Mostrar Cuadrícula Lógica',
    group: 'VIEWPORT',
  },
  defaultMaxZoom: {
    value: 32,
    type: 'number',
    label: 'Zoom Máximo (x100%)',
    group: 'VIEWPORT',
  },
  defaultSyncCompare: {
    value: true,
    type: 'boolean',
    label: 'Sincronizar Vista Comparador',
    group: 'VIEWPORT',
  },

  // Discovered Assets Metadata (exact dimensions & aspect ratios from read_assets_metadata)
  assetSampleCrystalSlimeAspectRatio: {
    value: 619 / 414,
    type: 'number',
    label: 'Slime Cristalino Aspect Ratio',
    group: 'ASSETS',
  },
  assetSampleCrystalSlimeWidth: {
    value: 619,
    type: 'number',
    label: 'Slime Cristalino Ancho',
    group: 'ASSETS',
  },
  assetSampleCrystalSlimeHeight: {
    value: 414,
    type: 'number',
    label: 'Slime Cristalino Alto',
    group: 'ASSETS',
  },
  assetSampleAmberPotionAspectRatio: {
    value: 394 / 534,
    type: 'number',
    label: 'Poción Ámbar Aspect Ratio',
    group: 'ASSETS',
  },
  assetSampleAmberPotionWidth: {
    value: 394,
    type: 'number',
    label: 'Poción Ámbar Ancho',
    group: 'ASSETS',
  },
  assetSampleAmberPotionHeight: {
    value: 534,
    type: 'number',
    label: 'Poción Ámbar Alto',
    group: 'ASSETS',
  },
  assetSampleRelicBladeAspectRatio: {
    value: 250 / 862,
    type: 'number',
    label: 'Hoja Rúnica Aspect Ratio',
    group: 'ASSETS',
  },
  assetSampleRelicBladeWidth: {
    value: 250,
    type: 'number',
    label: 'Hoja Rúnica Ancho',
    group: 'ASSETS',
  },
  assetSampleRelicBladeHeight: {
    value: 862,
    type: 'number',
    label: 'Hoja Rúnica Alto',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const THEME = {
  bgCanvas: TOKENS.bgCanvas,
  bgBase: TOKENS.bgBase,
  bgPanel: TOKENS.bgPanel,
  bgElevated: TOKENS.bgControl,
  bgHover: TOKENS.bgControlHover,
  border: TOKENS.borderSubtle,
  borderStrong: TOKENS.borderStrong,
  textPrimary: TOKENS.textPrimary,
  textSecondary: TOKENS.textSecondary,
  textMuted: TOKENS.textMuted,
  accent: TOKENS.accent,
  accentHover: TOKENS.accentHover,
  amber: TOKENS.semanticWarn,
  emerald: TOKENS.semanticOk,
  defectIsolated: TOKENS.semanticError,
  defectHalo: TOKENS.semanticWarn,
  defectOutline: TOKENS.semanticOutline,
  defectAlpha: TOKENS.semanticAlpha,
  fontSans: TOKENS.fontSans,
  fontMono: TOKENS.fontMono,
} as const;

export const ASSETS_MANIFEST: Record<string, string> = {
  sample_crystal_slime: `${import.meta.env.BASE_URL}assets/images/sample_crystal_slime.png`,
  sample_amber_potion: `${import.meta.env.BASE_URL}assets/images/sample_amber_potion.png`,
  sample_relic_blade: `${import.meta.env.BASE_URL}assets/images/sample_relic_blade.png`,
};

export const SAMPLE_SPRITES = [
  {
    id: 'sample_crystal_slime',
    label: 'Crystal Slime',
    subtitle: '619×414 · Outline & 1px eyes',
    expectedW: 30,
    expectedH: 20,
  },
  {
    id: 'sample_amber_potion',
    label: 'Amber Potion',
    subtitle: '394×534 · Glass, glint & halo',
    expectedW: 32,
    expectedH: 43,
  },
  {
    id: 'sample_relic_blade',
    label: 'Runic Blade',
    subtitle: '250×862 · Diagonals & steel',
    expectedW: 25,
    expectedH: 86,
  },
] as const;

export const PRESET_RESOLUTIONS = [8, 12, 16, 24, 32, 48, 64, 96, 128, 256, 512];
export const PALETTE_PRESETS = [4, 8, 16, 24, 32, 64, 128, 256];
export const EXPORT_SCALES = [1, 2, 3, 4, 8, 16];
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 32;
export const HISTORY_LIMIT = 100;
