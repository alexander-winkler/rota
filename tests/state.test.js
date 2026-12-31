import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COLOR_PALETTE,
  DEFAULT_TITLE,
  DEMO_ENTRIES,
  HISTORY_MAX,
  LABEL_ERROR,
  MAX_ENTRIES,
  STORAGE_VERSION,
  TITLE_ERROR,
  VALUE_LIST_ERROR,
} from '../src/constants.js';
import {
  addEntriesFromList,
  addEntry,
  addHistory,
  canonicalizeLabel,
  clearHistory,
  countCodePoints,
  createDemoState,
  createEmptyState,
  deleteEntries,
  deleteEntry,
  getEntry,
  getShare,
  getTotalWeight,
  moveEntry,
  nextDefaultLabel,
  parseValueList,
  parseWeight,
  pickAutoColor,
  recordSpinResult,
  updateEntryColor,
  updateEntryLabel,
  updateEntryWeight,
  updateRemoveDrawn,
  updateTitle,
  validateLabel,
  validateTitle,
  validateValueList,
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
  assert.equal(state.title, DEFAULT_TITLE);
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
  assert.equal(state.removeDrawn, false);
  assert.equal(createEmptyState().title, DEFAULT_TITLE);
  assert.equal(createEmptyState().removeDrawn, false);
});

test('validateTitle canonicalizes and enforces 1 to 40 code points', () => {
  assert.deepEqual(validateTitle('  Mittagspause  '), {
    valid: true,
    value: 'Mittagspause',
  });
  assert.deepEqual(validateTitle('A\u00a0B\tC'), { valid: true, value: 'A B C' });
  assert.deepEqual(validateTitle('😀'.repeat(40)), {
    valid: true,
    value: '😀'.repeat(40),
  });

  assert.deepEqual(validateTitle('   '), { valid: false, error: TITLE_ERROR.EMPTY });
  assert.deepEqual(validateTitle(42), { valid: false, error: TITLE_ERROR.EMPTY });
  assert.deepEqual(validateTitle('😀'.repeat(41)), {
    valid: false,
    error: TITLE_ERROR.TOO_LONG,
  });
});

test('updateTitle updates immutably and keeps entries and history', () => {
  const state = demoState();
  const changed = updateTitle(state, '  Mittagspause  ');
  assert.equal(changed.title, 'Mittagspause');
  assert.equal(state.title, DEFAULT_TITLE);
  assert.equal(changed.entries, state.entries);
  assert.equal(changed.history, state.history);
  assert.notEqual(changed, state);

  assert.equal(updateTitle(state, '   '), state);
  assert.equal(updateTitle(state, 'x'.repeat(41)), state);
  assert.equal(updateTitle(changed, 'Mittagspause'), changed);
  assert.equal(updateTitle(changed, '  Mittagspause  '), changed);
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

test('deleteEntries removes all matching candidates immutably and keeps history', () => {
  const state = {
    ...demoState(),
    history: [
      {
        id: 'h-1',
        entryId: 'demo-1',
        label: 'Pizza',
        color: 'coral',
        at: fixedTime(0),
      },
    ],
  };

  const deleted = deleteEntries(state, ['demo-2', 'demo-4', 'missing', 'demo-2', 42, null]);
  assert.deepEqual(deleted.entries.map((entry) => entry.id), ['demo-1', 'demo-3']);
  assert.deepEqual(deleted.entries.map((entry) => entry.label), ['Pizza', 'Burger']);
  assert.deepEqual(deleted.history, state.history);
  assert.equal(state.entries.length, 4);
  assert.notEqual(deleted, state);
  assert.notEqual(deleted.entries, state.entries);

  assert.equal(deleteEntries(state, []), state);
  assert.equal(deleteEntries(state, ['missing']), state);
  assert.equal(deleteEntries(state, null), state);
  assert.equal(deleteEntries(state, 'demo-1'), state);
  assert.equal(deleteEntries(state, [1, null]), state);

  const allDeleted = deleteEntries(state, ['demo-1', 'demo-2', 'demo-3', 'demo-4']);
  assert.deepEqual(allDeleted.entries, []);
  assert.deepEqual(allDeleted.history, state.history);
  assert.equal(state.entries.length, 4);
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

test('updateRemoveDrawn toggles persistently without touching entries or history', () => {
  const state = addHistory(demoState(), 'demo-1', { id: 'h-1', at: fixedTime(0) });

  const enabled = updateRemoveDrawn(state, true);
  assert.equal(enabled.removeDrawn, true);
  assert.equal(state.removeDrawn, false);
  assert.equal(enabled.entries, state.entries);
  assert.equal(enabled.history, state.history);
  assert.notEqual(enabled, state);

  assert.equal(updateRemoveDrawn(enabled, true), enabled);
  assert.equal(updateRemoveDrawn(enabled, false).removeDrawn, false);
  assert.equal(updateRemoveDrawn(enabled, 'true'), enabled);
  assert.equal(updateRemoveDrawn(enabled, 1), enabled);
  assert.equal(updateRemoveDrawn(enabled, undefined), enabled);
});

test('recordSpinResult removes the winner only when the setting is active', () => {
  const state = demoState();

  const kept = recordSpinResult(state, 'demo-2', { id: 'h-1', at: fixedTime(0) });
  assert.deepEqual(kept.entries.map((entry) => entry.id), ['demo-1', 'demo-2', 'demo-3', 'demo-4']);
  assert.equal(kept.history[0].label, 'Sushi');
  assert.equal(kept.removeDrawn, false);

  const removingState = updateRemoveDrawn(state, true);
  const removed = recordSpinResult(removingState, 'demo-2', {
    id: 'h-2',
    at: fixedTime(1),
  });
  assert.deepEqual(removed.entries.map((entry) => entry.id), ['demo-1', 'demo-3', 'demo-4']);
  assert.deepEqual(removed.entries.map((entry) => entry.label), ['Pizza', 'Burger', 'Salat']);
  assert.deepEqual(removed.history, [
    {
      id: 'h-2',
      entryId: 'demo-2',
      label: 'Sushi',
      color: 'amber',
      at: fixedTime(1),
    },
  ]);
  assert.equal(removed.removeDrawn, true);
  assert.equal(removingState.entries.length, 4, 'input state is not mutated');
  assert.equal(recordSpinResult(removingState, 'missing', { id: 'h-3', at: fixedTime(2) }), removingState);
  assert.equal(recordSpinResult(removingState, 'demo-1', { id: 'bad id', at: fixedTime(2) }), removingState);
});

test('recordSpinResult keeps the last remaining entry even when removal is active', () => {
  const twoEntries = {
    ...demoState(),
    entries: demoState().entries.slice(0, 2),
    removeDrawn: true,
  };
  const oneLeft = recordSpinResult(twoEntries, 'demo-1', { id: 'h-1', at: fixedTime(0) });
  assert.deepEqual(oneLeft.entries.map((entry) => entry.id), ['demo-2']);
  assert.equal(oneLeft.history[0].entryId, 'demo-1');

  const alreadyOne = {
    ...oneLeft,
    history: [],
  };
  const kept = recordSpinResult(alreadyOne, 'demo-2', { id: 'h-2', at: fixedTime(1) });
  assert.deepEqual(kept.entries.map((entry) => entry.id), ['demo-2']);
  assert.equal(kept.history[0].entryId, 'demo-2');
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

test('parseValueList splits on line breaks, commas, semicolons and tabs and canonicalizes', () => {
  assert.deepEqual(
    parseValueList('  Pizza  \r\n Sushi ,Burger;Salat\t\n\n Pasta   Napoli  ,, ;'),
    ['Pizza', 'Sushi', 'Burger', 'Salat', 'Pasta Napoli'],
  );
  assert.deepEqual(parseValueList('"Zitat", A'), ['"Zitat"', 'A']);
  assert.deepEqual(parseValueList('   \n\t,;  '), []);
  assert.deepEqual(parseValueList(''), []);
  assert.deepEqual(parseValueList(null), []);
  assert.deepEqual(parseValueList(42), []);
});

test('validateValueList rejects empty, duplicate, too long and too many values', () => {
  const entries = demoState().entries;

  assert.deepEqual(validateValueList('   \n,; ', entries), {
    valid: false,
    error: VALUE_LIST_ERROR.EMPTY,
  });
  assert.deepEqual(validateValueList('Pizza, Neu', entries), {
    valid: false,
    error: VALUE_LIST_ERROR.DUPLICATE,
  });
  assert.deepEqual(validateValueList('  Pasta   Napoli , pasta napoli ', entries), {
    valid: false,
    error: VALUE_LIST_ERROR.DUPLICATE,
  });
  assert.deepEqual(validateValueList(`${'😀'.repeat(41)}, Neu`, entries), {
    valid: false,
    error: VALUE_LIST_ERROR.TOO_LONG,
  });

  const twenty = Array.from({ length: 20 }, (_, index) => `Neu ${index + 1}`).join('\n');
  const twentyOne = Array.from({ length: 21 }, (_, index) => `Neu ${index + 1}`).join('\n');
  assert.deepEqual(validateValueList(twenty, entries), {
    valid: true,
    labels: Array.from({ length: 20 }, (_, index) => `Neu ${index + 1}`),
  });
  assert.deepEqual(validateValueList(twentyOne, entries), {
    valid: false,
    error: VALUE_LIST_ERROR.TOO_MANY,
  });
  assert.deepEqual(validateValueList(`Pizza\n${twentyOne}`, entries), {
    valid: false,
    error: VALUE_LIST_ERROR.TOO_MANY,
  });

  const fullEntries = Array.from({ length: MAX_ENTRIES }, (_, index) => ({
    id: `full-${index}`,
    label: `Voll ${index + 1}`,
    weight: 1,
    color: COLOR_PALETTE[index % COLOR_PALETTE.length].id,
  }));
  assert.deepEqual(validateValueList('Noch einer', fullEntries), {
    valid: false,
    error: VALUE_LIST_ERROR.TOO_MANY,
  });
});

test('addEntriesFromList appends canonical entries with sequential colors, weight 1 and ids', () => {
  const state = demoState();
  const withHistory = {
    ...state,
    history: [
      {
        id: 'h-1',
        entryId: 'demo-1',
        label: 'Pizza',
        color: 'coral',
        at: fixedTime(0),
      },
    ],
  };
  const result = addEntriesFromList(
    withHistory,
    '  Pasta   Napoli , Ramen\n\nTacos;Curry\t"Suppe"  ',
    seqIds('bulk'),
  );

  assert.equal(result.ok, true);
  assert.equal(result.error, null);
  assert.deepEqual(result.addedIds, ['bulk-1', 'bulk-2', 'bulk-3', 'bulk-4', 'bulk-5']);
  assert.equal(withHistory.entries.length, 4, 'input state is not mutated');
  assert.equal(result.state.entries.length, 9);
  assert.deepEqual(result.state.entries.slice(4), [
    { id: 'bulk-1', label: 'Pasta Napoli', weight: 1, color: 'lilac' },
    { id: 'bulk-2', label: 'Ramen', weight: 1, color: 'green' },
    { id: 'bulk-3', label: 'Tacos', weight: 1, color: 'pink' },
    { id: 'bulk-4', label: 'Curry', weight: 1, color: 'peach' },
    { id: 'bulk-5', label: '"Suppe"', weight: 1, color: 'amber' },
  ]);
  assert.deepEqual(result.state.entries.slice(0, 4), withHistory.entries);
  assert.deepEqual(result.state.history, withHistory.history);
  assert.notEqual(result.state, withHistory);

  const emptyResult = addEntriesFromList(createEmptyState(), 'A\nB\nC', seqIds('empty'));
  assert.equal(emptyResult.ok, true);
  assert.deepEqual(
    emptyResult.state.entries.map((entry) => [entry.label, entry.weight, entry.color]),
    [
      ['A', 1, 'coral'],
      ['B', 1, 'amber'],
      ['C', 1, 'teal'],
    ],
  );
});

test('addEntriesFromList rejects invalid lists atomically without consuming ids', () => {
  const state = demoState();
  const cases = [
    ['   \n,;  ', VALUE_LIST_ERROR.EMPTY],
    ['Neu, PIZZA', VALUE_LIST_ERROR.DUPLICATE],
    ['Neu, neu', VALUE_LIST_ERROR.DUPLICATE],
    [`${'x'.repeat(41)}, Neu`, VALUE_LIST_ERROR.TOO_LONG],
    [
      Array.from({ length: 21 }, (_, index) => `Neu ${index + 1}`).join(','),
      VALUE_LIST_ERROR.TOO_MANY,
    ],
  ];

  for (const [input, error] of cases) {
    let calls = 0;
    const result = addEntriesFromList(state, input, () => {
      calls += 1;
      return `unused-${calls}`;
    });
    assert.equal(result.ok, false, `expected failure for ${error}`);
    assert.equal(result.error, error);
    assert.equal(result.state, state);
    assert.deepEqual(result.addedIds, []);
    assert.equal(calls, 0, `id factory must not be called for ${error}`);
  }
});

test('addEntriesFromList rolls back when id generation fails or duplicates an id', () => {
  const state = demoState();

  const invalidId = addEntriesFromList(state, 'A, B', () => 'bad id');
  assert.equal(invalidId.ok, false);
  assert.equal(invalidId.error, VALUE_LIST_ERROR.FAILED);
  assert.equal(invalidId.state, state);
  assert.deepEqual(invalidId.addedIds, []);

  const missingFactory = addEntriesFromList(state, 'A', null);
  assert.equal(missingFactory.ok, false);
  assert.equal(missingFactory.error, VALUE_LIST_ERROR.FAILED);
  assert.equal(missingFactory.state, state);

  const existingId = addEntriesFromList(state, 'A, B', () => 'demo-1');
  assert.equal(existingId.ok, false);
  assert.equal(existingId.error, VALUE_LIST_ERROR.FAILED);
  assert.equal(existingId.state, state);

  const repeatedIds = ['new-1', 'new-1'];
  let index = 0;
  const duplicateSecond = addEntriesFromList(state, 'A, B', () => repeatedIds[index++]);
  assert.equal(duplicateSecond.ok, false);
  assert.equal(duplicateSecond.error, VALUE_LIST_ERROR.FAILED);
  assert.equal(duplicateSecond.state, state);
  assert.deepEqual(duplicateSecond.addedIds, []);
  assert.equal(state.entries.length, 4);
});

test('addEntriesFromList fills exactly up to 24 entries and rejects one more', () => {
  const state = demoState();
  const labels = Array.from({ length: 20 }, (_, index) => `Neu ${index + 1}`);
  const result = addEntriesFromList(state, labels.join('\n'), seqIds('fill'));

  assert.equal(result.ok, true);
  assert.equal(result.state.entries.length, MAX_ENTRIES);
  assert.deepEqual(result.state.entries.slice(4).map((entry) => entry.label), labels);
  assert.ok(result.state.entries.slice(4).every((entry) => entry.weight === 1));
  assert.ok(result.state.entries.slice(4).every((entry) => COLOR_PALETTE.some((color) => color.id === entry.color)));

  const extra = addEntriesFromList(result.state, 'Noch einer', seqIds('extra'));
  assert.equal(extra.ok, false);
  assert.equal(extra.error, VALUE_LIST_ERROR.TOO_MANY);
  assert.equal(extra.state, result.state);
  assert.deepEqual(extra.addedIds, []);
});
