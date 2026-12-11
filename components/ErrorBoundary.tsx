import React from 'react';
import {getCurrentLocale, Locale, subscribeLocale, translate} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {UiIconAlert} from './ToolIcons';

export interface ErrorBoundaryProps {
  onRecoverWorkspace?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  locale: Locale;
}

/**
 * PixelRestore — Recoverable Workspace ErrorBoundary.
 * Prevents full blank-screen crashes by allowing the user to reset the
 * workspace layout and continue working or reload cleanly.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  private unsubLocale: (() => void) | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      locale: getCurrentLocale(),
    };
  }

  componentDidMount(): void {
    this.unsubLocale = subscribeLocale((locale) => {
      this.setState({locale});
    });
  }

  componentWillUnmount(): void {
    this.unsubLocale?.();
    this.unsubLocale = null;
  }

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    const message =
      error instanceof Error
        ? error.message
        : translate('error.boundaryFallback');
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[PixelRestore ErrorBoundary]', error, info.componentStack);
  }

  handleRecover = (): void => {
    try {
      this.props.onRecoverWorkspace?.();
    } catch {
      // Ignore recovery side-effect failures
    }
    this.setState({hasError: false, errorMessage: ''});
  };

  handleReload = (): void => {
    try {
      window.location.reload();
    } catch {
      this.handleRecover();
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pr-error-boundary-title"
        className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-[var(--bg-base)] text-[var(--text-primary)] select-none">
        <div
          style={{boxShadow: TOKENS.shadowFloating}}
          className="w-full max-w-[460px] rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="h-[36px] min-h-[36px] px-4 flex items-center gap-2 bg-[var(--bg-base)] border-b border-[var(--border-subtle)]">
            <span
              aria-hidden="true"
              style={{
                backgroundColor: TOKENS.semanticErrorMuted,
                borderColor: TOKENS.semanticError,
                color: TOKENS.semanticError,
              }}
              className="w-5 h-5 rounded-[3px] border inline-flex items-center justify-center shrink-0">
              <UiIconAlert size={13} />
            </span>
            <h2
              id="pr-error-boundary-title"
              className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {translate('error.boundaryTitle', undefined, this.state.locale)}
            </h2>
          </div>

          <div className="p-4 space-y-3 text-[12px]">
            <p className="text-[var(--text-secondary)] leading-relaxed">
              {translate('error.boundaryDesc', undefined, this.state.locale)}
            </p>

            {this.state.errorMessage && (
              <div className="py-2 border-y border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-secondary)] break-words max-h-[120px] overflow-y-auto">
                {this.state.errorMessage}
              </div>
            )}
          </div>

          <div className="min-h-[44px] px-4 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="pr-btn">
              {translate('error.reloadStudio', undefined, this.state.locale)}
            </button>
            <button
              type="button"
              autoFocus
              onClick={this.handleRecover}
              className="pr-btn-primary">
              {translate('error.recoverAndContinue', undefined, this.state.locale)}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
