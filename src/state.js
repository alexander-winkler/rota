import {
  COLOR_PALETTE,
  DEFAULT_TITLE,
  DEMO_ENTRIES,
  HISTORY_MAX,
  ISO_UTC_PATTERN,
  LABEL_ERROR,
  LABEL_MAX_LENGTH,
  MAX_ENTRIES,
  REMOVE_DRAWN_DEFAULT,
  SAFE_ID_PATTERN,
  STORAGE_VERSION,
  TITLE_ERROR,
  TITLE_MAX_LENGTH,
  VALUE_LIST_ERROR,
  WEIGHT_DEFAULT,
  WEIGHT_MAX,
  WEIGHT_MIN,
  isColorId,
} from './constants.js';

export function createEmptyState() {
  return {
    version: STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries: [],
    history: [],
    removeDrawn: REMOVE_DRAWN_DEFAULT,
  };
}

export function createDemoState(idFactory) {
  const entries = DEMO_ENTRIES.map((entry) => ({
    id: idFactory(),
    label: entry.label,
    weight: entry.weight,
    color: entry.color,
  }));
  return {
    version: STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries,
    history: [],
    removeDrawn: REMOVE_DRAWN_DEFAULT,
  };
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

export function validateTitle(rawTitle) {
  const value = canonicalizeLabel(rawTitle);

  if (value.length === 0) {
    return { valid: false, error: TITLE_ERROR.EMPTY };
  }
  if (countCodePoints(value) > TITLE_MAX_LENGTH) {
    return { valid: false, error: TITLE_ERROR.TOO_LONG };
  }

  return { valid: true, value };
}

export function updateTitle(state, rawTitle) {
  const validation = validateTitle(rawTitle);
  if (!validation.valid || validation.value === state.title) return state;

  return { ...state, title: validation.value };
}

export function updateRemoveDrawn(state, enabled) {
  if (typeof enabled !== 'boolean' || enabled === state.removeDrawn) return state;
  return { ...state, removeDrawn: enabled };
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

const VALUE_LIST_SEPARATOR = /[\r\n,;\t]+/;

export function parseValueList(rawText) {
  if (typeof rawText !== 'string') return [];

  return rawText
    .split(VALUE_LIST_SEPARATOR)
    .map(canonicalizeLabel)
    .filter((value) => value.length > 0);
}

export function validateValueList(rawText, entries) {
  const labels = parseValueList(rawText);

  if (labels.length === 0) {
    return { valid: false, error: VALUE_LIST_ERROR.EMPTY };
  }
  if (entries.length + labels.length > MAX_ENTRIES) {
    return { valid: false, error: VALUE_LIST_ERROR.TOO_MANY };
  }

  const combined = [...entries];
  for (const label of labels) {
    const validation = validateLabel(label, combined);
    if (!validation.valid) {
      let error = VALUE_LIST_ERROR.FAILED;
      if (validation.error === LABEL_ERROR.TOO_LONG) error = VALUE_LIST_ERROR.TOO_LONG;
      else if (validation.error === LABEL_ERROR.DUPLICATE) error = VALUE_LIST_ERROR.DUPLICATE;
      return { valid: false, error };
    }
    combined.push({ label: validation.value });
  }

  return { valid: true, labels };
}

export function addEntriesFromList(state, rawText, idFactory) {
  if (typeof idFactory !== 'function') {
    return { ok: false, error: VALUE_LIST_ERROR.FAILED, state, addedIds: [] };
  }

  const validation = validateValueList(rawText, state.entries);
  if (!validation.valid) {
    return { ok: false, error: validation.error, state, addedIds: [] };
  }

  let entries = [...state.entries];
  const addedIds = [];

  for (const label of validation.labels) {
    const id = idFactory();
    if (
      typeof id !== 'string' ||
      !SAFE_ID_PATTERN.test(id) ||
      entries.some((entry) => entry.id === id)
    ) {
      return { ok: false, error: VALUE_LIST_ERROR.FAILED, state, addedIds: [] };
    }

    const entry = {
      id,
      label,
      weight: WEIGHT_DEFAULT,
      color: pickAutoColor(entries),
    };
    entries = [...entries, entry];
    addedIds.push(id);
  }

  return {
    ok: true,
    error: null,
    state: { ...state, entries },
    addedIds,
  };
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

export function deleteEntries(state, entryIds) {
  if (!Array.isArray(entryIds) || entryIds.length === 0) return state;

  const ids = new Set(entryIds.filter((entryId) => typeof entryId === 'string'));
  if (ids.size === 0) return state;

  const entries = state.entries.filter((entry) => !ids.has(entry.id));
  if (entries.length === state.entries.length) return state;

  return { ...state, entries };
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

export function recordSpinResult(state, entryId, { id, at }) {
  const withHistory = addHistory(state, entryId, { id, at });
  if (withHistory === state) return state;
  if (!state.removeDrawn || withHistory.entries.length <= 1) return withHistory;

  return {
    ...withHistory,
    entries: withHistory.entries.filter((entry) => entry.id !== entryId),
  };
}

export function clearHistory(state) {
  if (state.history.length === 0) return state;
  return { ...state, history: [] };
}
