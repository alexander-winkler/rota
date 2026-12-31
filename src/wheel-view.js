import {
  COLOR_PALETTE,
  SPIN_DURATION_MS,
  SVG_NS,
  TEXT,
  WHEEL_CENTER,
  WHEEL_INK,
  WHEEL_LABEL_MIN_ARC_DEG,
  WHEEL_RADIUS,
  WHEEL_VIEWBOX,
  getColor,
} from './constants.js';
import {
  polarToCartesian,
  rotationAtProgress,
  segmentPath,
  truncateLabel,
} from './wheel-math.js';

function createSvgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  return element;
}

function normalizeSignedDegrees(degrees) {
  let value = ((((degrees + 180) % 360) + 360) % 360) - 180;
  if (value === -180) value = 180;
  return value;
}

function formatCoordinate(value) {
  return value.toFixed(2);
}

function getLabelPlacement(midDeg) {
  const flipped = midDeg > 180;
  const rotation = normalizeSignedDegrees(flipped ? midDeg + 90 : midDeg - 90);
  const radius = flipped ? WHEEL_RADIUS - 18 : WHEEL_RADIUS * 0.34;
  const point = polarToCartesian(midDeg, radius);

  return {
    x: point.x,
    y: point.y,
    rotation,
    anchor: 'start',
  };
}

function getSegmentFill(segment) {
  return (getColor(segment.entry.color) ?? COLOR_PALETTE[0]).hex;
}

function createSegmentPath(segment, extraAttributes = {}) {
  return createSvgElement('path', {
    d: segmentPath(segment.startDeg, segment.endDeg),
    fill: getSegmentFill(segment),
    ...extraAttributes,
  });
}

function createSegmentLabel(segment) {
  const placement = getLabelPlacement(segment.midDeg);
  const x = formatCoordinate(placement.x);
  const y = formatCoordinate(placement.y);

  const label = createSvgElement('text', {
    class: 'wheel__label',
    x,
    y,
    fill: WHEEL_INK,
    'text-anchor': placement.anchor,
    'dominant-baseline': 'central',
    transform: `rotate(${placement.rotation.toFixed(2)} ${x} ${y})`,
  });
  label.textContent = truncateLabel(segment.entry.label);
  return label;
}

export function createWheelView(container) {
  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${WHEEL_VIEWBOX} ${WHEEL_VIEWBOX}`,
    class: 'wheel__svg',
    role: 'img',
    'aria-busy': 'false',
  });

  const rotor = createSvgElement('g', {
    class: 'wheel__rotor',
    'aria-hidden': 'true',
  });

  const chrome = createSvgElement('g', {
    class: 'wheel__chrome',
    'aria-hidden': 'true',
  });
  chrome.append(
    createSvgElement('circle', {
      class: 'wheel__rim',
      cx: WHEEL_CENTER,
      cy: WHEEL_CENTER,
      r: WHEEL_RADIUS,
    }),
    createSvgElement('circle', {
      class: 'wheel__hub',
      cx: WHEEL_CENTER,
      cy: WHEEL_CENTER,
      r: 26,
    }),
    createSvgElement('circle', {
      class: 'wheel__hub-dot',
      cx: WHEEL_CENTER,
      cy: WHEEL_CENTER,
      r: 7,
    }),
    createSvgElement('polygon', {
      class: 'wheel__pointer',
      points: `${WHEEL_CENTER},48 ${WHEEL_CENTER - 19},10 ${WHEEL_CENTER + 19},10`,
    }),
  );

  svg.append(rotor, chrome);
  container.replaceChildren(svg);

  function setRotation(degrees) {
    rotor.setAttribute(
      'transform',
      `rotate(${degrees} ${WHEEL_CENTER} ${WHEEL_CENTER})`,
    );
  }

  function appendWinnerOutline(segments, highlightEntryId) {
    if (!highlightEntryId) return;
    const winner = segments.find((segment) => segment.entry.id === highlightEntryId);
    if (!winner) return;

    if (segments.length === 1) {
      rotor.append(
        createSvgElement('circle', {
          class: 'wheel__winner-outline',
          cx: WHEEL_CENTER,
          cy: WHEEL_CENTER,
          r: WHEEL_RADIUS,
          fill: 'none',
          stroke: WHEEL_INK,
          'stroke-width': 5,
          'stroke-linejoin': 'round',
        }),
      );
      return;
    }

    rotor.append(
      createSegmentPath(winner, {
        class: 'wheel__winner-outline',
        fill: 'none',
        stroke: WHEEL_INK,
        'stroke-width': 5,
        'stroke-linejoin': 'round',
      }),
    );
  }

  function setAriaLabel(label) {
    svg.setAttribute('aria-label', label);
  }

  function render(segments, { rotationDeg = 0, highlightEntryId = null, ariaLabel = '' } = {}) {
    setAriaLabel(ariaLabel);
    rotor.replaceChildren();

    if (segments.length === 0) {
      rotor.append(
        createSvgElement('circle', {
          class: 'wheel__placeholder',
          cx: WHEEL_CENTER,
          cy: WHEEL_CENTER,
          r: WHEEL_RADIUS,
        }),
      );
      const placeholderText = createSvgElement('text', {
        class: 'wheel__placeholder-text',
        x: WHEEL_CENTER,
        y: WHEEL_CENTER,
        fill: WHEEL_INK,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      placeholderText.textContent = TEXT.wheelEmpty;
      rotor.append(placeholderText);
      setRotation(0);
      return;
    }

    if (segments.length === 1) {
      const segment = segments[0];
      rotor.append(
        createSvgElement('circle', {
          class: 'wheel__segment',
          cx: WHEEL_CENTER,
          cy: WHEEL_CENTER,
          r: WHEEL_RADIUS,
          fill: getSegmentFill(segment),
        }),
      );
      appendWinnerOutline(segments, highlightEntryId);

      const centerLabel = createSvgElement('text', {
        class: 'wheel__label wheel__label--center',
        x: WHEEL_CENTER,
        y: WHEEL_CENTER,
        fill: WHEEL_INK,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      centerLabel.textContent = truncateLabel(segment.entry.label);
      rotor.append(centerLabel);
      setRotation(0);
      return;
    }

    for (const segment of segments) {
      rotor.append(createSegmentPath(segment, { class: 'wheel__segment' }));
    }

    appendWinnerOutline(segments, highlightEntryId);

    for (const segment of segments) {
      if (segment.arcDeg >= WHEEL_LABEL_MIN_ARC_DEG) {
        rotor.append(createSegmentLabel(segment));
      }
    }

    setRotation(rotationDeg);
  }

  function setBusy(busy) {
    svg.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function spin(plan, { durationMs = SPIN_DURATION_MS, onComplete = () => {} } = {}) {
    let completed = false;

    const finish = () => {
      if (completed) return;
      completed = true;
      setRotation(plan.endRotationDeg);
      onComplete();
    };

    if (!(durationMs > 0)) {
      finish();
      return;
    }

    const startTime = performance.now();

    const tick = (frameTime) => {
      if (completed) return;
      const elapsed = Math.max(0, frameTime - startTime);

      if (elapsed >= durationMs) {
        finish();
        return;
      }

      setRotation(rotationAtProgress(plan, elapsed / durationMs));
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  return { render, setRotation, setBusy, setAriaLabel, spin };
}
