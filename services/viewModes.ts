import {DiagnosticOverlayState, ViewMode} from '../engine/types';
import {Locale, translate, TranslationKey} from '../i18n';

export type ViewModeGroup = 'primary' | 'compare' | 'analysis';

export interface ViewModeMeta {
  id: ViewMode;
  label: string;
  shortLabel: string;
  menuLabel: string;
  shortcut?: string;
  group: ViewModeGroup;
  readOnly: boolean;
  isAnalysis: boolean;
  isComparison: boolean;
}

/**
 * Single Source of Truth for every Viewport Mode across MenuBar, ViewModeSelector,
 * StudioCanvas, keyboard shortcuts, and App.tsx.
 */
export const VIEW_MODE_METADATA: Record<ViewMode, ViewModeMeta> = {
  original: {
    id: 'original',
    label: 'Original',
    shortLabel: 'Orig.',
    menuLabel: 'Imagen original',
    shortcut: '1',
    group: 'primary',
    readOnly: true,
    isAnalysis: false,
    isComparison: false,
  },
  restored: {
    id: 'restored',
    label: 'Restaurado',
    shortLabel: 'Rest.',
    menuLabel: 'Imagen restaurada',
    shortcut: '2',
    group: 'primary',
    readOnly: false,
    isAnalysis: false,
    isComparison: false,
  },
  native1x: {
    id: 'native1x',
    label: 'Vista nativa 1:1',
    shortLabel: '1:1',
    menuLabel: 'Vista nativa 1:1',
    shortcut: '0',
    group: 'primary',
    readOnly: false,
    isAnalysis: false,
    isComparison: false,
  },
  slider: {
    id: 'slider',
    label: 'Comparación A/B',
    shortLabel: 'A/B',
    menuLabel: 'Comparación A/B',
    shortcut: '3',
    group: 'compare',
    readOnly: true,
    isAnalysis: false,
    isComparison: true,
  },
  sideBySide: {
    id: 'sideBySide',
    label: 'Lado a lado',
    shortLabel: 'Lado a lado',
    menuLabel: 'Vista lado a lado',
    shortcut: '4',
    group: 'compare',
    readOnly: false,
    isAnalysis: false,
    isComparison: true,
  },
  overlay: {
    id: 'overlay',
    label: 'Superposición',
    shortLabel: 'Superp.',
    menuLabel: 'Superposición',
    shortcut: '5',
    group: 'compare',
    readOnly: true,
    isAnalysis: false,
    isComparison: true,
  },
  gridOverlay: {
    id: 'gridOverlay',
    label: 'Cuadrícula detectada',
    shortLabel: 'Cuadrícula',
    menuLabel: 'Cuadrícula',
    shortcut: '6',
    group: 'analysis',
    readOnly: false,
    isAnalysis: true,
    isComparison: false,
  },
  defectMap: {
    id: 'defectMap',
    label: 'Mapa de defectos',
    shortLabel: 'Defectos',
    menuLabel: 'Defectos',
    shortcut: '7',
    group: 'analysis',
    readOnly: false,
    isAnalysis: true,
    isComparison: false,
  },
  diffMap: {
    id: 'diffMap',
    label: 'Mapa de diferencias',
    shortLabel: 'Dif.',
    menuLabel: 'Diferencias',
    shortcut: '8',
    group: 'analysis',
    readOnly: true,
    isAnalysis: true,
    isComparison: false,
  },
  modifiedMap: {
    id: 'modifiedMap',
    label: 'Píxeles modificados',
    shortLabel: 'Mod.',
    menuLabel: 'Píxeles modificados',
    shortcut: '9',
    group: 'analysis',
    readOnly: true,
    isAnalysis: true,
    isComparison: false,
  },
  paletteView: {
    id: 'paletteView',
    label: 'Vista de paleta',
    shortLabel: 'Paleta',
    menuLabel: 'Vista de paleta',
    group: 'analysis',
    readOnly: true,
    isAnalysis: true,
    isComparison: false,
  },
};

export const COMPARE_VIEW_MODES: readonly ViewModeMeta[] = [
  VIEW_MODE_METADATA.slider,
  VIEW_MODE_METADATA.sideBySide,
  VIEW_MODE_METADATA.overlay,
];

export const ANALYSIS_VIEW_MODES: readonly ViewModeMeta[] = [
  VIEW_MODE_METADATA.gridOverlay,
  VIEW_MODE_METADATA.defectMap,
  VIEW_MODE_METADATA.diffMap,
  VIEW_MODE_METADATA.modifiedMap,
];

export const MENU_ORDERED_VIEW_MODES: readonly ViewModeMeta[] = [
  VIEW_MODE_METADATA.original,
  VIEW_MODE_METADATA.restored,
  VIEW_MODE_METADATA.slider,
  VIEW_MODE_METADATA.sideBySide,
  VIEW_MODE_METADATA.overlay,
  VIEW_MODE_METADATA.gridOverlay,
  VIEW_MODE_METADATA.defectMap,
  VIEW_MODE_METADATA.diffMap,
  VIEW_MODE_METADATA.modifiedMap,
];

export const VIEW_SHORTCUT_TO_MODE: Readonly<Record<string, ViewMode>> =
  MENU_ORDERED_VIEW_MODES.reduce(
    (acc, meta) => {
      if (meta.shortcut) acc[meta.shortcut] = meta.id;
      return acc;
    },
    {} as Record<string, ViewMode>,
  );

export const DEFAULT_DIAGNOSTIC_OVERLAYS: DiagnosticOverlayState = {
  showSuspicious: false,
  showDetectedDefects: false,
  showModifiedPixels: false,
  hiddenCategories: [],
};

export function createDefaultDiagnosticOverlays(): DiagnosticOverlayState {
  return {
    showSuspicious: false,
    showDetectedDefects: false,
    showModifiedPixels: false,
    hiddenCategories: [],
  };
}

export function isReadOnlyViewMode(mode: ViewMode): boolean {
  return VIEW_MODE_METADATA[mode].readOnly;
}

export function isAnalysisViewMode(mode: ViewMode): boolean {
  return VIEW_MODE_METADATA[mode].isAnalysis;
}

export function isComparisonViewMode(mode: ViewMode): boolean {
  return VIEW_MODE_METADATA[mode].isComparison;
}

export function hasActiveDiagnosticOverlays(
  overlays?: DiagnosticOverlayState | null,
): boolean {
  if (!overlays) return false;
  return Boolean(
    overlays.showSuspicious ||
      overlays.showDetectedDefects ||
      overlays.showModifiedPixels,
  );
}

const VIEW_MODE_LABEL_I18N: Record<ViewMode, TranslationKey> = {
  original: 'view.original.label',
  restored: 'view.restored.label',
  native1x: 'view.native1x.label',
  slider: 'view.slider.label',
  sideBySide: 'view.sideBySide.label',
  overlay: 'view.overlay.label',
  gridOverlay: 'view.gridOverlay.label',
  defectMap: 'view.defectMap.label',
  diffMap: 'view.diffMap.label',
  modifiedMap: 'view.modifiedMap.label',
  paletteView: 'view.paletteView.label',
};

const VIEW_MODE_SHORT_I18N: Record<ViewMode, TranslationKey> = {
  original: 'view.original.short',
  restored: 'view.restored.short',
  native1x: 'view.native1x.short',
  slider: 'view.slider.short',
  sideBySide: 'view.sideBySide.short',
  overlay: 'view.overlay.short',
  gridOverlay: 'view.gridOverlay.short',
  defectMap: 'view.defectMap.short',
  diffMap: 'view.diffMap.short',
  modifiedMap: 'view.modifiedMap.short',
  paletteView: 'view.paletteView.short',
};

const VIEW_MODE_MENU_I18N: Record<ViewMode, TranslationKey> = {
  original: 'view.original.menu',
  restored: 'view.restored.menu',
  native1x: 'view.native1x.menu',
  slider: 'view.slider.menu',
  sideBySide: 'view.sideBySide.menu',
  overlay: 'view.overlay.menu',
  gridOverlay: 'view.gridOverlay.menu',
  defectMap: 'view.defectMap.menu',
  diffMap: 'view.diffMap.menu',
  modifiedMap: 'view.modifiedMap.menu',
  paletteView: 'view.paletteView.menu',
};

export function getViewModeLabel(mode: ViewMode, locale?: Locale): string {
  return translate(VIEW_MODE_LABEL_I18N[mode], undefined, locale);
}

export function getViewModeShortLabel(mode: ViewMode, locale?: Locale): string {
  return translate(VIEW_MODE_SHORT_I18N[mode], undefined, locale);
}

export function getViewModeMenuLabel(mode: ViewMode, locale?: Locale): string {
  return translate(VIEW_MODE_MENU_I18N[mode], undefined, locale);
}

/**
 * Returns a concise localized label when an analysis mode, overlay mode,
 * or any diagnostic canvas layer is currently active (null when canvas is clean).
 */
export function getActiveAnalysisBannerLabel(
  viewMode: ViewMode,
  overlays?: DiagnosticOverlayState | null,
  locale?: Locale,
): string | null {
  const meta = VIEW_MODE_METADATA[viewMode];
  if (meta.isAnalysis || viewMode === 'overlay') {
    return getViewModeLabel(viewMode, locale);
  }
  if (!overlays || viewMode === 'original') return null;

  const activeLayers: string[] = [];
  if (overlays.showDetectedDefects) {
    activeLayers.push(translate('view.layerDefects', undefined, locale));
  }
  if (overlays.showModifiedPixels) {
    activeLayers.push(translate('view.layerModified', undefined, locale));
  }
  if (overlays.showSuspicious) {
    activeLayers.push(translate('view.layerSuspicious', undefined, locale));
  }

  if (activeLayers.length === 0) return null;
  if (activeLayers.length === 1) {
    return translate('view.layerSingle', {layer: activeLayers[0]}, locale);
  }
  return translate(
    'view.layerMulti',
    {layers: activeLayers.join(' + ')},
    locale,
  );
}
