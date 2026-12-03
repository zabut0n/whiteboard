import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampZoom,
  computeTwoFingerPan,
  computeTwoFingerTransform,
  distancePointToSegment,
  getElementBounds,
  getLineAngleDegrees,
  hitTestElement,
  resolveDisplayColor,
  screenToWorld,
  simplifyStrokePoints,
  snapAnglePoint,
  translateElement,
  worldToScreen,
} from './geometry';
import type { CardElement, ShapeElement, StrokeElement } from '../types/whiteboard';

test('screenToWorld and worldToScreen are inverses under pan and zoom', () => {
  const viewport = { x: 120, y: -40, zoom: 1.5 };
  const worldPt = { x: 240, y: 180 };
  const screenPt = worldToScreen(worldPt, viewport);
  assert.deepEqual(screenPt, { x: 480, y: 230 });
  const roundTrip = screenToWorld(screenPt, viewport);
  assert.ok(Math.abs(roundTrip.x - worldPt.x) < 1e-6);
  assert.ok(Math.abs(roundTrip.y - worldPt.y) < 1e-6);
});

test('clampZoom keeps zoom within [0.25, 3]', () => {
  assert.equal(clampZoom(0.05), 0.25);
  assert.equal(clampZoom(5), 3);
  assert.equal(clampZoom(1.234), 1.23);
});

test('snapAnglePoint snaps straight-line endpoints to nearest 45deg increment', () => {
  const start = { x: 100, y: 100 };
  // Near horizontal (0 deg)
  const nearHoriz = snapAnglePoint(start, { x: 200, y: 112 }, 45);
  assert.ok(Math.abs(nearHoriz.y - 100) < 1e-6);
  assert.ok(nearHoriz.x > 199);

  // Near 45 deg diagonal
  const nearDiag = snapAnglePoint(start, { x: 205, y: 195 }, 45);
  assert.ok(Math.abs((nearDiag.x - start.x) - (nearDiag.y - start.y)) < 1e-6);
  assert.equal(getLineAngleDegrees(start, nearDiag), 45);
});

test('distancePointToSegment computes perpendicular and endpoint distances', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 100, y: 0 };
  assert.equal(distancePointToSegment({ x: 50, y: 12 }, a, b), 12);
  assert.equal(distancePointToSegment({ x: 103, y: 4 }, a, b), 5);
});

test('hitTestElement detects straight lines, freehand strokes, shapes, and cards', () => {
  const line: StrokeElement = {
    id: 'l1',
    type: 'stroke',
    points: [
      { x: 10, y: 10 },
      { x: 110, y: 10 },
    ],
    color: '#000',
    width: 4,
    opacity: 1,
    isLine: true,
  };
  assert.equal(hitTestElement(line, { x: 60, y: 12 }), true);
  assert.equal(hitTestElement(line, { x: 60, y: 40 }), false);

  const arrow: ShapeElement = {
    id: 's1',
    type: 'shape',
    shapeKind: 'arrow',
    x1: 0,
    y1: 0,
    x2: 100,
    y2: 100,
    color: '#2563EB',
    width: 3,
  };
  assert.equal(hitTestElement(arrow, { x: 50, y: 51 }), true);
  assert.equal(hitTestElement(arrow, { x: 10, y: 90 }), false);

  const card: CardElement = {
    id: 'c1',
    type: 'card',
    variant: 'sticky',
    x: 200,
    y: 200,
    width: 150,
    height: 100,
    text: 'Memo',
    bgColor: '#FEF08A',
    textColor: '#0F172A',
    fontSize: 14,
  };
  assert.equal(hitTestElement(card, { x: 250, y: 240 }), true);
  assert.equal(hitTestElement(card, { x: 50, y: 50 }), false);
});

test('translateElement moves elements and updates bounding box', () => {
  const stroke: StrokeElement = {
    id: 'st1',
    type: 'stroke',
    points: [
      { x: 10, y: 20 },
      { x: 50, y: 60 },
    ],
    color: '#000',
    width: 4,
    opacity: 1,
    isLine: true,
  };
  const moved = translateElement(stroke, 30, -10) as StrokeElement;
  assert.deepEqual(moved.points, [
    { x: 40, y: 10 },
    { x: 80, y: 50 },
  ]);
  const bounds = getElementBounds(moved);
  assert.equal(bounds.minX, 36);
  assert.equal(bounds.maxX, 84);
});

test('simplifyStrokePoints preserves start/end and drops dense intermediates', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 0.5 },
    { x: 10, y: 0 },
    { x: 10.2, y: 0.2 },
    { x: 20, y: 0 },
  ];
  const simplified = simplifyStrokePoints(pts, 2.5);
  assert.deepEqual(simplified, [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 20, y: 0 },
  ]);
});

test('resolveDisplayColor maps black ink and slate text to readable white in dark mode', () => {
  assert.equal(resolveDisplayColor('#0F172A', false), '#0F172A');
  assert.equal(resolveDisplayColor('#0F172A', true), '#F8FAFC');
  assert.equal(resolveDisplayColor('#000000', true), '#F8FAFC');
  assert.equal(resolveDisplayColor('#475569', true), '#CBD5E1');
  assert.equal(resolveDisplayColor('#DC2626', true), '#DC2626');
});

test('computeTwoFingerPan shifts viewport by two-finger midpoint delta', () => {
  const vp = { x: 10, y: 20, zoom: 1.5 };
  const next = computeTwoFingerPan(
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 130, y: 80 },
    { x: 230, y: 80 },
    vp
  );
  assert.deepEqual(next, { x: 40, y: 0, zoom: 1.5 });
});

test('computeTwoFingerTransform zooms smoothly around midpoint while panning and clamping', () => {
  const vp = { x: 0, y: 0, zoom: 1 };
  // Spread fingers from distance 100 to 200 centered at (200, 150)
  const zoomedIn = computeTwoFingerTransform(
    { x: 150, y: 150 },
    { x: 250, y: 150 },
    { x: 100, y: 150 },
    { x: 300, y: 150 },
    vp
  );
  assert.equal(zoomedIn.zoom, 2);
  // World point (200, 150) should remain at screen (200, 150)
  assert.deepEqual(worldToScreen({ x: 200, y: 150 }, zoomedIn), { x: 200, y: 150 });

  // Pinch inward with midpoint shifted (+40, -20)
  const zoomedOutAndPanned = computeTwoFingerTransform(
    { x: 100, y: 150 },
    { x: 300, y: 150 },
    { x: 190, y: 130 },
    { x: 290, y: 130 },
    zoomedIn
  );
  assert.equal(zoomedOutAndPanned.zoom, 1);
  // Original world point (200, 150) should now sit at new midpoint (240, 130)
  assert.deepEqual(worldToScreen({ x: 200, y: 150 }, zoomedOutAndPanned), {
    x: 240,
    y: 130,
  });

  // Tiny incremental pinch does not stall from premature rounding, and respects [0.25, 3] clamp
  const micro = computeTwoFingerTransform(
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 99.8, y: 100 },
    { x: 200.2, y: 100 },
    { x: 0, y: 0, zoom: 1 }
  );
  assert.ok(micro.zoom > 1 && micro.zoom < 1.01);

  const clampedMax = computeTwoFingerTransform(
    { x: 100, y: 100 },
    { x: 120, y: 100 },
    { x: 0, y: 100 },
    { x: 220, y: 100 },
    { x: 0, y: 0, zoom: 2.5 }
  );
  assert.equal(clampedMax.zoom, 3);
});

