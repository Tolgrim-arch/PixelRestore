/**
 * PixelRestore — Centralized Desktop Studio Design Tokens (Canvas 2D + CSS Runtime Injection).
 * Single source of truth mirrored identically with styles/tokens.css.
 */
export const TOKENS = {
  // Core Neutral Surfaces
  bgCanvas: '#131518',
  bgBase: '#1B1D21',
  bgPanel: '#24262B',
  bgControl: '#303339',
  bgControlHover: '#383C43',
  bgControlActive: '#292C32',
  bgInput: '#1B1D21',

  // Borders & Dividers
  borderSubtle: '#3D4148',
  borderStrong: '#4F545E',

  // Typography Ink
  textPrimary: '#DFE1E5',
  textSecondary: '#9399A3',
  textMuted: '#767C87',

  // Restrained Technical Accent
  accent: '#78B7D5',
  accentHover: '#8AC2DC',
  accentMuted: 'rgba(120, 183, 213, 0.16)',
  accentInk: '#131518',

  // Restrained Non-Neon Semantic Tokens (Validation / Defects)
  semanticOk: '#6EA87F',
  semanticOkMuted: 'rgba(110, 168, 127, 0.16)',
  semanticWarn: '#CFA054',
  semanticWarnMuted: 'rgba(207, 160, 84, 0.16)',
  semanticError: '#CC6B6B',
  semanticErrorMuted: 'rgba(204, 107, 107, 0.16)',
  semanticOutline: '#9D88C4',
  semanticAlpha: '#6DAEC2',

  // Canvas 2D Specific Overlay Tokens
  canvasGridSubtle: 'rgba(223, 225, 229, 0.14)',
  canvasGridOverlay: 'rgba(120, 183, 213, 0.52)',
  canvasSelectionFill: 'rgba(120, 183, 213, 0.24)',
  canvasModifiedFill: 'rgba(120, 183, 213, 0.48)',
  canvasProtectFill: 'rgba(204, 107, 107, 0.32)',
  canvasProtectStroke: '#CC6B6B',
  canvasCropScrim: 'rgba(19, 21, 24, 0.72)',
  canvasCropGuide: 'rgba(223, 225, 229, 0.22)',
  canvasCropHandleFill: '#DFE1E5',
  canvasCropHandleStroke: '#131518',
  canvasCrosshairGuide: 'rgba(120, 183, 213, 0.38)',
  canvasTileDash: 'rgba(120, 183, 213, 0.78)',
  canvasCheckerDarkA: '#1E2025',
  canvasCheckerDarkB: '#282B31',
  canvasCheckerLightA: '#DADDE2',
  canvasCheckerLightB: '#F2F3F5',

  // Typography
  fontSans:
    "'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
  fontMono:
    "'JetBrains Mono', 'Cascadia Mono', 'SFMono-Regular', Consolas, ui-monospace, monospace",

  // Elevation (Floating surfaces ONLY)
  shadowFloating: '0 6px 20px rgba(0, 0, 0, 0.45)',
  scrimModal: 'rgba(19, 21, 24, 0.72)',
} as const;

export type SurfaceThemeId = 'standard' | 'deep' | 'light';
export type AccentPresetId =
  | 'technicalBlue'
  | 'coolSteel'
  | 'soberSage'
  | 'soberAmber';
export type UiDensityId = 'standard' | 'compact';

export interface AppearanceTokenConfig {
  surfaceTheme: SurfaceThemeId;
  accentPreset: AccentPresetId;
  uiDensity: UiDensityId;
}

export const SURFACE_THEMES: Record<
  SurfaceThemeId,
  {
    id: SurfaceThemeId;
    label: string;
    description: string;
    bgCanvas: string;
    bgBase: string;
    bgPanel: string;
    bgControl: string;
    bgControlHover: string;
    bgControlActive: string;
    bgInput: string;
    borderSubtle: string;
    borderStrong: string;
    textSecondary: string;
    textMuted: string;
  }
> = {
  standard: {
    id: 'standard',
    label: 'Grafito estándar',
    description: 'Superficies neutras equilibradas (#1B1D21 / #24262B)',
    bgCanvas: '#131518',
    bgBase: '#1B1D21',
    bgPanel: '#24262B',
    bgControl: '#303339',
    bgControlHover: '#383C43',
    bgControlActive: '#292C32',
    bgInput: '#1B1D21',
    borderSubtle: '#3D4148',
    borderStrong: '#4F545E',
    textSecondary: '#9399A3',
    textMuted: '#767C87',
  },
  deep: {
    id: 'deep',
    label: 'Grafito profundo',
    description: 'Contraste bajo para sesiones largas en salas oscuras',
    bgCanvas: '#0F1114',
    bgBase: '#16181C',
    bgPanel: '#1E2025',
    bgControl: '#2A2D33',
    bgControlHover: '#32363D',
    bgControlActive: '#24272C',
    bgInput: '#16181C',
    borderSubtle: '#373B42',
    borderStrong: '#484D57',
    textSecondary: '#8F96A1',
    textMuted: '#707782',
  },
  light: {
    id: 'light',
    label: 'Grafito claro',
    description: 'Gris neutro ligeramente más luminoso para salas claras',
    bgCanvas: '#181A1E',
    bgBase: '#22252A',
    bgPanel: '#2B2E35',
    bgControl: '#373B43',
    bgControlHover: '#40454E',
    bgControlActive: '#30343C',
    bgInput: '#22252A',
    borderSubtle: '#484D56',
    borderStrong: '#5A606B',
    textSecondary: '#A4AAB5',
    textMuted: '#868D99',
  },
};

export const ACCENT_PRESETS: Record<
  AccentPresetId,
  {
    id: AccentPresetId;
    label: string;
    hex: string;
    hover: string;
    muted: string;
  }
> = {
  technicalBlue: {
    id: 'technicalBlue',
    label: 'Azul técnico',
    hex: '#78B7D5',
    hover: '#8AC2DC',
    muted: 'rgba(120, 183, 213, 0.16)',
  },
  coolSteel: {
    id: 'coolSteel',
    label: 'Acero frío',
    hex: '#8AA4C8',
    hover: '#9BB2D2',
    muted: 'rgba(138, 164, 200, 0.16)',
  },
  soberSage: {
    id: 'soberSage',
    label: 'Salvia sobrio',
    hex: '#7CA992',
    hover: '#8DB7A1',
    muted: 'rgba(124, 169, 146, 0.16)',
  },
  soberAmber: {
    id: 'soberAmber',
    label: 'Ámbar sobrio',
    hex: '#C6A15B',
    hover: '#D2B070',
    muted: 'rgba(198, 161, 91, 0.16)',
  },
};

export const UI_DENSITY_PRESETS: Record<
  UiDensityId,
  {
    id: UiDensityId;
    label: string;
    controlHSm: string;
    controlH: string;
    controlHLg: string;
    panelPad: string;
  }
> = {
  standard: {
    id: 'standard',
    label: 'Estándar',
    controlHSm: '24px',
    controlH: '28px',
    controlHLg: '30px',
    panelPad: '12px',
  },
  compact: {
    id: 'compact',
    label: 'Compacta',
    controlHSm: '22px',
    controlH: '25px',
    controlHLg: '27px',
    panelPad: '8px',
  },
};

export function applyAppearanceTokens(cfg: AppearanceTokenConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  const surface = SURFACE_THEMES[cfg.surfaceTheme] ?? SURFACE_THEMES.standard;
  const accent = ACCENT_PRESETS[cfg.accentPreset] ?? ACCENT_PRESETS.technicalBlue;
  const density = UI_DENSITY_PRESETS[cfg.uiDensity] ?? UI_DENSITY_PRESETS.standard;

  root.setProperty('--bg-canvas', surface.bgCanvas);
  root.setProperty('--bg-base', surface.bgBase);
  root.setProperty('--bg-panel', surface.bgPanel);
  root.setProperty('--bg-control', surface.bgControl);
  root.setProperty('--bg-control-hover', surface.bgControlHover);
  root.setProperty('--bg-control-active', surface.bgControlActive);
  root.setProperty('--bg-input', surface.bgInput);
  root.setProperty('--border-subtle', surface.borderSubtle);
  root.setProperty('--border-strong', surface.borderStrong);
  root.setProperty('--text-secondary', surface.textSecondary);
  root.setProperty('--text-muted', surface.textMuted);

  root.setProperty('--accent', accent.hex);
  root.setProperty('--accent-hover', accent.hover);
  root.setProperty('--accent-muted', accent.muted);
  root.setProperty('--accent-ink', TOKENS.accentInk);

  root.setProperty('--control-h-sm', density.controlHSm);
  root.setProperty('--control-h', density.controlH);
  root.setProperty('--control-h-lg', density.controlHLg);
  root.setProperty('--panel-pad', density.panelPad);
}

export const STUDIO_TOKENS_CSS = `
:root {
  --bg-canvas: ${TOKENS.bgCanvas};
  --bg-base: ${TOKENS.bgBase};
  --bg-panel: ${TOKENS.bgPanel};
  --bg-control: ${TOKENS.bgControl};
  --bg-control-hover: ${TOKENS.bgControlHover};
  --bg-control-active: ${TOKENS.bgControlActive};
  --bg-input: ${TOKENS.bgInput};
  --border-subtle: ${TOKENS.borderSubtle};
  --border-strong: ${TOKENS.borderStrong};
  --text-primary: ${TOKENS.textPrimary};
  --text-secondary: ${TOKENS.textSecondary};
  --text-muted: ${TOKENS.textMuted};
  --accent: ${TOKENS.accent};
  --accent-hover: ${TOKENS.accentHover};
  --accent-muted: ${TOKENS.accentMuted};
  --accent-ink: ${TOKENS.accentInk};
  --semantic-ok: ${TOKENS.semanticOk};
  --semantic-ok-muted: ${TOKENS.semanticOkMuted};
  --semantic-warn: ${TOKENS.semanticWarn};
  --semantic-warn-muted: ${TOKENS.semanticWarnMuted};
  --semantic-error: ${TOKENS.semanticError};
  --semantic-error-muted: ${TOKENS.semanticErrorMuted};
  --semantic-outline: ${TOKENS.semanticOutline};
  --semantic-alpha: ${TOKENS.semanticAlpha};
  --font-sans: ${TOKENS.fontSans};
  --font-mono: ${TOKENS.fontMono};
  --text-xs: 11px;
  --text-control: 12px;
  --text-control-md: 13px;
  --text-panel-title: 13px;
  --icon-sm: 14px;
  --icon-md: 16px;
  --control-h-sm: 24px;
  --control-h: 28px;
  --control-h-lg: 30px;
  --panel-pad: 12px;
  --radius-sm: 3px;
  --radius-md: 4px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --border-w: 1px;
  --transition-ui: 110ms ease;
  --shadow-floating: ${TOKENS.shadowFloating};
  --scrim-modal: ${TOKENS.scrimModal};
}

html, body, #root {
  overflow: hidden;
  overscroll-behavior: none;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  background-color: #0C0E11;
  color: var(--text-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}

.pr-stage-outer {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  touch-action: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #0C0E11;
}

.pr-app-frame {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-base);
  box-shadow: 0 0 0 1px var(--border-subtle);
}

.pr-app-frame-locked {
  width: min(100vw, calc(100vh * var(--studio-ratio-w) / var(--studio-ratio-h)));
  height: min(100vh, calc(100vw * var(--studio-ratio-h) / var(--studio-ratio-w)));
  aspect-ratio: var(--studio-ratio-w) / var(--studio-ratio-h);
}

/* Global Keyboard Accessibility Focus Ring (Mouse clicks stay clean) */
*:focus:not(:focus-visible) {
  outline: none;
}
*:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
}

* {
  scrollbar-width: thin;
  scrollbar-color: var(--border-subtle) transparent;
}
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--border-subtle);
  border-radius: var(--radius-sm);
}
::-webkit-scrollbar-thumb:hover {
  background: var(--border-strong);
}
::-webkit-scrollbar-corner {
  background: transparent;
}
.studio-scrollbar-none {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.studio-scrollbar-none::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.pr-panel {
  background-color: var(--bg-panel);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-md);
}
.pr-section {
  background-color: var(--bg-base);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: var(--panel-pad);
}
.pr-section-title {
  font-size: var(--text-panel-title);
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
  letter-spacing: -0.01em;
}
.pr-subtitle {
  font-size: var(--text-control);
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.25;
}
.pr-popover {
  background-color: var(--bg-panel);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-floating);
}
.pr-divider-v {
  width: var(--border-w);
  background-color: var(--border-subtle);
  flex-shrink: 0;
}
.pr-divider-h {
  height: var(--border-w);
  background-color: var(--border-subtle);
  flex-shrink: 0;
}

.pr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  height: var(--control-h);
  padding: 0 8px;
  background-color: var(--bg-control);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary) !important;
  -webkit-text-fill-color: var(--text-primary) !important;
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background-color var(--transition-ui), border-color var(--transition-ui), color var(--transition-ui);
}
.pr-btn:hover:not(:disabled) {
  background-color: var(--bg-control-hover);
  border-color: var(--border-strong);
  color: var(--text-primary) !important;
}
.pr-btn:active:not(:disabled) {
  background-color: var(--bg-control-active);
}
.pr-btn:disabled,
.pr-btn:disabled:hover,
.pr-btn:disabled:active {
  background-color: var(--bg-control);
  border-color: var(--border-subtle);
  color: var(--text-muted) !important;
  -webkit-text-fill-color: var(--text-muted) !important;
  opacity: 0.72;
  cursor: not-allowed;
}
.pr-btn-sm {
  height: var(--control-h-sm);
  padding: 0 8px;
  font-size: 11px;
}
.pr-btn-lg {
  height: var(--control-h-lg);
  padding: 0 12px;
  font-size: var(--text-control-md);
}

button.pr-btn-primary,
.pr-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  height: var(--control-h, 28px);
  padding: 0 12px;
  background-color: var(--accent, #78B7D5) !important;
  border: var(--border-w, 1px) solid var(--accent, #78B7D5) !important;
  border-radius: var(--radius-sm, 3px);
  color: #131518 !important;
  color: var(--accent-ink, #131518) !important;
  -webkit-text-fill-color: var(--accent-ink, #131518) !important;
  font-size: var(--text-control, 12px);
  font-weight: 600 !important;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background-color var(--transition-ui), border-color var(--transition-ui), color var(--transition-ui);
}
button.pr-btn-primary *,
button.pr-btn-primary span,
button.pr-btn-primary svg,
.pr-btn-primary *,
.pr-btn-primary span,
.pr-btn-primary svg {
  color: #131518 !important;
  color: var(--accent-ink, #131518) !important;
  -webkit-text-fill-color: var(--accent-ink, #131518) !important;
}
button.pr-btn-primary:hover:not(:disabled),
.pr-btn-primary:hover:not(:disabled) {
  background-color: var(--accent-hover, #8AC2DC) !important;
  border-color: var(--accent-hover, #8AC2DC) !important;
  color: var(--accent-ink, #131518) !important;
  -webkit-text-fill-color: var(--accent-ink, #131518) !important;
}
button.pr-btn-primary:active:not(:disabled),
.pr-btn-primary:active:not(:disabled) {
  background-color: var(--accent, #78B7D5) !important;
  color: var(--accent-ink, #131518) !important;
  -webkit-text-fill-color: var(--accent-ink, #131518) !important;
}
button.pr-btn-primary:disabled,
button.pr-btn-primary:disabled:hover,
button.pr-btn-primary:disabled:active,
.pr-btn-primary:disabled,
.pr-btn-primary:disabled:hover,
.pr-btn-primary:disabled:active {
  background-color: var(--accent, #78B7D5) !important;
  border-color: var(--accent, #78B7D5) !important;
  color: var(--accent-ink, #131518) !important;
  -webkit-text-fill-color: var(--accent-ink, #131518) !important;
  opacity: 0.58;
  cursor: not-allowed;
}

.pr-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: var(--control-h);
  padding: 0 6px;
  background-color: transparent;
  border: var(--border-w) solid transparent;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), border-color var(--transition-ui), color var(--transition-ui);
}
.pr-btn-ghost:hover:not(:disabled) {
  background-color: var(--bg-control);
  color: var(--text-primary);
}
.pr-btn-ghost:active:not(:disabled) {
  background-color: var(--bg-control-active);
}
.pr-btn-ghost:disabled,
.pr-btn-ghost:disabled:hover,
.pr-btn-ghost:disabled:active {
  background-color: transparent;
  border-color: transparent;
  color: var(--text-muted);
  opacity: 0.65;
  cursor: not-allowed;
}

.pr-btn-active {
  background-color: var(--accent-muted);
  border-color: var(--accent);
  color: var(--text-primary);
}
.pr-btn-active:hover:not(:disabled) {
  background-color: var(--accent-muted);
  border-color: var(--accent-hover);
  color: var(--text-primary);
}

.pr-btn-tool-active {
  background-color: var(--bg-control);
  border-color: var(--border-subtle);
  color: var(--text-primary);
}
.pr-btn-tool-active:hover:not(:disabled) {
  background-color: var(--bg-control-hover);
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.pr-input {
  height: var(--control-h-sm);
  padding: 0 8px;
  background-color: var(--bg-input) !important;
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary) !important;
  -webkit-text-fill-color: var(--text-primary) !important;
  font-size: var(--text-control);
  line-height: 1;
  color-scheme: dark;
  transition: border-color var(--transition-ui), background-color var(--transition-ui);
}
.pr-input:hover:not(:disabled) {
  border-color: var(--border-strong);
}
.pr-input:focus {
  border-color: var(--accent);
}
.pr-input:disabled {
  color: var(--text-muted) !important;
  -webkit-text-fill-color: var(--text-muted) !important;
  opacity: 0.7;
  cursor: not-allowed;
}
.pr-input::placeholder {
  color: var(--text-muted);
  -webkit-text-fill-color: var(--text-muted);
}

.pr-select {
  height: var(--control-h);
  padding: 0 8px;
  background-color: var(--bg-input) !important;
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary) !important;
  -webkit-text-fill-color: var(--text-primary) !important;
  font-size: var(--text-control);
  line-height: 1;
  color-scheme: dark;
  cursor: pointer;
  transition: border-color var(--transition-ui), background-color var(--transition-ui);
}
.pr-select:hover:not(:disabled) {
  border-color: var(--border-strong);
}
.pr-select:focus {
  border-color: var(--accent);
}
.pr-select:disabled {
  color: var(--text-muted) !important;
  -webkit-text-fill-color: var(--text-muted) !important;
  opacity: 0.7;
  cursor: not-allowed;
}
.pr-select option,
.pr-select optgroup {
  background-color: var(--bg-panel);
  color: var(--text-primary);
}

.pr-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: var(--control-h);
  padding: 0 8px;
  background-color: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
  color: var(--text-secondary);
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), color var(--transition-ui), border-color var(--transition-ui);
}
.pr-tab:hover:not(:disabled) {
  color: var(--text-primary);
  background-color: var(--bg-control);
}
.pr-tab:disabled {
  color: var(--text-muted);
  cursor: not-allowed;
}
.pr-tab-active {
  background-color: var(--bg-control);
  color: var(--text-primary);
  font-weight: 600;
  border-bottom-color: var(--accent);
}
.pr-tab-active:hover:not(:disabled) {
  background-color: var(--bg-control);
  color: var(--text-primary);
}

.pr-segment {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background-color: var(--bg-input);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-sm);
}
.pr-segment-item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  padding: 0 8px;
  background-color: transparent;
  border: var(--border-w) solid transparent;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), border-color var(--transition-ui), color var(--transition-ui);
}
.pr-segment-item:hover:not(:disabled) {
  color: var(--text-primary);
}
.pr-segment-item:disabled {
  color: var(--text-muted);
  cursor: not-allowed;
}
.pr-segment-item-active {
  background-color: var(--bg-control);
  border-color: transparent;
  border-bottom: 2px solid var(--accent);
  color: var(--text-primary);
  font-weight: 600;
}

.pr-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 6px;
  background-color: var(--bg-control);
  border: var(--border-w) solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

.pr-menubar-trigger {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  background-color: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), color var(--transition-ui);
}
.pr-menubar-trigger:hover,
.pr-menubar-trigger-open {
  background-color: var(--bg-control);
  color: var(--text-primary);
}

.pr-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  height: 26px;
  padding: 0 10px;
  background-color: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  font-size: var(--text-control);
  font-weight: 400;
  line-height: 1;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), color var(--transition-ui);
}
.pr-menu-item:hover:not(:disabled):not([aria-disabled="true"]),
.pr-menu-item-highlighted {
  background-color: var(--bg-control);
  color: var(--text-primary);
}
.pr-menu-item:disabled,
.pr-menu-item[aria-disabled="true"],
.pr-menu-item:disabled:hover,
.pr-menu-item[aria-disabled="true"]:hover {
  background-color: transparent;
  color: var(--text-muted);
  opacity: 1;
  cursor: not-allowed;
}

.pr-doc-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px 0 10px;
  background-color: var(--bg-base);
  border: none;
  border-right: var(--border-w) solid var(--border-subtle);
  border-top: 2px solid transparent;
  color: var(--text-secondary);
  font-size: var(--text-control);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--transition-ui), color var(--transition-ui);
}
.pr-doc-tab:hover {
  background-color: var(--bg-panel);
  color: var(--text-primary);
}
.pr-doc-tab-active {
  background-color: var(--bg-panel);
  border-top-color: var(--accent);
  color: var(--text-primary);
  font-weight: 600;
}

.pr-flat-section {
  border-bottom: var(--border-w) solid var(--border-subtle);
}
.pr-flat-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  height: 28px;
  padding: 0 var(--panel-pad);
  background-color: var(--bg-base);
  border: none;
  color: var(--text-primary);
  font-size: var(--text-panel-title);
  font-weight: 600;
  line-height: 1;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--transition-ui);
}
.pr-flat-section-header:hover {
  background-color: var(--bg-control);
}
.pr-flat-section-body {
  padding: 12px var(--panel-pad);
  background-color: var(--bg-panel);
}
.pr-pixel-canvas {
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
`;

export function ensureStudioTokensInjected(): void {
  if (typeof document === 'undefined') return;
  const fontId = 'pixelrestore-fonts';
  if (!document.getElementById(fontId)) {
    const link = document.createElement('link');
    link.id = fontId;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }
  const styleId = 'pixelrestore-tokens-css';
  let style = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = styleId;
  }
  style.textContent = STUDIO_TOKENS_CSS;
  // Always ensure tokens stylesheet sits at the end of <head> so studio primitives beat resets
  document.head.appendChild(style);
}

/**
 * Returns the live bounding rectangle of the studio frame,
 * falling back to the window viewport if not yet mounted.
 * Used to clamp popovers, dropdowns, tooltips, and context menus to the visible workspace.
 */
export function getStudioFrameRect(): {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
} {
  if (typeof document !== 'undefined') {
    const frame = document.querySelector<HTMLElement>(
      '[data-studio-frame]',
    );
    if (frame) {
      const r = frame.getBoundingClientRect();
      if (r.width > 16 && r.height > 16) {
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      }
    }
  }
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;
  return {left: 0, top: 0, right: w, bottom: h, width: w, height: h};
}

// Inject tokens synchronously at module evaluation so first paint has the studio layout.
if (typeof document !== 'undefined') {
  ensureStudioTokensInjected();
}
