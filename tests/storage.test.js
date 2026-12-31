import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BACKUP_KEY_PREFIX,
  DEFAULT_TITLE,
  HISTORY_MAX,
  LEGACY_STORAGE_KEY,
  LEGACY_STORAGE_VERSION,
  MAX_ENTRIES,
  REMOVE_DRAWN_DEFAULT,
  STORAGE_KEY,
  STORAGE_VERSION,
  V2_STORAGE_KEY,
  V2_STORAGE_VERSION,
} from '../src/constants.js';
import {
  isValidState,
  loadState,
  normalizeAndValidateLegacyState,
  normalizeAndValidateState,
  normalizeAndValidateV2State,
  saveState,
} from '../src/storage.js';

function validState(overrides = {}) {
  return {
    version: STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries: [
      { id: 'entry-1', label: 'Pizza', weight: 1, color: 'coral' },
      { id: 'entry-2', label: 'Sushi', weight: 3, color: 'amber' },
    ],
    history: [
      {
        id: 'history-1',
        entryId: 'entry-1',
        label: 'Pizza',
        color: 'coral',
        at: '2026-12-29T12:00:02.000Z',
      },
      {
        id: 'history-2',
        entryId: 'entry-2',
        label: 'Sushi',
        color: 'amber',
        at: '2026-12-29T12:00:01.000Z',
      },
    ],
    removeDrawn: REMOVE_DRAWN_DEFAULT,
    ...overrides,
  };
}

function v2State(overrides = {}) {
  const { title, entries, history } = validState();
  return {
    version: V2_STORAGE_VERSION,
    title,
    entries,
    history,
    ...overrides,
  };
}

function legacyState(overrides = {}) {
  const { title, version, removeDrawn, ...rest } = validState();
  return {
    version: LEGACY_STORAGE_VERSION,
    entries: rest.entries,
    history: rest.history,
    ...overrides,
  };
}

class MemoryStorage {
  constructor(initial = {}) {
    this.values = new Map(Object.entries(initial));
    this.getItemError = null;
    this.setItemError = null;
    this.setCalls = [];
  }

  getItem(key) {
    if (this.getItemError) throw this.getItemError;
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.setCalls.push([key, value]);
    if (this.setItemError) throw this.setItemError;
    this.values.set(key, String(value));
  }
}

test('normalizeAndValidateState accepts valid state and drops unknown fields', () => {
  const input = validState({
    extra: 'top-level',
    entries: [
      { id: 'entry-1', label: 'Pizza', weight: 1, color: 'coral', extra: true },
      { id: 'entry-2', label: 'Sushi', weight: 3, color: 'amber' },
    ],
    history: [
      {
        id: 'history-1',
        entryId: 'entry-1',
        label: 'Pizza',
        color: 'coral',
        at: '2026-12-29T12:00:02.000Z',
        extra: true,
      },
      validState().history[1],
    ],
  });

  const normalized = normalizeAndValidateState(input);
  assert.deepEqual(normalized, { ...validState(), history: [] });
  assert.equal(isValidState(input), true);
  assert.equal(isValidState(validState({ version: 1 })), false);
  assert.equal(isValidState(validState({ version: 2 })), false);
  assert.equal(isValidState(validState({ version: 99 })), false);
  assert.equal(isValidState(validState({ removeDrawn: true })), true);
});

test('normalizeAndValidateState validates the title strictly', () => {
  assert.equal(isValidState(validState({ title: 'Mittagspause' })), true);
  assert.equal(isValidState(validState({ title: '😀'.repeat(40) })), true);
  assert.equal(isValidState(validState({ title: '😀'.repeat(41) })), false);

  for (const title of [undefined, null, '', '   ', ' Titel', 'Titel ', 'Zwei  Wörter', 42]) {
    assert.equal(
      isValidState(validState({ title })),
      false,
      `expected invalid title: ${String(title)}`,
    );
  }

  const missingTitle = validState();
  delete missingTitle.title;
  assert.equal(isValidState(missingTitle), false);
});

test('normalizeAndValidateState validates the removeDrawn boolean strictly', () => {
  assert.equal(isValidState(validState({ removeDrawn: false })), true);
  assert.equal(isValidState(validState({ removeDrawn: true })), true);

  for (const removeDrawn of [undefined, null, 0, 1, 'true', 'false', {}]) {
    assert.equal(
      isValidState(validState({ removeDrawn })),
      false,
      `expected invalid removeDrawn: ${String(removeDrawn)}`,
    );
  }

  const missingRemoveDrawn = validState();
  delete missingRemoveDrawn.removeDrawn;
  assert.equal(isValidState(missingRemoveDrawn), false);
});

test('the persisted v3 state ignores any legacy history field', () => {
  const withHistory = normalizeAndValidateState(validState());
  assert.deepEqual(withHistory.history, []);

  const withMalformedHistory = normalizeAndValidateState(validState({ history: null }));
  assert.notEqual(withMalformedHistory, null);
  assert.deepEqual(withMalformedHistory.history, []);

  const tooManyHistory = normalizeAndValidateState(
    validState({
      history: Array.from({ length: HISTORY_MAX + 1 }, (_, index) => ({
        id: `h-${index}`,
        entryId: 'entry-1',
        label: 'Pizza',
        color: 'coral',
        at: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - index * 1000).toISOString(),
      })),
    }),
  );
  assert.deepEqual(tooManyHistory.history, []);
});

test('normalizeAndValidateState rejects malformed states', () => {
  const assertInvalid = (candidate, message) => {
    assert.equal(isValidState(candidate), false, message);
  };

  assertInvalid(null);
  assertInvalid([]);
  assertInvalid('state');
  assertInvalid(validState({ version: 1 }));
  assertInvalid(validState({ version: 2 }));
  assertInvalid(validState({ removeDrawn: 'yes' }));
  assertInvalid(validState({ entries: 'nope' }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'Pizza', weight: 1, color: 'magenta' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'Pizza', weight: 0, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'Pizza', weight: 1.5, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'Pizza', weight: 101, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: ' Pizza', weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'Pizza  Sushi', weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: '', weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: 'x'.repeat(41), weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'bad id', label: 'Pizza', weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'a/b', label: 'Pizza', weight: 1, color: 'coral' }] }));
  assertInvalid(validState({ entries: [{ id: 'e', label: '😀'.repeat(41), weight: 1, color: 'coral' }] }));

  const duplicateIds = validState();
  duplicateIds.entries[1].id = duplicateIds.entries[0].id;
  assertInvalid(duplicateIds);

  const duplicateLabels = validState();
  duplicateLabels.entries[1].label = 'pizza';
  assertInvalid(duplicateLabels);

  const tooManyEntries = validState({
    entries: Array.from({ length: MAX_ENTRIES + 1 }, (_, index) => ({
      id: `e-${index}`,
      label: `Eintrag ${index + 1}`,
      weight: 1,
      color: 'coral',
    })),
  });
  assertInvalid(tooManyEntries);
});

test('normalizeAndValidateV2State still validates legacy history strictly', () => {
  const base = v2State();
  const historyCases = [
    [{ ...base.history[0], id: 'bad id' }, base.history[1]],
    [{ ...base.history[0], entryId: 'bad id' }, base.history[1]],
    [{ ...base.history[0], label: ' Pizza' }, base.history[1]],
    [{ ...base.history[0], label: '' }, base.history[1]],
    [{ ...base.history[0], color: 'magenta' }, base.history[1]],
    [{ ...base.history[0], at: '2026-12-29' }, base.history[1]],
    [{ ...base.history[0], at: '2026-02-30T12:00:00.000Z' }, base.history[1]],
    [{ ...base.history[0], at: '2026-12-29T12:00:00.000+01:00' }, base.history[1]],
    [base.history[0], { ...base.history[1], id: base.history[0].id }],
    // Ascending timestamps: newer first is required.
    [base.history[1], base.history[0]],
  ];
  for (const history of historyCases) {
    assert.equal(
      normalizeAndValidateV2State({ ...base, history }),
      null,
      `history case: ${JSON.stringify(history)}`,
    );
  }

  assert.equal(normalizeAndValidateV2State({ ...base, history: null }), null);
  assert.equal(normalizeAndValidateV2State({ ...base, history: 'nope' }), null);
});

test('normalizeAndValidateLegacyState accepts v1 without title and rejects newer versions', () => {
  assert.deepEqual(normalizeAndValidateLegacyState(legacyState()), {
    version: LEGACY_STORAGE_VERSION,
    entries: validState().entries,
    history: validState().history,
  });
  assert.equal(normalizeAndValidateLegacyState(validState()), null);
  assert.equal(normalizeAndValidateLegacyState(legacyState({ version: 2 })), null);
  assert.equal(normalizeAndValidateLegacyState(legacyState({ entries: 'nope' })), null);
});

test('normalizeAndValidateV2State accepts v2 with title and rejects v1/v3', () => {
  assert.deepEqual(normalizeAndValidateV2State(v2State({ title: 'Mittagspause' })), {
    version: V2_STORAGE_VERSION,
    title: 'Mittagspause',
    entries: validState().entries,
    history: validState().history,
  });
  assert.equal(normalizeAndValidateV2State(validState()), null);
  assert.equal(normalizeAndValidateV2State(legacyState()), null);
  assert.equal(normalizeAndValidateV2State(v2State({ title: ' ' })), null);
  assert.deepEqual(normalizeAndValidateV2State(v2State({ removeDrawn: true })), {
    version: V2_STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries: validState().entries,
    history: validState().history,
  });
});

test('loadState reports unavailable storage and read errors', () => {
  assert.deepEqual(loadState(null), { status: 'unavailable' });

  const storage = new MemoryStorage();
  storage.getItemError = new Error('denied');
  assert.deepEqual(loadState(storage), { status: 'unavailable' });
});

test('loadState returns missing or loaded v3 state with fresh history and removeDrawn', () => {
  assert.deepEqual(loadState(new MemoryStorage()), { status: 'missing' });

  const valid = validState({ removeDrawn: true });
  const storage = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify(valid) });
  const result = loadState(storage);
  assert.equal(result.status, 'loaded');
  assert.deepEqual(result.state, { ...valid, history: [] });
  assert.equal(result.migrated, undefined);

  const storedWithoutHistory = {
    version: STORAGE_VERSION,
    title: 'Leer',
    entries: [],
    removeDrawn: false,
  };
  const emptyStorage = new MemoryStorage({
    [STORAGE_KEY]: JSON.stringify(storedWithoutHistory),
  });
  assert.deepEqual(loadState(emptyStorage), {
    status: 'loaded',
    state: { ...storedWithoutHistory, history: [] },
  });

  const withLegacyHistory = new MemoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      ...storedWithoutHistory,
      history: validState().history,
    }),
  });
  assert.deepEqual(loadState(withLegacyHistory).state.history, []);
});

test('loadState migrates a valid v2 state to v3 with removeDrawn off and keeps the old key', () => {
  const v2Raw = JSON.stringify(v2State({ title: 'Mittagspause' }));
  const storage = new MemoryStorage({ [V2_STORAGE_KEY]: v2Raw });
  const result = loadState(storage);

  assert.deepEqual(result, {
    status: 'loaded',
    state: {
      version: STORAGE_VERSION,
      title: 'Mittagspause',
      entries: validState().entries,
      history: [],
      removeDrawn: REMOVE_DRAWN_DEFAULT,
    },
    migrated: true,
  });
  assert.equal(storage.getItem(V2_STORAGE_KEY), v2Raw);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.setCalls.length, 0);
});

test('loadState migrates a valid v1 state to v3 without touching the legacy key', () => {
  const legacyRaw = JSON.stringify(legacyState());
  const storage = new MemoryStorage({ [LEGACY_STORAGE_KEY]: legacyRaw });
  const result = loadState(storage);

  assert.deepEqual(result, {
    status: 'loaded',
    state: {
      version: STORAGE_VERSION,
      title: DEFAULT_TITLE,
      entries: validState().entries,
      history: [],
      removeDrawn: REMOVE_DRAWN_DEFAULT,
    },
    migrated: true,
  });
  assert.equal(storage.getItem(LEGACY_STORAGE_KEY), legacyRaw);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.setCalls.length, 0);
});

test('loadState prefers v3 over v2 and v1, and v2 over v1', () => {
  const storage = new MemoryStorage({
    [STORAGE_KEY]: JSON.stringify(validState({ title: 'Neu', removeDrawn: true })),
    [V2_STORAGE_KEY]: JSON.stringify(v2State({ title: 'Alt' })),
    [LEGACY_STORAGE_KEY]: JSON.stringify(legacyState()),
  });
  const result = loadState(storage);
  assert.equal(result.status, 'loaded');
  assert.equal(result.state.title, 'Neu');
  assert.equal(result.state.removeDrawn, true);
  assert.deepEqual(result.state.history, []);
  assert.equal(result.migrated, undefined);

  const v2Only = new MemoryStorage({
    [V2_STORAGE_KEY]: JSON.stringify(v2State({ title: 'Alt' })),
    [LEGACY_STORAGE_KEY]: JSON.stringify(legacyState()),
  });
  const v2Result = loadState(v2Only);
  assert.equal(v2Result.status, 'loaded');
  assert.equal(v2Result.state.title, 'Alt');
  assert.equal(v2Result.state.removeDrawn, false);
  assert.deepEqual(v2Result.state.history, []);
  assert.equal(v2Result.migrated, true);
});

test('loadState backs up invalid JSON and invalid state before failing', () => {
  const rawJson = '{"version": 3, "entries": [';
  const jsonStorage = new MemoryStorage({ [STORAGE_KEY]: rawJson });
  const jsonResult = loadState(jsonStorage, { now: () => 1700000000000 });
  assert.deepEqual(jsonResult, { status: 'invalid', reason: 'parse-error', backupSaved: true });
  assert.equal(jsonStorage.getItem(`${BACKUP_KEY_PREFIX}1700000000000`), rawJson);
  assert.equal(jsonStorage.getItem(STORAGE_KEY), rawJson, 'main key is not overwritten while loading');

  const rawState = JSON.stringify(validState({ version: 99 }));
  const stateStorage = new MemoryStorage({ [STORAGE_KEY]: rawState });
  const stateResult = loadState(stateStorage, { now: () => 'ts' });
  assert.deepEqual(stateResult, { status: 'invalid', reason: 'invalid-state', backupSaved: true });
  assert.equal(stateStorage.getItem(`${BACKUP_KEY_PREFIX}ts`), rawState);

  const rawV2 = JSON.stringify(v2State({ entries: 'nope' }));
  const v2Storage = new MemoryStorage({ [V2_STORAGE_KEY]: rawV2 });
  const v2Result = loadState(v2Storage, { now: () => 'v2' });
  assert.deepEqual(v2Result, { status: 'invalid', reason: 'invalid-state', backupSaved: true });
  assert.equal(v2Storage.getItem(`${BACKUP_KEY_PREFIX}v2`), rawV2);
  assert.equal(v2Storage.getItem(V2_STORAGE_KEY), rawV2);
  assert.equal(v2Storage.getItem(STORAGE_KEY), null);

  const rawLegacy = JSON.stringify(legacyState({ entries: 'nope' }));
  const legacyStorage = new MemoryStorage({ [LEGACY_STORAGE_KEY]: rawLegacy });
  const legacyResult = loadState(legacyStorage, { now: () => 'legacy' });
  assert.deepEqual(legacyResult, {
    status: 'invalid',
    reason: 'invalid-state',
    backupSaved: true,
  });
  assert.equal(legacyStorage.getItem(`${BACKUP_KEY_PREFIX}legacy`), rawLegacy);
  assert.equal(legacyStorage.getItem(LEGACY_STORAGE_KEY), rawLegacy);
});

test('loadState still reports invalid state when backup storage fails', () => {
  const storage = new MemoryStorage({ [STORAGE_KEY]: 'not json' });
  storage.setItemError = new Error('quota');
  const result = loadState(storage, { now: () => 42 });
  assert.deepEqual(result, { status: 'invalid', reason: 'parse-error', backupSaved: false });
});

test('saveState stores no history and normalizes unknown fields', () => {
  const storage = new MemoryStorage();
  const input = validState({ extra: 'drop me' });
  const result = saveState(storage, input);
  assert.deepEqual(result, { ok: true });
  const persisted = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.deepEqual(persisted, {
    version: STORAGE_VERSION,
    title: DEFAULT_TITLE,
    entries: validState().entries,
    removeDrawn: false,
  });
  assert.equal('history' in persisted, false);
  assert.equal(storage.setCalls.length, 1);
});

test('saveState handles missing storage, invalid state and write failures', () => {
  assert.deepEqual(saveState(null, validState()), { ok: false, reason: 'unavailable' });

  const storage = new MemoryStorage();
  assert.deepEqual(
    saveState(storage, {
      version: STORAGE_VERSION,
      title: DEFAULT_TITLE,
      entries: 'nope',
      history: [],
      removeDrawn: false,
    }),
    { ok: false, reason: 'invalid-state' },
  );
  assert.deepEqual(saveState(storage, validState({ title: ' bad ' })), {
    ok: false,
    reason: 'invalid-state',
  });
  assert.equal(storage.setCalls.length, 0);

  storage.setItemError = new Error('quota');
  assert.deepEqual(saveState(storage, validState()), { ok: false, reason: 'write-failed' });
  assert.equal(storage.getItem(STORAGE_KEY), null);
});
