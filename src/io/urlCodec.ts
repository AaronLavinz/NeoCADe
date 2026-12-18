import { NeoCadeDocumentSchema, type NeoCadeDocument } from '../model/schema';

export const CIRCUIT_HASH_PREFIX = '#circuit=';
export const CIRCUIT_PAYLOAD_VERSION = 'v1.';
/** Maximum decompressed payload size (512 KB) to guard against zip bombs. */
export const MAX_DECOMPRESSED_BYTES = 512 * 1024;

export interface EncodeUrlOptions {
  readonly baseUrl?: string;
  readonly viewerMode?: boolean;
}

export type DecodeCircuitResult =
  | { readonly ok: true; readonly document: NeoCadeDocument }
  | {
      readonly ok: false;
      readonly reason:
        | 'EMPTY'
        | 'INVALID_PREFIX'
        | 'INVALID_BASE64'
        | 'DECOMPRESS_ERROR'
        | 'SIZE_LIMIT_EXCEEDED'
        | 'INVALID_JSON'
        | 'SCHEMA_ERROR';
      readonly message: string;
    };

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(base64Url)) {
    return null;
  }
  const normalized = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function compressBytes(input: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  // Create a fresh ArrayBuffer-backed view for strict BufferSource compatibility
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);

  // Read and write concurrently so TransformStream backpressure can never deadlock in browsers
  const readPromise = (async () => {
    const reader = cs.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  })();

  const writePromise = (async () => {
    await writer.write(copy);
    await writer.close();
  })();

  const [compressed] = await Promise.all([readPromise, writePromise]);
  return compressed;
}

async function decompressWithFormat(
  compressed: Uint8Array,
  format: CompressionFormat,
  maxBytes: number
): Promise<
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly exceeded: boolean; readonly message: string }
> {
  try {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);

    // Start reading concurrently while writing so backpressure cannot deadlock
    const readPromise = (async () => {
      const reader = ds.readable.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel();
            return {
              ok: false as const,
              exceeded: true,
              message: `Decompressed payload exceeds ${maxBytes} bytes limit`,
            };
          }
          chunks.push(value);
        }
      }
      const out = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true as const, bytes: out };
    })();

    const writePromise = (async () => {
      try {
        await writer.write(copy);
        await writer.close();
      } catch {
        // Writer may error if reader cancelled early due to size limit
      }
    })();

    const [readResult] = await Promise.all([readPromise, writePromise]);
    return readResult;
  } catch (err) {
    return {
      ok: false,
      exceeded: false,
      message: err instanceof Error ? err.message : 'Decompression failed',
    };
  }
}

async function decompressLimited(
  compressed: Uint8Array,
  maxBytes: number
): Promise<
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly exceeded: boolean; readonly message: string }
> {
  const primary = await decompressWithFormat(compressed, 'deflate', maxBytes);
  if (primary.ok || primary.exceeded) {
    return primary;
  }
  // Backward-compatible fallback for raw deflate streams when supported by the runtime
  return decompressWithFormat(compressed, 'deflate-raw', maxBytes);
}

/**
 * Encode a validated NeoCadeDocument into a compact `#circuit=v1.<base64url>` hash fragment.
 */
export async function encodeCircuitToHash(document: NeoCadeDocument): Promise<string> {
  const validated = NeoCadeDocumentSchema.parse(document);
  const compactJson = JSON.stringify(validated);
  const utf8 = new TextEncoder().encode(compactJson);
  const compressed = await compressBytes(utf8);
  const b64 = bytesToBase64Url(compressed);
  return `${CIRCUIT_HASH_PREFIX}${CIRCUIT_PAYLOAD_VERSION}${b64}`;
}

/**
 * Build a full serverless share URL (`?mode=viewer#circuit=v1....` or `#circuit=v1....`).
 */
export async function encodeCircuitToUrl(
  document: NeoCadeDocument,
  options: EncodeUrlOptions = {}
): Promise<string> {
  const hash = await encodeCircuitToHash(document);
  const fallbackBase =
    typeof window !== 'undefined' && window.location.href
      ? window.location.href
      : 'https://neocade.local/';
  const url = new URL(options.baseUrl ?? fallbackBase);
  if (options.viewerMode) {
    url.searchParams.set('mode', 'viewer');
  } else {
    url.searchParams.delete('mode');
  }
  url.hash = hash;
  return url.toString();
}

/**
 * Decode and strictly validate a `#circuit=v1.<base64url>` hash fragment.
 * Enforces the 512 KB decompressed size limit and Zod schema validation.
 */
export async function decodeCircuitFromHash(
  rawHash: string,
  maxBytes: number = MAX_DECOMPRESSED_BYTES
): Promise<DecodeCircuitResult> {
  const trimmed = rawHash.trim();
  if (!trimmed) {
    return { ok: false, reason: 'EMPTY', message: 'Empty hash' };
  }

  const normalizedHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (!normalizedHash.startsWith(CIRCUIT_HASH_PREFIX)) {
    return {
      ok: false,
      reason: 'INVALID_PREFIX',
      message: `Hash must start with ${CIRCUIT_HASH_PREFIX}`,
    };
  }

  const payload = normalizedHash.slice(CIRCUIT_HASH_PREFIX.length);
  if (!payload.startsWith(CIRCUIT_PAYLOAD_VERSION)) {
    return {
      ok: false,
      reason: 'INVALID_PREFIX',
      message: `Unsupported payload version (expected ${CIRCUIT_PAYLOAD_VERSION})`,
    };
  }

  const b64 = payload.slice(CIRCUIT_PAYLOAD_VERSION.length);
  const compressed = base64UrlToBytes(b64);
  if (!compressed || compressed.byteLength === 0) {
    return {
      ok: false,
      reason: 'INVALID_BASE64',
      message: 'Malformed Base64URL payload',
    };
  }

  const decompressed = await decompressLimited(compressed, maxBytes);
  if (!decompressed.ok) {
    return {
      ok: false,
      reason: decompressed.exceeded ? 'SIZE_LIMIT_EXCEEDED' : 'DECOMPRESS_ERROR',
      message: decompressed.message,
    };
  }

  let jsonObj: unknown;
  try {
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(decompressed.bytes);
    jsonObj = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      reason: 'INVALID_JSON',
      message: err instanceof Error ? err.message : 'Invalid JSON in circuit hash',
    };
  }

  const parsed = NeoCadeDocumentSchema.safeParse(jsonObj);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      reason: 'SCHEMA_ERROR',
      message: issue?.message ?? 'Document schema validation failed',
    };
  }

  return { ok: true, document: parsed.data };
}

/**
 * Check if a hash string contains a NeoCADe circuit payload.
 */
export function hasCircuitHash(rawHash: string): boolean {
  const trimmed = rawHash.trim();
  const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return normalized.startsWith(CIRCUIT_HASH_PREFIX);
}
