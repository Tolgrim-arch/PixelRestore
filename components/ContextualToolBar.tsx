import React from 'react';
import {hexToRgba, rgbaToHex} from '../engine/color';
import {
  CropRegion,
  CropTarget,
  PixelBuffer,
  Rect,
  RGBA,
  ViewMode,
} from '../engine/types';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {StudioCheckbox, StudioSlider} from './StudioUI';
import {renderStudioToolIcon, StudioTool} from './ToolIcons';
import {getToolLabel} from './ToolRail';

export type EyedropperTarget = 'primary' | 'secondary' | 'bg';
export type ProtectBrushMode = 'protect' | 'unprotect';

export interface ContextualToolBarProps {
  activeTool: StudioTool;
  viewMode: ViewMode;
  isReadOnlyView: boolean;

  // Overlay view quick control
  overlayOpacity: number;
  onOverlayOpacityChange: (val: number) => void;

  // Primary & secondary colors
  primaryColor: RGBA;
  secondaryColor: RGBA;
  onChangePrimaryColor: (rgba: RGBA) => void;
  onChangeSecondaryColor: (rgba: RGBA) => void;

  // Pencil / Eraser / Shapes
  brushSize: 1 | 2 | 3;
  onBrushSizeChange: (size: 1 | 2 | 3) => void;
  symH: boolean;
  symV: boolean;
  onToggleSymH: () => void;
  onToggleSymV: () => void;
  pixelPerfect: boolean;
  onTogglePixelPerfect: (checked: boolean) => void;
  rectFilled: boolean;
  onRectFilledChange: (filled: boolean) => void;

  // Fill / Bucket
  fillMode: 'paint' | 'erase';
  onFillModeChange: (mode: 'paint' | 'erase') => void;
  fillContiguous: boolean;
  onFillContiguousChange: (contiguous: boolean) => void;
  fillTolerance: number;
  onFillToleranceChange: (tol: number) => void;

  // Eyedropper
  eyedropperTarget: EyedropperTarget;
  onEyedropperTargetChange: (target: EyedropperTarget) => void;
  bgColor: RGBA | null;

  // Replace Color
  replaceTolerance: number;
  onReplaceToleranceChange: (tol: number) => void;

  // Selections (Rect / Wand / Color / Move)
  wandTolerance: number;
  onWandToleranceChange: (tol: number) => void;
  wandContiguous: boolean;
  onWandContiguousChange: (contiguous: boolean) => void;
  selectionActive: boolean;
  onEraseSelection: () => void;
  onInvertSelection: () => void;
  onClearSelection: () => void;

  // Crop
  cropTarget: CropTarget;
  onChangeCropTarget: (target: CropTarget) => void;
  sourceBuffer: PixelBuffer;
  logicalBuffer: PixelBuffer;
  cropRect: Rect | null;
  onCropFieldChange: (field: 'x' | 'y' | 'w' | 'h', val: number) => void;
  onCropAutoBounds: () => void;
  onAddCropRegion: () => void;
  savedCropRegions: CropRegion[];
  onExtractAllSavedCropRegions: () => void;
  onExtractSingleCrop: () => void;
  onApplyActiveCrop: () => void;
  onCancelCrop: () => void;
  isSourceCropped: boolean;
  masterSourceBuffer: PixelBuffer | null;
  onRestoreFullOriginal: () => void;

  // Protection Mask
  protectBrushSize: 1 | 2 | 3;
  onProtectBrushSizeChange: (size: 1 | 2 | 3) => void;
  protectMode: ProtectBrushMode;
  onProtectModeChange: (mode: ProtectBrushMode) => void;
  onClearProtectMask: () => void;

  // Background Pick Tool
  bgTolerance: number;
  onBgToleranceChange: (tol: number) => void;
  onAutoDetectBgColor: () => void;
  onApplyBackgroundRemoval: () => void;

  // Viewport Navigation (Pan / Zoom)
  zoom: number;
  onFitView: () => void;
  onCenterView?: () => void;
  onZoom1to1: () => void;
}

const InlineColorSwatch: React.FC<{
  rgba: RGBA;
  label?: string;
  editable?: boolean;
  onChange?: (rgba: RGBA) => void;
}> = ({rgba, label, editable = true, onChange}) => {
  const {t} = useI18n();
  const hex = rgbaToHex(rgba[0], rgba[1], rgba[2]);
  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      {label && (
        <span className="text-[11px] text-[var(--text-secondary)]">{label}</span>
      )}
      {editable && onChange ? (
        <label
          data-studio-tip={t('context.editColorTitle', {hex})}
          className="relative w-[16px] h-[16px] rounded-[3px] border border-[var(--border-strong)] hover:border-[var(--text-primary)] cursor-pointer overflow-hidden shrink-0 transition-colors duration-100"
          style={{
            backgroundColor: hex,
            boxShadow: `inset 0 0 0 1px ${TOKENS.bgCanvas}`,
          }}>
          <input
            type="color"
            aria-label={
              label
                ? t('context.chooseLabelAria', {label})
                : t('context.chooseColorAria')
            }
            value={hex}
            onChange={(e) => onChange(hexToRgba(e.target.value, 255))}
            className="opacity-0 w-full h-full cursor-pointer"
          />
        </label>
      ) : (
        <span
          className="w-[16px] h-[16px] rounded-[3px] border border-[var(--border-strong)] shrink-0"
          style={{
            backgroundColor: hex,
            boxShadow: `inset 0 0 0 1px ${TOKENS.bgCanvas}`,
          }}
        />
      )}
      <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)]">
        {hex}
      </span>
    </div>
  );
};

const SymmetryControls: React.FC<{
  symH: boolean;
  symV: boolean;
  onToggleSymH: () => void;
  onToggleSymV: () => void;
}> = ({symH, symV, onToggleSymH, onToggleSymV}) => {
  const {t} = useI18n();
  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      <span className="text-[11px] text-[var(--text-secondary)]">
        {t('context.symmetry')}
      </span>
      <button
        type="button"
        aria-pressed={symH}
        onClick={onToggleSymH}
        className={`pr-btn !h-[22px] !px-2 !text-[11px] font-mono ${
          symH ? 'pr-btn-active' : ''
        }`}>
        H
      </button>
      <button
        type="button"
        aria-pressed={symV}
        onClick={onToggleSymV}
        className={`pr-btn !h-[22px] !px-2 !text-[11px] font-mono ${
          symV ? 'pr-btn-active' : ''
        }`}>
        V
      </button>
    </div>
  );
};

const SizeSelector: React.FC<{
  value: 1 | 2 | 3;
  onChange: (size: 1 | 2 | 3) => void;
}> = ({value, onChange}) => {
  const {t} = useI18n();
  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <span className="text-[11px] text-[var(--text-secondary)]">
        {t('context.size')}
      </span>
      <div className="pr-segment">
        {([1, 2, 3] as const).map((sz) => (
          <button
            key={sz}
            type="button"
            onClick={() => onChange(sz)}
            className={`pr-segment-item !h-[20px] !px-1.5 font-mono !text-[11px] ${
              value === sz ? 'pr-segment-item-active' : ''
            }`}>
            {sz}px
          </button>
        ))}
      </div>
    </div>
  );
};

export const ContextualToolBar: React.FC<ContextualToolBarProps> = ({
  activeTool,
  viewMode,
  isReadOnlyView,
  overlayOpacity,
  onOverlayOpacityChange,
  primaryColor,
  secondaryColor,
  onChangePrimaryColor,
  onChangeSecondaryColor,
  brushSize,
  onBrushSizeChange,
  symH,
  symV,
  onToggleSymH,
  onToggleSymV,
  pixelPerfect,
  onTogglePixelPerfect,
  rectFilled,
  onRectFilledChange,
  fillMode,
  onFillModeChange,
  fillContiguous,
  onFillContiguousChange,
  fillTolerance,
  onFillToleranceChange,
  eyedropperTarget,
  onEyedropperTargetChange,
  bgColor,
  replaceTolerance,
  onReplaceToleranceChange,
  wandTolerance,
  onWandToleranceChange,
  wandContiguous,
  onWandContiguousChange,
  selectionActive,
  onEraseSelection,
  onInvertSelection,
  onClearSelection,
  cropTarget,
  onChangeCropTarget,
  sourceBuffer,
  logicalBuffer,
  cropRect,
  onCropFieldChange,
  onCropAutoBounds,
  onAddCropRegion,
  savedCropRegions,
  onExtractAllSavedCropRegions,
  onExtractSingleCrop,
  onApplyActiveCrop,
  onCancelCrop,
  isSourceCropped,
  masterSourceBuffer,
  onRestoreFullOriginal,
  protectBrushSize,
  onProtectBrushSizeChange,
  protectMode,
  onProtectModeChange,
  onClearProtectMask,
  bgTolerance,
  onBgToleranceChange,
  onAutoDetectBgColor,
  onApplyBackgroundRemoval,
  zoom,
  onFitView,
  onCenterView,
  onZoom1to1,
}) => {
  const {locale, t} = useI18n();
  const fullToolLabel = getToolLabel(activeTool, locale);
  const shortTitle =
    activeTool === 'selectRect'
      ? t('tool.selectRect.short')
      : activeTool === 'selectColor'
        ? t('tool.selectColor.short')
        : activeTool === 'replaceColor'
          ? t('tool.replaceColor.short')
          : activeTool === 'protectMask'
            ? t('tool.protectMask.short')
            : fullToolLabel;

  return (
    <div
      role="toolbar"
      aria-label={t('context.optionsAria', {tool: fullToolLabel})}
      className="h-[30px] min-h-[30px] max-h-[30px] w-full flex items-center flex-nowrap gap-2 px-2.5 bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] shrink-0 overflow-hidden text-[12px] z-20">
      <div className="flex-1 min-w-0 flex items-center flex-nowrap gap-2 overflow-x-auto overflow-y-hidden touch-auto studio-scrollbar-none whitespace-nowrap">
        {/* Active Tool Identity */}
        <div className="inline-flex items-center gap-1.5 pr-2 border-r border-[var(--border-subtle)] shrink-0">
          <span className="text-[var(--accent)] inline-flex items-center shrink-0">
            {renderStudioToolIcon(activeTool, 16)}
          </span>
          <span className="font-medium text-[12px] text-[var(--text-primary)]">
            {shortTitle}
          </span>
        </div>

        {/* Overlay quick opacity slider when overlay view is active */}
        {viewMode === 'overlay' && (
          <>
            <StudioSlider
              compact
              label={t('view.opacity')}
              min={0}
              max={100}
              step={5}
              defaultValue={50}
              value={Math.round(overlayOpacity * 100)}
              onChange={(v) => onOverlayOpacityChange(v / 100)}
              ariaLabel={t('view.overlayOpacityAria')}
              trackWidthClass="w-20"
              showReadout
              suffix="%"
              className="shrink-0"
            />
            <div className="pr-divider-v h-4" />
          </>
        )}

        {/* 1. LÁPIZ */}
        {activeTool === 'pencil' && (
          <>
            <SizeSelector value={brushSize} onChange={onBrushSizeChange} />
            <div className="pr-divider-v h-4" />
            <SymmetryControls
              symH={symH}
              symV={symV}
              onToggleSymH={onToggleSymH}
              onToggleSymV={onToggleSymV}
            />
            <div className="pr-divider-v h-4" />
            <InlineColorSwatch
              rgba={primaryColor}
              onChange={onChangePrimaryColor}
            />
            <div className="pr-divider-v h-4" />
            <StudioCheckbox
              checked={pixelPerfect && brushSize === 1}
              onChange={onTogglePixelPerfect}
              label={t('context.pixelPerfect')}
              labelClassName="!text-[11px]"
              className="shrink-0"
            />
          </>
        )}

        {/* 2. BORRADOR */}
        {activeTool === 'eraser' && (
          <>
            <SizeSelector value={brushSize} onChange={onBrushSizeChange} />
            <div className="pr-divider-v h-4" />
            <SymmetryControls
              symH={symH}
              symV={symV}
              onToggleSymH={onToggleSymH}
              onToggleSymV={onToggleSymV}
            />
          </>
        )}

        {/* 3. FILL / BUCKET */}
        {activeTool === 'fill' && (
          <>
            <div className="pr-segment shrink-0">
              <button
                type="button"
                onClick={() => onFillModeChange('paint')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  fillMode === 'paint' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.paint')}
              </button>
              <button
                type="button"
                onClick={() => onFillModeChange('erase')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  fillMode === 'erase' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.eraseBg')}
              </button>
            </div>
            <div className="pr-divider-v h-4" />
            <div className="pr-segment shrink-0">
              <button
                type="button"
                onClick={() => onFillContiguousChange(true)}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  fillContiguous ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.contiguous')}
              </button>
              <button
                type="button"
                onClick={() => onFillContiguousChange(false)}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  !fillContiguous ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.global')}
              </button>
            </div>
            <div className="pr-divider-v h-4" />
            <StudioSlider
              compact
              label={t('context.tolerance')}
              value={Math.min(60, fillTolerance)}
              min={0}
              max={60}
              defaultValue={12}
              onChange={onFillToleranceChange}
              trackWidthClass="w-20"
              showReadout
              className="shrink-0"
            />
            {fillMode === 'paint' && (
              <>
                <div className="pr-divider-v h-4" />
                <InlineColorSwatch
                  rgba={primaryColor}
                  onChange={onChangePrimaryColor}
                />
              </>
            )}
            <span className="hidden xl:inline text-[11px] font-mono text-[var(--text-muted)]">
              {t('context.rightClickErase')}
            </span>
          </>
        )}

        {/* 4. LINE / RECT / ELLIPSE */}
        {(activeTool === 'line' ||
          activeTool === 'rect' ||
          activeTool === 'ellipse') && (
          <>
            <InlineColorSwatch
              rgba={primaryColor}
              onChange={onChangePrimaryColor}
            />
            <div className="pr-divider-v h-4" />
            <SymmetryControls
              symH={symH}
              symV={symV}
              onToggleSymH={onToggleSymH}
              onToggleSymV={onToggleSymV}
            />
            {activeTool === 'rect' && (
              <>
                <div className="pr-divider-v h-4" />
                <div className="pr-segment shrink-0">
                  <button
                    type="button"
                    onClick={() => onRectFilledChange(false)}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      !rectFilled ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('context.outline')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRectFilledChange(true)}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      rectFilled ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('context.filled')}
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* 5. EYEDROPPER */}
        {activeTool === 'eyedropper' && (
          <>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {t('context.target')}
            </span>
            <div className="pr-segment shrink-0">
              <button
                type="button"
                onClick={() => onEyedropperTargetChange('primary')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  eyedropperTarget === 'primary' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.primary')}
              </button>
              <button
                type="button"
                onClick={() => onEyedropperTargetChange('secondary')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  eyedropperTarget === 'secondary' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.secondary')}
              </button>
              <button
                type="button"
                onClick={() => onEyedropperTargetChange('bg')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  eyedropperTarget === 'bg' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.bgToErase')}
              </button>
            </div>
            <div className="pr-divider-v h-4" />
            {eyedropperTarget === 'secondary' ? (
              <InlineColorSwatch
                rgba={secondaryColor}
                onChange={onChangeSecondaryColor}
              />
            ) : eyedropperTarget === 'bg' ? (
              bgColor ? (
                <InlineColorSwatch rgba={bgColor} editable={false} />
              ) : (
                <span className="text-[11px] text-[var(--text-muted)]">
                  {t('context.noBgColor')}
                </span>
              )
            ) : (
              <InlineColorSwatch
                rgba={primaryColor}
                onChange={onChangePrimaryColor}
              />
            )}
          </>
        )}

        {/* 6. COLOR REPLACE */}
        {activeTool === 'replaceColor' && (
          <>
            <InlineColorSwatch
              label={t('context.target')}
              rgba={primaryColor}
              onChange={onChangePrimaryColor}
            />
            <div className="pr-divider-v h-4" />
            <StudioSlider
              compact
              label={t('context.tolerance')}
              value={replaceTolerance}
              min={0}
              max={60}
              defaultValue={8}
              onChange={onReplaceToleranceChange}
              trackWidthClass="w-20"
              showReadout
              className="shrink-0"
            />
          </>
        )}

        {/* 7. RECTANGULAR SELECTION */}
        {activeTool === 'selectRect' && (
          <>
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onEraseSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.delete')}{' '}
              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                {t('shortcut.delete')}
              </span>
            </button>
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onInvertSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.invert')}
            </button>
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onClearSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.deselect')}{' '}
              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                Esc
              </span>
            </button>
          </>
        )}

        {/* 8. MAGIC WAND / COLOR SELECT */}
        {(activeTool === 'wand' || activeTool === 'selectColor') && (
          <>
            <StudioSlider
              compact
              label={t('context.tolerance')}
              value={Math.min(60, wandTolerance)}
              min={0}
              max={60}
              defaultValue={16}
              onChange={onWandToleranceChange}
              trackWidthClass="w-20"
              showReadout
              className="shrink-0"
            />
            {activeTool === 'wand' ? (
              <>
                <div className="pr-divider-v h-4" />
                <div className="pr-segment shrink-0">
                  <button
                    type="button"
                    onClick={() => onWandContiguousChange(true)}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      wandContiguous ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('context.contiguous')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onWandContiguousChange(false)}
                    className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                      !wandContiguous ? 'pr-segment-item-active' : ''
                    }`}>
                    {t('context.global')}
                  </button>
                </div>
              </>
            ) : (
              <span className="font-mono text-[11px] text-[var(--text-secondary)] shrink-0">
                {t('context.scopeGlobal')}
              </span>
            )}
            <div className="pr-divider-v h-4" />
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onEraseSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.delete')}
            </button>
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onInvertSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.invert')}
            </button>
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onClearSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.deselect')}
            </button>
          </>
        )}

        {/* 9. MOVE SELECTION */}
        {activeTool === 'move' && (
          <>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {selectionActive
                ? t('context.dragSelection')
                : t('context.noSelection')}
            </span>
            <div className="pr-divider-v h-4" />
            <button
              type="button"
              disabled={!selectionActive}
              onClick={onClearSelection}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.deselect')}
            </button>
          </>
        )}

        {/* 10. CROP */}
        {activeTool === 'crop' && (
          <>
            <div className="pr-segment shrink-0">
              <button
                type="button"
                onClick={() => onChangeCropTarget('source')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  cropTarget === 'source' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.imported')}
              </button>
              <button
                type="button"
                onClick={() => onChangeCropTarget('logical')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  cropTarget === 'logical' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.logical1x')}
              </button>
            </div>
            <div className="pr-divider-v h-4" />
            {(() => {
              const tBuf = cropTarget === 'source' ? sourceBuffer : logicalBuffer;
              const r = cropRect ?? {x: 0, y: 0, w: tBuf.width, h: tBuf.height};
              return (
                <div className="inline-flex items-center gap-1.5 shrink-0 font-mono tabular-nums text-[11px]">
                  <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <span>X</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, tBuf.width - 1)}
                      value={r.x}
                      aria-label={t('context.cropXAria')}
                      onChange={(e) => onCropFieldChange('x', Number(e.target.value))}
                      className="pr-input !h-[22px] w-[44px] !px-1.5 font-mono tabular-nums !text-[11px]"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <span>Y</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, tBuf.height - 1)}
                      value={r.y}
                      aria-label={t('context.cropYAria')}
                      onChange={(e) => onCropFieldChange('y', Number(e.target.value))}
                      className="pr-input !h-[22px] w-[44px] !px-1.5 font-mono tabular-nums !text-[11px]"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <span className="font-sans">{t('context.width')}</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, tBuf.width - r.x)}
                      value={r.w}
                      aria-label={t('context.cropWAria')}
                      onChange={(e) => onCropFieldChange('w', Number(e.target.value))}
                      className="pr-input !h-[22px] w-[46px] !px-1.5 font-mono tabular-nums font-semibold !text-[11px]"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <span className="font-sans">{t('context.height')}</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, tBuf.height - r.y)}
                      value={r.h}
                      aria-label={t('context.cropHAria')}
                      onChange={(e) => onCropFieldChange('h', Number(e.target.value))}
                      className="pr-input !h-[22px] w-[46px] !px-1.5 font-mono tabular-nums font-semibold !text-[11px]"
                    />
                  </label>
                </div>
              );
            })()}
            <div className="pr-divider-v h-4" />
            <button
              type="button"
              onClick={onCropAutoBounds}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.autoTrim')}
            </button>
            <button
              type="button"
              onClick={onAddCropRegion}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.addRegion')}
            </button>
            {savedCropRegions.length > 0 && (
              <button
                type="button"
                onClick={onExtractAllSavedCropRegions}
                className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
                {t('context.extractCount', {count: savedCropRegions.length})}
              </button>
            )}
            <button
              type="button"
              onClick={onExtractSingleCrop}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.extract')}
            </button>
            <button
              type="button"
              onClick={onApplyActiveCrop}
              className="pr-btn-primary !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.apply')}
            </button>
            <button
              type="button"
              onClick={onCancelCrop}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.cancel')}
            </button>
            {isSourceCropped && masterSourceBuffer && (
              <button
                type="button"
                onClick={onRestoreFullOriginal}
                className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
                {t('context.restoreFullOriginal')}
              </button>
            )}
          </>
        )}

        {/* 11. PROTECTION MASK */}
        {activeTool === 'protectMask' && (
          <>
            <SizeSelector
              value={protectBrushSize}
              onChange={onProtectBrushSizeChange}
            />
            <div className="pr-divider-v h-4" />
            <div className="pr-segment shrink-0">
              <button
                type="button"
                onClick={() => onProtectModeChange('protect')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  protectMode === 'protect' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.protect')}
              </button>
              <button
                type="button"
                onClick={() => onProtectModeChange('unprotect')}
                className={`pr-segment-item !h-[20px] !px-2 !text-[11px] ${
                  protectMode === 'unprotect' ? 'pr-segment-item-active' : ''
                }`}>
                {t('context.unprotect')}
              </button>
            </div>
            <div className="pr-divider-v h-4" />
            <button
              type="button"
              onClick={onClearProtectMask}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.clearMask')}
            </button>
          </>
        )}

        {/* 12. BACKGROUND REMOVAL */}
        {activeTool === 'bgPick' && (
          <>
            {bgColor && <InlineColorSwatch rgba={bgColor} editable={false} />}
            <StudioSlider
              compact
              label={t('context.tolerance')}
              value={bgTolerance}
              min={1}
              max={100}
              defaultValue={18}
              suffix="%"
              onChange={onBgToleranceChange}
              trackWidthClass="w-20"
              showReadout
              className="shrink-0"
            />
            <button
              type="button"
              onClick={onAutoDetectBgColor}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.autoTrim')}
            </button>
            <button
              type="button"
              onClick={onApplyBackgroundRemoval}
              className="pr-btn-primary !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.apply')}
            </button>
          </>
        )}

        {/* 13. HAND / ZOOM */}
        {(activeTool === 'pan' || activeTool === 'zoom') && (
          <>
            <button
              type="button"
              onClick={onFitView}
              data-studio-tip={t('context.fitTooltip')}
              className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
              {t('context.fit')}
            </button>
            {onCenterView && (
              <button
                type="button"
                onClick={onCenterView}
                data-studio-tip={t('context.centerTooltip')}
                className="pr-btn !h-[22px] !px-2 !text-[11px] shrink-0">
                {t('context.center')}
              </button>
            )}
            <button
              type="button"
              onClick={onZoom1to1}
              data-studio-tip={t('context.native1xTooltip')}
              className={`pr-btn !h-[22px] !px-2 font-mono !text-[11px] shrink-0 ${
                viewMode === 'native1x' ? 'pr-btn-active' : ''
              }`}>
              1:1
            </button>
            <div className="pr-divider-v h-4" />
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)] shrink-0">
              {Math.round((viewMode === 'native1x' ? 1 : zoom) * 100)}%
            </span>
            <span className="hidden lg:inline text-[11px] text-[var(--text-muted)]">
              {activeTool === 'zoom'
                ? t('context.zoomHint')
                : t('context.panHint')}
            </span>
          </>
        )}
      </div>

      {/* Fixed-width flat status indicator cleanly aligned on far right */}
      <div className="ml-auto shrink-0 pl-2.5 border-l border-[var(--border-subtle)] hidden sm:flex items-center">
        {activeTool === 'crop' && viewMode !== 'slider' && viewMode !== 'sideBySide' ? (
          <span className="inline-flex items-center justify-end gap-1.5 w-[88px] font-mono text-[11px] text-[var(--text-primary)]">
            <i className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
            {t('context.statusCrop')}
          </span>
        ) : isReadOnlyView ? (
          <span className="inline-flex items-center justify-end gap-1.5 w-[88px] font-mono text-[11px] text-[var(--text-secondary)]">
            <i className="w-1.5 h-1.5 rounded-full bg-[var(--semantic-warn)] shrink-0" />
            {t('context.statusInspection')}
          </span>
        ) : (
          <span className="inline-flex items-center justify-end gap-1.5 w-[88px] font-mono text-[11px] text-[var(--text-primary)]">
            <i className="w-1.5 h-1.5 rounded-full bg-[var(--semantic-ok)] shrink-0" />
            {t('context.statusEditing')}
          </span>
        )}
      </div>
    </div>
  );
};
