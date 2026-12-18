import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {
  COMMAND_CATEGORY_ORDER,
  CommandCategory,
  eventToShortcutString,
  findShortcutConflict,
  formatShortcutDisplay,
  getCommandCategoryLabel,
  getEffectiveCommandShortcut,
  isBrowserReservedShortcut,
  stripAccents,
  StudioCommand,
} from '../commands/commandRegistry';
import {createBuffer} from '../engine/color';
import {PROFILE_META} from '../engine/restoration';
import {BackdropMode, PixelBuffer, ProfileId} from '../engine/types';
import {Locale, translateProfileLabel, TranslationKey, useI18n} from '../i18n';
import {getPlatformAdapter} from '../platform/platformAdapter';
import {
  ACCENT_PRESETS,
  AccentPresetId,
  SURFACE_THEMES,
  SurfaceThemeId,
  TOKENS,
  UI_DENSITY_PRESETS,
  UiDensityId,
} from '../styles/tokens';
import {
  BACKDROP_OPTIONS,
  CHECKER_SIZE_OPTIONS,
  CheckerSize,
  getBackdropLabel,
  getCheckerSizeLabel,
  SegmentedControl,
  StudioSwitch,
} from './StudioUI';
import {
  UiIconAlert,
  UiIconClose,
  UiIconLock,
  UiIconReset,
  UiIconUnlock,
} from './ToolIcons';

/* ============================================================================
 * PERSISTENT STUDIO PREFERENCES (PlatformAdapter storage)
 * ============================================================================ */

const PREFERENCES_STORAGE_KEY = 'pixelrestore_preferences';

export interface StudioPreferences {
  // General
  showCropOnImport: boolean;
  confirmUnsavedClose: boolean;
  defaultProfile: ProfileId;
  autoPixelGrid: boolean;
  syncSideBySide: boolean;
  lockStudioAspectRatio: boolean;
  studioAspectRatio: StudioFrameRatio;
  // Appearance
  surfaceTheme: SurfaceThemeId;
  accentPreset: AccentPresetId;
  uiDensity: UiDensityId;
  defaultBackdrop: BackdropMode;
  checkerSize: CheckerSize;
  showTooltips: boolean;
}

export type StudioFrameRatio = keyof typeof STUDIO_FRAME_RATIOS;

export const STUDIO_FRAME_RATIOS = {
  '16:9': {width: 16, height: 9},
  '16:10': {width: 16, height: 10},
  '4:3': {width: 4, height: 3},
  '3:2': {width: 3, height: 2},
  '1:1': {width: 1, height: 1},
  '21:9': {width: 21, height: 9},
  '1280 × 720': {width: 1280, height: 720, fixed: true},
  '1280 × 960': {width: 1280, height: 960, fixed: true},
  '1600 × 900': {width: 1600, height: 900, fixed: true},
  '1920 × 1080': {width: 1920, height: 1080, fixed: true},
  '2560 × 1440': {width: 2560, height: 1440, fixed: true},
};

export const DEFAULT_PREFERENCES: StudioPreferences = {
  showCropOnImport: true,
  confirmUnsavedClose: true,
  defaultProfile: 'balanced',
  autoPixelGrid: false,
  syncSideBySide: true,
  lockStudioAspectRatio: false,
  studioAspectRatio: '16:9',
  surfaceTheme: 'standard',
  accentPreset: 'technicalBlue',
  uiDensity: 'standard',
  defaultBackdrop: 'checkerDark',
  checkerSize: 'medium',
  showTooltips: true,
};

export function loadStudioPreferences(): StudioPreferences {
  try {
    const raw = getPlatformAdapter().storage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return {...DEFAULT_PREFERENCES};
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return {
      showCropOnImport:
        typeof parsed.showCropOnImport === 'boolean'
          ? parsed.showCropOnImport
          : DEFAULT_PREFERENCES.showCropOnImport,
      confirmUnsavedClose:
        typeof parsed.confirmUnsavedClose === 'boolean'
          ? parsed.confirmUnsavedClose
          : DEFAULT_PREFERENCES.confirmUnsavedClose,
      defaultBackdrop:
        parsed.defaultBackdrop &&
        BACKDROP_OPTIONS.some((b) => b.id === parsed.defaultBackdrop)
          ? parsed.defaultBackdrop
          : DEFAULT_PREFERENCES.defaultBackdrop,
      defaultProfile:
        parsed.defaultProfile && parsed.defaultProfile in PROFILE_META
          ? parsed.defaultProfile
          : DEFAULT_PREFERENCES.defaultProfile,
      autoPixelGrid:
        typeof parsed.autoPixelGrid === 'boolean'
          ? parsed.autoPixelGrid
          : DEFAULT_PREFERENCES.autoPixelGrid,
      syncSideBySide:
        typeof parsed.syncSideBySide === 'boolean'
          ? parsed.syncSideBySide
          : DEFAULT_PREFERENCES.syncSideBySide,
      lockStudioAspectRatio:
        typeof parsed.lockStudioAspectRatio === 'boolean'
          ? parsed.lockStudioAspectRatio
          : DEFAULT_PREFERENCES.lockStudioAspectRatio,
      studioAspectRatio:
        typeof parsed.studioAspectRatio === 'string' &&
        Object.prototype.hasOwnProperty.call(
          STUDIO_FRAME_RATIOS,
          parsed.studioAspectRatio,
        )
          ? (parsed.studioAspectRatio as StudioFrameRatio)
          : DEFAULT_PREFERENCES.studioAspectRatio,
      surfaceTheme:
        parsed.surfaceTheme && parsed.surfaceTheme in SURFACE_THEMES
          ? parsed.surfaceTheme
          : DEFAULT_PREFERENCES.surfaceTheme,
      accentPreset:
        parsed.accentPreset && parsed.accentPreset in ACCENT_PRESETS
          ? parsed.accentPreset
          : DEFAULT_PREFERENCES.accentPreset,
      uiDensity:
        parsed.uiDensity && parsed.uiDensity in UI_DENSITY_PRESETS
          ? parsed.uiDensity
          : DEFAULT_PREFERENCES.uiDensity,
      checkerSize:
        parsed.checkerSize === 'small' ||
        parsed.checkerSize === 'medium' ||
        parsed.checkerSize === 'large'
          ? parsed.checkerSize
          : DEFAULT_PREFERENCES.checkerSize,
      showTooltips:
        typeof parsed.showTooltips === 'boolean'
          ? parsed.showTooltips
          : DEFAULT_PREFERENCES.showTooltips,
    };
  } catch {
    return {...DEFAULT_PREFERENCES};
  }
}

export function saveStudioPreferences(prefs: StudioPreferences): void {
  try {
    getPlatformAdapter().storage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(prefs),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/* ============================================================================
 * PURE LOSSLESS 1:1 RESIZE & ANCHORED CANVAS SIZE HELPERS (Zero engine/* edits)
 * ============================================================================ */

export type Anchor3x3 =
  | 'nw'
  | 'n'
  | 'ne'
  | 'w'
  | 'c'
  | 'e'
  | 'sw'
  | 's'
  | 'se';

export function resizeBufferNearest(
  buf: PixelBuffer,
  targetW: number,
  targetH: number,
): PixelBuffer {
  const nw = Math.max(1, Math.min(512, Math.round(targetW)));
  const nh = Math.max(1, Math.min(512, Math.round(targetH)));
  const out = createBuffer(nw, nh);
  const sw = buf.width;
  const sh = buf.height;

  for (let y = 0; y < nh; y++) {
    const sy = Math.min(sh - 1, Math.floor(((y + 0.5) * sh) / nh));
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(sw - 1, Math.floor(((x + 0.5) * sw) / nw));
      const si = (sy * sw + sx) * 4;
      const di = (y * nw + x) * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
    }
  }
  return out;
}

export function resizeCanvasWithAnchor(
  buf: PixelBuffer,
  targetW: number,
  targetH: number,
  anchor: Anchor3x3,
): PixelBuffer {
  const nw = Math.max(1, Math.min(512, Math.round(targetW)));
  const nh = Math.max(1, Math.min(512, Math.round(targetH)));
  const out = createBuffer(nw, nh);

  const col = anchor.includes('w') ? 0 : anchor.includes('e') ? 2 : 1;
  const row = anchor.includes('n') ? 0 : anchor.includes('s') ? 2 : 1;

  const dx =
    col === 0 ? 0 : col === 2 ? nw - buf.width : Math.floor((nw - buf.width) / 2);
  const dy =
    row === 0 ? 0 : row === 2 ? nh - buf.height : Math.floor((nh - buf.height) / 2);

  for (let sy = 0; sy < buf.height; sy++) {
    const ty = sy + dy;
    if (ty < 0 || ty >= nh) continue;
    for (let sx = 0; sx < buf.width; sx++) {
      const tx = sx + dx;
      if (tx < 0 || tx >= nw) continue;
      const si = (sy * buf.width + sx) * 4;
      const di = (ty * nw + tx) * 4;
      out.data[di] = buf.data[si];
      out.data[di + 1] = buf.data[si + 1];
      out.data[di + 2] = buf.data[si + 2];
      out.data[di + 3] = buf.data[si + 3];
    }
  }
  return out;
}

/* ============================================================================
 * SHARED DESKTOP DIALOG SHELL (Flat dark tokens, ARIA-complete, Esc-safe)
 * ============================================================================ */

const DesktopModalShell: React.FC<{
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  suspendEscape?: boolean;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  title,
  subtitle,
  maxWidthClass = 'max-w-[420px]',
  suspendEscape = false,
  onClose,
  footer,
  children,
}) => {
  const {t} = useI18n();
  const titleId = useId();
  const priorFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const active = document.activeElement;
    priorFocusRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    return () => {
      const prev = priorFocusRef.current;
      if (prev && prev.isConnected) prev.focus();
    };
  }, []);

  useEffect(() => {
    if (suspendEscape) return;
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
  }, [onClose, suspendEscape]);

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
      className="absolute inset-0 z-50 flex items-center justify-center p-3 overflow-y-auto touch-auto select-none">
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`pr-popover w-full ${maxWidthClass} max-h-[calc(100%-20px)] flex flex-col overflow-hidden`}>
        {/* Unified 36px Flat Dialog Header */}
        <div className="h-[36px] min-h-[36px] flex items-center justify-between gap-2 px-4 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id={titleId}
              className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {title}
            </h2>
            {subtitle && (
              <span className="font-mono text-[11px] text-[var(--text-muted)] truncate">
                {subtitle}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('dialog.closeAria')}
            className="pr-btn-ghost !w-[24px] !h-[24px] !p-0 shrink-0">
            <UiIconClose size={14} />
          </button>
        </div>

        {/* Scrollable Flat Body (16px padding) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 text-[12px] text-[var(--text-primary)]">
          {children}
        </div>

        {/* Unified 44px Flat Footer Row (28px buttons) */}
        {footer && (
          <div className="min-h-[44px] flex items-center justify-end gap-2 px-4 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 1. SAVE AS PROJECT MODAL (.pxr.json)
 * ============================================================================ */

export interface SaveAsModalProps {
  currentName: string;
  onConfirm: (fileName: string) => void;
  onClose: () => void;
}

export const SaveAsModal: React.FC<SaveAsModalProps> = ({
  currentName,
  onConfirm,
  onClose,
}) => {
  const {t} = useI18n();
  const initialBase = currentName
    .replace(/\.pxr\.json$/i, '')
    .replace(/\.[^.]+$/, '');
  const [name, setName] = useState(initialBase || 'pixelrestore_project');

  const cleanBase = name
    .trim()
    .replace(/\.pxr\.json$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_');
  const finalFile = `${cleanBase || 'pixelrestore_project'}.pxr.json`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanBase) return;
    onConfirm(finalFile);
  };

  return (
    <DesktopModalShell
      title={t('dialog.saveAs.title')}
      subtitle=".pxr.json"
      maxWidthClass="max-w-[380px]"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="pr-btn">
            {t('dialog.cancel')}
          </button>
          <button
            type="submit"
            form="pr-save-as-form"
            disabled={!cleanBase}
            className="pr-btn-primary">
            {t('dialog.saveAs.confirm')}
          </button>
        </>
      }>
      <form id="pr-save-as-form" onSubmit={submit} className="space-y-3">
        <div className="space-y-1">
          <label
            htmlFor="pr-save-as-input"
            className="text-[11px] font-medium text-[var(--text-secondary)] block">
            {t('dialog.saveAs.nameLabel')}
          </label>
          <input
            id="pr-save-as-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('export.filenamePlaceholder')}
            className="pr-input w-full font-mono"
          />
        </div>
        <div className="flex items-center justify-between py-2 border-y border-[var(--border-subtle)] text-[11px]">
          <span className="text-[var(--text-secondary)]">
            {t('dialog.saveAs.outputFile')}
          </span>
          <span className="font-mono text-[var(--text-primary)] truncate max-w-[220px]">
            {finalFile}
          </span>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
          {t('dialog.saveAs.desc')}
        </p>
      </form>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 2. TABBED PREFERENCES MODAL (General | Apariencia | Atajos de teclado — Ctrl+,)
 * ============================================================================ */

export type PreferencesTabId = 'general' | 'appearance' | 'shortcuts';

export interface PreferencesModalProps {
  preferences: StudioPreferences;
  onChange: (next: StudioPreferences) => void;
  onResetDefaults: () => void;
  onResetAppearance: () => void;
  commands: readonly StudioCommand[];
  shortcutOverrides: Record<string, string>;
  onSetShortcutOverride: (
    commandId: string,
    shortcut: string,
    reassignFromCommandId?: string,
  ) => void;
  onResetSingleShortcut: (commandId: string) => void;
  onResetAllShortcuts: () => void;
  initialTab?: PreferencesTabId;
  onClose: () => void;
}

interface PendingShortcutConflict {
  targetCommandId: string;
  shortcut: string;
  conflictCommand: StudioCommand;
}

const SURFACE_LABEL_KEY: Record<SurfaceThemeId, TranslationKey> = {
  standard: 'appearance.surface.standard',
  deep: 'appearance.surface.deep',
  light: 'appearance.surface.light',
};

const ACCENT_LABEL_KEY: Record<AccentPresetId, TranslationKey> = {
  technicalBlue: 'appearance.accent.technicalBlue',
  coolSteel: 'appearance.accent.coolSteel',
  soberSage: 'appearance.accent.soberSage',
  soberAmber: 'appearance.accent.soberAmber',
};

const DENSITY_LABEL_KEY: Record<UiDensityId, TranslationKey> = {
  standard: 'appearance.density.standard',
  compact: 'appearance.density.compact',
};

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  preferences,
  onChange,
  onResetDefaults,
  onResetAppearance,
  commands,
  shortcutOverrides,
  onSetShortcutOverride,
  onResetSingleShortcut,
  onResetAllShortcuts,
  initialTab,
  onClose,
}) => {
  const {locale, setLocale, t} = useI18n();
  const [activeTab, setActiveTab] = useState<PreferencesTabId>(
    initialTab ?? 'general',
  );
  const [shortcutFilter, setShortcutFilter] = useState('');
  const [recordingCommandId, setRecordingCommandId] = useState<string | null>(
    null,
  );
  const [browserReservedWarning, setBrowserReservedWarning] = useState<
    string | null
  >(null);
  const [conflictState, setConflictState] =
    useState<PendingShortcutConflict | null>(null);

  const update = (patch: Partial<StudioPreferences>) => {
    onChange({...preferences, ...patch});
  };

  // Capture key combination while recording a shortcut
  useEffect(() => {
    if (!recordingCommandId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (e.key === 'Escape') {
        setRecordingCommandId(null);
        setBrowserReservedWarning(null);
        setConflictState(null);
        return;
      }

      if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        onSetShortcutOverride(recordingCommandId, '');
        setRecordingCommandId(null);
        setBrowserReservedWarning(null);
        setConflictState(null);
        return;
      }

      const combo = eventToShortcutString(e);
      if (!combo) return;

      if (isBrowserReservedShortcut(combo)) {
        setBrowserReservedWarning(
          t('prefs.reservedWarning', {
            combo: formatShortcutDisplay(combo, locale),
          }),
        );
        return;
      }

      setBrowserReservedWarning(null);
      const conflict = findShortcutConflict(
        commands,
        shortcutOverrides,
        combo,
        recordingCommandId,
      );
      if (conflict) {
        setConflictState({
          targetCommandId: recordingCommandId,
          shortcut: combo,
          conflictCommand: conflict,
        });
        setRecordingCommandId(null);
        return;
      }

      onSetShortcutOverride(recordingCommandId, combo);
      setRecordingCommandId(null);
      setConflictState(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingCommandId, commands, shortcutOverrides, onSetShortcutOverride, locale, t]);

  const groupedCommands = useMemo(() => {
    const q = stripAccents(shortcutFilter.trim());
    const map = new Map<CommandCategory, StudioCommand[]>();
    for (const cat of COMMAND_CATEGORY_ORDER) {
      map.set(cat, []);
    }
    for (const cmd of commands) {
      if (q) {
        const eff = getEffectiveCommandShortcut(cmd, shortcutOverrides);
        const catLabel = getCommandCategoryLabel(cmd.category, locale);
        const haystack = stripAccents(
          `${cmd.label} ${catLabel} ${(cmd.keywords ?? []).join(' ')} ${eff}`,
        );
        if (!haystack.includes(q)) continue;
      }
      const list = map.get(cmd.category) ?? [];
      list.push(cmd);
      map.set(cmd.category, list);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [commands, shortcutOverrides, shortcutFilter, locale]);

  const hasAnyCustomShortcut = Object.keys(shortcutOverrides).length > 0;

  return (
    <DesktopModalShell
      title={t('prefs.title')}
      subtitle={t('prefs.subtitle')}
      maxWidthClass="max-w-[580px]"
      suspendEscape={recordingCommandId !== null}
      onClose={onClose}
      footer={
        <>
          {activeTab === 'general' && (
            <button
              type="button"
              onClick={onResetDefaults}
              className="pr-btn mr-auto">
              {t('prefs.resetAll')}
            </button>
          )}
          {activeTab === 'appearance' && (
            <button
              type="button"
              onClick={onResetAppearance}
              className="pr-btn mr-auto">
              {t('prefs.resetAppearance')}
            </button>
          )}
          {activeTab === 'shortcuts' && (
            <button
              type="button"
              disabled={!hasAnyCustomShortcut}
              onClick={() => {
                setRecordingCommandId(null);
                setConflictState(null);
                setBrowserReservedWarning(null);
                onResetAllShortcuts();
              }}
              className="pr-btn mr-auto">
              {t('prefs.resetAllShortcuts')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="pr-btn-primary">
            {t('dialog.accept')}
          </button>
        </>
      }>
      <div className="space-y-3">
        {/* 3-Tab Header */}
        <div
          role="tablist"
          aria-label={t('prefs.tabsAria')}
          className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[4px] bg-[var(--bg-base)] border border-[var(--border-subtle)]">
          {(
            [
              {id: 'general', label: t('prefs.tab.general')},
              {id: 'appearance', label: t('prefs.tab.appearance')},
              {id: 'shortcuts', label: t('prefs.tab.shortcuts')},
            ] as Array<{id: PreferencesTabId; label: string}>
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tabItem.id}
              onClick={() => {
                setRecordingCommandId(null);
                setBrowserReservedWarning(null);
                setConflictState(null);
                setActiveTab(tabItem.id);
              }}
              className={`pr-tab !h-[26px] ${
                activeTab === tabItem.id ? 'pr-tab-active' : ''
              }`}>
              {tabItem.label}
            </button>
          ))}
        </div>

        {/* TAB 1: GENERAL */}
        {activeTab === 'general' && (
          <div className="space-y-3">
            {/* Prominent Language / Idioma Control at Top of General Tab */}
            <div className="pb-2.5 border-b border-[var(--border-subtle)] space-y-2">
              <div className="pr-subtitle">{t('prefs.languageSection')}</div>
              <SegmentedControl<Locale>
                value={locale}
                defaultValue="en"
                options={[
                  {value: 'en', label: t('lang.english')},
                  {value: 'es', label: t('lang.spanish')},
                  {value: 'zh-CN', label: t('lang.chinese')},
                  {value: 'ja', label: t('lang.japanese')},
                  {value: 'ru', label: t('lang.russian')},
                  {value: 'ko', label: t('lang.korean')},
                  {value: 'de', label: t('lang.german')},
                ]}
                onChange={(nextLocale) => setLocale(nextLocale)}
              />
              <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                {t('prefs.languageHint')}
              </p>
            </div>

            <div className="pb-2.5 border-b border-[var(--border-subtle)] space-y-2.5">
              <div className="pr-subtitle">{t('prefs.importDocs')}</div>
              <StudioSwitch
                checked={preferences.showCropOnImport}
                onChange={(v) => update({showCropOnImport: v})}
                label={t('prefs.showCropOnImport')}
                className="w-full"
              />
              <StudioSwitch
                checked={preferences.confirmUnsavedClose}
                onChange={(v) => update({confirmUnsavedClose: v})}
                label={t('prefs.confirmUnsaved')}
                className="w-full"
              />
            </div>

            <div className="pb-2.5 border-b border-[var(--border-subtle)] space-y-2.5">
              <div className="pr-subtitle">{t('prefs.autoRestore')}</div>
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pref-default-profile"
                  className="text-[12px] text-[var(--text-primary)]">
                  {t('prefs.defaultProfile')}
                </label>
                <select
                  id="pref-default-profile"
                  value={preferences.defaultProfile}
                  onChange={(e) =>
                    update({defaultProfile: e.target.value as ProfileId})
                  }
                  className="pr-select !h-[26px] w-[196px]">
                  {(Object.keys(PROFILE_META) as ProfileId[]).map((pid) => (
                    <option key={pid} value={pid}>
                      {translateProfileLabel(pid, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="pr-subtitle">{t('prefs.canvasCompare')}</div>
              <StudioSwitch
                checked={preferences.autoPixelGrid}
                onChange={(v) => update({autoPixelGrid: v})}
                label={t('prefs.autoPixelGrid')}
                className="w-full"
              />
              <StudioSwitch
                checked={preferences.syncSideBySide}
                onChange={(v) => update({syncSideBySide: v})}
                label={t('prefs.syncSideBySide')}
                className="w-full"
              />
              <StudioSwitch
                checked={preferences.lockStudioAspectRatio}
                onChange={(v) => update({lockStudioAspectRatio: v})}
                label={t('prefs.lockStudioAspectRatio')}
                className="w-full"
              />
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pref-studio-aspect-ratio"
                  className="text-[12px] text-[var(--text-primary)]">
                  {t('prefs.studioAspectRatio')}
                </label>
                <select
                  id="pref-studio-aspect-ratio"
                  value={preferences.studioAspectRatio}
                  disabled={!preferences.lockStudioAspectRatio}
                  onChange={(e) =>
                    update({
                      studioAspectRatio: e.target.value as StudioFrameRatio,
                    })
                  }
                  className="pr-select !h-[26px] w-[132px] disabled:opacity-50">
                  {(Object.keys(STUDIO_FRAME_RATIOS) as StudioFrameRatio[]).map(
                    (ratio) => (
                      <option key={ratio} value={ratio}>
                        {ratio}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: APPEARANCE */}
        {activeTab === 'appearance' && (
          <div className="space-y-3">
            {/* Neutral Surface Theme */}
            <div className="space-y-1.5 pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="pr-subtitle">{t('prefs.surfaceTheme')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(Object.keys(SURFACE_THEMES) as SurfaceThemeId[]).map((tid) => {
                  const theme = SURFACE_THEMES[tid];
                  const active = preferences.surfaceTheme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => update({surfaceTheme: tid})}
                      className={`p-2 rounded-[3px] border text-left transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)]'
                          : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-4 h-3 rounded-[2px] border border-[var(--border-subtle)]"
                          style={{backgroundColor: theme.bgCanvas}}
                        />
                        <span
                          className="w-4 h-3 rounded-[2px] border border-[var(--border-subtle)]"
                          style={{backgroundColor: theme.bgBase}}
                        />
                        <span
                          className="w-4 h-3 rounded-[2px] border border-[var(--border-subtle)]"
                          style={{backgroundColor: theme.bgPanel}}
                        />
                        <span
                          className="w-4 h-3 rounded-[2px] border border-[var(--border-subtle)]"
                          style={{backgroundColor: theme.bgControl}}
                        />
                      </div>
                      <div className="text-[12px] font-medium text-[var(--text-primary)]">
                        {t(SURFACE_LABEL_KEY[tid])}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Restrained Technical Accent */}
            <div className="space-y-1.5 pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="pr-subtitle">{t('prefs.accentPreset')}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(ACCENT_PRESETS) as AccentPresetId[]).map((aid) => {
                  const acc = ACCENT_PRESETS[aid];
                  const active = preferences.accentPreset === aid;
                  return (
                    <button
                      key={aid}
                      type="button"
                      onClick={() => update({accentPreset: aid})}
                      className={`px-2 py-1.5 rounded-[3px] border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                        active
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)]'
                          : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}>
                      <span
                        className="w-3.5 h-3.5 rounded-[2px] border border-[var(--border-strong)] shrink-0"
                        style={{backgroundColor: acc.hex}}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                          {t(ACCENT_LABEL_KEY[aid])}
                        </div>
                        <div className="font-mono text-[9px] text-[var(--text-muted)]">
                          {acc.hex}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* UI Density + Transparency Backdrop + Checker Size */}
            <div className="space-y-2.5 pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] text-[var(--text-primary)]">
                  {t('prefs.uiDensity')}
                </span>
                <div className="pr-segment shrink-0">
                  {(Object.keys(UI_DENSITY_PRESETS) as UiDensityId[]).map(
                    (did) => (
                      <button
                        key={did}
                        type="button"
                        onClick={() => update({uiDensity: did})}
                        className={`pr-segment-item !px-3 ${
                          preferences.uiDensity === did
                            ? 'pr-segment-item-active'
                            : ''
                        }`}>
                        {t(DENSITY_LABEL_KEY[did])}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="pref-default-backdrop"
                  className="text-[12px] text-[var(--text-primary)]">
                  {t('prefs.defaultBackdrop')}
                </label>
                <select
                  id="pref-default-backdrop"
                  value={preferences.defaultBackdrop}
                  onChange={(e) =>
                    update({defaultBackdrop: e.target.value as BackdropMode})
                  }
                  className="pr-select !h-[26px] w-[186px]">
                  {BACKDROP_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {getBackdropLabel(opt.id, locale)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] text-[var(--text-primary)]">
                  {t('prefs.checkerSize')}
                </span>
                <div className="pr-segment shrink-0">
                  {CHECKER_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update({checkerSize: opt.id})}
                      className={`pr-segment-item !px-2.5 ${
                        preferences.checkerSize === opt.id
                          ? 'pr-segment-item-active'
                          : ''
                      }`}>
                      {getCheckerSizeLabel(opt.id, locale)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <StudioSwitch
              checked={preferences.showTooltips}
              onChange={(v) => update({showTooltips: v})}
              label={t('prefs.showTooltips')}
              className="w-full"
            />
          </div>
        )}

        {/* TAB 3: SHORTCUTS */}
        {activeTab === 'shortcuts' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={shortcutFilter}
                onChange={(e) => setShortcutFilter(e.target.value)}
                placeholder={t('prefs.filterShortcuts')}
                aria-label={t('prefs.filterShortcutsAria')}
                className="pr-input flex-1"
              />
              {shortcutFilter && (
                <button
                  type="button"
                  onClick={() => setShortcutFilter('')}
                  className="pr-btn pr-btn-sm shrink-0">
                  {t('prefs.clear')}
                </button>
              )}
            </div>

            <div className="text-[11px] text-[var(--text-secondary)]">
              {t('prefs.recordHintBefore')}
              <kbd className="px-1 rounded-[2px] bg-[var(--bg-control)] font-mono text-[10px]">
                Esc
              </kbd>
              {t('prefs.recordHintMid')}
              <kbd className="px-1 rounded-[2px] bg-[var(--bg-control)] font-mono text-[10px]">
                {t('prefs.recordHintBackspace')}
              </kbd>
              {t('prefs.recordHintAfter')}
            </div>

            {browserReservedWarning && (
              <div
                role="alert"
                style={{
                  borderColor: TOKENS.semanticWarn,
                  backgroundColor: TOKENS.semanticWarnMuted,
                }}
                className="px-2.5 py-2 rounded-[3px] border text-[11px] text-[var(--text-primary)] leading-snug">
                {browserReservedWarning}
              </div>
            )}

            {conflictState && (
              <div
                role="alert"
                style={{
                  borderColor: TOKENS.semanticWarn,
                  backgroundColor: TOKENS.semanticWarnMuted,
                }}
                className="px-2.5 py-2 rounded-[3px] border text-[11px] text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-2">
                <span className="leading-snug">
                  <strong className="font-mono">
                    {formatShortcutDisplay(conflictState.shortcut, locale)}
                  </strong>{' '}
                  {t('prefs.conflictMsg', {
                    label: conflictState.conflictCommand.label,
                  })}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConflictState(null)}
                    className="pr-btn pr-btn-sm !h-[22px]">
                    {t('dialog.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetShortcutOverride(
                        conflictState.targetCommandId,
                        conflictState.shortcut,
                        conflictState.conflictCommand.id,
                      );
                      setConflictState(null);
                    }}
                    className="pr-btn-primary pr-btn-sm !h-[22px]">
                    {t('prefs.reassignHere')}
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[300px] overflow-y-auto rounded-[4px] bg-[var(--bg-base)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]/60">
              {groupedCommands.length === 0 ? (
                <div className="py-4 px-3 text-left text-[11px] text-[var(--text-muted)]">
                  {t('prefs.noShortcutMatches', {query: shortcutFilter})}
                </div>
              ) : (
                groupedCommands.map(([category, list]) => (
                  <div key={category}>
                    <div className="px-2.5 py-1 bg-[var(--bg-panel)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] sticky top-0 z-10 border-b border-[var(--border-subtle)]">
                      {getCommandCategoryLabel(category, locale)}
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)]/40">
                      {list.map((cmd) => {
                        const eff = getEffectiveCommandShortcut(
                          cmd,
                          shortcutOverrides,
                        );
                        const isOverridden = Object.prototype.hasOwnProperty.call(
                          shortcutOverrides,
                          cmd.id,
                        );
                        const isRecording = recordingCommandId === cmd.id;
                        return (
                          <div
                            key={cmd.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                            <span className="text-[12px] text-[var(--text-primary)] truncate">
                              {cmd.label}
                            </span>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setBrowserReservedWarning(null);
                                  setConflictState(null);
                                  setRecordingCommandId((prev) =>
                                    prev === cmd.id ? null : cmd.id,
                                  );
                                }}
                                aria-label={t('prefs.configureShortcutAria', {
                                  label: cmd.label,
                                })}
                                className={`h-[22px] min-w-[78px] px-2 rounded-[3px] border font-mono text-[11px] transition-colors cursor-pointer ${
                                  isRecording
                                    ? 'bg-[var(--accent-muted)] border-[var(--accent)] text-[var(--text-primary)] font-semibold'
                                    : eff
                                      ? 'bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                                      : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                                }`}>
                                {isRecording
                                  ? t('prefs.pressCombo')
                                  : eff
                                    ? formatShortcutDisplay(eff, locale)
                                    : t('prefs.unassigned')}
                              </button>

                              {isOverridden && (
                                <button
                                  type="button"
                                  onClick={() => onResetSingleShortcut(cmd.id)}
                                  data-studio-tip={t('prefs.resetShortcutTip')}
                                  aria-label={t('prefs.resetShortcutAria', {
                                    label: cmd.label,
                                  })}
                                  className="pr-btn-ghost !w-[22px] !h-[22px] !p-0">
                                  <UiIconReset size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 3. RESIZE IMAGE MODAL (Nearest Neighbor vs Reconstruct from Original Grid)
 * ============================================================================ */

export type ResizeMethod = 'nearest' | 'reconstruct';

export interface ResizeImageModalProps {
  currentW: number;
  currentH: number;
  sourceW: number;
  sourceH: number;
  onApply: (targetW: number, targetH: number, method: ResizeMethod) => void;
  onClose: () => void;
}

export const ResizeImageModal: React.FC<ResizeImageModalProps> = ({
  currentW,
  currentH,
  sourceW,
  sourceH,
  onApply,
  onClose,
}) => {
  const {t} = useI18n();
  const [w, setW] = useState(currentW);
  const [h, setH] = useState(currentH);
  const [lockRatio, setLockRatio] = useState(true);
  const [method, setMethod] = useState<ResizeMethod>('nearest');

  const ratio = currentW / Math.max(1, currentH);

  const handleWChange = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    const clamped = Math.max(1, Math.min(512, Math.round(raw)));
    setW(clamped);
    if (lockRatio) {
      setH(Math.max(1, Math.min(512, Math.round(clamped / ratio))));
    }
  };

  const handleHChange = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    const clamped = Math.max(1, Math.min(512, Math.round(raw)));
    setH(clamped);
    if (lockRatio) {
      setW(Math.max(1, Math.min(512, Math.round(clamped * ratio))));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(w, h, method);
  };

  return (
    <DesktopModalShell
      title={t('dialog.resize.title')}
      subtitle={t('dialog.resize.subtitle', {w: currentW, h: currentH})}
      maxWidthClass="max-w-[400px]"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="pr-btn">
            {t('dialog.cancel')}
          </button>
          <button
            type="submit"
            form="pr-resize-form"
            disabled={w < 1 || h < 1}
            className="pr-btn-primary">
            {t('dialog.applyDims', {w, h})}
          </button>
        </>
      }>
      <form id="pr-resize-form" onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div>
            <label
              htmlFor="pr-resize-w"
              className="text-[11px] text-[var(--text-secondary)] block mb-1">
              {t('dialog.resize.widthLabel')}
            </label>
            <input
              id="pr-resize-w"
              type="number"
              min={1}
              max={512}
              value={w}
              autoFocus
              onChange={(e) => handleWChange(Number(e.target.value))}
              className="pr-input w-full font-mono tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => setLockRatio((v) => !v)}
            aria-pressed={lockRatio}
            aria-label={
              lockRatio
                ? t('controls.aspectLockedShort')
                : t('controls.aspectFreeShort')
            }
            data-studio-tip={
              lockRatio
                ? t('controls.aspectLockedShort')
                : t('controls.aspectFreeShort')
            }
            className={`pr-btn !w-[28px] !h-[26px] !p-0 ${
              lockRatio ? 'pr-btn-active' : ''
            }`}>
            {lockRatio ? <UiIconLock size={14} /> : <UiIconUnlock size={14} />}
          </button>

          <div>
            <label
              htmlFor="pr-resize-h"
              className="text-[11px] text-[var(--text-secondary)] block mb-1">
              {t('dialog.resize.heightLabel')}
            </label>
            <input
              id="pr-resize-h"
              type="number"
              min={1}
              max={512}
              value={h}
              onChange={(e) => handleHChange(Number(e.target.value))}
              className="pr-input w-full font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Quick Scale Multipliers */}
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[var(--text-secondary)] mr-1">
            {t('dialog.resize.scale')}
          </span>
          {[0.5, 1, 2, 3, 4].map((mult) => {
            const tw = Math.max(1, Math.min(512, Math.round(currentW * mult)));
            const th = Math.max(1, Math.min(512, Math.round(currentH * mult)));
            return (
              <button
                key={mult}
                type="button"
                onClick={() => {
                  setW(tw);
                  setH(th);
                }}
                className="pr-btn !h-[22px] !px-2 font-mono !text-[11px]">
                {mult}×
              </button>
            );
          })}
        </div>

        {/* Resampling Method */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            {t('dialog.resize.method')}
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setMethod('nearest')}
              className={`w-full text-left px-2.5 py-2 rounded-[3px] border transition-colors cursor-pointer ${
                method === 'nearest'
                  ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)]'
                  : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}>
              <div className="text-[12px] font-medium text-[var(--text-primary)]">
                {t('dialog.resize.nearestTitle')}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t('dialog.resize.nearestDesc')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMethod('reconstruct')}
              className={`w-full text-left px-2.5 py-2 rounded-[3px] border transition-colors cursor-pointer ${
                method === 'reconstruct'
                  ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)]'
                  : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}>
              <div className="text-[12px] font-medium text-[var(--text-primary)]">
                {t('dialog.resize.reconstructTitle')}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t('dialog.resize.reconstructDesc', {w: sourceW, h: sourceH})}
              </div>
            </button>
          </div>
        </div>
      </form>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 4. CANVAS SIZE MODAL (3×3 Anchor Selector + Trim / Center / Square / Pow2)
 * ============================================================================ */

const ANCHOR_CELLS: Array<{id: Anchor3x3; row: number; col: number; label: string}> = [
  {id: 'nw', row: 0, col: 0, label: 'Arriba izquierda'},
  {id: 'n', row: 0, col: 1, label: 'Arriba centro'},
  {id: 'ne', row: 0, col: 2, label: 'Arriba derecha'},
  {id: 'w', row: 1, col: 0, label: 'Centro izquierda'},
  {id: 'c', row: 1, col: 1, label: 'Centro'},
  {id: 'e', row: 1, col: 2, label: 'Centro derecha'},
  {id: 'sw', row: 2, col: 0, label: 'Abajo izquierda'},
  {id: 's', row: 2, col: 1, label: 'Abajo centro'},
  {id: 'se', row: 2, col: 2, label: 'Abajo derecha'},
];

function getAnchorArrow(
  cellRow: number,
  cellCol: number,
  selRow: number,
  selCol: number,
): string {
  const dr = cellRow - selRow;
  const dc = cellCol - selCol;
  if (dr === 0 && dc === 0) return '●';
  if (Math.abs(dr) > 1 || Math.abs(dc) > 1) return '';
  if (dr === -1 && dc === -1) return '↖';
  if (dr === -1 && dc === 0) return '↑';
  if (dr === -1 && dc === 1) return '↗';
  if (dr === 0 && dc === -1) return '←';
  if (dr === 0 && dc === 1) return '→';
  if (dr === 1 && dc === -1) return '↙';
  if (dr === 1 && dc === 0) return '↓';
  return '↘';
}

export interface CanvasSizeModalProps {
  currentW: number;
  currentH: number;
  onApply: (targetW: number, targetH: number, anchor: Anchor3x3) => void;
  onQuickPreset: (preset: 'trim' | 'center' | 'square' | 'pow2') => void;
  onClose: () => void;
}

const ANCHOR_LABEL_KEY: Record<Anchor3x3, TranslationKey> = {
  nw: 'anchor.nw',
  n: 'anchor.n',
  ne: 'anchor.ne',
  w: 'anchor.w',
  c: 'anchor.c',
  e: 'anchor.e',
  sw: 'anchor.sw',
  s: 'anchor.s',
  se: 'anchor.se',
};

export const CanvasSizeModal: React.FC<CanvasSizeModalProps> = ({
  currentW,
  currentH,
  onApply,
  onQuickPreset,
  onClose,
}) => {
  const {t} = useI18n();
  const [w, setW] = useState(currentW);
  const [h, setH] = useState(currentH);
  const [anchor, setAnchor] = useState<Anchor3x3>('c');

  const selectedCell =
    ANCHOR_CELLS.find((c) => c.id === anchor) ?? ANCHOR_CELLS[4];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(w, h, anchor);
  };

  return (
    <DesktopModalShell
      title={t('dialog.canvasSize.title')}
      subtitle={t('dialog.resize.subtitle', {w: currentW, h: currentH})}
      maxWidthClass="max-w-[410px]"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="pr-btn">
            {t('dialog.cancel')}
          </button>
          <button
            type="submit"
            form="pr-canvas-size-form"
            disabled={w < 1 || h < 1}
            className="pr-btn-primary">
            {t('dialog.applyDims', {w, h})}
          </button>
        </>
      }>
      <form id="pr-canvas-size-form" onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="pr-canvas-w"
              className="text-[11px] text-[var(--text-secondary)] block mb-1">
              {t('dialog.canvasSize.widthLabel')}
            </label>
            <input
              id="pr-canvas-w"
              type="number"
              min={1}
              max={512}
              value={w}
              autoFocus
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v))
                  setW(Math.max(1, Math.min(512, Math.round(v))));
              }}
              className="pr-input w-full font-mono tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="pr-canvas-h"
              className="text-[11px] text-[var(--text-secondary)] block mb-1">
              {t('dialog.canvasSize.heightLabel')}
            </label>
            <input
              id="pr-canvas-h"
              type="number"
              min={1}
              max={512}
              value={h}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v))
                  setH(Math.max(1, Math.min(512, Math.round(v))));
              }}
              className="pr-input w-full font-mono tabular-nums"
            />
          </div>
        </div>

        {/* 3x3 Anchor Alignment Selector */}
        <div className="flex items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <div className="space-y-1 flex-1">
            <div className="text-[11px] font-medium text-[var(--text-primary)]">
              {t('dialog.canvasSize.anchorTitle')}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t('dialog.canvasSize.position')}{' '}
              <strong className="text-[var(--text-primary)]">
                {t(ANCHOR_LABEL_KEY[selectedCell.id])}
              </strong>
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)]">
              Δ {w - currentW >= 0 ? `+${w - currentW}` : w - currentW}px X ·{' '}
              {h - currentH >= 0 ? `+${h - currentH}` : h - currentH}px Y
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={t('dialog.canvasSize.anchorAria')}
            className="grid grid-cols-3 gap-1 p-1 rounded-[4px] bg-[var(--bg-base)] border border-[var(--border-subtle)] shrink-0">
            {ANCHOR_CELLS.map((cell) => {
              const active = cell.id === anchor;
              const cellLabel = t(ANCHOR_LABEL_KEY[cell.id]);
              const symbol = getAnchorArrow(
                cell.row,
                cell.col,
                selectedCell.row,
                selectedCell.col,
              );
              return (
                <button
                  key={cell.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={cellLabel}
                  data-studio-tip={cellLabel}
                  onClick={() => setAnchor(cell.id)}
                  className={`w-[26px] h-[26px] rounded-[3px] border font-mono text-[11px] inline-flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)] font-bold'
                      : 'bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}>
                  {symbol}
                </button>
              );
            })}
          </div>
        </div>

        {/* One-Click Presets */}
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            {t('dialog.canvasSize.quickPresets')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onQuickPreset('trim')}
              className="pr-btn pr-btn-sm">
              {t('dialog.canvasSize.trim')}
            </button>
            <button
              type="button"
              onClick={() => onQuickPreset('center')}
              className="pr-btn pr-btn-sm">
              {t('dialog.canvasSize.center')}
            </button>
            <button
              type="button"
              onClick={() => onQuickPreset('square')}
              className="pr-btn pr-btn-sm">
              {t('dialog.canvasSize.square')}
            </button>
            <button
              type="button"
              onClick={() => onQuickPreset('pow2')}
              className="pr-btn pr-btn-sm">
              {t('dialog.canvasSize.pow2')}
            </button>
          </div>
        </div>
      </form>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 5. OFFLINE BUILT-IN DOCUMENTATION MODAL
 * ============================================================================ */

type DocTab = 'pipeline' | 'grid' | 'color' | 'sheet' | 'editor' | 'export';

const DOC_TAB_KEYS: Array<{id: DocTab; labelKey: TranslationKey}> = [
  {id: 'pipeline', labelKey: 'docs.tab.pipeline'},
  {id: 'grid', labelKey: 'docs.tab.grid'},
  {id: 'color', labelKey: 'docs.tab.color'},
  {id: 'sheet', labelKey: 'docs.tab.sheet'},
  {id: 'editor', labelKey: 'docs.tab.editor'},
  {id: 'export', labelKey: 'docs.tab.export'},
];

export const DocumentationModal: React.FC<{onClose: () => void}> = ({onClose}) => {
  const {t} = useI18n();
  const [tab, setTab] = useState<DocTab>('pipeline');

  return (
    <DesktopModalShell
      title={t('docs.title')}
      subtitle={t('docs.subtitle')}
      maxWidthClass="max-w-[540px]"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className="pr-btn-primary">
          {t('dialog.close')}
        </button>
      }>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1 pb-2 border-b border-[var(--border-subtle)]">
          {DOC_TAB_KEYS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`pr-btn !h-[24px] !px-2 !text-[11px] ${
                tab === item.id ? 'pr-btn-active' : ''
              }`}>
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        {tab === 'pipeline' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.pipeline.h')}
            </h3>
            <p>{t('docs.pipeline.p1')}</p>
            <p>
              {t('docs.pipeline.p2Before')}
              <kbd className="px-1 rounded-[2px] bg-[var(--bg-control)] font-mono text-[10px]">
                Ctrl+K
              </kbd>
              {t('docs.pipeline.p2Mid')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.pipeline.p2Strong')}
              </strong>
              .
            </p>
          </div>
        )}

        {tab === 'grid' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.grid.h')}
            </h3>
            <p>{t('docs.grid.p1')}</p>
            <p>
              {t('docs.grid.p2Before')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.grid.p2Strong')}
              </strong>
              {t('docs.grid.p2After')}
            </p>
          </div>
        )}

        {tab === 'color' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.color.h')}
            </h3>
            <p>
              {t('docs.color.p1Before')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.color.p1Strong')}
              </strong>
              {t('docs.color.p1After')}
            </p>
            <p>{t('docs.color.p2')}</p>
          </div>
        )}

        {tab === 'sheet' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.sheet.h')}
            </h3>
            <p>
              {t('docs.sheet.p1Before')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.sheet.p1Strong')}
              </strong>
              {t('docs.sheet.p1After')}
            </p>
            <p>
              {t('docs.sheet.p2Before')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.sheet.p2Strong')}
              </strong>
              {t('docs.sheet.p2After')}
            </p>
          </div>
        )}

        {tab === 'editor' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.editor.h')}
            </h3>
            <p>
              {t('docs.editor.p1Before')}
              <code className="font-mono text-[var(--text-primary)]">
                imageSmoothingEnabled = false
              </code>
              {t('docs.editor.p1After')}
            </p>
            <p>
              {t('docs.editor.p2Before')}
              <strong className="text-[var(--text-primary)]">
                {t('docs.editor.p2Strong')}
              </strong>
              .
            </p>
          </div>
        )}

        {tab === 'export' && (
          <div className="space-y-2 text-[12px] text-[var(--text-secondary)] leading-relaxed">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {t('docs.export.h')}
            </h3>
            <p>
              <strong className="text-[var(--text-primary)]">
                {t('docs.export.p1Strong')}
              </strong>
              {t('docs.export.p1')}
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">
                {t('docs.export.p2Strong')}
              </strong>
              {t('docs.export.p2')}
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">
                {t('docs.export.p3Strong')}
              </strong>
              {t('docs.export.p3')}
            </p>
          </div>
        )}
      </div>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 6. ABOUT APPLICATION MODAL
 * ============================================================================ */

export interface AboutModalProps {
  docName: string;
  sourceW: number;
  sourceH: number;
  logicalW: number;
  logicalH: number;
  paletteCount: number;
  confidence: number | null;
  openDocsCount: number;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  docName,
  sourceW,
  sourceH,
  logicalW,
  logicalH,
  paletteCount,
  confidence,
  openDocsCount,
  onClose,
}) => {
  const {t} = useI18n();
  return (
    <DesktopModalShell
      title={t('about.title')}
      subtitle={
        getPlatformAdapter().kind === 'desktop'
          ? t('about.envDesktop')
          : t('about.envWeb')
      }
      maxWidthClass="max-w-[420px]"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className="pr-btn-primary">
          {t('dialog.close')}
        </button>
      }>
      <div className="space-y-3">
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div className="w-9 h-9 rounded-[4px] bg-[var(--bg-control)] border border-[var(--border-subtle)] text-[var(--accent)] font-mono font-bold text-[14px] flex items-center justify-center shrink-0">
            Px
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-[var(--text-primary)]">
              PixelRestore
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t('about.tagline')}
            </div>
          </div>
        </div>

        <div className="space-y-1 text-[11px]">
          <div className="pr-subtitle">{t('about.archHeading')}</div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            {t('about.archBefore')}
            <strong className="text-[var(--text-primary)]">
              TypeScript + React + Canvas 2D
            </strong>
            {t('about.archAfter')}
          </p>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] text-[11px]">
          <div className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-[var(--text-secondary)]">
              {t('about.activeDoc')}
            </span>
            <span className="font-mono text-[var(--text-primary)] truncate max-w-[200px]">
              {docName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-[var(--text-secondary)]">
              {t('about.origLogical')}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {sourceW}×{sourceH} → {logicalW}×{logicalH} px
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-[var(--text-secondary)]">
              {t('about.paletteConf')}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {t('tabs.paletteCol', {count: paletteCount})} ·{' '}
              {confidence !== null ? `${confidence}%` : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-[var(--text-secondary)]">
              {t('about.openTabs')}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {openDocsCount}
            </span>
          </div>
        </div>

        <div className="space-y-1 text-[11px]">
          <div className="pr-subtitle">{t('about.formatsHeading')}</div>
          <div className="text-[var(--text-secondary)] font-mono text-[10px] leading-relaxed">
            {t('about.formatsIn')}
            <br />
            {t('about.formatsOut')}
          </div>
        </div>
      </div>
    </DesktopModalShell>
  );
};

/* ============================================================================
 * 7. UNSAVED CHANGES CLOSE CONFIRMATION MODAL
 * ============================================================================ */

export interface UnsavedChangesModalProps {
  documentName: string;
  operationCount: number;
  extraDirtyCount?: number;
  onSaveAndClose: () => void;
  onDiscardAndClose: () => void;
  onCancel: () => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  documentName,
  operationCount,
  extraDirtyCount = 0,
  onSaveAndClose,
  onDiscardAndClose,
  onCancel,
}) => {
  const {t} = useI18n();
  return (
    <DesktopModalShell
      title={t('unsaved.title', {name: documentName})}
      subtitle={
        extraDirtyCount > 0
          ? t('unsaved.moreToReview', {count: extraDirtyCount})
          : t('unsaved.subtitle')
      }
      maxWidthClass="max-w-[430px]"
      onClose={onCancel}
      footer={
        <div className="w-full flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDiscardAndClose}
            style={{color: TOKENS.semanticError}}
            className="pr-btn mr-auto">
            {t('unsaved.discard')}
          </button>
          <button type="button" onClick={onCancel} className="pr-btn">
            {t('dialog.cancel')}
          </button>
          <button
            type="button"
            autoFocus
            onClick={onSaveAndClose}
            className="pr-btn-primary">
            {t('unsaved.saveAndClose')}
          </button>
        </div>
      }>
      <div className="space-y-2.5">
        <div className="flex items-start gap-2.5">
          <span
            style={{
              backgroundColor: TOKENS.semanticWarnMuted,
              borderColor: TOKENS.semanticWarn,
              color: TOKENS.semanticWarn,
            }}
            className="w-7 h-7 rounded-[3px] border inline-flex items-center justify-center shrink-0 mt-0.5">
            <UiIconAlert size={16} />
          </span>
          <p className="text-[12px] text-[var(--text-primary)] leading-relaxed">
            {t('unsaved.bodyBefore')}
            <strong className="font-mono tabular-nums">
              {operationCount}{' '}
              {operationCount === 1
                ? t('unsaved.opSingular')
                : t('unsaved.opPlural')}
            </strong>
            {t('unsaved.bodyAfter')}
          </p>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] leading-snug pl-9">
          {t('unsaved.noteBefore')}
          <code className="font-mono text-[var(--text-primary)]">.pxr.json</code>
          {t('unsaved.noteAfter')}
        </p>
      </div>
    </DesktopModalShell>
  );
};
