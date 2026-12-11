import {Locale, translate, TranslationKey} from '../i18n';

export type DockZoneId = 'left-aux' | 'right-top' | 'right-bottom' | 'bottom';

export type DockPanelId =
  | 'restoration'
  | 'properties'
  | 'palettes'
  | 'navigator'
  | 'history'
  | 'diagnostics'
  | 'spritesheets'
  | 'batch'
  | 'export';

export type WorkspaceId =
  | 'restoration'
  | 'editing'
  | 'palettes'
  | 'diagnostics'
  | 'spritesheet'
  | 'export';

/** Alias kept for compatibility across existing menu/dock imports */
export type WorkspacePresetId = WorkspaceId;

export interface DockZoneState {
  panels: DockPanelId[];
  activePanel: DockPanelId | null;
  collapsed: boolean;
}

export interface DockDimensions {
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  /** Explicit height in px for right-bottom (Navigator / History) when both right panes are open */
  rightBottomHeight: number;
  /** Fraction (0..1) of the right dock column height allocated to right-top when both panes are open */
  rightTopRatio: number;
}

export interface DockLayoutState {
  version: number;
  activeWorkspace: WorkspaceId;
  /** Locked by default so clicking tabs never triggers accidental dragging or redocking */
  layoutLocked: boolean;
  zones: Record<DockZoneId, DockZoneState>;
  hiddenPanels: DockPanelId[];
  lastZoneByPanel: Record<DockPanelId, DockZoneId>;
  dimensions: DockDimensions;
}

export interface WorkspacePersistenceState {
  version: 5;
  activeWorkspace: WorkspaceId;
  layoutsByWorkspace: Record<WorkspaceId, DockLayoutState>;
}

export interface DockPanelMeta {
  id: DockPanelId;
  label: string;
  shortLabel: string;
  description: string;
  defaultZone: DockZoneId;
}

export interface CanvasViewportRect {
  /** Left edge of the visible main canvas region in logical image pixels */
  x: number;
  /** Top edge of the visible main canvas region in logical image pixels */
  y: number;
  /** Width of the visible main canvas region in logical image pixels */
  w: number;
  /** Height of the visible main canvas region in logical image pixels */
  h: number;
  /** Current logical image width */
  imgW: number;
  /** Current logical image height */
  imgH: number;
  /** Screen CSS pixels per logical image X pixel */
  scaleX: number;
  /** Screen CSS pixels per logical image Y pixel */
  scaleY: number;
}

export const DOCK_LAYOUT_VERSION = 5 as const;

export const ALL_WORKSPACE_IDS: readonly WorkspaceId[] = [
  'restoration',
  'editing',
  'palettes',
  'diagnostics',
  'spritesheet',
  'export',
] as const;

export const ALL_DOCK_ZONE_IDS: readonly DockZoneId[] = [
  'left-aux',
  'right-top',
  'right-bottom',
  'bottom',
] as const;

export const ALL_DOCK_PANEL_IDS: readonly DockPanelId[] = [
  'restoration',
  'properties',
  'palettes',
  'navigator',
  'history',
  'diagnostics',
  'spritesheets',
  'batch',
  'export',
] as const;

const DOCK_ZONE_I18N: Record<DockZoneId, TranslationKey> = {
  'left-aux': 'dock.zone.left-aux',
  'right-top': 'dock.zone.right-top',
  'right-bottom': 'dock.zone.right-bottom',
  bottom: 'dock.zone.bottom',
};

const DOCK_PANEL_LABEL_I18N: Record<DockPanelId, TranslationKey> = {
  restoration: 'dock.panel.restoration.label',
  properties: 'dock.panel.properties.label',
  palettes: 'dock.panel.palettes.label',
  navigator: 'dock.panel.navigator.label',
  history: 'dock.panel.history.label',
  diagnostics: 'dock.panel.diagnostics.label',
  spritesheets: 'dock.panel.spritesheets.label',
  batch: 'dock.panel.batch.label',
  export: 'dock.panel.export.label',
};

const DOCK_PANEL_SHORT_I18N: Record<DockPanelId, TranslationKey> = {
  restoration: 'dock.panel.restoration.short',
  properties: 'dock.panel.properties.short',
  palettes: 'dock.panel.palettes.short',
  navigator: 'dock.panel.navigator.short',
  history: 'dock.panel.history.short',
  diagnostics: 'dock.panel.diagnostics.short',
  spritesheets: 'dock.panel.spritesheets.short',
  batch: 'dock.panel.batch.short',
  export: 'dock.panel.export.short',
};

const DOCK_PANEL_DESC_I18N: Record<DockPanelId, TranslationKey> = {
  restoration: 'dock.panel.restoration.desc',
  properties: 'dock.panel.properties.desc',
  palettes: 'dock.panel.palettes.desc',
  navigator: 'dock.panel.navigator.desc',
  history: 'dock.panel.history.desc',
  diagnostics: 'dock.panel.diagnostics.desc',
  spritesheets: 'dock.panel.spritesheets.desc',
  batch: 'dock.panel.batch.desc',
  export: 'dock.panel.export.desc',
};

export function getDockZoneLabel(zoneId: DockZoneId, locale?: Locale): string {
  return translate(DOCK_ZONE_I18N[zoneId], undefined, locale);
}

export function getDockPanelLabel(panelId: DockPanelId, locale?: Locale): string {
  return translate(DOCK_PANEL_LABEL_I18N[panelId], undefined, locale);
}

export function getDockPanelShortLabel(
  panelId: DockPanelId,
  locale?: Locale,
): string {
  return translate(DOCK_PANEL_SHORT_I18N[panelId], undefined, locale);
}

export function getDockPanelDescription(
  panelId: DockPanelId,
  locale?: Locale,
): string {
  return translate(DOCK_PANEL_DESC_I18N[panelId], undefined, locale);
}

export const DOCK_ZONE_LABELS: Record<DockZoneId, string> = {
  'left-aux': 'Left',
  'right-top': 'Right Top',
  'right-bottom': 'Right Bottom',
  bottom: 'Bottom',
};

export const DOCK_PANEL_META: Record<DockPanelId, DockPanelMeta> = {
  restoration: {
    id: 'restoration',
    label: 'Restauración',
    shortLabel: 'Restaurar',
    description:
      'Auto Restore, perfiles deterministas, comparación rápida, informe de resultados y etapas del pipeline.',
    defaultZone: 'right-top',
  },
  properties: {
    id: 'properties',
    label: 'Propiedades',
    shortLabel: 'Propiedades',
    description:
      'Cuadrícula, hipótesis, dimensiones 1:1 con bloqueo de proporción, transparencia, contorno y acabado.',
    defaultZone: 'right-top',
  },
  palettes: {
    id: 'palettes',
    label: 'Paletas',
    shortLabel: 'Paletas',
    description:
      'Anti-interpolación OKLab, cuantización, ordenación, paletas predefinidas, ajuste HSL y dithering.',
    defaultZone: 'right-top',
  },
  navigator: {
    id: 'navigator',
    label: 'Navegador',
    shortLabel: 'Navegador',
    description:
      'Vista completa con rectángulo de encuadre interactivo, paneo directo, zoom y vistas 1×/2×/4×.',
    defaultZone: 'right-bottom',
  },
  history: {
    id: 'history',
    label: 'Historial',
    shortLabel: 'Historial',
    description:
      'Lista interactiva de snapshots Deshacer/Rehacer con salto directo a cualquier estado.',
    defaultZone: 'right-bottom',
  },
  diagnostics: {
    id: 'diagnostics',
    label: 'Diagnóstico',
    shortLabel: 'Diagnóstico',
    description:
      'Estimaciones heurísticas, capas de inspección, lista de defectos estructurales y suite de validación.',
    defaultZone: 'right-top',
  },
  spritesheets: {
    id: 'spritesheets',
    label: 'Spritesheets',
    shortLabel: 'Spritesheets',
    description:
      'Recorte interactivo de imagen importada, división por cuadrícula y componentes conectados.',
    defaultZone: 'right-top',
  },
  batch: {
    id: 'batch',
    label: 'Lotes',
    shortLabel: 'Lotes',
    description:
      'Cola de sprites extraídos, selección, restauración por lotes y exportación de paquetes.',
    defaultZone: 'bottom',
  },
  export: {
    id: 'export',
    label: 'Exportación',
    shortLabel: 'Exportar',
    description:
      'PNG 1:1, WebP sin pérdida, copiar PNG, escalado vecino más cercano 1×–16×, ZIP/atlas y proyecto .pxr.json.',
    defaultZone: 'right-top',
  },
};

export const DOCK_LIMITS = {
  minSideWidth: 220,
  maxSideWidth: 480,
  minBottomHeight: 120,
  maxBottomHeight: 360,
  minRightPaneHeight: 160,
  minCanvasWidth: 360,
  minCanvasHeight: 240,
  collapsedRailSize: 24,
  tabBarHeight: 26,
} as const;
