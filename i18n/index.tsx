import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  DitherMode,
  PipelineStepId,
  ProfileId,
  QuantMethod,
  SamplingMethod,
} from '../engine/types';
import {getPlatformAdapter} from '../platform/platformAdapter';
import {en, type TranslationKey} from './locales/en';
import {es} from './locales/es';
import {zhCN} from './locales/zh-CN';
import {ja} from './locales/ja';
import {ru} from './locales/ru';
import {ko} from './locales/ko';
import {de} from './locales/de';

export type Locale = 'en' | 'es' | 'zh-CN' | 'ja' | 'ru' | 'ko' | 'de';
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_STORAGE_KEY = 'pixelrestore_locale_v1';

export type {TranslationKey};
export type TranslationParams = Record<string, string | number>;

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = {
  en,
  es,
  'zh-CN': zhCN,
  ja,
  ru,
  ko,
  de,
};

function isLocale(value: unknown): value is Locale {
  return (
    value === 'en' ||
    value === 'es' ||
    value === 'zh-CN' ||
    value === 'ja' ||
    value === 'ru' ||
    value === 'ko' ||
    value === 'de'
  );
}

export function getNextLocale(current: Locale): Locale {
  if (current === 'en') return 'es';
  if (current === 'es') return 'zh-CN';
  if (current === 'zh-CN') return 'ja';
  if (current === 'ja') return 'ru';
  if (current === 'ru') return 'ko';
  if (current === 'ko') return 'de';
  return 'en';
}

function loadSavedLocale(): Locale {
  try {
    const saved = getPlatformAdapter().storage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Fall back strictly to DEFAULT_LOCALE ('en')
  }
  return DEFAULT_LOCALE;
}

let activeLocale: Locale = loadSavedLocale();
const localeListeners = new Set<(locale: Locale) => void>();

function syncHtmlLang(locale: Locale): void {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = locale;
  }
}

syncHtmlLang(activeLocale);

export function getCurrentLocale(): Locale {
  return activeLocale;
}

export function setCurrentLocale(next: Locale): void {
  if (!isLocale(next) || next === activeLocale) {
    syncHtmlLang(activeLocale);
    return;
  }
  activeLocale = next;
  syncHtmlLang(next);
  try {
    getPlatformAdapter().storage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage persistence errors
  }
  localeListeners.forEach((fn) => fn(next));
}

export function subscribeLocale(listener: (locale: Locale) => void): () => void {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

export function interpolate(
  template: string,
  params?: TranslationParams,
): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return match;
  });
}

export function translate(
  key: TranslationKey,
  params?: TranslationParams,
  locale: Locale = activeLocale,
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES.en;
  const raw = dict[key] ?? DICTIONARIES.en[key] ?? key;
  return interpolate(raw, params);
}

export function txGlobal(
  enText: string,
  esText: string,
  locale: Locale = activeLocale,
): string {
  return locale === 'es' ? esText : enText;
}

export function formatNumber(
  value: number,
  locale: Locale = activeLocale,
): string {
  const tag =
    locale === 'es'
      ? 'es-ES'
      : locale === 'zh-CN'
        ? 'zh-CN'
        : locale === 'ja'
          ? 'ja-JP'
          : locale === 'ru'
            ? 'ru-RU'
            : locale === 'ko'
              ? 'ko-KR'
              : locale === 'de'
                ? 'de-DE'
                : 'en-US';
  return value.toLocaleString(tag);
}

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  tx: (enText: string, esText: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [locale, setLocaleState] = useState<Locale>(() => getCurrentLocale());

  useEffect(() => {
    syncHtmlLang(locale);
    return subscribeLocale((next) => {
      setLocaleState(next);
    });
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setCurrentLocale(next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(key, params, locale),
    [locale],
  );

  const tx = useCallback(
    (enText: string, esText: string) => (locale === 'es' ? esText : enText),
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({locale, setLocale, t, tx}),
    [locale, setLocale, t, tx],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;
  return {
    locale: getCurrentLocale(),
    setLocale: setCurrentLocale,
    t: (key: TranslationKey, params?: TranslationParams) =>
      translate(key, params, getCurrentLocale()),
    tx: (enText: string, esText: string) =>
      getCurrentLocale() === 'es' ? esText : enText,
  };
}

/* ============================================================================
 * UI-BOUNDARY LOCALIZATION HELPERS FOR UNTOUCHED ENGINE/* STRINGS
 * ============================================================================ */

export function translateProfileLabel(
  profile: ProfileId,
  locale: Locale = activeLocale,
): string {
  const map: Record<ProfileId, TranslationKey> = {
    conservative: 'profile.conservative.label',
    balanced: 'profile.balanced.label',
    aggressive: 'profile.aggressive.label',
    bilinearRecovery: 'profile.bilinearRecovery.label',
    jpegRecovery: 'profile.jpegRecovery.label',
    aiCleanup: 'profile.aiCleanup.label',
    spritesheetRecovery: 'profile.spritesheetRecovery.label',
    palettePreservation: 'profile.palettePreservation.label',
  };
  return translate(map[profile], undefined, locale);
}

export function translateProfileDesc(
  profile: ProfileId,
  locale: Locale = activeLocale,
): string {
  const map: Record<ProfileId, TranslationKey> = {
    conservative: 'profile.conservative.desc',
    balanced: 'profile.balanced.desc',
    aggressive: 'profile.aggressive.desc',
    bilinearRecovery: 'profile.bilinearRecovery.desc',
    jpegRecovery: 'profile.jpegRecovery.desc',
    aiCleanup: 'profile.aiCleanup.desc',
    spritesheetRecovery: 'profile.spritesheetRecovery.desc',
    palettePreservation: 'profile.palettePreservation.desc',
  };
  return translate(map[profile], undefined, locale);
}

export function translatePipelineStepLabel(
  stepId: PipelineStepId,
  locale: Locale = activeLocale,
): string {
  const map: Record<PipelineStepId, TranslationKey> = {
    alphaPreClean: 'step.alphaPreClean',
    bgRemoval: 'step.bgRemoval',
    gridReconstruct: 'step.gridReconstruct',
    interpolationRecover: 'step.interpolationRecover',
    jpegDenoise: 'step.jpegDenoise',
    aiClusterNormalize: 'step.aiClusterNormalize',
    paletteQuantize: 'step.paletteQuantize',
    ditherProcess: 'step.ditherProcess',
    outlineRepair: 'step.outlineRepair',
    artifactRepair: 'step.artifactRepair',
    haloDecontaminate: 'step.haloDecontaminate',
    alphaThreshold: 'step.alphaThreshold',
  };
  return translate(map[stepId], undefined, locale);
}

export function translateCuratedPaletteLabel(
  id: string,
  fallback: string,
  locale: Locale = activeLocale,
): string {
  const map: Record<string, TranslationKey> = {
    retro16: 'palette.curated.retro16',
    handheldGreen4: 'palette.curated.handheldGreen4',
    fantasy16: 'palette.curated.fantasy16',
    warmEarth16: 'palette.curated.warmEarth16',
    pastel16: 'palette.curated.pastel16',
    grayscale8: 'palette.curated.grayscale8',
  };
  const key = map[id];
  return key ? translate(key, undefined, locale) : fallback;
}

export function translateSamplingLabel(
  method: SamplingMethod,
  locale: Locale = activeLocale,
): string {
  const map: Record<SamplingMethod, TranslationKey> = {
    smartHybrid: 'inspector.sampling.smartHybrid',
    centerWeighted: 'inspector.sampling.centerWeighted',
    dominant: 'inspector.sampling.dominant',
    median: 'inspector.sampling.median',
    edgeAdaptive: 'inspector.sampling.edgeAdaptive',
    paletteVote: 'inspector.sampling.paletteVote',
    center: 'inspector.sampling.center',
    nearest: 'inspector.sampling.nearest',
  };
  return translate(map[method], undefined, locale);
}

export function translateQuantLabel(
  method: QuantMethod,
  locale: Locale = activeLocale,
): string {
  const map: Record<QuantMethod, TranslationKey> = {
    none: 'palette.quant.none',
    kmeansOklab: 'palette.quant.kmeansOklab',
    medianCut: 'palette.quant.medianCut',
    octree: 'palette.quant.octree',
    perceptual: 'palette.quant.perceptual',
    adaptive: 'palette.quant.adaptive',
  };
  return translate(map[method], undefined, locale);
}

export function translateDitherLabel(
  mode: DitherMode,
  locale: Locale = activeLocale,
): string {
  const map: Record<DitherMode, TranslationKey> = {
    preserve: 'palette.dither.preserve',
    none: 'palette.dither.none',
    cleanAccidental: 'palette.dither.cleanAccidental',
    reconstruct: 'palette.dither.reconstruct',
    floydSteinberg: 'palette.dither.floydSteinberg',
    bayer2: 'palette.dither.bayer2',
    bayer4: 'palette.dither.bayer4',
    bayer8: 'palette.dither.bayer8',
    atkinson: 'palette.dither.atkinson',
    ordered: 'palette.dither.ordered',
    adaptive: 'palette.dither.adaptive',
  };
  return translate(map[mode], undefined, locale);
}

export function translateSampleLabel(
  sampleId: string,
  locale: Locale = activeLocale,
): string {
  if (sampleId === 'sample_crystal_slime') {
    return translate('sample.crystal_slime.label', undefined, locale);
  }
  if (sampleId === 'sample_amber_potion') {
    return translate('sample.amber_potion.label', undefined, locale);
  }
  if (sampleId === 'sample_relic_blade') {
    return translate('sample.relic_blade.label', undefined, locale);
  }
  return sampleId;
}

export function translateSampleSubtitle(
  sampleId: string,
  locale: Locale = activeLocale,
): string {
  if (sampleId === 'sample_crystal_slime') {
    return translate('sample.crystal_slime.sub', undefined, locale);
  }
  if (sampleId === 'sample_amber_potion') {
    return translate('sample.amber_potion.sub', undefined, locale);
  }
  if (sampleId === 'sample_relic_blade') {
    return translate('sample.relic_blade.sub', undefined, locale);
  }
  return '';
}

export function translateAnalysisMethod(
  raw: string,
  locale: Locale = activeLocale,
): string {
  switch (raw) {
    case 'Autocorrelación + Gradiente':
      return translate('analysis.method.autocorr', undefined, locale);
    case 'Run-Length + Bordes':
      return translate('analysis.method.runLength', undefined, locale);
    case 'Periodicidad Espectral':
      return translate('analysis.method.spectral', undefined, locale);
    case 'Resolución Nativa 1:1':
      return translate('analysis.method.native', undefined, locale);
    case 'Estimación Proporcional':
      return translate('analysis.method.proportional', undefined, locale);
    default:
      return raw;
  }
}

export function translateAnalysisTag(
  raw: string,
  locale: Locale = activeLocale,
): string {
  if (raw === 'Resolución nativa 1:1') {
    return translate('analysis.tag.native', undefined, locale);
  }
  if (raw === 'Interpolación detectada') {
    return translate('analysis.tag.interp', undefined, locale);
  }
  if (raw === 'Artefactos JPEG 8×8') {
    return translate('analysis.tag.jpeg', undefined, locale);
  }
  if (raw === 'Bordes alfa parciales') {
    return translate('analysis.tag.partialAlpha', undefined, locale);
  }
  if (raw === 'Dithering legítimo') {
    return translate('analysis.tag.dither', undefined, locale);
  }
  const nonInt = raw.match(/^Escala no entera \(~([0-9.]+)×\)$/);
  if (nonInt) {
    return translate('analysis.tag.nonIntScale', {scale: nonInt[1]}, locale);
  }
  const intScale = raw.match(/^Escalado (\d+)×$/);
  if (intScale) {
    return translate('analysis.tag.intScale', {scale: intScale[1]}, locale);
  }
  const inflated = raw.match(/^Paleta inflada \((\d+) col\.\)$/);
  if (inflated) {
    return translate(
      'analysis.tag.inflatedPalette',
      {count: inflated[1]},
      locale,
    );
  }
  return raw;
}

export function translateDefectReason(
  raw: string,
  locale: Locale = activeLocale,
): string {
  if (raw === 'Píxel opaco desconectado sobre transparencia') {
    return translate('defect.reason.isolatedFloating', undefined, locale);
  }
  if (raw === 'Borde claro residual junto a contorno oscuro') {
    return translate('defect.reason.halo', undefined, locale);
  }
  if (raw === 'Hueco de 1 px entre trazos oscuros colindantes') {
    return translate('defect.reason.brokenOutline', undefined, locale);
  }
  const alphaM = raw.match(/^Canal alfa intermedio \(α=(\d+)\)$/);
  if (alphaM) {
    return translate('defect.reason.partialAlpha', {a: alphaM[1]}, locale);
  }
  const isoM = raw.match(
    /^Atípico interior rodeado por (\d+)\/8 vecinos \(ΔE=(\d+)\)$/,
  );
  if (isoM) {
    return translate(
      'defect.reason.isolatedInterior',
      {count: isoM[1], de: isoM[2]},
      locale,
    );
  }
  const jpegM = raw.match(
    /^Variación cromática en frontera 8×8 \(ΔE=(\d+)\)$/,
  );
  if (jpegM) {
    return translate('defect.reason.jpegNoise', {de: jpegM[1]}, locale);
  }
  return raw;
}

export function translateValidationName(
  raw: string,
  locale: Locale = activeLocale,
): string {
  switch (raw) {
    case 'Escudo Gema 16×16':
      return translate('validation.sprite.gemShield', undefined, locale);
    case 'Bot Retro 16×16':
      return translate('validation.sprite.mechBot', undefined, locale);
    case 'Orbe Dither 16×16':
      return translate('validation.sprite.ditherOrb', undefined, locale);
    default:
      return raw;
  }
}

export function translateValidationDegradation(
  raw: string,
  locale: Locale = activeLocale,
): string {
  switch (raw) {
    case 'Bilineal 4× + Alfa parcial':
      return translate('validation.deg.bilinear4x', undefined, locale);
    case 'Escalado no entero 3.75×':
      return translate('validation.deg.nonInteger37x', undefined, locale);
    case 'Desenfoque + Halos borde':
      return translate('validation.deg.blurAndHalo', undefined, locale);
    case 'Ruido cromático + Bilineal':
      return translate('validation.deg.chromaticNoise', undefined, locale);
    case 'Desfase subpíxel + Dither':
      return translate('validation.deg.subpixelShift', undefined, locale);
    case 'Compresión JPEG 52% (8×8)':
      return translate('validation.deg.jpegCompression', undefined, locale);
    default:
      return raw;
  }
}

/**
 * Translates dynamic history labels produced by engine/history.ts describeParamsDiff()
 * OR already stored in either language so HistoryPanel switches seamlessly on locale toggle.
 */
export function translateHistoryLabel(
  raw: string,
  locale: Locale = activeLocale,
): string {
  const exactMap: Record<string, TranslationKey> = {
    'Imagen original': 'history.originalImage',
    'Original Image': 'history.originalImage',
    'Proyecto cargado': 'history.projectLoaded',
    'Project Loaded': 'history.projectLoaded',
    'Restauración automática': 'history.autoRestore',
    'Auto Restore': 'history.autoRestore',
    'Aislamiento alfa': 'history.diff.alphaIsolation',
    'Alpha isolation': 'history.diff.alphaIsolation',
    'Protección anti-interpolación': 'history.diff.interpProtect',
    'Anti-interpolation protection': 'history.diff.interpProtect',
    'Conservar colores raros': 'history.diff.rareColors',
    'Preserve rare colors': 'history.diff.rareColors',
    'Colores bloqueados': 'history.diff.lockedColors',
    'Locked colors': 'history.diff.lockedColors',
    'Protección detalles 1px': 'history.diff.protect1px',
    'Protect 1px details': 'history.diff.protect1px',
    'Activar borrado de fondo': 'history.diff.bgEnable',
    'Enable background removal': 'history.diff.bgEnable',
    'Desactivar borrado de fondo': 'history.diff.bgDisable',
    'Disable background removal': 'history.diff.bgDisable',
    'Etapas del pipeline': 'history.pipelineStages',
    'Pipeline stages': 'history.pipelineStages',
    'Ajuste de parámetros': 'history.diff.params',
    'Parameter adjustment': 'history.diff.params',
    'Cortar selección': 'history.cutSelection',
    'Cut selection': 'history.cutSelection',
    'Eliminar selección': 'history.deleteSelection',
    'Delete selection': 'history.deleteSelection',
    'Paleta original': 'history.originalPalette',
    'Original Palette': 'history.originalPalette',
    'Ajuste de color (HSL)': 'history.hslAdjust',
    'Color adjustment (HSL)': 'history.hslAdjust',
    'Descontaminar halos': 'history.decontaminateHalos',
    'Decontaminate halos': 'history.decontaminateHalos',
    'Voltear horizontal': 'history.flipH',
    'Flip horizontal': 'history.flipH',
    'Voltear vertical': 'history.flipV',
    'Flip vertical': 'history.flipV',
    'Rotar 90° izquierda': 'history.rotCCW',
    'Rotate 90° CCW': 'history.rotCCW',
    'Rotar 90° derecha': 'history.rotCW',
    'Rotate 90° CW': 'history.rotCW',
    'Rotar 180°': 'history.rot180',
    'Rotate 180°': 'history.rot180',
    'Centrar sprite': 'history.centerSprite',
    'Center sprite': 'history.centerSprite',
    'Reemplazar color': 'history.replaceColor',
    'Replace color': 'history.replaceColor',
    'Máscara protección': 'history.protectMask',
    'Protection mask': 'history.protectMask',
    'Desproteger máscara': 'history.unprotectMask',
    'Unprotect mask': 'history.unprotectMask',
    'Mover selección': 'history.moveSelection',
    'Move selection': 'history.moveSelection',
    'Limpiar máscara': 'history.clearMask',
    'Clear mask': 'history.clearMask',
    'Eliminar color de paleta': 'history.deletePaletteColor',
    'Delete palette color': 'history.deletePaletteColor',
    'Fusionar tonos': 'history.mergeTones',
    'Merge tones': 'history.mergeTones',
    'Agrupar tonos similares': 'history.mergeSimilar',
    'Merge similar tones': 'history.mergeSimilar',
    'Reparar defecto': 'history.repairDefect',
    'Repair defect': 'history.repairDefect',
    'Restablecer etapas del pipeline': 'history.resetPipeline',
    'Reset pipeline stages': 'history.resetPipeline',
    'Reordenar etapas': 'history.reorderStages',
    'Reorder stages': 'history.reorderStages',
    'Restablecer alineación subpíxel': 'history.resetSubpixel',
    'Reset subpixel offset': 'history.resetSubpixel',
    'Restablecer muestreo': 'history.resetSampling',
    'Reset sampling': 'history.resetSampling',
    'Restablecer eliminación de fondo': 'history.resetBgRemoval',
    'Reset background removal': 'history.resetBgRemoval',
    'Restablecer halos y alfa': 'history.resetHaloAlpha',
    'Reset halo & alpha': 'history.resetHaloAlpha',
    'Restablecer anti-interpolación': 'history.resetAntiInterp',
    'Reset anti-interpolation': 'history.resetAntiInterp',
    'Restablecer cuantización': 'history.resetQuant',
    'Reset quantization': 'history.resetQuant',
    'Restablecer dithering': 'history.resetDither',
    'Reset dithering': 'history.resetDither',
    'Restablecer detección de defectos': 'history.resetDefects',
    'Reset defect detection': 'history.resetDefects',
  };

  const exact = exactMap[raw];
  if (exact) return translate(exact, undefined, locale);

  // Parameterized describeParamsDiff() patterns
  let m = raw.match(/^(?:Ajuste de resolución lógica|Logical resolution) \((\d+)×(\d+)\)$/);
  if (m) return translate('history.diff.resolution', {w: m[1], h: m[2]}, locale);

  m = raw.match(/^(?:Alineación subpíxel|Subpixel offset) \(([-\d.]+), ([-\d.]+)\)$/);
  if (m) return translate('history.diff.offset', {ox: m[1], oy: m[2]}, locale);

  m = raw.match(/^(?:Muestreo|Sampling): (.+)$/);
  if (m) {
    const knownSampling: SamplingMethod[] = [
      'smartHybrid',
      'centerWeighted',
      'dominant',
      'median',
      'edgeAdaptive',
      'paletteVote',
      'center',
      'nearest',
    ];
    const methodLabel = (knownSampling as string[]).includes(m[1])
      ? translateSamplingLabel(m[1] as SamplingMethod, locale)
      : m[1];
    return translate('history.diff.sampling', {method: methodLabel}, locale);
  }

  m = raw.match(/^(?:Anti-interpolación|Anti-interpolation) \((\d+)%\)$/);
  if (m) return translate('history.diff.interpStrength', {val: m[1]}, locale);

  m = raw.match(/^(?:Tolerancia interpolación|Interpolation tolerance) \((\d+)%\)$/);
  if (m) return translate('history.diff.interpTolerance', {val: m[1]}, locale);

  m = raw.match(/^(?:Cuantización|Quantization): (.+)$/);
  if (m) {
    const knownQuant: QuantMethod[] = [
      'none',
      'kmeansOklab',
      'medianCut',
      'octree',
      'perceptual',
      'adaptive',
    ];
    const qLabel = (knownQuant as string[]).includes(m[1])
      ? translateQuantLabel(m[1] as QuantMethod, locale)
      : m[1];
    return translate('history.diff.quantMethod', {method: qLabel}, locale);
  }

  m = raw.match(/^(?:Paleta objetivo|Target palette) \((\d+) col\.\)$/);
  if (m) return translate('history.diff.targetColors', {val: m[1]}, locale);

  m = raw.match(/^(?:Fusión casi duplicados|Merge near-duplicates) \(ΔE (\d+)\)$/);
  if (m) return translate('history.diff.mergeDup', {val: m[1]}, locale);

  m = raw.match(/^Dithering: (.+)$/);
  if (m) {
    const knownDither: DitherMode[] = [
      'preserve',
      'none',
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
    const dLabel = (knownDither as string[]).includes(m[1])
      ? translateDitherLabel(m[1] as DitherMode, locale)
      : m[1];
    return translate('history.diff.ditherMode', {mode: dLabel}, locale);
  }

  m = raw.match(/^(?:Ajuste de dithering|Dithering adjustment) \((\d+)%\)$/);
  if (m) return translate('history.diff.ditherParams', {val: m[1]}, locale);

  m = raw.match(/^(?:Sensibilidad de defectos|Defect sensitivity) \((\d+)%\)$/);
  if (m) return translate('history.diff.artifactSens', {val: m[1]}, locale);

  m = raw.match(/^(?:Normalización IA|AI normalization) \((\d+)%\)$/);
  if (m) return translate('history.diff.aiCleanup', {val: m[1]}, locale);

  m = raw.match(/^(?:Tolerancia de fondo|Background tolerance) \((\d+)%\)$/);
  if (m) return translate('history.diff.bgTolerance', {val: m[1]}, locale);

  m = raw.match(/^(?:Descontaminación de halos|Halo decontamination) \((\d+)%\)$/);
  if (m) return translate('history.diff.haloDecontam', {val: m[1]}, locale);

  m = raw.match(/^(?:Umbral alfa|Alpha threshold) \((\d+)\)$/);
  if (m) return translate('history.diff.alphaThresh', {val: m[1]}, locale);

  return raw;
}

export function translateHistoryDetail(
  detail: string | undefined,
  locale: Locale = activeLocale,
): string | undefined {
  if (!detail) return detail;
  if (locale === 'en') {
    return detail.replace(/\bbloq\./g, 'locked');
  }
  return detail.replace(/\blocked\b/g, 'bloq.');
}
