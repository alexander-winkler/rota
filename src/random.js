const UINT32_RANGE = 2 ** 32;

function secureRandomUint32(cryptoImpl = globalThis.crypto) {
  if (!cryptoImpl || typeof cryptoImpl.getRandomValues !== 'function') {
    throw new Error('Web Crypto API is not available');
  }
  const buffer = new Uint32Array(1);
  cryptoImpl.getRandomValues(buffer);
  return buffer[0];
}

export function randomInt(maxExclusive, getUint32 = secureRandomUint32) {
  if (
    !Number.isInteger(maxExclusive) ||
    maxExclusive <= 0 ||
    maxExclusive > UINT32_RANGE
  ) {
    throw new RangeError('maxExclusive must be an integer between 1 and 2^32');
  }

  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  let value;

  do {
    value = getUint32();
    if (!Number.isInteger(value) || value < 0 || value >= UINT32_RANGE) {
      throw new RangeError('Random source must return unsigned 32-bit integers');
    }
  } while (value >= limit);

  return value % maxExclusive;
}

export function pickWeighted(entries, nextInt = randomInt) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new RangeError('entries must not be empty');
  }

  let total = 0;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.weight) || entry.weight <= 0) {
      throw new RangeError('entry weights must be positive integers');
    }
    total += entry.weight;
  }

  const ticket = nextInt(total);
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= total) {
    throw new RangeError('Random source returned a ticket outside the weight range');
  }

  let cumulative = 0;
  for (let index = 0; index < entries.length; index += 1) {
    cumulative += entries[index].weight;
    if (ticket < cumulative) {
      return { index, entry: entries[index] };
    }
  }

  throw new Error('Weighted selection failed to find a winner');
}

export function createId(cryptoImpl = globalThis.crypto) {
  if (!cryptoImpl) {
    throw new Error('Web Crypto API is not available');
  }

  if (typeof cryptoImpl.randomUUID === 'function') {
    return cryptoImpl.randomUUID();
  }

  if (typeof cryptoImpl.getRandomValues !== 'function') {
    throw new Error('Web Crypto API is not available');
  }

  const bytes = new Uint8Array(16);
  cryptoImpl.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export { secureRandomUint32 };
