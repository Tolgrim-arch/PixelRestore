import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {hexToRgba, rgbaToHex} from '../engine/color';
import {RGBA} from '../engine/types';
import {useI18n} from '../i18n';
import {getPlatformAdapter} from '../platform/platformAdapter';
import {getStudioFrameRect, TOKENS} from '../styles/tokens';
import {gameAudio} from '../utils/helper';
import {
  ToolIconEyedropper,
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronRight,
  UiIconLock,
  UiIconReset,
  UiIconUnlock,
} from './ToolIcons';

/* ============================================================================
 * 1. GLOBAL LIGHTWEIGHT PARAMETER TOOLTIP & CONTEXT MENU PORTAL
 * ============================================================================ */

export interface ParameterTooltipPayload {
  title: string;
  description?: string;
  resettable?: boolean;
}

export interface ParameterContextMenuPayload {
  title?: string;
  defaultDisplay?: string;
  isDefault: boolean;
  onReset?: () => void;
  copyValue?: string;
}

interface ActiveTooltip extends ParameterTooltipPayload {
  anchorRect: {left: number; top: number; right: number; bottom: number; width: number; height: number};
}

interface ActiveContextMenu extends ParameterContextMenuPayload {
  x: number;
  y: number;
}

interface InspectorInteractionContextValue {
  showTooltip: (el: HTMLElement, payload: ParameterTooltipPayload) => void;
  hideTooltip: () => void;
  openContextMenu: (e: React.MouseEvent, payload: ParameterContextMenuPayload) => void;
  closeContextMenu: () => void;
}

const InspectorInteractionContext = createContext<InspectorInteractionContextValue | null>(null);

export const InspectorInteractionProvider: React.FC<{
  showTooltips?: boolean;
  children: React.ReactNode;
}> = ({showTooltips = true, children}) => {
  const {t} = useI18n();
  const [tooltip, setTooltip] = useState<ActiveTooltip | null>(null);
  const [menu, setMenu] = useState<ActiveContextMenu | null>(null);
  const tooltipTimerRef = useRef<number | null>(null);
  const menuElRef = useRef<HTMLDivElement>(null);

  const clearTimer = useCallback(() => {
    if (tooltipTimerRef.current !== null) {
      window.clearTimeout(tooltipTimerRef.current);
      tooltipTimerRef.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearTimer();
    setTooltip(null);
  }, [clearTimer]);

  useEffect(() => {
    if (!showTooltips) hideTooltip();
  }, [showTooltips, hideTooltip]);

  const showTooltip = useCallback(
    (el: HTMLElement, payload: ParameterTooltipPayload) => {
      if (!showTooltips) return;
      clearTimer();
      tooltipTimerRef.current = window.setTimeout(() => {
        if (!el.isConnected) return;
        const r = el.getBoundingClientRect();
        setTooltip({
          ...payload,
          anchorRect: {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          },
        });
      }, 220);
    },
    [showTooltips, clearTimer],
  );

  // Capture events from all workspaces, including menus rendered through portals.
  useEffect(() => {
    if (!showTooltips) return;
    const anchor = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>('[data-studio-tip]') : null;
    const enter = (event: PointerEvent | FocusEvent) => {
      if ('pointerType' in event && event.pointerType === 'touch') return;
      const el = anchor(event.target);
      if (!el || el === anchor(event.relatedTarget)) return;
      const title = el.dataset.studioTip;
      if (title) showTooltip(el, {title});
    };
    const leave = (event: PointerEvent | FocusEvent) => {
      const el = anchor(event.target);
      if (el && el !== anchor(event.relatedTarget)) hideTooltip();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideTooltip();
    };
    const controller = new AbortController();
    const options = {capture: true, signal: controller.signal};
    window.addEventListener('pointerover', enter, options);
    window.addEventListener('pointerout', leave, options);
    window.addEventListener('focusin', enter, options);
    window.addEventListener('focusout', leave, options);
    window.addEventListener('keydown', key, options);
    window.addEventListener('pointerdown', hideTooltip, options);
    window.addEventListener('scroll', hideTooltip, options);
    window.addEventListener('blur', hideTooltip, {signal: controller.signal});
    return () => controller.abort();
  }, [showTooltips, showTooltip, hideTooltip]);

  const closeContextMenu = useCallback(() => {
    setMenu(null);
  }, []);

  const openContextMenu = useCallback(
    (e: React.MouseEvent, payload: ParameterContextMenuPayload) => {
      e.preventDefault();
      e.stopPropagation();
      hideTooltip();
      const menuW = 224;
      const menuH = payload.copyValue !== undefined ? 68 : 40;
      const frame = getStudioFrameRect();
      const x = Math.max(
        frame.left + 8,
        Math.min(frame.right - menuW - 8, e.clientX),
      );
      const y = Math.max(
        frame.top + 8,
        Math.min(frame.bottom - menuH - 8, e.clientY),
      );
      setMenu({...payload, x, y});
    },
    [hideTooltip],
  );

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuElRef.current && menuElRef.current.contains(e.target as Node)) return;
      setMenu(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMenu(null);
      }
    };
    const onDismiss = () => setMenu(null);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('blur', onDismiss);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('blur', onDismiss);
    };
  }, [menu]);

  useEffect(() => {
    if (!tooltip) return;
    const onDismiss = () => hideTooltip();
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('pointerdown', onDismiss, true);
    return () => {
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('pointerdown', onDismiss, true);
    };
  }, [tooltip, hideTooltip]);

  const value = useMemo<InspectorInteractionContextValue>(
    () => ({showTooltip, hideTooltip, openContextMenu, closeContextMenu}),
    [showTooltip, hideTooltip, openContextMenu, closeContextMenu],
  );

  // Position floating tooltips inside the visible studio frame.
  const tooltipStyle = useMemo<React.CSSProperties | null>(() => {
    if (!tooltip || typeof window === 'undefined') return null;
    const maxW = 230;
    const estH = tooltip.resettable ? 92 : 70;
    const frame = getStudioFrameRect();
    const {anchorRect} = tooltip;

    let left = anchorRect.left - maxW - 10;
    let top = anchorRect.top - 4;
    if (left < frame.left + 8) {
      // Place above or below anchor when narrow
      left = Math.max(
        frame.left + 8,
        Math.min(frame.right - maxW - 8, anchorRect.left),
      );
      top =
        anchorRect.top - frame.top > estH + 16
          ? anchorRect.top - estH - 6
          : Math.min(frame.bottom - estH - 8, anchorRect.bottom + 6);
    } else {
      top = Math.max(frame.top + 8, Math.min(frame.bottom - estH - 8, top));
    }

    return {
      position: 'fixed',
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
      maxWidth: `${maxW}px`,
      zIndex: 100000,
      overflowWrap: 'anywhere',
      boxShadow: TOKENS.shadowFloating,
    };
  }, [tooltip]);

  return (
    <InspectorInteractionContext.Provider value={value}>
      {children}

      {typeof document !== 'undefined' &&
        tooltip &&
        tooltipStyle &&
        !menu &&
        createPortal(
          <div
            role="tooltip"
            style={tooltipStyle}
            className="pointer-events-none rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-2.5 py-2 text-left select-none">
            <div className="text-[12px] font-semibold text-[var(--text-primary)] leading-snug">
              {tooltip.title}
            </div>
            {tooltip.description && (
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] leading-snug">
                {tooltip.description}
              </p>
            )}
            {tooltip.resettable && (
              <div className="mt-1.5 pt-1 border-t border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-muted)]">
                {t('controls.resetHint')}
              </div>
            )}
          </div>,
          document.body,
        )}

      {typeof document !== 'undefined' &&
        menu &&
        createPortal(
          <div
            ref={menuElRef}
            role="menu"
            style={{
              position: 'fixed',
              left: `${menu.x}px`,
              top: `${menu.y}px`,
              zIndex: 95,
              boxShadow: TOKENS.shadowFloating,
            }}
            className="min-w-[218px] rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-1 select-none">
            {menu.onReset && (
              <button
                type="button"
                role="menuitem"
                disabled={menu.isDefault}
                onClick={() => {
                  menu.onReset?.();
                  gameAudio.playCrispClick();
                  setMenu(null);
                }}
                className="pr-menu-item">
                <span>{t('controls.resetDefault')}</span>
                {menu.defaultDisplay !== undefined && (
                  <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                    {menu.defaultDisplay}
                  </span>
                )}
              </button>
            )}
            {menu.copyValue !== undefined && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  void getPlatformAdapter().clipboard.writeText(menu.copyValue ?? '');
                  gameAudio.playCrispClick();
                  setMenu(null);
                }}
                className="pr-menu-item">
                <span>{t('controls.copyValue')}</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0 max-w-[78px] truncate">
                  {menu.copyValue}
                </span>
              </button>
            )}
          </div>,
          document.body,
        )}
    </InspectorInteractionContext.Provider>
  );
};

function useInspectorInteraction(): InspectorInteractionContextValue | null {
  return useContext(InspectorInteractionContext);
}

/**
 * ParameterTooltip trigger wrapper: attaches crisp floating tooltip on hover/focus.
 */
export interface ParameterTooltipProps {
  title: string;
  description?: string;
  resettable?: boolean;
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
}

export const ParameterTooltip: React.FC<ParameterTooltipProps> = ({
  title,
  description,
  resettable = false,
  children,
}) => {
  const ctx = useInspectorInteraction();
  const handleEnter = (e: React.MouseEvent<HTMLElement>) => {
    ctx?.showTooltip(e.currentTarget, {title, description, resettable});
    children.props.onMouseEnter?.(e);
  };
  const handleLeave = (e: React.MouseEvent<HTMLElement>) => {
    ctx?.hideTooltip();
    children.props.onMouseLeave?.(e);
  };
  const handleFocus = (e: React.FocusEvent<HTMLElement>) => {
    ctx?.showTooltip(e.currentTarget, {title, description, resettable});
    children.props.onFocus?.(e);
  };
  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    ctx?.hideTooltip();
    children.props.onBlur?.(e);
  };

  return React.cloneElement(children, {
    onMouseEnter: handleEnter,
    onMouseLeave: handleLeave,
    onFocus: handleFocus,
    onBlur: handleBlur,
  });
};

/* ============================================================================
 * UNIFORM INSPECTOR SVG MICRO-ICONS (ToolIcons 18×18, 1.5px stroke)
 * ============================================================================ */

const ChevronSvg: React.FC<{open: boolean}> = ({open}) => (
  <UiIconChevronRight
    size={14}
    className={`text-[var(--text-secondary)] transition-transform duration-100 ${
      open ? 'rotate-90' : 'rotate-0'
    }`}
  />
);

const ResetArrowSvg: React.FC<{size?: number}> = ({size = 14}) => (
  <UiIconReset size={size} />
);

const SelectChevronSvg: React.FC = () => (
  <UiIconChevronDown
    size={13}
    className="pointer-events-none text-[var(--text-secondary)]"
  />
);

const InfoHintIcon: React.FC<{
  title: string;
  description: string;
  resettable?: boolean;
}> = ({title, description, resettable}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  return (
    <span
      tabIndex={0}
      role="note"
      aria-label={t('controls.infoAbout', {title})}
      onMouseEnter={(e) =>
        ctx?.showTooltip(e.currentTarget, {title, description, resettable})
      }
      onMouseLeave={() => ctx?.hideTooltip()}
      onFocus={(e) =>
        ctx?.showTooltip(e.currentTarget, {title, description, resettable})
      }
      onBlur={() => ctx?.hideTooltip()}
      className="inline-flex items-center justify-center w-[14px] h-[14px] rounded-[3px] border border-[var(--border-subtle)] text-[9px] font-mono leading-none text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-help shrink-0 transition-colors">
      ?
    </span>
  );
};

/* ============================================================================
 * VALUE MATH HELPERS
 * ============================================================================ */

function getStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step >= 1) return 0;
  const s = String(step);
  const dot = s.indexOf('.');
  return dot >= 0 ? Math.min(4, s.length - dot - 1) : 2;
}

export function snapNumericValue(
  raw: number,
  min: number,
  max: number,
  step: number,
): number {
  const safeStep = step > 0 ? step : 1;
  const clamped = Math.max(min, Math.min(max, raw));
  const steps = Math.round((clamped - min) / safeStep);
  const snapped = min + steps * safeStep;
  const decimals = getStepDecimals(safeStep);
  return Number(Math.max(min, Math.min(max, snapped)).toFixed(decimals));
}

function formatNumericDisplay(val: number, step: number): string {
  const decimals = getStepDecimals(step);
  if (decimals === 0) return String(Math.round(val));
  const fixed = val.toFixed(decimals);
  return fixed.replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m)) || '0';
}

function numbersEqual(a: number, b: number, step = 1): boolean {
  const eps = Math.max(1e-4, step * 0.01);
  return Math.abs(a - b) <= eps;
}

/* ============================================================================
 * 2. COLLAPSIBLE SECTION (Encabezado plegable — ZERO nested cards)
 * ============================================================================ */

export interface CollapsibleSectionProps {
  title: React.ReactNode;
  tooltipTitle?: string;
  tooltip?: string;
  badge?: React.ReactNode;
  right?: React.ReactNode;
  onReset?: () => void;
  canReset?: boolean;
  resetTooltip?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  bodyClassName?: string;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  tooltipTitle,
  tooltip,
  badge,
  right,
  onReset,
  canReset = true,
  resetTooltip,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  children,
  bodyClassName = 'space-y-2',
}) => {
  const {t} = useI18n();
  const resolvedResetTip = resetTooltip ?? t('controls.resetSectionDefault');
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const ctx = useInspectorInteraction();

  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
    gameAudio.playCrispClick();
  };

  const titleText =
    typeof title === 'string'
      ? title
      : tooltipTitle ?? t('controls.sectionFallback');

  return (
    <section className="pr-flat-section w-full">
      <div className="h-[28px] min-h-[28px] w-full flex items-center justify-between gap-1.5 px-3 bg-[var(--bg-base)] hover:bg-[var(--bg-control)] transition-colors">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isOpen}
          onMouseEnter={
            tooltip
              ? (e) =>
                  ctx?.showTooltip(e.currentTarget, {
                    title: titleText,
                    description: tooltip,
                  })
              : undefined
          }
          onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
          className="flex-1 min-w-0 h-full flex items-center gap-1.5 text-left cursor-pointer">
          <ChevronSvg open={isOpen} />
          <span className="truncate text-[13px] font-semibold tracking-tight text-[var(--text-primary)] leading-none">
            {title}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && (
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] leading-none">
              {badge}
            </span>
          )}
          {right}
          {onReset && (
            <button
              type="button"
              disabled={!canReset}
              onClick={(e) => {
                e.stopPropagation();
                onReset();
                gameAudio.playCrispClick();
              }}
              onMouseEnter={(e) =>
                ctx?.showTooltip(e.currentTarget, {
                  title: t('controls.resetSectionTitle'),
                  description: resolvedResetTip,
                })
              }
              onMouseLeave={() => ctx?.hideTooltip()}
              aria-label={resolvedResetTip}
              className={`w-[20px] h-[20px] rounded-[3px] inline-flex items-center justify-center transition-colors ${
                canReset
                  ? 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] cursor-pointer'
                  : 'text-[var(--text-muted)] opacity-40 cursor-not-allowed'
              }`}>
              <ResetArrowSvg size={14} />
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className={`bg-[var(--bg-panel)] px-3 py-2.5 ${bodyClassName}`}>
          {children}
        </div>
      )}
    </section>
  );
};

/* ============================================================================
 * 3. NUMERIC FIELD (Campo numérico con unidades, teclado preciso y scrub drag)
 * ============================================================================ */

export interface NumericFieldProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  label?: string;
  tooltip?: string;
  ariaLabel?: string;
  disabled?: boolean;
  layout?: 'bare' | 'stacked' | 'inline';
  inputWidthClass?: string;
  className?: string;
  onChange: (value: number) => void;
}

export const NumericField: React.FC<NumericFieldProps> = ({
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit,
  label,
  tooltip,
  ariaLabel,
  disabled = false,
  layout = 'bare',
  inputWidthClass = 'w-full',
  className = '',
  onChange,
}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => formatNumericDisplay(value, step));
  const [scrubbing, setScrubbing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startVal: number;
    moved: boolean;
    fromField: boolean;
  }>({pointerId: null, startX: 0, startVal: value, moved: false, fromField: false});

  useEffect(() => {
    if (!editing) {
      setDraft(formatNumericDisplay(value, step));
    }
  }, [value, step, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const isModified =
    defaultValue !== undefined && !numbersEqual(value, defaultValue, step);

  const resetToDefault = useCallback(() => {
    if (disabled || defaultValue === undefined) return;
    const snapped = snapNumericValue(defaultValue, min, max, step);
    setDraft(formatNumericDisplay(snapped, step));
    setEditing(false);
    if (!numbersEqual(value, snapped, step)) {
      onChange(snapped);
    }
    gameAudio.playCrispClick();
  }, [disabled, defaultValue, min, max, step, value, onChange]);

  const commitDraft = useCallback(() => {
    const cleaned = draft.trim().replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && Number.isFinite(parsed)) {
      const snapped = snapNumericValue(parsed, min, max, step);
      setDraft(formatNumericDisplay(snapped, step));
      if (!numbersEqual(value, snapped, step)) {
        onChange(snapped);
      }
    } else {
      setDraft(formatNumericDisplay(value, step));
    }
    setEditing(false);
  }, [draft, min, max, step, value, onChange]);

  const cancelDraft = useCallback(() => {
    setDraft(formatNumericDisplay(value, step));
    setEditing(false);
  }, [value, step]);

  const applyArrowDelta = (e: React.KeyboardEvent) => {
    const dir = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (dir === 0) return false;
    e.preventDefault();
    const fineStep = step < 1 ? Math.max(0.01, step / 10) : step;
    const effStep = e.shiftKey ? step * 10 : e.altKey ? fineStep : step;
    const next = snapNumericValue(value + dir * effStep, min, max, effStep);
    setDraft(formatNumericDisplay(next, effStep));
    if (!numbersEqual(value, next, fineStep)) {
      onChange(next);
    }
    return true;
  };

  const handleScrubPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    fromField: boolean,
  ) => {
    if (disabled || editing) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startVal: value,
      moved: false,
      fromField,
    };
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
    }
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) <= 3) return;
    if (!d.moved) {
      d.moved = true;
      setScrubbing(true);
      ctx?.hideTooltip();
    }
    e.preventDefault();
    const span = Math.max(step, max - min);
    const pxPerUnit =
      span <= 10 ? 18 : span <= 40 ? 6 : span <= 150 ? 2 : 180 / span;
    const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
    const fineStep = step < 1 ? Math.max(0.01, step / 10) : step;
    const activeStep = e.altKey ? fineStep : step;
    const rawDelta = (dx / Math.max(0.25, pxPerUnit)) * mult;
    const next = snapNumericValue(d.startVal + rawDelta, min, max, activeStep);
    if (!numbersEqual(value, next, fineStep)) {
      onChange(next);
    }
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;
    const wasMoved = d.moved;
    const wasFromField = d.fromField;
    d.pointerId = null;
    d.moved = false;
    setScrubbing(false);
    if (!wasMoved && wasFromField && !disabled) {
      setDraft(formatNumericDisplay(value, step));
      setEditing(true);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    const copyStr = unit
      ? `${formatNumericDisplay(value, step)} ${unit}`
      : formatNumericDisplay(value, step);
    const defaultStr =
      defaultValue !== undefined
        ? `${formatNumericDisplay(defaultValue, step)}${unit ? ` ${unit}` : ''}`
        : undefined;
    ctx?.openContextMenu(e, {
      title: label ?? ariaLabel,
      defaultDisplay: defaultStr,
      isDefault: defaultValue === undefined ? true : !isModified,
      onReset: defaultValue !== undefined ? resetToDefault : undefined,
      copyValue: copyStr,
    });
  };

  const fieldBox = (
    <div
      onPointerDown={(e) => handleScrubPointerDown(e, true)}
      onPointerMove={handleScrubPointerMove}
      onPointerUp={handleScrubPointerUp}
      onPointerCancel={handleScrubPointerUp}
      onLostPointerCapture={handleScrubPointerUp}
      onDoubleClick={(e) => {
        if (editing) return;
        e.stopPropagation();
        resetToDefault();
      }}
      onContextMenu={handleContextMenu}
      onMouseEnter={
        !label && tooltip
          ? (e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: ariaLabel ?? t('controls.numericFallback'),
                description: tooltip,
                resettable: defaultValue !== undefined,
              })
          : undefined
      }
      onMouseLeave={!label && tooltip ? () => ctx?.hideTooltip() : undefined}
      className={`relative h-[26px] rounded-[3px] bg-[var(--bg-input)] border transition-colors flex items-center ${inputWidthClass} ${
        editing || scrubbing
          ? 'border-[var(--accent)]'
          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
      } ${disabled ? 'opacity-45 cursor-not-allowed' : editing ? 'cursor-text' : 'cursor-ew-resize'}`}>
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel ?? label ?? t('controls.numericFallback')}
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitDraft();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelDraft();
            } else {
              applyArrowDelta(e);
            }
          }}
          className="w-full h-full bg-transparent px-1.5 text-right font-mono tabular-nums text-[12px] text-[var(--text-primary)] focus:outline-none"
        />
      ) : (
        <div
          role="spinbutton"
          tabIndex={disabled ? -1 : 0}
          aria-label={ariaLabel ?? label ?? t('controls.numericFallback')}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setDraft(formatNumericDisplay(value, step));
              setEditing(true);
            } else {
              applyArrowDelta(e);
            }
          }}
          className="w-full h-full px-1.5 flex items-center justify-end gap-1 font-mono tabular-nums text-[12px] text-[var(--text-primary)] select-none overflow-hidden">
          <span className="truncate font-medium">
            {value === 0 && unit === 'px' && step === 0.1
              ? '0.0'
              : formatNumericDisplay(value, step)}
          </span>
          {unit && (
            <span className="text-[10px] text-[var(--text-muted)] shrink-0 select-none">
              {unit}
            </span>
          )}
        </div>
      )}
      {editing && unit && (
        <span className="pr-1.5 text-[10px] font-mono text-[var(--text-muted)] shrink-0 select-none">
          {unit}
        </span>
      )}
    </div>
  );

  if (layout === 'bare' || !label) {
    return <div className={className}>{fieldBox}</div>;
  }

  const labelEl = (
    <div
      onPointerDown={(e) => handleScrubPointerDown(e, false)}
      onPointerMove={handleScrubPointerMove}
      onPointerUp={handleScrubPointerUp}
      onPointerCancel={handleScrubPointerUp}
      onLostPointerCapture={handleScrubPointerUp}
      onDoubleClick={resetToDefault}
      onContextMenu={handleContextMenu}
      onMouseEnter={
        tooltip
          ? (e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: label,
                description: tooltip,
                resettable: defaultValue !== undefined,
              })
          : undefined
      }
      onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
      className={`inline-flex items-center gap-1 min-w-0 select-none ${
        disabled ? 'cursor-not-allowed' : 'cursor-ew-resize'
      }`}>
      <span className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] truncate transition-colors">
        {label}
      </span>
      {isModified && (
        <span
          aria-hidden="true"
          className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
        />
      )}
      {tooltip && (
        <InfoHintIcon
          title={label}
          description={tooltip}
          resettable={defaultValue !== undefined}
        />
      )}
    </div>
  );

  if (layout === 'inline') {
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <div className="min-w-0 flex-1">{labelEl}</div>
        <div className="shrink-0 w-[86px]">{fieldBox}</div>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      {labelEl}
      {fieldBox}
    </div>
  );
};

/* ============================================================================
 * 4. STUDIO SLIDER (Slider plano con NumericField integrado, scrub y reset)
 * ============================================================================ */

export interface StudioSliderProps {
  snapToZero?: boolean;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  label?: string;
  unit?: string;
  suffix?: string;
  tooltip?: string;
  compact?: boolean;
  showInput?: boolean;
  showReadout?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  trackWidthClass?: string;
  onChange: (value: number) => void;
}

export const StudioSlider: React.FC<StudioSliderProps> = ({
  snapToZero = false,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  label,
  unit,
  suffix = '',
  tooltip,
  compact = false,
  showInput = true,
  showReadout = false,
  disabled = false,
  ariaLabel,
  className = '',
  trackWidthClass = 'w-full',
  onChange,
}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const labelDragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startVal: number;
  }>({pointerId: null, startX: 0, startVal: value});
  const [isDragging, setIsDragging] = useState(false);

  const effectiveUnit = unit ?? suffix;
  const span = Math.max(1e-6, max - min);
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const isModified =
    defaultValue !== undefined && !numbersEqual(value, defaultValue, step);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || disabled) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const nearZero = snapToZero && min === -max &&
        Math.abs(ratio - 0.5) * rect.width <= 3;
      const next = nearZero ? 0 : snapNumericValue(min + ratio * (max - min), min, max, step);
      if (!numbersEqual(next, value, step)) onChange(next);
    },
    [disabled, min, max, step, value, onChange, snapToZero],
  );

  const resetToDefault = useCallback(() => {
    if (disabled || defaultValue === undefined) return;
    const snapped = snapNumericValue(defaultValue, min, max, step);
    if (!numbersEqual(value, snapped, step)) {
      onChange(snapped);
    }
    gameAudio.playCrispClick();
  }, [disabled, defaultValue, min, max, step, value, onChange]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    const displayVal = `${formatNumericDisplay(value, step)}${effectiveUnit ? ` ${effectiveUnit}` : ''}`;
    const defaultStr =
      defaultValue !== undefined
        ? `${formatNumericDisplay(defaultValue, step)}${effectiveUnit ? ` ${effectiveUnit}` : ''}`
        : undefined;
    ctx?.openContextMenu(e, {
      title: label ?? ariaLabel,
      defaultDisplay: defaultStr,
      isDefault: defaultValue === undefined ? true : !isModified,
      onReset: defaultValue !== undefined ? resetToDefault : undefined,
      copyValue: displayVal,
    });
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    ctx?.hideTooltip();
    pointerIdRef.current = e.pointerId;
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture error
      }
    }
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientX(e.clientX);
  };

  const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setIsDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    let next: number | null = null;
    const effStep = e.shiftKey ? step * 10 : step;
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        next = snapNumericValue(value - effStep, min, max, step);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        next = snapNumericValue(value + effStep, min, max, step);
        break;
      case 'PageDown':
        next = snapNumericValue(value - step * 10, min, max, step);
        break;
      case 'PageUp':
        next = snapNumericValue(value + step * 10, min, max, step);
        break;
      case 'Home':
        next = min;
        break;
      case 'End':
        next = max;
        break;
    }
    if (next !== null) {
      e.preventDefault();
      onChange(next);
    }
  };

  const sliderTrack = (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel ?? label ?? t('controls.sliderFallback')}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={handleTrackPointerUp}
      onPointerCancel={handleTrackPointerUp}
      onLostPointerCapture={handleTrackPointerUp}
      onKeyDown={handleKeyDown}
      onDoubleClick={(e) => {
        e.stopPropagation();
        resetToDefault();
      }}
      onContextMenu={handleContextMenu}
      className={`group relative flex items-center select-none touch-none rounded-[3px] h-5 ${trackWidthClass} ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}>
      {/* Flat 4px recessed track */}
      <div className="relative w-full h-[4px] rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden">
        {/* Flat solid accent progress fill */}
        <div
          className="h-full bg-[var(--accent)]"
          style={{width: `${pct}%`}}
        />
      </div>

      {/* Crisp 10x14px desktop handle */}
      <div
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[10px] h-[14px] rounded-[3px] border border-[var(--bg-canvas)] transition-colors ${
          isDragging
            ? 'bg-[var(--accent-hover)]'
            : 'bg-[var(--text-primary)] group-hover:bg-[#FFFFFF] group-focus-visible:border-[var(--accent)]'
        }`}
        style={{left: `${pct}%`}}
      />
    </div>
  );

  if (compact) {
    return (
      <div
        onContextMenu={handleContextMenu}
        className={`inline-flex items-center gap-2 ${className}`}>
        {label && (
          <span
            onDoubleClick={resetToDefault}
            className="text-[12px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            {label}
          </span>
        )}
        {sliderTrack}
        {showReadout && (
          <span className="font-mono tabular-nums text-[12px] font-medium text-[var(--text-primary)] min-w-[32px] text-right shrink-0">
            {formatNumericDisplay(value, step)}
            {effectiveUnit}
          </span>
        )}
      </div>
    );
  }

  return (
    <div onContextMenu={handleContextMenu} className={`space-y-1 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2 min-h-[26px]">
          <div
            onDoubleClick={resetToDefault}
            onPointerDown={(e) => {
              if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
              labelDragRef.current = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startVal: value,
              };
              if (e.currentTarget.isConnected) {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture failure
                }
              }
            }}
            onPointerMove={(e) => {
              if (labelDragRef.current.pointerId !== e.pointerId) return;
              const dx = e.clientX - labelDragRef.current.startX;
              if (Math.abs(dx) <= 3) return;
              ctx?.hideTooltip();
              const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
              const fineStep = step < 1 ? Math.max(0.01, step / 10) : step;
              const activeStep = e.altKey ? fineStep : step;
              const pxPerUnit = Math.max(0.35, 160 / span);
              const next = snapNumericValue(
                labelDragRef.current.startVal + (dx / pxPerUnit) * mult,
                min,
                max,
                activeStep,
              );
              if (!numbersEqual(next, value, fineStep)) onChange(next);
            }}
            onPointerUp={(e) => {
              if (labelDragRef.current.pointerId === e.pointerId) {
                labelDragRef.current.pointerId = null;
              }
            }}
            onPointerCancel={(e) => {
              if (labelDragRef.current.pointerId === e.pointerId) {
                labelDragRef.current.pointerId = null;
              }
            }}
            onLostPointerCapture={() => {
              labelDragRef.current.pointerId = null;
            }}
            onMouseEnter={
              tooltip
                ? (e) =>
                    ctx?.showTooltip(e.currentTarget, {
                      title: label,
                      description: tooltip,
                      resettable: defaultValue !== undefined,
                    })
                : undefined
            }
            onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
            className={`inline-flex items-center gap-1 min-w-0 flex-1 select-none ${
              disabled ? 'cursor-not-allowed' : 'cursor-ew-resize'
            }`}>
            <span className="truncate text-[12px] font-medium text-[var(--text-primary)]">
              {label}
            </span>
            {isModified && (
              <span
                aria-hidden="true"
                className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
              />
            )}
            {tooltip && (
              <InfoHintIcon
                title={label}
                description={tooltip}
                resettable={defaultValue !== undefined}
              />
            )}
          </div>

          {showInput ? (
            <NumericField
              value={value}
              min={min}
              max={max}
              step={step}
              defaultValue={defaultValue}
              unit={effectiveUnit}
              ariaLabel={ariaLabel ?? label}
              disabled={disabled}
              layout="bare"
              inputWidthClass="w-[70px]"
              onChange={onChange}
              className="shrink-0"
            />
          ) : (
            <span className="font-mono tabular-nums text-[12px] text-[var(--text-primary)] font-medium shrink-0">
              {formatNumericDisplay(value, step)}
              {effectiveUnit}
            </span>
          )}
        </div>
      )}
      {sliderTrack}
    </div>
  );
};

/* ============================================================================
 * 5. INTENSITY CONTROL (Semantic wrapper for 0–100% or normalized 0–1 intensity)
 * ============================================================================ */

export interface IntensityControlProps {
  label: string;
  value: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Set true when the underlying engine parameter is 0..1 instead of 0..100 */
  normalized?: boolean;
  tooltip?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: number) => void;
}

export const IntensityControl: React.FC<IntensityControlProps> = ({
  label,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  normalized = false,
  tooltip,
  disabled = false,
  className = '',
  onChange,
}) => {
  const uiVal = normalized ? Math.round(value * 100) : value;
  const uiDefault =
    defaultValue !== undefined
      ? normalized
        ? Math.round(defaultValue * 100)
        : defaultValue
      : undefined;

  return (
    <StudioSlider
      label={label}
      value={uiVal}
      min={normalized ? 0 : min}
      max={normalized ? 100 : max}
      step={step}
      defaultValue={uiDefault}
      unit="%"
      tooltip={tooltip}
      disabled={disabled}
      className={className}
      onChange={(nextPct) => onChange(normalized ? nextPct / 100 : nextPct)}
    />
  );
};

/* ============================================================================
 * 6. TOLERANCE CONTROL (Semantic wrapper for %, ΔE, px, or 0–255 thresholds)
 * ============================================================================ */

export interface ToleranceControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: '%' | 'ΔE' | 'px' | 'α' | string;
  tooltip?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: number) => void;
}

export const ToleranceControl: React.FC<ToleranceControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit = '%',
  tooltip,
  disabled = false,
  className = '',
  onChange,
}) => (
  <StudioSlider
    label={label}
    value={value}
    min={min}
    max={max}
    step={step}
    defaultValue={defaultValue}
    unit={unit}
    tooltip={tooltip}
    disabled={disabled}
    className={className}
    onChange={onChange}
  />
);

/* ============================================================================
 * 7. DIMENSION FIELD (Ancho + Alto con bloqueo de proporción y lectura de ratio)
 * ============================================================================ */

export interface DimensionFieldProps {
  width: number;
  height: number;
  min?: number;
  max?: number;
  defaultWidth?: number;
  defaultHeight?: number;
  locked: boolean;
  ratioValue: number;
  ratioLabel: string;
  tooltip?: string;
  onWidthChange: (w: number) => void;
  onHeightChange: (h: number) => void;
  onToggleLock: () => void;
  onResetRatio?: () => void;
  onResetDimensions?: () => void;
}

export const DimensionField: React.FC<DimensionFieldProps> = ({
  width,
  height,
  min = 1,
  max = 512,
  defaultWidth,
  defaultHeight,
  locked,
  ratioValue,
  ratioLabel,
  tooltip,
  onWidthChange,
  onHeightChange,
  onToggleLock,
  onResetRatio,
  onResetDimensions,
}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const isModified =
    (defaultWidth !== undefined && width !== defaultWidth) ||
    (defaultHeight !== undefined && height !== defaultHeight);

  const handleDimensionContextMenu = (e: React.MouseEvent) => {
    ctx?.openContextMenu(e, {
      title: t('controls.logicalDimensions'),
      defaultDisplay:
        defaultWidth !== undefined && defaultHeight !== undefined
          ? `${defaultWidth}×${defaultHeight} px`
          : undefined,
      isDefault: !isModified,
      onReset: onResetDimensions,
      copyValue: `${width}×${height} px`,
    });
  };

  return (
    <div onContextMenu={handleDimensionContextMenu} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div
          onDoubleClick={onResetDimensions}
          onMouseEnter={
            tooltip
              ? (e) =>
                  ctx?.showTooltip(e.currentTarget, {
                    title: t('controls.dimensionsAndAspect'),
                    description: tooltip,
                    resettable: Boolean(onResetDimensions),
                  })
              : undefined
          }
          onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
          className="inline-flex items-center gap-1 min-w-0">
          <span className="text-[12px] text-[var(--text-secondary)]">
            {t('controls.aspect')}
          </span>
          {isModified && (
            <span
              aria-hidden="true"
              className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
            />
          )}
          {tooltip && (
            <InfoHintIcon
              title={t('controls.dimensionsAndAspect')}
              description={tooltip}
              resettable={Boolean(onResetDimensions)}
            />
          )}
        </div>

        {locked ? (
          <button
            type="button"
            onClick={onResetRatio}
            onMouseEnter={(e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: t('controls.aspectLockedTitle'),
                description: t('controls.aspectLockedDesc', {
                  ratio: ratioValue.toFixed(2),
                }),
              })
            }
            onMouseLeave={() => ctx?.hideTooltip()}
            className="h-[22px] px-1.5 rounded-[3px] bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-subtle)] font-mono tabular-nums text-[10px] text-[var(--text-primary)] transition-colors cursor-pointer">
            {ratioLabel}
          </button>
        ) : (
          <span className="h-[22px] px-1.5 rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)] inline-flex items-center font-mono text-[10px] text-[var(--text-muted)]">
            {t('controls.aspectFree')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
        <NumericField
          label={t('controls.width')}
          value={width}
          min={min}
          max={max}
          step={1}
          defaultValue={defaultWidth}
          unit="px"
          layout="stacked"
          ariaLabel={t('controls.logicalWidthAria')}
          onChange={onWidthChange}
        />

        <button
          type="button"
          onClick={onToggleLock}
          aria-pressed={locked}
          aria-label={
            locked
              ? t('controls.unlockAspectAria')
              : t('controls.lockAspectAria')
          }
          onMouseEnter={(e) =>
            ctx?.showTooltip(e.currentTarget, {
              title: locked
                ? t('controls.aspectLockedShort')
                : t('controls.aspectFreeShort'),
              description: locked
                ? t('controls.aspectLockedTip')
                : t('controls.aspectFreeTip'),
            })
          }
          onMouseLeave={() => ctx?.hideTooltip()}
          className={`w-[26px] h-[26px] rounded-[3px] border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            locked
              ? 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--accent)]'
              : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}>
          {locked ? <UiIconLock size={14} /> : <UiIconUnlock size={14} />}
        </button>

        <NumericField
          label={t('controls.height')}
          value={height}
          min={min}
          max={max}
          step={1}
          defaultValue={defaultHeight}
          unit="px"
          layout="stacked"
          ariaLabel={t('controls.logicalHeightAria')}
          onChange={onHeightChange}
        />
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. COMPACT SELECT (Selector compacto 26px con chevron SVG uniforme y reset)
 * ============================================================================ */

export interface CompactSelectOption<T extends string> {
  value: T;
  label: string;
}

export interface CompactSelectProps<T extends string> {
  value: T;
  options: ReadonlyArray<CompactSelectOption<T>>;
  onChange: (value: T) => void;
  defaultValue?: T;
  label?: string;
  tooltip?: string;
  ariaLabel?: string;
  layout?: 'stacked' | 'inline';
  disabled?: boolean;
  className?: string;
}

export function CompactSelect<T extends string>({
  value,
  options,
  onChange,
  defaultValue,
  label,
  tooltip,
  ariaLabel,
  layout = 'stacked',
  disabled = false,
  className = '',
}: CompactSelectProps<T>) {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const isModified = defaultValue !== undefined && value !== defaultValue;

  const resetToDefault = () => {
    if (disabled || defaultValue === undefined) return;
    if (value !== defaultValue) onChange(defaultValue);
    gameAudio.playCrispClick();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled || defaultValue === undefined) return;
    const defLabel =
      options.find((o) => o.value === defaultValue)?.label ?? defaultValue;
    ctx?.openContextMenu(e, {
      title: label ?? ariaLabel,
      defaultDisplay: defLabel,
      isDefault: !isModified,
      onReset: resetToDefault,
    });
  };

  const selectControl = (
    <div
      onContextMenu={handleContextMenu}
      onDoubleClick={resetToDefault}
      className="relative flex items-center w-full">
      <select
        value={value}
        disabled={disabled}
        aria-label={ariaLabel ?? label ?? t('controls.selectFallback')}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full h-[26px] pl-2 pr-6 rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] text-[12px] text-[var(--text-primary)] appearance-none cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        style={{colorScheme: 'dark'}}>
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            style={{backgroundColor: TOKENS.bgPanel, color: TOKENS.textPrimary}}>
            {opt.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 flex items-center">
        <SelectChevronSvg />
      </span>
    </div>
  );

  if (!label) {
    return <div className={className}>{selectControl}</div>;
  }

  const labelEl = (
    <div
      onDoubleClick={resetToDefault}
      onContextMenu={handleContextMenu}
      onMouseEnter={
        tooltip
          ? (e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: label,
                description: tooltip,
                resettable: defaultValue !== undefined,
              })
          : undefined
      }
      onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
      className="inline-flex items-center gap-1 min-w-0 select-none">
      <span className="text-[12px] text-[var(--text-secondary)] truncate">{label}</span>
      {isModified && (
        <span
          aria-hidden="true"
          className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
        />
      )}
      {tooltip && (
        <InfoHintIcon
          title={label}
          description={tooltip}
          resettable={defaultValue !== undefined}
        />
      )}
    </div>
  );

  if (layout === 'inline') {
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <div className="min-w-0 shrink-0 max-w-[46%]">{labelEl}</div>
        <div className="flex-1 min-w-0">{selectControl}</div>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      {labelEl}
      {selectControl}
    </div>
  );
}

/* ============================================================================
 * 9. STUDIO CHECKBOX (15x15px alineado, tooltip técnico y reset por clic der.)
 * ============================================================================ */

export interface StudioCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  defaultValue?: boolean;
  tooltip?: string;
  tooltipTitle?: string;
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
}

export const StudioCheckbox: React.FC<StudioCheckboxProps> = ({
  checked,
  onChange,
  label,
  defaultValue,
  tooltip,
  tooltipTitle,
  disabled = false,
  className = '',
  labelClassName = '',
}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const isModified = defaultValue !== undefined && checked !== defaultValue;
  const titleStr =
    typeof label === 'string'
      ? label
      : tooltipTitle ?? t('controls.optionFallback');

  const resetToDefault = () => {
    if (disabled || defaultValue === undefined) return;
    if (checked !== defaultValue) onChange(defaultValue);
    gameAudio.playCrispClick();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled || defaultValue === undefined) return;
    ctx?.openContextMenu(e, {
      title: titleStr,
      defaultDisplay: defaultValue
        ? t('controls.enabled')
        : t('controls.disabled'),
      isDefault: !isModified,
      onReset: resetToDefault,
    });
  };

  return (
    <div
      onContextMenu={handleContextMenu}
      className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        onDoubleClick={(e) => {
          if (defaultValue === undefined) return;
          e.stopPropagation();
          resetToDefault();
        }}
        onMouseEnter={
          tooltip
            ? (e) =>
                ctx?.showTooltip(e.currentTarget, {
                  title: titleStr,
                  description: tooltip,
                  resettable: defaultValue !== undefined,
                })
            : undefined
        }
        onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
        className={`group inline-flex items-center gap-2 text-left select-none rounded-[3px] min-w-0 ${
          disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
        }`}>
        <span
          className={`w-[15px] h-[15px] rounded-[3px] border inline-flex items-center justify-center shrink-0 transition-colors ${
            checked
              ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
              : 'bg-[var(--bg-input)] border-[var(--border-subtle)] group-hover:border-[var(--border-strong)] text-transparent'
          }`}>
          <UiIconCheck size={12} />
        </span>
        <span
          className={`text-[12px] leading-snug text-[var(--text-primary)] ${labelClassName}`}>
          {label}
        </span>
        {isModified && (
          <span
            aria-hidden="true"
            className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
          />
        )}
      </button>
      {tooltip && (
        <InfoHintIcon
          title={titleStr}
          description={tooltip}
          resettable={defaultValue !== undefined}
        />
      )}
    </div>
  );
};

/* ============================================================================
 * 10. SEGMENTED CONTROL (Contenedor plano 26px, subrayado acento contenido 2px)
 * ============================================================================ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  tooltip?: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  defaultValue?: T;
  label?: string;
  tooltip?: string;
  layout?: 'stacked' | 'inline';
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  defaultValue,
  label,
  tooltip,
  layout = 'stacked',
  disabled = false,
  className = '',
}: SegmentedControlProps<T>) {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const isModified = defaultValue !== undefined && value !== defaultValue;

  const resetToDefault = () => {
    if (disabled || defaultValue === undefined) return;
    if (value !== defaultValue) onChange(defaultValue);
    gameAudio.playCrispClick();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled || defaultValue === undefined) return;
    const defLabel =
      options.find((o) => o.value === defaultValue)?.label ?? defaultValue;
    ctx?.openContextMenu(e, {
      title: label,
      defaultDisplay: defLabel,
      isDefault: !isModified,
      onReset: resetToDefault,
    });
  };

  const bar = (
    <div
      role="radiogroup"
      aria-label={label ?? t('controls.segmentedFallback')}
      onContextMenu={handleContextMenu}
      className="h-[26px] w-full flex items-stretch gap-[2px] p-[2px] rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)]">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => !disabled && onChange(opt.value)}
            onMouseEnter={
              opt.tooltip
                ? (e) =>
                    ctx?.showTooltip(e.currentTarget, {
                      title: opt.label,
                      description: opt.tooltip,
                      resettable: defaultValue !== undefined,
                    })
                : undefined
            }
            onMouseLeave={opt.tooltip ? () => ctx?.hideTooltip() : undefined}
            className={`flex-1 min-w-0 px-1.5 rounded-[2px] text-[11px] leading-none truncate transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              active
                ? 'bg-[var(--bg-control)] text-[var(--text-primary)] font-semibold border-b-2 border-[var(--accent)]'
                : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel)] font-medium border-b-2 border-transparent'
            }`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  if (!label) {
    return <div className={className}>{bar}</div>;
  }

  const labelEl = (
    <div
      onDoubleClick={resetToDefault}
      onContextMenu={handleContextMenu}
      onMouseEnter={
        tooltip
          ? (e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: label,
                description: tooltip,
                resettable: defaultValue !== undefined,
              })
          : undefined
      }
      onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
      className="inline-flex items-center gap-1 min-w-0 select-none">
      <span className="text-[12px] text-[var(--text-secondary)] truncate">{label}</span>
      {isModified && (
        <span
          aria-hidden="true"
          className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
        />
      )}
      {tooltip && (
        <InfoHintIcon
          title={label}
          description={tooltip}
          resettable={defaultValue !== undefined}
        />
      )}
    </div>
  );

  if (layout === 'inline') {
    return (
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <div className="shrink-0">{labelEl}</div>
        <div className="flex-1 min-w-0">{bar}</div>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      {labelEl}
      {bar}
    </div>
  );
}

/* ============================================================================
 * 11. COLOR CONTROL (Swatch 20x20 + campo #HEX editable + cuentagotas opcional)
 * ============================================================================ */

function normalizeHex6(raw: string, fallback = '#FFFFFF'): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export interface ColorControlProps {
  /** Hex string (#RRGGBB) or null if unset */
  value: string | null;
  defaultValue?: string;
  label?: string;
  tooltip?: string;
  placeholder?: string;
  onChange: (hex: string) => void;
  /** Optional canvas eyedropper button */
  showEyedropper?: boolean;
  eyedropperActive?: boolean;
  onToggleEyedropper?: () => void;
  /** Optional trailing compact action button (e.g., Detectar bordes) */
  trailingAction?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const ColorControl: React.FC<ColorControlProps> = ({
  value,
  defaultValue,
  label,
  tooltip,
  placeholder = '#FFFFFF',
  onChange,
  showEyedropper = false,
  eyedropperActive = false,
  onToggleEyedropper,
  trailingAction,
  disabled = false,
  className = '',
}) => {
  const {t} = useI18n();
  const ctx = useInspectorInteraction();
  const normalized = value ? normalizeHex6(value, placeholder) : null;
  const pickerHex = normalized ?? placeholder;
  const [draft, setDraft] = useState(normalized ?? '');

  useEffect(() => {
    setDraft(normalized ?? '');
  }, [normalized]);

  const isModified =
    defaultValue !== undefined &&
    normalized !== null &&
    normalized.toUpperCase() !== normalizeHex6(defaultValue).toUpperCase();

  const commitDraft = () => {
    const cleaned = draft.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned) || /^[0-9a-fA-F]{3}$/.test(cleaned)) {
      const next = normalizeHex6(cleaned, pickerHex);
      setDraft(next);
      onChange(next);
    } else {
      setDraft(normalized ?? '');
    }
  };

  const resetToDefault = () => {
    if (disabled || !defaultValue) return;
    const next = normalizeHex6(defaultValue);
    setDraft(next);
    onChange(next);
    gameAudio.playCrispClick();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    ctx?.openContextMenu(e, {
      title: label ?? t('controls.color'),
      defaultDisplay: defaultValue ? normalizeHex6(defaultValue) : undefined,
      isDefault: defaultValue === undefined ? true : !isModified,
      onReset: defaultValue ? resetToDefault : undefined,
      copyValue: normalized ?? undefined,
    });
  };

  return (
    <div onContextMenu={handleContextMenu} className={`space-y-1 ${className}`}>
      {label && (
        <div
          onDoubleClick={resetToDefault}
          onMouseEnter={
            tooltip
              ? (e) =>
                  ctx?.showTooltip(e.currentTarget, {
                    title: label,
                    description: tooltip,
                    resettable: Boolean(defaultValue),
                  })
              : undefined
          }
          onMouseLeave={tooltip ? () => ctx?.hideTooltip() : undefined}
          className="inline-flex items-center gap-1 min-w-0 select-none">
          <span className="text-[12px] text-[var(--text-secondary)] truncate">{label}</span>
          {isModified && (
            <span
              aria-hidden="true"
              className="w-[4px] h-[4px] rounded-full bg-[var(--accent)] shrink-0"
            />
          )}
          {tooltip && (
            <InfoHintIcon
              title={label}
              description={tooltip}
              resettable={Boolean(defaultValue)}
            />
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <div className="h-[26px] flex-1 min-w-0 flex items-center gap-1.5 pl-[3px] pr-1.5 rounded-[3px] bg-[var(--bg-input)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus-within:border-[var(--accent)] transition-colors">
          <label
            data-studio-tip={
              normalized
                ? t('controls.colorSwatchTitle', {hex: normalized})
                : t('controls.pickColor')
            }
            className="relative w-[20px] h-[20px] rounded-[3px] border border-[var(--border-strong)] cursor-pointer overflow-hidden shrink-0"
            style={{
              background: normalized
                ? normalized
                : `repeating-conic-gradient(${TOKENS.canvasCheckerDarkA} 0% 25%, ${TOKENS.canvasCheckerDarkB} 0% 50%) 50% / 8px 8px`,
            }}>
            <input
              type="color"
              value={pickerHex}
              disabled={disabled}
              aria-label={
                label
                  ? t('controls.colorPickerAria', {label})
                  : t('controls.colorPickerDefaultAria')
              }
              onChange={(e) => {
                const next = normalizeHex6(e.target.value, pickerHex);
                setDraft(next);
                onChange(next);
              }}
              className="opacity-0 w-full h-full cursor-pointer"
            />
          </label>

          <input
            type="text"
            value={draft}
            maxLength={7}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={
              label
                ? t('controls.hexCodeAria', {label})
                : t('controls.hexCodeDefaultAria')
            }
            onChange={(e) => {
              const val = e.target.value;
              setDraft(val);
              const cleaned = val.trim().replace(/^#/, '');
              if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
                onChange(`#${cleaned.toUpperCase()}`);
              }
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft();
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setDraft(normalized ?? '');
                e.currentTarget.blur();
              }
            }}
            className="flex-1 min-w-0 h-full bg-transparent font-mono uppercase tabular-nums text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        {showEyedropper && onToggleEyedropper && (
          <button
            type="button"
            disabled={disabled}
            onClick={onToggleEyedropper}
            onMouseEnter={(e) =>
              ctx?.showTooltip(e.currentTarget, {
                title: t('controls.pickOnCanvas'),
                description: eyedropperActive
                  ? t('controls.pickOnCanvasActiveDesc')
                  : t('controls.pickOnCanvasIdleDesc'),
              })
            }
            onMouseLeave={() => ctx?.hideTooltip()}
            aria-pressed={eyedropperActive}
            aria-label={t('controls.pickOnCanvasAria')}
            className={`w-[26px] h-[26px] rounded-[3px] border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              eyedropperActive
                ? 'bg-[var(--semantic-warn-muted)] border-[var(--semantic-warn)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}>
            <ToolIconEyedropper size={14} />
          </button>
        )}

        {trailingAction}
      </div>
    </div>
  );
};

export function rgbaToHexOrNull(rgba: RGBA | null): string | null {
  return rgba ? rgbaToHex(rgba[0], rgba[1], rgba[2]) : null;
}

export function hexToOpaqueRgba(hex: string): RGBA {
  return hexToRgba(normalizeHex6(hex), 255);
}
