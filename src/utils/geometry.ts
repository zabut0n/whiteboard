import type { BoardElement, Point, Viewport } from '../types/whiteboard';

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function clampZoom(zoom: number): number {
  return Math.min(3, Math.max(0.25, Math.round(zoom * 100) / 100));
}

export function screenToWorld(screen: Point, viewport: Viewport): Point {
  return {
    x: (screen.x - viewport.x) / viewport.zoom,
    y: (screen.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(world: Point, viewport: Viewport): Point {
  return {
    x: world.x * viewport.zoom + viewport.x,
    y: world.y * viewport.zoom + viewport.y,
  };
}

/**
 * Snaps an endpoint relative to start to the nearest angle increment (default 45deg)
 * while preserving the Euclidean distance from start to current.
 */
export function snapAnglePoint(
  start: Point,
  current: Point,
  stepDegrees = 45
): Point {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) {
    return { x: start.x, y: start.y };
  }
  const angleRad = Math.atan2(dy, dx);
  const stepRad = (stepDegrees * Math.PI) / 180;
  const snappedRad = Math.round(angleRad / stepRad) * stepRad;
  return {
    x: start.x + Math.cos(snappedRad) * dist,
    y: start.y + Math.sin(snappedRad) * dist,
  };
}

export function getLineAngleDegrees(start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const normalized = ((Math.round(deg) % 360) + 360) % 360;
  return normalized;
}

export function distancePointToSegment(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq === 0) {
    return Math.hypot(apx, apy);
  }
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
  const closestX = a.x + t * abx;
  const closestY = a.y + t * aby;
  return Math.hypot(p.x - closestX, p.y - closestY);
}

export function getElementBounds(el: BoardElement): BoundingBox {
  if (el.type === 'stroke') {
    if (el.points.length === 0) {
      return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of el.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    const pad = Math.max(el.width / 2, 4);
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      width: maxX - minX + pad * 2,
      height: maxY - minY + pad * 2,
    };
  }
  if (el.type === 'shape') {
    const minX = Math.min(el.x1, el.x2);
    const minY = Math.min(el.y1, el.y2);
    const maxX = Math.max(el.x1, el.x2);
    const maxY = Math.max(el.y1, el.y2);
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }
  return {
    minX: el.x,
    minY: el.y,
    maxX: el.x + el.width,
    maxY: el.y + el.height,
    width: el.width,
    height: el.height,
  };
}

export function hitTestElement(
  el: BoardElement,
  point: Point,
  tolerance = 8
): boolean {
  if (el.type === 'card') {
    return (
      point.x >= el.x - tolerance &&
      point.x <= el.x + el.width + tolerance &&
      point.y >= el.y - tolerance &&
      point.y <= el.y + el.height + tolerance
    );
  }

  if (el.type === 'stroke') {
    const hitDist = Math.max(tolerance, el.width / 2 + 4);
    if (el.points.length === 0) return false;
    if (el.points.length === 1) {
      return Math.hypot(point.x - el.points[0].x, point.y - el.points[0].y) <= hitDist;
    }
    for (let i = 0; i < el.points.length - 1; i++) {
      if (distancePointToSegment(point, el.points[i], el.points[i + 1]) <= hitDist) {
        return true;
      }
    }
    return false;
  }

  // shape
  const hitDist = Math.max(tolerance, el.width / 2 + 4);
  if (el.shapeKind === 'arrow') {
    return (
      distancePointToSegment(
        point,
        { x: el.x1, y: el.y1 },
        { x: el.x2, y: el.y2 }
      ) <= hitDist
    );
  }

  const minX = Math.min(el.x1, el.x2);
  const maxX = Math.max(el.x1, el.x2);
  const minY = Math.min(el.y1, el.y2);
  const maxY = Math.max(el.y1, el.y2);

  if (el.shapeKind === 'rect') {
    const onLeft = distancePointToSegment(point, { x: minX, y: minY }, { x: minX, y: maxY }) <= hitDist;
    const onRight = distancePointToSegment(point, { x: maxX, y: minY }, { x: maxX, y: maxY }) <= hitDist;
    const onTop = distancePointToSegment(point, { x: minX, y: minY }, { x: maxX, y: minY }) <= hitDist;
    const onBottom = distancePointToSegment(point, { x: minX, y: maxY }, { x: maxX, y: maxY }) <= hitDist;
    const inside =
      point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY;
    return onLeft || onRight || onTop || onBottom || inside;
  }

  // ellipse
  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;
  if (rx < 1 || ry < 1) {
    return (
      point.x >= minX - hitDist &&
      point.x <= maxX + hitDist &&
      point.y >= minY - hitDist &&
      point.y <= maxY + hitDist
    );
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const norm =
    ((point.x - cx) * (point.x - cx)) / ((rx + hitDist) * (rx + hitDist)) +
    ((point.y - cy) * (point.y - cy)) / ((ry + hitDist) * (ry + hitDist));
  return norm <= 1;
}

export function translateElement(
  el: BoardElement,
  dx: number,
  dy: number
): BoardElement {
  if (el.type === 'stroke') {
    return {
      ...el,
      points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
    };
  }
  if (el.type === 'shape') {
    return {
      ...el,
      x1: el.x1 + dx,
      y1: el.y1 + dy,
      x2: el.x2 + dx,
      y2: el.y2 + dy,
    };
  }
  return {
    ...el,
    x: el.x + dx,
    y: el.y + dy,
  };
}

/**
 * Downsamples dense pointer points to keep stroke data compact while retaining curve fidelity.
 */
export function simplifyStrokePoints(points: Point[], minDistance = 2.5): Point[] {
  if (points.length <= 2) return points;
  const result: Point[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= minDistance) {
      result.push(pt);
      last = pt;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

const DARK_BLACK_HEXES = new Set([
  '#000',
  '#000000',
  '#0f172a',
  '#111827',
  '#1e293b',
]);

export function resolveDisplayColor(color: string, isDark: boolean): string {
  if (!isDark) return color;
  const normalized = color.trim().toLowerCase();
  if (DARK_BLACK_HEXES.has(normalized)) {
    return '#F8FAFC';
  }
  if (normalized === '#475569' || normalized === '#334155') {
    return '#CBD5E1';
  }
  if (normalized === '#2563eb') {
    return '#60A5FA';
  }
  return color;
}

export function computeTwoFingerPan(
  prevA: Point,
  prevB: Point,
  nextA: Point,
  nextB: Point,
  viewport: Viewport
): Viewport {
  const prevMidX = (prevA.x + prevB.x) / 2;
  const prevMidY = (prevA.y + prevB.y) / 2;
  const nextMidX = (nextA.x + nextB.x) / 2;
  const nextMidY = (nextA.y + nextB.y) / 2;
  return {
    ...viewport,
    x: viewport.x + (nextMidX - prevMidX),
    y: viewport.y + (nextMidY - prevMidY),
  };
}

/**
 * Computes simultaneous two-finger pinch-to-zoom and pan so the world coordinate
 * at the midpoint between the two fingers tracks the moving screen midpoint.
 */
export function computeTwoFingerTransform(
  prevA: Point,
  prevB: Point,
  nextA: Point,
  nextB: Point,
  viewport: Viewport
): Viewport {
  const prevMidX = (prevA.x + prevB.x) / 2;
  const prevMidY = (prevA.y + prevB.y) / 2;
  const nextMidX = (nextA.x + nextB.x) / 2;
  const nextMidY = (nextA.y + nextB.y) / 2;

  const prevDist = Math.hypot(prevB.x - prevA.x, prevB.y - prevA.y);
  const nextDist = Math.hypot(nextB.x - nextA.x, nextB.y - nextA.y);

  let nextZoom = viewport.zoom;
  if (prevDist >= 1 && nextDist >= 1) {
    nextZoom = Math.min(3, Math.max(0.25, viewport.zoom * (nextDist / prevDist)));
  }

  const worldMidX = (prevMidX - viewport.x) / viewport.zoom;
  const worldMidY = (prevMidY - viewport.y) / viewport.zoom;

  return {
    x: nextMidX - worldMidX * nextZoom,
    y: nextMidY - worldMidY * nextZoom,
    zoom: nextZoom,
  };
}

