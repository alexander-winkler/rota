import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BACKUP_KEY_PREFIX,
  HISTORY_MAX,
  MAX_ENTRIES,
  STORAGE_KEY,
  STORAGE_VERSION,
} from '../src/constants.js';
import {
  isValidState,
  loadState,
  normalizeAndValidateState,
  saveState,
} from '../src/storage.js';

function validState(overrides = {}) {
  return {
    version: STORAGE_VERSION,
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
  assert.deepEqual(normalized, validState());
  assert.equal(isValidState(input), true);
  assert.equal(isValidState(validState({ version: 2 })), false);
});

test('valid empty lists and history ties are accepted', () => {
  assert.deepEqual(normalizeAndValidateState({ version: 1, entries: [], history: [] }), {
    version: 1,
    entries: [],
    history: [],
  });

  const tied = validState();
  tied.history[0].at = tied.history[1].at;
  assert.equal(isValidState(tied), true);

  // A history entry may reference a deleted entry.
  const snapshotOnly = validState();
  snapshotOnly.history[0].entryId = 'deleted-entry';
  assert.equal(isValidState(snapshotOnly), true);
});

test('normalizeAndValidateState rejects malformed states', () => {
  const assertInvalid = (candidate, message) => {
    assert.equal(isValidState(candidate), false, message);
  };

  assertInvalid(null);
  assertInvalid([]);
  assertInvalid('state');
  assertInvalid(validState({ version: 2 }));
  assertInvalid(validState({ entries: 'nope' }));
  assertInvalid(validState({ history: null }));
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

  const base = validState();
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
    assertInvalid({ ...base, history }, `history case: ${JSON.stringify(history)}`);
  }

  const tooManyHistory = {
    ...base,
    history: Array.from({ length: HISTORY_MAX + 1 }, (_, index) => ({
      id: `h-${index}`,
      entryId: 'entry-1',
      label: 'Pizza',
      color: 'coral',
      at: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - index * 1000).toISOString(),
    })),
  };
  assertInvalid(tooManyHistory);
});

test('loadState reports unavailable storage and read errors', () => {
  assert.deepEqual(loadState(null), { status: 'unavailable' });

  const storage = new MemoryStorage();
  storage.getItemError = new Error('denied');
  assert.deepEqual(loadState(storage), { status: 'unavailable' });
});

test('loadState returns missing or loaded state', () => {
  assert.deepEqual(loadState(new MemoryStorage()), { status: 'missing' });

  const valid = validState();
  const storage = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify(valid) });
  const result = loadState(storage);
  assert.equal(result.status, 'loaded');
  assert.deepEqual(result.state, valid);

  const empty = { version: 1, entries: [], history: [] };
  const emptyStorage = new MemoryStorage({ [STORAGE_KEY]: JSON.stringify(empty) });
  assert.deepEqual(loadState(emptyStorage), { status: 'loaded', state: empty });
});

test('loadState backs up invalid JSON and invalid state before failing', () => {
  const rawJson = '{"version": 1, "entries": [';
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
});

test('loadState still reports invalid state when backup storage fails', () => {
  const storage = new MemoryStorage({ [STORAGE_KEY]: 'not json' });
  storage.setItemError = new Error('quota');
  const result = loadState(storage, { now: () => 42 });
  assert.deepEqual(result, { status: 'invalid', reason: 'parse-error', backupSaved: false });
});

test('saveState round-trips valid state and normalizes unknown fields', () => {
  const storage = new MemoryStorage();
  const input = validState({ extra: 'drop me' });
  const result = saveState(storage, input);
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), validState());
  assert.equal(storage.setCalls.length, 1);
});

test('saveState handles missing storage, invalid state and write failures', () => {
  assert.deepEqual(saveState(null, validState()), { ok: false, reason: 'unavailable' });

  const storage = new MemoryStorage();
  assert.deepEqual(saveState(storage, { version: 1, entries: 'nope', history: [] }), {
    ok: false,
    reason: 'invalid-state',
  });
  assert.equal(storage.setCalls.length, 0);

  storage.setItemError = new Error('quota');
  assert.deepEqual(saveState(storage, validState()), { ok: false, reason: 'write-failed' });
  assert.equal(storage.getItem(STORAGE_KEY), null);
});
