import test from 'node:test';
import assert from 'node:assert/strict';
import { blobOf } from '../src/blob-of.js';

test('a data: URL is decoded without fetch, so a strict page can still paint skin', async () => {
  const fetchWas = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('fetch is not allowed here'); };
  try {
    const png = await blobOf('data:image/png;base64,iVBORw0KGgo=');
    assert.equal(png.type, 'image/png');
    assert.deepEqual([...new Uint8Array(await png.arrayBuffer())], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const svg = await blobOf("data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E");
    assert.equal(svg.type, 'image/svg+xml');
    assert.equal(await svg.text(), '<svg></svg>');
  } finally { globalThis.fetch = fetchWas; }
});
