import {Locale, translate, TranslationKey} from '../i18n';
import {getPlatformAdapter} from '../platform/platformAdapter';

/**
 * PixelRestore — Centralized Command Registry & Configurable Keybinding Engine.
 * Single source of truth for MenuBar, Quick Actions, Context Menus,
 * Keyboard Shortcuts, and the Ctrl+K Command Palette (DRY — zero duplicated logic).
 */

export type CommandCategory =
  | 'file'
  | 'edit'
  | 'image'
  | 'restoration'
  | 'view'
  | 'workspaces'
  | 'tools'
  | 'window'
  | 'help';

export const COMMAND_CATEGORY_ORDER: readonly CommandCategory[] = [
  'file',
  'edit',
  'image',
  'restoration',
  'view',
  'workspaces',
  'tools',
  'window',
  'help',
] as const;

const COMMAND_CATEGORY_KEY: Record<CommandCategory, TranslationKey> = {
  file: 'command.cat.file',
  edit: 'command.cat.edit',
  image: 'command.cat.image',
  restoration: 'command.cat.restoration',
  view: 'command.cat.view',
  workspaces: 'command.cat.workspaces',
  tools: 'command.cat.tools',
  window: 'command.cat.window',
  help: 'command.cat.help',
};

export function getCommandCategoryLabel(
  category: CommandCategory,
  locale?: Locale,
): string {
  return translate(COMMAND_CATEGORY_KEY[category], undefined, locale);
}

export interface StudioCommand {
  id: string;
  label: string;
  category: CommandCategory;
  keywords?: string[];
  defaultShortcut?: string;
  allowInInput?: boolean;
  isEnabled?: () => boolean;
  disabledReason?: string | (() => string | undefined);
  isChecked?: () => boolean;
  execute: () => void | Promise<void>;
}

const SHORTCUT_OVERRIDES_KEY = 'pixelrestore_shortcuts_v1';
const RECENT_COMMANDS_KEY = 'pixelrestore_recent_commands_v1';
const MAX_RECENT_COMMANDS = 8;

/**
 * Browser-reserved shortcuts that should warn inside the shortcut recorder
 * and must NEVER call preventDefault() unless deliberately overridden as a
 * registered editor command.
 */
export const BROWSER_RESERVED_SHORTCUTS = new Set<string>([
  'Ctrl+T',
  'Ctrl+N',
  'Ctrl+Shift+N',
  'Ctrl+Shift+T',
  'Ctrl+Tab',
  'Ctrl+L',
  'Ctrl+R',
  'F5',
  'F12',
  'Ctrl+Shift+I',
  'Alt+F4',
]);

/**
 * Deliberate registered editor shortcuts that may safely preventDefault()
 * on browser defaults when matched.
 */
export const REGISTERED_EDITOR_COMBOS = new Set<string>([
  'Ctrl+S',
  'Ctrl+Shift+S',
  'Ctrl+O',
  'Ctrl+Shift+O',
  'Ctrl+E',
  'Ctrl+Shift+E',
  'Ctrl+K',
  'Ctrl+Z',
  'Ctrl+Shift+Z',
  'Ctrl+Y',
  'Ctrl+0',
  'Ctrl+1',
  'Ctrl+,',
  'Ctrl+W',
  'Ctrl+X',
  'Ctrl+C',
  'Ctrl+V',
]);

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/**
 * Detects whether keyboard focus is inside a text-entry control.
 */
export function isTextInputFocused(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.closest?.('input, textarea, select, [contenteditable="true"]'));
}

/**
 * Smart Tab guard: Clean Canvas Mode via plain Tab ONLY triggers when focus
 * is on document.body or the canvas stage, preserving native keyboard Tab navigation
 * across all dialogs, panels, menus, and buttons.
 */
export function isFocusOnBodyOrCanvas(): boolean {
  if (typeof document === 'undefined') return true;
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body || active === document.documentElement) {
    return true;
  }
  if (active.tagName === 'CANVAS') return true;
  if (active.getAttribute('data-canvas-stage') === 'true') return true;
  return false;
}

function normalizeKeyToken(rawKey: string, code?: string): string | null {
  if (!rawKey) return null;
  if (
    rawKey === 'Control' ||
    rawKey === 'Shift' ||
    rawKey === 'Alt' ||
    rawKey === 'Meta' ||
    rawKey === 'OS' ||
    rawKey === 'Dead' ||
    rawKey === 'Process' ||
    rawKey === 'Unidentified'
  ) {
    return null;
  }

  // Handle Alt+Digit cleanly across keyboard layouts using e.code
  if (code && /^Digit([0-9])$/.test(code)) {
    return code.slice(5);
  }
  if (code && /^Key([A-Z])$/.test(code)) {
    return code.slice(3);
  }

  switch (rawKey) {
    case ' ':
    case 'Spacebar':
    case 'Space':
      return 'Space';
    case 'Esc':
    case 'Escape':
      return 'Escape';
    case 'Del':
    case 'Delete':
      return 'Delete';
    case 'Backspace':
      return 'Backspace';
    case 'Enter':
    case 'Return':
      return 'Enter';
    case 'Tab':
      return 'Tab';
    case 'Home':
      return 'Home';
    case 'End':
      return 'End';
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
      return rawKey;
    case '=':
      return '+';
    default:
      break;
  }

  if (/^F([1-9]|1[0-2])$/i.test(rawKey)) {
    return rawKey.toUpperCase();
  }
  if (rawKey.length === 1) {
    return rawKey.toUpperCase();
  }
  return rawKey;
}

/**
 * Normalizes any shortcut specification into canonical form, e.g. 'Ctrl+Shift+S', 'Alt+1', 'B'.
 */
export function normalizeShortcut(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed === '+') return '+';

  const tokens = trimmed.split('+').map((t) => t.trim()).filter(Boolean);
  // Handle trailing '+' like 'Ctrl++'
  if (trimmed.endsWith('++')) {
    tokens.push('+');
  }

  let ctrl = false;
  let shift = false;
  let alt = false;
  let mainKey = '';

  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (low === 'ctrl' || low === 'control' || low === 'cmd' || low === 'meta' || low === 'mod') {
      ctrl = true;
    } else if (low === 'shift') {
      shift = true;
    } else if (low === 'alt' || low === 'option') {
      alt = true;
    } else {
      mainKey = normalizeKeyToken(tok) ?? tok;
    }
  }

  if (!mainKey) return '';
  const parts: string[] = [];
  if (ctrl) parts.push('Ctrl');
  if (shift) parts.push('Shift');
  if (alt) parts.push('Alt');
  parts.push(mainKey);
  return parts.join('+');
}

/**
 * Converts a browser KeyboardEvent into a normalized canonical shortcut string.
 * Returns null if only modifier keys were pressed.
 */
export function eventToShortcutString(e: KeyboardEvent): string | null {
  // Preserve punctuation keys like '?', "'", ',', '+', '-' without forcing Shift prefix when symbol itself requires Shift
  const isPunctSymbol =
    e.key === '?' || e.key === "'" || e.key === ',' || e.key === '+' || e.key === '-';

  let mainKey: string | null = null;
  if (isPunctSymbol) {
    mainKey = e.key;
  } else if (e.key === '=' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    mainKey = '+';
  } else {
    mainKey = normalizeKeyToken(
      e.key,
      e.altKey && !e.ctrlKey && !e.metaKey ? e.code : undefined,
    );
  }
  if (!mainKey) return null;

  const ctrl = e.ctrlKey || e.metaKey;
  const alt = e.altKey;
  // Don't double-prefix Shift for '?' or '+' when no Ctrl/Alt is held
  const shift = e.shiftKey && !(isPunctSymbol && !ctrl && !alt);

  const parts: string[] = [];
  if (ctrl) parts.push('Ctrl');
  if (shift) parts.push('Shift');
  if (alt) parts.push('Alt');
  parts.push(mainKey);
  return parts.join('+');
}

/**
 * Formats a canonical shortcut string for display in menus, tooltips, and the Command Palette.
 */
export function formatShortcutDisplay(
  shortcut?: string,
  locale?: Locale,
): string {
  if (!shortcut) return '';
  const canonical = normalizeShortcut(shortcut);
  if (!canonical) return '';
  const mac = isMacPlatform();

  const mapToken = (tok: string): string => {
    switch (tok) {
      case 'Ctrl':
        return mac ? '⌘' : 'Ctrl';
      case 'Shift':
        return mac ? '⇧' : 'Shift';
      case 'Alt':
        return mac ? '⌥' : 'Alt';
      case 'Delete':
        return translate('shortcut.delete', undefined, locale);
      case 'Space':
        return translate('shortcut.space', undefined, locale);
      case 'Escape':
        return 'Esc';
      default:
        return tok;
    }
  };

  const parts = canonical === '+' ? ['+'] : canonical.split('+');
  return parts.map(mapToken).join(mac ? '' : '+');
}

export function isBrowserReservedShortcut(shortcut: string): boolean {
  const norm = normalizeShortcut(shortcut);
  return BROWSER_RESERVED_SHORTCUTS.has(norm);
}

export function isSingleKeyShortcut(shortcut: string): boolean {
  const norm = normalizeShortcut(shortcut);
  if (!norm) return false;
  return (
    !norm.startsWith('Ctrl+') &&
    !norm.startsWith('Alt+') &&
    !norm.startsWith('Shift+')
  );
}

export function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Accent-insensitive, case-insensitive fuzzy + substring matcher for Command Palette.
 */
export function scoreCommandMatch(
  cmd: StudioCommand,
  rawQuery: string,
  locale?: Locale,
): number {
  const q = stripAccents(rawQuery.trim());
  if (!q) return 1;

  const label = stripAccents(cmd.label);
  const category = stripAccents(getCommandCategoryLabel(cmd.category, locale));
  const keywords = (cmd.keywords ?? []).map(stripAccents);
  const tokens = q.split(/\s+/).filter(Boolean);

  let totalScore = 0;
  for (const tok of tokens) {
    let bestTok = 0;
    if (label === tok) {
      bestTok = 120;
    } else if (label.startsWith(tok)) {
      bestTok = 95;
    } else if (label.includes(` ${tok}`)) {
      bestTok = 82;
    } else if (label.includes(tok)) {
      bestTok = 68;
    } else if (category.startsWith(tok)) {
      bestTok = 54;
    } else if (keywords.some((kw) => kw === tok)) {
      bestTok = 62;
    } else if (keywords.some((kw) => kw.includes(tok))) {
      bestTok = 48;
    } else if (category.includes(tok)) {
      bestTok = 38;
    } else {
      // Ordered subsequence fuzzy match against label + keywords
      const haystack = `${label} ${category} ${keywords.join(' ')}`;
      let hi = 0;
      let matched = 0;
      for (let ti = 0; ti < tok.length; ti++) {
        const idx = haystack.indexOf(tok[ti], hi);
        if (idx === -1) break;
        matched++;
        hi = idx + 1;
      }
      if (matched === tok.length) {
        bestTok = 22;
      }
    }
    if (bestTok === 0) return 0;
    totalScore += bestTok;
  }

  return totalScore;
}

export function loadShortcutOverrides(): Record<string, string> {
  try {
    const raw = getPlatformAdapter().storage.getItem(SHORTCUT_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string') {
        out[k] = v === '' ? '' : normalizeShortcut(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveShortcutOverrides(overrides: Record<string, string>): void {
  try {
    getPlatformAdapter().storage.setItem(
      SHORTCUT_OVERRIDES_KEY,
      JSON.stringify(overrides),
    );
  } catch {
    // Ignore persistence errors
  }
}

export function loadRecentCommandIds(): string[] {
  try {
    const raw = getPlatformAdapter().storage.getItem(RECENT_COMMANDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string')
      .slice(0, MAX_RECENT_COMMANDS);
  } catch {
    return [];
  }
}

export function saveRecentCommandIds(ids: string[]): void {
  try {
    getPlatformAdapter().storage.setItem(
      RECENT_COMMANDS_KEY,
      JSON.stringify(ids.slice(0, MAX_RECENT_COMMANDS)),
    );
  } catch {
    // Ignore persistence errors
  }
}

export function getEffectiveCommandShortcut(
  cmd: StudioCommand,
  overrides: Record<string, string>,
): string {
  if (Object.prototype.hasOwnProperty.call(overrides, cmd.id)) {
    return overrides[cmd.id];
  }
  return cmd.defaultShortcut ? normalizeShortcut(cmd.defaultShortcut) : '';
}

export function resolveCommandDisabledReason(
  cmd: StudioCommand,
): string | undefined {
  if (!cmd.disabledReason) return undefined;
  return typeof cmd.disabledReason === 'function'
    ? cmd.disabledReason()
    : cmd.disabledReason;
}

export function isCommandEnabled(cmd: StudioCommand): boolean {
  return cmd.isEnabled ? Boolean(cmd.isEnabled()) : true;
}

export function findShortcutConflict(
  commands: readonly StudioCommand[],
  overrides: Record<string, string>,
  shortcut: string,
  excludeCommandId: string,
): StudioCommand | null {
  const norm = normalizeShortcut(shortcut);
  if (!norm) return null;
  for (const cmd of commands) {
    if (cmd.id === excludeCommandId) continue;
    const eff = getEffectiveCommandShortcut(cmd, overrides);
    if (eff && eff === norm) {
      return cmd;
    }
  }
  return null;
}

export function matchCommandForKeyEvent(
  e: KeyboardEvent,
  commands: readonly StudioCommand[],
  overrides: Record<string, string>,
): StudioCommand | null {
  const combo = eventToShortcutString(e);
  if (!combo) return null;

  const inputFocused = isTextInputFocused(e.target);

  for (const cmd of commands) {
    const eff = getEffectiveCommandShortcut(cmd, overrides);
    if (!eff || eff !== combo) continue;

    // Never fire single-key or non-allowInInput shortcuts while typing in text fields
    if (inputFocused && !cmd.allowInInput) {
      continue;
    }

    // Smart Tab guard: allow native Tab focus cycling everywhere except body / canvas stage
    if (eff === 'Tab' && !isFocusOnBodyOrCanvas()) {
      continue;
    }

    return cmd;
  }

  return null;
}
