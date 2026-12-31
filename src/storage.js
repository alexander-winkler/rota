import {
  BACKUP_KEY_PREFIX,
  COLOR_PALETTE,
  DEFAULT_TITLE,
  HISTORY_MAX,
  ISO_UTC_PATTERN,
  LABEL_MAX_LENGTH,
  LEGACY_STORAGE_KEY,
  LEGACY_STORAGE_VERSION,
  MAX_ENTRIES,
  SAFE_ID_PATTERN,
  STORAGE_KEY,
  STORAGE_VERSION,
  TITLE_MAX_LENGTH,
  WEIGHT_MAX,
  WEIGHT_MIN,
  isColorId,
} from './constants.js';

const COLOR_IDS = new Set(COLOR_PALETTE.map((color) => color.id));

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCanonicalText(value, maxLength) {
  if (typeof value !== 'string') return false;
  const canonical = value.trim().replace(/\s+/g, ' ');
  if (value !== canonical) return false;
  const length = Array.from(value).length;
  return length >= 1 && length <= maxLength;
}

function isCanonicalLabel(value) {
  return isCanonicalText(value, LABEL_MAX_LENGTH);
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

function normalizeEntriesAndHistory(rawEntries, rawHistory) {
  if (!Array.isArray(rawEntries) || !Array.isArray(rawHistory)) return null;
  if (rawEntries.length > MAX_ENTRIES || rawHistory.length > HISTORY_MAX) return null;

  const entries = [];
  const entryIds = new Set();
  const labels = new Set();

  for (const rawEntry of rawEntries) {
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

  for (const rawRecord of rawHistory) {
    const record = normalizeHistoryRecord(rawRecord);
    if (!record) return null;
    if (historyIds.has(record.id)) return null;
    const time = Date.parse(record.at);
    if (previousTime !== null && time > previousTime) return null;
    previousTime = time;
    historyIds.add(record.id);
    history.push(record);
  }

  return { entries, history };
}

export function normalizeAndValidateState(value) {
  if (!isPlainObject(value)) return null;
  if (value.version !== STORAGE_VERSION) return null;
  if (!isCanonicalText(value.title, TITLE_MAX_LENGTH)) return null;

  const core = normalizeEntriesAndHistory(value.entries, value.history);
  if (!core) return null;

  return {
    version: STORAGE_VERSION,
    title: value.title,
    entries: core.entries,
    history: core.history,
  };
}

export function normalizeAndValidateLegacyState(value) {
  if (!isPlainObject(value)) return null;
  if (value.version !== LEGACY_STORAGE_VERSION) return null;

  const core = normalizeEntriesAndHistory(value.entries, value.history);
  if (!core) return null;

  return {
    version: LEGACY_STORAGE_VERSION,
    entries: core.entries,
    history: core.history,
  };
}

export function isValidState(value) {
  return normalizeAndValidateState(value) !== null;
}

function readRaw(storage, key) {
  try {
    return { ok: true, value: storage.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

export function loadState(storage, { now = () => Date.now() } = {}) {
  if (!storage) {
    return { status: 'unavailable' };
  }

  const mainRaw = readRaw(storage, STORAGE_KEY);
  if (!mainRaw.ok) {
    return { status: 'unavailable' };
  }

  const backupAndInvalid = (raw, reason) => {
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

  if (mainRaw.value !== null && mainRaw.value !== undefined) {
    let parsed;
    try {
      parsed = JSON.parse(mainRaw.value);
    } catch {
      return backupAndInvalid(mainRaw.value, 'parse-error');
    }

    const state = normalizeAndValidateState(parsed);
    if (!state) {
      return backupAndInvalid(mainRaw.value, 'invalid-state');
    }

    return { status: 'loaded', state };
  }

  const legacyRaw = readRaw(storage, LEGACY_STORAGE_KEY);
  if (!legacyRaw.ok) {
    return { status: 'unavailable' };
  }

  if (legacyRaw.value === null || legacyRaw.value === undefined) {
    return { status: 'missing' };
  }

  let legacyParsed;
  try {
    legacyParsed = JSON.parse(legacyRaw.value);
  } catch {
    return backupAndInvalid(legacyRaw.value, 'parse-error');
  }

  const legacyState = normalizeAndValidateLegacyState(legacyParsed);
  if (!legacyState) {
    return backupAndInvalid(legacyRaw.value, 'invalid-state');
  }

  const migratedState = {
    version: STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries: legacyState.entries,
    history: legacyState.history,
  };
  return { status: 'loaded', state: migratedState, migrated: true };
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
