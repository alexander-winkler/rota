import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COLOR_PALETTE,
  DEMO_ENTRIES,
  HISTORY_MAX,
  LABEL_ERROR,
  MAX_ENTRIES,
  STORAGE_VERSION,
} from '../src/constants.js';
import {
  addEntry,
  addHistory,
  canonicalizeLabel,
  clearHistory,
  countCodePoints,
  createDemoState,
  createEmptyState,
  deleteEntry,
  getEntry,
  getShare,
  getTotalWeight,
  moveEntry,
  nextDefaultLabel,
  parseWeight,
  pickAutoColor,
  updateEntryColor,
  updateEntryLabel,
  updateEntryWeight,
  validateLabel,
} from '../src/state.js';

function seqIds(prefix = 'id') {
  let counter = 0;
  return () => `${prefix}-${(counter += 1)}`;
}

function demoState() {
  return createDemoState(seqIds('demo'));
}

function fixedTime(index = 0) {
  return new Date(Date.UTC(2026, 11, 29, 12, 0, index, 0)).toISOString();
}

test('createDemoState builds the four demo entries with injected ids', () => {
  const state = createDemoState(seqIds('x'));
  assert.equal(state.version, STORAGE_VERSION);
  assert.deepEqual(
    state.entries,
    DEMO_ENTRIES.map((entry, index) => ({
      id: `x-${index + 1}`,
      label: entry.label,
      weight: entry.weight,
      color: entry.color,
    })),
  );
  assert.deepEqual(state.history, []);
});

test('canonicalizeLabel trims and collapses whitespace', () => {
  assert.equal(canonicalizeLabel('  Pizza   mit\tKäse  '), 'Pizza mit Käse');
  assert.equal(canonicalizeLabel('   '), '');
  assert.equal(canonicalizeLabel(42), '');
  assert.equal(canonicalizeLabel('A\u00a0B'), 'A B');
});

test('validateLabel enforces emptiness, code point length and uniqueness', () => {
  const entries = demoState().entries;

  assert.deepEqual(validateLabel('   ', entries), { valid: false, error: LABEL_ERROR.EMPTY });
  assert.deepEqual(validateLabel('pizza', entries), {
    valid: false,
    error: LABEL_ERROR.DUPLICATE,
  });
  assert.deepEqual(validateLabel('  PIZZA  ', entries), {
    valid: false,
    error: LABEL_ERROR.DUPLICATE,
  });
  assert.deepEqual(validateLabel('pizza', entries, entries[0].id), {
    valid: true,
    value: 'pizza',
  });

  const forty = '😀'.repeat(40);
  const fortyOne = '😀'.repeat(41);
  assert.equal(countCodePoints(forty), 40);
  assert.deepEqual(validateLabel(forty, entries), { valid: true, value: forty });
  assert.deepEqual(validateLabel(fortyOne, entries), {
    valid: false,
    error: LABEL_ERROR.TOO_LONG,
  });
  assert.deepEqual(validateLabel('  Neuer   Eintrag  ', entries), {
    valid: true,
    value: 'Neuer Eintrag',
  });
});

test('parseWeight accepts only integers from 1 to 100', () => {
  assert.deepEqual(parseWeight(1), { valid: true, value: 1 });
  assert.deepEqual(parseWeight(100), { valid: true, value: 100 });
  assert.deepEqual(parseWeight('07'), { valid: true, value: 7 });
  assert.deepEqual(parseWeight(' 50 '), { valid: true, value: 50 });

  for (const invalid of [0, 101, -1, 1.5, NaN, Infinity, '', ' ', '1.0', '1,5', '1e2', '+1', 'abc', null, undefined]) {
    assert.deepEqual(parseWeight(invalid), { valid: false }, `expected invalid: ${String(invalid)}`);
  }
});

test('addEntry appends default entry with auto color and respects limits', () => {
  const state = demoState();
  const next = addEntry(state, 'new-1');

  assert.equal(state.entries.length, 4, 'input state is not mutated');
  assert.equal(next.entries.length, 5);
  assert.deepEqual(next.entries[4], {
    id: 'new-1',
    label: 'Eintrag 1',
    weight: 1,
    color: 'lilac',
  });

  const withExisting = {
    ...state,
    entries: [...state.entries, { id: 'e1', label: 'Eintrag 1', weight: 1, color: 'lilac' }],
  };
  assert.equal(nextDefaultLabel(withExisting.entries), 'Eintrag 2');
  assert.equal(addEntry(withExisting, 'new-2').entries[5].label, 'Eintrag 2');

  const caseInsensitive = {
    ...state,
    entries: [{ id: 'a', label: 'eintrag 1', weight: 1, color: 'coral' }],
  };
  assert.equal(nextDefaultLabel(caseInsensitive.entries), 'Eintrag 2');

  assert.equal(addEntry(state, 'bad id'), state);
  assert.equal(addEntry(state, ''), state);
  assert.equal(addEntry(state, state.entries[0].id), state);
});

test('addEntry refuses a 25th entry and accepts the 24th', () => {
  const entries = Array.from({ length: MAX_ENTRIES }, (_, index) => ({
    id: `e-${index}`,
    label: `Eintrag ${index + 1}`,
    weight: 1,
    color: COLOR_PALETTE[index % COLOR_PALETTE.length].id,
  }));
  const full = { ...createEmptyState(), entries };

  assert.equal(addEntry(full, 'e-25'), full);
  assert.equal(addEntry({ ...createEmptyState(), entries: entries.slice(0, 23) }, 'e-24').entries.length, 24);
});

test('pickAutoColor avoids both cyclic neighbors and prefers least used colors', () => {
  assert.equal(pickAutoColor([]), 'coral');
  assert.equal(
    pickAutoColor([{ id: 'a', label: 'A', weight: 1, color: 'coral' }]),
    'amber',
  );
  assert.equal(pickAutoColor(demoState().entries), 'lilac');

  const entries = [
    { id: 'a', label: 'A', weight: 1, color: 'teal' },
    { id: 'b', label: 'B', weight: 1, color: 'amber' },
    { id: 'c', label: 'C', weight: 1, color: 'sky' },
    { id: 'd', label: 'D', weight: 1, color: 'teal' },
    { id: 'e', label: 'E', weight: 1, color: 'amber' },
  ];
  // Excluded: last (amber) and first (teal); unused colors win in palette order.
  assert.equal(pickAutoColor(entries), 'coral');
});

test('label and weight validation precedence favors empty, then length, then duplicates', () => {
  const entries = [
    { id: 'a', label: 'Eintrag 1', weight: 1, color: 'coral' },
    { id: 'b', label: 'x'.repeat(40), weight: 1, color: 'amber' },
  ];
  assert.equal(validateLabel('', entries).error, LABEL_ERROR.EMPTY);
  assert.equal(validateLabel('x'.repeat(41), entries).error, LABEL_ERROR.TOO_LONG);
  assert.equal(validateLabel('x'.repeat(40), entries).error, LABEL_ERROR.DUPLICATE);
});

test('updateEntryLabel updates immutably and rejects invalid labels', () => {
  const state = demoState();
  const changed = updateEntryLabel(state, 'demo-1', '  Pasta   Napoli ');
  assert.equal(changed.entries[0].label, 'Pasta Napoli');
  assert.equal(state.entries[0].label, 'Pizza');
  assert.equal(changed.entries[1], state.entries[1]);
  assert.equal(changed.history, state.history);

  assert.equal(updateEntryLabel(state, 'demo-1', 'Sushi'), state);
  assert.equal(updateEntryLabel(state, 'demo-1', '   '), state);
  assert.equal(updateEntryLabel(state, 'demo-1', 'x'.repeat(41)), state);
  assert.equal(updateEntryLabel(state, 'missing', 'Neu'), state);
  assert.equal(updateEntryLabel(state, 'demo-1', 'Pizza'), state);
});

test('updateEntryWeight updates immutably and rejects invalid weights', () => {
  const state = demoState();
  const changed = updateEntryWeight(state, 'demo-2', '3');
  assert.equal(changed.entries[1].weight, 3);
  assert.equal(state.entries[1].weight, 1);
  assert.equal(updateEntryWeight(state, 'demo-2', 1), state);
  assert.equal(updateEntryWeight(state, 'demo-2', 0), state);
  assert.equal(updateEntryWeight(state, 'demo-2', 1.5), state);
  assert.equal(updateEntryWeight(state, 'demo-2', '1e2'), state);
  assert.equal(updateEntryWeight(state, 'missing', 2), state);
});

test('updateEntryColor accepts palette colors only and is idempotent', () => {
  const state = demoState();
  const changed = updateEntryColor(state, 'demo-1', 'pink');
  assert.equal(changed.entries[0].color, 'pink');
  assert.equal(state.entries[0].color, 'coral');
  assert.equal(updateEntryColor(state, 'demo-1', 'coral'), state);
  assert.equal(updateEntryColor(state, 'demo-1', 'magenta'), state);
  assert.equal(updateEntryColor(state, 'missing', 'pink'), state);
});

test('deleteEntry and moveEntry preserve order semantics and immutability', () => {
  const state = demoState();

  const deleted = deleteEntry(state, 'demo-2');
  assert.deepEqual(deleted.entries.map((entry) => entry.id), ['demo-1', 'demo-3', 'demo-4']);
  assert.equal(state.entries.length, 4);
  assert.equal(deleteEntry(state, 'missing'), state);

  const up = moveEntry(state, 'demo-3', -1);
  assert.deepEqual(up.entries.map((entry) => entry.id), ['demo-1', 'demo-3', 'demo-2', 'demo-4']);
  assert.equal(moveEntry(state, 'demo-1', -1), state);
  assert.equal(moveEntry(state, 'demo-4', 1), state);
  assert.equal(moveEntry(state, 'demo-1', 0), state);
  assert.equal(moveEntry(state, 'missing', 1), state);

  const down = moveEntry(up, 'demo-3', 1);
  assert.deepEqual(down.entries.map((entry) => entry.id), ['demo-1', 'demo-2', 'demo-3', 'demo-4']);
});

test('history snapshots survive rename, recolor and delete; history is capped', () => {
  let state = demoState();
  const added = addHistory(state, 'demo-1', { id: 'h-1', at: fixedTime(0) });
  state = added;
  assert.deepEqual(state.history, [
    {
      id: 'h-1',
      entryId: 'demo-1',
      label: 'Pizza',
      color: 'coral',
      at: fixedTime(0),
    },
  ]);

  state = updateEntryLabel(state, 'demo-1', 'Pasta');
  state = updateEntryColor(state, 'demo-1', 'pink');
  assert.equal(state.history[0].label, 'Pizza');
  assert.equal(state.history[0].color, 'coral');

  state = deleteEntry(state, 'demo-1');
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].label, 'Pizza');

  for (let index = 1; index <= 25; index += 1) {
    state = addHistory(state, 'demo-2', { id: `h-${index + 1}`, at: fixedTime(index) });
  }
  assert.equal(state.history.length, HISTORY_MAX);
  assert.equal(state.history[0].id, 'h-26');
  assert.equal(state.history[19].id, 'h-7');
});

test('addHistory validates entry, history id and timestamp', () => {
  const state = demoState();
  assert.equal(addHistory(state, 'missing', { id: 'h-1', at: fixedTime(0) }), state);
  assert.equal(addHistory(state, 'demo-1', { id: 'bad id', at: fixedTime(0) }), state);
  assert.equal(addHistory(state, 'demo-1', { id: 'h-1', at: '2026-12-29' }), state);
  assert.equal(addHistory(state, 'demo-1', { id: 'h-1', at: '2026-02-30T12:00:00.000Z' }), state);
  assert.equal(addHistory(state, 'demo-1', { id: 'h-1', at: '2026-12-29T12:00:00.000Z' }).history.length, 1);
});

test('clearHistory is immutable and idempotent', () => {
  const state = addHistory(demoState(), 'demo-1', { id: 'h-1', at: fixedTime(0) });
  const cleared = clearHistory(state);
  assert.deepEqual(cleared.history, []);
  assert.equal(state.history.length, 1);
  assert.equal(clearHistory(cleared), cleared);
  const emptyDemo = demoState();
  assert.equal(clearHistory(emptyDemo), emptyDemo);
  assert.equal(clearHistory(createEmptyState()).history.length, 0);
});

test('weights, shares and entry lookup are derived correctly', () => {
  const state = demoState();
  const total = getTotalWeight(state.entries);
  assert.equal(total, 4);
  assert.equal(getShare(state.entries[0], total), 0.25);
  assert.equal(getShare({ weight: 1 }, 0), 0);
  assert.equal(getEntry(state, 'demo-3').label, 'Burger');
  assert.equal(getEntry(state, 'missing'), undefined);

  const weighted = {
    ...state,
    entries: state.entries.map((entry, index) => ({ ...entry, weight: [1, 2, 1, 4][index] })),
  };
  const weightedTotal = getTotalWeight(weighted.entries);
  assert.equal(weightedTotal, 8);
  assert.equal(getShare(weighted.entries[1], weightedTotal), 0.25);
});
