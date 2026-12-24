import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes } from 'node:crypto';
import { text } from 'node:stream/consumers';
import { splitAtlas, offlineAtlas } from '../atlas.mjs';
import { openDocument, seal } from '../archive.mjs';

test('atlas download is byte-identical with multiple scans and Unicode', async () => {
  const images = ['data:image/jpeg;base64,/9j/2Q==', 'data:image/jpeg;base64,/9j/4AA='];
  const input = '<!doctype html>Äiti <img src="' + images[0] + '">家<img src="' + images[1] + '"> τέλος';
  const key = randomBytes(32);
  const scans = new Map();
  const atlas = splitAtlas(input, (n, bytes) => scans.set(n, seal(key, 'scan-' + n, bytes)));
  assert.equal(atlas.count, 2);
  assert.equal(atlas.size, Buffer.byteLength(input));
  assert.equal(atlas.html, '<!doctype html>Äiti <img src="/scans/1.jpg">家<img src="/scans/2.jpg"> τέλος');
  const read = async n => openDocument(key, 'scan-' + n, scans.get(n));
  assert.equal(await text(offlineAtlas(atlas.html, read)), input);
  assert.throws(() => openDocument(key, 'scan-2', scans.get(1)));
});

test('web exports and invalid image inputs cannot replace the offline atlas', () => {
  for (const input of ['no images', '/scans/1.jpg', 'data:image/jpeg;base64,ZmFrZQ==']) {
    assert.throws(() => splitAtlas(input, () => {}));
  }
});
