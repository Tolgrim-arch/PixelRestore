import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {hexToRgba, rgbaToHex} from '../engine/color';
import {RGBA} from '../engine/types';
import {Locale, translate, TranslationKey, useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {
  renderStudioToolIcon,
  StudioTool,
  ToolIconResetColors,
  ToolIconSwapColors,
  UiIconMinus,
  UiIconPlus,
} from './ToolIcons';

export interface ToolMetadata {
  id: StudioTool;
  label: string;
  shortcut?: string;
  description: string;
}

export interface ToolGroupDef {
  id: string;
  title: string;
  items: ToolMetadata[];
}

export const STUDIO_TOOL_GROUPS: readonly ToolGroupDef[] = [
  {
    id: 'selection-transform',
    title: 'Selección, recorte y transformación',
    items: [
      {
        id: 'crop',
        label: 'Recorte',
        shortcut: 'C',
        description:
          'Recorta la imagen importada o el resultado lógico 1:1 con tiradores precisos.',
      },
      {
        id: 'selectRect',
        label: 'Selección rectangular',
        shortcut: 'M',
        description:
          'Delimita una región rectangular para restringir trazos, mover o borrar píxeles.',
      },
      {
        id: 'wand',
        label: 'Varita mágica',
        shortcut: 'W',
        description:
          'Selecciona áreas contiguas de color similar según la tolerancia configurada.',
      },
      {
        id: 'selectColor',
        label: 'Selección por color',
        shortcut: 'S',
        description:
          'Selecciona en todo el lienzo todos los píxeles coincidentes con un color.',
      },
      {
        id: 'move',
        label: 'Mover selección',
        shortcut: 'V',
        description:
          'Desplaza los píxeles de la selección activa con precisión de cuadrícula 1:1.',
      },
      {
        id: 'pan',
        label: 'Desplazar / Mano',
        shortcut: 'H',
        description:
          'Mueve la vista del lienzo sin editar píxeles (también Espacio + arrastrar).',
      },
      {
        id: 'zoom',
        label: 'Zoom',
        shortcut: 'Z',
        description:
          'Acerca con clic izquierdo o aleja con Alt + clic o clic derecho en el lienzo.',
      },
    ],
  },
  {
    id: 'draw',
    title: 'Edición y dibujo de píxeles',
    items: [
      {
        id: 'pencil',
        label: 'Lápiz',
        shortcut: 'B',
        description:
          'Dibuja píxeles exactos en la cuadrícula lógica sin antialiasing.',
      },
      {
        id: 'eraser',
        label: 'Borrador',
        shortcut: 'E',
        description:
          'Elimina píxeles a transparencia total respetando la máscara de protección.',
      },
      {
        id: 'fill',
        label: 'Relleno / Cubeta',
        shortcut: 'G',
        description:
          'Rellena regiones por color o borra fondos transparentes con clic derecho.',
      },
    ],
  },
  {
    id: 'shapes',
    title: 'Formas geométricas',
    items: [
      {
        id: 'line',
        label: 'Línea',
        shortcut: 'L',
        description:
          'Traza líneas rectas Bresenham exactas de 1px sin suavizado ni desenfoque.',
      },
      {
        id: 'rect',
        label: 'Rectángulo',
        shortcut: 'U',
        description:
          'Dibuja rectángulos en contorno o rellenos alineados a la cuadrícula lógica.',
      },
      {
        id: 'ellipse',
        label: 'Elipse',
        shortcut: 'O',
        description:
          'Traza elipses y círculos exactos en resolución lógica 1:1 sin antialiasing.',
      },
    ],
  },
  {
    id: 'color-sampling',
    title: 'Muestreo y manipulación de colores',
    items: [
      {
        id: 'eyedropper',
        label: 'Cuentagotas',
        shortcut: 'I',
        description:
          'Muestrea un color del lienzo hacia primario, secundario o fondo a borrar.',
      },
      {
        id: 'replaceColor',
        label: 'Reemplazar color',
        shortcut: 'R',
        description:
          'Reemplaza globalmente el color pulsado por el color primario según tolerancia.',
      },
    ],
  },
  {
    id: 'repair',
    title: 'Corrección y restauración',
    items: [
      {
        id: 'protectMask',
        label: 'Máscara de protección',
        shortcut: 'P',
        description:
          'Protege detalles críticos de 1px frente a restauración automática o borrado.',
      },
      {
        id: 'bgPick',
        label: 'Quitar fondo',
        description:
          'Haz clic sobre el fondo del sprite para convertir ese color a transparencia.',
      },
    ],
  },
] as const;

const TOOL_GROUP_TITLE_KEYS: Record<string, TranslationKey> = {
  'selection-transform': 'tool.group.selection',
  draw: 'tool.group.draw',
  shapes: 'tool.group.shapes',
  'color-sampling': 'tool.group.color',
  repair: 'tool.group.repair',
};

const TOOL_LABEL_KEYS: Record<StudioTool, TranslationKey> = {
  crop: 'tool.crop.label',
  selectRect: 'tool.selectRect.label',
  wand: 'tool.wand.label',
  selectColor: 'tool.selectColor.label',
  move: 'tool.move.label',
  pan: 'tool.pan.label',
  zoom: 'tool.zoom.label',
  pencil: 'tool.pencil.label',
  eraser: 'tool.eraser.label',
  fill: 'tool.fill.label',
  line: 'tool.line.label',
  rect: 'tool.rect.label',
  ellipse: 'tool.ellipse.label',
  eyedropper: 'tool.eyedropper.label',
  replaceColor: 'tool.replaceColor.label',
  protectMask: 'tool.protectMask.label',
  bgPick: 'tool.bgPick.label',
};

const TOOL_DESC_KEYS: Record<StudioTool, TranslationKey> = {
  crop: 'tool.crop.desc',
  selectRect: 'tool.selectRect.desc',
  wand: 'tool.wand.desc',
  selectColor: 'tool.selectColor.desc',
  move: 'tool.move.desc',
  pan: 'tool.pan.desc',
  zoom: 'tool.zoom.desc',
  pencil: 'tool.pencil.desc',
  eraser: 'tool.eraser.desc',
  fill: 'tool.fill.desc',
  line: 'tool.line.desc',
  rect: 'tool.rect.desc',
  ellipse: 'tool.ellipse.desc',
  eyedropper: 'tool.eyedropper.desc',
  replaceColor: 'tool.replaceColor.desc',
  protectMask: 'tool.protectMask.desc',
  bgPick: 'tool.bgPick.desc',
};

export function getToolLabel(tool: StudioTool, locale?: Locale): string {
  return translate(TOOL_LABEL_KEYS[tool], undefined, locale);
}

export function getToolDescription(tool: StudioTool, locale?: Locale): string {
  return translate(TOOL_DESC_KEYS[tool], undefined, locale);
}

export const STUDIO_TOOL_META_MAP: Record<StudioTool, ToolMetadata> =
  STUDIO_TOOL_GROUPS.reduce(
    (acc, grp) => {
      for (const item of grp.items) {
        acc[item.id] = item;
      }
      return acc;
    },
    {} as Record<StudioTool, ToolMetadata>,
  );

interface FloatingTooltipData {
  name: string;
  shortcut?: string;
  description: string;
  left: number;
  top: number;
}

export interface ToolRailProps {
  activeTool: StudioTool;
  onSelectTool: (tool: StudioTool) => void;
  primaryColor: RGBA;
  secondaryColor: RGBA;
  onChangePrimaryColor: (rgba: RGBA) => void;
  onChangeSecondaryColor: (rgba: RGBA) => void;
  onSwapColors: () => void;
  onResetColors: () => void;
  /** Focused workspace tool subset or 'all' for full rail */
  workspaceToolFilter?: readonly StudioTool[] | 'all';
  /** Whether the user toggled "show all tools" inside a focused workspace */
  showAllTools?: boolean;
  onToggleShowAllTools?: () => void;
  /** Whether the active workspace displays FG/BG swatches by default */
  showColorSwatches?: boolean;
  disableTooltips?: boolean;
}

const HOVER_DELAY_MS = 160;

export const ToolRail: React.FC<ToolRailProps> = ({
  activeTool,
  onSelectTool,
  primaryColor,
  secondaryColor,
  onChangePrimaryColor,
  onChangeSecondaryColor,
  onSwapColors,
  onResetColors,
  workspaceToolFilter: workspaceToolFilterProp,
  showAllTools = false,
  onToggleShowAllTools,
  showColorSwatches = true,
  disableTooltips = false,
}: ToolRailProps) => {
  const {locale, t} = useI18n();
  const workspaceToolFilter: readonly StudioTool[] | 'all' =
    workspaceToolFilterProp ?? 'all';
  const [tooltip, setTooltip] = useState<FloatingTooltipData | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const hideTooltip = useCallback(() => {
    clearTimer();
    setTooltip(null);
  }, [clearTimer]);

  const computeAnchor = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const maxW = 220;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - maxW - 8, Math.round(rect.right + 8)),
    );
    const rawCenterY = rect.top + rect.height / 2;
    const clampedTop = Math.max(
      40,
      Math.min(window.innerHeight - 44, Math.round(rawCenterY)),
    );
    return {left, top: clampedTop};
  };

  const showTooltipFor = useCallback(
    (
      el: HTMLElement,
      meta: {name: string; shortcut?: string; description: string},
      immediate: boolean,
    ) => {
      if (disableTooltips) return;
      clearTimer();
      const {left, top} = computeAnchor(el);
      const next: FloatingTooltipData = {
        name: meta.name,
        shortcut: meta.shortcut,
        description: meta.description,
        left,
        top,
      };
      if (immediate) {
        setTooltip(next);
      } else {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setTooltip(next);
        }, HOVER_DELAY_MS);
      }
    },
    [disableTooltips, clearTimer],
  );

  const primaryHex = rgbaToHex(primaryColor[0], primaryColor[1], primaryColor[2]);
  const secondaryHex = rgbaToHex(
    secondaryColor[0],
    secondaryColor[1],
    secondaryColor[2],
  );

  const isWorkspaceFiltered = workspaceToolFilter !== 'all';
  const isShowingAll = !isWorkspaceFiltered || showAllTools;

  const visibleGroups = useMemo<readonly ToolGroupDef[]>(() => {
    if (typeof workspaceToolFilter === 'string' || showAllTools) {
      return STUDIO_TOOL_GROUPS;
    }
    const allowed = new Set<StudioTool>(workspaceToolFilter);
    return STUDIO_TOOL_GROUPS.map((grp) => ({
      ...grp,
      items: grp.items.filter((item) => allowed.has(item.id)),
    })).filter((grp) => grp.items.length > 0);
  }, [showAllTools, workspaceToolFilter]);

  const activeToolHiddenByFilter = useMemo(() => {
    if (typeof workspaceToolFilter === 'string' || showAllTools) return false;
    return !workspaceToolFilter.includes(activeTool);
  }, [showAllTools, workspaceToolFilter, activeTool]);

  const shouldRenderSwatches = isShowingAll || showColorSwatches;

  return (
    <>
      <aside
        aria-label={t('tool.railAria')}
        onMouseLeave={hideTooltip}
        className="w-[40px] min-w-[40px] max-w-[40px] h-full flex flex-col items-center bg-[var(--bg-base)] border-r border-[var(--border-subtle)] shrink-0 z-10 select-none">
        {/* Groups 1–5: Scrollable compact tool rail (focused per workspace or expanded) */}
        <div
          onScroll={hideTooltip}
          className="flex-1 min-h-0 w-full flex flex-col items-center py-1.5 overflow-y-auto overflow-x-hidden touch-auto studio-scrollbar-none">
          {visibleGroups.map((group, gIdx) => {
            const groupTitle = TOOL_GROUP_TITLE_KEYS[group.id]
              ? t(TOOL_GROUP_TITLE_KEYS[group.id])
              : group.title;
            return (
            <React.Fragment key={group.id}>
              {gIdx > 0 && (
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  className="w-[26px] h-[1px] bg-[var(--border-subtle)] mx-2 my-1 shrink-0"
                />
              )}
              <div
                role="group"
                aria-label={groupTitle}
                className="flex flex-col items-center gap-[2px] w-full shrink-0">
                {group.items.map((tool) => {
                  const isActive = activeTool === tool.id;
                  const toolLabel = getToolLabel(tool.id, locale);
                  const toolDesc = getToolDescription(tool.id, locale);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      aria-label={
                        tool.shortcut ? `${toolLabel} (${tool.shortcut})` : toolLabel
                      }
                      aria-pressed={isActive}
                      onClick={() => {
                        hideTooltip();
                        onSelectTool(tool.id);
                      }}
                      onMouseEnter={(e) =>
                        showTooltipFor(
                          e.currentTarget,
                          {
                            name: toolLabel,
                            shortcut: tool.shortcut,
                            description: toolDesc,
                          },
                          false,
                        )
                      }
                      onMouseLeave={hideTooltip}
                      onFocus={(e) =>
                        showTooltipFor(
                          e.currentTarget,
                          {
                            name: toolLabel,
                            shortcut: tool.shortcut,
                            description: toolDesc,
                          },
                          true,
                        )
                      }
                      onBlur={hideTooltip}
                      className={`relative w-[30px] h-[30px] rounded-[3px] border inline-flex items-center justify-center shrink-0 transition-colors duration-100 ${
                        isActive
                          ? 'pr-btn-tool-active'
                          : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]'
                      }`}>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-[4px] bottom-[4px] w-[2px] rounded-r-[1px] bg-[var(--accent)] pointer-events-none"
                        />
                      )}
                      {renderStudioToolIcon(tool.id, 16)}
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
            );
          })}
        </div>

        {/* Subtle Expand-All / Focused-Workspace Tool Toggle (only in focused workspaces) */}
        {isWorkspaceFiltered && onToggleShowAllTools && (
          <div className="shrink-0 w-full flex flex-col items-center py-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]">
            <button
              type="button"
              aria-label={
                showAllTools ? t('tool.focusedView') : t('tool.showAllTools')
              }
              aria-pressed={showAllTools}
              onClick={() => {
                hideTooltip();
                onToggleShowAllTools();
              }}
              onMouseEnter={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  showAllTools
                    ? {
                        name: t('tool.focusedView'),
                        description: t('tool.focusedViewDesc'),
                      }
                    : {
                        name: t('tool.showAllTools'),
                        description: activeToolHiddenByFilter
                          ? t('tool.showAllToolsHiddenActive', {
                              tool: getToolLabel(activeTool, locale),
                            })
                          : t('tool.showAllToolsDesc'),
                      },
                  false,
                )
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  showAllTools
                    ? {
                        name: t('tool.focusedView'),
                        description: t('tool.focusedViewDesc'),
                      }
                    : {
                        name: t('tool.showAllTools'),
                        description: t('tool.showAllToolsDesc'),
                      },
                  true,
                )
              }
              onBlur={hideTooltip}
              className={`relative w-[30px] h-[24px] rounded-[3px] border inline-flex items-center justify-center transition-colors duration-100 cursor-pointer ${
                showAllTools
                  ? 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--accent)]'
                  : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-control)] hover:text-[var(--text-primary)]'
              }`}>
              {activeToolHiddenByFilter && !showAllTools && (
                <span
                  aria-hidden="true"
                  className="absolute top-[2px] right-[2px] w-[5px] h-[5px] rounded-full bg-[var(--accent)] pointer-events-none"
                />
              )}
              {showAllTools ? <UiIconMinus size={14} /> : <UiIconPlus size={14} />}
            </button>
          </div>
        )}

        {/* Group 6: Pinned Primary / Secondary Color Swatches + Swap (X) & Reset (D) */}
        {shouldRenderSwatches && (
        <div
          role="group"
          aria-label={t('tool.colorsGroupAria')}
          className="shrink-0 w-full flex flex-col items-center gap-1.5 pt-2 pb-2 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]">
          {/* Overlapping 18x18 Primary & Secondary Swatches */}
          <div className="relative w-[28px] h-[28px] shrink-0">
            {/* Secondary (background) swatch — bottom-right */}
            <label
              aria-label={`${t('tool.secondaryColor')} ${secondaryHex}`}
              onMouseEnter={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.secondaryColor'),
                    description: t('tool.secondaryColorDesc', {hex: secondaryHex}),
                  },
                  false,
                )
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.secondaryColor'),
                    description: t('tool.secondaryColorDesc', {hex: secondaryHex}),
                  },
                  true,
                )
              }
              onBlur={hideTooltip}
              onClick={hideTooltip}
              className="absolute bottom-0 right-0 w-[18px] h-[18px] rounded-[3px] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer overflow-hidden transition-colors duration-100"
              style={{
                backgroundColor: secondaryHex,
                boxShadow: `inset 0 0 0 1px ${TOKENS.bgCanvas}`,
              }}>
              <input
                type="color"
                aria-label={t('tool.secondaryColorAria')}
                value={secondaryHex}
                onChange={(e) => onChangeSecondaryColor(hexToRgba(e.target.value, 255))}
                className="opacity-0 w-full h-full cursor-pointer"
              />
            </label>

            {/* Primary (foreground) swatch — top-left */}
            <label
              aria-label={`${t('tool.primaryColor')} ${primaryHex}`}
              onMouseEnter={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.primaryColor'),
                    description: t('tool.primaryColorDesc', {hex: primaryHex}),
                  },
                  false,
                )
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.primaryColor'),
                    description: t('tool.primaryColorDesc', {hex: primaryHex}),
                  },
                  true,
                )
              }
              onBlur={hideTooltip}
              onClick={hideTooltip}
              className="absolute top-0 left-0 w-[18px] h-[18px] rounded-[3px] border border-[var(--border-strong)] hover:border-[var(--text-primary)] cursor-pointer overflow-hidden transition-colors duration-100 z-[1]"
              style={{
                backgroundColor: primaryHex,
                boxShadow: `inset 0 0 0 1px ${TOKENS.bgCanvas}`,
              }}>
              <input
                type="color"
                aria-label={t('tool.primaryColorAria')}
                value={primaryHex}
                onChange={(e) => onChangePrimaryColor(hexToRgba(e.target.value, 255))}
                className="opacity-0 w-full h-full cursor-pointer"
              />
            </label>
          </div>

          {/* Compact Swap (X) & Reset (D) SVG Utility Buttons */}
          <div className="flex items-center justify-center gap-0.5 w-full px-1">
            <button
              type="button"
              aria-label={`${t('tool.swapColors')} (X)`}
              onClick={() => {
                hideTooltip();
                onSwapColors();
              }}
              onMouseEnter={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.swapColors'),
                    shortcut: 'X',
                    description: t('tool.swapColorsDesc'),
                  },
                  false,
                )
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.swapColors'),
                    shortcut: 'X',
                    description: t('tool.swapColorsDesc'),
                  },
                  true,
                )
              }
              onBlur={hideTooltip}
              className="w-[16px] h-[18px] rounded-[3px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] transition-colors duration-100">
              <ToolIconSwapColors size={14} />
            </button>

            <button
              type="button"
              aria-label={`${t('tool.resetColors')} (D)`}
              onClick={() => {
                hideTooltip();
                onResetColors();
              }}
              onMouseEnter={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.resetColors'),
                    shortcut: 'D',
                    description: t('tool.resetColorsDesc'),
                  },
                  false,
                )
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                showTooltipFor(
                  e.currentTarget,
                  {
                    name: t('tool.resetColors'),
                    shortcut: 'D',
                    description: t('tool.resetColorsDesc'),
                  },
                  true,
                )
              }
              onBlur={hideTooltip}
              className="w-[16px] h-[18px] rounded-[3px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control)] transition-colors duration-100">
              <ToolIconResetColors size={14} />
            </button>
          </div>
        </div>
        )}
      </aside>

      {/* Rich Floating Studio Tooltip (position: fixed — never clips, zero layout shift) */}
      {tooltip && !disableTooltips && (
        <div
          role="tooltip"
          style={{
            left: `${tooltip.left}px`,
            top: `${tooltip.top}px`,
            boxShadow: TOKENS.shadowFloating,
          }}
          className="pointer-events-none fixed -translate-y-1/2 z-50 max-w-[220px] rounded-[4px] bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-2.5 py-1.5 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2.5">
            <span className="text-[12px] font-semibold leading-tight text-[var(--text-primary)]">
              {tooltip.name}
            </span>
            {tooltip.shortcut && (
              <kbd className="font-mono text-[11px] font-medium leading-none px-1.5 py-0.5 rounded-[3px] bg-[var(--bg-control)] border border-[var(--border-subtle)] text-[var(--text-primary)] shrink-0">
                {tooltip.shortcut}
              </kbd>
            )}
          </div>
          <p className="text-[11px] leading-snug text-[var(--text-secondary)] m-0 whitespace-normal">
            {tooltip.description}
          </p>
        </div>
      )}
    </>
  );
};
