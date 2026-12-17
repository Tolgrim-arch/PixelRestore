import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {DiagnosticOverlayState, ViewMode} from '../engine/types';
import {useI18n} from '../i18n';
import {
  ANALYSIS_VIEW_MODES,
  COMPARE_VIEW_MODES,
  getViewModeLabel,
  getViewModeShortLabel,
  hasActiveDiagnosticOverlays,
} from '../services/viewModes';
import {StudioSlider, useDismissiblePopover} from './StudioUI';
import {UiIconChevronDown, UiIconClose} from './ToolIcons';

export interface ViewModeSelectorProps {
  viewMode: ViewMode;
  diagnosticOverlays?: DiagnosticOverlayState;
  onSelectViewMode: (
    mode: ViewMode,
    options?: {toggleOffIfSame?: boolean},
  ) => void;
  onExitToRestored: () => void;
  onToggleNative1x: () => void;
  overlayOpacity: number;
  onOverlayOpacityChange: (val: number) => void;
}

export const ViewModeSelector: React.FC<ViewModeSelectorProps> = ({
  viewMode,
  diagnosticOverlays,
  onSelectViewMode,
  onExitToRestored,
  onToggleNative1x,
  overlayOpacity,
  onOverlayOpacityChange,
}) => {
  const {locale, t} = useI18n();
  const [openMenu, setOpenMenu] = useState<null | 'compare' | 'analysis'>(null);
  const [anchorPos, setAnchorPos] = useState<{top: number; right: number}>({
    top: 58,
    right: 8,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const analysisBtnRef = useRef<HTMLButtonElement>(null);

  const activeCompare = COMPARE_VIEW_MODES.find((m) => m.id === viewMode) ?? null;
  const activeAnalysis =
    ANALYSIS_VIEW_MODES.find((m) => m.id === viewMode) ?? null;
  const overlaysActive = hasActiveDiagnosticOverlays(diagnosticOverlays);
  const isAnalysisHighlighted = Boolean(activeAnalysis || overlaysActive);

  useDismissiblePopover(
    openMenu !== null,
    () => setOpenMenu(null),
    [rootRef, menuRef],
    {closeOnResize: true},
  );

  const toggleMenu = (kind: 'compare' | 'analysis') => {
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    const btn =
      kind === 'compare' ? compareBtnRef.current : analysisBtnRef.current;
    if (btn) {
      const r = btn.getBoundingClientRect();
      const rightOffset = Math.max(8, window.innerWidth - r.right);
      const safeTop = Math.max(4, Math.min(window.innerHeight - 180, r.bottom + 4));
      setAnchorPos({
        top: Math.round(safeTop),
        right: Math.round(rightOffset),
      });
    }
    setOpenMenu(kind);
  };

  const renderExitItem = (label = t('view.exitToRestored')) => (
    <>
      <div className="pr-divider-h my-1 mx-1" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setOpenMenu(null);
          onExitToRestored();
        }}
        className="pr-menu-item font-medium">
        <span className="inline-flex items-center gap-2 min-w-0">
          <UiIconClose size={12} className="text-[var(--text-secondary)]" />
          <span className="truncate">{label}</span>
        </span>
        <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
          Esc
        </span>
      </button>
    </>
  );

  const renderDropdownPortal = () => {
    if (!openMenu || typeof document === 'undefined') return null;

    if (openMenu === 'compare') {
      return createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={t('view.compareMenuAria')}
          style={{
            position: 'fixed',
            top: `${anchorPos.top}px`,
            right: `${anchorPos.right}px`,
            zIndex: 95,
          }}
          className="pr-popover w-[244px] p-1 space-y-0.5 select-none">
          {COMPARE_VIEW_MODES.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onSelectViewMode(m.id, {toggleOffIfSame: true});
                  if (m.id !== 'overlay' || active) {
                    setOpenMenu(null);
                  }
                }}
                className={`pr-menu-item ${
                  active ? 'bg-[var(--bg-control)] font-medium' : ''
                }`}>
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      active ? 'bg-[var(--accent)]' : 'bg-transparent'
                    }`}
                  />
                  <span className="truncate">{getViewModeLabel(m.id, locale)}</span>
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                  {m.shortcut}
                </span>
              </button>
            );
          })}

          {viewMode === 'overlay' && (
            <div className="mt-1 pt-1.5 pb-1 px-2 border-t border-[var(--border-subtle)]">
              <StudioSlider
                compact
                label={t('view.opacity')}
                min={0}
                max={100}
                step={5}
                defaultValue={50}
                value={Math.round(overlayOpacity * 100)}
                onChange={(v) => onOverlayOpacityChange(v / 100)}
                ariaLabel={t('view.overlayOpacityAria')}
                trackWidthClass="w-24"
                showReadout
                suffix="%"
              />
            </div>
          )}

          {activeCompare && renderExitItem()}
        </div>,
        document.body,
      );
    }

    return createPortal(
      <div
        ref={menuRef}
        role="menu"
        aria-label={t('view.analysisMenuAria')}
        style={{
          position: 'fixed',
          top: `${anchorPos.top}px`,
          right: `${anchorPos.right}px`,
          zIndex: 95,
        }}
        className="pr-popover w-[244px] p-1 space-y-0.5 select-none">
        {ANALYSIS_VIEW_MODES.map((m) => {
          const active = viewMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              onClick={() => {
                setOpenMenu(null);
                onSelectViewMode(m.id, {toggleOffIfSame: true});
              }}
              className={`pr-menu-item ${
                active ? 'bg-[var(--bg-control)] font-medium' : ''
              }`}>
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    active ? 'bg-[var(--accent)]' : 'bg-transparent'
                  }`}
                />
                <span className="truncate">{getViewModeLabel(m.id, locale)}</span>
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                {m.shortcut}
              </span>
            </button>
          );
        })}

        {isAnalysisHighlighted && renderExitItem()}
      </div>,
      document.body,
    );
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={t('view.selectorAria')}
      className="flex items-center flex-nowrap gap-1 shrink-0 px-1.5">
      {/* Group 1 — Primary view (Restored | Original | 1:1) */}
      <div
        role="group"
        aria-label={t('view.primaryGroupAria')}
        className="inline-flex items-center h-[22px] p-[1px] rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            onExitToRestored();
          }}
          data-studio-tip={t('view.restoredTooltip')}
          aria-pressed={viewMode === 'restored' && !overlaysActive}
          className={`h-[18px] px-1.5 rounded-[2px] text-[11px] leading-none transition-colors cursor-pointer whitespace-nowrap ${
            viewMode === 'restored' && !overlaysActive
              ? 'bg-[var(--bg-control)] text-[var(--text-primary)] font-semibold border-b-2 border-b-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}>
          <span className="hidden sm:inline">{t('view.restored.label')}</span>
          <span className="sm:hidden">{t('view.restored.short')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            onSelectViewMode('original');
          }}
          data-studio-tip={t('view.originalTooltip')}
          aria-pressed={viewMode === 'original'}
          className={`h-[18px] px-1.5 rounded-[2px] text-[11px] leading-none transition-colors cursor-pointer whitespace-nowrap ${
            viewMode === 'original'
              ? 'bg-[var(--bg-control)] text-[var(--text-primary)] font-semibold border-b-2 border-b-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}>
          <span className="hidden sm:inline">{t('view.original.label')}</span>
          <span className="sm:hidden">{t('view.original.short')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            onToggleNative1x();
          }}
          data-studio-tip={t('view.native1xTooltip')}
          aria-pressed={viewMode === 'native1x'}
          className={`h-[18px] px-1.5 rounded-[2px] font-mono tabular-nums text-[11px] leading-none transition-colors cursor-pointer whitespace-nowrap ${
            viewMode === 'native1x'
              ? 'bg-[var(--bg-control)] text-[var(--text-primary)] font-semibold border-b-2 border-b-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}>
          1:1
        </button>
      </div>

      {/* Group 2 — Compare */}
      <button
        ref={compareBtnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={openMenu === 'compare'}
        onClick={() => toggleMenu('compare')}
        data-studio-tip={t('view.compareTooltip')}
        className={`h-[22px] px-2 rounded-[3px] border inline-flex items-center gap-1 text-[11px] leading-none transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          activeCompare
            ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
            : openMenu === 'compare'
              ? 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-primary)] font-medium'
              : 'bg-transparent hover:bg-[var(--bg-control)] border-transparent hover:border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
        }`}>
        <span>
          {activeCompare
            ? t('view.compareActive', {
                label: getViewModeShortLabel(activeCompare.id, locale),
              })
            : t('view.compare')}
        </span>
        <UiIconChevronDown
          size={12}
          className="text-[var(--text-secondary)]"
        />
      </button>

      {/* Group 3 — Analysis */}
      <button
        ref={analysisBtnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={openMenu === 'analysis'}
        onClick={() => toggleMenu('analysis')}
        data-studio-tip={t('view.analysisTooltip')}
        className={`h-[22px] px-2 rounded-[3px] border inline-flex items-center gap-1 text-[11px] leading-none transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          isAnalysisHighlighted
            ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
            : openMenu === 'analysis'
              ? 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-primary)] font-medium'
              : 'bg-transparent hover:bg-[var(--bg-control)] border-transparent hover:border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
        }`}>
        <span>
          {activeAnalysis
            ? t('view.analysisActive', {
                label: getViewModeShortLabel(activeAnalysis.id, locale),
              })
            : overlaysActive
              ? t('view.analysisLayers')
              : t('view.analysis')}
        </span>
        <UiIconChevronDown
          size={12}
          className="text-[var(--text-secondary)]"
        />
      </button>

      {renderDropdownPortal()}
    </div>
  );
};
