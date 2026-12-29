import {
  COLOR_PALETTE,
  DEMO_ENTRIES,
  HISTORY_MAX,
  ISO_UTC_PATTERN,
  LABEL_ERROR,
  LABEL_MAX_LENGTH,
  MAX_ENTRIES,
  SAFE_ID_PATTERN,
  STORAGE_VERSION,
  WEIGHT_DEFAULT,
  WEIGHT_MAX,
  WEIGHT_MIN,
  isColorId,
} from './constants.js';

export function createEmptyState() {
  return { version: STORAGE_VERSION, entries: [], history: [] };
}

export function createDemoState(idFactory) {
  const entries = DEMO_ENTRIES.map((entry) => ({
    id: idFactory(),
    label: entry.label,
    weight: entry.weight,
    color: entry.color,
  }));
  return { version: STORAGE_VERSION, entries, history: [] };
}

export function canonicalizeLabel(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

export function countCodePoints(value) {
  return Array.from(value).length;
}

function normalizeForComparison(value) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE');
}

export function validateLabel(rawLabel, entries, ignoreId = null) {
  const value = canonicalizeLabel(rawLabel);

  if (value.length === 0) {
    return { valid: false, error: LABEL_ERROR.EMPTY };
  }
  if (countCodePoints(value) > LABEL_MAX_LENGTH) {
    return { valid: false, error: LABEL_ERROR.TOO_LONG };
  }

  const comparison = value.toLocaleLowerCase('de-DE');
  const duplicate = entries.some(
    (entry) => entry.id !== ignoreId && normalizeForComparison(entry.label) === comparison,
  );
  if (duplicate) {
    return { valid: false, error: LABEL_ERROR.DUPLICATE };
  }

  return { valid: true, value };
}

export function parseWeight(rawWeight) {
  let value;

  if (typeof rawWeight === 'number') {
    value = rawWeight;
  } else if (typeof rawWeight === 'string' && /^\d+$/.test(rawWeight.trim())) {
    value = Number(rawWeight.trim());
  } else {
    return { valid: false };
  }

  if (!Number.isSafeInteger(value) || value < WEIGHT_MIN || value > WEIGHT_MAX) {
    return { valid: false };
  }

  return { valid: true, value };
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_UTC_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

export function getEntry(state, entryId) {
  return state.entries.find((entry) => entry.id === entryId);
}

export function getTotalWeight(entries) {
  return entries.reduce((sum, entry) => sum + entry.weight, 0);
}

export function getShare(entry, totalWeight) {
  if (totalWeight <= 0) return 0;
  return entry.weight / totalWeight;
}

export function nextDefaultLabel(entries) {
  const used = new Set(entries.map((entry) => normalizeForComparison(entry.label)));
  let number = 1;
  while (used.has(`eintrag ${number}`)) {
    number += 1;
  }
  return `Eintrag ${number}`;
}

export function pickAutoColor(entries) {
  if (entries.length === 0) return COLOR_PALETTE[0].id;

  const counts = new Map(COLOR_PALETTE.map((color) => [color.id, 0]));
  for (const entry of entries) {
    if (counts.has(entry.color)) {
      counts.set(entry.color, counts.get(entry.color) + 1);
    }
  }

  const excluded = new Set([
    entries[entries.length - 1].color,
    entries[0].color,
  ]);

  let best = null;
  for (const color of COLOR_PALETTE) {
    if (excluded.has(color.id)) continue;
    if (best === null || counts.get(color.id) < counts.get(best)) {
      best = color.id;
    }
  }

  return best ?? COLOR_PALETTE[0].id;
}

export function addEntry(state, id) {
  if (state.entries.length >= MAX_ENTRIES) return state;
  if (typeof id !== 'string' || !SAFE_ID_PATTERN.test(id)) return state;
  if (state.entries.some((entry) => entry.id === id)) return state;

  const entry = {
    id,
    label: nextDefaultLabel(state.entries),
    weight: WEIGHT_DEFAULT,
    color: pickAutoColor(state.entries),
  };

  return { ...state, entries: [...state.entries, entry] };
}

export function updateEntryLabel(state, entryId, rawLabel) {
  const entry = getEntry(state, entryId);
  if (!entry) return state;

  const validation = validateLabel(rawLabel, state.entries, entryId);
  if (!validation.valid || validation.value === entry.label) return state;

  return {
    ...state,
    entries: state.entries.map((item) =>
      item.id === entryId ? { ...item, label: validation.value } : item,
    ),
  };
}

export function updateEntryWeight(state, entryId, rawWeight) {
  const entry = getEntry(state, entryId);
  if (!entry) return state;

  const parsed = parseWeight(rawWeight);
  if (!parsed.valid || parsed.value === entry.weight) return state;

  return {
    ...state,
    entries: state.entries.map((item) =>
      item.id === entryId ? { ...item, weight: parsed.value } : item,
    ),
  };
}

export function updateEntryColor(state, entryId, colorId) {
  const entry = getEntry(state, entryId);
  if (!entry || !isColorId(colorId) || entry.color === colorId) return state;

  return {
    ...state,
    entries: state.entries.map((item) =>
      item.id === entryId ? { ...item, color: colorId } : item,
    ),
  };
}

export function deleteEntry(state, entryId) {
  if (!getEntry(state, entryId)) return state;
  return { ...state, entries: state.entries.filter((entry) => entry.id !== entryId) };
}

export function moveEntry(state, entryId, direction) {
  if (direction !== -1 && direction !== 1) return state;

  const index = state.entries.findIndex((entry) => entry.id === entryId);
  if (index === -1) return state;

  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= state.entries.length) return state;

  const entries = [...state.entries];
  [entries[index], entries[targetIndex]] = [entries[targetIndex], entries[index]];
  return { ...state, entries };
}

export function addHistory(state, entryId, { id, at }) {
  const entry = getEntry(state, entryId);
  if (!entry) return state;
  if (typeof id !== 'string' || !SAFE_ID_PATTERN.test(id)) return state;
  if (!isValidIsoTimestamp(at)) return state;

  const record = {
    id,
    entryId: entry.id,
    label: entry.label,
    color: entry.color,
    at,
  };

  return { ...state, history: [record, ...state.history].slice(0, HISTORY_MAX) };
}

export function clearHistory(state) {
  if (state.history.length === 0) return state;
  return { ...state, history: [] };
}
