import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {hexToRgba} from '../engine/color';
import {
  bufferToBlob,
  buildZipBlob,
  exportPaletteGPL,
  exportPaletteHEX,
  exportPaletteJSON,
  exportPalettePNG,
  packSpriteSheetAndAtlas,
} from '../engine/export';
import {
  BackdropMode,
  PaletteEntry,
  PixelBuffer,
  SpriteSlice,
} from '../engine/types';
import {useI18n} from '../i18n';
import {getPlatformAdapter} from '../platform/platformAdapter';
import {sanitizeExportBaseName} from '../services/documentNaming';
import {TOKENS} from '../styles/tokens';
import {gameAudio} from '../utils/helper';
import {
  CheckerSize,
  ColorControl,
  CompactSelect,
  drawBackdropOnCanvas,
  getCachedOffscreenCanvas,
  getCheckerCellPx,
  normalizeHexColor,
  NumericField,
  SegmentedControl,
} from './StudioUI';
import {UiIconClose, UiIconCopy, UiIconDownload} from './ToolIcons';

export type ExportFormatId = 'png' | 'webp' | 'spritesheet' | 'zip' | 'palette';
export type PaletteExportExt = 'gpl' | 'json' | 'hex' | 'png';
export type ExportTransparencyMode = 'alpha' | 'flatten';
export type ExportScopeId = 'current' | 'batch';

export interface ExportDialogProps {
  documentName: string;
  logicalBuffer: PixelBuffer;
  sourceBuffer: PixelBuffer;
  palette: PaletteEntry[];
  slices: SpriteSlice[];
  backdrop: BackdropMode;
  customBackdropColor: string;
  checkerSize: CheckerSize;
  onExportSuccess: (message: string, markSaved: boolean) => void;
  onClose: () => void;
}

const FORMAT_OPTIONS: ReadonlyArray<{value: ExportFormatId; label: string}> = [
  {value: 'png', label: 'PNG sin pérdida (1:1 / Nx)'},
  {value: 'webp', label: 'WebP sin pérdida'},
  {value: 'spritesheet', label: 'Spritesheet + Atlas JSON'},
  {value: 'zip', label: 'Paquete completo (ZIP)'},
  {value: 'palette', label: 'Paleta (.GPL / .JSON / .HEX / .PNG)'},
];

const QUICK_SCALES = [1, 2, 4, 8, 16] as const;

function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function flattenBufferOverColor(
  buf: PixelBuffer,
  hexColor: string,
): PixelBuffer {
  const [br, bg, bb] = hexToRgba(normalizeHexColor(hexColor, '#131518'), 255);
  const out = new Uint8ClampedArray(buf.data.length);
  for (let i = 0; i < buf.data.length; i += 4) {
    const a = buf.data[i + 3] / 255;
    const inv = 1 - a;
    out[i] = Math.round(buf.data[i] * a + br * inv);
    out[i + 1] = Math.round(buf.data[i + 1] * a + bg * inv);
    out[i + 2] = Math.round(buf.data[i + 2] * a + bb * inv);
    out[i + 3] = 255;
  }
  return {width: buf.width, height: buf.height, data: out};
}

function bufferHasAlpha(buf: PixelBuffer): boolean {
  for (let i = 3; i < buf.data.length; i += 4) {
    if (buf.data[i] < 250) return true;
  }
  return false;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({
  documentName,
  logicalBuffer,
  sourceBuffer,
  palette,
  slices,
  backdrop,
  customBackdropColor,
  checkerSize,
  onExportSuccess,
  onClose,
}) => {
  const {t} = useI18n();
  const titleId = useId();
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const formatOptions = useMemo<
    ReadonlyArray<{value: ExportFormatId; label: string}>
  >(
    () => [
      {value: 'png', label: t('export.fmt.png')},
      {value: 'webp', label: t('export.fmt.webp')},
      {value: 'spritesheet', label: t('export.fmt.spritesheet')},
      {value: 'zip', label: t('export.fmt.zip')},
      {value: 'palette', label: t('export.fmt.palette')},
    ],
    [t],
  );
  const priorFocusRef = useRef<HTMLElement | null>(null);

  const selectedSlices = useMemo(
    () => slices.filter((sl) => sl.selected !== false),
    [slices],
  );
  const hasSelectedBatch = selectedSlices.length > 0;

  const [fileName, setFileName] = useState<string>(() =>
    sanitizeExportBaseName(documentName),
  );
  const [format, setFormat] = useState<ExportFormatId>('png');
  const [paletteExt, setPaletteExt] = useState<PaletteExportExt>('gpl');
  const [scale, setScale] = useState<number>(1);
  const [transparencyMode, setTransparencyMode] =
    useState<ExportTransparencyMode>('alpha');
  const [flattenColor, setFlattenColor] = useState<string>('#131518');
  const [scope, setScope] = useState<ExportScopeId>('current');

  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatusText, setExportStatusText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clipboardFeedback, setClipboardFeedback] = useState<string | null>(
    null,
  );

  // Focus restore on unmount
  useEffect(() => {
    const active = document.activeElement;
    priorFocusRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    return () => {
      const prev = priorFocusRef.current;
      if (prev && prev.isConnected) prev.focus();
    };
  }, []);

  // Effective prepared buffer for single-image preview / PNG / WebP / clipboard
  const preparedBuffer = useMemo(
    () =>
      transparencyMode === 'flatten'
        ? flattenBufferOverColor(logicalBuffer, flattenColor)
        : logicalBuffer,
    [logicalBuffer, transparencyMode, flattenColor],
  );

  const sourceHasAlpha = useMemo(
    () => bufferHasAlpha(logicalBuffer),
    [logicalBuffer],
  );

  const effectiveScale = format === 'palette' ? 1 : scale;
  const outputW = logicalBuffer.width * effectiveScale;
  const outputH = logicalBuffer.height * effectiveScale;

  // Render crisp pixel-exact nearest-neighbor preview onto left-column canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const size = 248;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = TOKENS.bgCanvas;
    ctx.fillRect(0, 0, size, size);

    const pad = 16;
    const avail = size - pad * 2;
    const fitScale = Math.min(
      avail / Math.max(1, preparedBuffer.width),
      avail / Math.max(1, preparedBuffer.height),
    );
    const dw = Math.max(1, Math.round(preparedBuffer.width * fitScale));
    const dh = Math.max(1, Math.round(preparedBuffer.height * fitScale));
    const dx = Math.floor((size - dw) / 2);
    const dy = Math.floor((size - dh) / 2);

    if (transparencyMode === 'flatten') {
      ctx.fillStyle = normalizeHexColor(flattenColor, '#131518');
      ctx.fillRect(dx, dy, dw, dh);
    } else {
      drawBackdropOnCanvas(
        ctx,
        dx,
        dy,
        dw,
        dh,
        backdrop,
        customBackdropColor,
        getCheckerCellPx(checkerSize),
      );
    }

    const off = getCachedOffscreenCanvas(preparedBuffer);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, dx, dy, dw, dh);

    ctx.strokeStyle = TOKENS.borderSubtle;
    ctx.lineWidth = 1;
    ctx.strokeRect(dx - 0.5, dy - 0.5, dw + 1, dh + 1);
    ctx.restore();
  }, [
    preparedBuffer,
    transparencyMode,
    flattenColor,
    backdrop,
    customBackdropColor,
    checkerSize,
  ]);

  // Compute real live byte size estimate (debounced cleanly for PNG/WebP/Palette)
  useEffect(() => {
    let cancelled = false;
    setIsEstimating(true);
    const timer = window.setTimeout(async () => {
      try {
        if (format === 'png' || format === 'webp') {
          const mime = format === 'webp' ? 'image/webp' : 'image/png';
          const blob = await bufferToBlob(preparedBuffer, scale, mime);
          if (!cancelled) setEstimatedBytes(blob.size);
        } else if (format === 'palette') {
          if (paletteExt === 'png') {
            const blob = await exportPalettePNG(palette);
            if (!cancelled) setEstimatedBytes(blob.size);
          } else {
            const txt =
              paletteExt === 'gpl'
                ? exportPaletteGPL(palette, fileName || 'pixelrestore')
                : paletteExt === 'hex'
                  ? exportPaletteHEX(palette)
                  : exportPaletteJSON(palette, fileName || 'pixelrestore');
            if (!cancelled) setEstimatedBytes(new TextEncoder().encode(txt).length);
          }
        } else {
          // Approximate ZIP / Spritesheet size from current 1x/Nx PNG
          const baseBlob = await bufferToBlob(preparedBuffer, scale, 'image/png');
          const mult =
            scope === 'batch' && hasSelectedBatch
              ? selectedSlices.length * 1.15
              : 1.25;
          if (!cancelled) setEstimatedBytes(Math.round(baseBlob.size * mult));
        }
      } catch {
        if (!cancelled) setEstimatedBytes(null);
      } finally {
        if (!cancelled) setIsEstimating(false);
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    preparedBuffer,
    format,
    paletteExt,
    scale,
    palette,
    fileName,
    scope,
    hasSelectedBatch,
    selectedSlices.length,
  ]);

  const cleanBaseName = useMemo(() => {
    const cleaned = fileName
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\.[^.]+$/, '');
    return cleaned || 'sprite_pixelrestore';
  }, [fileName]);

  const prepareSliceForExport = useCallback(
    (sl: SpriteSlice): SpriteSlice => {
      const baseBuf = sl.restored ?? sl.source;
      const finalBuf =
        transparencyMode === 'flatten'
          ? flattenBufferOverColor(baseBuf, flattenColor)
          : baseBuf;
      return {
        ...sl,
        restored: finalBuf,
      };
    },
    [transparencyMode, flattenColor],
  );

  const handleCopyClipboard = useCallback(async () => {
    setErrorMsg(null);
    setClipboardFeedback(null);
    try {
      const blob = await bufferToBlob(preparedBuffer, scale, 'image/png');
      const res = await getPlatformAdapter().clipboard.writePngBlob(blob);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        setErrorMsg(res.error ?? t('export.copyFailed'));
        return;
      }
      gameAudio.playConfirmSelect();
      setClipboardFeedback(
        t('export.copiedToast', {scale, w: outputW, h: outputH}),
      );
    } catch {
      gameAudio.playErrorBuzz();
      setErrorMsg(t('export.copyError'));
    }
  }, [preparedBuffer, scale, outputW, outputH, t]);

  const handleRunExport = useCallback(async () => {
    if (isExporting) return;
    setErrorMsg(null);
    setClipboardFeedback(null);
    setIsExporting(true);

    const platform = getPlatformAdapter();
    try {
      const useBatch = scope === 'batch' && hasSelectedBatch;
      const targetSlices: SpriteSlice[] = useBatch
        ? selectedSlices.map(prepareSliceForExport)
        : [
            {
              id: 'current_doc',
              name: cleanBaseName,
              x: 0,
              y: 0,
              w: preparedBuffer.width,
              h: preparedBuffer.height,
              source: sourceBuffer,
              restored: preparedBuffer,
              status: 'completed',
            },
          ];

      if (format === 'png' || format === 'webp') {
        const mime = format === 'webp' ? 'image/webp' : 'image/png';
        if (useBatch) {
          setExportStatusText(
            t('export.packingBatch', {
              count: targetSlices.length,
              fmt: format.toUpperCase(),
              scale,
            }),
          );
          const files: Array<{name: string; data: Uint8Array}> = [];
          for (let i = 0; i < targetSlices.length; i++) {
            const sl = targetSlices[i];
            const blob = await bufferToBlob(
              sl.restored ?? sl.source,
              scale,
              mime,
            );
            files.push({
              name: `${sl.name}_${scale}x.${format}`,
              data: new Uint8Array(await blob.arrayBuffer()),
            });
          }
          const zipBlob = buildZipBlob(files);
          const res = await platform.files.saveBlob(
            zipBlob,
            `${cleanBaseName}_batch_${scale}x.zip`,
            'application/zip',
          );
          if (!res.ok) throw new Error(res.error);
          gameAudio.playLevelUpStinger();
          onExportSuccess(
            t('export.batchExported', {
              fmt: format.toUpperCase(),
              scale,
              count: targetSlices.length,
            }),
            true,
          );
          onClose();
          return;
        }

        setExportStatusText(
          t('export.encoding', {
            fmt: format.toUpperCase(),
            scale,
            w: outputW,
            h: outputH,
          }),
        );
        const blob = await bufferToBlob(preparedBuffer, scale, mime);
        const suffix = scale === 1 ? '1x' : `${scale}x`;
        const outName = `${cleanBaseName}_${suffix}.${format}`;
        const res = await platform.files.saveBlob(blob, outName, mime);
        if (!res.ok) throw new Error(res.error);
        gameAudio.playConfirmSelect();
        onExportSuccess(
          t('export.exportedFile', {
            fmt: format.toUpperCase(),
            scaleLabel: scale === 1 ? '1:1' : `${scale}×`,
            name: outName,
            w: outputW,
            h: outputH,
          }),
          true,
        );
        onClose();
        return;
      }

      if (format === 'spritesheet') {
        setExportStatusText(t('export.generatingSheet'));
        const {sheet, atlasJson} = packSpriteSheetAndAtlas(targetSlices, scale);
        const sheetBlob = await bufferToBlob(sheet, 1, 'image/png');
        const enc = new TextEncoder();
        const files = [
          {
            name: `${cleanBaseName}_spritesheet_${scale}x.png`,
            data: new Uint8Array(await sheetBlob.arrayBuffer()),
          },
          {
            name: `${cleanBaseName}_atlas_${scale}x.json`,
            data: enc.encode(atlasJson),
          },
        ];
        const zipBlob = buildZipBlob(files);
        const res = await platform.files.saveBlob(
          zipBlob,
          `${cleanBaseName}_spritesheet_atlas_${scale}x.zip`,
          'application/zip',
        );
        if (!res.ok) throw new Error(res.error);
        gameAudio.playLevelUpStinger();
        onExportSuccess(
          t('export.sheetExported', {w: sheet.width, h: sheet.height}),
          true,
        );
        onClose();
        return;
      }

      if (format === 'zip') {
        setExportStatusText(t('export.buildingZip'));
        const enc = new TextEncoder();
        const files: Array<{name: string; data: Uint8Array}> = [];
        for (const sl of targetSlices) {
          const blob = await bufferToBlob(
            sl.restored ?? sl.source,
            scale,
            'image/png',
          );
          files.push({
            name: `sprites/${sl.name}.png`,
            data: new Uint8Array(await blob.arrayBuffer()),
          });
        }
        const {sheet, atlasJson} = packSpriteSheetAndAtlas(targetSlices, scale);
        const sheetBlob = await bufferToBlob(sheet, 1, 'image/png');
        files.push({
          name: `${cleanBaseName}_spritesheet.png`,
          data: new Uint8Array(await sheetBlob.arrayBuffer()),
        });
        files.push({
          name: `${cleanBaseName}_atlas.json`,
          data: enc.encode(atlasJson),
        });
        files.push({
          name: `${cleanBaseName}_palette.gpl`,
          data: enc.encode(exportPaletteGPL(palette, cleanBaseName)),
        });
        const zipBlob = buildZipBlob(files);
        const res = await platform.files.saveBlob(
          zipBlob,
          `${cleanBaseName}_pixelrestore_pack_${scale}x.zip`,
          'application/zip',
        );
        if (!res.ok) throw new Error(res.error);
        gameAudio.playLevelUpStinger();
        onExportSuccess(
          t('export.zipExported', {count: files.length, scale}),
          true,
        );
        onClose();
        return;
      }

      // Palette export (.gpl / .json / .hex / .png)
      setExportStatusText(
        t('export.exportingPalette', {fmt: paletteExt.toUpperCase()}),
      );
      let res;
      if (paletteExt === 'png') {
        const blob = await exportPalettePNG(palette);
        res = await platform.files.saveBlob(
          blob,
          `${cleanBaseName}_palette.png`,
          'image/png',
        );
      } else if (paletteExt === 'gpl') {
        const txt = exportPaletteGPL(palette, cleanBaseName);
        res = await platform.files.saveBlob(
          new Blob([txt], {type: 'text/plain'}),
          `${cleanBaseName}.gpl`,
          'text/plain',
        );
      } else if (paletteExt === 'hex') {
        const txt = exportPaletteHEX(palette);
        res = await platform.files.saveBlob(
          new Blob([txt], {type: 'text/plain'}),
          `${cleanBaseName}.hex`,
          'text/plain',
        );
      } else {
        const txt = exportPaletteJSON(palette, cleanBaseName);
        res = await platform.files.saveBlob(
          new Blob([txt], {type: 'application/json'}),
          `${cleanBaseName}_palette.json`,
          'application/json',
        );
      }
      if (!res.ok) throw new Error(res.error);
      gameAudio.playConfirmSelect();
      onExportSuccess(
        t('export.paletteExported', {
          fmt: paletteExt.toUpperCase(),
          count: palette.length,
        }),
        false,
      );
      onClose();
    } catch (err) {
      gameAudio.playErrorBuzz();
      setErrorMsg(
        err instanceof Error ? err.message : t('export.unexpectedError'),
      );
    } finally {
      setIsExporting(false);
      setExportStatusText(null);
    }
  }, [
    isExporting,
    scope,
    hasSelectedBatch,
    selectedSlices,
    prepareSliceForExport,
    cleanBaseName,
    preparedBuffer,
    sourceBuffer,
    format,
    scale,
    outputW,
    outputH,
    palette,
    paletteExt,
    onExportSuccess,
    onClose,
    t,
  ]);

  // Escape & Enter keyboard handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        const el = e.target as HTMLElement | null;
        if (el && el.tagName === 'BUTTON') return;
        e.preventDefault();
        void handleRunExport();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, handleRunExport]);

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
      className="absolute inset-0 z-[70] flex items-center justify-center p-3 overflow-y-auto touch-auto select-none">
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pr-popover w-full max-w-[760px] max-h-[calc(100%-20px)] flex flex-col overflow-hidden">
        {/* Unified 36px Flat Dialog Header */}
        <div className="h-[36px] min-h-[36px] flex items-center justify-between gap-2 px-4 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id={titleId}
              className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {t('export.title')}
            </h2>
            <span className="font-mono text-[11px] text-[var(--text-muted)] truncate">
              {t('export.subtitle')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('export.closeAria')}
            className="pr-btn-ghost !w-[24px] !h-[24px] !p-0 shrink-0">
            <UiIconClose size={14} />
          </button>
        </div>

        {/* Two-Column Flat Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col md:flex-row gap-4 text-[12px]">
          {/* LEFT COLUMN: Live Nearest-Neighbor Preview & Telemetry */}
          <div className="md:w-[264px] shrink-0 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="pr-subtitle">{t('export.preview1x')}</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                {t('export.exactScale', {scale: effectiveScale})}
              </span>
            </div>

            <div className="w-full flex items-center justify-center p-2 rounded-[3px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <canvas
                ref={previewCanvasRef}
                style={{
                  width: '248px',
                  height: '248px',
                  imageRendering: 'pixelated',
                }}
                className="pr-pixel-canvas block max-w-full"
              />
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-[11px]">
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[var(--text-secondary)]">
                  {t('export.resolution')}
                </span>
                <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                  {logicalBuffer.width}×{logicalBuffer.height} → {outputW}×{outputH} px
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[var(--text-secondary)]">
                  {t('export.scale')}
                </span>
                <span className="font-mono tabular-nums text-[var(--text-primary)]">
                  {effectiveScale}×
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[var(--text-secondary)]">
                  {t('export.transparency')}
                </span>
                <span className="font-mono text-[var(--text-primary)] truncate">
                  {transparencyMode === 'flatten'
                    ? t('export.bgColor', {
                        hex: normalizeHexColor(flattenColor, '#131518'),
                      })
                    : sourceHasAlpha
                      ? t('inspector.alphaActive')
                      : t('inspector.alphaOpaque')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-[var(--text-secondary)]">
                  {t('export.estSize')}
                </span>
                <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                  {isEstimating
                    ? t('export.calculating')
                    : formatByteSize(estimatedBytes ?? 0)}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Export Configuration */}
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            {/* Filename */}
            <div className="space-y-1">
              <label
                htmlFor="pr-export-filename"
                className="text-[11px] font-medium text-[var(--text-secondary)] block">
                {t('export.filename')}
              </label>
              <input
                id="pr-export-filename"
                type="text"
                autoFocus
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder={t('export.filenamePlaceholder')}
                className="pr-input w-full font-mono"
              />
            </div>

            {/* Format Selector */}
            <CompactSelect<ExportFormatId>
              label={t('export.format')}
              value={format}
              options={formatOptions}
              onChange={(next) => {
                setFormat(next);
                setErrorMsg(null);
              }}
            />

            {/* Palette format sub-selector */}
            {format === 'palette' && (
              <div className="space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  {t('export.paletteExt', {count: palette.length})}
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(['gpl', 'json', 'hex', 'png'] as PaletteExportExt[]).map(
                    (ext) => (
                      <button
                        key={ext}
                        type="button"
                        onClick={() => setPaletteExt(ext)}
                        className={`pr-btn pr-btn-sm font-mono uppercase ${
                          paletteExt === ext ? 'pr-btn-active' : ''
                        }`}>
                        .{ext}
                      </button>
                    ),
                  )}
                </div>
              </div>
            )}

            {/* Nearest-Neighbor Scale */}
            {format !== 'palette' && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                  {t('export.nnScale')}
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {QUICK_SCALES.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScale(sc)}
                      className={`h-[26px] rounded-[3px] border font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                        scale === sc
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}>
                      {sc}×
                    </button>
                  ))}
                </div>
                <NumericField
                  label={t('export.customIntegerScale')}
                  layout="inline"
                  value={scale}
                  min={1}
                  max={32}
                  step={1}
                  defaultValue={1}
                  unit="×"
                  onChange={setScale}
                />
              </div>
            )}

            {/* Transparency Mode */}
            {format !== 'palette' && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <SegmentedControl<ExportTransparencyMode>
                  label={t('export.transparency')}
                  value={transparencyMode}
                  defaultValue="alpha"
                  options={[
                    {value: 'alpha', label: t('export.keepAlpha')},
                    {value: 'flatten', label: t('export.flattenColor')},
                  ]}
                  onChange={setTransparencyMode}
                />
                {transparencyMode === 'flatten' && (
                  <ColorControl
                    label={t('export.solidBgColor')}
                    value={flattenColor}
                    defaultValue="#131518"
                    onChange={setFlattenColor}
                  />
                )}
              </div>
            )}

            {/* Scope Selector */}
            {format !== 'palette' && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                  {t('export.scope')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScope('current')}
                    className={`px-2.5 py-2 rounded-[3px] border text-left transition-colors cursor-pointer ${
                      scope === 'current'
                        ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)]'
                        : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}>
                    <div className="text-[12px] font-medium text-[var(--text-primary)]">
                      {t('export.scopeCurrent')}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                      {t('export.scopeCurrentDesc', {
                        w: logicalBuffer.width,
                        h: logicalBuffer.height,
                      })}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!hasSelectedBatch}
                    data-studio-tip={
                      hasSelectedBatch
                        ? t('export.scopeBatchTip', {
                            count: selectedSlices.length,
                          })
                        : t('export.scopeBatchDisabledTip')
                    }
                    onClick={() => setScope('batch')}
                    className={`px-2.5 py-2 rounded-[3px] border text-left transition-colors ${
                      !hasSelectedBatch
                        ? 'bg-[var(--bg-base)] border-[var(--border-subtle)] opacity-60 cursor-not-allowed'
                        : scope === 'batch'
                          ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-l-2 border-l-[var(--accent)] cursor-pointer'
                          : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer'
                    }`}>
                    <div className="text-[12px] font-medium text-[var(--text-primary)]">
                      {t('export.scopeBatch', {count: selectedSlices.length})}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {hasSelectedBatch
                        ? t('export.scopeBatchDesc', {
                            count: selectedSlices.length,
                          })
                        : t('export.scopeBatchEmpty')}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Inline Status / Clipboard Feedback / Recoverable Error */}
            {exportStatusText && (
              <div className="px-2.5 py-1.5 rounded-[3px] bg-[var(--bg-base)] border border-[var(--accent)] text-[11px] font-mono text-[var(--text-primary)]">
                {exportStatusText}
              </div>
            )}

            {clipboardFeedback && (
              <div
                style={{
                  borderColor: TOKENS.semanticOk,
                  backgroundColor: TOKENS.semanticOkMuted,
                }}
                className="px-2.5 py-1.5 rounded-[3px] border text-[11px] text-[var(--text-primary)]">
                {clipboardFeedback}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  borderColor: TOKENS.semanticError,
                  backgroundColor: TOKENS.semanticErrorMuted,
                }}
                className="px-2.5 py-2 rounded-[3px] border text-[11px] text-[var(--text-primary)] leading-snug">
                <strong className="block font-semibold mb-0.5">
                  {t('export.opFailed')}
                </strong>
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Unified 44px Flat Dialog Footer */}
        <div className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            disabled={isExporting || format === 'palette'}
            onClick={() => void handleCopyClipboard()}
            className="pr-btn">
            <UiIconCopy size={14} className="text-[var(--text-secondary)]" />
            <span>{t('export.copyClipboard')}</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="pr-btn">
              {t('export.cancel')}
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleRunExport()}
              style={{color: '#131518', WebkitTextFillColor: '#131518'}}
              className="pr-btn-primary !text-[#131518] font-semibold">
              <UiIconDownload size={14} className="!text-[#131518] shrink-0" />
              <span
                style={{color: '#131518', WebkitTextFillColor: '#131518'}}
                className="!text-[#131518] font-semibold">
                {isExporting ? t('export.exporting') : t('export.exportFile')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
