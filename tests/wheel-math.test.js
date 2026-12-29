import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SPIN_FULL_TURNS,
  WHEEL_LABEL_MAX_LENGTH,
} from '../src/constants.js';
import {
  computeSegments,
  createSpinPlan,
  easeOutQuart,
  normalizeDegrees,
  polarToCartesian,
  rotationAtProgress,
  segmentPath,
  truncateLabel,
} from '../src/wheel-math.js';

const entries = (weights) =>
  weights.map((weight, index) => ({ id: `e-${index}`, label: `E${index}`, weight, color: 'coral' }));

function mod(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

test('normalizeDegrees maps any angle to [0, 360)', () => {
  assert.equal(normalizeDegrees(0), 0);
  assert.equal(normalizeDegrees(360), 0);
  assert.equal(normalizeDegrees(-90), 270);
  assert.equal(normalizeDegrees(725), 5);
  assert.equal(normalizeDegrees(-720), 0);
  assert.equal(Object.is(normalizeDegrees(-0), 0), true);
});

test('easeOutQuart has the expected endpoints and midpoint', () => {
  assert.equal(easeOutQuart(0), 0);
  assert.equal(easeOutQuart(1), 1);
  assert.equal(easeOutQuart(0.5), 0.9375);
  assert.equal(easeOutQuart(-1), 0);
  assert.equal(easeOutQuart(2), 1);
  assert.ok(easeOutQuart(0.25) < easeOutQuart(0.75));
});

test('computeSegments creates equal segments starting at 12 o’clock', () => {
  const segments = computeSegments(entries([1, 1, 1, 1]));
  assert.equal(segments.length, 4);
  assert.deepEqual(segments.map((segment) => segment.startDeg), [0, 90, 180, 270]);
  assert.deepEqual(segments.map((segment) => segment.arcDeg), [90, 90, 90, 90]);
  assert.deepEqual(segments.map((segment) => segment.midDeg), [45, 135, 225, 315]);
  assert.ok(segments.every((segment) => segment.share === 0.25));

  const weighted = computeSegments(entries([1, 2, 1]));
  assert.deepEqual(weighted.map((segment) => segment.share), [0.25, 0.5, 0.25]);
  assert.deepEqual(weighted.map((segment) => segment.startDeg), [0, 90, 270]);
  assert.deepEqual(weighted.map((segment) => segment.arcDeg), [90, 180, 90]);
  assert.equal(weighted[2].endDeg, 360);
});

test('computeSegments handles empty and single-entry lists', () => {
  assert.deepEqual(computeSegments([]), []);
  const single = computeSegments(entries([7]));
  assert.equal(single.length, 1);
  assert.equal(single[0].startDeg, 0);
  assert.equal(single[0].arcDeg, 360);
  assert.equal(single[0].share, 1);
});

test('createSpinPlan lands inside the winner segment for arbitrary starting rotations', () => {
  const weightSets = [
    [1, 1, 1, 1],
    [1, 2, 1],
    [100, 1],
    [1, 100],
    ...Array.from({ length: 10 }, (_, index) =>
      Array.from({ length: 2 + index }, (_, inner) => 1 + ((inner * 37 + index * 13) % 100)),
    ),
  ];
  const rotations = [0, 17.25, 359.9, 360, 1234.5, -30, -720.25, -10000];
  const fractions = [0.1, 0.25, 0.5, 0.75, 0.9];

  for (const weights of weightSets) {
    const segments = computeSegments(entries(weights));
    for (let winnerIndex = 0; winnerIndex < segments.length; winnerIndex += 1) {
      for (const startRotation of rotations) {
        for (const fraction of fractions) {
          const plan = createSpinPlan({
            segments,
            winnerIndex,
            currentRotationDeg: startRotation,
            offsetFraction: fraction,
          });
          const segment = segments[winnerIndex];
          const pointerLocal = mod(-plan.endRotationDeg, 360);
          const relative = mod(pointerLocal - segment.startDeg, 360);

          assert.ok(plan.endRotationDeg > startRotation, 'rotation always advances');
          assert.ok(plan.totalRotationDeg >= SPIN_FULL_TURNS * 360, 'at least five full turns');
          assert.equal(plan.finalRotationDeg, normalizeDegrees(plan.endRotationDeg));
          assert.ok(plan.finalRotationDeg >= 0 && plan.finalRotationDeg < 360);
          assert.ok(relative >= -1e-9 && relative <= segment.arcDeg + 1e-9, 'inside winner segment');
          assert.ok(
            Math.abs(relative - fraction * segment.arcDeg) < 1e-7,
            'pointer lands at the sampled offset inside the segment',
          );
          assert.ok(Number.isFinite(plan.targetLocalDeg));
        }
      }
    }
  }
});

test('createSpinPlan adds full turns even when the target is already under the pointer', () => {
  const segments = computeSegments(entries([1, 1]));
  // Winner 0, f = 0 => target = 0°, R0 = 0° => delta = 0, but five full turns remain.
  const plan = createSpinPlan({
    segments,
    winnerIndex: 0,
    currentRotationDeg: 0,
    offsetFraction: 0,
  });
  assert.equal(plan.endRotationDeg, 5 * 360);
  assert.equal(plan.finalRotationDeg, 0);
});

test('createSpinPlan accepts negative start rotations and normalizes correctly', () => {
  const segments = computeSegments(entries([3, 1]));
  const plan = createSpinPlan({
    segments,
    winnerIndex: 1,
    currentRotationDeg: -405,
    offsetFraction: 0.5,
  });
  assert.ok(plan.endRotationDeg > -405 + 5 * 360);
  const pointerLocal = mod(-plan.endRotationDeg, 360);
  const segment = segments[1];
  assert.ok(pointerLocal > segment.startDeg && pointerLocal < segment.endDeg);
});

test('createSpinPlan rejects invalid arguments', () => {
  const segments = computeSegments(entries([1, 1]));
  const valid = { segments, winnerIndex: 0, currentRotationDeg: 0, offsetFraction: 0.5 };

  assert.throws(() => createSpinPlan({ ...valid, segments: [] }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, winnerIndex: -1 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, winnerIndex: 2 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, winnerIndex: 0.5 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, currentRotationDeg: NaN }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, offsetFraction: 1 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, offsetFraction: -0.1 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, turns: -1 }), RangeError);
  assert.throws(() => createSpinPlan({ ...valid, turns: 0.5 }), RangeError);
});

test('rotationAtProgress follows easeOutQuart and clamps progress', () => {
  const plan = { startRotationDeg: 10, endRotationDeg: 1810 };
  assert.equal(rotationAtProgress(plan, 0), 10);
  assert.equal(rotationAtProgress(plan, 1), 1810);
  assert.equal(rotationAtProgress(plan, 0.5), 10 + 1800 * 0.9375);
  assert.equal(rotationAtProgress(plan, -1), 10);
  assert.equal(rotationAtProgress(plan, 2), 1810);
});

test('polarToCartesian measures clockwise from 12 o’clock', () => {
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9);
  const top = polarToCartesian(0, 220);
  near(top.x, 250);
  near(top.y, 30);
  const right = polarToCartesian(90, 220);
  near(right.x, 470);
  near(right.y, 250);
  const bottom = polarToCartesian(180, 220);
  near(bottom.x, 250);
  near(bottom.y, 470);
  const left = polarToCartesian(270, 220);
  near(left.x, 30);
  near(left.y, 250);
});

test('truncateLabel shortens to 16 code points including the ellipsis', () => {
  assert.equal(truncateLabel('Pizza'), 'Pizza');
  assert.equal(truncateLabel('1234567890123456'), '1234567890123456');
  assert.equal(truncateLabel('12345678901234567'), '123456789012345…');
  assert.equal(Array.from(truncateLabel('12345678901234567')).length, WHEEL_LABEL_MAX_LENGTH);

  const emoji = '😀'.repeat(20);
  const shortened = truncateLabel(emoji);
  assert.equal(Array.from(shortened).length, 16);
  assert.equal(Array.from(shortened).at(-1), '…');
  assert.equal(truncateLabel('abcdef', 4), 'abc…');
});

test('segmentPath creates clockwise SVG arcs and switches the large-arc flag', () => {
  const path = segmentPath(0, 90);
  assert.match(path, /^M 250 250 L 250 30 A 220 220 0 0 1 470 250 Z$/);
  assert.match(segmentPath(0, 200), /A 220 220 0 1 1/);
  assert.match(segmentPath(0, 180), /A 220 220 0 0 1/);
  assert.match(segmentPath(0, 356.4), /A 220 220 0 1 1/);
});
