import {
  SPIN_FULL_TURNS,
  WHEEL_CENTER,
  WHEEL_LABEL_MAX_LENGTH,
  WHEEL_RADIUS,
} from './constants.js';

export function normalizeDegrees(degrees) {
  const normalized = ((degrees % 360) + 360) % 360;
  return normalized === 0 ? 0 : normalized;
}

export function easeOutQuart(progress) {
  const clamped = Math.min(1, Math.max(0, progress));
  return 1 - (1 - clamped) ** 4;
}

export function computeSegments(entries) {
  const totalWeight = entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (entries.length === 0 || totalWeight <= 0) return [];

  const segments = [];
  let cumulativeWeight = 0;

  entries.forEach((entry, index) => {
    const startDeg = (360 * cumulativeWeight) / totalWeight;
    cumulativeWeight += entry.weight;
    const endDeg = index === entries.length - 1 ? 360 : (360 * cumulativeWeight) / totalWeight;
    const arcDeg = endDeg - startDeg;

    segments.push({
      index,
      entry,
      share: entry.weight / totalWeight,
      startDeg,
      endDeg,
      arcDeg,
      midDeg: startDeg + arcDeg / 2,
    });
  });

  return segments;
}

export function createSpinPlan({
  segments,
  winnerIndex,
  currentRotationDeg,
  offsetFraction,
  turns = SPIN_FULL_TURNS,
}) {
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new RangeError('segments must not be empty');
  }
  if (!Number.isInteger(winnerIndex) || winnerIndex < 0 || winnerIndex >= segments.length) {
    throw new RangeError('winnerIndex is out of range');
  }
  if (!Number.isFinite(currentRotationDeg)) {
    throw new RangeError('currentRotationDeg must be finite');
  }
  if (
    !Number.isFinite(offsetFraction) ||
    offsetFraction < 0 ||
    offsetFraction >= 1
  ) {
    throw new RangeError('offsetFraction must be in [0, 1)');
  }
  if (!Number.isInteger(turns) || turns < 0) {
    throw new RangeError('turns must be a non-negative integer');
  }

  const segment = segments[winnerIndex];
  const targetLocalDeg = segment.startDeg + offsetFraction * segment.arcDeg;
  const deltaDeg = normalizeDegrees(-targetLocalDeg - currentRotationDeg);
  const endRotationDeg = currentRotationDeg + turns * 360 + deltaDeg;

  return {
    winnerIndex,
    targetLocalDeg,
    startRotationDeg: currentRotationDeg,
    endRotationDeg,
    finalRotationDeg: normalizeDegrees(endRotationDeg),
    totalRotationDeg: endRotationDeg - currentRotationDeg,
  };
}

export function rotationAtProgress(plan, progress) {
  return (
    plan.startRotationDeg +
    (plan.endRotationDeg - plan.startRotationDeg) * easeOutQuart(progress)
  );
}

export function polarToCartesian(angleDeg, radius, center = WHEEL_CENTER) {
  const radians = (angleDeg * Math.PI) / 180;
  return {
    x: center + radius * Math.sin(radians),
    y: center - radius * Math.cos(radians),
  };
}

export function truncateLabel(label, maxLength = WHEEL_LABEL_MAX_LENGTH) {
  const characters = Array.from(String(label));
  if (characters.length <= maxLength) return characters.join('');
  return `${characters.slice(0, Math.max(0, maxLength - 1)).join('')}…`;
}

export function segmentPath(startDeg, endDeg, radius = WHEEL_RADIUS, center = WHEEL_CENTER) {
  const start = polarToCartesian(startDeg, radius, center);
  const end = polarToCartesian(endDeg, radius, center);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${center} ${center}`,
    `L ${start.x} ${start.y}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`,
    'Z',
  ].join(' ');
}
