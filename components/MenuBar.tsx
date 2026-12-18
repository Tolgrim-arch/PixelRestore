import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {WorkspaceId, WorkspacePresetId} from '../docking/dockTypes';
import {
  getWorkspaceDescription,
  getWorkspaceLabel,
  WORKSPACE_BY_ID,
  WORKSPACES,
} from '../docking/workspaces';
import {useI18n} from '../i18n';
import {getStudioFrameRect} from '../styles/tokens';
import {
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronRight,
  UiIconDownload,
  UiIconGlobe,
  UiIconRestore,
  UiIconSearch,
  UiIconUpload,
} from './ToolIcons';

export type AuxPanelId = 'preview' | 'sprites' | 'history' | 'palette';
export type AuxPanelPlacement = 'docked' | 'floating' | 'hidden';
export type {WorkspaceId, WorkspacePresetId};

export interface MenuSeparatorItem {
  type: 'separator';
  id?: string;
}

export interface MenuCommandItem {
  type?: 'item';
  id: string;
  label: string;
  shortcut?: string;
  mutedTag?: string;
  checked?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  children?: MenuEntry[];
}

export type MenuEntry = MenuSeparatorItem | MenuCommandItem;

export interface TopLevelMenu {
  id: string;
  label: string;
  items: MenuEntry[];
}

export interface MenuBarProps {
  menus: TopLevelMenu[];
  activeWorkspace: WorkspaceId;
  onSelectWorkspace: (workspaceId: WorkspaceId) => void;
  onQuickImport: () => void;
  onQuickRestore: () => void;
  onQuickExport: () => void;
  onOpenCommandPalette?: () => void;
  onToggleLocale?: () => void;
  containerWidth?: number;
  commandPaletteShortcut?: string;
  importShortcut?: string;
  restoreShortcut?: string;
  exportShortcut?: string;
  isProcessing?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
}

function isCommandItem(entry: MenuEntry): entry is MenuCommandItem {
  return entry.type !== 'separator';
}

function isSelectable(entry: MenuEntry): entry is MenuCommandItem {
  return isCommandItem(entry) && !entry.disabled;
}

function getSelectableIndices(entries: MenuEntry[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (isSelectable(entries[i])) out.push(i);
  }
  return out;
}

function nextSelectableIndex(
  entries: MenuEntry[],
  currentIndex: number,
  delta: 1 | -1,
): number {
  const selectable = getSelectableIndices(entries);
  if (selectable.length === 0) return -1;
  const pos = selectable.indexOf(currentIndex);
  if (pos === -1) {
    return delta === 1 ? selectable[0] : selectable[selectable.length - 1];
  }
  const nextPos = (pos + delta + selectable.length) % selectable.length;
  return selectable[nextPos];
}

export const MenuBar: React.FC<MenuBarProps> = ({
  menus,
  activeWorkspace,
  onSelectWorkspace,
  onQuickImport,
  onQuickRestore,
  onQuickExport,
  onOpenCommandPalette,
  onToggleLocale,
  containerWidth,
  commandPaletteShortcut = 'Ctrl+K',
  importShortcut = 'Ctrl+O',
  restoreShortcut = 'Alt+R',
  exportShortcut = 'Ctrl+E',
  isProcessing = false,
  onMenuOpenChange,
}) => {
  const {locale, setLocale, t} = useI18n();
  const showFullWorkspaceStrip =
    containerWidth !== undefined ? containerWidth >= 1220 : true;
  const [openMenuIdx, setOpenMenuIdx] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [openSubIndex, setOpenSubIndex] = useState<number | null>(null);
  const [subActiveIndex, setSubActiveIndex] = useState<number>(-1);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [wsDropPos, setWsDropPos] = useState<{left: number; top: number}>({
    left: 240,
    top: 28,
  });

  const [menuPos, setMenuPos] = useState<{left: number; top: number}>({
    left: 8,
    top: 28,
  });
  const [subPos, setSubPos] = useState<{left: number; top: number; flipLeft: boolean}>({
    left: 240,
    top: 28,
    flipLeft: false,
  });

  const barRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const subDropdownRef = useRef<HTMLDivElement>(null);
  const wsTriggerRef = useRef<HTMLButtonElement>(null);
  const wsDropdownRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeMenu = openMenuIdx !== null ? menus[openMenuIdx] ?? null : null;
  const activeSubParent = useMemo(() => {
    if (!activeMenu || openSubIndex === null) return null;
    const entry = activeMenu.items[openSubIndex];
    if (entry && isCommandItem(entry) && entry.children && entry.children.length > 0) {
      return entry;
    }
    return null;
  }, [activeMenu, openSubIndex]);

  useEffect(() => {
    onMenuOpenChange?.(openMenuIdx !== null || wsDropdownOpen);
  }, [openMenuIdx, wsDropdownOpen, onMenuOpenChange]);

  const closeAll = useCallback(() => {
    setOpenMenuIdx(null);
    setActiveIndex(-1);
    setOpenSubIndex(null);
    setSubActiveIndex(-1);
    setWsDropdownOpen(false);
  }, []);

  useEffect(() => {
    if (!wsDropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        wsTriggerRef.current?.contains(target) ||
        wsDropdownRef.current?.contains(target)
      ) {
        return;
      }
      setWsDropdownOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setWsDropdownOpen(false);
        wsTriggerRef.current?.focus();
      }
    };
    const onBlur = () => setWsDropdownOpen(false);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [wsDropdownOpen]);

  const activeWsMeta = WORKSPACE_BY_ID[activeWorkspace] ?? WORKSPACES[0];

  const positionMainMenu = useCallback((idx: number) => {
    const btn = triggerRefs.current[idx];
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const frame = getStudioFrameRect();
    const estWidth = 252;
    const maxLeft = Math.max(frame.left + 4, frame.right - estWidth - 4);
    setMenuPos({
      left: Math.min(Math.max(frame.left + 4, r.left), maxLeft),
      top: r.bottom + 1,
    });
  }, []);

  const openMenuAt = useCallback(
    (idx: number, focusFirst = false) => {
      const target = menus[idx];
      if (!target) return;
      positionMainMenu(idx);
      setOpenMenuIdx(idx);
      setOpenSubIndex(null);
      setSubActiveIndex(-1);
      if (focusFirst) {
        const selectable = getSelectableIndices(target.items);
        setActiveIndex(selectable.length > 0 ? selectable[0] : -1);
      } else {
        setActiveIndex(-1);
      }
    },
    [menus, positionMainMenu],
  );

  const openSubmenuAt = useCallback(
    (parentIdx: number, focusFirst = false) => {
      if (!activeMenu) return;
      const entry = activeMenu.items[parentIdx];
      if (!entry || !isSelectable(entry) || !entry.children?.length) {
        setOpenSubIndex(null);
        setSubActiveIndex(-1);
        return;
      }
      const rowEl = itemRefs.current[parentIdx];
      const dropEl = dropdownRef.current;
      if (rowEl && dropEl) {
        const rowRect = rowEl.getBoundingClientRect();
        const dropRect = dropEl.getBoundingClientRect();
        const frame = getStudioFrameRect();
        const estSubW = 240;
        const spaceRight = frame.right - dropRect.right;
        const flipLeft =
          spaceRight < estSubW + 8 && dropRect.left - frame.left > estSubW + 8;
        const left = flipLeft
          ? Math.max(frame.left + 4, dropRect.left - estSubW - 2)
          : Math.min(frame.right - estSubW - 4, dropRect.right + 2);
        const estSubH = Math.min(
          frame.height - 16,
          entry.children.length * 26 + 12,
        );
        const top = Math.max(
          frame.top + 4,
          Math.min(rowRect.top - 4, frame.bottom - estSubH - 6),
        );
        setSubPos({left, top, flipLeft});
      }
      setOpenSubIndex(parentIdx);
      if (focusFirst) {
        const subSelectable = getSelectableIndices(entry.children);
        setSubActiveIndex(subSelectable.length > 0 ? subSelectable[0] : -1);
      } else {
        setSubActiveIndex(-1);
      }
    },
    [activeMenu],
  );

  // Refine submenu position after mount using its true measured width & height
  useLayoutEffect(() => {
    if (openSubIndex === null || !subDropdownRef.current || !dropdownRef.current) return;
    const rowEl = itemRefs.current[openSubIndex];
    if (!rowEl) return;
    const subRect = subDropdownRef.current.getBoundingClientRect();
    const dropRect = dropdownRef.current.getBoundingClientRect();
    const rowRect = rowEl.getBoundingClientRect();
    const frame = getStudioFrameRect();
    const spaceRight = frame.right - dropRect.right;
    const flipLeft =
      spaceRight < subRect.width + 6 &&
      dropRect.left - frame.left > subRect.width + 6;
    const nextLeft = flipLeft
      ? Math.max(frame.left + 4, dropRect.left - subRect.width - 2)
      : Math.min(frame.right - subRect.width - 4, dropRect.right + 2);
    const nextTop = Math.max(
      frame.top + 4,
      Math.min(rowRect.top - 4, frame.bottom - subRect.height - 6),
    );
    if (
      Math.abs(nextLeft - subPos.left) > 1 ||
      Math.abs(nextTop - subPos.top) > 1 ||
      flipLeft !== subPos.flipLeft
    ) {
      setSubPos({left: nextLeft, top: nextTop, flipLeft});
    }
  }, [openSubIndex, activeSubParent, subPos.left, subPos.top, subPos.flipLeft]);

  // Clamp the main dropdown inside the visible studio frame.
  useLayoutEffect(() => {
    if (openMenuIdx === null || !dropdownRef.current) return;
    const rect = dropdownRef.current.getBoundingClientRect();
    const frame = getStudioFrameRect();
    const maxLeft = Math.max(frame.left + 4, frame.right - rect.width - 4);
    if (menuPos.left > maxLeft || menuPos.left < frame.left + 4) {
      setMenuPos((prev) => ({
        ...prev,
        left: Math.max(frame.left + 4, Math.min(prev.left, maxLeft)),
      }));
    }
  }, [openMenuIdx, menuPos.left]);

  const executeItem = useCallback(
    (entry: MenuCommandItem) => {
      if (entry.disabled) return;
      closeAll();
      entry.onSelect?.();
    },
    [closeAll],
  );

  // Outside click & full native desktop keyboard navigation while a menu is open
  useEffect(() => {
    if (openMenuIdx === null || !activeMenu) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        barRef.current?.contains(target) ||
        dropdownRef.current?.contains(target) ||
        subDropdownRef.current?.contains(target)
      ) {
        return;
      }
      closeAll();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const inSubmenu = openSubIndex !== null && activeSubParent !== null;
      const subItems = activeSubParent?.children ?? [];

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (inSubmenu) {
          setOpenSubIndex(null);
          setSubActiveIndex(-1);
        } else {
          const trigger = triggerRefs.current[openMenuIdx];
          closeAll();
          trigger?.focus();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (inSubmenu) {
          setSubActiveIndex((prev) => nextSelectableIndex(subItems, prev, 1));
        } else {
          setActiveIndex((prev) => nextSelectableIndex(activeMenu.items, prev, 1));
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        if (inSubmenu) {
          setSubActiveIndex((prev) => nextSelectableIndex(subItems, prev, -1));
        } else {
          setActiveIndex((prev) => nextSelectableIndex(activeMenu.items, prev, -1));
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        if (!inSubmenu && activeIndex >= 0) {
          const cur = activeMenu.items[activeIndex];
          if (cur && isSelectable(cur) && cur.children && cur.children.length > 0) {
            openSubmenuAt(activeIndex, true);
            return;
          }
        }
        const nextMenu = (openMenuIdx + 1) % menus.length;
        openMenuAt(nextMenu, true);
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        if (inSubmenu) {
          setOpenSubIndex(null);
          setSubActiveIndex(-1);
          return;
        }
        const prevMenu = (openMenuIdx - 1 + menus.length) % menus.length;
        openMenuAt(prevMenu, true);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (inSubmenu) {
          if (subActiveIndex >= 0) {
            const subEntry = subItems[subActiveIndex];
            if (subEntry && isSelectable(subEntry)) {
              executeItem(subEntry);
            }
          }
        } else if (activeIndex >= 0) {
          const entry = activeMenu.items[activeIndex];
          if (entry && isSelectable(entry)) {
            if (entry.children && entry.children.length > 0) {
              openSubmenuAt(activeIndex, true);
            } else {
              executeItem(entry);
            }
          }
        }
        return;
      }

      if (e.key === 'Tab') {
        closeAll();
      }
    };

    const onWindowBlur = () => closeAll();

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    openMenuIdx,
    activeMenu,
    activeIndex,
    openSubIndex,
    activeSubParent,
    subActiveIndex,
    menus.length,
    closeAll,
    openMenuAt,
    openSubmenuAt,
    executeItem,
  ]);

  const renderMenuItem = (
    entry: MenuEntry,
    idx: number,
    isSub: boolean,
  ): React.ReactNode => {
    if (!isCommandItem(entry)) {
      return (
        <div
          key={entry.id ?? `sep_${idx}`}
          role="separator"
          className="pr-divider-h my-1 mx-1.5"
        />
      );
    }

    const hasChildren = Boolean(entry.children && entry.children.length > 0);
    const isDisabled = Boolean(entry.disabled);
    const isHighlighted = isSub
      ? subActiveIndex === idx
      : activeIndex === idx || openSubIndex === idx;
    const isSubOpen = !isSub && openSubIndex === idx;

    return (
      <button
        key={entry.id}
        ref={
          !isSub
            ? (el) => {
                itemRefs.current[idx] = el;
              }
            : undefined
        }
        type="button"
        role="menuitem"
        tabIndex={-1}
        disabled={isDisabled}
        aria-disabled={isDisabled ? 'true' : undefined}
        aria-haspopup={hasChildren ? 'menu' : undefined}
        aria-expanded={hasChildren ? isSubOpen : undefined}
        onMouseEnter={() => {
          if (isDisabled) {
            if (!isSub) {
              setOpenSubIndex(null);
              setSubActiveIndex(-1);
            }
            return;
          }
          if (isSub) {
            setSubActiveIndex(idx);
          } else {
            setActiveIndex(idx);
            if (hasChildren) {
              openSubmenuAt(idx, false);
            } else {
              setOpenSubIndex(null);
              setSubActiveIndex(-1);
            }
          }
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isDisabled) return;
          if (!isSub && hasChildren) {
            openSubmenuAt(idx, true);
            return;
          }
          executeItem(entry);
        }}
        className={`pr-menu-item ${
          !isDisabled && isHighlighted ? 'pr-menu-item-highlighted' : ''
        }`}>
        <span className="inline-flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`w-3.5 inline-flex items-center justify-center shrink-0 ${
              entry.checked
                ? isDisabled
                  ? 'text-[var(--text-muted)]'
                  : 'text-[var(--accent)]'
                : 'opacity-0'
            }`}>
            <UiIconCheck size={12} />
          </span>
          <span className="truncate">{entry.label}</span>
        </span>

        <span className="inline-flex items-center gap-2 shrink-0 ml-4">
          {entry.mutedTag && (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {entry.mutedTag}
            </span>
          )}
          {entry.shortcut && (
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
              {entry.shortcut}
            </span>
          )}
          {hasChildren && (
            <span
              aria-hidden="true"
              className={`inline-flex items-center ${
                isDisabled ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'
              }`}>
              <UiIconChevronRight size={12} />
            </span>
          )}
        </span>
      </button>
    );
  };

  return (
    <>
      <header
        ref={barRef}
        className="w-full max-w-full overflow-x-hidden flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-1.5 gap-y-0.5 px-2 py-0.5 sm:py-0 sm:h-[28px] sm:min-h-[28px] sm:max-h-[28px] bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0 z-30 select-none">
        {/* Left: Compact Brand Mark + Traditional 7-Category Desktop Menu Bar */}
        <nav
          role="menubar"
          aria-label={t('menu.menubarAria')}
          className="flex flex-wrap sm:flex-nowrap items-center gap-0.5 min-w-0 shrink-0">
          <div
            data-studio-tip={t('app.brandTooltip')}
            className="w-[16px] h-[16px] mr-1.5 rounded-[3px] bg-[var(--bg-control)] border border-[var(--border-subtle)] text-[var(--accent)] font-mono font-bold text-[9px] leading-none inline-flex items-center justify-center shrink-0">
            Px
          </div>

          {menus.map((m, idx) => {
            const isOpen = openMenuIdx === idx;
            return (
              <button
                key={m.id}
                ref={(el) => {
                  triggerRefs.current[idx] = el;
                }}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => {
                  setWsDropdownOpen(false);
                  if (isOpen) closeAll();
                  else openMenuAt(idx, false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openMenuAt(idx, true);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const next = (idx + 1) % menus.length;
                    triggerRefs.current[next]?.focus();
                    if (openMenuIdx !== null) openMenuAt(next, true);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const prev = (idx - 1 + menus.length) % menus.length;
                    triggerRefs.current[prev]?.focus();
                    if (openMenuIdx !== null) openMenuAt(prev, true);
                  }
                }}
                onMouseEnter={() => {
                  if (openMenuIdx !== null && openMenuIdx !== idx) {
                    openMenuAt(idx, false);
                  }
                }}
                className={`pr-menubar-trigger ${
                  isOpen ? 'pr-menubar-trigger-open' : ''
                }`}>
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Center: Blender-Style Specialized Workspaces Switcher (Integrated directly inside 28px bar) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center min-w-0 sm:h-full">
          <div
            aria-hidden="true"
            className="hidden sm:block h-4 w-[1px] bg-[var(--border-subtle)] mr-1.5 shrink-0"
          />

          {/* Full 6-Tab Workspace Strip on wider studio frames */}
          {showFullWorkspaceStrip ? (
            <div
              role="tablist"
              aria-label={t('workspace.aria')}
              className="flex items-stretch h-[28px] -mb-px shrink-0">
              {WORKSPACES.map((ws) => {
                const isActive = activeWorkspace === ws.id;
                const wsLabel = getWorkspaceLabel(ws.id, locale);
                const wsDesc = getWorkspaceDescription(ws.id, locale);
                return (
                  <button
                    key={ws.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      closeAll();
                      onSelectWorkspace(ws.id);
                    }}
                    data-studio-tip={`${wsLabel} (${ws.shortcut}) — ${wsDesc}`}
                    className={`h-[28px] px-2 text-[12px] font-medium leading-none whitespace-nowrap border-0 border-b-2 transition-colors duration-100 cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] border-b-[var(--accent)]'
                        : 'bg-transparent text-[var(--text-secondary)] border-b-transparent hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]'
                    }`}>
                    {wsLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            /* Compact selector on narrower studio frames to prevent clipping. */
            <div className="flex items-center min-w-0">
              <button
                ref={wsTriggerRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={wsDropdownOpen}
                onClick={() => {
                  setOpenMenuIdx(null);
                  setOpenSubIndex(null);
                  if (!wsDropdownOpen && wsTriggerRef.current) {
                    const r = wsTriggerRef.current.getBoundingClientRect();
                    const frame = getStudioFrameRect();
                    const estW = 248;
                    setWsDropPos({
                      left: Math.max(
                        frame.left + 4,
                        Math.min(frame.right - estW - 4, r.left),
                      ),
                      top: r.bottom + 2,
                    });
                  }
                  setWsDropdownOpen((v) => !v);
                }}
                data-studio-tip={`${getWorkspaceLabel(activeWsMeta.id, locale)} (${activeWsMeta.shortcut}) — ${getWorkspaceDescription(activeWsMeta.id, locale)}`}
                className={`h-[22px] px-2 rounded-[3px] border text-[11px] font-medium leading-none inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  wsDropdownOpen
                    ? 'bg-[var(--bg-panel)] border-[var(--accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                }`}>
                <span className="text-[var(--text-secondary)] max-[480px]:hidden">
                  {t('menu.workspacePrefix')}
                </span>
                <span className="truncate">
                  {getWorkspaceLabel(activeWsMeta.id, locale)}
                </span>
                <UiIconChevronDown
                  size={12}
                  className="text-[var(--text-secondary)]"
                />
              </button>
            </div>
          )}
        </div>

        {/* Far Right: Language Switcher (EN/ES) + Command Palette Trigger + 3-Action Quick-Access Cluster */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 min-w-0 shrink-0 pl-1.5 sm:pl-2 sm:border-l sm:border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              closeAll();
              if (onToggleLocale) {
                onToggleLocale();
              } else {
                setLocale(
                  locale === 'en'
                    ? 'es'
                    : locale === 'es'
                      ? 'zh-CN'
                      : locale === 'zh-CN'
                        ? 'ja'
                        : locale === 'ja'
                          ? 'ru'
                          : locale === 'ru'
                            ? 'ko'
                            : locale === 'ko'
                              ? 'de'
                              : 'en',
                );
              }
            }}
            data-studio-tip={t('lang.statusTooltip')}
            aria-label={t('lang.statusTooltip')}
            data-testid="menubar-language-toggle"
            className="pr-btn !h-[22px] !px-1.5 !gap-1 font-mono !text-[11px] shrink-0">
            <UiIconGlobe size={13} className="text-[var(--text-secondary)]" />
            <span>{locale.toUpperCase()}</span>
          </button>

          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={() => {
                closeAll();
                onOpenCommandPalette();
              }}
              data-studio-tip={t('menu.commandPaletteTooltip', {
                shortcut: commandPaletteShortcut,
              })}
              aria-label={t('menu.commandPaletteTooltip', {
                shortcut: commandPaletteShortcut,
              })}
              className="pr-btn-ghost !h-[22px] !w-[24px] !p-0 shrink-0">
              <UiIconSearch size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onQuickImport}
            data-studio-tip={t('menu.quickImportTooltip', {shortcut: importShortcut})}
            aria-label={t('menu.quickImportTooltip', {shortcut: importShortcut})}
            className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
            <UiIconUpload size={14} className="text-[var(--text-secondary)]" />
            <span className="max-[400px]:hidden">{t('menu.quickImport')}</span>
          </button>

          <button
            type="button"
            onClick={onQuickRestore}
            disabled={isProcessing}
            data-studio-tip={t('menu.quickRestoreTooltip', {shortcut: restoreShortcut})}
            aria-label={t('menu.quickRestoreTooltip', {shortcut: restoreShortcut})}
            style={{color: '#131518', WebkitTextFillColor: '#131518'}}
            className="pr-btn-primary !h-[22px] !px-2.5 !text-[11px] !text-[#131518] font-semibold shrink-0">
            <UiIconRestore size={14} className="!text-[#131518] shrink-0" />
            <span
              style={{color: '#131518', WebkitTextFillColor: '#131518'}}
              className="!text-[#131518] font-semibold">
              {isProcessing ? t('menu.quickProcessing') : t('menu.quickRestore')}
            </span>
          </button>

          <button
            type="button"
            onClick={onQuickExport}
            data-studio-tip={t('menu.quickExportTooltip', {shortcut: exportShortcut})}
            aria-label={t('menu.quickExportTooltip', {shortcut: exportShortcut})}
            className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
            <UiIconDownload size={14} className="text-[var(--text-secondary)]" />
            <span className="max-[400px]:hidden">{t('menu.quickExport')}</span>
          </button>
        </div>
      </header>

      {/* Compact Viewport Workspace Dropdown (< 1220px) */}
      {wsDropdownOpen && (
        <div
          ref={wsDropdownRef}
          role="menu"
          aria-label={t('workspace.aria')}
          style={{
            left: `${wsDropPos.left}px`,
            top: `${wsDropPos.top}px`,
            maxHeight: `${Math.max(140, getStudioFrameRect().height - 36)}px`,
          }}
          className="pr-popover fixed z-50 w-[252px] p-1 overflow-y-auto select-none">
          <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] border-b border-[var(--border-subtle)] mb-0.5">
            {t('workspace.aria')}
          </div>
          {WORKSPACES.map((ws) => {
            const isActive = activeWorkspace === ws.id;
            const wsLabel = getWorkspaceLabel(ws.id, locale);
            return (
              <button
                key={ws.id}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                data-studio-tip={getWorkspaceDescription(ws.id, locale)}
                onClick={() => {
                  setWsDropdownOpen(false);
                  onSelectWorkspace(ws.id);
                }}
                className={`pr-menu-item ${
                  isActive ? 'pr-menu-item-highlighted' : ''
                }`}>
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-3.5 inline-flex items-center justify-center shrink-0 ${
                      isActive ? 'text-[var(--accent)]' : 'opacity-0'
                    }`}>
                    <UiIconCheck size={12} />
                  </span>
                  <span className="truncate font-medium">{wsLabel}</span>
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0 ml-3">
                  {ws.shortcut}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Dropdown Menu */}
      {openMenuIdx !== null && activeMenu && (
        <div
          ref={dropdownRef}
          role="menu"
          aria-label={activeMenu.label}
          style={{
            left: `${menuPos.left}px`,
            top: `${menuPos.top}px`,
            maxHeight: `${Math.max(140, getStudioFrameRect().height - 36)}px`,
          }}
          className="pr-popover fixed z-50 min-w-[238px] max-w-[320px] p-1 overflow-y-auto select-none">
          {activeMenu.items.map((entry, idx) => renderMenuItem(entry, idx, false))}
        </div>
      )}

      {/* Nested Submenu (Auto-flipping left if near right studio frame edge) */}
      {openMenuIdx !== null && activeSubParent && activeSubParent.children && (
        <div
          ref={subDropdownRef}
          role="menu"
          aria-label={activeSubParent.label}
          style={{
            left: `${subPos.left}px`,
            top: `${subPos.top}px`,
            maxHeight: `${Math.max(140, getStudioFrameRect().height - 12)}px`,
          }}
          className="pr-popover fixed z-[55] min-w-[216px] max-w-[300px] p-1 overflow-y-auto select-none">
          {activeSubParent.children.map((child, idx) =>
            renderMenuItem(child, idx, true),
          )}
        </div>
      )}
    </>
  );
};
