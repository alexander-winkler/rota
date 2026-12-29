import test from 'node:test';
import assert from 'node:assert/strict';

import { createId, pickWeighted, randomInt } from '../src/random.js';

test('randomInt returns unbiased values and rejects out-of-range samples', () => {
  const samples = [4_294_967_295, 4_294_967_294, 0];
  let calls = 0;
  const value = randomInt(3, () => samples[calls++]);

  // 2^32 % 3 = 1, so the limit is 4294967295; the first sample is rejected.
  assert.equal(value, 4_294_967_294 % 3);
  assert.equal(calls, 2);

  let nextCalls = 0;
  assert.equal(randomInt(1, () => (nextCalls++, 0)), 0);
  assert.equal(nextCalls, 1);
});

test('randomInt supports the full uint32 range', () => {
  assert.equal(randomInt(2 ** 32, () => 2 ** 32 - 1), 2 ** 32 - 1);
  assert.equal(randomInt(2, () => 1), 1);
  assert.equal(randomInt(4, () => 3), 3);
});

test('randomInt rejects invalid maxima and invalid random sources', () => {
  for (const invalid of [0, -1, 1.5, NaN, Infinity, '3', 2 ** 32 + 1]) {
    assert.throws(() => randomInt(invalid, () => 0), RangeError);
  }
  assert.throws(() => randomInt(2, () => 2 ** 32), RangeError);
  assert.throws(() => randomInt(2, () => -1), RangeError);
  assert.throws(() => randomInt(2, () => 1.2), RangeError);
});

test('pickWeighted maps every ticket to the cumulative weight bucket', () => {
  const entries = [
    { id: 'a', weight: 1 },
    { id: 'b', weight: 3 },
    { id: 'c', weight: 2 },
  ];
  const expected = [
    [0, 'a'],
    [1, 'b'],
    [2, 'b'],
    [3, 'b'],
    [4, 'c'],
    [5, 'c'],
  ];

  for (const [ticket, entryId] of expected) {
    const result = pickWeighted(entries, (total) => {
      assert.equal(total, 6);
      return ticket;
    });
    assert.equal(result.entry.id, entryId);
    assert.equal(result.index, entries.findIndex((entry) => entry.id === entryId));
  }

  assert.deepEqual(pickWeighted([{ id: 'only', weight: 100 }], () => 99), {
    index: 0,
    entry: { id: 'only', weight: 100 },
  });
});

test('pickWeighted rejects empty lists, invalid weights and invalid tickets', () => {
  assert.throws(() => pickWeighted([], () => 0), RangeError);
  assert.throws(() => pickWeighted([{ weight: 0 }], () => 0), RangeError);
  assert.throws(() => pickWeighted([{ weight: 1.5 }], () => 0), RangeError);
  assert.throws(() => pickWeighted([{ weight: 2 }], () => 2), RangeError);
  assert.throws(() => pickWeighted([{ weight: 2 }], () => -1), RangeError);
});

test('secure randomInt produces values inside the requested range', () => {
  for (let index = 0; index < 200; index += 1) {
    const value = randomInt(7);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 7);
  }
});

test('createId prefers randomUUID and falls back to 16 random bytes as hex', () => {
  const uuidCrypto = { randomUUID: () => '11111111-2222-4333-8444-555555555555' };
  assert.equal(createId(uuidCrypto), '11111111-2222-4333-8444-555555555555');

  const bytesCrypto = {
    getRandomValues(array) {
      for (let index = 0; index < array.length; index += 1) {
        array[index] = index;
      }
      return array;
    },
  };
  const fallback = createId(bytesCrypto);
  assert.equal(fallback, '000102030405060708090a0b0c0d0e0f');
  assert.match(fallback, /^[A-Za-z0-9_-]{1,128}$/);
  assert.match(createId(), /^[A-Za-z0-9_-]{1,128}$/);

  assert.throws(() => createId(null), /Web Crypto API/);
  assert.throws(() => createId({}), /Web Crypto API/);
});
