import type {StudioTool} from '../components/ToolIcons';
import {Locale, translate, TranslationKey} from '../i18n';
import {getSmartSideWidth, normalizeDockLayout} from './dockState';
import {
  ALL_DOCK_PANEL_IDS,
  ALL_WORKSPACE_IDS,
  DOCK_LAYOUT_VERSION,
  DOCK_PANEL_META,
  DockLayoutState,
  DockPanelId,
  DockZoneId,
  WorkspaceId,
  WorkspacePersistenceState,
} from './dockTypes';

export interface WorkspaceDockSpec {
  rightTop: DockPanelId[];
  rightTopActive: DockPanelId;
  rightBottom: DockPanelId[];
  rightBottomActive: DockPanelId;
  bottom: DockPanelId[];
  bottomActive: DockPanelId | null;
  bottomHeight?: number;
  rightBottomHeight?: number;
}

export interface WorkspaceDefinition {
  id: WorkspaceId;
  label: string;
  shortcut: string;
  digit: '1' | '2' | '3' | '4' | '5' | '6';
  description: string;
  toolFilter: readonly StudioTool[] | 'all';
  showColorSwatches: boolean;
  dock: WorkspaceDockSpec;
}

export const DEFAULT_WORKSPACE_ID: WorkspaceId = 'restoration';

/**
 * Single Source of Truth for the 6 Blender-inspired Specialized Workspaces.
 * Switching workspaces ONLY swaps panel/tool layout configurations — NEVER copies
 * images, resets HistoryManager, alters pipeline parameters, or mutates documents.
 */
export const WORKSPACES: readonly WorkspaceDefinition[] = [
  {
    id: 'restoration',
    label: 'Restauración',
    shortcut: 'Alt+1',
    digit: '1',
    description:
      'Reconstrucción de píxeles, detección de cuadrícula, resolución objetivo, restauración automática y comparación.',
    toolFilter: ['crop', 'pan', 'zoom', 'eyedropper', 'protectMask'],
    showColorSwatches: false,
    dock: {
      rightTop: ['restoration', 'properties'],
      rightTopActive: 'restoration',
      rightBottom: ['navigator', 'history'],
      rightBottomActive: 'navigator',
      bottom: [],
      bottomActive: null,
      rightBottomHeight: 195,
    },
  },
  {
    id: 'editing',
    label: 'Edición',
    shortcut: 'Alt+2',
    digit: '2',
    description:
      'Lápiz, borrador, selecciones, relleno, formas, simetría y edición manual píxel a píxel 1:1.',
    toolFilter: 'all',
    showColorSwatches: true,
    dock: {
      rightTop: ['palettes', 'properties'],
      rightTopActive: 'palettes',
      rightBottom: ['navigator', 'history'],
      rightBottomActive: 'navigator',
      bottom: [],
      bottomActive: null,
      rightBottomHeight: 195,
    },
  },
  {
    id: 'palettes',
    label: 'Paletas',
    shortcut: 'Alt+3',
    digit: '3',
    description:
      'Cuantización, gestión de colores, reemplazo global, dithering, ajuste HSL y reducción de tonos.',
    toolFilter: ['eyedropper', 'replaceColor', 'fill', 'selectColor', 'pan', 'zoom'],
    showColorSwatches: true,
    dock: {
      rightTop: ['palettes', 'restoration'],
      rightTopActive: 'palettes',
      rightBottom: ['navigator', 'history'],
      rightBottomActive: 'navigator',
      bottom: [],
      bottomActive: null,
      rightBottomHeight: 195,
    },
  },
  {
    id: 'diagnostics',
    label: 'Diagnóstico',
    shortcut: 'Alt+4',
    digit: '4',
    description:
      'Detección de defectos, artefactos de interpolación, diferencias, píxeles modificados e indicadores de confianza.',
    toolFilter: ['pan', 'zoom', 'eyedropper', 'protectMask', 'pencil', 'eraser'],
    showColorSwatches: true,
    dock: {
      rightTop: ['diagnostics', 'restoration'],
      rightTopActive: 'diagnostics',
      rightBottom: ['navigator', 'history'],
      rightBottomActive: 'navigator',
      bottom: [],
      bottomActive: null,
      rightBottomHeight: 195,
    },
  },
  {
    id: 'spritesheet',
    label: 'Spritesheet',
    shortcut: 'Alt+5',
    digit: '5',
    description:
      'Recorte, división por cuadrícula, extracción por componentes conectados, organización y lotes.',
    toolFilter: ['crop', 'selectRect', 'wand', 'move', 'pan', 'zoom'],
    showColorSwatches: false,
    dock: {
      rightTop: ['spritesheets', 'properties'],
      rightTopActive: 'spritesheets',
      rightBottom: ['navigator'],
      rightBottomActive: 'navigator',
      bottom: ['batch'],
      bottomActive: 'batch',
      bottomHeight: 170,
      rightBottomHeight: 195,
    },
  },
  {
    id: 'export',
    label: 'Exportación',
    shortcut: 'Alt+6',
    digit: '6',
    description:
      'Formatos 1:1 y WebP, escalado vecino más cercano, transparencia, vista 1×/2×/4× y exportación individual o por lotes.',
    toolFilter: ['pan', 'zoom', 'crop'],
    showColorSwatches: false,
    dock: {
      rightTop: ['export', 'properties'],
      rightTopActive: 'export',
      rightBottom: ['navigator', 'batch'],
      rightBottomActive: 'navigator',
      bottom: [],
      bottomActive: null,
      rightBottomHeight: 195,
    },
  },
] as const;

const WORKSPACE_LABEL_I18N: Record<WorkspaceId, TranslationKey> = {
  restoration: 'workspace.restoration.label',
  editing: 'workspace.editing.label',
  palettes: 'workspace.palettes.label',
  diagnostics: 'workspace.diagnostics.label',
  spritesheet: 'workspace.spritesheet.label',
  export: 'workspace.export.label',
};

const WORKSPACE_DESC_I18N: Record<WorkspaceId, TranslationKey> = {
  restoration: 'workspace.restoration.desc',
  editing: 'workspace.editing.desc',
  palettes: 'workspace.palettes.desc',
  diagnostics: 'workspace.diagnostics.desc',
  spritesheet: 'workspace.spritesheet.desc',
  export: 'workspace.export.desc',
};

export function getWorkspaceLabel(id: WorkspaceId, locale?: Locale): string {
  return translate(WORKSPACE_LABEL_I18N[id], undefined, locale);
}

export function getWorkspaceDescription(
  id: WorkspaceId,
  locale?: Locale,
): string {
  return translate(WORKSPACE_DESC_I18N[id], undefined, locale);
}

export const WORKSPACE_BY_ID: Readonly<Record<WorkspaceId, WorkspaceDefinition>> =
  WORKSPACES.reduce(
    (acc, ws) => {
      acc[ws.id] = ws;
      return acc;
    },
    {} as Record<WorkspaceId, WorkspaceDefinition>,
  );

export const WORKSPACE_DIGIT_TO_ID: Readonly<Record<string, WorkspaceId>> =
  WORKSPACES.reduce(
    (acc, ws) => {
      acc[ws.digit] = ws.id;
      acc[`Digit${ws.digit}`] = ws.id;
      return acc;
    },
    {} as Record<string, WorkspaceId>,
  );

export function createWorkspaceDefaultLayout(
  workspaceId: WorkspaceId,
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440,
): DockLayoutState {
  const def = WORKSPACE_BY_ID[workspaceId] ?? WORKSPACE_BY_ID[DEFAULT_WORKSPACE_ID];
  const rightW = getSmartSideWidth(viewportWidth);
  const desiredBottomRight = def.dock.rightBottomHeight ?? 195;
  const rightBottomHeight =
    viewportHeight >= 700 ? desiredBottomRight : Math.min(168, desiredBottomRight);
  const rightTopRatio = viewportHeight >= 860 ? 0.68 : 0.62;
  const bottomHeight = def.dock.bottomHeight ?? 170;

  const visibleSet = new Set<DockPanelId>([
    ...def.dock.rightTop,
    ...def.dock.rightBottom,
    ...def.dock.bottom,
  ]);
  const hiddenPanels: DockPanelId[] = ALL_DOCK_PANEL_IDS.filter(
    (pid) => !visibleSet.has(pid),
  );

  const lastZoneByPanel = {} as Record<DockPanelId, DockZoneId>;
  for (const pid of ALL_DOCK_PANEL_IDS) {
    if (def.dock.rightTop.includes(pid)) lastZoneByPanel[pid] = 'right-top';
    else if (def.dock.rightBottom.includes(pid)) lastZoneByPanel[pid] = 'right-bottom';
    else if (def.dock.bottom.includes(pid)) lastZoneByPanel[pid] = 'bottom';
    else lastZoneByPanel[pid] = DOCK_PANEL_META[pid].defaultZone;
  }

  const rawLayout: DockLayoutState = {
    version: DOCK_LAYOUT_VERSION,
    activeWorkspace: def.id,
    layoutLocked: true,
    zones: {
      'left-aux': {
        panels: [],
        activePanel: null,
        collapsed: false,
      },
      'right-top': {
        panels: [...def.dock.rightTop],
        activePanel: def.dock.rightTopActive,
        collapsed: false,
      },
      'right-bottom': {
        panels: [...def.dock.rightBottom],
        activePanel: def.dock.rightBottomActive,
        collapsed: false,
      },
      bottom: {
        panels: [...def.dock.bottom],
        activePanel: def.dock.bottomActive,
        collapsed: false,
      },
    },
    hiddenPanels,
    lastZoneByPanel,
    dimensions: {
      leftWidth: 256,
      rightWidth: rightW,
      bottomHeight,
      rightBottomHeight,
      rightTopRatio,
    },
  };

  return normalizeDockLayout(rawLayout, rawLayout);
}

export function createAllDefaultWorkspaceLayouts(
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440,
): Record<WorkspaceId, DockLayoutState> {
  const layouts = {} as Record<WorkspaceId, DockLayoutState>;
  for (const wsId of ALL_WORKSPACE_IDS) {
    layouts[wsId] = createWorkspaceDefaultLayout(wsId, viewportHeight, viewportWidth);
  }
  return layouts;
}

export function createDefaultWorkspacePersistenceState(
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1440,
): WorkspacePersistenceState {
  return {
    version: DOCK_LAYOUT_VERSION,
    activeWorkspace: DEFAULT_WORKSPACE_ID,
    layoutsByWorkspace: createAllDefaultWorkspaceLayouts(
      viewportHeight,
      viewportWidth,
    ),
  };
}
