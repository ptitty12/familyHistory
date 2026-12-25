// Run only on a trusted machine with the original, private documents.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { archiveKey, documents, openDocument, seal } from './archive.mjs';
import { splitAtlas } from './atlas.mjs';

const files = process.argv.slice(2);
if (files.length !== documents.length) {
  throw new Error('Expected ' + documents.map(([id, ext]) => id + '.' + ext).join(' '));
}
const key = archiveKey(process.env.ARCHIVE_KEY);
// Refuse to replace content with a key that cannot open the existing accounts.
openDocument(key, 'accounts', readFileSync('content/accounts.enc'));

const signatures = { html: '<!doctype html>', pdf: '%PDF-', xlsx: 'PK', ged: '0 HEAD', zip: 'PK\x03\x04' };
const inputs = documents.map(([id, ext], i) => {
  const bytes = readFileSync(files[i]);
  if (!bytes.subarray(0, 40).toString().startsWith(signatures[ext])) {
    throw new Error('Wrong file format for ' + id);
  }
  return bytes;
});

function store(id, data) {
  const file = 'content/' + id + '.enc';
  // Avoid a new binary diff for every unchanged scan on each research update.
  if (existsSync(file) && openDocument(key, id, readFileSync(file)).equals(data)) return;
  const sealed = seal(key, id, data);
  if (!openDocument(key, id, sealed).equals(data)) throw new Error('Verification failed.');
  writeFileSync(file, sealed);
}

const scans = [];
const atlas = splitAtlas(inputs[0].toString('utf8'), (n, bytes) => scans.push(bytes));
inputs[0] = Buffer.from(JSON.stringify(atlas));
scans.forEach((bytes, i) => store('scan-' + (i + 1), bytes));
documents.forEach(([id], i) => store(id, inputs[i]));
console.log('Packed %d scans and %d documents.', atlas.count, documents.length);
