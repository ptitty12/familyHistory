import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const documents = [
  ['atlas', 'html', 'text/html', 'Offline family atlas'],
  ['phone', 'html', 'text/html', 'Offline atlas for phones'],
  ['fieldbook', 'pdf', 'application/pdf', 'Earlier illustrated field guide'],
  ['discoveries', 'pdf', 'application/pdf', 'Earlier discoveries'],
  ['service', 'pdf', 'application/pdf', 'Military service records'],
  ['book', 'pdf', 'application/pdf', 'Original illustrated family book'],
  ['research', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Research workbook'],
  ['genealogy', 'ged', 'application/octet-stream', 'Genealogy export'],
  ['guide', 'pdf', 'application/pdf', 'Latest illustrated report'],
  ['register', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Latest research register'],
  ['collection', 'zip', 'application/zip', 'Latest research and full census pages'],
];

export function archiveKey(value) {
  if (!/^[a-f0-9]{64}$/i.test(value ?? '')) {
    throw new Error('ARCHIVE_KEY must be the original 64 hexadecimal characters.');
  }
  return Buffer.from(value, 'hex');
}

// Bind each document to its role, even when the same key is used for a new edition.
const context = id => Buffer.from('family-archive:v1:' + id);

export function seal(key, id, data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(context(id));
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

export function openDocument(key, id, sealed) {
  const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
  decipher.setAAD(context(id));
  decipher.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]);
}
