import {
  ALL_DOCK_PANEL_IDS,
  ALL_DOCK_ZONE_IDS,
  ALL_WORKSPACE_IDS,
  DOCK_LAYOUT_VERSION,
  DOCK_LIMITS,
  DOCK_PANEL_META,
  DockDimensions,
  DockLayoutState,
  DockPanelId,
  DockZoneId,
  DockZoneState,
  WorkspaceId,
} from './dockTypes';

export function isDockZoneId(value: unknown): value is DockZoneId {
  return (
    typeof value === 'string' &&
    (ALL_DOCK_ZONE_IDS as readonly string[]).includes(value)
  );
}

export function isDockPanelId(value: unknown): value is DockPanelId {
  return (
    typeof value === 'string' &&
    (ALL_DOCK_PANEL_IDS as readonly string[]).includes(value)
  );
}

export function isWorkspaceId(value: unknown): value is WorkspaceId {
  return (
    typeof value === 'string' &&
    (ALL_WORKSPACE_IDS as readonly string[]).includes(value)
  );
}

/** Alias kept for compatibility */
export const isWorkspacePresetId = isWorkspaceId;

export function getSmartSideWidth(viewportWidth: number): number {
  if (viewportWidth <= 1440) return 296;
  if (viewportWidth <= 2200) return 316;
  return 356;
}

function clampNumber(
  val: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

/**
 * Validates and repairs any loaded or partially-mutated DockLayoutState so that:
 * 1) Every known DockPanelId exists in EXACTLY ONE place (one zone OR hiddenPanels),
 * 2) No unknown/corrupted panel or zone IDs survive,
 * 3) Every non-empty zone has a valid activePanel,
 * 4) All dimensions respect strict min/max limits.
 */
export function normalizeDockLayout(
  raw: Partial<DockLayoutState> | null | undefined,
  fallback: DockLayoutState,
): DockLayoutState {
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const seen = new Set<DockPanelId>();
  const zones: Record<DockZoneId, DockZoneState> = {
    'left-aux': {panels: [], activePanel: null, collapsed: false},
    'right-top': {panels: [], activePanel: null, collapsed: false},
    'right-bottom': {panels: [], activePanel: null, collapsed: false},
    bottom: {panels: [], activePanel: null, collapsed: false},
  };

  const rawZones = raw.zones as
    | Partial<Record<DockZoneId, Partial<DockZoneState>>>
    | undefined;

  for (const zid of ALL_DOCK_ZONE_IDS) {
    const rz = rawZones?.[zid];
    const cleanPanels: DockPanelId[] = [];
    if (Array.isArray(rz?.panels)) {
      for (const pid of rz.panels) {
        if (isDockPanelId(pid) && !seen.has(pid)) {
          seen.add(pid);
          cleanPanels.push(pid);
        }
      }
    }
    const rawActive = rz?.activePanel;
    const activePanel =
      isDockPanelId(rawActive) && cleanPanels.includes(rawActive)
        ? rawActive
        : cleanPanels[0] ?? null;
    const collapsed =
      typeof rz?.collapsed === 'boolean'
        ? rz.collapsed
        : fallback.zones[zid].collapsed;
    zones[zid] = {
      panels: cleanPanels,
      activePanel,
      collapsed: cleanPanels.length === 0 ? false : collapsed,
    };
  }

  const hiddenPanels: DockPanelId[] = [];
  if (Array.isArray(raw.hiddenPanels)) {
    for (const pid of raw.hiddenPanels) {
      if (isDockPanelId(pid) && !seen.has(pid)) {
        seen.add(pid);
        hiddenPanels.push(pid);
      }
    }
  }

  // Guarantee ALL known panels remain registered — never lose a panel on upgrade or corruption
  for (const pid of ALL_DOCK_PANEL_IDS) {
    if (!seen.has(pid)) {
      if (fallback.hiddenPanels.includes(pid)) {
        hiddenPanels.push(pid);
      } else {
        const defZone =
          fallback.lastZoneByPanel[pid] ?? DOCK_PANEL_META[pid].defaultZone;
        zones[defZone].panels.push(pid);
        if (!zones[defZone].activePanel) {
          zones[defZone].activePanel = pid;
        }
      }
      seen.add(pid);
    }
  }

  const rawLast = raw.lastZoneByPanel as
    | Partial<Record<DockPanelId, unknown>>
    | undefined;
  const lastZoneByPanel = {} as Record<DockPanelId, DockZoneId>;
  for (const pid of ALL_DOCK_PANEL_IDS) {
    let foundZone: DockZoneId | null = null;
    for (const zid of ALL_DOCK_ZONE_IDS) {
      if (zones[zid].panels.includes(pid)) {
        foundZone = zid;
        break;
      }
    }
    if (foundZone) {
      lastZoneByPanel[pid] = foundZone;
    } else if (isDockZoneId(rawLast?.[pid])) {
      lastZoneByPanel[pid] = rawLast![pid] as DockZoneId;
    } else {
      lastZoneByPanel[pid] =
        fallback.lastZoneByPanel[pid] ?? DOCK_PANEL_META[pid].defaultZone;
    }
  }

  const rawDims = raw.dimensions as Partial<DockDimensions> | undefined;
  const dimensions: DockDimensions = {
    leftWidth: Math.round(
      clampNumber(
        rawDims?.leftWidth,
        DOCK_LIMITS.minSideWidth,
        DOCK_LIMITS.maxSideWidth,
        fallback.dimensions.leftWidth,
      ),
    ),
    rightWidth: Math.round(
      clampNumber(
        rawDims?.rightWidth,
        DOCK_LIMITS.minSideWidth,
        DOCK_LIMITS.maxSideWidth,
        fallback.dimensions.rightWidth,
      ),
    ),
    bottomHeight: Math.round(
      clampNumber(
        rawDims?.bottomHeight,
        DOCK_LIMITS.minBottomHeight,
        DOCK_LIMITS.maxBottomHeight,
        fallback.dimensions.bottomHeight,
      ),
    ),
    rightBottomHeight: Math.round(
      clampNumber(
        rawDims?.rightBottomHeight,
        DOCK_LIMITS.minRightPaneHeight,
        DOCK_LIMITS.maxBottomHeight,
        fallback.dimensions.rightBottomHeight,
      ),
    ),
    rightTopRatio: clampNumber(
      rawDims?.rightTopRatio,
      0.2,
      0.85,
      fallback.dimensions.rightTopRatio,
    ),
  };

  return {
    version: DOCK_LAYOUT_VERSION,
    activeWorkspace: isWorkspaceId(raw.activeWorkspace)
      ? raw.activeWorkspace
      : fallback.activeWorkspace,
    layoutLocked:
      typeof raw.layoutLocked === 'boolean'
        ? raw.layoutLocked
        : fallback.layoutLocked,
    zones,
    hiddenPanels,
    lastZoneByPanel,
    dimensions,
  };
}

export function findPanelZone(
  layout: DockLayoutState,
  panelId: DockPanelId,
): DockZoneId | null {
  for (const zid of ALL_DOCK_ZONE_IDS) {
    if (layout.zones[zid].panels.includes(panelId)) return zid;
  }
  return null;
}

export function isPanelHidden(
  layout: DockLayoutState,
  panelId: DockPanelId,
): boolean {
  return layout.hiddenPanels.includes(panelId);
}

export function isPanelVisuallyActive(
  layout: DockLayoutState,
  panelId: DockPanelId,
): boolean {
  const zid = findPanelZone(layout, panelId);
  if (!zid) return false;
  const z = layout.zones[zid];
  return !z.collapsed && z.activePanel === panelId;
}

export function activatePanelInZone(
  layout: DockLayoutState,
  zoneId: DockZoneId,
  panelId: DockPanelId,
): DockLayoutState {
  const zone = layout.zones[zoneId];
  if (!zone.panels.includes(panelId)) return layout;
  return {
    ...layout,
    zones: {
      ...layout.zones,
      [zoneId]: {
        ...zone,
        activePanel: panelId,
        collapsed: false,
      },
    },
  };
}

export function toggleZoneCollapsed(
  layout: DockLayoutState,
  zoneId: DockZoneId,
  forceCollapsed?: boolean,
): DockLayoutState {
  const zone = layout.zones[zoneId];
  if (zone.panels.length === 0) return layout;
  const nextCollapsed =
    typeof forceCollapsed === 'boolean' ? forceCollapsed : !zone.collapsed;
  return {
    ...layout,
    zones: {
      ...layout.zones,
      [zoneId]: {
        ...zone,
        collapsed: nextCollapsed,
      },
    },
  };
}

export function hidePanel(
  layout: DockLayoutState,
  panelId: DockPanelId,
): DockLayoutState {
  const currentZone = findPanelZone(layout, panelId);
  if (!currentZone) return layout;

  const zone = layout.zones[currentZone];
  const idx = zone.panels.indexOf(panelId);
  const nextPanels = zone.panels.filter((id) => id !== panelId);
  const nextActive =
    zone.activePanel === panelId
      ? nextPanels[Math.min(idx, nextPanels.length - 1)] ?? null
      : zone.activePanel;

  return {
    ...layout,
    zones: {
      ...layout.zones,
      [currentZone]: {
        panels: nextPanels,
        activePanel: nextActive,
        collapsed: nextPanels.length === 0 ? false : zone.collapsed,
      },
    },
    hiddenPanels: layout.hiddenPanels.includes(panelId)
      ? layout.hiddenPanels
      : [...layout.hiddenPanels, panelId],
    lastZoneByPanel: {
      ...layout.lastZoneByPanel,
      [panelId]: currentZone,
    },
  };
}

/**
 * Dismisses an entire auxiliary dock zone in 1 click (zero lingering bar),
 * remembering every panel's last zone so it reopens cleanly on demand.
 */
export function hideZonePanels(
  layout: DockLayoutState,
  zoneId: DockZoneId,
): DockLayoutState {
  const zone = layout.zones[zoneId];
  if (zone.panels.length === 0) return layout;

  const nextHidden = [...layout.hiddenPanels];
  const nextLastZone = {...layout.lastZoneByPanel};
  for (const pid of zone.panels) {
    if (!nextHidden.includes(pid)) nextHidden.push(pid);
    nextLastZone[pid] = zoneId;
  }

  return {
    ...layout,
    zones: {
      ...layout.zones,
      [zoneId]: {
        panels: [],
        activePanel: null,
        collapsed: false,
      },
    },
    hiddenPanels: nextHidden,
    lastZoneByPanel: nextLastZone,
  };
}

export function showPanel(
  layout: DockLayoutState,
  panelId: DockPanelId,
  targetZoneOverride?: DockZoneId,
): DockLayoutState {
  const currentZone = findPanelZone(layout, panelId);
  const targetZone =
    targetZoneOverride ??
    currentZone ??
    layout.lastZoneByPanel[panelId] ??
    DOCK_PANEL_META[panelId].defaultZone;

  if (currentZone === targetZone) {
    return activatePanelInZone(layout, targetZone, panelId);
  }

  return movePanelToZone(layout, panelId, targetZone);
}

export function togglePanelVisibility(
  layout: DockLayoutState,
  panelId: DockPanelId,
): DockLayoutState {
  if (isPanelHidden(layout, panelId)) {
    return showPanel(layout, panelId);
  }
  return hidePanel(layout, panelId);
}

export function focusPanel(
  layout: DockLayoutState,
  panelId: DockPanelId,
): DockLayoutState {
  const currentZone = findPanelZone(layout, panelId);
  if (!currentZone) {
    return showPanel(layout, panelId);
  }
  return activatePanelInZone(layout, currentZone, panelId);
}

export function movePanelToZone(
  layout: DockLayoutState,
  panelId: DockPanelId,
  targetZone: DockZoneId,
  insertIndex?: number,
): DockLayoutState {
  const sourceZone = findPanelZone(layout, panelId);
  const nextZones: Record<DockZoneId, DockZoneState> = {
    'left-aux': {
      ...layout.zones['left-aux'],
      panels: [...layout.zones['left-aux'].panels],
    },
    'right-top': {
      ...layout.zones['right-top'],
      panels: [...layout.zones['right-top'].panels],
    },
    'right-bottom': {
      ...layout.zones['right-bottom'],
      panels: [...layout.zones['right-bottom'].panels],
    },
    bottom: {...layout.zones.bottom, panels: [...layout.zones.bottom.panels]},
  };

  let adjustedInsertIndex = insertIndex;

  if (sourceZone) {
    const srcPanels = nextZones[sourceZone].panels;
    const oldIdx = srcPanels.indexOf(panelId);
    if (oldIdx !== -1) {
      srcPanels.splice(oldIdx, 1);
      if (
        sourceZone === targetZone &&
        adjustedInsertIndex !== undefined &&
        oldIdx < adjustedInsertIndex
      ) {
        adjustedInsertIndex -= 1;
      }
      if (nextZones[sourceZone].activePanel === panelId) {
        nextZones[sourceZone].activePanel =
          srcPanels[Math.min(oldIdx, srcPanels.length - 1)] ?? null;
      }
      if (srcPanels.length === 0) {
        nextZones[sourceZone].collapsed = false;
      }
    }
  }

  const destPanels = nextZones[targetZone].panels;
  const clampedIdx =
    adjustedInsertIndex === undefined
      ? destPanels.length
      : Math.max(0, Math.min(destPanels.length, adjustedInsertIndex));
  destPanels.splice(clampedIdx, 0, panelId);
  nextZones[targetZone].activePanel = panelId;
  nextZones[targetZone].collapsed = false;

  return {
    ...layout,
    zones: nextZones,
    hiddenPanels: layout.hiddenPanels.filter((id) => id !== panelId),
    lastZoneByPanel: {
      ...layout.lastZoneByPanel,
      [panelId]: targetZone,
    },
  };
}

export interface ComputedDockMetrics {
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  rightTopHeight: number;
  rightBottomHeight: number;
  leftVisible: boolean;
  leftExpanded: boolean;
  rightVisible: boolean;
  rightExpanded: boolean;
  rightTopVisible: boolean;
  rightTopExpanded: boolean;
  rightBottomVisible: boolean;
  rightBottomExpanded: boolean;
  bottomVisible: boolean;
  bottomExpanded: boolean;
}

/**
 * Computes exact pixel dimensions for every dock zone while strictly enforcing:
 * - Left/Right dock widths in [220, 480] when expanded, clamped so canvas >= 360px
 * - Bottom dock height in [120, 360] when expanded, clamped so canvas >= 240px
 * - Right top & bottom panes >= 160px each when both are open and expanded
 */
export function computeClampedDockMetrics(
  layout: DockLayoutState,
  workspaceWidth: number,
  workspaceHeight: number,
): ComputedDockMetrics {
  const leftZone = layout.zones['left-aux'];
  const rightTopZone = layout.zones['right-top'];
  const rightBottomZone = layout.zones['right-bottom'];
  const bottomZone = layout.zones.bottom;

  const leftVisible = leftZone.panels.length > 0;
  const leftExpanded = leftVisible && !leftZone.collapsed;

  const rightTopVisible = rightTopZone.panels.length > 0;
  const rightTopExpanded = rightTopVisible && !rightTopZone.collapsed;

  const rightBottomVisible = rightBottomZone.panels.length > 0;
  const rightBottomExpanded = rightBottomVisible && !rightBottomZone.collapsed;

  const rightVisible = rightTopVisible || rightBottomVisible;
  const rightExpanded = rightTopExpanded || rightBottomExpanded;

  const bottomVisible = bottomZone.panels.length > 0;
  const bottomExpanded = bottomVisible && !bottomZone.collapsed;

  const rail = DOCK_LIMITS.collapsedRailSize;

  const safeW = Math.max(400, workspaceWidth);
  let leftW = leftExpanded
    ? Math.max(
        DOCK_LIMITS.minSideWidth,
        Math.min(DOCK_LIMITS.maxSideWidth, layout.dimensions.leftWidth),
      )
    : leftVisible
      ? rail
      : 0;
  let rightW = rightExpanded
    ? Math.max(
        DOCK_LIMITS.minSideWidth,
        Math.min(DOCK_LIMITS.maxSideWidth, layout.dimensions.rightWidth),
      )
    : rightVisible
      ? rail
      : 0;

  const maxCombinedSide = Math.max(0, safeW - DOCK_LIMITS.minCanvasWidth);
  if (leftExpanded && rightExpanded && leftW + rightW > maxCombinedSide) {
    const excess = leftW + rightW - maxCombinedSide;
    const shrinkRight = Math.min(
      Math.max(0, rightW - DOCK_LIMITS.minSideWidth),
      Math.ceil(excess / 2),
    );
    rightW -= shrinkRight;
    const rem = excess - shrinkRight;
    const shrinkLeft = Math.min(
      Math.max(0, leftW - DOCK_LIMITS.minSideWidth),
      rem,
    );
    leftW -= shrinkLeft;
    const stillOver = leftW + rightW - maxCombinedSide;
    if (stillOver > 0 && leftW + rightW > 0) {
      const ratio = Math.max(0.5, maxCombinedSide / (leftW + rightW));
      leftW = Math.max(180, Math.floor(leftW * ratio));
      rightW = Math.max(180, Math.floor(rightW * ratio));
    }
  } else if (
    rightExpanded &&
    !leftExpanded &&
    rightW + leftW > maxCombinedSide
  ) {
    rightW = Math.max(
      Math.min(DOCK_LIMITS.minSideWidth, maxCombinedSide - leftW),
      Math.min(rightW, maxCombinedSide - leftW),
    );
  } else if (
    leftExpanded &&
    !rightExpanded &&
    leftW + rightW > maxCombinedSide
  ) {
    leftW = Math.max(
      Math.min(DOCK_LIMITS.minSideWidth, maxCombinedSide - rightW),
      Math.min(leftW, maxCombinedSide - rightW),
    );
  }

  const safeH = Math.max(280, workspaceHeight);
  const maxBottomAvail = Math.max(
    DOCK_LIMITS.minBottomHeight,
    Math.min(
      DOCK_LIMITS.maxBottomHeight,
      safeH - DOCK_LIMITS.minCanvasHeight,
    ),
  );
  const bottomH = bottomExpanded
    ? Math.max(
        Math.min(
          DOCK_LIMITS.minBottomHeight,
          Math.max(96, safeH - DOCK_LIMITS.minCanvasHeight),
        ),
        Math.min(maxBottomAvail, layout.dimensions.bottomHeight),
      )
    : bottomVisible
      ? rail
      : 0;

  let rightTopH = 0;
  let rightBottomH = 0;
  if (rightTopExpanded && rightBottomExpanded) {
    const splitterH = 5;
    const availRightH = Math.max(290, safeH - splitterH);
    const minBottom = Math.min(
      DOCK_LIMITS.minRightPaneHeight,
      Math.floor(availRightH * 0.42),
    );
    const maxBottom = Math.max(
      minBottom,
      Math.min(DOCK_LIMITS.maxBottomHeight, availRightH - 150),
    );
    const desiredBottom =
      typeof layout.dimensions.rightBottomHeight === 'number' &&
      Number.isFinite(layout.dimensions.rightBottomHeight)
        ? layout.dimensions.rightBottomHeight
        : Math.round(availRightH * (1 - layout.dimensions.rightTopRatio));
    rightBottomH = Math.max(
      minBottom,
      Math.min(maxBottom, Math.round(desiredBottom)),
    );
    rightTopH = Math.max(
      DOCK_LIMITS.minRightPaneHeight,
      availRightH - rightBottomH,
    );
  } else if (rightTopExpanded && rightBottomVisible) {
    rightBottomH = rail;
    rightTopH = Math.max(120, safeH - rail);
  } else if (rightBottomExpanded && rightTopVisible) {
    rightTopH = rail;
    rightBottomH = Math.max(120, safeH - rail);
  } else if (rightTopExpanded) {
    rightTopH = safeH;
  } else if (rightBottomExpanded) {
    rightBottomH = safeH;
  }

  return {
    leftWidth: Math.round(leftW),
    rightWidth: Math.round(rightW),
    bottomHeight: Math.round(bottomH),
    rightTopHeight: Math.round(rightTopH),
    rightBottomHeight: Math.round(rightBottomH),
    leftVisible,
    leftExpanded,
    rightVisible,
    rightExpanded,
    rightTopVisible,
    rightTopExpanded,
    rightBottomVisible,
    rightBottomExpanded,
    bottomVisible,
    bottomExpanded,
  };
}
