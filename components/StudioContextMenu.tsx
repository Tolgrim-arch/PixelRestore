import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {getStudioFrameRect, TOKENS} from '../styles/tokens';
import {UiIconCheck} from './ToolIcons';

/**
 * PixelRestore — Unified DRY Desktop Floating Context Menu.
 * - Portaled to document.body at fixed coordinates
 * - Auto-clamped inside viewport bounds after measuring true size
 * - Full keyboard navigation (↑ / ↓ / Home / End / Enter / Esc)
 * - Opaque --bg-panel surface, 1px --border-subtle, --shadow-floating
 */

export interface ContextMenuSeparator {
  type: 'separator';
  id: string;
}

export interface ContextMenuActionItem {
  type?: 'item';
  id: string;
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  swatchHex?: string;
  danger?: boolean;
  onSelect: () => void;
}

export type ContextMenuItem = ContextMenuSeparator | ContextMenuActionItem;

export interface StudioContextMenuProps {
  x: number;
  y: number;
  ariaLabel: string;
  items: readonly ContextMenuItem[];
  onClose: () => void;
}

function isActionItem(item: ContextMenuItem): item is ContextMenuActionItem {
  return item.type !== 'separator';
}

function isSelectable(item: ContextMenuItem): item is ContextMenuActionItem {
  return isActionItem(item) && !item.disabled;
}

export const StudioContextMenu: React.FC<StudioContextMenuProps> = ({
  x,
  y,
  ariaLabel,
  items,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{left: number; top: number}>({left: x, top: y});
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    items.findIndex(isSelectable),
  );

  // Measure and clamp strictly inside the 16:9 studio frame bounds
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const frame = getStudioFrameRect();
    const pad = 6;
    const clampedLeft = Math.max(
      frame.left + pad,
      Math.min(frame.right - rect.width - pad, x),
    );
    const clampedTop = Math.max(
      frame.top + pad,
      Math.min(frame.bottom - rect.height - pad, y),
    );
    setPos({left: Math.round(clampedLeft), top: Math.round(clampedTop)});
  }, [x, y, items.length]);

  const move = useCallback(
    (delta: 1 | -1) => {
      const selectable = items
        .map((item, idx) => (isSelectable(item) ? idx : -1))
        .filter((i) => i >= 0);
      if (selectable.length === 0) return;
      const curPos = selectable.indexOf(activeIndex);
      if (curPos === -1) {
        setActiveIndex(
          delta === 1 ? selectable[0] : selectable[selectable.length - 1],
        );
      } else {
        setActiveIndex(
          selectable[(curPos + delta + selectable.length) % selectable.length],
        );
      }
    },
    [items, activeIndex],
  );

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        move(1);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        move(-1);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        const first = items.findIndex(isSelectable);
        if (first >= 0) setActiveIndex(first);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        for (let i = items.length - 1; i >= 0; i--) {
          if (isSelectable(items[i])) {
            setActiveIndex(i);
            break;
          }
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        const cur = items[activeIndex];
        if (cur && isSelectable(cur)) {
          onClose();
          cur.onSelect();
        }
      }
    };
    const onDismiss = () => onClose();

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onDismiss);
    window.addEventListener('resize', onDismiss);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onDismiss);
      window.removeEventListener('resize', onDismiss);
    };
  }, [items, activeIndex, move, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        maxHeight: 'calc(100dvh - 12px)',
        boxShadow: TOKENS.shadowFloating,
        zIndex: 95,
      }}
      className="min-w-[236px] max-w-[310px] overflow-y-auto rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-1 select-none">
      {items.map((item, idx) => {
        if (!isActionItem(item)) {
          return (
            <div
              key={item.id}
              role="separator"
              className="pr-divider-h my-1 mx-1"
            />
          );
        }

        const isDisabled = Boolean(item.disabled);
        const isHighlighted = !isDisabled && idx === activeIndex;

        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={isDisabled}
            aria-disabled={isDisabled ? 'true' : undefined}
            title={isDisabled ? item.disabledReason : undefined}
            onMouseEnter={() => {
              if (!isDisabled) setActiveIndex(idx);
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isDisabled) return;
              onClose();
              item.onSelect();
            }}
            className={`pr-menu-item ${
              isHighlighted ? 'pr-menu-item-highlighted' : ''
            }`}>
            <span className="inline-flex items-center gap-2 min-w-0">
              {item.swatchHex ? (
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-[2px] border border-[var(--border-strong)] shrink-0"
                  style={{backgroundColor: item.swatchHex}}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`w-3.5 inline-flex items-center justify-center shrink-0 ${
                    item.checked
                      ? isDisabled
                        ? 'text-[var(--text-muted)]'
                        : 'text-[var(--accent)]'
                      : 'opacity-0'
                  }`}>
                  <UiIconCheck size={12} />
                </span>
              )}
              <span
                className="truncate"
                style={
                  item.danger && !isDisabled
                    ? {color: TOKENS.semanticError}
                    : undefined
                }>
                {item.label}
              </span>
            </span>

            {item.shortcut && (
              <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0 ml-3">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>,
    document.body,
  );
};
