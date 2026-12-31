import {
  COLOR_PALETTE,
  MAX_ENTRIES,
  SAFE_ID_PATTERN,
  SHARE_JSON_MAX_BYTES,
  SHARE_LEGACY_VERSION,
  SHARE_TOKEN_MAX_LENGTH,
  SHARE_TOKEN_PREFIX_DEFLATE,
  SHARE_TOKEN_PREFIX_PLAIN,
  SHARE_VERSION,
  STORAGE_VERSION,
  WEIGHT_MAX,
  WEIGHT_MIN,
} from './constants.js';
import { canonicalizeLabel, validateLabel, validateTitle } from './state.js';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

export function isCompressionAvailable() {
  return (
    typeof CompressionStream === 'function' &&
    typeof DecompressionStream === 'function'
  );
}

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  if (!BASE64URL_PATTERN.test(value)) return null;
  if (value.length % 4 === 1) return null;

  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);

  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function deflateRaw(bytes) {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function inflateRawLimited(bytes, maxBytes) {
  let reader;
  const chunks = [];
  let total = 0;

  try {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    reader = stream.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildSharePayload(state) {
  if (!state || typeof state !== 'object') return null;

  const titleValidation = validateTitle(state.title);
  if (!titleValidation.valid || titleValidation.value !== state.title) return null;
  if (typeof state.removeDrawn !== 'boolean') return null;
  if (!Array.isArray(state.entries) || state.entries.length > MAX_ENTRIES) return null;

  const existing = [];
  const entries = [];

  for (const entry of state.entries) {
    if (!entry || typeof entry !== 'object') return null;
    const { label, weight, color } = entry;
    if (typeof label !== 'string' || canonicalizeLabel(label) !== label) return null;

    const labelValidation = validateLabel(label, existing);
    if (!labelValidation.valid || labelValidation.value !== label) return null;
    if (!Number.isInteger(weight) || weight < WEIGHT_MIN || weight > WEIGHT_MAX) {
      return null;
    }

    const colorIndex = COLOR_PALETTE.findIndex((paletteColor) => paletteColor.id === color);
    if (colorIndex === -1) return null;

    existing.push({ label });
    entries.push([label, weight, colorIndex]);
  }

  return {
    v: SHARE_VERSION,
    t: state.title,
    e: entries,
    d: state.removeDrawn,
  };
}

function parseSharePayload(value, idFactory) {
  if (!isPlainObject(value)) return null;
  if (value.v !== SHARE_VERSION && value.v !== SHARE_LEGACY_VERSION) return null;
  if (typeof value.t !== 'string') return null;

  let removeDrawn = false;
  if (value.v === SHARE_VERSION) {
    if (typeof value.d !== 'boolean') return null;
    removeDrawn = value.d;
  }

  const titleValidation = validateTitle(value.t);
  if (!titleValidation.valid || titleValidation.value !== value.t) return null;
  if (!Array.isArray(value.e) || value.e.length > MAX_ENTRIES) return null;

  const existing = [];
  const entryIds = new Set();
  const entries = [];

  for (const item of value.e) {
    if (!Array.isArray(item) || item.length !== 3) return null;
    const [label, weight, colorIndex] = item;

    if (typeof label !== 'string' || canonicalizeLabel(label) !== label) return null;
    const labelValidation = validateLabel(label, existing);
    if (!labelValidation.valid || labelValidation.value !== label) return null;
    if (!Number.isInteger(weight) || weight < WEIGHT_MIN || weight > WEIGHT_MAX) {
      return null;
    }
    if (
      !Number.isInteger(colorIndex) ||
      colorIndex < 0 ||
      colorIndex >= COLOR_PALETTE.length
    ) {
      return null;
    }

    let id;
    try {
      id = idFactory();
    } catch {
      return null;
    }
    if (typeof id !== 'string' || !SAFE_ID_PATTERN.test(id) || entryIds.has(id)) {
      return null;
    }

    entryIds.add(id);
    existing.push({ label });
    entries.push({
      id,
      label,
      weight,
      color: COLOR_PALETTE[colorIndex].id,
    });
  }

  return {
    version: STORAGE_VERSION,
    title: value.t,
    entries,
    history: [],
    removeDrawn,
  };
}

export async function encodeShareState(state, { compress = isCompressionAvailable() } = {}) {
  const payload = buildSharePayload(state);
  if (!payload) return { ok: false };

  const jsonBytes = textEncoder.encode(JSON.stringify(payload));
  if (jsonBytes.byteLength > SHARE_JSON_MAX_BYTES) return { ok: false };

  if (compress && typeof CompressionStream === 'function') {
    try {
      const compressed = await deflateRaw(jsonBytes);
      const token = SHARE_TOKEN_PREFIX_DEFLATE + bytesToBase64Url(compressed);
      if (token.length <= SHARE_TOKEN_MAX_LENGTH) {
        return { ok: true, token };
      }
      return { ok: false };
    } catch {
      // CompressionStream may reject the raw deflate format at runtime; use
      // the plain fallback below instead of failing the share action.
    }
  }

  const token = SHARE_TOKEN_PREFIX_PLAIN + bytesToBase64Url(jsonBytes);
  if (token.length > SHARE_TOKEN_MAX_LENGTH) return { ok: false };
  return { ok: true, token };
}

export async function decodeShareState(token, idFactory) {
  if (typeof idFactory !== 'function') return { ok: false };
  if (
    typeof token !== 'string' ||
    token.length < 2 ||
    token.length > SHARE_TOKEN_MAX_LENGTH
  ) {
    return { ok: false };
  }

  const prefix = token[0];
  const body = token.slice(1);
  const bytes = base64UrlToBytes(body);
  if (!bytes) return { ok: false };

  let jsonBytes;
  if (prefix === SHARE_TOKEN_PREFIX_DEFLATE) {
    if (typeof DecompressionStream !== 'function') return { ok: false };
    jsonBytes = await inflateRawLimited(bytes, SHARE_JSON_MAX_BYTES);
    if (!jsonBytes) return { ok: false };
  } else if (prefix === SHARE_TOKEN_PREFIX_PLAIN) {
    if (bytes.byteLength > SHARE_JSON_MAX_BYTES) return { ok: false };
    jsonBytes = bytes;
  } else {
    return { ok: false };
  }

  let jsonText;
  try {
    jsonText = textDecoder.decode(jsonBytes);
  } catch {
    return { ok: false };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false };
  }

  const state = parseSharePayload(parsed, idFactory);
  if (!state) return { ok: false };
  return { ok: true, state };
}
