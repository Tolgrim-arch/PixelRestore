import React, {useEffect, useRef} from 'react';
import {HistorySummary} from '../engine/history';
import {HistoryCategory} from '../engine/types';
import {
  translateHistoryDetail,
  translateHistoryLabel,
  useI18n,
} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {
  ToolIconCrop,
  ToolIconPencil,
  ToolIconProtectMask,
  UiIconImage,
  UiIconPalette,
  UiIconRedo,
  UiIconRestore,
  UiIconRotateCW,
  UiIconUndo,
} from './ToolIcons';

/**
 * PixelRestore — Panel acoplable «Historial» por documento.
 * - Muestra paso actual, nombre del documento y controles Deshacer/Rehacer.
 * - Lista cronológica completa con icono SVG monocromo por categoría, detalle y marca HH:MM:SS.
 * - Distingue claramente estado activo (--accent) vs estados futuros deshechos (atenuados).
 * - Marca visualmente el punto guardado (`savedHistoryIndex`).
 * - Clic en cualquier entrada salta sin destruir la rama futura de Rehacer.
 */

export interface HistoryPanelProps {
  documentName: string;
  entries: HistorySummary[];
  currentIndex: number;
  savedIndex: number;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onJumpTo: (index: number) => void;
}

function formatHistoryTimestamp(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

const CategoryIcon: React.FC<{category: HistoryCategory}> = ({category}) => {
  switch (category) {
    case 'init':
      return <UiIconImage size={13} />;
    case 'restore':
      return <UiIconRestore size={13} />;
    case 'draw':
      return <ToolIconPencil size={13} />;
    case 'color':
      return <UiIconPalette size={13} />;
    case 'transform':
      return <UiIconRotateCW size={13} />;
    case 'crop':
      return <ToolIconCrop size={13} />;
    case 'repair':
      return <ToolIconProtectMask size={13} />;
  }
};

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  documentName,
  entries,
  currentIndex,
  savedIndex,
  canUndo,
  canRedo,
  isDirty,
  onUndo,
  onRedo,
  onJumpTo,
}) => {
  const {locale, t} = useI18n();
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRowRef.current?.scrollIntoView({block: 'nearest'});
  }, [currentIndex, entries.length]);

  const stepDisplay =
    entries.length > 0
      ? t('history.stepOf', {
          cur: Math.max(0, currentIndex) + 1,
          total: entries.length,
        })
      : t('history.noSteps');

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--bg-panel)] text-[var(--text-primary)] select-none">
      {/* Header Summary Bar */}
      <div className="px-2.5 py-1.5 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor: isDirty ? TOKENS.semanticWarn : TOKENS.semanticOk,
              }}
              data-studio-tip={isDirty ? t('tabs.unsaved') : t('tabs.saved')}
            />
            <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
              {documentName}
            </span>
          </div>
          <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] shrink-0">
            {stepDisplay}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              data-studio-tip={t('history.undoTip')}
              className="pr-btn !h-[22px] !px-2 !text-[11px]">
              <UiIconUndo size={13} />
              <span>{t('history.undo')}</span>
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              data-studio-tip={t('history.redoTip')}
              className="pr-btn !h-[22px] !px-2 !text-[11px]">
              <UiIconRedo size={13} />
              <span>{t('history.redo')}</span>
            </button>
          </div>
          {currentIndex < entries.length - 1 && (
            <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
              {t('history.redoCount', {count: entries.length - 1 - currentIndex})}
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Chronological History List */}
      <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-1 space-y-0.5">
        {entries.length === 0 ? (
          <div className="px-2 py-3 text-left text-[11px] text-[var(--text-muted)]">
            {t('history.empty')}
          </div>
        ) : (
          entries.map((entry, idx) => {
            const isCurrent = idx === currentIndex;
            const isFuture = idx > currentIndex;
            const isSavedPoint = idx === savedIndex;
            const displayLabel = translateHistoryLabel(entry.label, locale);
            const detailText =
              translateHistoryDetail(entry.detail, locale) ??
              `${entry.width}×${entry.height}`;

            return (
              <button
                key={entry.id}
                ref={isCurrent ? activeRowRef : null}
                type="button"
                onClick={() => onJumpTo(idx)}
                data-studio-tip={`${displayLabel} · ${detailText} · ${formatHistoryTimestamp(entry.timestamp)}`}
                className={`w-full text-left px-2 py-1 min-h-[26px] rounded-[3px] flex items-center justify-between gap-2 text-[11px] border-l-2 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[var(--bg-control)] border-l-[var(--accent)] text-[var(--text-primary)] font-semibold'
                    : isFuture
                      ? 'bg-transparent border-l-transparent text-[var(--text-muted)] opacity-55 hover:opacity-90 hover:bg-[var(--bg-control)]'
                      : 'bg-transparent border-l-transparent text-[var(--text-primary)] hover:bg-[var(--bg-control)]'
                }`}>
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className={
                      isCurrent
                        ? 'text-[var(--accent)]'
                        : isFuture
                          ? 'text-[var(--text-muted)]'
                          : 'text-[var(--text-secondary)]'
                    }>
                    <CategoryIcon category={entry.category} />
                  </span>
                  <span className="truncate leading-tight">{displayLabel}</span>
                  {isSavedPoint && (
                    <span
                      style={{color: TOKENS.semanticOk}}
                      className="font-mono text-[10px] leading-none shrink-0">
                      {t('history.savedMarker')}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[10px]">
                  <span className="text-[var(--text-secondary)] leading-none">
                    {detailText}
                  </span>
                  <span className="text-[var(--text-muted)] hidden sm:inline">
                    {formatHistoryTimestamp(entry.timestamp)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
