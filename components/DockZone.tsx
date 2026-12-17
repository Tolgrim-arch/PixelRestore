import React, {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ALL_DOCK_ZONE_IDS,
  DockLayoutState,
  DockPanelId,
  DockZoneId,
  DockZoneState,
  getDockPanelLabel,
  getDockZoneLabel,
} from '../docking/dockTypes';
import {useI18n} from '../i18n';
import {getStudioFrameRect} from '../styles/tokens';
import {useDismissiblePopover} from './StudioUI';
import {
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronRight,
  UiIconClose,
  UiIconGripVertical,
  UiIconMoreHorizontal,
} from './ToolIcons';

export interface DockDragSession {
  panelId: DockPanelId;
  sourceZone: DockZoneId;
  pointerId: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  active: boolean;
  hoverZone: DockZoneId | null;
  insertIndex: number | undefined;
}

export interface DockZoneProps {
  zoneId: DockZoneId;
  zone: DockZoneState;
  dockLayout: DockLayoutState;
  layoutLocked: boolean;
  orientation?: 'vertical' | 'horizontal';
  /** When true and zone is collapsed, renders a slim 24px vertical rail (used for left-aux) */
  verticalCollapseRail?: boolean;
  style?: React.CSSProperties;
  className?: string;
  dragSession: DockDragSession | null;
  panelBadges?: Partial<Record<DockPanelId, React.ReactNode>>;
  onStartTabDrag: (
    panelId: DockPanelId,
    sourceZone: DockZoneId,
    e: React.PointerEvent<HTMLElement>,
  ) => void;
  onActivatePanel: (zoneId: DockZoneId, panelId: DockPanelId) => void;
  onToggleCollapse: (zoneId: DockZoneId) => void;
  onCloseZone?: (zoneId: DockZoneId) => void;
  onHidePanel: (panelId: DockPanelId) => void;
  onMovePanelToZone: (panelId: DockPanelId, targetZone: DockZoneId) => void;
  onToggleLayoutLocked: () => void;
  onResetLayout: () => void;
  renderPanel: (panelId: DockPanelId, zoneId: DockZoneId) => React.ReactNode;
}

interface TabMenuState {
  panelId: DockPanelId;
  left: number;
  top: number;
}

export const DockZone: React.FC<DockZoneProps> = ({
  zoneId,
  zone,
  layoutLocked,
  verticalCollapseRail = false,
  style,
  className = '',
  dragSession,
  panelBadges,
  onStartTabDrag,
  onActivatePanel,
  onToggleCollapse,
  onCloseZone,
  onHidePanel,
  onMovePanelToZone,
  onToggleLayoutLocked,
  onResetLayout,
  renderPanel,
}) => {
  const {locale, t} = useI18n();
  const [menuState, setMenuState] = useState<TabMenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const activePanel =
    zone.activePanel && zone.panels.includes(zone.activePanel)
      ? zone.activePanel
      : zone.panels[0] ?? null;

  const isDragOverZone = Boolean(
    !layoutLocked && dragSession?.active && dragSession.hoverZone === zoneId,
  );
  const insertIdx =
    isDragOverZone && dragSession?.insertIndex !== undefined
      ? dragSession.insertIndex
      : undefined;

  useDismissiblePopover(
    menuState !== null,
    () => setMenuState(null),
    [menuRef],
  );

  useLayoutEffect(() => {
    if (!menuState || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const frame = getStudioFrameRect();
    const clampedLeft = Math.max(
      frame.left + 4,
      Math.min(frame.right - rect.width - 4, menuState.left),
    );
    const clampedTop = Math.max(
      frame.top + 4,
      Math.min(frame.bottom - rect.height - 4, menuState.top),
    );
    if (
      Math.abs(clampedLeft - menuState.left) > 1 ||
      Math.abs(clampedTop - menuState.top) > 1
    ) {
      setMenuState((prev) =>
        prev ? {...prev, left: clampedLeft, top: clampedTop} : null,
      );
    }
  }, [menuState]);

  if (zone.panels.length === 0) return null;

  const openPanelMenu = (panelId: DockPanelId, x: number, y: number) => {
    setMenuState({panelId, left: x, top: y});
  };

  const renderContextMenu = () => {
    if (!menuState || typeof document === 'undefined') return null;
    const targetPanel = menuState.panelId;
    const targetLabel = getDockPanelLabel(targetPanel, locale);
    return createPortal(
      <div
        ref={menuRef}
        role="menu"
        aria-label={t('dock.optionsAria', {label: targetLabel})}
        style={{left: `${menuState.left}px`, top: `${menuState.top}px`}}
        className="pr-popover fixed z-[95] min-w-[232px] p-1 select-none bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
        <div className="px-2 py-1 text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-wider border-b border-[var(--border-subtle)] mb-0.5">
          {targetLabel}
        </div>
        {ALL_DOCK_ZONE_IDS.map((destZone) => {
          const isCurrent = destZone === zoneId;
          return (
            <button
              key={destZone}
              type="button"
              role="menuitem"
              disabled={isCurrent}
              onClick={() => {
                setMenuState(null);
                onMovePanelToZone(targetPanel, destZone);
              }}
              className="pr-menu-item">
              <span className="truncate">
                {t('dock.moveTo', {zone: getDockZoneLabel(destZone, locale)})}
              </span>
              {isCurrent && (
                <span className="font-mono text-[10px] text-[var(--accent)]">
                  {t('dock.current')}
                </span>
              )}
            </button>
          );
        })}
        <div className="pr-divider-h my-1 mx-1" />
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setMenuState(null);
            onToggleCollapse(zoneId);
          }}
          className="pr-menu-item">
          <span>
            {zone.collapsed ? t('dock.expandZone') : t('dock.collapseZone')}
          </span>
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setMenuState(null);
            onHidePanel(targetPanel);
          }}
          className="pr-menu-item">
          <span>{t('dock.hidePanel')}</span>
        </button>
        <div className="pr-divider-h my-1 mx-1" />
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setMenuState(null);
            onToggleLayoutLocked();
          }}
          className="pr-menu-item">
          <span>
            {layoutLocked ? t('dock.unlockLayout') : t('dock.lockLayout')}
          </span>
          {!layoutLocked && (
            <UiIconCheck size={12} className="text-[var(--accent)]" />
          )}
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setMenuState(null);
            onResetLayout();
          }}
          className="pr-menu-item">
          <span>{t('dock.resetLayout')}</span>
        </button>
      </div>,
      document.body,
    );
  };

  const zoneLabel = getDockZoneLabel(zoneId, locale);

  // ================= COLLAPSED RAIL STATE (24px) =================
  if (zone.collapsed) {
    if (verticalCollapseRail) {
      return (
        <>
          <div
            data-dock-drop-zone={zoneId}
            style={style}
            className={`relative flex flex-col items-center justify-between w-[24px] min-w-[24px] max-w-[24px] h-full bg-[var(--bg-base)] border-[var(--border-subtle)] select-none shrink-0 overflow-hidden ${className}`}>
            <button
              type="button"
              onClick={() => onToggleCollapse(zoneId)}
              data-studio-tip={t('dock.expandZoneTitle', {zone: zoneLabel})}
              aria-label={t('dock.expandZoneTitle', {zone: zoneLabel})}
              className="w-full h-[24px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] border-b border-[var(--border-subtle)] cursor-pointer shrink-0">
              <UiIconChevronRight size={13} />
            </button>
            <div className="flex-1 min-h-0 flex flex-col items-center gap-1 py-1.5 overflow-y-auto studio-scrollbar-none">
              {zone.panels.map((pid) => {
                const pLabel = getDockPanelLabel(pid, locale);
                return (
                <button
                  key={pid}
                  type="button"
                  data-dock-tab={pid}
                  data-dock-zone={zoneId}
                  onClick={() => onActivatePanel(zoneId, pid)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openPanelMenu(pid, e.clientX, e.clientY);
                  }}
                  data-studio-tip={t('dock.expandPanel', {label: pLabel})}
                  style={{writingMode: 'vertical-rl'}}
                  className="px-0.5 py-2 rounded-[3px] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] cursor-pointer transition-colors whitespace-nowrap rotate-180">
                  {pLabel}
                </button>
                );
              })}
            </div>
            {onCloseZone && (
              <button
                type="button"
                onClick={() => onCloseZone(zoneId)}
                data-studio-tip={t('dock.closeThisPanel')}
                aria-label={t('dock.closeThisPanel')}
                className="w-full h-[24px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] border-t border-[var(--border-subtle)] cursor-pointer shrink-0">
                <UiIconClose size={13} />
              </button>
            )}
            {isDragOverZone && (
              <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-[var(--accent)] bg-[var(--accent-muted)] z-20" />
            )}
          </div>
          {renderContextMenu()}
        </>
      );
    }

    // Horizontal collapsed header bar
    return (
      <>
        <div
          data-dock-drop-zone={zoneId}
          style={style}
          className={`relative min-h-[26px] w-full flex items-center justify-between gap-1 px-1.5 bg-[var(--bg-base)] border-[var(--border-subtle)] select-none shrink-0 overflow-hidden ${className}`}>
          <div className="flex flex-wrap items-center gap-1 min-w-0 flex-1 py-0.5">
            <button
              type="button"
              onClick={() => onToggleCollapse(zoneId)}
              data-studio-tip={t('dock.expandZoneTitle', {zone: zoneLabel})}
              aria-label={t('dock.expandZoneTitle', {zone: zoneLabel})}
              className="pr-btn-ghost !h-[18px] !w-[18px] !p-0 shrink-0">
              <UiIconChevronRight size={13} />
            </button>
            {zone.panels.map((pid) => {
              const pLabel = getDockPanelLabel(pid, locale);
              return (
              <button
                key={pid}
                type="button"
                data-dock-tab={pid}
                data-dock-zone={zoneId}
                onClick={() => onActivatePanel(zoneId, pid)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openPanelMenu(pid, e.clientX, e.clientY);
                }}
                data-studio-tip={t('dock.expandPanel', {label: pLabel})}
                className="h-[20px] px-2 rounded-[3px] text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-panel)] hover:bg-[var(--bg-control)] border border-[var(--border-subtle)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0">
                <span>{pLabel}</span>
                {panelBadges?.[pid]}
              </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {activePanel && (
              <button
                type="button"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  openPanelMenu(activePanel, r.right - 232, r.bottom + 4);
                }}
                data-studio-tip={t('dock.zoneOptions')}
                aria-label={t('dock.zoneOptionsAria')}
                className="pr-btn-ghost !h-[20px] !w-[20px] !p-0 shrink-0">
                <UiIconMoreHorizontal size={14} />
              </button>
            )}
            {onCloseZone && (
              <button
                type="button"
                onClick={() => onCloseZone(zoneId)}
                data-studio-tip={t('dock.closeThisPanel')}
                aria-label={t('dock.closeThisPanel')}
                className="h-[20px] px-1.5 rounded-[3px] inline-flex items-center gap-1 bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors shrink-0">
                <UiIconClose size={12} />
                {zoneId === 'bottom' && <span>{t('dock.close')}</span>}
              </button>
            )}
          </div>
          {isDragOverZone && (
            <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-[var(--accent)] bg-[var(--accent-muted)] z-20" />
          )}
        </div>
        {renderContextMenu()}
      </>
    );
  }

  // ================= EXPANDED DOCK ZONE =================
  const isBottomZone = zoneId === 'bottom';
  const useFixedTabGrid =
    (zoneId === 'right-top' || zoneId === 'left-aux') &&
    zone.panels.length >= 4;

  return (
    <>
      <section
        data-dock-drop-zone={zoneId}
        aria-label={t('dock.dockableZoneAria', {zone: zoneLabel})}
        style={style}
        className={`relative flex flex-col min-h-0 min-w-0 bg-[var(--bg-panel)] select-none overflow-hidden ${className}`}>
        <div
          role="tablist"
          aria-label={t('dock.panelsInZoneAria', {zone: zoneLabel})}
          className="flex items-stretch justify-between bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
          <div
            className={
              useFixedTabGrid
                ? 'grid grid-cols-3 flex-1 min-w-0 -mb-px'
                : 'flex flex-wrap items-center flex-1 min-w-0 -mb-px'
            }>
            {zone.panels.map((pid, idx) => {
              const isActive = pid === activePanel;
              const pLabel = getDockPanelLabel(pid, locale);
              const isDraggingThis = Boolean(
                !layoutLocked && dragSession?.active && dragSession.panelId === pid,
              );
              const showBarBefore = insertIdx === idx;
              const showBarAfter =
                idx === zone.panels.length - 1 &&
                insertIdx === zone.panels.length;

              return (
                <div
                  key={pid}
                  data-dock-tab={pid}
                  data-dock-zone={zoneId}
                  data-dock-tab-index={idx}
                  className={`relative flex items-stretch min-w-0 h-[26px] border-r border-b border-[var(--border-subtle)] transition-colors ${
                    useFixedTabGrid ? 'w-full' : 'shrink-0'
                  } ${
                    isActive
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-base)] text-[var(--text-secondary)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]'
                  } ${isDraggingThis ? 'opacity-40' : ''}`}>
                  {showBarBefore && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0.5 left-0 w-[2px] bg-[var(--accent)] z-20"
                    />
                  )}

                  {!layoutLocked && (
                    <span
                      data-dock-drag-handle="true"
                      role="button"
                      tabIndex={-1}
                      aria-label={t('dock.dragHandleAria', {label: pLabel})}
                      data-studio-tip={t('dock.dragHandleTitle', {label: pLabel})}
                      onPointerDown={(e) => {
                        if (e.button === 0) {
                          e.stopPropagation();
                          onStartTabDrag(pid, zoneId, e);
                        }
                      }}
                      className="inline-flex items-center justify-center pl-0.5 pr-0 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-grab active:cursor-grabbing select-none shrink-0">
                      <UiIconGripVertical size={12} />
                    </span>
                  )}

                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onActivatePanel(zoneId, pid)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      openPanelMenu(pid, e.clientX, e.clientY);
                    }}
                    data-studio-tip={t('dock.tabTitle', {label: pLabel})}
                    className={`relative h-full min-w-0 flex-1 inline-flex items-center gap-1 rounded-none text-[11px] font-medium leading-none whitespace-nowrap cursor-pointer bg-transparent border-0 text-inherit ${
                      useFixedTabGrid
                        ? 'justify-center px-1.5'
                        : layoutLocked
                          ? 'px-2.5'
                          : 'pl-1 pr-2.5'
                    }`}>
                    <span className="truncate">{pLabel}</span>
                    {panelBadges?.[pid]}
                  </button>

                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                    />
                  )}

                  {showBarAfter && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0.5 right-0 w-[2px] bg-[var(--accent)] z-20"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="self-stretch flex items-start gap-0.5 px-1 pt-[3px] pb-[2px] border-l border-[var(--border-subtle)] bg-[var(--bg-base)] shrink-0">
            {activePanel && (
              <button
                type="button"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  openPanelMenu(activePanel, r.right - 232, r.bottom + 4);
                }}
                data-studio-tip={t('dock.zoneOptions')}
                aria-label={t('dock.zoneOptionsAria')}
                className="pr-btn-ghost !h-[20px] !w-[20px] !p-0">
                <UiIconMoreHorizontal size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleCollapse(zoneId)}
              data-studio-tip={t('dock.collapseZoneTitle', {zone: zoneLabel})}
              aria-label={t('dock.collapseZoneTitle', {zone: zoneLabel})}
              className="pr-btn-ghost !h-[20px] !w-[20px] !p-0">
              <UiIconChevronDown size={13} />
            </button>
            {onCloseZone && (
              <button
                type="button"
                onClick={() => onCloseZone(zoneId)}
                data-studio-tip={t('dock.closeThisPanel')}
                aria-label={t('dock.closeThisPanel')}
                className={`h-[20px] rounded-[3px] inline-flex items-center justify-center gap-1 bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors shrink-0 ${
                  isBottomZone ? 'px-2' : 'w-[20px] p-0'
                }`}>
                <UiIconClose size={12} />
                {isBottomZone && <span>{t('dock.close')}</span>}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 min-w-0 overflow-hidden bg-[var(--bg-panel)] flex flex-col">
          {activePanel && renderPanel(activePanel, zoneId)}
        </div>

        {isDragOverZone &&
          dragSession &&
          (dragSession.sourceZone !== zoneId || insertIdx === undefined) && (
            <div className="pointer-events-none absolute inset-1 border-2 border-dashed border-[var(--accent)] rounded-[3px] bg-[var(--accent-muted)] z-30 flex items-center justify-center p-2">
              <span className="px-2 py-1 rounded-[3px] bg-[var(--bg-panel)] border border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]">
                {t('dock.dropToDock', {zone: zoneLabel})}
              </span>
            </div>
          )}
      </section>
      {renderContextMenu()}
    </>
  );
};

/* ================= DRAGGABLE BOUNDARY RESIZER (4px hit target) ================= */

export interface DockSplitterProps {
  orientation: 'vertical' | 'horizontal';
  ariaLabel: string;
  onResizeStart: () => number;
  onResizeDelta: (startValue: number, deltaPx: number) => void;
  onDoubleClickReset?: () => void;
  className?: string;
}

export const DockSplitter: React.FC<DockSplitterProps> = ({
  orientation,
  ariaLabel,
  onResizeStart,
  onResizeDelta,
  onDoubleClickReset,
  className = '',
}) => {
  const [dragging, setDragging] = useState(false);
  const stateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startCoord: number;
    startValue: number;
  }>({active: false, pointerId: null, startCoord: 0, startValue: 0});

  const {t} = useI18n();
  const isVertical = orientation === 'vertical';

  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={ariaLabel}
      data-studio-tip={t('dock.splitterTitle')}
      onDoubleClick={onDoubleClickReset}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic pointer capture failures
          }
        }
        stateRef.current = {
          active: true,
          pointerId: e.pointerId,
          startCoord: isVertical ? e.clientX : e.clientY,
          startValue: onResizeStart(),
        };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const s = stateRef.current;
        if (!s.active || (s.pointerId !== null && s.pointerId !== e.pointerId)) {
          return;
        }
        const cur = isVertical ? e.clientX : e.clientY;
        onResizeDelta(s.startValue, cur - s.startCoord);
      }}
      onPointerUp={(e) => {
        const s = stateRef.current;
        if (!s.active || (s.pointerId !== null && s.pointerId !== e.pointerId)) {
          return;
        }
        s.active = false;
        s.pointerId = null;
        setDragging(false);
      }}
      onPointerCancel={() => {
        stateRef.current.active = false;
        stateRef.current.pointerId = null;
        setDragging(false);
      }}
      onLostPointerCapture={() => {
        stateRef.current.active = false;
        stateRef.current.pointerId = null;
        setDragging(false);
      }}
      className={`relative shrink-0 touch-none select-none z-20 transition-colors ${
        isVertical
          ? 'w-[4px] h-full cursor-col-resize'
          : 'h-[5px] w-full cursor-row-resize'
      } ${
        dragging
          ? 'bg-[var(--accent)]'
          : 'bg-[var(--bg-base)] hover:bg-[var(--accent-muted)]'
      } ${className}`}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute ${
          isVertical
            ? 'inset-y-0 left-1/2 -translate-x-1/2 w-[1px]'
            : 'inset-x-0 top-1/2 -translate-y-1/2 h-[1px]'
        } ${dragging ? 'bg-[var(--accent)]' : 'bg-[var(--border-subtle)]'}`}
      />
    </div>
  );
};

/* ================= FLOATING POINTER-TRACKED DRAG GHOST ================= */

export const DockDragPreviewGhost: React.FC<{dragSession: DockDragSession | null}> = ({
  dragSession,
}) => {
  const {locale} = useI18n();
  if (!dragSession || !dragSession.active) return null;
  const label = getDockPanelLabel(dragSession.panelId, locale);
  const targetLabel = dragSession.hoverZone
    ? getDockZoneLabel(dragSession.hoverZone, locale)
    : null;

  const frame = getStudioFrameRect();
  return (
    <div
      style={{
        left: `${Math.max(frame.left + 4, Math.min(frame.right - 180, dragSession.currentX + 12))}px`,
        top: `${Math.max(frame.top + 4, Math.min(frame.bottom - 44, dragSession.currentY + 12))}px`,
      }}
      className="pr-popover pointer-events-none fixed z-[90] px-2.5 py-1 border-[var(--accent)] flex items-center gap-2 select-none">
      <span className="w-1.5 h-1.5 rounded-[2px] bg-[var(--accent)] shrink-0" />
      <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
        {label}
      </span>
      {targetLabel && (
        <span className="text-[10px] font-mono text-[var(--text-secondary)] whitespace-nowrap">
          → {targetLabel}
        </span>
      )}
    </div>
  );
};

/* ================= SLIM EDGE DROP TARGETS FOR EMPTY ZONES ================= */

export const DockEdgeDropTargets: React.FC<{
  dragSession: DockDragSession | null;
  layoutLocked: boolean;
  showLeftEdge: boolean;
  showRightTopEdge: boolean;
  showRightBottomEdge: boolean;
  showBottomEdge: boolean;
}> = ({
  dragSession,
  layoutLocked,
  showLeftEdge,
  showRightTopEdge,
  showRightBottomEdge,
  showBottomEdge,
}) => {
  const {locale, t} = useI18n();
  if (layoutLocked || !dragSession || !dragSession.active) return null;

  const isHover = (zid: DockZoneId) => dragSession.hoverZone === zid;

  return (
    <>
      {showLeftEdge && (
        <div
          data-dock-drop-zone="left-aux"
          className={`absolute inset-y-2 left-2 w-[72px] z-40 rounded-[4px] border-2 border-dashed flex items-center justify-center transition-colors ${
            isHover('left-aux')
              ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-base)]'
          }`}>
          <span
            style={{writingMode: 'vertical-rl'}}
            className="text-[11px] font-medium text-[var(--text-primary)] rotate-180 whitespace-nowrap">
            {t('dock.dockLeft')}
          </span>
        </div>
      )}

      {showRightTopEdge && (
        <div
          data-dock-drop-zone="right-top"
          className={`absolute top-2 right-2 w-[84px] ${
            showRightBottomEdge ? 'bottom-[calc(50%+4px)]' : 'bottom-2'
          } z-40 rounded-[4px] border-2 border-dashed flex items-center justify-center p-1 text-center transition-colors ${
            isHover('right-top')
              ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-base)]'
          }`}>
          <span className="text-[11px] font-medium text-[var(--text-primary)] leading-tight">
            {getDockZoneLabel('right-top', locale)}
          </span>
        </div>
      )}

      {showRightBottomEdge && (
        <div
          data-dock-drop-zone="right-bottom"
          className={`absolute bottom-2 right-2 w-[84px] ${
            showRightTopEdge ? 'top-[calc(50%+4px)]' : 'top-2'
          } z-40 rounded-[4px] border-2 border-dashed flex items-center justify-center p-1 text-center transition-colors ${
            isHover('right-bottom')
              ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-base)]'
          }`}>
          <span className="text-[11px] font-medium text-[var(--text-primary)] leading-tight">
            {getDockZoneLabel('right-bottom', locale)}
          </span>
        </div>
      )}

      {showBottomEdge && (
        <div
          data-dock-drop-zone="bottom"
          className={`absolute inset-x-12 bottom-2 h-[48px] z-40 rounded-[4px] border-2 border-dashed flex items-center justify-center transition-colors ${
            isHover('bottom')
              ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-base)]'
          }`}>
          <span className="text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap">
            {t('dock.dropBottom')}
          </span>
        </div>
      )}
    </>
  );
};
