import React, {useEffect, useRef, useState} from 'react';
import {SAMPLE_SPRITES} from '../constants';
import {BackdropMode, ViewMode} from '../engine/types';
import {BACKDROP_OPTIONS} from './StudioUI';
import {
  UiIconCheck,
  UiIconChevronRight,
  UiIconCopy,
  UiIconDownload,
  UiIconMenu,
  UiIconRedo,
  UiIconRestore,
  UiIconUndo,
} from './ToolIcons';

export type AuxPanelId = 'preview' | 'sprites' | 'history' | 'palette';
export type AuxPanelPlacement = 'docked' | 'floating' | 'hidden';

type MenuKey = 'archivo' | 'editar' | 'imagen' | 'vista' | 'ventana' | 'ayuda';

export interface DesktopMenuBarProps {
  // Archivo
  onImportImage: () => void;
  onPasteClipboard: () => void;
  onOpenSample: (sampleId: string) => void;
  onOpenProject: () => void;
  onSaveProject: () => void;
  onExportPng1x: () => void;
  onCopyPng1x: () => void;
  onExportZipAtlas: () => void;
  // Editar
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
  hasSelection: boolean;
  onEraseSelection: () => void;
  onInvertSelection: () => void;
  onClearSelection: () => void;
  // Imagen
  onAutoRestore: () => void;
  onCropImage: () => void;
  isSourceCropped: boolean;
  onRestoreFullOriginal: () => void;
  onAutoTrim: () => void;
  onTransformCanvas: (
    op: 'flipH' | 'flipV' | 'rotCCW' | 'rotCW' | 'center' | 'square' | 'pow2',
  ) => void;
  // Vista
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onFitView: () => void;
  onZoom100: () => void;
  tileMode: boolean;
  onToggleTileMode: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  backdrop: BackdropMode;
  onBackdropChange: (mode: BackdropMode) => void;
  // Ventana
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  bottomDockOpen: boolean;
  onToggleBottomDock: () => void;
  auxPanels: Record<AuxPanelId, AuxPanelPlacement>;
  onToggleAuxPanel: (id: AuxPanelId) => void;
  onResetWorkspace: () => void;
  // Ayuda / Studio Menu
  onOpenShortcuts: () => void;
  onOpenGuide: () => void;
  onOpenValidationSuite: () => void;
  onOpenGameMenu: () => void;
}

const VIEW_MENU_ITEMS: Array<{id: ViewMode; label: string}> = [
  {id: 'restored', label: 'Restaurado'},
  {id: 'original', label: 'Original'},
  {id: 'slider', label: 'Deslizador A/B'},
  {id: 'sideBySide', label: 'Lado a Lado'},
  {id: 'gridOverlay', label: 'Cuadrícula'},
  {id: 'defectMap', label: 'Defectos'},
  {id: 'diffMap', label: 'Diferencias'},
  {id: 'modifiedMap', label: 'Modificados'},
  {id: 'overlay', label: 'Superposición'},
  {id: 'native1x', label: 'Nativo 1:1'},
];

const TOP_MENUS: Array<{key: MenuKey; label: string}> = [
  {key: 'archivo', label: 'Archivo'},
  {key: 'editar', label: 'Editar'},
  {key: 'imagen', label: 'Imagen'},
  {key: 'vista', label: 'Vista'},
  {key: 'ventana', label: 'Ventana'},
  {key: 'ayuda', label: 'Ayuda'},
];

interface MenuItemRowProps {
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

const MenuItemRow: React.FC<MenuItemRowProps> = ({
  label,
  shortcut,
  checked,
  disabled,
  onClick,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="pr-menu-item">
    <span className="inline-flex items-center gap-2 min-w-0">
      <span
        aria-hidden="true"
        className={`w-3.5 inline-flex items-center justify-center shrink-0 ${
          checked ? 'text-[var(--accent)]' : 'opacity-0'
        }`}>
        <UiIconCheck size={12} />
      </span>
      <span className="truncate">{label}</span>
    </span>
    {shortcut && (
      <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
        {shortcut}
      </span>
    )}
  </button>
);

const MenuSeparator: React.FC = () => (
  <div className="pr-divider-h my-1 mx-1.5" />
);

export const DesktopMenuBar: React.FC<DesktopMenuBarProps> = ({
  onImportImage,
  onPasteClipboard,
  onOpenSample,
  onOpenProject,
  onSaveProject,
  onExportPng1x,
  onCopyPng1x,
  onExportZipAtlas,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenHistory,
  hasSelection,
  onEraseSelection,
  onInvertSelection,
  onClearSelection,
  onAutoRestore,
  onCropImage,
  isSourceCropped,
  onRestoreFullOriginal,
  onAutoTrim,
  onTransformCanvas,
  viewMode,
  onViewModeChange,
  onFitView,
  onZoom100,
  tileMode,
  onToggleTileMode,
  showGrid,
  onToggleGrid,
  backdrop,
  onBackdropChange,
  inspectorOpen,
  onToggleInspector,
  bottomDockOpen,
  onToggleBottomDock,
  auxPanels,
  onToggleAuxPanel,
  onResetWorkspace,
  onOpenShortcuts,
  onOpenGuide,
  onOpenValidationSuite,
  onOpenGameMenu,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [samplesSubOpen, setSamplesSubOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{left: number; top: number}>({
    left: 8,
    top: 28,
  });

  const barRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Partial<Record<MenuKey, HTMLButtonElement | null>>>({});

  const openMenuAt = (key: MenuKey) => {
    const btn = triggerRefs.current[key];
    if (btn) {
      const r = btn.getBoundingClientRect();
      const maxLeft = Math.max(4, window.innerWidth - 244);
      setMenuPos({
        left: Math.min(r.left, maxLeft),
        top: r.bottom + 1,
      });
    }
    setOpenMenu(key);
    setSamplesSubOpen(false);
  };

  const closeMenu = () => {
    setOpenMenu(null);
    setSamplesSubOpen(false);
  };

  const run = (fn: () => void) => {
    closeMenu();
    fn();
  };

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        barRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openMenu]);

  return (
    <>
      <header
        ref={barRef}
        className="w-full max-w-full overflow-x-hidden flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-1.5 gap-y-0.5 px-2 py-0.5 sm:py-0 sm:h-[28px] sm:min-h-[28px] sm:max-h-[28px] bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0 z-30 select-none">
        {/* Left: Compact 16x16 Brand Mark + True Desktop Drop-down Menus */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-0.5 min-w-0">
          <div
            data-studio-tip="PixelRestore — AI Pixel Art Repair"
            className="w-[16px] h-[16px] mr-1.5 rounded-[3px] bg-[var(--bg-control)] border border-[var(--border-subtle)] text-[var(--accent)] font-mono font-bold text-[9px] leading-none inline-flex items-center justify-center shrink-0">
            Px
          </div>

          {TOP_MENUS.map((m) => {
            const isOpen = openMenu === m.key;
            return (
              <button
                key={m.key}
                ref={(el) => {
                  triggerRefs.current[m.key] = el;
                }}
                type="button"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => {
                  if (isOpen) closeMenu();
                  else openMenuAt(m.key);
                }}
                onMouseEnter={() => {
                  if (openMenu && openMenu !== m.key) {
                    openMenuAt(m.key);
                  }
                }}
                className={`pr-menubar-trigger ${
                  isOpen ? 'pr-menubar-trigger-open' : ''
                }`}>
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Right: Compact 22px Utility Strip (1-click high-frequency actions, zero second header) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onAutoRestore}
            data-studio-tip="Ejecutar Auto Restore"
            className="pr-btn-primary !h-[22px] !px-2 !text-[11px] shrink-0">
            <UiIconRestore size={13} />
            <span className="max-[400px]:hidden">Auto Restore</span>
          </button>

          <div className="inline-flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              data-studio-tip="Deshacer (Ctrl+Z)"
              aria-label="Deshacer"
              className="pr-btn-ghost !h-[22px] !w-[22px] !p-0">
              <UiIconUndo size={14} />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              data-studio-tip="Rehacer (Ctrl+Y)"
              aria-label="Rehacer"
              className="pr-btn-ghost !h-[22px] !w-[22px] !p-0">
              <UiIconRedo size={14} />
            </button>
          </div>

          <div className="pr-divider-v h-3.5 hidden sm:block" />

          <button
            type="button"
            onClick={onExportPng1x}
            data-studio-tip="Exportar PNG 1:1 (Ctrl+S)"
            className="pr-btn !h-[22px] !px-2 !text-[11px] max-[480px]:hidden shrink-0">
            <UiIconDownload size={13} className="text-[var(--text-secondary)]" />
            <span className="font-mono">Exportar 1:1</span>
          </button>

          <button
            type="button"
            onClick={onCopyPng1x}
            data-studio-tip="Copiar PNG 1:1 al portapapeles"
            aria-label="Copiar PNG 1:1"
            className="pr-btn-ghost !h-[22px] !w-[22px] !p-0 max-[480px]:hidden shrink-0">
            <UiIconCopy size={14} />
          </button>

          <div className="pr-divider-v h-3.5 hidden sm:block" />

          <button
            type="button"
            onClick={onOpenGameMenu}
            aria-label="Abrir Menú de estudio"
            data-studio-tip="Menú de estudio (Audio, Assist, Atajos)"
            className="pr-btn-ghost !h-[22px] !px-1.5 !text-[11px] shrink-0">
            <UiIconMenu size={14} />
            <span className="max-[400px]:hidden">Menú</span>
          </button>
        </div>
      </header>

      {/* Fixed-position opaque desktop dropdown so overflow-x-hidden on header never clips */}
      {openMenu && (
        <div
          ref={dropdownRef}
          role="menu"
          style={{left: `${menuPos.left}px`, top: `${menuPos.top}px`}}
          className="pr-popover fixed z-50 min-w-[232px] max-w-[280px] p-1 select-none">
          {openMenu === 'archivo' && (
            <>
              <MenuItemRow
                label="Importar imagen..."
                shortcut="Ctrl+O"
                onClick={() => run(onImportImage)}
              />
              <MenuItemRow
                label="Pegar del portapapeles"
                shortcut="Ctrl+V"
                onClick={() => run(onPasteClipboard)}
              />

              {/* Nested Abrir muestra submenu */}
              <div
                className="relative"
                onMouseEnter={() => setSamplesSubOpen(true)}
                onMouseLeave={() => setSamplesSubOpen(false)}>
                <button
                  type="button"
                  onClick={() => setSamplesSubOpen((v) => !v)}
                  className="pr-menu-item">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-3 shrink-0" />
                    <span>Abrir muestra</span>
                  </span>
                  <UiIconChevronRight size={12} className="text-[var(--text-secondary)]" />
                </button>
                {samplesSubOpen && (
                  <div className="pr-popover absolute left-full top-0 ml-1 min-w-[186px] p-1 z-50">
                    {SAMPLE_SPRITES.map((sp) => (
                      <MenuItemRow
                        key={sp.id}
                        label={sp.label}
                        shortcut={`${sp.expectedW}×${sp.expectedH}`}
                        onClick={() => run(() => onOpenSample(sp.id))}
                      />
                    ))}
                  </div>
                )}
              </div>

              <MenuSeparator />
              <MenuItemRow
                label="Abrir proyecto (.pxr.json)..."
                onClick={() => run(onOpenProject)}
              />
              <MenuItemRow
                label="Guardar proyecto (.pxr.json)"
                onClick={() => run(onSaveProject)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Exportar PNG 1:1"
                shortcut="Ctrl+S"
                onClick={() => run(onExportPng1x)}
              />
              <MenuItemRow
                label="Copiar PNG 1:1"
                onClick={() => run(onCopyPng1x)}
              />
              <MenuItemRow
                label="Paquete ZIP / Atlas..."
                onClick={() => run(onExportZipAtlas)}
              />
            </>
          )}

          {openMenu === 'editar' && (
            <>
              <MenuItemRow
                label="Deshacer"
                shortcut="Ctrl+Z"
                disabled={!canUndo}
                onClick={() => run(onUndo)}
              />
              <MenuItemRow
                label="Rehacer"
                shortcut="Ctrl+Y"
                disabled={!canRedo}
                onClick={() => run(onRedo)}
              />
              <MenuItemRow
                label="Historial..."
                onClick={() => run(onOpenHistory)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Borrar selección"
                shortcut="Supr"
                disabled={!hasSelection}
                onClick={() => run(onEraseSelection)}
              />
              <MenuItemRow
                label="Invertir selección"
                disabled={!hasSelection}
                onClick={() => run(onInvertSelection)}
              />
              <MenuItemRow
                label="Deseleccionar"
                shortcut="Esc"
                disabled={!hasSelection}
                onClick={() => run(onClearSelection)}
              />
            </>
          )}

          {openMenu === 'imagen' && (
            <>
              <MenuItemRow
                label="Auto Restore"
                onClick={() => run(onAutoRestore)}
              />
              <MenuItemRow
                label="Recortar imagen"
                shortcut="C"
                onClick={() => run(onCropImage)}
              />
              <MenuItemRow
                label="Restaurar original completo"
                disabled={!isSourceCropped}
                onClick={() => run(onRestoreFullOriginal)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Recorte automático (Trim)"
                onClick={() => run(onAutoTrim)}
              />
              <MenuItemRow
                label="Voltear horizontal"
                onClick={() => run(() => onTransformCanvas('flipH'))}
              />
              <MenuItemRow
                label="Voltear vertical"
                onClick={() => run(() => onTransformCanvas('flipV'))}
              />
              <MenuItemRow
                label="Rotar 90° Izq."
                onClick={() => run(() => onTransformCanvas('rotCCW'))}
              />
              <MenuItemRow
                label="Rotar 90° Der."
                onClick={() => run(() => onTransformCanvas('rotCW'))}
              />
              <MenuItemRow
                label="Centrar sprite"
                onClick={() => run(() => onTransformCanvas('center'))}
              />
              <MenuItemRow
                label="Ajustar a cuadrado"
                onClick={() => run(() => onTransformCanvas('square'))}
              />
              <MenuItemRow
                label="Ajustar a Po2 (Potencia de 2)"
                onClick={() => run(() => onTransformCanvas('pow2'))}
              />
            </>
          )}

          {openMenu === 'vista' && (
            <>
              {VIEW_MENU_ITEMS.map((item) => (
                <MenuItemRow
                  key={item.id}
                  label={item.label}
                  checked={viewMode === item.id}
                  onClick={() => run(() => onViewModeChange(item.id))}
                />
              ))}
              <MenuSeparator />
              <MenuItemRow
                label="Ajustar en pantalla"
                shortcut="0"
                onClick={() => run(onFitView)}
              />
              <MenuItemRow
                label="Zoom 1:1 (100%)"
                shortcut="1"
                onClick={() => run(onZoom100)}
              />
              <MenuItemRow
                label="Mosaico 3×3"
                checked={tileMode}
                onClick={() => run(onToggleTileMode)}
              />
              <MenuItemRow
                label="Cuadrícula de píxeles"
                checked={showGrid}
                onClick={() => run(onToggleGrid)}
              />
              <MenuSeparator />
              {BACKDROP_OPTIONS.map((opt) => (
                <MenuItemRow
                  key={opt.id}
                  label={`Fondo: ${opt.label}`}
                  checked={backdrop === opt.id}
                  onClick={() => run(() => onBackdropChange(opt.id))}
                />
              ))}
            </>
          )}

          {openMenu === 'ventana' && (
            <>
              <MenuItemRow
                label="Inspector derecho"
                checked={inspectorOpen}
                onClick={() => run(onToggleInspector)}
              />
              <MenuItemRow
                label="Panel inferior acoplado"
                checked={bottomDockOpen}
                onClick={() => run(onToggleBottomDock)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Vista Previa / Animación"
                checked={auxPanels.preview !== 'hidden'}
                shortcut={auxPanels.preview === 'floating' ? 'Flot.' : undefined}
                onClick={() => run(() => onToggleAuxPanel('preview'))}
              />
              <MenuItemRow
                label="Cola de Sprites"
                checked={auxPanels.sprites !== 'hidden'}
                shortcut={auxPanels.sprites === 'floating' ? 'Flot.' : undefined}
                onClick={() => run(() => onToggleAuxPanel('sprites'))}
              />
              <MenuItemRow
                label="Historial"
                checked={auxPanels.history !== 'hidden'}
                shortcut={auxPanels.history === 'floating' ? 'Flot.' : undefined}
                onClick={() => run(() => onToggleAuxPanel('history'))}
              />
              <MenuItemRow
                label="Paleta rápida"
                checked={auxPanels.palette !== 'hidden'}
                shortcut={auxPanels.palette === 'floating' ? 'Flot.' : undefined}
                onClick={() => run(() => onToggleAuxPanel('palette'))}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Restablecer espacio de trabajo"
                onClick={() => run(onResetWorkspace)}
              />
            </>
          )}

          {openMenu === 'ayuda' && (
            <>
              <MenuItemRow
                label="Atajos de teclado"
                onClick={() => run(onOpenShortcuts)}
              />
              <MenuItemRow
                label="Guía rápida"
                onClick={() => run(onOpenGuide)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Suite de Validación (Test)"
                onClick={() => run(onOpenValidationSuite)}
              />
              <MenuSeparator />
              <MenuItemRow
                label="Menú de estudio..."
                shortcut="Esc"
                onClick={() => run(onOpenGameMenu)}
              />
            </>
          )}
        </div>
      )}
    </>
  );
};
