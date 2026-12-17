import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  autoTrimSmart,
  clampRectToBounds,
} from '../engine/editor';
import {BackdropMode, PixelBuffer, Rect} from '../engine/types';
import {useI18n} from '../i18n';
import {TOKENS} from '../styles/tokens';
import {
  drawBackdropOnCanvas,
  getCachedOffscreenCanvas,
  StudioCheckbox,
} from './StudioUI';
import {
  ToolIconCrop,
  ToolIconZoom,
  UiIconClose,
  UiIconZoomOut,
} from './ToolIcons';

export interface ImportCropModalProps {
  buffer: PixelBuffer;
  fileName: string;
  backdrop: BackdropMode;
  customBackdropColor: string;
  showOnImport: boolean;
  onToggleShowOnImport: (show: boolean) => void;
  onConfirmCrop: (rect: Rect) => void;
  onUseFullImage: () => void;
  onCancel: () => void;
}

type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type CropDragZone = CropHandle | 'move' | 'create';

const MODAL_CURSORS: Record<CropDragZone, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  move: 'move',
  create: 'crosshair',
};

const MODAL_MIN_ZOOM = 0.08;
const MODAL_MAX_ZOOM = 24;

export const ImportCropModal: React.FC<ImportCropModalProps> = ({
  buffer,
  fileName,
  backdrop,
  customBackdropColor,
  showOnImport,
  onToggleShowOnImport,
  onConfirmCrop,
  onUseFullImage,
  onCancel,
}) => {
  const {t} = useI18n();
  const titleId = useId();
  const imgW = Math.max(1, buffer.width);
  const imgH = Math.max(1, buffer.height);

  const [cropRect, setCropRect] = useState<Rect>(() => ({
    x: 0,
    y: 0,
    w: imgW,
    h: imgH,
  }));
  const [drawFreshMode, setDrawFreshMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [hoveredZone, setHoveredZone] = useState<CropDragZone>('create');
  const [trimFeedback, setTrimFeedback] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState({width: 0, height: 0});

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasFitRef = useRef(false);

  const cropRectRef = useRef<Rect>(cropRect);
  cropRectRef.current = cropRect;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef({x: panX, y: panY});
  panRef.current = {x: panX, y: panY};
  const drawFreshRef = useRef(drawFreshMode);
  drawFreshRef.current = drawFreshMode;

  const isModified =
    cropRect.x > 0 ||
    cropRect.y > 0 ||
    cropRect.w < imgW ||
    cropRect.h < imgH;

  const sourceCanvas = useMemo(() => getCachedOffscreenCanvas(buffer), [buffer]);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    mode: CropDragZone;
    startLocalX: number;
    startLocalY: number;
    origRect: Rect;
    startImgX: number;
    startImgY: number;
    moved: boolean;
    shiftHeld: boolean;
  }>({
    active: false,
    pointerId: null,
    mode: 'create',
    startLocalX: 0,
    startLocalY: 0,
    origRect: {x: 0, y: 0, w: imgW, h: imgH},
    startImgX: 0,
    startImgY: 0,
    moved: false,
    shiftHeld: false,
  });

  const panDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  const pointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    startDist: 1,
    startZoom: 1,
    startMidX: 0,
    startMidY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  // Reset rect cleanly if buffer changes
  useEffect(() => {
    const full = {x: 0, y: 0, w: imgW, h: imgH};
    cropRectRef.current = full;
    setCropRect(full);
    setDrawFreshMode(false);
    setTrimFeedback(null);
    hasFitRef.current = false;
  }, [buffer, imgW, imgH]);

  // Unified coordinate transform shared by rendering AND pointer hit-testing
  const getStageGeometry = useCallback(() => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 16 || rect.height < 16) return null;
    const z = zoomRef.current;
    const drawW = imgW * z;
    const drawH = imgH * z;
    const ox = rect.width / 2 - drawW / 2 + panRef.current.x;
    const oy = rect.height / 2 - drawH / 2 + panRef.current.y;
    const r = cropRectRef.current;
    const rx = ox + r.x * z;
    const ry = oy + r.y * z;
    const rw = r.w * z;
    const rh = r.h * z;
    const handles: Record<CropHandle, {x: number; y: number}> = {
      nw: {x: rx, y: ry},
      n: {x: rx + rw * 0.5, y: ry},
      ne: {x: rx + rw, y: ry},
      e: {x: rx + rw, y: ry + rh * 0.5},
      se: {x: rx + rw, y: ry + rh},
      s: {x: rx + rw * 0.5, y: ry + rh},
      sw: {x: rx, y: ry + rh},
      w: {x: rx, y: ry + rh * 0.5},
    };
    return {
      rect,
      zoom: z,
      drawW,
      drawH,
      ox,
      oy,
      box: {rx, ry, rw, rh, handles},
    };
  }, [imgW, imgH]);

  const computeAndApplyFit = useCallback(() => {
    const el = stageRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 24) return false;
    const padX = Math.min(48, Math.max(24, rect.width * 0.08));
    const padY = Math.min(52, Math.max(30, rect.height * 0.1));
    const usableW = Math.max(32, rect.width - padX * 2);
    const usableH = Math.max(32, rect.height - padY * 2);
    const rawFit = Math.min(usableW / imgW, usableH / imgH);
    const fitZoom = Math.max(
      MODAL_MIN_ZOOM,
      Math.min(16, rawFit >= 1 ? Math.floor(rawFit * 10) / 10 : rawFit),
    );
    zoomRef.current = fitZoom;
    panRef.current = {x: 0, y: 0};
    setZoom(fitZoom);
    setPanX(0);
    setPanY(0);
    return true;
  }, [imgW, imgH]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w > 16 && h > 16) {
      setViewportSize({width: w, height: h});
    }
  }, []);

  useEffect(() => {
    if (!hasFitRef.current && viewportSize.width > 20 && viewportSize.height > 20) {
      if (computeAndApplyFit()) {
        hasFitRef.current = true;
      }
    }
  }, [viewportSize.width, viewportSize.height, computeAndApplyFit]);

  // Hit test handles (generous >= 19px desktop / 26px touch radius) + smart interior draw vs move
  const hitTestZone = useCallback(
    (localX: number, localY: number, isTouch = false): CropDragZone => {
      const geo = getStageGeometry();
      if (!geo) return 'create';
      if (drawFreshRef.current) return 'create';

      const {rx, ry, rw, rh, handles} = geo.box;
      const hitRadius = isTouch ? 26 : 19;
      const order: CropHandle[] = ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];
      let bestHandle: CropHandle | null = null;
      let bestDist = hitRadius;
      for (const h of order) {
        const pt = handles[h];
        const dist = Math.hypot(localX - pt.x, localY - pt.y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestHandle = h;
        }
      }
      if (bestHandle) return bestHandle;

      const edgeBand = isTouch ? 14 : 9;
      if (localY >= ry - edgeBand && localY <= ry + rh + edgeBand) {
        if (Math.abs(localX - rx) <= edgeBand) return 'w';
        if (Math.abs(localX - (rx + rw)) <= edgeBand) return 'e';
      }
      if (localX >= rx - edgeBand && localX <= rx + rw + edgeBand) {
        if (Math.abs(localY - ry) <= edgeBand) return 'n';
        if (Math.abs(localY - (ry + rh)) <= edgeBand) return 's';
      }

      const cur = cropRectRef.current;
      const isFullImage =
        cur.x === 0 && cur.y === 0 && cur.w === imgW && cur.h === imgH;

      if (localX >= rx && localX <= rx + rw && localY >= ry && localY <= ry + rh) {
        return isFullImage ? 'create' : 'move';
      }
      return 'create';
    },
    [getStageGeometry, imgW, imgH],
  );

  // Render interactive pixelated crop canvas using centralized TOKENS
  const renderModalCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const rect = stage.getBoundingClientRect();
    const cssW = Math.round(rect.width);
    const cssH = Math.round(rect.height);
    if (cssW < 8 || cssH < 8) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = TOKENS.bgCanvas;
    ctx.fillRect(0, 0, cssW, cssH);

    const geo = getStageGeometry();
    if (!geo) {
      ctx.restore();
      return;
    }

    const {ox, oy, drawW, drawH, box} = geo;
    const cell = Math.max(8, Math.min(18, Math.round(geo.zoom * 4)));
    drawBackdropOnCanvas(
      ctx,
      ox,
      oy,
      drawW,
      drawH,
      backdrop,
      customBackdropColor,
      cell,
    );

    // Subtle full-image boundary guide
    ctx.strokeStyle = TOKENS.borderSubtle;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.floor(ox) + 0.5,
      Math.floor(oy) + 0.5,
      Math.round(drawW),
      Math.round(drawH),
    );

    // Draw crisp pixelated imported image
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, ox, oy, drawW, drawH);

    // Dim exterior outside active crop rectangle
    const {rx, ry, rw, rh} = box;
    const safeRw = Math.max(1, rw);
    const safeRh = Math.max(1, rh);
    const activeRect = cropRectRef.current;
    const boxIsInset =
      activeRect.x > 0 ||
      activeRect.y > 0 ||
      activeRect.w < imgW ||
      activeRect.h < imgH;

    if (boxIsInset) {
      ctx.save();
      ctx.fillStyle = TOKENS.canvasCropScrim;
      ctx.beginPath();
      ctx.rect(0, 0, cssW, cssH);
      ctx.rect(rx, ry, safeRw, safeRh);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Subtle rule-of-thirds guides + center mark
    if (safeRw >= 44 && safeRh >= 44) {
      ctx.save();
      ctx.strokeStyle = TOKENS.canvasCropGuide;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(rx + safeRw / 3) + 0.5, ry);
      ctx.lineTo(Math.round(rx + safeRw / 3) + 0.5, ry + safeRh);
      ctx.moveTo(Math.round(rx + (safeRw * 2) / 3) + 0.5, ry);
      ctx.lineTo(Math.round(rx + (safeRw * 2) / 3) + 0.5, ry + safeRh);
      ctx.moveTo(rx, Math.round(ry + safeRh / 3) + 0.5);
      ctx.lineTo(rx + safeRw, Math.round(ry + safeRh / 3) + 0.5);
      ctx.moveTo(rx, Math.round(ry + (safeRh * 2) / 3) + 0.5);
      ctx.lineTo(rx + safeRw, Math.round(ry + (safeRh * 2) / 3) + 0.5);
      ctx.stroke();

      const cx = Math.round(rx + safeRw * 0.5) + 0.5;
      const cy = Math.round(ry + safeRh * 0.5) + 0.5;
      ctx.strokeStyle = TOKENS.accent;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy);
      ctx.lineTo(cx + 6, cy);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy + 6);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp technical crop frame in TOKENS.accent
    ctx.save();
    ctx.strokeStyle = TOKENS.bgCanvas;
    ctx.lineWidth = 3;
    ctx.strokeRect(rx, ry, safeRw, safeRh);
    ctx.strokeStyle = TOKENS.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, safeRw, safeRh);

    // Corner brackets
    const arm = Math.max(6, Math.min(16, safeRw * 0.25, safeRh * 0.25));
    ctx.strokeStyle = TOKENS.textPrimary;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rx, ry + arm);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx + arm, ry);
    ctx.moveTo(rx + safeRw - arm, ry);
    ctx.lineTo(rx + safeRw, ry);
    ctx.lineTo(rx + safeRw, ry + arm);
    ctx.moveTo(rx + safeRw, ry + safeRh - arm);
    ctx.lineTo(rx + safeRw, ry + safeRh);
    ctx.lineTo(rx + safeRw - arm, ry + safeRh);
    ctx.moveTo(rx + arm, ry + safeRh);
    ctx.lineTo(rx, ry + safeRh);
    ctx.lineTo(rx, ry + safeRh - arm);
    ctx.stroke();

    // 8 Interactive Grab Handles
    const activeZone = dragRef.current.active ? dragRef.current.mode : hoveredZone;
    const handleSpecs: Array<{
      id: CropHandle;
      x: number;
      y: number;
      kind: 'corner' | 'h' | 'v';
    }> = [
      {id: 'nw', x: rx, y: ry, kind: 'corner'},
      {id: 'n', x: rx + safeRw * 0.5, y: ry, kind: 'h'},
      {id: 'ne', x: rx + safeRw, y: ry, kind: 'corner'},
      {id: 'e', x: rx + safeRw, y: ry + safeRh * 0.5, kind: 'v'},
      {id: 'se', x: rx + safeRw, y: ry + safeRh, kind: 'corner'},
      {id: 's', x: rx + safeRw * 0.5, y: ry + safeRh, kind: 'h'},
      {id: 'sw', x: rx, y: ry + safeRh, kind: 'corner'},
      {id: 'w', x: rx, y: ry + safeRh * 0.5, kind: 'v'},
    ];
    for (const h of handleSpecs) {
      const isLit = activeZone === h.id;
      const hw =
        h.kind === 'corner'
          ? isLit
            ? 12
            : 10
          : h.kind === 'h'
            ? isLit
              ? 24
              : 20
            : isLit
              ? 8
              : 6;
      const hh =
        h.kind === 'corner'
          ? isLit
            ? 12
            : 10
          : h.kind === 'v'
            ? isLit
              ? 24
              : 20
            : isLit
              ? 8
              : 6;
      ctx.fillStyle = isLit ? TOKENS.accent : TOKENS.canvasCropHandleFill;
      ctx.strokeStyle = TOKENS.canvasCropHandleStroke;
      ctx.lineWidth = 1.5;
      ctx.fillRect(h.x - hw * 0.5, h.y - hh * 0.5, hw, hh);
      ctx.strokeRect(h.x - hw * 0.5, h.y - hh * 0.5, hw, hh);
    }

    // Crisp opaque dimension readout box
    const squareTag =
      dragRef.current.active && dragRef.current.shiftHeld ? ' · 1:1' : '';
    const badgeText = `${activeRect.w} × ${activeRect.h} px (${activeRect.x}, ${activeRect.y})${squareTag}`;
    ctx.font = `600 11px ${TOKENS.fontMono}`;
    const textW = Math.ceil(ctx.measureText(badgeText).width);
    const pillW = textW + 16;
    const pillH = 22;
    const pillX = Math.max(
      10,
      Math.min(cssW - pillW - 10, rx + safeRw * 0.5 - pillW * 0.5),
    );
    let pillY = ry - pillH - 10;
    if (pillY < 10) {
      pillY = ry + safeRh + 10;
      if (pillY + pillH > cssH - 10) {
        pillY = Math.max(10, Math.min(cssH - pillH - 10, ry + 10));
      }
    }
    ctx.fillStyle = TOKENS.bgPanel;
    const pr = 3;
    ctx.beginPath();
    ctx.moveTo(pillX + pr, pillY);
    ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, pr);
    ctx.arcTo(pillX + pillW, pillY + pillH, pillX, pillY + pillH, pr);
    ctx.arcTo(pillX, pillY + pillH, pillX, pillY, pr);
    ctx.arcTo(pillX, pillY, pillX + pillW, pillY, pr);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = TOKENS.borderSubtle;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = TOKENS.textPrimary;
    ctx.fillText(badgeText, pillX + 8, pillY + 14.5);

    ctx.restore();
    ctx.restore();
  }, [
    sourceCanvas,
    backdrop,
    customBackdropColor,
    imgW,
    imgH,
    hoveredZone,
    getStageGeometry,
  ]);

  const renderRef = useRef(renderModalCanvas);
  renderRef.current = renderModalCanvas;

  useEffect(() => {
    renderModalCanvas();
  }, [renderModalCanvas, cropRect, zoom, panX, panY, viewportSize]);

  // ResizeObserver for crisp redraw on window resize
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextW = Math.round(
        entry ? entry.contentRect.width : el.getBoundingClientRect().width,
      );
      const nextH = Math.round(
        entry ? entry.contentRect.height : el.getBoundingClientRect().height,
      );
      if (nextW < 8 || nextH < 8) return;
      setViewportSize((prev) =>
        prev.width !== nextW || prev.height !== nextH
          ? {width: nextW, height: nextH}
          : prev,
      );
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        renderRef.current();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Compute updated crop rectangle from drag move
  const applyCropDragMove = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean) => {
      const geo = getStageGeometry();
      const cd = dragRef.current;
      if (!geo || !cd.active) return;

      const localX = clientX - geo.rect.left;
      const localY = clientY - geo.rect.top;
      cd.shiftHeld = shiftKey;
      if (Math.hypot(localX - cd.startLocalX, localY - cd.startLocalY) >= 2) {
        cd.moved = true;
      }

      let nextRect: Rect | null = null;
      const z = Math.max(0.0001, geo.zoom);

      if (cd.mode === 'move') {
        const dx = Math.round((localX - cd.startLocalX) / z);
        const dy = Math.round((localY - cd.startLocalY) / z);
        const nx = Math.max(0, Math.min(imgW - cd.origRect.w, cd.origRect.x + dx));
        const ny = Math.max(0, Math.min(imgH - cd.origRect.h, cd.origRect.y + dy));
        nextRect = {x: nx, y: ny, w: cd.origRect.w, h: cd.origRect.h};
      } else if (cd.mode === 'create') {
        if (!cd.moved) return;
        const sx0 = cd.startImgX;
        const sy0 = cd.startImgY;
        let sx1 = Math.max(0, Math.min(imgW, Math.round((localX - geo.ox) / z)));
        let sy1 = Math.max(0, Math.min(imgH, Math.round((localY - geo.oy) / z)));
        if (shiftKey) {
          const span = Math.max(Math.abs(sx1 - sx0), Math.abs(sy1 - sy0));
          const dirX = sx1 >= sx0 ? 1 : -1;
          const dirY = sy1 >= sy0 ? 1 : -1;
          const maxSpanX = dirX > 0 ? imgW - sx0 : sx0;
          const maxSpanY = dirY > 0 ? imgH - sy0 : sy0;
          const clampedSpan = Math.max(1, Math.min(span, maxSpanX, maxSpanY));
          sx1 = sx0 + dirX * clampedSpan;
          sy1 = sy0 + dirY * clampedSpan;
        }
        const left = Math.min(sx0, sx1);
        const right = Math.max(sx0, sx1);
        const top = Math.min(sy0, sy1);
        const bottom = Math.max(sy0, sy1);
        nextRect = clampRectToBounds(
          {
            x: left,
            y: top,
            w: Math.max(1, right - left),
            h: Math.max(1, bottom - top),
          },
          imgW,
          imgH,
        );
      } else {
        const orig = cd.origRect;
        const dx = Math.round((localX - cd.startLocalX) / z);
        const dy = Math.round((localY - cd.startLocalY) / z);

        const hasW = cd.mode === 'nw' || cd.mode === 'w' || cd.mode === 'sw';
        const hasE = cd.mode === 'ne' || cd.mode === 'e' || cd.mode === 'se';
        const hasN = cd.mode === 'nw' || cd.mode === 'n' || cd.mode === 'ne';
        const hasS = cd.mode === 'sw' || cd.mode === 's' || cd.mode === 'se';

        const anchorX = hasW ? orig.x + orig.w : orig.x;
        const anchorY = hasN ? orig.y + orig.h : orig.y;

        let rawX0 = hasW ? orig.x + dx : orig.x;
        let rawX1 = hasE ? orig.x + orig.w + dx : orig.x + orig.w;
        let rawY0 = hasN ? orig.y + dy : orig.y;
        let rawY1 = hasS ? orig.y + orig.h + dy : orig.y + orig.h;

        if (hasW) rawX0 = Math.max(0, Math.min(imgW, rawX0));
        if (hasE) rawX1 = Math.max(0, Math.min(imgW, rawX1));
        if (hasN) rawY0 = Math.max(0, Math.min(imgH, rawY0));
        if (hasS) rawY1 = Math.max(0, Math.min(imgH, rawY1));

        if (shiftKey && (hasW || hasE) && (hasN || hasS)) {
          const movingX = hasW ? rawX0 : rawX1;
          const movingY = hasN ? rawY0 : rawY1;
          const dxFromAnchor = movingX - anchorX;
          const dyFromAnchor = movingY - anchorY;
          const dirX = dxFromAnchor >= 0 ? 1 : -1;
          const dirY = dyFromAnchor >= 0 ? 1 : -1;
          const maxSpanX = dirX > 0 ? imgW - anchorX : anchorX;
          const maxSpanY = dirY > 0 ? imgH - anchorY : anchorY;
          const desired = Math.max(Math.abs(dxFromAnchor), Math.abs(dyFromAnchor));
          const span = Math.max(1, Math.min(desired, maxSpanX, maxSpanY));
          if (hasW) rawX0 = anchorX + dirX * span;
          else rawX1 = anchorX + dirX * span;
          if (hasN) rawY0 = anchorY + dirY * span;
          else rawY1 = anchorY + dirY * span;
        }

        let left = Math.min(rawX0, rawX1);
        let right = Math.max(rawX0, rawX1);
        let top = Math.min(rawY0, rawY1);
        let bottom = Math.max(rawY0, rawY1);

        if (right - left < 1) {
          if (left >= imgW) left = imgW - 1;
          right = Math.min(imgW, left + 1);
        }
        if (bottom - top < 1) {
          if (top >= imgH) top = imgH - 1;
          bottom = Math.min(imgH, top + 1);
        }

        nextRect = clampRectToBounds(
          {x: left, y: top, w: right - left, h: bottom - top},
          imgW,
          imgH,
        );
      }

      if (nextRect) {
        const prev = cropRectRef.current;
        if (
          prev.x !== nextRect.x ||
          prev.y !== nextRect.y ||
          prev.w !== nextRect.w ||
          prev.h !== nextRect.h
        ) {
          cropRectRef.current = nextRect;
          setCropRect(nextRect);
          setTrimFeedback(null);
          renderRef.current();
        }
      }
    },
    [getStageGeometry, imgW, imgH],
  );

  // Window-level pointer safety net
  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      if (panDragRef.current.active && panDragRef.current.pointerId === e.pointerId) {
        const dx = e.clientX - panDragRef.current.startClientX;
        const dy = e.clientY - panDragRef.current.startClientY;
        const nx = panDragRef.current.origPanX + dx;
        const ny = panDragRef.current.origPanY + dy;
        panRef.current = {x: nx, y: ny};
        setPanX(nx);
        setPanY(ny);
        return;
      }
      if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
        applyCropDragMove(e.clientX, e.clientY, e.shiftKey);
      }
    };
    const onWinEnd = (e: PointerEvent) => {
      if (panDragRef.current.active && panDragRef.current.pointerId === e.pointerId) {
        panDragRef.current.active = false;
        panDragRef.current.pointerId = null;
        setIsPanning(false);
      }
      if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
        dragRef.current.shiftHeld = false;
        if (drawFreshRef.current && dragRef.current.moved) {
          drawFreshRef.current = false;
          setDrawFreshMode(false);
        }
        renderRef.current();
      }
    };
    const onWinBlur = () => {
      panDragRef.current.active = false;
      panDragRef.current.pointerId = null;
      setIsPanning(false);
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.shiftHeld = false;
      setSpaceHeld(false);
      renderRef.current();
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinEnd);
    window.addEventListener('pointercancel', onWinEnd);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinEnd);
      window.removeEventListener('pointercancel', onWinEnd);
      window.removeEventListener('blur', onWinBlur);
    };
  }, [applyCropDragMove]);

  // Modal keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCancel();
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Enter' && !inInput) {
        e.preventDefault();
        e.stopPropagation();
        const r = cropRectRef.current;
        const mod = r.x > 0 || r.y > 0 || r.w < imgW || r.h < imgH;
        if (mod) onConfirmCrop(r);
        else onUseFullImage();
        return;
      }

      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpaceHeld(true);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        const nz = Math.min(MODAL_MAX_ZOOM, zoomRef.current * 1.25);
        zoomRef.current = nz;
        setZoom(nz);
      } else if (e.key === '-') {
        e.preventDefault();
        const nz = Math.max(MODAL_MIN_ZOOM, zoomRef.current * 0.8);
        zoomRef.current = nz;
        setZoom(nz);
      } else if (e.key === '0') {
        e.preventDefault();
        computeAndApplyFit();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [onCancel, onConfirmCrop, onUseFullImage, imgW, imgH, computeAndApplyFit]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.22 : 0.82;
    const curZ = zoomRef.current;
    const nextZ = Math.max(MODAL_MIN_ZOOM, Math.min(MODAL_MAX_ZOOM, curZ * factor));
    const cx = e.clientX - rect.left - rect.width / 2;
    const cy = e.clientY - rect.top - rect.height / 2;
    const ratio = nextZ / curZ;
    const nextPx = cx - (cx - panRef.current.x) * ratio;
    const nextPy = cy - (cy - panRef.current.y) * ratio;
    zoomRef.current = nextZ;
    panRef.current = {x: nextPx, y: nextPy};
    setZoom(nextZ);
    setPanX(nextPx);
    setPanY(nextPy);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
    }
    pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});

    if (pointersRef.current.size === 2) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      panDragRef.current.active = false;
      setIsPanning(false);
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startZoom: zoomRef.current,
        startMidX: (pts[0].x + pts[1].x) * 0.5,
        startMidY: (pts[0].y + pts[1].y) * 0.5,
        origPanX: panRef.current.x,
        origPanY: panRef.current.y,
      };
      return;
    }

    if (spaceHeld || (e.pointerType === 'mouse' && (e.button === 1 || e.button === 2))) {
      panDragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: panRef.current.x,
        origPanY: panRef.current.y,
      };
      setIsPanning(true);
      return;
    }

    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const geo = getStageGeometry();
    if (!geo) return;
    const localX = e.clientX - geo.rect.left;
    const localY = e.clientY - geo.rect.top;
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const zone = hitTestZone(localX, localY, isTouch);
    const startImgX = Math.max(
      0,
      Math.min(imgW, Math.round((localX - geo.ox) / Math.max(0.0001, geo.zoom))),
    );
    const startImgY = Math.max(
      0,
      Math.min(imgH, Math.round((localY - geo.oy) / Math.max(0.0001, geo.zoom))),
    );

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      mode: zone,
      startLocalX: localX,
      startLocalY: localY,
      origRect: {...cropRectRef.current},
      startImgX,
      startImgY,
      moved: false,
      shiftHeld: e.shiftKey,
    };
    setHoveredZone(zone);
    renderRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    }

    if (pinchRef.current.active && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const nextZ = Math.max(
        MODAL_MIN_ZOOM,
        Math.min(
          MODAL_MAX_ZOOM,
          pinchRef.current.startZoom * (dist / pinchRef.current.startDist),
        ),
      );
      const nextPx =
        pinchRef.current.origPanX + (midX - pinchRef.current.startMidX);
      const nextPy =
        pinchRef.current.origPanY + (midY - pinchRef.current.startMidY);
      zoomRef.current = nextZ;
      panRef.current = {x: nextPx, y: nextPy};
      setZoom(nextZ);
      setPanX(nextPx);
      setPanY(nextPy);
      return;
    }

    if (panDragRef.current.active || dragRef.current.active) {
      return;
    }

    const geo = getStageGeometry();
    if (!geo) return;
    const localX = e.clientX - geo.rect.left;
    const localY = e.clientY - geo.rect.top;
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const nextZone = hitTestZone(localX, localY, isTouch);
    setHoveredZone((prev) => (prev === nextZone ? prev : nextZone));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }
  };

  const handleFieldChange = (field: 'x' | 'y' | 'w' | 'h', raw: number) => {
    if (!Number.isFinite(raw)) return;
    const val = Math.round(raw);
    const cur = cropRectRef.current;
    let next: Rect = {...cur};
    if (field === 'x') {
      const nx = Math.max(0, Math.min(imgW - 1, val));
      next = {x: nx, y: cur.y, w: Math.max(1, Math.min(cur.w, imgW - nx)), h: cur.h};
    } else if (field === 'y') {
      const ny = Math.max(0, Math.min(imgH - 1, val));
      next = {x: cur.x, y: ny, w: cur.w, h: Math.max(1, Math.min(cur.h, imgH - ny))};
    } else if (field === 'w') {
      next = {...cur, w: Math.max(1, Math.min(imgW - cur.x, val))};
    } else {
      next = {...cur, h: Math.max(1, Math.min(imgH - cur.y, val))};
    }
    const clamped = clampRectToBounds(next, imgW, imgH);
    cropRectRef.current = clamped;
    setCropRect(clamped);
    setTrimFeedback(null);
  };

  const handleAutoTrim = () => {
    const trimmed = autoTrimSmart(buffer, 16, 26);
    cropRectRef.current = trimmed;
    setCropRect(trimmed);
    setDrawFreshMode(false);
    if (trimmed.w === imgW && trimmed.h === imgH) {
      setTrimFeedback(t('crop.alreadyFull'));
    } else {
      setTrimFeedback(
        t('crop.autoTrimAdjusted', {w: trimmed.w, h: trimmed.h}),
      );
    }
  };

  const handleResetFull = () => {
    const full = {x: 0, y: 0, w: imgW, h: imgH};
    cropRectRef.current = full;
    setCropRect(full);
    setDrawFreshMode(false);
    setTrimFeedback(null);
  };

  const cursorStyle = isPanning
    ? 'grabbing'
    : spaceHeld
      ? 'grab'
      : drawFreshMode
        ? 'crosshair'
        : MODAL_CURSORS[dragRef.current.active ? dragRef.current.mode : hoveredZone];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      style={{backgroundColor: TOKENS.scrimModal}}
      className="absolute inset-0 z-[60] p-2 sm:p-4 flex items-center justify-center overflow-hidden">
      <div className="pr-popover w-full max-w-5xl h-[min(92%,760px)] max-h-[calc(100%-16px)] flex flex-col overflow-hidden">
        {/* ================= UNIFIED 36px FLAT MODAL HEADER ================= */}
        <div className="min-h-[36px] flex flex-wrap items-center justify-between gap-2 px-4 py-1 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 id={titleId} className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {t('crop.title')}
            </h2>
            <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)] truncate max-w-[260px]">
              {fileName} · {imgW}×{imgH} px
            </span>
          </div>

          {/* Zoom & Free-Draw Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawFreshMode((v) => !v)}
              data-studio-tip={t('crop.drawBoxTip')}
              className={`pr-btn pr-btn-sm ${drawFreshMode ? 'pr-btn-active' : ''}`}>
              <ToolIconCrop size={14} />
              <span className="max-[520px]:hidden">{t('crop.drawBox')}</span>
              <span className="min-[521px]:hidden">{t('crop.drawBoxShort')}</span>
            </button>

            <div className="hidden sm:inline-flex items-center gap-0.5 px-1 h-[24px] rounded-[3px] bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  const nz = Math.max(MODAL_MIN_ZOOM, zoomRef.current * 0.78);
                  zoomRef.current = nz;
                  setZoom(nz);
                }}
                aria-label={t('canvas.zoomOutAria')}
                data-studio-tip={t('canvas.zoomOutTitle')}
                className="pr-btn-ghost !h-[20px] !w-[22px] !p-0">
                <UiIconZoomOut size={14} />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-primary)] px-1 min-w-[42px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  const nz = Math.min(MODAL_MAX_ZOOM, zoomRef.current * 1.28);
                  zoomRef.current = nz;
                  setZoom(nz);
                }}
                aria-label={t('canvas.zoomInAria')}
                data-studio-tip={t('canvas.zoomInTitle')}
                className="pr-btn-ghost !h-[20px] !w-[22px] !p-0">
                <ToolIconZoom size={14} />
              </button>
              <div className="pr-divider-v h-3.5 mx-0.5" />
              <button
                type="button"
                onClick={() => computeAndApplyFit()}
                data-studio-tip={t('crop.fitTitle')}
                className="pr-btn-ghost !h-[20px] !px-1.5 !text-[11px]">
                {t('context.fit')}
              </button>
              <button
                type="button"
                onClick={() => {
                  zoomRef.current = 1;
                  panRef.current = {x: 0, y: 0};
                  setZoom(1);
                  setPanX(0);
                  setPanY(0);
                }}
                data-studio-tip={t('crop.zoom100Title')}
                className={`pr-btn-ghost !h-[20px] !px-1.5 font-mono !text-[11px] ${
                  Math.abs(zoom - 1) < 0.04 ? 'pr-btn-active' : ''
                }`}>
                100%
              </button>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label={t('crop.cancelAria')}
              data-studio-tip={t('crop.cancelTitle')}
              className="pr-btn-ghost !w-[24px] !h-[24px] !p-0 shrink-0">
              <UiIconClose size={14} />
            </button>
          </div>
        </div>

        {/* ================= INTERACTIVE CROP STAGE ================= */}
        <div
          ref={stageRef}
          onWheel={handleWheel}
          className="flex-1 min-h-[150px] relative overflow-hidden bg-[var(--bg-canvas)] select-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              imageRendering: 'pixelated',
              cursor: cursorStyle,
            }}
            className="absolute inset-0 w-full h-full block touch-none"
          />

          {/* Opaque contextual helper bar */}
          <div className="pr-popover pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 px-2.5 py-1 text-[11px] text-[var(--text-secondary)] max-w-[94%] truncate">
            {trimFeedback ? (
              <span className="text-[var(--text-primary)] font-medium">{trimFeedback}</span>
            ) : drawFreshMode ? (
              <span className="text-[var(--text-primary)] font-medium">
                {t('crop.hintDrawFresh')}
              </span>
            ) : isModified ? (
              <span>{t('crop.hintModified')}</span>
            ) : (
              <span>{t('crop.hintIdle')}</span>
            )}
          </div>
        </div>

        {/* ================= PRECISION TOOLBAR ================= */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 [@media(max-height:450px)]:py-1.5 bg-[var(--bg-panel)] border-t border-[var(--border-subtle)] shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoTrim}
              data-studio-tip={t('crop.autoTrimBtnTip')}
              className="pr-btn">
              {t('crop.autoTrimBtn')}
            </button>

            <button
              type="button"
              onClick={handleResetFull}
              disabled={!isModified}
              data-studio-tip={t('crop.resetFullTip')}
              className="pr-btn">
              {t('crop.resetFull')}
            </button>

            <div className="pr-divider-v h-5 hidden sm:block" />

            {/* Crisp Editable X / Y / W / H Numeric Fields */}
            <div className="inline-flex flex-wrap items-center gap-2 font-mono tabular-nums text-[12px]">
              <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <span>X</span>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, imgW - 1)}
                  value={cropRect.x}
                  aria-label={t('crop.xAria')}
                  onChange={(e) => handleFieldChange('x', Number(e.target.value))}
                  className="pr-input w-[56px] font-mono tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <span>Y</span>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, imgH - 1)}
                  value={cropRect.y}
                  aria-label={t('crop.yAria')}
                  onChange={(e) => handleFieldChange('y', Number(e.target.value))}
                  className="pr-input w-[56px] font-mono tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <span>{t('crop.widthLabel')}</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, imgW - cropRect.x)}
                  value={cropRect.w}
                  aria-label={t('crop.wAria')}
                  onChange={(e) => handleFieldChange('w', Number(e.target.value))}
                  className="pr-input w-[62px] font-mono tabular-nums font-semibold"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <span>{t('crop.heightLabel')}</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, imgH - cropRect.y)}
                  value={cropRect.h}
                  aria-label={t('crop.hAria')}
                  onChange={(e) => handleFieldChange('h', Number(e.target.value))}
                  className="pr-input w-[62px] font-mono tabular-nums font-semibold"
                />
              </label>
            </div>
          </div>

          <StudioCheckbox
            checked={showOnImport}
            onChange={onToggleShowOnImport}
            label={t('crop.showOnImport')}
            labelClassName="whitespace-nowrap"
          />
        </div>

        {/* ================= UNIFIED 44px FLAT ACTION FOOTER ================= */}
        <div className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] shrink-0">
          <div className="hidden md:flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--semantic-ok)] shrink-0" />
            <span>{t('crop.nonDestructive')}</span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="pr-btn">
              {t('dialog.cancel')}
            </button>

            {isModified ? (
              <>
                <button
                  type="button"
                  onClick={onUseFullImage}
                  className="pr-btn">
                  {t('crop.useFull')}
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => onConfirmCrop(cropRect)}
                  className="pr-btn-primary">
                  <ToolIconCrop size={14} />
                  <span>
                    {t('crop.cropAndRestore', {w: cropRect.w, h: cropRect.h})}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                autoFocus
                onClick={onUseFullImage}
                className="pr-btn-primary">
                <span>{t('crop.useFullDims', {w: imgW, h: imgH})}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
