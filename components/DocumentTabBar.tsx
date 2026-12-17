import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {StudioDocument} from '../documents/documentTypes';
import {useI18n} from '../i18n';
import {getStudioFrameRect, TOKENS} from '../styles/tokens';
import {useDismissiblePopover} from './StudioUI';
import {UiIconClose, UiIconPlus} from './ToolIcons';

/**
 * PixelRestore — Barra de pestañas de documentos estilo Photoshop / Aseprite (28px).
 * - Reordenación por Pointer Events (cero HTML5 DnD).
 * - Renombrado en línea (doble clic, F2 o menú contextual).
 * - Indicador de cambios sin guardar (#CFA054) que se transforma en botón cerrar (×) al pasar el cursor.
 * - Clic central para cerrar pestaña.
 * - Menú contextual con clic derecho y tooltip flotante enriquecido (position: fixed).
 */

export interface DocumentTabBarProps {
  documents: StudioDocument[];
  activeDocId: string;
  activeDocDirty: boolean;
  activeDocLogicalW: number;
  activeDocLogicalH: number;
  activeDocSourceW: number;
  activeDocSourceH: number;
  activeDocPaletteCount: number;
  activeDocSpritesCount: number;
  onSelectTab: (docId: string) => void;
  onRequestCloseTab: (docId: string) => void;
  onRequestCloseOthers: (docId: string) => void;
  onRequestCloseSaved: () => void;
  onRenameTab: (docId: string, newName: string) => void;
  onDuplicateTab: (docId: string) => void;
  onReorderTabs: (fromIndex: number, toIndex: number) => void;
  onNewImport: () => void;
  disableTooltips?: boolean;
  rightSlot?: React.ReactNode;
}

interface TabDragState {
  docId: string;
  docName: string;
  fromIndex: number;
  pointerId: number;
  startX: number;
  currentX: number;
  currentY: number;
  active: boolean;
  targetIndex: number;
}

interface TabContextMenuState {
  docId: string;
  x: number;
  y: number;
}

interface TabTooltipState {
  docId: string;
  left: number;
  top: number;
}

const IconTabClose: React.FC = () => <UiIconClose size={12} />;
const IconTabPlus: React.FC = () => <UiIconPlus size={14} />;

export const DocumentTabBar: React.FC<DocumentTabBarProps> = ({
  documents,
  activeDocId,
  activeDocDirty,
  activeDocLogicalW,
  activeDocLogicalH,
  activeDocSourceW,
  activeDocSourceH,
  activeDocPaletteCount,
  activeDocSpritesCount,
  onSelectTab,
  onRequestCloseTab,
  onRequestCloseOthers,
  onRequestCloseSaved,
  onRenameTab,
  onDuplicateTab,
  onReorderTabs,
  onNewImport,
  disableTooltips = false,
  rightSlot,
}) => {
  const {t} = useI18n();
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const [contextMenu, setContextMenu] = useState<TabContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const [tooltip, setTooltip] = useState<TabTooltipState | null>(null);
  const tooltipTimerRef = useRef<number | null>(null);

  const [dragState, setDragState] = useState<TabDragState | null>(null);
  const dragStateRef = useRef<TabDragState | null>(null);
  dragStateRef.current = dragState;
  const suppressClickDocRef = useRef<string | null>(null);

  const tabRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const clearTooltipTimer = useCallback(() => {
    if (tooltipTimerRef.current !== null) {
      window.clearTimeout(tooltipTimerRef.current);
      tooltipTimerRef.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearTooltipTimer();
    setTooltip(null);
  }, [clearTooltipTimer]);

  useEffect(() => {
    return () => clearTooltipTimer();
  }, [clearTooltipTimer]);

  // Focus and select inline rename input on open
  useEffect(() => {
    if (renamingDocId) {
      hideTooltip();
      const id = window.requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [renamingDocId, hideTooltip]);

  const beginRename = useCallback(
    (doc: StudioDocument) => {
      hideTooltip();
      setContextMenu(null);
      setRenamingDocId(doc.id);
      setRenameDraft(doc.name);
    },
    [hideTooltip],
  );

  const commitRename = useCallback(() => {
    if (!renamingDocId) return;
    const id = renamingDocId;
    const trimmed = renameDraft.trim();
    setRenamingDocId(null);
    if (trimmed) {
      onRenameTab(id, trimmed);
    }
  }, [renamingDocId, renameDraft, onRenameTab]);

  const cancelRename = useCallback(() => {
    setRenamingDocId(null);
  }, []);

  // Close context menu on outside click or Esc via shared DRY hook
  useDismissiblePopover(
    contextMenu !== null,
    () => setContextMenu(null),
    [contextMenuRef],
  );

  // Pointer-event tab drag reordering (zero HTML5 DnD quirks)
  const isDragMounted = dragState !== null;
  useEffect(() => {
    if (!isDragMounted) return;

    const computeTargetIndex = (clientX: number): number => {
      let idx = documents.length;
      for (let i = 0; i < documents.length; i++) {
        const el = tabRefs.current.get(documents[i].id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (clientX < r.left + r.width * 0.5) {
          idx = i;
          break;
        }
      }
      return idx;
    };

    const onMove = (e: PointerEvent) => {
      const cur = dragStateRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dist = Math.abs(e.clientX - cur.startX);
      const active = cur.active || dist > 6;
      if (!active) return;

      hideTooltip();
      const targetIndex = computeTargetIndex(e.clientX);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              active: true,
              currentX: e.clientX,
              currentY: e.clientY,
              targetIndex,
            }
          : null,
      );
    };

    const finish = (commit: boolean, pointerId?: number) => {
      const cur = dragStateRef.current;
      if (!cur) return;
      if (pointerId !== undefined && cur.pointerId !== pointerId) return;
      setDragState(null);
      if (cur.active) {
        suppressClickDocRef.current = cur.docId;
        window.setTimeout(() => {
          if (suppressClickDocRef.current === cur.docId) {
            suppressClickDocRef.current = null;
          }
        }, 80);
        if (commit) {
          const adjustedTarget =
            cur.targetIndex > cur.fromIndex ? cur.targetIndex - 1 : cur.targetIndex;
          if (
            adjustedTarget !== cur.fromIndex &&
            adjustedTarget >= 0 &&
            adjustedTarget < documents.length
          ) {
            onReorderTabs(cur.fromIndex, adjustedTarget);
          }
        }
      }
    };

    const onUp = (e: PointerEvent) => finish(true, e.pointerId);
    const onCancel = (e: PointerEvent) => finish(false, e.pointerId);
    const onBlur = () => finish(false);

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [isDragMounted, documents, hideTooltip, onReorderTabs]);

  const scheduleTooltip = useCallback(
    (docId: string, anchorEl: HTMLElement) => {
      if (disableTooltips || renamingDocId || contextMenu || dragStateRef.current?.active) {
        return;
      }
      clearTooltipTimer();
      tooltipTimerRef.current = window.setTimeout(() => {
        if (dragStateRef.current?.active) return;
        const r = anchorEl.getBoundingClientRect();
        const frame = getStudioFrameRect();
        const tooltipW = 248;
        const left = Math.max(
          frame.left + 8,
          Math.min(frame.right - tooltipW - 8, r.left),
        );
        const top = Math.max(
          frame.top + 8,
          Math.min(frame.bottom - 150, r.bottom + 6),
        );
        setTooltip({docId, left, top});
      }, 280);
    },
    [disableTooltips, renamingDocId, contextMenu, clearTooltipTimer],
  );

  const getDocStats = (doc: StudioDocument) => {
    const isActive = doc.id === activeDocId;
    return {
      isActive,
      dirty: isActive ? activeDocDirty : doc.dirty,
      logicalW: isActive ? activeDocLogicalW : doc.restoredImage.width,
      logicalH: isActive ? activeDocLogicalH : doc.restoredImage.height,
      sourceW: isActive ? activeDocSourceW : doc.sourceImage.width,
      sourceH: isActive ? activeDocSourceH : doc.sourceImage.height,
      paletteCount: isActive ? activeDocPaletteCount : doc.palette.length,
      spritesCount: isActive ? activeDocSpritesCount : doc.sprites.length,
    };
  };

  const tooltipDoc = tooltip
    ? documents.find((d) => d.id === tooltip.docId) ?? null
    : null;
  const contextDoc = contextMenu
    ? documents.find((d) => d.id === contextMenu.docId) ?? null
    : null;
  const hasAnySavedTabs = documents.some((d) => {
    const st = getDocStats(d);
    return !st.dirty;
  });

  return (
    <div
      role="tablist"
      aria-label={t('tabs.aria')}
      className="h-[28px] min-h-[28px] max-h-[28px] w-full flex items-center justify-between flex-nowrap bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0 overflow-visible z-30 select-none">
      {/* Left: Reorderable Document Tabs + "+" New Import Button */}
      <div className="flex items-center flex-nowrap min-w-0 flex-1 overflow-x-auto touch-auto studio-scrollbar-none">
        {documents.map((doc, index) => {
          const stats = getDocStats(doc);
          const isRenaming = renamingDocId === doc.id;
          const isDraggingThis = dragState?.active && dragState.docId === doc.id;
          const showInsertLeft =
            dragState?.active &&
            dragState.targetIndex === index &&
            dragState.fromIndex !== index &&
            dragState.fromIndex !== index - 1;
          const showInsertRight =
            dragState?.active &&
            index === documents.length - 1 &&
            dragState.targetIndex === documents.length &&
            dragState.fromIndex !== documents.length - 1;

          return (
            <div
              key={doc.id}
              ref={(el) => {
                if (el) tabRefs.current.set(doc.id, el);
                else tabRefs.current.delete(doc.id);
              }}
              role="tab"
              tabIndex={stats.isActive ? 0 : -1}
              aria-selected={stats.isActive}
              onPointerDown={(e) => {
                // Middle-click closes tab immediately (Photoshop / Aseprite / VS Code standard)
                if (e.button === 1) {
                  e.preventDefault();
                  e.stopPropagation();
                  hideTooltip();
                  onRequestCloseTab(doc.id);
                  return;
                }
                if (e.button !== 0 || isRenaming) return;
                const target = e.target as HTMLElement;
                if (target.closest('button, input')) return;
                if (documents.length > 1) {
                  setDragState({
                    docId: doc.id,
                    docName: doc.name,
                    fromIndex: index,
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    currentX: e.clientX,
                    currentY: e.clientY,
                    active: false,
                    targetIndex: index,
                  });
                }
              }}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onClick={() => {
                if (suppressClickDocRef.current === doc.id) {
                  suppressClickDocRef.current = null;
                  return;
                }
                if (!isRenaming) {
                  onSelectTab(doc.id);
                }
              }}
              onDoubleClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest('button')) return;
                e.stopPropagation();
                beginRename(doc);
              }}
              onKeyDown={(e) => {
                if (isRenaming) return;
                if (e.key === 'F2') {
                  e.preventDefault();
                  e.stopPropagation();
                  beginRename(doc);
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(doc.id);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                hideTooltip();
                const menuW = 204;
                const menuH = 166;
                const frame = getStudioFrameRect();
                const x = Math.max(
                  frame.left + 6,
                  Math.min(frame.right - menuW - 6, e.clientX),
                );
                const y = Math.max(
                  frame.top + 6,
                  Math.min(frame.bottom - menuH - 6, e.clientY),
                );
                setContextMenu({docId: doc.id, x, y});
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  scheduleTooltip(doc.id, e.currentTarget);
                }
              }}
              onPointerLeave={hideTooltip}
              className={`group relative h-[28px] shrink-0 inline-flex items-center gap-1.5 pl-2.5 pr-1.5 border-r border-[var(--border-subtle)] border-t-2 transition-colors cursor-pointer ${
                stats.isActive
                  ? 'bg-[var(--bg-panel)] border-t-[var(--accent)] text-[var(--text-primary)] font-medium'
                  : 'bg-[var(--bg-base)] border-t-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)] font-normal'
              } ${isDraggingThis ? 'opacity-45' : ''}`}>
              {/* Crisp 2px accent insertion indicators for drag reordering */}
              {showInsertLeft && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 bottom-0 w-[2px] bg-[var(--accent)] z-10"
                />
              )}
              {showInsertRight && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-0 bottom-0 w-[2px] bg-[var(--accent)] z-10"
                />
              )}

              {/* Editable inline name OR clean truncated document label */}
              {isRenaming ? (
                <input
                  ref={renameInputRef}
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={commitRename}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelRename();
                    }
                  }}
                  aria-label={t('tabs.renameAria')}
                  className="h-[20px] w-[132px] px-1.5 rounded-[3px] bg-[var(--bg-input)] border border-[var(--accent)] text-[12px] text-[var(--text-primary)] font-normal focus:outline-none"
                />
              ) : (
                <span className="max-w-[160px] truncate text-[12px] leading-none">
                  {doc.name}
                </span>
              )}

              {/* Subtle 1:1 resolution readout */}
              {!isRenaming && (
                <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] shrink-0 leading-none">
                  {stats.logicalW}×{stats.logicalH}
                </span>
              )}

              {/* Unsaved-changes dot (morphs cleanly into × close button on hover/focus) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  hideTooltip();
                  onRequestCloseTab(doc.id);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                data-studio-tip={
                  stats.dirty
                    ? t('tabs.closeDirtyTitle', {name: doc.name})
                    : t('tabs.closeTitle', {name: doc.name})
                }
                aria-label={t('tabs.closeAria', {name: doc.name})}
                className="relative ml-0.5 w-[16px] h-[16px] rounded-[3px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors shrink-0 cursor-pointer">
                {stats.dirty ? (
                  <>
                    <span
                      aria-hidden="true"
                      style={{backgroundColor: TOKENS.semanticWarn}}
                      className="w-[6px] h-[6px] rounded-full group-hover:hidden"
                    />
                    <span className="hidden group-hover:inline-flex items-center justify-center">
                      <IconTabClose />
                    </span>
                  </>
                ) : (
                  <span
                    className={`inline-flex items-center justify-center transition-opacity ${
                      stats.isActive
                        ? 'opacity-75 group-hover:opacity-100'
                        : 'opacity-0 group-hover:opacity-90'
                    }`}>
                    <IconTabClose />
                  </span>
                )}
              </button>
            </div>
          );
        })}

        {/* Compact 24×24 "+" Import New Document Button */}
        <button
          type="button"
          onClick={onNewImport}
          data-studio-tip={t('tabs.newTabTooltip')}
          aria-label={t('tabs.newTabAria')}
          className="ml-0.5 w-[24px] h-[24px] rounded-[3px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] transition-colors shrink-0 cursor-pointer">
          <IconTabPlus />
        </button>
      </div>

      {/* Right Slot: Grouped View Mode Controls + Narrow Panels Button */}
      {rightSlot && (
        <div className="flex items-center flex-nowrap min-w-0 shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-base)]">
          {rightSlot}
        </div>
      )}

      {/* Floating Drag Ghost Pill */}
      {dragState?.active && (
        <div
          style={{
            left: `${dragState.currentX + 12}px`,
            top: `${dragState.currentY + 12}px`,
          }}
          className="pr-popover fixed z-[90] pointer-events-none px-2.5 py-1 flex items-center gap-1.5 border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[var(--accent)] shrink-0" />
          <span className="max-w-[160px] truncate">{dragState.docName}</span>
        </div>
      )}

      {/* Rich Floating Hover Tooltip (position: fixed, zero layout shift) */}
      {tooltip && tooltipDoc && !contextMenu && !dragState?.active && !renamingDocId && (() => {
        const st = getDocStats(tooltipDoc);
        const showSourceOrigin =
          Boolean(tooltipDoc.sourceFileName) &&
          tooltipDoc.sourceFileName !== tooltipDoc.name;
        return (
          <div
            role="tooltip"
            style={{left: `${tooltip.left}px`, top: `${tooltip.top}px`}}
            className="pr-popover fixed z-[80] pointer-events-none w-[248px] p-2.5 space-y-1.5 text-left">
            <div className="space-y-0.5 border-b border-[var(--border-subtle)] pb-1.5">
              <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                {tooltipDoc.name}
              </div>
              {showSourceOrigin && (
                <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                  {t('tabs.sourceFile', {name: tooltipDoc.sourceFileName ?? ''})}
                </div>
              )}
            </div>

            <div className="space-y-1 font-mono tabular-nums text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">{t('tabs.orig')}</span>
                <span className="text-[var(--text-primary)]">
                  {st.sourceW}×{st.sourceH} px
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">{t('tabs.logical')}</span>
                <span className="text-[var(--text-primary)] font-medium">
                  {st.logicalW}×{st.logicalH} px
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">{t('tabs.paletteFormat')}</span>
                <span className="text-[var(--text-primary)]">
                  {t('tabs.paletteCol', {count: st.paletteCount})} ·{' '}
                  {tooltipDoc.sourceKind === 'sample'
                    ? t('naming.formatSample')
                    : tooltipDoc.sourceKind === 'project'
                      ? t('naming.formatProject')
                      : tooltipDoc.format}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">{t('tabs.sprites')}</span>
                <span className="text-[var(--text-primary)]">{st.spritesCount}</span>
              </div>
            </div>

            <div className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[10px]">
              <span
                className="inline-flex items-center gap-1.5 font-medium"
                style={{color: st.dirty ? TOKENS.semanticWarn : TOKENS.semanticOk}}>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: st.dirty ? TOKENS.semanticWarn : TOKENS.semanticOk,
                  }}
                />
                {st.dirty ? t('tabs.unsaved') : t('tabs.saved')}
              </span>
              <span className="text-[var(--text-muted)]">{t('tabs.dblClickRename')}</span>
            </div>
          </div>
        );
      })()}

      {/* Right-Click Tab Context Menu (Portaled cleanly above all layers) */}
      {typeof document !== 'undefined' &&
        contextMenu &&
        contextDoc &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label={t('tabs.menuAria', {name: contextDoc.name})}
            style={{left: `${contextMenu.x}px`, top: `${contextMenu.y}px`}}
            className="pr-popover fixed z-[95] w-[204px] p-1 space-y-0.5 text-left">
            <button
              type="button"
              role="menuitem"
              onClick={() => beginRename(contextDoc)}
              className="pr-menu-item">
              <span>{t('tabs.rename')}</span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">F2</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const id = contextDoc.id;
                setContextMenu(null);
                onDuplicateTab(id);
              }}
              className="pr-menu-item">
              <span>{t('tabs.duplicate')}</span>
            </button>

            <div className="pr-divider-h my-1" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const id = contextDoc.id;
                setContextMenu(null);
                onRequestCloseTab(id);
              }}
              className="pr-menu-item">
              <span>{t('tabs.close')}</span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">Ctrl+W</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={documents.length <= 1}
              onClick={() => {
                const id = contextDoc.id;
                setContextMenu(null);
                onRequestCloseOthers(id);
              }}
              className="pr-menu-item">
              <span>{t('tabs.closeOthers')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!hasAnySavedTabs || documents.length <= 1}
              onClick={() => {
                setContextMenu(null);
                onRequestCloseSaved();
              }}
              className="pr-menu-item">
              <span>{t('tabs.closeSaved')}</span>
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
};
