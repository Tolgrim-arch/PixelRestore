import React, {useMemo, useState} from 'react';
import {
  AnalysisReport,
  DefectKind,
  DetectedDefect,
  DiagnosticOverlayState,
  PipelineParams,
  ValidationTestResult,
  ViewMode,
} from '../engine/types';
import {
  translateAnalysisTag,
  translateDefectReason,
  translateValidationDegradation,
  translateValidationName,
  useI18n,
} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {gameAudio} from '../utils/helper';
import {
  CollapsibleSection,
  IntensityControl,
  ParameterTooltip,
  StudioCheckbox,
} from './StudioUI';
import {
  UiIconActivity,
  UiIconCheck,
  UiIconChevronDown,
  UiIconChevronRight,
  UiIconClose,
  UiIconEye,
  UiIconEyeOff,
} from './ToolIcons';

interface DefectCategorySpec {
  kind: DefectKind;
  label: string;
  color: string;
  tooltip: string;
}

const DEFECT_CATEGORIES: ReadonlyArray<DefectCategorySpec> = [
  {
    kind: 'isolated',
    label: 'Píxeles aislados sospechosos',
    color: TOKENS.semanticError,
    tooltip:
      'Píxeles solitarios sobre transparencia o atípicos rodeados por vecinos homogéneos en vecindad de 8 (excluye brillos 1 px protegidos).',
  },
  {
    kind: 'halo',
    label: 'Halos e interpolación',
    color: TOKENS.semanticWarn,
    tooltip:
      'Bordes claros o contaminados junto a contornos oscuros y transparencia exterior, típicos de escalado bilineal/bicúbico.',
  },
  {
    kind: 'brokenOutline',
    label: 'Contornos rotos y huecos',
    color: TOKENS.semanticOutline,
    tooltip:
      'Huecos de 1 px entre píxeles oscuros opuestos en el perímetro de la silueta.',
  },
  {
    kind: 'partialAlpha',
    label: 'Transparencias parciales',
    color: TOKENS.semanticAlpha,
    tooltip:
      'Píxeles con canal alfa semitransparente (12 < α < 240) que suelen producir bordes borrosos en motores 2D.',
  },
  {
    kind: 'jpegNoise',
    label: 'Ruido de compresión / Bloques',
    color: TOKENS.semanticError,
    tooltip:
      'Oscilaciones cromáticas leves concentradas en fronteras de bloques 8×8 características de compresión con pérdida.',
  },
];

const HeuristicMetricRow: React.FC<{
  label: string;
  value: React.ReactNode;
  valueColor?: string;
  tooltipTitle: string;
  tooltipDesc: string;
}> = ({label, value, valueColor, tooltipTitle, tooltipDesc}) => (
  <ParameterTooltip title={tooltipTitle} description={tooltipDesc}>
    <div className="flex items-center justify-between gap-2 py-1.5 leading-snug border-b border-[var(--border-subtle)]/50 last:border-b-0 text-[12px] cursor-help">
      <span className="text-[var(--text-secondary)] truncate inline-flex items-center gap-1.5 min-w-0">
        <span className="truncate">{label}</span>
        <span className="inline-flex items-center justify-center w-[14px] h-[14px] rounded-[3px] border border-[var(--border-subtle)] text-[9px] font-mono text-[var(--text-muted)] shrink-0">
          ?
        </span>
      </span>
      <span
        className="font-mono tabular-nums text-[12px] font-medium text-[var(--text-primary)] shrink-0"
        style={valueColor ? {color: valueColor} : undefined}>
        {value}
      </span>
    </div>
  </ParameterTooltip>
);

const MetricRow: React.FC<{
  label: string;
  value: React.ReactNode;
  valueColor?: string;
}> = ({label, value, valueColor}) => (
  <div className="flex items-center justify-between gap-2 py-1.5 leading-snug border-b border-[var(--border-subtle)]/50 last:border-b-0 text-[12px]">
    <span className="text-[var(--text-secondary)] truncate">{label}</span>
    <span
      className="font-mono tabular-nums text-[12px] font-medium text-[var(--text-primary)] shrink-0"
      style={valueColor ? {color: valueColor} : undefined}>
      {value}
    </span>
  </div>
);

export interface DiagnosticsPanelProps {
  analysis: AnalysisReport | null;
  viewMode: ViewMode;
  onSelectViewMode: (
    mode: ViewMode,
    options?: {toggleOffIfSame?: boolean},
  ) => void;
  params: PipelineParams;
  profileDefaults: PipelineParams;
  onPatchParams: (
    partial: Partial<PipelineParams>,
    overrideMeta?: {label?: string; debounce?: boolean},
  ) => void;
  defects: DetectedDefect[];
  selectedDefectId: string | null;
  suspiciousCount: number;
  modifiedCount: number;
  overlays: DiagnosticOverlayState;
  onChangeOverlays: (next: DiagnosticOverlayState) => void;
  onLocateDefect: (def: DetectedDefect) => void;
  onResolveDefect: (id: string, action: 'accepted' | 'ignored') => void;
  onRepairCategory: (kind: DefectKind) => void;
  onAcceptAllDefects: () => void;
  validationResults: ValidationTestResult[];
  isValidating: boolean;
  onRunValidation: () => void;
  defectsSectionOpen: boolean;
  onDefectsSectionOpenChange: (open: boolean) => void;
  validateSectionOpen: boolean;
  onValidateSectionOpenChange: (open: boolean) => void;
  defectsSectionRef: React.RefObject<HTMLDivElement>;
  validateSectionRef: React.RefObject<HTMLDivElement>;
}

const INSPECTION_MODE_BUTTONS: ReadonlyArray<{
  id: ViewMode;
  label: string;
  tooltip: string;
  toggleOff?: boolean;
}> = [
  {
    id: 'restored',
    label: 'Restaurado',
    tooltip: 'Vista limpia del resultado restaurado 1:1 (Esc para salir de cualquier mapa).',
  },
  {
    id: 'defectMap',
    label: 'Defectos',
    tooltip: 'Mapa visual de defectos estructurales detectados (clic de nuevo o Esc para salir).',
    toggleOff: true,
  },
  {
    id: 'diffMap',
    label: 'Diferencias',
    tooltip: 'Mapa de diferencias perceptuales OKLab entre original y restaurado.',
    toggleOff: true,
  },
  {
    id: 'modifiedMap',
    label: 'Modificados',
    tooltip: 'Resalta exactamente qué píxeles fueron alterados respecto al original.',
    toggleOff: true,
  },
  {
    id: 'gridOverlay',
    label: 'Cuadrícula',
    tooltip: 'Superpone la cuadrícula lógica detectada sobre la imagen original.',
    toggleOff: true,
  },
];

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({
  analysis,
  viewMode,
  onSelectViewMode,
  params,
  profileDefaults,
  onPatchParams,
  defects,
  selectedDefectId,
  suspiciousCount,
  modifiedCount,
  overlays,
  onChangeOverlays,
  onLocateDefect,
  onResolveDefect,
  onRepairCategory,
  onAcceptAllDefects,
  validationResults,
  isValidating,
  onRunValidation,
  defectsSectionOpen,
  onDefectsSectionOpenChange,
  validateSectionOpen,
  onValidateSectionOpenChange,
  defectsSectionRef,
  validateSectionRef,
}) => {
  const {locale, t} = useI18n();
  const [expandedKinds, setExpandedKinds] = useState<Record<DefectKind, boolean>>({
    isolated: true,
    halo: true,
    brokenOutline: false,
    partialAlpha: false,
    jpegNoise: false,
  });

  const inspectionModeButtons = useMemo<
    ReadonlyArray<{
      id: ViewMode;
      label: string;
      tooltip: string;
      toggleOff?: boolean;
    }>
  >(
    () => [
      {
        id: 'restored',
        label: t('diagnostics.mode.restored'),
        tooltip: t('diagnostics.mode.restoredTip'),
      },
      {
        id: 'defectMap',
        label: t('diagnostics.mode.defectMap'),
        tooltip: t('diagnostics.mode.defectMapTip'),
        toggleOff: true,
      },
      {
        id: 'diffMap',
        label: t('diagnostics.mode.diffMap'),
        tooltip: t('diagnostics.mode.diffMapTip'),
        toggleOff: true,
      },
      {
        id: 'modifiedMap',
        label: t('diagnostics.mode.modifiedMap'),
        tooltip: t('diagnostics.mode.modifiedMapTip'),
        toggleOff: true,
      },
      {
        id: 'gridOverlay',
        label: t('diagnostics.mode.gridOverlay'),
        tooltip: t('diagnostics.mode.gridOverlayTip'),
        toggleOff: true,
      },
    ],
    [t],
  );

  const defectCategories = useMemo<ReadonlyArray<DefectCategorySpec>>(
    () => [
      {
        kind: 'isolated',
        label: t('diagnostics.cat.isolated'),
        color: TOKENS.semanticError,
        tooltip: t('diagnostics.cat.isolatedTip'),
      },
      {
        kind: 'halo',
        label: t('diagnostics.cat.halo'),
        color: TOKENS.semanticWarn,
        tooltip: t('diagnostics.cat.haloTip'),
      },
      {
        kind: 'brokenOutline',
        label: t('diagnostics.cat.brokenOutline'),
        color: TOKENS.semanticOutline,
        tooltip: t('diagnostics.cat.brokenOutlineTip'),
      },
      {
        kind: 'partialAlpha',
        label: t('diagnostics.cat.partialAlpha'),
        color: TOKENS.semanticAlpha,
        tooltip: t('diagnostics.cat.partialAlphaTip'),
      },
      {
        kind: 'jpegNoise',
        label: t('diagnostics.cat.jpegNoise'),
        color: TOKENS.semanticError,
        tooltip: t('diagnostics.cat.jpegNoiseTip'),
      },
    ],
    [t],
  );

  const pendingDefects = useMemo(
    () => defects.filter((d) => d.status === 'pending'),
    [defects],
  );
  const activeDetectedCount = useMemo(
    () => defects.filter((d) => d.status !== 'ignored').length,
    [defects],
  );

  const groupedDefects = useMemo(() => {
    const groups: Record<DefectKind, DetectedDefect[]> = {
      isolated: [],
      halo: [],
      brokenOutline: [],
      partialAlpha: [],
      jpegNoise: [],
    };
    for (const d of defects) {
      groups[d.kind].push(d);
    }
    return groups;
  }, [defects]);

  const defectsParamsModified =
    params.artifactSensitivity !== profileDefaults.artifactSensitivity ||
    params.aiCleanupStrength !== profileDefaults.aiCleanupStrength ||
    params.protect1pxDetails !== profileDefaults.protect1pxDetails;

  const hiddenSet = useMemo(
    () => new Set(overlays.hiddenCategories),
    [overlays.hiddenCategories],
  );

  const toggleCategoryVisibility = (kind: DefectKind) => {
    const nextHidden = hiddenSet.has(kind)
      ? overlays.hiddenCategories.filter((k) => k !== kind)
      : [...overlays.hiddenCategories, kind];
    onChangeOverlays({
      ...overlays,
      showDetectedDefects:
        !hiddenSet.has(kind) ? overlays.showDetectedDefects : true,
      hiddenCategories: nextHidden,
    });
    gameAudio.playCrispClick();
  };

  return (
    <>
      {/* 0. COMPACT 1-CLICK INSPECTION MODES STRIP */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-base)] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-primary)]">
            {t('diagnostics.inspectionModes')}
          </span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {t('diagnostics.escExit')}
          </span>
        </div>
        <div
          role="group"
          aria-label={t('diagnostics.inspectionAria')}
          className="flex flex-wrap gap-1">
          {inspectionModeButtons.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                data-studio-tip={m.tooltip}
                onClick={() =>
                  onSelectViewMode(m.id, {toggleOffIfSame: Boolean(m.toggleOff)})
                }
                className={`h-[22px] px-2 rounded-[3px] border text-[11px] font-medium leading-none transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-control)] border-[var(--border-strong)] border-b-2 border-b-[var(--accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] hover:bg-[var(--bg-control)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}>
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. EPISTEMICALLY HONEST HEURISTIC ESTIMATIONS */}
      {analysis && (
        <CollapsibleSection
          title={t('diagnostics.heuristicsTitle')}
          tooltip={t('diagnostics.heuristicsTooltip')}
          badge={
            <ParameterTooltip
              title={t('diagnostics.confidenceEstTitle')}
              description={t('diagnostics.confidenceEstDesc')}>
              <span
                className="cursor-help"
                style={{
                  color:
                    analysis.bestHypothesis.confidence >= 75
                      ? TOKENS.semanticOk
                      : analysis.bestHypothesis.confidence >= 50
                        ? TOKENS.semanticWarn
                        : TOKENS.semanticError,
                }}>
                {t('diagnostics.estBadge', {
                  pct: analysis.bestHypothesis.confidence,
                })}
              </span>
            </ParameterTooltip>
          }>
          <div>
            <HeuristicMetricRow
              label={t('diagnostics.estResolution')}
              value={`${analysis.bestHypothesis.logicalW}×${analysis.bestHypothesis.logicalH} px`}
              tooltipTitle={t('diagnostics.estResolutionTitle')}
              tooltipDesc={t('diagnostics.estResolutionDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.estScale')}
              value={`${analysis.bestHypothesis.scaleX.toFixed(2)}× / ${analysis.bestHypothesis.scaleY.toFixed(2)}×`}
              tooltipTitle={t('diagnostics.estScaleTitle')}
              tooltipDesc={t('diagnostics.estScaleDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.estConfidence')}
              value={`${analysis.bestHypothesis.confidence}%`}
              valueColor={
                analysis.bestHypothesis.confidence >= 75
                  ? TOKENS.semanticOk
                  : analysis.bestHypothesis.confidence >= 50
                    ? TOKENS.semanticWarn
                    : TOKENS.semanticError
              }
              tooltipTitle={t('diagnostics.estConfidenceTitle')}
              tooltipDesc={t('diagnostics.estConfidenceDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.interpScore')}
              value={`${analysis.interpolationScore}%`}
              tooltipTitle={t('diagnostics.interpScoreTitle')}
              tooltipDesc={t('diagnostics.interpScoreDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.jpegScore')}
              value={`${analysis.jpegBlockScore}%`}
              tooltipTitle={t('diagnostics.jpegScoreTitle')}
              tooltipDesc={t('diagnostics.jpegScoreDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.ditherScore')}
              value={`${analysis.ditherScore}%`}
              tooltipTitle={t('diagnostics.ditherScoreTitle')}
              tooltipDesc={t('diagnostics.ditherScoreDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.uniqueColors')}
              value={analysis.uniqueColors}
              tooltipTitle={t('diagnostics.uniqueColorsTitle')}
              tooltipDesc={t('diagnostics.uniqueColorsDesc')}
            />
            <HeuristicMetricRow
              label={t('diagnostics.edgeContrast')}
              value={`${analysis.edgeSharpness}%`}
              tooltipTitle={t('diagnostics.edgeContrastTitle')}
              tooltipDesc={t('diagnostics.edgeContrastDesc')}
            />
          </div>

          {analysis.summaryTags.length > 0 && (
            <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] flex items-baseline justify-between gap-2 text-[11px]">
              <span className="text-[var(--text-secondary)] shrink-0">
                {t('diagnostics.summary')}
              </span>
              <span className="font-mono text-[var(--text-primary)] text-right leading-snug">
                {analysis.summaryTags
                  .map((tag) => translateAnalysisTag(tag, locale))
                  .join(' · ')}
              </span>
            </div>
          )}
        </CollapsibleSection>
      )}

      {/* 2. THREE DISTINCT VISUAL ANALYSIS LAYERS */}
      <CollapsibleSection
        title={t('diagnostics.layersTitle')}
        tooltip={t('diagnostics.layersTooltip')}
        badge={
          [
            overlays.showSuspicious,
            overlays.showDetectedDefects,
            overlays.showModifiedPixels,
          ].filter(Boolean).length + '/3'
        }
        canReset={
          overlays.showSuspicious ||
          overlays.showDetectedDefects ||
          overlays.showModifiedPixels ||
          overlays.hiddenCategories.length > 0
        }
        resetTooltip={t('diagnostics.resetLayersTip')}
        onReset={() =>
          onChangeOverlays({
            showSuspicious: false,
            showDetectedDefects: false,
            showModifiedPixels: false,
            hiddenCategories: [],
          })
        }>
        <div className="space-y-1.5">
          {/* Layer 1: Suspicious pixels */}
          <div className="flex items-center justify-between gap-2">
            <StudioCheckbox
              checked={overlays.showSuspicious}
              defaultValue={false}
              onChange={(showSuspicious) => {
                onChangeOverlays({...overlays, showSuspicious});
                gameAudio.playCrispClick();
              }}
              tooltip={t('diagnostics.layerSuspiciousTip')}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border shrink-0"
                    style={{
                      backgroundColor: 'rgba(207, 160, 84, 0.25)',
                      borderColor: TOKENS.semanticWarn,
                    }}
                  />
                  <span>{t('diagnostics.layerSuspicious')}</span>
                </span>
              }
            />
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0">
              {suspiciousCount}
            </span>
          </div>

          {/* Layer 2: Detected structural defects */}
          <div className="flex items-center justify-between gap-2">
            <StudioCheckbox
              checked={overlays.showDetectedDefects}
              defaultValue={false}
              onChange={(showDetectedDefects) => {
                onChangeOverlays({...overlays, showDetectedDefects});
                gameAudio.playCrispClick();
              }}
              tooltip={t('diagnostics.layerDetectedTip')}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border shrink-0"
                    style={{
                      backgroundColor: 'rgba(204, 107, 107, 0.28)',
                      borderColor: TOKENS.semanticError,
                    }}
                  />
                  <span>{t('diagnostics.layerDetected')}</span>
                </span>
              }
            />
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0">
              {activeDetectedCount}
            </span>
          </div>

          {/* Layer 3: Modified pixels */}
          <div className="flex items-center justify-between gap-2">
            <StudioCheckbox
              checked={overlays.showModifiedPixels}
              defaultValue={false}
              onChange={(showModifiedPixels) => {
                onChangeOverlays({...overlays, showModifiedPixels});
                gameAudio.playCrispClick();
              }}
              tooltip={t('diagnostics.layerModifiedTip')}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border shrink-0"
                    style={{
                      backgroundColor: 'rgba(120, 183, 213, 0.32)',
                      borderColor: TOKENS.accent,
                    }}
                  />
                  <span>{t('diagnostics.layerModified')}</span>
                </span>
              }
            />
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] shrink-0">
              {modifiedCount}
            </span>
          </div>
        </div>
      </CollapsibleSection>

      {/* 3. DETECTION PARAMETERS */}
      <div ref={defectsSectionRef}>
        <CollapsibleSection
          title={t('diagnostics.paramsTitle')}
          tooltip={t('diagnostics.paramsTooltip')}
          open={defectsSectionOpen}
          onOpenChange={onDefectsSectionOpenChange}
          badge={t('diagnostics.pendingBadge', {count: pendingDefects.length})}
          canReset={defectsParamsModified}
          resetTooltip={t('diagnostics.resetParamsTip')}
          onReset={() =>
            onPatchParams(
              {
                artifactSensitivity: profileDefaults.artifactSensitivity,
                aiCleanupStrength: profileDefaults.aiCleanupStrength,
                protect1pxDetails: profileDefaults.protect1pxDetails,
              },
              {label: t('history.resetDefects'), debounce: false},
            )
          }>
          <IntensityControl
            label={t('diagnostics.sensitivity')}
            value={params.artifactSensitivity}
            defaultValue={profileDefaults.artifactSensitivity}
            tooltip={t('diagnostics.sensitivityTip')}
            onChange={(v) => onPatchParams({artifactSensitivity: v})}
          />
          <IntensityControl
            label={t('diagnostics.aiCluster')}
            value={params.aiCleanupStrength}
            defaultValue={profileDefaults.aiCleanupStrength}
            tooltip={t('diagnostics.aiClusterTip')}
            onChange={(v) => onPatchParams({aiCleanupStrength: v})}
          />
          <StudioCheckbox
            checked={params.protect1pxDetails}
            defaultValue={profileDefaults.protect1pxDetails}
            onChange={(v) => onPatchParams({protect1pxDetails: v})}
            label={t('diagnostics.protect1px')}
            tooltip={t('diagnostics.protect1pxTip')}
          />
        </CollapsibleSection>
      </div>

      {/* 4. DEFECTS ORGANIZED BY CATEGORY */}
      <CollapsibleSection
        title={t('diagnostics.defectsByCatTitle')}
        tooltip={t('diagnostics.defectsByCatTooltip')}
        badge={`${pendingDefects.length}/${defects.length}`}>
        {defects.length === 0 ? (
          <div className="text-left text-[11px] text-[var(--text-secondary)] leading-snug py-1">
            {t('diagnostics.noDefects', {pct: params.artifactSensitivity})}
          </div>
        ) : null}

        {pendingDefects.length > 0 && (
          <button
            type="button"
            onClick={onAcceptAllDefects}
            className="pr-btn-primary pr-btn-sm w-full text-[#131518] font-semibold">
            {t('diagnostics.repairAllPending', {count: pendingDefects.length})}
          </button>
        )}

        <div className="-mx-3 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
          {defectCategories.map((cat) => {
            const items = groupedDefects[cat.kind];
            const pendingInCat = items.filter((d) => d.status === 'pending');
            const isExpanded = expandedKinds[cat.kind];
            const isHidden = hiddenSet.has(cat.kind);

            return (
              <div key={cat.kind} className="bg-[var(--bg-panel)]">
                {/* Category Header Row */}
                <div className="h-[30px] px-2.5 flex items-center justify-between gap-1.5 bg-[var(--bg-base)] hover:bg-[var(--bg-control)] transition-colors">
                  <ParameterTooltip title={cat.label} description={cat.tooltip}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedKinds((prev) => ({
                          ...prev,
                          [cat.kind]: !prev[cat.kind],
                        }))
                      }
                      aria-expanded={isExpanded}
                      className="flex-1 min-w-0 h-full flex items-center gap-1.5 text-left cursor-pointer">
                      <span className="inline-flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                        {isExpanded ? (
                          <UiIconChevronDown size={12} />
                        ) : (
                          <UiIconChevronRight size={12} />
                        )}
                      </span>
                      <span
                        className="w-2 h-2 rounded-[2px] shrink-0"
                        style={{backgroundColor: cat.color}}
                      />
                      <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                        {cat.label}
                      </span>
                    </button>
                  </ParameterTooltip>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-secondary)] px-1">
                      {items.length}
                    </span>

                    {/* Per-Category Canvas Eye Toggle */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCategoryVisibility(cat.kind);
                      }}
                      data-studio-tip={
                        isHidden
                          ? t('diagnostics.showCatOnCanvas', {label: cat.label})
                          : t('diagnostics.hideCatOnCanvas', {label: cat.label})
                      }
                      aria-label={
                        isHidden
                          ? t('diagnostics.showCatOnCanvas', {label: cat.label})
                          : t('diagnostics.hideCatOnCanvas', {label: cat.label})
                      }
                      aria-pressed={!isHidden}
                      className={`w-[20px] h-[20px] rounded-[3px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isHidden
                          ? 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]'
                      }`}>
                      {isHidden ? <UiIconEyeOff size={13} /> : <UiIconEye size={13} />}
                    </button>

                    {/* Repair Category Button */}
                    <button
                      type="button"
                      disabled={pendingInCat.length === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRepairCategory(cat.kind);
                      }}
                      data-studio-tip={
                        pendingInCat.length > 0
                          ? t('diagnostics.repairCatTip', {
                              count: pendingInCat.length,
                            })
                          : t('diagnostics.repairCatNoneTip')
                      }
                      className="pr-btn !h-[20px] !px-1.5 !text-[10px]">
                      {t('diagnostics.repairCatBtn')}
                    </button>
                  </div>
                </div>

                {/* Expanded Individual Defects List */}
                {isExpanded && (
                  <div className="max-h-44 overflow-y-auto divide-y divide-[var(--border-subtle)]/40">
                    {items.length === 0 ? (
                      <div className="px-3 py-2 text-[11px] text-[var(--text-muted)]">
                        {t('diagnostics.noCatItems')}
                      </div>
                    ) : (
                      items.slice(0, 60).map((def) => {
                        const conf =
                          def.confidence ??
                          Math.max(45, Math.min(96, Math.round(def.severity * 100)));
                        const isSelected = selectedDefectId === def.id;
                        return (
                          <div
                            key={def.id}
                            onClick={() => onLocateDefect(def)}
                            data-studio-tip={t('diagnostics.locateDefectTip')}
                            className={`flex items-center justify-between gap-2 px-2.5 py-2 leading-snug cursor-pointer text-[11px] transition-colors ${
                              isSelected
                                ? 'bg-[var(--bg-control)] border-l-2 border-l-[var(--accent)]'
                                : 'hover:bg-[var(--bg-control)] border-l-2 border-l-transparent'
                            }`}>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                                <span className="text-[var(--text-primary)] font-semibold">
                                  ({def.x}, {def.y})
                                </span>
                                <ParameterTooltip
                                  title={t('diagnostics.defectConfTitle')}
                                  description={t('diagnostics.defectConfDesc')}>
                                  <span className="text-[10px] text-[var(--text-secondary)] cursor-help">
                                    ~{conf}%
                                  </span>
                                </ParameterTooltip>
                              </div>
                              {def.reason && (
                                <div className="text-[10px] text-[var(--text-secondary)] truncate">
                                  {translateDefectReason(def.reason, locale)}
                                </div>
                              )}
                            </div>

                            {def.status === 'pending' ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  data-studio-tip={t('diagnostics.repairDefectTip')}
                                  aria-label={t('diagnostics.repairDefectAria', {
                                    x: def.x,
                                    y: def.y,
                                  })}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onResolveDefect(def.id, 'accepted');
                                  }}
                                  className="pr-btn !h-[20px] !w-[22px] !p-0 !text-[var(--semantic-ok)]">
                                  <UiIconCheck size={12} />
                                </button>
                                <button
                                  type="button"
                                  data-studio-tip={t('diagnostics.ignoreDefectTip')}
                                  aria-label={t('diagnostics.ignoreDefectAria', {
                                    x: def.x,
                                    y: def.y,
                                  })}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onResolveDefect(def.id, 'ignored');
                                  }}
                                  className="pr-btn !h-[20px] !w-[22px] !p-0">
                                  <UiIconClose size={12} />
                                </button>
                              </div>
                            ) : (
                              <span
                                className="text-[10px] font-mono shrink-0"
                                style={{
                                  color:
                                    def.status === 'accepted'
                                      ? TOKENS.semanticOk
                                      : TOKENS.textMuted,
                                }}>
                                {def.status === 'accepted'
                                  ? t('diagnostics.statusRepaired')
                                  : t('diagnostics.statusIgnored')}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* 5. VALIDATION SUITE */}
      <div ref={validateSectionRef}>
        <CollapsibleSection
          title={t('diagnostics.validationTitle')}
          tooltip={t('diagnostics.validationTooltip')}
          open={validateSectionOpen}
          onOpenChange={onValidateSectionOpenChange}
          badge={
            validationResults.length > 0
              ? t('diagnostics.validationBadge', {
                  count: validationResults.length,
                })
              : undefined
          }>
          <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
            {t('diagnostics.validationDesc')}
          </p>
          <button
            type="button"
            onClick={onRunValidation}
            disabled={isValidating}
            className="pr-btn-primary w-full text-[#131518] font-semibold">
            <UiIconActivity size={14} className="text-[#131518]" />
            <span className="truncate text-[#131518]">
              {isValidating
                ? t('diagnostics.runningTests')
                : t('diagnostics.runValidation')}
            </span>
          </button>

          {validationResults.length > 0 && (
            <div className="pt-2 space-y-2">
              {validationResults.map((res) => (
                <div
                  key={res.id}
                  className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--text-primary)] truncate">
                      {translateValidationName(res.name, locale)}
                    </span>
                    <span
                      className="font-mono shrink-0"
                      style={{
                        color: res.dimExact
                          ? TOKENS.semanticOk
                          : TOKENS.semanticWarn,
                      }}>
                      {res.detectedDim}
                      {res.dimExact
                        ? t('diagnostics.exactDim')
                        : t('diagnostics.expectedDim', {dim: res.expectedDim})}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {translateValidationDegradation(res.degradation, locale)}
                  </div>
                  <div>
                    <MetricRow
                      label={t('diagnostics.pixelAccuracy')}
                      value={`${res.pixelAccuracy}%`}
                    />
                    <MetricRow
                      label={t('diagnostics.meanDeltaE')}
                      value={res.meanDeltaE}
                    />
                    <MetricRow
                      label={t('diagnostics.silhouetteScore')}
                      value={`${res.silhouetteScore}%`}
                      valueColor={TOKENS.semanticOk}
                    />
                    <MetricRow
                      label={t('diagnostics.alphaPaletteScore')}
                      value={`${res.alphaScore}% / ${res.paletteScore}%`}
                    />
                    <MetricRow
                      label={t('diagnostics.artificialRemoved')}
                      value={`-${res.artificialColorsRemoved} · ${res.elapsedMs} ms`}
                      valueColor={TOKENS.semanticWarn}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>
      </div>
    </>
  );
};
