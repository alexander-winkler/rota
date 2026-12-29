import {
  BACKUP_KEY_PREFIX,
  COLOR_PALETTE,
  HISTORY_MAX,
  ISO_UTC_PATTERN,
  LABEL_MAX_LENGTH,
  MAX_ENTRIES,
  SAFE_ID_PATTERN,
  STORAGE_KEY,
  STORAGE_VERSION,
  WEIGHT_MAX,
  WEIGHT_MIN,
  isColorId,
} from './constants.js';

const COLOR_IDS = new Set(COLOR_PALETTE.map((color) => color.id));

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCanonicalLabel(value) {
  if (typeof value !== 'string') return false;
  const canonical = value.trim().replace(/\s+/g, ' ');
  if (value !== canonical) return false;
  const length = Array.from(value).length;
  return length >= 1 && length <= LABEL_MAX_LENGTH;
}

function isIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_UTC_PATTERN.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

function normalizeEntry(value) {
  if (!isPlainObject(value)) return null;
  const { id, label, weight, color } = value;

  if (typeof id !== 'string' || !SAFE_ID_PATTERN.test(id)) return null;
  if (!isCanonicalLabel(label)) return null;
  if (!Number.isInteger(weight) || weight < WEIGHT_MIN || weight > WEIGHT_MAX) return null;
  if (typeof color !== 'string' || !COLOR_IDS.has(color)) return null;

  return { id, label, weight, color };
}

function normalizeHistoryRecord(value) {
  if (!isPlainObject(value)) return null;
  const { id, entryId, label, color, at } = value;

  if (typeof id !== 'string' || !SAFE_ID_PATTERN.test(id)) return null;
  if (typeof entryId !== 'string' || !SAFE_ID_PATTERN.test(entryId)) return null;
  if (!isCanonicalLabel(label)) return null;
  if (typeof color !== 'string' || !COLOR_IDS.has(color)) return null;
  if (!isIsoTimestamp(at)) return null;

  return { id, entryId, label, color, at };
}

export function normalizeAndValidateState(value) {
  if (!isPlainObject(value)) return null;
  if (value.version !== STORAGE_VERSION) return null;
  if (!Array.isArray(value.entries) || !Array.isArray(value.history)) return null;
  if (value.entries.length > MAX_ENTRIES || value.history.length > HISTORY_MAX) return null;

  const entries = [];
  const entryIds = new Set();
  const labels = new Set();

  for (const rawEntry of value.entries) {
    const entry = normalizeEntry(rawEntry);
    if (!entry) return null;
    if (entryIds.has(entry.id)) return null;
    const labelKey = entry.label.toLocaleLowerCase('de-DE');
    if (labels.has(labelKey)) return null;
    entryIds.add(entry.id);
    labels.add(labelKey);
    entries.push(entry);
  }

  const history = [];
  const historyIds = new Set();
  let previousTime = null;

  for (const rawRecord of value.history) {
    const record = normalizeHistoryRecord(rawRecord);
    if (!record) return null;
    if (historyIds.has(record.id)) return null;
    const time = Date.parse(record.at);
    if (previousTime !== null && time > previousTime) return null;
    previousTime = time;
    historyIds.add(record.id);
    history.push(record);
  }

  return { version: STORAGE_VERSION, entries, history };
}

export function isValidState(value) {
  return normalizeAndValidateState(value) !== null;
}

export function loadState(storage, { now = () => Date.now() } = {}) {
  if (!storage) {
    return { status: 'unavailable' };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: 'unavailable' };
  }

  if (raw === null || raw === undefined) {
    return { status: 'missing' };
  }

  const backupAndInvalid = (reason) => {
    let backupSaved = false;
    try {
      const backupKey = `${BACKUP_KEY_PREFIX}${String(now())}`;
      storage.setItem(backupKey, typeof raw === 'string' ? raw : String(raw));
      backupSaved = true;
    } catch {
      backupSaved = false;
    }
    return { status: 'invalid', reason, backupSaved };
  };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return backupAndInvalid('parse-error');
  }

  const state = normalizeAndValidateState(parsed);
  if (!state) {
    return backupAndInvalid('invalid-state');
  }

  return { status: 'loaded', state };
}

export function saveState(storage, state) {
  if (!storage) {
    return { ok: false, reason: 'unavailable' };
  }

  const normalized = normalizeAndValidateState(state);
  if (!normalized) {
    return { ok: false, reason: 'invalid-state' };
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'write-failed' };
  }
}
