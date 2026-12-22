// Run only on a trusted machine with the original, private documents.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { archiveKey, documents, openDocument, seal } from './archive.mjs';

const files = process.argv.slice(2);
if (files.length !== documents.length) {
  throw new Error('Pass the offline HTML, PDF, XLSX and GED files in that order.');
}
const key = archiveKey(process.env.ARCHIVE_KEY);
const inputs = files.map(file => readFileSync(file));
const signatures = ['<!doctype html>', '%PDF-', 'PK', '0 HEAD'];
if (inputs.some((data, i) => !data.subarray(0, 40).toString().startsWith(signatures[i]))) {
  throw new Error('Check the file formats and order.');
}
mkdirSync('content', { recursive: true });
documents.forEach(([id], i) => {
  const sealed = seal(key, id, inputs[i]);
  if (!openDocument(key, id, sealed).equals(inputs[i])) throw new Error('Verification failed.');
  writeFileSync('content/' + id + '.enc', sealed);
});
