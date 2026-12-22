// Usage: node --env-file=../private.env accounts.mjs ../private-accounts.json
import { randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { archiveKey, seal } from './archive.mjs';

const key = archiveKey(process.env.ARCHIVE_KEY);
const { users, password } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (!users || !Object.keys(users).length ||
    Object.entries(users).some(([name, full]) => !name.trim() || typeof full !== 'string' || !full.trim()) ||
    typeof password !== 'string' || !password || password === process.env.ARCHIVE_KEY) {
  throw new Error('Provide a username to full name mapping and a separate shared password.');
}
const salt = randomBytes(16).toString('hex');
const verifier = scryptSync(password, salt, 32).toString('hex');
const bytes = Buffer.from(JSON.stringify({ users, salt, verifier }));
writeFileSync('content/accounts.enc', seal(key, 'accounts', bytes));
