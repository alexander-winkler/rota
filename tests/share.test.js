import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COLOR_PALETTE,
  DEFAULT_TITLE,
  MAX_ENTRIES,
  SHARE_JSON_MAX_BYTES,
  SHARE_TOKEN_MAX_LENGTH,
  SHARE_VERSION,
  STORAGE_VERSION,
} from '../src/constants.js';
import {
  decodeShareState,
  encodeShareState,
  isCompressionAvailable,
} from '../src/share.js';

function seqIds(prefix = 'shared') {
  let counter = 0;
  return () => `${prefix}-${(counter += 1)}`;
}

function makeState(overrides = {}) {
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
        at: '2026-12-29T12:00:00.000Z',
      },
    ],
    removeDrawn: false,
    ...overrides,
  };
}

function plainToken(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return `j${Buffer.from(text, 'utf8').toString('base64url')}`;
}

async function compressedToken(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const stream = new Blob([new TextEncoder().encode(text)])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const buffer = await new Response(stream).arrayBuffer();
  return `z${Buffer.from(buffer).toString('base64url')}`;
}

test('encoded share payload contains title, entries and setting, but no ids or history', async () => {
  const state = makeState({ removeDrawn: true });
  const result = await encodeShareState(state, { compress: false });
  assert.equal(result.ok, true);
  assert.ok(result.token.startsWith('j'));

  const json = Buffer.from(result.token.slice(1), 'base64url').toString('utf8');
  const payload = JSON.parse(json);
  assert.deepEqual(payload, {
    v: SHARE_VERSION,
    t: 'Glücksrad',
    e: [
      ['Pizza', 1, 0],
      ['Sushi', 3, 1],
    ],
    d: true,
  });
  assert.equal(json.includes('entry-1'), false);
  assert.equal(json.includes('history'), false);
  assert.equal(json.includes('entryId'), false);
});

test('plain round trip restores title, entries and setting with fresh ids and empty history', async () => {
  const state = makeState({ title: 'Mittagspause', removeDrawn: true });
  const encoded = await encodeShareState(state, { compress: false });
  const decoded = await decodeShareState(encoded.token, seqIds());

  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.state, {
    version: STORAGE_VERSION,
    title: 'Mittagspause',
    entries: [
      { id: 'shared-1', label: 'Pizza', weight: 1, color: 'coral' },
      { id: 'shared-2', label: 'Sushi', weight: 3, color: 'amber' },
    ],
    history: [],
    removeDrawn: true,
  });
  assert.notEqual(decoded.state.entries[0].id, state.entries[0].id);
});

test('legacy v1 share tokens decode with removeDrawn off', async () => {
  const token = plainToken({
    v: 1,
    t: 'Glücksrad',
    e: [['Pizza', 1, 0]],
  });
  const decoded = await decodeShareState(token, seqIds('legacy'));
  assert.equal(decoded.ok, true);
  assert.equal(decoded.state.removeDrawn, false);
  assert.equal(decoded.state.version, STORAGE_VERSION);
  assert.deepEqual(decoded.state.entries, [
    { id: 'legacy-1', label: 'Pizza', weight: 1, color: 'coral' },
  ]);
});

test('compressed round trip handles unicode, empty lists and the maximum entry count', async (t) => {
  if (!isCompressionAvailable()) {
    t.skip('CompressionStream is not available in this runtime');
    return;
  }

  const entries = Array.from({ length: MAX_ENTRIES }, (_, index) => ({
    id: `entry-${index}`,
    label: `${'😀'.repeat(35)}${String(index + 1).padStart(2, '0')}äöü`,
    weight: ((index * 7) % 100) + 1,
    color: COLOR_PALETTE[index % COLOR_PALETTE.length].id,
  }));
  const state = makeState({ title: '  Große   Runde  ', entries });
  state.title = 'Große Runde';

  const encoded = await encodeShareState(state);
  assert.equal(encoded.ok, true);
  assert.ok(encoded.token.startsWith('z'));
  assert.ok(encoded.token.length <= SHARE_TOKEN_MAX_LENGTH);

  const decoded = await decodeShareState(encoded.token, seqIds('max'));
  assert.equal(decoded.ok, true);
  assert.equal(decoded.state.title, 'Große Runde');
  assert.equal(decoded.state.entries.length, MAX_ENTRIES);
  assert.equal(decoded.state.history.length, 0);
  assert.equal(decoded.state.removeDrawn, false);
  assert.deepEqual(
    decoded.state.entries.map(({ label, weight, color }) => ({ label, weight, color })),
    entries.map(({ label, weight, color }) => ({ label, weight, color })),
  );
  assert.equal(decoded.state.entries[0].id, 'max-1');

  const empty = makeState({ entries: [], history: [] });
  const emptyEncoded = await encodeShareState(empty);
  const emptyDecoded = await decodeShareState(emptyEncoded.token, seqIds('empty'));
  assert.equal(emptyDecoded.ok, true);
  assert.deepEqual(emptyDecoded.state.entries, []);
  assert.equal(emptyDecoded.state.title, DEFAULT_TITLE);
});

test('encode rejects invalid state and duplicate labels without throwing', async () => {
  const invalidStates = [
    null,
    makeState({ title: '' }),
    makeState({ title: ' Titel' }),
    makeState({ title: 'x'.repeat(41) }),
    makeState({ removeDrawn: 'yes' }),
    makeState({ entries: 'nope' }),
    makeState({ entries: [{ id: 'e', label: ' Pizza', weight: 1, color: 'coral' }] }),
    makeState({ entries: [{ id: 'e', label: 'Pizza', weight: 0, color: 'coral' }] }),
    makeState({ entries: [{ id: 'e', label: 'Pizza', weight: 101, color: 'coral' }] }),
    makeState({ entries: [{ id: 'e', label: 'Pizza', weight: 1.5, color: 'coral' }] }),
    makeState({ entries: [{ id: 'e', label: 'Pizza', weight: 1, color: 'magenta' }] }),
    makeState({
      entries: [
        { id: 'a', label: 'Pizza', weight: 1, color: 'coral' },
        { id: 'b', label: 'pizza', weight: 1, color: 'amber' },
      ],
    }),
    makeState({
      entries: Array.from({ length: MAX_ENTRIES + 1 }, (_, index) => ({
        id: `e-${index}`,
        label: `Eintrag ${index + 1}`,
        weight: 1,
        color: 'coral',
      })),
    }),
  ];

  for (const state of invalidStates) {
    const result = await encodeShareState(state, { compress: false });
    assert.deepEqual(result, { ok: false });
  }
});

test('decode rejects malformed tokens, payloads, sizes and invalid ids', async () => {
  const idFactory = seqIds('ok');

  const badTokens = [
    null,
    '',
    'z',
    'q' + 'AAAA',
    `z${'A'.repeat(SHARE_TOKEN_MAX_LENGTH)}`,
    'j***',
    'jA',
    'jAAAAA',
    plainToken('not json'),
    plainToken('[]'),
    plainToken({ v: 3, t: 'Glücksrad', e: [] }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [] }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [], d: 'yes' }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [], d: 1 }),
    plainToken({ v: SHARE_VERSION, t: '', e: [], d: false }),
    plainToken({ v: SHARE_VERSION, t: ' Titel', e: [], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'x'.repeat(41), e: [], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: 'nope', d: false }),
    plainToken({
      v: SHARE_VERSION,
      t: 'Glücksrad',
      d: false,
      e: Array.from({ length: MAX_ENTRIES + 1 }, (_, index) => [`E${index}`, 1, 0]),
    }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza']], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza', 1, 0, 'extra']], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [[' Pizza', 1, 0]], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['', 1, 0]], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['x'.repeat(41), 1, 0]], d: false }),
    plainToken({
      v: SHARE_VERSION,
      t: 'Glücksrad',
      e: [
        ['Pizza', 1, 0],
        ['pizza', 1, 1],
      ],
      d: false,
    }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza', 0, 0]], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza', 101, 0]], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza', 1.5, 0]], d: false }),
    plainToken({ v: SHARE_VERSION, t: 'Glücksrad', e: [['Pizza', 1, -1]], d: false }),
    plainToken({
      v: SHARE_VERSION,
      t: 'Glücksrad',
      e: [['Pizza', 1, COLOR_PALETTE.length]],
      d: false,
    }),
    `j${Buffer.from([0xff, 0xfe]).toString('base64url')}`,
  ];

  for (const token of badTokens) {
    const result = await decodeShareState(token, idFactory);
    assert.deepEqual(result, { ok: false }, `expected failure for ${String(token).slice(0, 60)}`);
  }

  if (isCompressionAvailable()) {
    const malformedDeflate = `z${Buffer.from([0xff, 0xff, 0xff]).toString('base64url')}`;
    assert.deepEqual(await decodeShareState(malformedDeflate, idFactory), { ok: false });

    const valid = {
      v: SHARE_VERSION,
      t: 'Glücksrad',
      e: [['Pizza', 1, 0]],
      d: true,
    };
    const decodedValid = await decodeShareState(await compressedToken(valid), idFactory);
    assert.equal(decodedValid.ok, true);
    assert.equal(decodedValid.state.removeDrawn, true);

    const tooLarge = {
      v: SHARE_VERSION,
      t: 'Glücksrad',
      e: [['Pizza', 1, 0]],
      d: false,
      padding: 'x'.repeat(SHARE_JSON_MAX_BYTES + 1),
    };
    const largeToken = await compressedToken(tooLarge);
    assert.ok(largeToken.length <= SHARE_TOKEN_MAX_LENGTH);
    assert.deepEqual(await decodeShareState(largeToken, idFactory), { ok: false });
  }
});

test('decode returns a generic failure when deflate setup throws', async () => {
  const original = globalThis.DecompressionStream;
  globalThis.DecompressionStream = class {
    constructor() {
      throw new Error('deflate-raw unsupported');
    }
  };
  try {
    const token = `z${Buffer.from([0x00]).toString('base64url')}`;
    assert.deepEqual(await decodeShareState(token, seqIds()), { ok: false });
  } finally {
    globalThis.DecompressionStream = original;
  }
});

test('decode rejects missing, invalid, duplicate or throwing id factories', async () => {
  const encoded = await encodeShareState(makeState(), { compress: false });

  assert.deepEqual(await decodeShareState(encoded.token, null), { ok: false });
  assert.deepEqual(await decodeShareState(encoded.token, () => 'bad id'), { ok: false });
  assert.deepEqual(await decodeShareState(encoded.token, () => 42), { ok: false });

  const repeated = ['same-id', 'same-id'];
  let index = 0;
  assert.deepEqual(
    await decodeShareState(encoded.token, () => repeated[index++]),
    { ok: false },
  );
  assert.deepEqual(
    await decodeShareState(encoded.token, () => {
      throw new Error('rng failed');
    }),
    { ok: false },
  );
});

test('decode reconstructs colors from palette indices in order', async () => {
  const paletteEntries = COLOR_PALETTE.map((color, index) => ({
    id: `entry-${index}`,
    label: `Farbe ${index + 1}`,
    weight: index + 1,
    color: color.id,
  }));
  const encoded = await encodeShareState(makeState({ entries: paletteEntries }), {
    compress: false,
  });
  const decoded = await decodeShareState(encoded.token, seqIds());
  assert.equal(decoded.ok, true);
  assert.deepEqual(
    decoded.state.entries.map((entry) => entry.color),
    COLOR_PALETTE.map((color) => color.id),
  );
});
