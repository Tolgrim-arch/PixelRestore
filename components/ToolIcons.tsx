import React from 'react';
import {EditorTool} from '../engine/types';

/**
 * Unified tool type for the Left Tool Rail, Contextual Tool Bar, and StudioCanvas.
 * Extends the engine's EditorTool union with viewport navigation tools ('pan', 'zoom')
 * without altering any internal engine types or algorithms.
 */
export type StudioTool = EditorTool | 'pan' | 'zoom';

export interface ToolIconProps {
  size?: number;
  className?: string;
}

/**
 * SINGLE UNIFIED GEOMETRIC SVG ICON SYSTEM FOR PIXELRESTORE.
 * Every tool icon and UI chrome glyph shares an exact 18×18 coordinate grid,
 * 1.5px stroke, round linecap/linejoin, fill="none" — zero mixed icon libraries,
 * zero emojis, zero Unicode UI symbols.
 */
const ToolSvg: React.FC<ToolIconProps & {children: React.ReactNode}> = ({
  size = 16,
  className = '',
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 18 18"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}>
    {children}
  </svg>
);

/* ================= GROUP 1: SELECCIÓN, RECORTE Y TRANSFORMACIÓN ================= */

export const ToolIconCrop: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M5 2v9.5A1.5 1.5 0 0 0 6.5 13H16" />
    <path d="M13 16V6.5A1.5 1.5 0 0 0 11.5 5H2" />
  </ToolSvg>
);

export const ToolIconSelectRect: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3 5.5V3h2.5" />
    <path d="M12.5 3H15v2.5" />
    <path d="M15 12.5V15h-2.5" />
    <path d="M5.5 15H3v-2.5" />
    <path d="M8 3h2" />
    <path d="M8 15h2" />
    <path d="M3 8v2" />
    <path d="M15 8v2" />
  </ToolSvg>
);

export const ToolIconMagicWand: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3 15 11.5 6.5" />
    <path d="M12.5 2v2" />
    <path d="M12.5 9v1.5" />
    <path d="M8.5 5.5H7" />
    <path d="M16 5.5h-1.5" />
    <path d="M15 3 14 4" />
    <path d="M15 8 14 7" />
  </ToolSvg>
);

export const ToolIconColorSelect: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2.5 5V2.5H5" />
    <path d="M13 2.5h2.5V5" />
    <path d="M15.5 13v2.5H13" />
    <path d="M5 15.5H2.5V13" />
    <path d="M9 5.5c1.8 2.1 2.7 3.4 2.7 4.7a2.7 2.7 0 1 1-5.4 0c0-1.3.9-2.6 2.7-4.7Z" />
  </ToolSvg>
);

export const ToolIconMove: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2v14" />
    <path d="M2 9h14" />
    <path d="M6.75 4.25 9 2l2.25 2.25" />
    <path d="M6.75 13.75 9 16l2.25-2.25" />
    <path d="M4.25 6.75 2 9l2.25 2.25" />
    <path d="M13.75 6.75 16 9l-2.25 2.25" />
  </ToolSvg>
);

export const ToolIconHand: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M6.5 9.5V4.25a1 1 0 0 1 2 0V8.5" />
    <path d="M8.5 8.5V3.25a1 1 0 0 1 2 0V8.5" />
    <path d="M10.5 8.5V4.25a1 1 0 0 1 2 0V9.5" />
    <path d="M12.5 9.5V6.25a1 1 0 0 1 2 0V11a4.75 4.75 0 0 1-4.75 4.75H8.5A4.25 4.25 0 0 1 4.25 11.5v-2.25a1 1 0 0 1 2 0V11" />
  </ToolSvg>
);

export const ToolIconZoom: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="8" cy="8" r="5" />
    <path d="M11.75 11.75 15.5 15.5" />
    <path d="M8 6v4" />
    <path d="M6 8h4" />
  </ToolSvg>
);

/* ================= GROUP 2: EDICIÓN Y DIBUJO DE PÍXELES ================= */

export const ToolIconPencil: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M12.7 2.8a1.65 1.65 0 0 1 2.35 2.35L6.1 14.1 2.5 15.5l1.4-3.6 8.8-9.1Z" />
    <path d="M10.7 4.8 13 7.1" />
  </ToolSvg>
);

export const ToolIconEraser: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M6.4 15.2 2.8 11.6a1.5 1.5 0 0 1 0-2.1L9.5 2.8a1.5 1.5 0 0 1 2.1 0l3.6 3.6a1.5 1.5 0 0 1 0 2.1L8.5 15.2H6.4Z" />
    <path d="M5.2 7.1 10.9 12.8" />
    <path d="M8.5 15.2H16" />
  </ToolSvg>
);

export const ToolIconFill: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M12.5 8.5 7 3 2.5 7.5a1.5 1.5 0 0 0 0 2.1l3.4 3.4a1.5 1.5 0 0 0 2.1 0l4.5-4.5Z" />
    <path d="M5 2 7.8 4.8" />
    <path d="M2.2 8.5h10.3" />
    <path d="M14.5 11.2c.9 1.2 1.4 2 1.4 2.8a1.4 1.4 0 1 1-2.8 0c0-.8.5-1.6 1.4-2.8Z" />
  </ToolSvg>
);

/* ================= GROUP 3: FORMAS GEOMÉTRICAS ================= */

export const ToolIconLine: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M4.5 13.5 13.5 4.5" />
    <rect x="2.25" y="13.25" width="2.5" height="2.5" rx="0.5" />
    <rect x="13.25" y="2.25" width="2.5" height="2.5" rx="0.5" />
  </ToolSvg>
);

export const ToolIconRect: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="3" y="4" width="12" height="10" rx="1" />
  </ToolSvg>
);

export const ToolIconEllipse: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <ellipse cx="9" cy="9" rx="6.5" ry="4.75" />
  </ToolSvg>
);

/* ================= GROUP 4: MUESTREO Y MANIPULACIÓN DE COLORES ================= */

export const ToolIconEyedropper: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2.5 15.5l1.2-3 6.6-6.6 1.8 1.8-6.6 6.6-3 1.2Z" />
    <path d="M9.6 4.9 13.1 8.4" />
    <path d="M11.6 4.4l1.5-1.5a1.55 1.55 0 0 1 2.2 2.2l-1.5 1.5" />
  </ToolSvg>
);

export const ToolIconColorReplace: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.5" y="2.5" width="5" height="5" rx="1" />
    <rect x="10.5" y="10.5" width="5" height="5" rx="1" />
    <path d="M10 4.5h2.5a1.5 1.5 0 0 1 1.5 1.5v2" />
    <path d="M12.25 6.5 14 8.25 15.75 6.5" />
    <path d="M8 13.5H5.5A1.5 1.5 0 0 1 4 12v-2" />
    <path d="M2.25 11.5 4 9.75l1.75 1.75" />
  </ToolSvg>
);

/* ================= GROUP 5: CORRECCIÓN Y RESTAURACIÓN ================= */

export const ToolIconProtectMask: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2.25 14.5 4.5v4.1c0 3.45-2.3 5.9-5.5 7.15-3.2-1.25-5.5-3.7-5.5-7.15V4.5L9 2.25Z" />
    <path d="M9 6.5v4.5" />
    <path d="M6.75 8.75h4.5" />
  </ToolSvg>
);

export const ToolIconBgRemove: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.5" y="2.5" width="13" height="13" rx="1.5" strokeDasharray="2.5 2" />
    <path d="M6.5 6.5h5v5h-5z" />
    <path d="M2.5 15.5 6.5 11.5" />
  </ToolSvg>
);

/* ================= GROUP 6: UTILIDADES DE COLOR (SWAP / RESET) ================= */

export const ToolIconSwapColors: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M4.5 6.5h9" />
    <path d="M11 4 13.5 6.5 11 9" />
    <path d="M13.5 11.5h-9" />
    <path d="M7 9 4.5 11.5 7 14" />
  </ToolSvg>
);

export const ToolIconResetColors: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="7.5" y="7.5" width="7.5" height="7.5" rx="1" />
    <rect x="3" y="3" width="7.5" height="7.5" rx="1" fill="currentColor" fillOpacity={0.22} />
  </ToolSvg>
);

/* ================= UNIFIED DESKTOP UI CHROME GLYPHS (Exact 18×18, 1.5px stroke) ================= */

export const UiIconClose: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M4.5 4.5l9 9" />
    <path d="M13.5 4.5l-9 9" />
  </ToolSvg>
);

export const UiIconPlus: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 3.5v11" />
    <path d="M3.5 9h11" />
  </ToolSvg>
);

export const UiIconMinus: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M4 9h10" />
  </ToolSvg>
);

export const UiIconCheck: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.5 9.5 7.2 13.2 14.5 5" />
  </ToolSvg>
);

export const UiIconSearch: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="8" cy="8" r="5" />
    <path d="M11.75 11.75 15.5 15.5" />
  </ToolSvg>
);

export const UiIconRestore: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2.25 10.6 7.4 15.75 9 10.6 10.6 9 15.75 7.4 10.6 2.25 9 7.4 7.4 9 2.25Z" />
  </ToolSvg>
);

export const UiIconUpload: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M15.25 11.5v2.75a1.25 1.25 0 0 1-1.25 1.25H4a1.25 1.25 0 0 1-1.25-1.25V11.5" />
    <path d="M12.25 6.25 9 3 5.75 6.25" />
    <path d="M9 3v8.5" />
  </ToolSvg>
);

export const UiIconDownload: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M15.25 11.5v2.75a1.25 1.25 0 0 1-1.25 1.25H4a1.25 1.25 0 0 1-1.25-1.25V11.5" />
    <path d="M5.75 8.25 9 11.5l3.25-3.25" />
    <path d="M9 11.5V3" />
  </ToolSvg>
);

export const UiIconUndo: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 6.25v4h4" />
    <path d="M14.75 13a5.75 5.75 0 0 0-9.95-3.95L3.25 10.25" />
  </ToolSvg>
);

export const UiIconRedo: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M14.75 6.25v4h-4" />
    <path d="M3.25 13a5.75 5.75 0 0 1 9.95-3.95l1.55 1.2" />
  </ToolSvg>
);

export const UiIconReset: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 9a5.75 5.75 0 1 0 1.7-4.08L3.25 6.5" />
    <path d="M3.25 3.25V6.5H6.5" />
  </ToolSvg>
);

export const UiIconCopy: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="6.5" y="6.5" width="8.75" height="8.75" rx="1.25" />
    <path d="M4.25 11.5H4a1.25 1.25 0 0 1-1.25-1.25V4A1.25 1.25 0 0 1 4 2.75h6.25A1.25 1.25 0 0 1 11.5 4v.25" />
  </ToolSvg>
);

export const UiIconGrid: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.75" y="2.75" width="12.5" height="12.5" rx="1" />
    <path d="M2.75 7h12.5" />
    <path d="M2.75 11h12.5" />
    <path d="M7 2.75v12.5" />
    <path d="M11 2.75v12.5" />
  </ToolSvg>
);

export const UiIconLock: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="4" y="8.25" width="10" height="7" rx="1.25" />
    <path d="M6 8.25V6a3 3 0 0 1 6 0v2.25" />
  </ToolSvg>
);

export const UiIconUnlock: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="4" y="8.25" width="10" height="7" rx="1.25" />
    <path d="M6 8.25V6a3 3 0 0 1 5.65-1.4" />
  </ToolSvg>
);

export const UiIconZoomOut: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="8" cy="8" r="5" />
    <path d="M11.75 11.75 15.5 15.5" />
    <path d="M6 8h4" />
  </ToolSvg>
);

export const UiIconSplit: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.75" y="3.5" width="12.5" height="11" rx="1" />
    <path d="M9 2v14" />
  </ToolSvg>
);

export const UiIconPalette: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="9" cy="9" r="6.25" />
    <circle cx="6.75" cy="7.75" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="9.25" cy="6.25" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="11.75" cy="8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10.75" cy="11.25" r="1.15" fill="currentColor" stroke="none" />
  </ToolSvg>
);

export const UiIconScissors: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="5" cy="5.25" r="2" />
    <circle cx="5" cy="12.75" r="2" />
    <path d="M14.75 3.75 6.5 11.35" />
    <path d="M10.75 10.65 14.75 14.25" />
    <path d="M6.5 6.65 9.25 9.2" />
  </ToolSvg>
);

export const UiIconSymmetry: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2.75v12.5" strokeDasharray="2 2" />
    <path d="M6.25 5.75 3 9l3.25 3.25V5.75Z" />
    <path d="M11.75 5.75 15 9l-3.25 3.25V5.75Z" />
  </ToolSvg>
);

export const UiIconHistory: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 9a5.75 5.75 0 1 0 1.7-4.08L3.25 6.5" />
    <path d="M3.25 3.25V6.5H6.5" />
    <path d="M9 6v3.25l2.25 1.5" />
  </ToolSvg>
);

export const UiIconTile: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.5" y="2.5" width="3.5" height="3.5" />
    <rect x="7.25" y="2.5" width="3.5" height="3.5" />
    <rect x="12" y="2.5" width="3.5" height="3.5" />
    <rect x="2.5" y="7.25" width="3.5" height="3.5" />
    <rect x="7.25" y="7.25" width="3.5" height="3.5" fill="currentColor" fillOpacity={0.28} />
    <rect x="12" y="7.25" width="3.5" height="3.5" />
    <rect x="2.5" y="12" width="3.5" height="3.5" />
    <rect x="7.25" y="12" width="3.5" height="3.5" />
    <rect x="12" y="12" width="3.5" height="3.5" />
  </ToolSvg>
);

export const UiIconEye: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2 9s2.75-4.75 7-4.75S16 9 16 9s-2.75 4.75-7 4.75S2 9 2 9Z" />
    <circle cx="9" cy="9" r="2" />
  </ToolSvg>
);

export const UiIconEyeOff: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2.5 2.5l13 13" />
    <path d="M7.6 4.4A6.9 6.9 0 0 1 9 4.25c4.25 0 7 4.75 7 4.75a12.3 12.3 0 0 1-2.1 2.55" />
    <path d="M11.6 13.25A6.9 6.9 0 0 1 9 13.75C4.75 13.75 2 9 2 9a12.5 12.5 0 0 1 2.75-3.15" />
  </ToolSvg>
);

export const UiIconFlipH: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2.75v12.5" strokeDasharray="2 2" />
    <path d="M6.25 6 3 9l3.25 3V6Z" />
    <path d="M11.75 6 15 9l-3.25 3V6Z" />
  </ToolSvg>
);

export const UiIconFlipV: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2.75 9h12.5" strokeDasharray="2 2" />
    <path d="M6 6.25 9 3l3 3.25H6Z" />
    <path d="M6 11.75 9 15l3-3.25H6Z" />
  </ToolSvg>
);

export const UiIconRotateCCW: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 9a5.75 5.75 0 1 0 1.7-4.08L3.25 6.5" />
    <path d="M3.25 3.25V6.5H6.5" />
  </ToolSvg>
);

export const UiIconRotateCW: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M14.75 9a5.75 5.75 0 1 1-1.7-4.08l1.7 1.58" />
    <path d="M14.75 3.25V6.5H11.5" />
  </ToolSvg>
);

export const UiIconRuler: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 3.25h11.5v3.5h-8v8h-3.5V3.25Z" />
    <path d="M7 3.25v1.75" />
    <path d="M10 3.25v2.25" />
    <path d="M13 3.25v1.75" />
    <path d="M3.25 10h1.75" />
    <path d="M3.25 13h2.25" />
  </ToolSvg>
);

export const UiIconMaximizeFrame: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 6.75V3.25h3.5" />
    <path d="M11.25 3.25h3.5v3.5" />
    <path d="M14.75 11.25v3.5h-3.5" />
    <path d="M6.75 14.75h-3.5v-3.5" />
  </ToolSvg>
);

export const UiIconCenterFocus: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="9" cy="9" r="3" />
    <path d="M9 2.5v2.25" />
    <path d="M9 13.25v2.25" />
    <path d="M2.5 9h2.25" />
    <path d="M13.25 9h2.25" />
  </ToolSvg>
);

export const UiIconChevronDown: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M5 7l4 4 4-4" />
  </ToolSvg>
);

export const UiIconChevronUp: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M5 11l4-4 4 4" />
  </ToolSvg>
);

export const UiIconChevronRight: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M7 5l4 4-4 4" />
  </ToolSvg>
);

export const UiIconChevronLeft: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M11 5L7 9l4 4" />
  </ToolSvg>
);

export const UiIconArrowUp: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 14V4" />
    <path d="M5.5 7.5 9 4l3.5 3.5" />
  </ToolSvg>
);

export const UiIconArrowDown: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 4v10" />
    <path d="M5.5 10.5 9 14l3.5-3.5" />
  </ToolSvg>
);

export const UiIconArrowLeft: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M14 9H4" />
    <path d="M7.5 5.5 4 9l3.5 3.5" />
  </ToolSvg>
);

export const UiIconArrowRight: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M4 9h10" />
    <path d="M10.5 5.5 14 9l-3.5 3.5" />
  </ToolSvg>
);

export const UiIconMoreHorizontal: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="4.5" cy="9" r="1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
    <circle cx="13.5" cy="9" r="1" fill="currentColor" stroke="none" />
  </ToolSvg>
);

export const UiIconGripVertical: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="6.75" cy="5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="11.25" cy="5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="6.75" cy="9" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="11.25" cy="9" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="6.75" cy="13" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="11.25" cy="13" r="0.9" fill="currentColor" stroke="none" />
  </ToolSvg>
);

export const UiIconPackage: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 2.5 15 5.75v6.5L9 15.5 3 12.25v-6.5L9 2.5Z" />
    <path d="M3 5.75 9 9l6-3.25" />
    <path d="M9 9v6.5" />
  </ToolSvg>
);

export const UiIconActivity: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M2.5 9h3l2-4.5 3 9 2-4.5h3" />
  </ToolSvg>
);

export const UiIconPlay: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M5.5 3.75 14 9l-8.5 5.25V3.75Z" />
  </ToolSvg>
);

export const UiIconPause: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="4.5" y="3.75" width="3" height="10.5" rx="0.5" />
    <rect x="10.5" y="3.75" width="3" height="10.5" rx="0.5" />
  </ToolSvg>
);

export const UiIconLoop: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M13.75 6.5A5.25 5.25 0 0 0 4.5 6.25" />
    <path d="M13.75 3.5v3h-3" />
    <path d="M4.25 11.5a5.25 5.25 0 0 0 9.25.25" />
    <path d="M4.25 14.5v-3h3" />
  </ToolSvg>
);

export const UiIconPingPong: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.5 6.5h11" />
    <path d="M11.75 4 14.5 6.5 11.75 9" />
    <path d="M14.5 11.5h-11" />
    <path d="M6.25 9 3.5 11.5 6.25 14" />
  </ToolSvg>
);

export const UiIconAlert: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M9 3 15.5 14.5H2.5L9 3Z" />
    <path d="M9 7.25v3.25" />
    <circle cx="9" cy="12.6" r="0.65" fill="currentColor" stroke="none" />
  </ToolSvg>
);

export const UiIconHome: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3 8.5 9 3.25 15 8.5" />
    <path d="M4.75 7.25V15h8.5V7.25" />
  </ToolSvg>
);

export const UiIconSettings: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="9" cy="9" r="2.5" />
    <path d="M9 2.5v2" />
    <path d="M9 13.5v2" />
    <path d="M2.5 9h2" />
    <path d="M13.5 9h2" />
    <path d="M4.4 4.4l1.4 1.4" />
    <path d="M12.2 12.2l1.4 1.4" />
    <path d="M13.6 4.4l-1.4 1.4" />
    <path d="M5.8 12.2l-1.4 1.4" />
  </ToolSvg>
);

export const UiIconVolumeOn: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3 7h2.75L9.5 4v10l-3.75-3H3V7Z" />
    <path d="M12.25 6.75a3.25 3.25 0 0 1 0 4.5" />
    <path d="M14.25 4.75a6 6 0 0 1 0 8.5" />
  </ToolSvg>
);

export const UiIconVolumeOff: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3 7h2.75L9.5 4v10l-3.75-3H3V7Z" />
    <path d="M12 7l3.5 4" />
    <path d="M15.5 7 12 11" />
  </ToolSvg>
);

export const UiIconHelp: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="9" cy="9" r="6.25" />
    <path d="M7.25 7.1a1.9 1.9 0 0 1 3.55.8c0 1.25-1.8 1.55-1.8 2.6" />
    <circle cx="9" cy="12.75" r="0.65" fill="currentColor" stroke="none" />
  </ToolSvg>
);

export const UiIconImage: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.75" y="3.25" width="12.5" height="11.5" rx="1.25" />
    <circle cx="6.5" cy="6.75" r="1" fill="currentColor" stroke="none" />
    <path d="M3.5 12.75 7.25 9.25l2.75 2.5 2-1.75 2.5 2.5" />
  </ToolSvg>
);

export const UiIconMenu: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M3.25 5.25h11.5" />
    <path d="M3.25 9h11.5" />
    <path d="M3.25 12.75h11.5" />
  </ToolSvg>
);

export const UiIconUndock: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <path d="M10.5 3.25h4.25V7.5" />
    <path d="M14.75 3.25 8.5 9.5" />
    <path d="M13.5 10.5v3a1.25 1.25 0 0 1-1.25 1.25H4.5A1.25 1.25 0 0 1 3.25 13.5V5.75A1.25 1.25 0 0 1 4.5 4.5h3" />
  </ToolSvg>
);

export const UiIconDockBottom: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <rect x="2.75" y="3.25" width="12.5" height="11.5" rx="1.25" />
    <path d="M2.75 10.5h12.5" />
  </ToolSvg>
);

export const UiIconGlobe: React.FC<ToolIconProps> = (p) => (
  <ToolSvg {...p}>
    <circle cx="9" cy="9" r="6.25" />
    <path d="M2.75 9h12.5" />
    <ellipse cx="9" cy="9" rx="3" ry="6.25" />
  </ToolSvg>
);

/* ================= UNIFIED LOOKUP HELPER ================= */

export function renderStudioToolIcon(
  tool: StudioTool,
  size = 16,
  className = '',
): React.ReactNode {
  switch (tool) {
    case 'crop':
      return <ToolIconCrop size={size} className={className} />;
    case 'selectRect':
      return <ToolIconSelectRect size={size} className={className} />;
    case 'wand':
      return <ToolIconMagicWand size={size} className={className} />;
    case 'selectColor':
      return <ToolIconColorSelect size={size} className={className} />;
    case 'move':
      return <ToolIconMove size={size} className={className} />;
    case 'pan':
      return <ToolIconHand size={size} className={className} />;
    case 'zoom':
      return <ToolIconZoom size={size} className={className} />;
    case 'pencil':
      return <ToolIconPencil size={size} className={className} />;
    case 'eraser':
      return <ToolIconEraser size={size} className={className} />;
    case 'fill':
      return <ToolIconFill size={size} className={className} />;
    case 'line':
      return <ToolIconLine size={size} className={className} />;
    case 'rect':
      return <ToolIconRect size={size} className={className} />;
    case 'ellipse':
      return <ToolIconEllipse size={size} className={className} />;
    case 'eyedropper':
      return <ToolIconEyedropper size={size} className={className} />;
    case 'replaceColor':
      return <ToolIconColorReplace size={size} className={className} />;
    case 'protectMask':
      return <ToolIconProtectMask size={size} className={className} />;
    case 'bgPick':
      return <ToolIconBgRemove size={size} className={className} />;
  }
}
