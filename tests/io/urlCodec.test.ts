import { describe, expect, it } from 'vitest';
import {
  CIRCUIT_HASH_PREFIX,
  CIRCUIT_PAYLOAD_VERSION,
  decodeCircuitFromHash,
  encodeCircuitToHash,
  encodeCircuitToUrl,
  hasCircuitHash,
} from '../../src/io/urlCodec';
import { EXAMPLE_CIRCUITS } from '../../src/io/examples';

describe('URL Circuit Codec (#circuit=v1....)', () => {
  it('round-trips all 3 reference example circuits losslessly', async () => {
    for (const example of EXAMPLE_CIRCUITS) {
      const hash = await encodeCircuitToHash(example.document);
      expect(hasCircuitHash(hash)).toBe(true);
      expect(hash.startsWith(`${CIRCUIT_HASH_PREFIX}${CIRCUIT_PAYLOAD_VERSION}`)).toBe(true);

      const decoded = await decodeCircuitFromHash(hash);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.document).toEqual(example.document);
      }
    }
  });

  it('builds viewer-mode and editor-mode URLs correctly', async () => {
    const doc = EXAMPLE_CIRCUITS[0]!.document;
    const viewerUrl = await encodeCircuitToUrl(doc, {
      baseUrl: 'https://neocade.example/app/',
      viewerMode: true,
    });
    const parsedViewer = new URL(viewerUrl);
    expect(parsedViewer.searchParams.get('mode')).toBe('viewer');
    expect(hasCircuitHash(parsedViewer.hash)).toBe(true);

    const decoded = await decodeCircuitFromHash(parsedViewer.hash);
    expect(decoded.ok).toBe(true);

    const editorUrl = await encodeCircuitToUrl(doc, {
      baseUrl: 'https://neocade.example/app/?mode=viewer',
      viewerMode: false,
    });
    const parsedEditor = new URL(editorUrl);
    expect(parsedEditor.searchParams.get('mode')).toBeNull();
    expect(hasCircuitHash(parsedEditor.hash)).toBe(true);

    const fileUrl = await encodeCircuitToUrl(doc, {
      baseUrl: 'file:///home/user/neocade/dist/index.html',
      viewerMode: true,
    });
    const parsedFile = new URL(fileUrl);
    expect(parsedFile.protocol).toBe('file:');
    expect(parsedFile.searchParams.get('mode')).toBe('viewer');
    expect(hasCircuitHash(parsedFile.hash)).toBe(true);
  });

  it('rejects empty, malformed, and schema-invalid payloads safely', async () => {
    const empty = await decodeCircuitFromHash('');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.reason).toBe('EMPTY');

    const badPrefix = await decodeCircuitFromHash('#other=123');
    expect(badPrefix.ok).toBe(false);
    if (!badPrefix.ok) expect(badPrefix.reason).toBe('INVALID_PREFIX');

    const badB64 = await decodeCircuitFromHash('#circuit=v1.!!!not-base64!!!');
    expect(badB64.ok).toBe(false);
    if (!badB64.ok) expect(badB64.reason).toBe('INVALID_BASE64');

    // Compress invalid JSON manually to verify INVALID_JSON / SCHEMA_ERROR handling
    const cs = new CompressionStream('deflate');
    const w = cs.writable.getWriter();
    await w.write(new TextEncoder().encode(JSON.stringify({ format: 'wrong' })));
    await w.close();
    const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    const b64 = btoa(String.fromCharCode(...buf))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    const schemaErr = await decodeCircuitFromHash(`#circuit=v1.${b64}`);
    expect(schemaErr.ok).toBe(false);
    if (!schemaErr.ok) expect(schemaErr.reason).toBe('SCHEMA_ERROR');
  });

  it('enforces maximum decompressed byte limit against zip bombs', async () => {
    const doc = EXAMPLE_CIRCUITS[2]!.document;
    const hash = await encodeCircuitToHash(doc);
    // Use a tiny limit (128 bytes) to trigger SIZE_LIMIT_EXCEEDED deterministically
    const res = await decodeCircuitFromHash(hash, 128);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('SIZE_LIMIT_EXCEEDED');
    }
  });
});
