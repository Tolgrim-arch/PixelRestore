import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  formatShortcutDisplay,
  getCommandCategoryLabel,
  getEffectiveCommandShortcut,
  isCommandEnabled,
  resolveCommandDisabledReason,
  scoreCommandMatch,
  StudioCommand,
} from '../commands/commandRegistry';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {UiIconCheck, UiIconClose, UiIconSearch} from './ToolIcons';

export interface CommandPaletteProps {
  commands: readonly StudioCommand[];
  shortcutOverrides: Record<string, string>;
  recentCommandIds: readonly string[];
  onExecuteCommand: (command: StudioCommand) => void;
  onClose: () => void;
}

interface PaletteRowItem {
  command: StudioCommand;
  section: string;
  enabled: boolean;
  checked: boolean;
  disabledReason?: string;
  shortcutDisplay: string;
}

const COMMON_COMMAND_IDS = [
  'file.openImage',
  'restore.auto',
  'file.exportDialog',
  'file.quickExportPng',
  'image.crop',
  'view.slider',
  'view.restored',
  'view.cleanCanvas',
  'edit.preferences',
  'workspace.restoration',
  'workspace.editing',
  'workspace.palettes',
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  commands,
  shortcutOverrides,
  recentCommandIds,
  onExecuteCommand,
  onClose,
}) => {
  const {locale, t} = useI18n();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const priorFocusRef = useRef<HTMLElement | null>(null);

  // Capture prior focus & restore on unmount
  useEffect(() => {
    const active = document.activeElement;
    priorFocusRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      const prev = priorFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, []);

  const rows = useMemo<PaletteRowItem[]>(() => {
    const toRow = (cmd: StudioCommand, section: string): PaletteRowItem => {
      const enabled = isCommandEnabled(cmd);
      const effShortcut = getEffectiveCommandShortcut(cmd, shortcutOverrides);
      return {
        command: cmd,
        section,
        enabled,
        checked: Boolean(cmd.isChecked?.()),
        disabledReason: enabled ? undefined : resolveCommandDisabledReason(cmd),
        shortcutDisplay: formatShortcutDisplay(effShortcut, locale),
      };
    };

    const trimmed = query.trim();
    if (!trimmed) {
      const byId = new Map<string, StudioCommand>();
      for (const c of commands) byId.set(c.id, c);

      const used = new Set<string>();
      const out: PaletteRowItem[] = [];

      // 1. Recent commands
      for (const id of recentCommandIds) {
        const cmd = byId.get(id);
        if (!cmd || used.has(cmd.id)) continue;
        used.add(cmd.id);
        out.push(toRow(cmd, t('command.sectionRecent')));
      }

      // 2. Common studio actions
      for (const id of COMMON_COMMAND_IDS) {
        const cmd = byId.get(id);
        if (!cmd || used.has(cmd.id)) continue;
        used.add(cmd.id);
        out.push(toRow(cmd, t('command.sectionCommon')));
      }

      // 3. Remaining commands grouped by category
      for (const cmd of commands) {
        if (used.has(cmd.id)) continue;
        used.add(cmd.id);
        out.push(toRow(cmd, getCommandCategoryLabel(cmd.category, locale)));
      }

      return out;
    }

    const scored: Array<{cmd: StudioCommand; score: number}> = [];
    for (const cmd of commands) {
      const score = scoreCommandMatch(cmd, trimmed, locale);
      if (score > 0) {
        scored.push({cmd, score});
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.cmd.label.localeCompare(b.cmd.label, locale);
    });

    return scored.map((entry) => toRow(entry.cmd, t('command.sectionResults')));
  }, [commands, shortcutOverrides, recentCommandIds, query, locale, t]);

  // Keep activeIndex pointed at the first enabled row whenever results change
  useEffect(() => {
    const firstEnabled = rows.findIndex((r) => r.enabled);
    setActiveIndex(firstEnabled >= 0 ? firstEnabled : -1);
  }, [rows]);

  // Scroll active row smoothly into view
  useEffect(() => {
    if (activeIndex >= 0) {
      rowRefs.current[activeIndex]?.scrollIntoView({block: 'nearest'});
    }
  }, [activeIndex]);

  const moveSelection = useCallback(
    (delta: 1 | -1) => {
      if (rows.length === 0) return;
      const enabledIndices = rows
        .map((r, i) => (r.enabled ? i : -1))
        .filter((i) => i >= 0);
      if (enabledIndices.length === 0) {
        setActiveIndex(-1);
        return;
      }
      const pos = enabledIndices.indexOf(activeIndex);
      if (pos === -1) {
        setActiveIndex(
          delta === 1
            ? enabledIndices[0]
            : enabledIndices[enabledIndices.length - 1],
        );
      } else {
        const nextPos =
          (pos + delta + enabledIndices.length) % enabledIndices.length;
        setActiveIndex(enabledIndices[nextPos]);
      }
    },
    [rows, activeIndex],
  );

  const jumpEdge = useCallback(
    (edge: 'start' | 'end') => {
      const enabledIndices = rows
        .map((r, i) => (r.enabled ? i : -1))
        .filter((i) => i >= 0);
      if (enabledIndices.length === 0) return;
      setActiveIndex(
        edge === 'start'
          ? enabledIndices[0]
          : enabledIndices[enabledIndices.length - 1],
      );
    },
    [rows],
  );

  const runRow = useCallback(
    (row: PaletteRowItem | undefined) => {
      if (!row || !row.enabled) return;
      onClose();
      onExecuteCommand(row.command);
    },
    [onClose, onExecuteCommand],
  );

  // Capture Escape globally while palette is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSelection(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSelection(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpEdge('start');
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpEdge('end');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && rows[activeIndex]?.enabled) {
        runRow(rows[activeIndex]);
      }
    }
  };

  let lastSection = '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-playground-modal="true"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{backgroundColor: TOKENS.scrimModal}}
      className="absolute inset-0 z-[80] flex items-start justify-center pt-[8%] [@media(max-height:450px)]:pt-2 px-3 pb-3 select-none">
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{boxShadow: TOKENS.shadowFloating}}
        className="w-full max-w-[560px] max-h-[min(76%,500px)] [@media(max-height:450px)]:max-h-[calc(100%-16px)] flex flex-col rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] overflow-hidden">
        {/* Visually accessible dialog title */}
        <h2 id={titleId} className="sr-only">
          {t('command.paletteTitle')}
        </h2>

        {/* Search Input Header */}
        <div className="flex items-center gap-2 px-3 h-[36px] min-h-[36px] bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
          <UiIconSearch size={15} className="text-[var(--text-secondary)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={t('command.searchPlaceholder')}
            aria-label={t('command.searchAria')}
            aria-autocomplete="list"
            aria-controls="pr-command-palette-list"
            className="flex-1 min-w-0 h-full bg-transparent border-0 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t('command.clearSearch')}
              className="pr-btn-ghost !w-[24px] !h-[24px] !p-0 shrink-0">
              <UiIconClose size={13} />
            </button>
          )}
          <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
            Esc
          </span>
        </div>

        {/* Results List */}
        <div
          id="pr-command-palette-list"
          ref={listRef}
          role="listbox"
          aria-label={t('command.listAria')}
          className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
          {rows.length === 0 ? (
            <div className="py-4 px-3 text-left space-y-2">
              <div className="text-[12px] font-medium text-[var(--text-primary)]">
                {t('command.noMatches', {query})}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t('command.noMatchesHint')}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="pr-btn pr-btn-sm">
                {t('command.clearSearch')}
              </button>
            </div>
          ) : (
            rows.map((row, idx) => {
              const showHeader = row.section !== lastSection;
              lastSection = row.section;
              const isHighlighted = idx === activeIndex && row.enabled;

              return (
                <React.Fragment key={row.command.id}>
                  {showHeader && (
                    <div className="px-2 pt-1.5 pb-0.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {row.section}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    aria-disabled={!row.enabled ? 'true' : undefined}
                    disabled={!row.enabled}
                    data-studio-tip={row.disabledReason}
                    onMouseEnter={() => {
                      if (row.enabled) setActiveIndex(idx);
                    }}
                    onClick={() => runRow(row)}
                    className={`w-full min-h-[28px] px-2 py-1 rounded-[3px] border-0 flex items-center justify-between gap-2 text-left transition-colors ${
                      !row.enabled
                        ? 'opacity-55 cursor-not-allowed bg-transparent'
                        : isHighlighted
                          ? 'bg-[var(--bg-control)] cursor-pointer'
                          : 'bg-transparent hover:bg-[var(--bg-control)] cursor-pointer'
                    }`}>
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        aria-hidden="true"
                        className={`w-3.5 inline-flex items-center justify-center shrink-0 ${
                          row.checked
                            ? 'text-[var(--accent)]'
                            : 'opacity-0'
                        }`}>
                        <UiIconCheck size={12} />
                      </span>
                      <span className="w-[74px] text-[11px] text-[var(--text-muted)] truncate shrink-0">
                        {getCommandCategoryLabel(row.command.category, locale)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[12px] truncate ${
                            row.enabled
                              ? 'text-[var(--text-primary)] font-medium'
                              : 'text-[var(--text-muted)]'
                          }`}>
                          {row.command.label}
                        </div>
                        {!row.enabled && row.disabledReason && (
                          <div className="text-[10px] text-[var(--text-muted)] truncate">
                            {row.disabledReason}
                          </div>
                        )}
                      </div>
                    </div>

                    {row.shortcutDisplay && (
                      <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0 ml-2">
                        {row.shortcutDisplay}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="h-[26px] px-3 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[10px] font-mono text-[var(--text-muted)] shrink-0">
          <span>{t('command.footerHint')}</span>
          <span className="tabular-nums">
            {t('command.count', {count: rows.length})}
          </span>
        </div>
      </div>
    </div>
  );
};
