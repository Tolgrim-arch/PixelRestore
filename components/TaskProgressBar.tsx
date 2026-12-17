import React from 'react';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {UiIconAlert, UiIconClose} from './ToolIcons';

/**
 * PixelRestore — Live Cancellable Task Progress Overlay & Recoverable Error Banner.
 * Positioned non-intrusively inside the canvas viewport with zero layout shift.
 */

export interface ActiveTaskProgress {
  id: string;
  title: string;
  stepText: string;
  percent: number; // 0..100
  cancellable: boolean;
}

export interface TaskProgressBarProps {
  task: ActiveTaskProgress;
  onCancel?: () => void;
}

export const TaskProgressBar: React.FC<TaskProgressBarProps> = ({
  task,
  onCancel,
}) => {
  const {t} = useI18n();
  const clampedPct = Math.max(0, Math.min(100, Math.round(task.percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${task.title}: ${clampedPct}%`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pr-popover pointer-events-auto absolute bottom-[36px] [@media(max-height:450px)]:bottom-[32px] left-1/2 -translate-x-1/2 z-30 w-[min(420px,calc(100%-20px))] px-3 py-2 space-y-1.5 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0" />
            <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
              {task.title}
            </span>
          </div>
          <div className="text-[11px] font-mono text-[var(--text-secondary)] truncate pl-4">
            {task.stepText}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--text-primary)]">
            {clampedPct}%
          </span>
          {task.cancellable && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              data-studio-tip={t('task.cancelTip')}
              className="pr-btn pr-btn-sm !h-[22px] !px-2 !text-[11px]">
              {t('task.cancel')}
            </button>
          )}
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedPct}
        className="w-full h-[4px] rounded-[2px] bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] transition-[width] duration-100"
          style={{width: `${clampedPct}%`}}
        />
      </div>
    </div>
  );
};

export interface RecoverableErrorState {
  title: string;
  message: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export interface RecoverableErrorBannerProps {
  error: RecoverableErrorState;
  onDismiss: () => void;
}

export const RecoverableErrorBanner: React.FC<RecoverableErrorBannerProps> = ({
  error,
  onDismiss,
}) => {
  const {t} = useI18n();
  return (
  <div
    role="alert"
    aria-live="assertive"
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => e.stopPropagation()}
    style={{borderColor: TOKENS.semanticError}}
    className="pr-popover pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 z-40 w-[min(480px,calc(100%-20px))] p-2.5 space-y-2 select-none">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <span
          aria-hidden="true"
          style={{
            backgroundColor: TOKENS.semanticErrorMuted,
            borderColor: TOKENS.semanticError,
            color: TOKENS.semanticError,
          }}
          className="w-5 h-5 rounded-[3px] border inline-flex items-center justify-center shrink-0 mt-0.5">
          <UiIconAlert size={13} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-[var(--text-primary)] leading-snug">
            {error.title}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-snug mt-0.5">
            {error.message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('error.dismissAria')}
        className="pr-btn-ghost !w-[22px] !h-[22px] !p-0 shrink-0">
        <UiIconClose size={13} />
      </button>
    </div>

    <div className="flex flex-wrap items-center justify-end gap-1.5 pl-7">
      {error.secondaryActionLabel && error.onSecondaryAction && (
        <button
          type="button"
          onClick={() => {
            onDismiss();
            error.onSecondaryAction?.();
          }}
          className="pr-btn pr-btn-sm !h-[22px] !text-[11px]">
          {error.secondaryActionLabel}
        </button>
      )}
      {error.primaryActionLabel && error.onPrimaryAction && (
        <button
          type="button"
          onClick={() => {
            onDismiss();
            error.onPrimaryAction?.();
          }}
          className="pr-btn-primary pr-btn-sm !h-[22px] !text-[11px]">
          {error.primaryActionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        className="pr-btn pr-btn-sm !h-[22px] !text-[11px]">
        {t('error.gotIt')}
      </button>
    </div>
  </div>
  );
};
