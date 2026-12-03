import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type {
  BoardElement,
  CardElement,
  PaperStyle,
  Point,
  ShapeElement,
  StrokeElement,
  ToolType,
  Viewport,
} from '../types/whiteboard';
import { createId } from '../utils/boardStore';
import {
  computeTwoFingerTransform,
  getElementBounds,
  getLineAngleDegrees,
  hitTestElement,
  resolveDisplayColor,
  screenToWorld,
  simplifyStrokePoints,
  snapAnglePoint,
  translateElement,
  worldToScreen,
} from '../utils/geometry';

export const STICKY_COLORS = [
  { label: '黄色', value: '#FEF08A' },
  { label: '水色', value: '#BAE6FD' },
  { label: '緑色', value: '#BBF7D0' },
  { label: 'ピンク', value: '#FECDD3' },
  { label: '白', value: '#FFFFFF' },
];

interface WhiteboardCanvasProps {
  boardId: string;
  elements: BoardElement[];
  paperStyle: PaperStyle;
  isDark: boolean;
  tool: ToolType;
  straightLineMode: boolean;
  color: string;
  strokeWidth: number;
  viewport: Viewport;
  onChangeViewport: (vp: Viewport) => void;
  onCommitElements: (nextElements: BoardElement[]) => void;
  onUpdateElementsQuiet: (nextElements: BoardElement[]) => void;
  onSelectTool: (tool: ToolType) => void;
}

type InteractionState =
  | { kind: 'idle' }
  | { kind: 'panning'; lastScreen: Point }
  | {
      kind: 'drawing-freehand';
      points: Point[];
      color: string;
      width: number;
      opacity: number;
    }
  | {
      kind: 'drawing-line';
      start: Point;
      end: Point;
      color: string;
      width: number;
      opacity: number;
      shiftHeld: boolean;
    }
  | {
      kind: 'drawing-shape';
      shapeKind: 'rect' | 'ellipse' | 'arrow';
      start: Point;
      end: Point;
      color: string;
      width: number;
      shiftHeld: boolean;
    }
  | {
      kind: 'erasing';
      erasedIds: Set<string>;
      workingElements: BoardElement[];
    }
  | {
      kind: 'moving-element';
      elementId: string;
      lastWorld: Point;
      workingElements: BoardElement[];
      moved: boolean;
    }
  | {
      kind: 'resizing-card';
      elementId: string;
      startWorld: Point;
      origWidth: number;
      origHeight: number;
      workingElements: BoardElement[];
    }
  | {
      kind: 'placing-card';
      variant: 'sticky' | 'text';
      worldPt: Point;
    };

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (para === '') {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function drawBoardElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  isDark = false
): void {
  if (el.type === 'stroke') {
    if (el.points.length === 0) return;
    const strokeColor = resolveDisplayColor(el.color, isDark);
    ctx.save();
    ctx.globalAlpha = el.opacity;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = el.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    if (el.isLine || el.points.length === 2) {
      const first = el.points[0];
      const last = el.points[el.points.length - 1];
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
    } else if (el.points.length === 1) {
      ctx.arc(el.points[0].x, el.points[0].y, el.width / 2, 0, Math.PI * 2);
      ctx.fillStyle = strokeColor;
      ctx.fill();
      ctx.restore();
      return;
    } else {
      ctx.moveTo(el.points[0].x, el.points[0].y);
      for (let i = 1; i < el.points.length - 1; i++) {
        const midX = (el.points[i].x + el.points[i + 1].x) / 2;
        const midY = (el.points[i].y + el.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(el.points[i].x, el.points[i].y, midX, midY);
      }
      const last = el.points[el.points.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (el.type === 'shape') {
    const shapeColor = resolveDisplayColor(el.color, isDark);
    ctx.save();
    ctx.strokeStyle = shapeColor;
    ctx.fillStyle = shapeColor;
    ctx.lineWidth = el.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const minX = Math.min(el.x1, el.x2);
    const minY = Math.min(el.y1, el.y2);
    const w = Math.abs(el.x2 - el.x1);
    const h = Math.abs(el.y2 - el.y1);

    if (el.shapeKind === 'rect') {
      ctx.beginPath();
      ctx.roundRect(minX, minY, w, h, 4);
      ctx.stroke();
    } else if (el.shapeKind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(minX + w / 2, minY + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (el.shapeKind === 'arrow') {
      ctx.beginPath();
      ctx.moveTo(el.x1, el.y1);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();

      const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
      const headLen = Math.max(12, el.width * 3.5);
      ctx.beginPath();
      ctx.moveTo(el.x2, el.y2);
      ctx.lineTo(
        el.x2 - headLen * Math.cos(angle - Math.PI / 6),
        el.y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        el.x2 - headLen * Math.cos(angle + Math.PI / 6),
        el.y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // card (sticky note or plain text)
  ctx.save();
  if (el.variant === 'sticky') {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = el.bgColor;
    ctx.beginPath();
    ctx.roundRect(el.x, el.y, el.width, el.height, 10);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const padding = el.variant === 'sticky' ? 14 : 6;
  ctx.font = `500 ${el.fontSize}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle =
    el.variant === 'text' ? resolveDisplayColor(el.textColor, isDark) : el.textColor;
  ctx.textBaseline = 'top';
  const lineHeight = Math.round(el.fontSize * 1.48);
  const lines = wrapTextLines(ctx, el.text, Math.max(40, el.width - padding * 2));
  lines.forEach((line, idx) => {
    const yPos = el.y + padding + idx * lineHeight;
    if (yPos + lineHeight <= el.y + el.height + 6) {
      ctx.fillText(line, el.x + padding, yPos);
    }
  });
  ctx.restore();
}

export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  paperStyle: PaperStyle,
  isDark = false
): void {
  ctx.fillStyle = isDark ? '#0F172A' : '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  if (paperStyle === 'blank') return;

  const step = 32 * viewport.zoom;
  if (step < 8) return;

  const offsetX = ((viewport.x % step) + step) % step;
  const offsetY = ((viewport.y % step) + step) % step;

  ctx.save();
  if (paperStyle === 'grid') {
    ctx.strokeStyle = isDark
      ? 'rgba(148, 163, 184, 0.14)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < width; x += step) {
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, height);
    }
    for (let y = offsetY; y < height; y += step) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(width, Math.round(y) + 0.5);
    }
    ctx.stroke();
  } else if (paperStyle === 'dots') {
    ctx.fillStyle = isDark
      ? 'rgba(148, 163, 184, 0.24)'
      : 'rgba(100, 116, 139, 0.30)';
    for (let x = offsetX; x < width; x += step) {
      for (let y = offsetY; y < height; y += step) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }
  ctx.restore();
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  boardId,
  elements,
  paperStyle,
  isDark,
  tool,
  straightLineMode,
  color,
  strokeWidth,
  viewport,
  onChangeViewport,
  onCommitElements,
  onUpdateElementsQuiet,
  onSelectTool,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<InteractionState>({ kind: 'idle' });
  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const suppressSingleUntilAllUpRef = useRef<boolean>(false);
  const viewportRef = useRef<Viewport>(viewport);
  viewportRef.current = viewport;

  const [size, setSize] = useState({ width: 1000, height: 700 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [livePreviewTick, setLivePreviewTick] = useState(0);
  const [lineHud, setLineHud] = useState<{ length: number; angle: number } | null>(
    null
  );

  // Reset selection when switching boards
  useEffect(() => {
    setSelectedId(null);
    setEditingCardId(null);
    interactionRef.current = { kind: 'idle' };
    setLineHud(null);
  }, [boardId]);

  // Clear selection if selected element was deleted externally (e.g. undo)
  useEffect(() => {
    if (selectedId && !elements.some((el) => el.id === selectedId)) {
      setSelectedId(null);
    }
    if (editingCardId && !elements.some((el) => el.id === editingCardId)) {
      setEditingCardId(null);
    }
  }, [elements, selectedId, editingCardId]);

  // Track container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Spacebar temporary pan + Delete selected element
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        onCommitElements(elements.filter((el) => el.id !== selectedId));
        setSelectedId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectedId, elements, onCommitElements]);

  // Render canvas whenever elements, viewport, paperStyle, selection, or live interaction changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    drawPaperBackground(ctx, size.width, size.height, viewport, paperStyle, isDark);

    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    const activeInteraction = interactionRef.current;
    const listToDraw =
      activeInteraction.kind === 'erasing' ||
      activeInteraction.kind === 'moving-element' ||
      activeInteraction.kind === 'resizing-card'
        ? activeInteraction.workingElements
        : elements;

    for (const el of listToDraw) {
      if (editingCardId && el.id === editingCardId) {
        // Rendered by live HTML textarea overlay while editing
        continue;
      }
      drawBoardElement(ctx, el, isDark);
    }

    // Live drawing previews
    if (activeInteraction.kind === 'drawing-freehand') {
      drawBoardElement(
        ctx,
        {
          id: '__preview__',
          type: 'stroke',
          points: activeInteraction.points,
          color: activeInteraction.color,
          width: activeInteraction.width,
          opacity: activeInteraction.opacity,
          isLine: false,
        },
        isDark
      );
    } else if (activeInteraction.kind === 'drawing-line') {
      const endPt = activeInteraction.shiftHeld
        ? snapAnglePoint(activeInteraction.start, activeInteraction.end, 45)
        : activeInteraction.end;
      drawBoardElement(
        ctx,
        {
          id: '__preview_line__',
          type: 'stroke',
          points: [activeInteraction.start, endPt],
          color: activeInteraction.color,
          width: activeInteraction.width,
          opacity: activeInteraction.opacity,
          isLine: true,
        },
        isDark
      );
      // Draw subtle endpoint handles for crisp straight-line visual feedback
      ctx.save();
      ctx.fillStyle = isDark ? '#60A5FA' : '#2563EB';
      ctx.beginPath();
      ctx.arc(activeInteraction.start.x, activeInteraction.start.y, 4 / viewport.zoom, 0, Math.PI * 2);
      ctx.arc(endPt.x, endPt.y, 4 / viewport.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (activeInteraction.kind === 'drawing-shape') {
      let { end } = activeInteraction;
      if (activeInteraction.shiftHeld) {
        if (activeInteraction.shapeKind === 'arrow') {
          end = snapAnglePoint(activeInteraction.start, end, 45);
        } else {
          const dx = end.x - activeInteraction.start.x;
          const dy = end.y - activeInteraction.start.y;
          const side = Math.max(Math.abs(dx), Math.abs(dy));
          end = {
            x: activeInteraction.start.x + Math.sign(dx || 1) * side,
            y: activeInteraction.start.y + Math.sign(dy || 1) * side,
          };
        }
      }
      drawBoardElement(
        ctx,
        {
          id: '__preview_shape__',
          type: 'shape',
          shapeKind: activeInteraction.shapeKind,
          x1: activeInteraction.start.x,
          y1: activeInteraction.start.y,
          x2: end.x,
          y2: end.y,
          color: activeInteraction.color,
          width: activeInteraction.width,
        },
        isDark
      );
    }

    // Selection bounding box
    if (selectedId && !editingCardId) {
      const selectedEl = listToDraw.find((el) => el.id === selectedId);
      if (selectedEl) {
        const bounds = getElementBounds(selectedEl);
        ctx.save();
        ctx.strokeStyle = isDark ? '#60A5FA' : '#2563EB';
        ctx.lineWidth = 1.5 / viewport.zoom;
        ctx.setLineDash([5 / viewport.zoom, 4 / viewport.zoom]);
        ctx.strokeRect(
          bounds.minX - 4,
          bounds.minY - 4,
          bounds.width + 8,
          bounds.height + 8
        );
        ctx.setLineDash([]);
        if (selectedEl.type === 'card') {
          const handleSize = 10 / viewport.zoom;
          ctx.fillStyle = isDark ? '#0F172A' : '#FFFFFF';
          ctx.strokeStyle = isDark ? '#60A5FA' : '#2563EB';
          ctx.lineWidth = 2 / viewport.zoom;
          ctx.fillRect(
            bounds.maxX + 4 - handleSize / 2,
            bounds.maxY + 4 - handleSize / 2,
            handleSize,
            handleSize
          );
          ctx.strokeRect(
            bounds.maxX + 4 - handleSize / 2,
            bounds.maxY + 4 - handleSize / 2,
            handleSize,
            handleSize
          );
        }
        ctx.restore();
      }
    }

    ctx.restore();
    ctx.restore();
  }, [
    size,
    elements,
    viewport,
    paperStyle,
    isDark,
    selectedId,
    editingCardId,
    livePreviewTick,
  ]);

  const getLocalScreenPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: clientX, y: clientY };
      return { x: clientX - rect.left, y: clientY - rect.top };
    },
    []
  );

  const safeSetPointerCapture = (
    target: HTMLCanvasElement,
    pointerId: number
  ) => {
    try {
      target.setPointerCapture(pointerId);
    } catch {
      // Ignore if pointer is synthetic or no longer active
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingCardId) {
      setEditingCardId(null);
    }

    const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
    activePointersRef.current.set(e.pointerId, screenPt);

    // Universal two-finger pan regardless of active tool
    if (activePointersRef.current.size >= 2) {
      if (interactionRef.current.kind !== 'idle') {
        interactionRef.current = { kind: 'idle' };
        setLineHud(null);
        setLivePreviewTick((t) => t + 1);
      }
      suppressSingleUntilAllUpRef.current = true;
      return;
    }

    if (suppressSingleUntilAllUpRef.current) {
      return;
    }

    const worldPt = screenToWorld(screenPt, viewport);

    // Middle mouse or Pan tool or Space held -> Pan
    if (e.button === 1 || tool === 'pan' || spacePressed) {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      interactionRef.current = { kind: 'panning', lastScreen: screenPt };
      return;
    }

    if (e.button !== 0) return;

    if (tool === 'select') {
      // Check resize handle on currently selected card
      if (selectedId) {
        const currentSelected = elements.find((el) => el.id === selectedId);
        if (currentSelected && currentSelected.type === 'card') {
          const hx = currentSelected.x + currentSelected.width + 4;
          const hy = currentSelected.y + currentSelected.height + 4;
          if (Math.hypot(worldPt.x - hx, worldPt.y - hy) <= 14 / viewport.zoom) {
            safeSetPointerCapture(e.currentTarget, e.pointerId);
            interactionRef.current = {
              kind: 'resizing-card',
              elementId: currentSelected.id,
              startWorld: worldPt,
              origWidth: currentSelected.width,
              origHeight: currentSelected.height,
              workingElements: elements,
            };
            return;
          }
        }
      }

      // Hit test from top-most element down
      let hit: BoardElement | undefined;
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTestElement(elements[i], worldPt, 10 / viewport.zoom)) {
          hit = elements[i];
          break;
        }
      }
      if (hit) {
        setSelectedId(hit.id);
        safeSetPointerCapture(e.currentTarget, e.pointerId);
        interactionRef.current = {
          kind: 'moving-element',
          elementId: hit.id,
          lastWorld: worldPt,
          workingElements: elements,
          moved: false,
        };
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (tool === 'eraser') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      const erasedIds = new Set<string>();
      const working = elements.filter((el) => {
        if (hitTestElement(el, worldPt, 12 / viewport.zoom)) {
          erasedIds.add(el.id);
          return false;
        }
        return true;
      });
      interactionRef.current = {
        kind: 'erasing',
        erasedIds,
        workingElements: working,
      };
      if (erasedIds.size > 0) {
        setLivePreviewTick((t) => t + 1);
      }
      return;
    }

    if (tool === 'card' || tool === 'text') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      interactionRef.current = {
        kind: 'placing-card',
        variant: tool === 'card' ? 'sticky' : 'text',
        worldPt,
      };
      return;
    }

    if (tool === 'pen' || tool === 'marker') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      const isMarker = tool === 'marker';
      const drawWidth = isMarker ? Math.max(12, strokeWidth * 3) : strokeWidth;
      const drawOpacity = isMarker ? 0.38 : 1;

      if (straightLineMode) {
        interactionRef.current = {
          kind: 'drawing-line',
          start: worldPt,
          end: worldPt,
          color,
          width: drawWidth,
          opacity: drawOpacity,
          shiftHeld: e.shiftKey,
        };
        setLineHud({ length: 0, angle: 0 });
      } else {
        interactionRef.current = {
          kind: 'drawing-freehand',
          points: [worldPt],
          color,
          width: drawWidth,
          opacity: drawOpacity,
        };
      }
      setLivePreviewTick((t) => t + 1);
      return;
    }

    if (tool === 'rect' || tool === 'ellipse' || tool === 'arrow') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      interactionRef.current = {
        kind: 'drawing-shape',
        shapeKind: tool,
        start: worldPt,
        end: worldPt,
        color,
        width: strokeWidth,
        shiftHeld: e.shiftKey,
      };
      setLivePreviewTick((t) => t + 1);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = getLocalScreenPoint(e.clientX, e.clientY);

    if (
      activePointersRef.current.has(e.pointerId) &&
      activePointersRef.current.size >= 2
    ) {
      const entries = Array.from(activePointersRef.current.entries());
      const [idA, prevA] = entries[0];
      const [idB, prevB] = entries[1];
      activePointersRef.current.set(e.pointerId, screenPt);
      if (e.pointerId === idA || e.pointerId === idB) {
        const nextA = idA === e.pointerId ? screenPt : prevA;
        const nextB = idB === e.pointerId ? screenPt : prevB;
        const nextVp = computeTwoFingerTransform(
          prevA,
          prevB,
          nextA,
          nextB,
          viewportRef.current
        );
        viewportRef.current = nextVp;
        onChangeViewport(nextVp);
      }
      return;
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, screenPt);
    }

    if (suppressSingleUntilAllUpRef.current) return;

    const inter = interactionRef.current;
    if (inter.kind === 'idle') return;

    const worldPt = screenToWorld(screenPt, viewport);

    if (inter.kind === 'panning') {
      const dx = screenPt.x - inter.lastScreen.x;
      const dy = screenPt.y - inter.lastScreen.y;
      inter.lastScreen = screenPt;
      onChangeViewport({
        ...viewport,
        x: viewport.x + dx,
        y: viewport.y + dy,
      });
      return;
    }

    if (inter.kind === 'drawing-freehand') {
      inter.points.push(worldPt);
      setLivePreviewTick((t) => t + 1);
      return;
    }

    if (inter.kind === 'drawing-line') {
      inter.end = worldPt;
      inter.shiftHeld = e.shiftKey;
      const effectiveEnd = e.shiftKey
        ? snapAnglePoint(inter.start, worldPt, 45)
        : worldPt;
      setLineHud({
        length: Math.round(
          Math.hypot(effectiveEnd.x - inter.start.x, effectiveEnd.y - inter.start.y)
        ),
        angle: getLineAngleDegrees(inter.start, effectiveEnd),
      });
      setLivePreviewTick((t) => t + 1);
      return;
    }

    if (inter.kind === 'drawing-shape') {
      inter.end = worldPt;
      inter.shiftHeld = e.shiftKey;
      setLivePreviewTick((t) => t + 1);
      return;
    }

    if (inter.kind === 'erasing') {
      let changed = false;
      const nextWorking = inter.workingElements.filter((el) => {
        if (hitTestElement(el, worldPt, 12 / viewport.zoom)) {
          inter.erasedIds.add(el.id);
          changed = true;
          return false;
        }
        return true;
      });
      if (changed) {
        inter.workingElements = nextWorking;
        setLivePreviewTick((t) => t + 1);
      }
      return;
    }

    if (inter.kind === 'moving-element') {
      const dx = worldPt.x - inter.lastWorld.x;
      const dy = worldPt.y - inter.lastWorld.y;
      if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
        inter.lastWorld = worldPt;
        inter.moved = true;
        inter.workingElements = inter.workingElements.map((el) =>
          el.id === inter.elementId ? translateElement(el, dx, dy) : el
        );
        setLivePreviewTick((t) => t + 1);
      }
      return;
    }

    if (inter.kind === 'resizing-card') {
      const dx = worldPt.x - inter.startWorld.x;
      const dy = worldPt.y - inter.startWorld.y;
      const newW = Math.max(120, Math.round(inter.origWidth + dx));
      const newH = Math.max(48, Math.round(inter.origHeight + dy));
      inter.workingElements = inter.workingElements.map((el) =>
        el.id === inter.elementId && el.type === 'card'
          ? { ...el, width: newW, height: newH }
          : el
      );
      setLivePreviewTick((t) => t + 1);
    }
  };

  const finishInteraction = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    const wasSuppressed = suppressSingleUntilAllUpRef.current;
    if (activePointersRef.current.size === 0) {
      suppressSingleUntilAllUpRef.current = false;
    }

    const inter = interactionRef.current;
    interactionRef.current = { kind: 'idle' };
    setLineHud(null);

    if (wasSuppressed) {
      return;
    }

    if (inter.kind === 'drawing-freehand') {
      const simplified = simplifyStrokePoints(inter.points, 2);
      const stroke: StrokeElement = {
        id: createId('el'),
        type: 'stroke',
        points: simplified,
        color: inter.color,
        width: inter.width,
        opacity: inter.opacity,
        isLine: false,
      };
      onCommitElements([...elements, stroke]);
    } else if (inter.kind === 'drawing-line') {
      const endPt = inter.shiftHeld
        ? snapAnglePoint(inter.start, inter.end, 45)
        : inter.end;
      if (Math.hypot(endPt.x - inter.start.x, endPt.y - inter.start.y) >= 2) {
        const lineStroke: StrokeElement = {
          id: createId('el'),
          type: 'stroke',
          points: [inter.start, endPt],
          color: inter.color,
          width: inter.width,
          opacity: inter.opacity,
          isLine: true,
        };
        onCommitElements([...elements, lineStroke]);
      }
    } else if (inter.kind === 'drawing-shape') {
      let end = inter.end;
      if (inter.shiftHeld) {
        if (inter.shapeKind === 'arrow') {
          end = snapAnglePoint(inter.start, end, 45);
        } else {
          const dx = end.x - inter.start.x;
          const dy = end.y - inter.start.y;
          const side = Math.max(Math.abs(dx), Math.abs(dy));
          end = {
            x: inter.start.x + Math.sign(dx || 1) * side,
            y: inter.start.y + Math.sign(dy || 1) * side,
          };
        }
      }
      if (Math.hypot(end.x - inter.start.x, end.y - inter.start.y) >= 4) {
        const shape: ShapeElement = {
          id: createId('el'),
          type: 'shape',
          shapeKind: inter.shapeKind,
          x1: inter.start.x,
          y1: inter.start.y,
          x2: end.x,
          y2: end.y,
          color: inter.color,
          width: inter.width,
        };
        onCommitElements([...elements, shape]);
      }
    } else if (inter.kind === 'erasing') {
      if (inter.erasedIds.size > 0) {
        onCommitElements(inter.workingElements);
      }
    } else if (inter.kind === 'moving-element') {
      if (inter.moved) {
        onCommitElements(inter.workingElements);
      }
    } else if (inter.kind === 'resizing-card') {
      onCommitElements(inter.workingElements);
    } else if (inter.kind === 'placing-card') {
      const isSticky = inter.variant === 'sticky';
      const newCard: CardElement = {
        id: createId('el'),
        type: 'card',
        variant: inter.variant,
        x: Math.round(inter.worldPt.x - (isSticky ? 110 : 90)),
        y: Math.round(inter.worldPt.y - (isSticky ? 65 : 22)),
        width: isSticky ? 220 : 240,
        height: isSticky ? 140 : 60,
        text: '',
        bgColor: isSticky ? '#FEF08A' : 'transparent',
        textColor: '#0F172A',
        fontSize: 15,
      };
      onCommitElements([...elements, newCard]);
      setSelectedId(newCard.id);
      setEditingCardId(newCard.id);
      onSelectTool('select');
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
    const worldPt = screenToWorld(screenPt, viewport);
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.type === 'card' && hitTestElement(el, worldPt, 4)) {
        setSelectedId(el.id);
        setEditingCardId(el.id);
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldBefore = screenToWorld(screenPt, viewport);
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextZoom = Math.min(3, Math.max(0.25, Math.round(viewport.zoom * factor * 100) / 100));
      onChangeViewport({
        zoom: nextZoom,
        x: screenPt.x - worldBefore.x * nextZoom,
        y: screenPt.y - worldBefore.y * nextZoom,
      });
    } else {
      onChangeViewport({
        ...viewport,
        x: viewport.x - e.deltaX,
        y: viewport.y - e.deltaY,
      });
    }
  };

  const selectedElement = selectedId
    ? elements.find((el) => el.id === selectedId) ?? null
    : null;
  const editingCard = editingCardId
    ? (elements.find(
        (el) => el.id === editingCardId && el.type === 'card'
      ) as CardElement | undefined)
    : undefined;

  const selectedScreenPos = selectedElement
    ? worldToScreen(
        {
          x: getElementBounds(selectedElement).minX,
          y: getElementBounds(selectedElement).minY,
        },
        viewport
      )
    : null;

  const cursorClass =
    spacePressed || tool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'select'
      ? 'cursor-default'
      : tool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      data-testid="whiteboard-canvas-container"
      data-active-board-id={boardId}
      data-tool={tool}
      data-straight-mode={String(straightLineMode)}
      data-theme={isDark ? 'dark' : 'light'}
      data-zoom={viewport.zoom.toFixed(2)}
      data-element-count={elements.length}
      className="relative flex-1 w-full h-full overflow-hidden select-none bg-slate-50 dark:bg-slate-900"
    >
      <canvas
        ref={canvasRef}
        data-testid="whiteboard-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={finishInteraction}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        className={`block w-full h-full touch-none ${cursorClass}`}
      />

      {/* Straight-line mode quiet status hint at top-left when ON */}
      {(straightLineMode || lineHud) && (
        <div
          data-testid="straight-line-indicator"
          className="absolute top-14 sm:top-3 left-3 z-10 pointer-events-none bg-white/95 dark:bg-slate-800/95 backdrop-blur border border-blue-200 dark:border-blue-800 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
        >
          <span className="font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
            直線入力モード ON
          </span>
          {lineHud ? (
            <span className="font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
              · {lineHud.length}px · {lineHud.angle}°
            </span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
              · ドラッグで直線 (Shiftで45°固定)
            </span>
          )}
        </div>
      )}

      {/* Contextual Floating Bar for Selected Element */}
      {selectedElement && selectedScreenPos && !editingCard && (
        <div
          style={{
            left: `${Math.max(12, Math.min(size.width - 250, selectedScreenPos.x))}px`,
            top: `${Math.max(12, selectedScreenPos.y - 44)}px`,
          }}
          className="absolute z-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md px-1.5 py-1 flex items-center gap-1 whitespace-nowrap"
        >
          {selectedElement.type === 'card' && (
            <>
              <button
                type="button"
                onClick={() => setEditingCardId(selectedElement.id)}
                aria-label="カードのテキストを編集"
                className="h-7 px-2 rounded text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>編集</span>
              </button>
              {selectedElement.variant === 'sticky' && (
                <div className="flex items-center gap-1 px-1 border-l border-slate-200 dark:border-slate-700 shrink-0">
                  {STICKY_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() =>
                        onCommitElements(
                          elements.map((el) =>
                            el.id === selectedElement.id && el.type === 'card'
                              ? { ...el, bgColor: c.value }
                              : el
                          )
                        )
                      }
                      aria-label={`付箋の色を${c.label}に変更`}
                      className={`w-4 h-4 rounded-full border border-slate-300 shrink-0 ${
                        selectedElement.bgColor === c.value
                          ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-800'
                          : ''
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                </div>
              )}
              <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden="true" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onCommitElements(elements.filter((el) => el.id !== selectedElement.id));
              setSelectedId(null);
            }}
            aria-label="選択した要素を削除"
            className="h-7 px-2 rounded text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>削除</span>
          </button>
        </div>
      )}

      {/* Live Textarea Overlay for Editing Sticky Cards / Text Boxes */}
      {editingCard && (
        <textarea
          value={editingCard.text}
          autoFocus
          placeholder={
            editingCard.variant === 'sticky'
              ? 'メモを入力...'
              : 'テキストを入力...'
          }
          onChange={(e) => {
            const val = e.target.value;
            onUpdateElementsQuiet(
              elements.map((el) =>
                el.id === editingCard.id && el.type === 'card'
                  ? { ...el, text: val }
                  : el
              )
            );
          }}
          onBlur={() => setEditingCardId(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setEditingCardId(null);
            }
          }}
          aria-label="カード内容の入力"
          style={{
            left: `${editingCard.x * viewport.zoom + viewport.x}px`,
            top: `${editingCard.y * viewport.zoom + viewport.y}px`,
            width: `${editingCard.width * viewport.zoom}px`,
            height: `${editingCard.height * viewport.zoom}px`,
            backgroundColor:
              editingCard.variant === 'sticky'
                ? editingCard.bgColor
                : isDark
                ? '#1E293B'
                : '#FFFFFF',
            color:
              editingCard.variant === 'text'
                ? resolveDisplayColor(editingCard.textColor, isDark)
                : editingCard.textColor,
            fontSize: `${editingCard.fontSize * viewport.zoom}px`,
            padding: `${(editingCard.variant === 'sticky' ? 14 : 6) * viewport.zoom}px`,
          }}
          className="absolute z-30 rounded-[10px] border-2 border-blue-600 shadow-lg resize-none focus:outline-none leading-[1.48] font-medium"
        />
      )}
    </div>
  );
};

export function exportBoardToPng(
  boardTitle: string,
  elements: BoardElement[],
  isDark = false
): void {
  const padding = 48;
  let minX = 0;
  let minY = 0;
  let maxX = 1280;
  let maxY = 720;

  if (elements.length > 0) {
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;
    for (const el of elements) {
      const b = getElementBounds(el);
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
    }
    minX -= padding;
    minY -= padding;
    maxX += padding;
    maxY += padding;
  }

  const width = Math.max(400, Math.ceil(maxX - minX));
  const height = Math.max(300, Math.ceil(maxY - minY));

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width * 2;
  exportCanvas.height = height * 2;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(2, 2);
  ctx.fillStyle = isDark ? '#0F172A' : '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(-minX, -minY);

  for (const el of elements) {
    drawBoardElement(ctx, el, isDark);
  }

  const dataUrl = exportCanvas.toDataURL('image/png');
  const link = document.createElement('a');
  const safeName = boardTitle.replace(/[\\/:*?"<>|]/g, '_') || 'soraboard';
  link.download = `${safeName}.png`;
  link.href = dataUrl;
  link.click();
}
