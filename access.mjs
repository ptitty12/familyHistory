import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { openDocument } from './archive.mjs';
import { signIn, welcome } from './screens.mjs';

const derive = promisify(scrypt);
const lifetime = 12 * 60 * 60;
const windowMs = 10 * 60_000;
const token = req => req.headers.cookie?.match(/(?:^|;\s*)atlas_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const normalize = name => name.trim().toLowerCase();
const redirect = (res, location) => res.writeHead(303, { Location: location }).end();
const render = (res, body, status = 200) =>
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }).end(body);

async function credentials(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') return;
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 4096) return;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

export function createAccess(key) {
  const raw = readFileSync(new URL('./content/accounts.enc', import.meta.url));
  const { users, salt, verifier } = JSON.parse(openDocument(key, 'accounts', raw));
  const names = new Map(Object.entries(users).map(([name, full]) => [normalize(name), full]));
  const override = process.env.LOGIN_PASSWORD;
  if (override && (override.length < 12 || override === process.env.ARCHIVE_KEY)) {
    throw new Error('Choose a separate LOGIN_PASSWORD of at least 12 characters.');
  }
  const expected = override ? scryptSync(override, salt, 32) : Buffer.from(verifier, 'hex');
  const sessions = new Map();
  const attempts = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const table of [sessions, attempts]) {
      for (const [k, value] of table) if (now >= value.until) table.delete(k);
    }
  }, 60_000).unref();

  return async function authorize(req, res, path) {
    const id = token(req);
    const session = sessions.get(id);
    const signedIn = session && session.until > Date.now();
    const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted;
    const setCookie = value => res.setHeader('Set-Cookie',
      'atlas_session=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
      (value ? lifetime : 0) + (secure ? '; Secure' : ''));

    if (req.method === 'POST') {
      if (req.headers['sec-fetch-site'] === 'cross-site' ||
          (req.headers.origin && URL.parse(req.headers.origin)?.host !== req.headers.host)) {
        return res.writeHead(403).end();
      }
      if (path === '/logout') {
        sessions.delete(id);
        setCookie('');
        return redirect(res, '/login');
      }
      if (path !== '/login') return res.writeHead(404).end();
      const form = await credentials(req);
      if (!form) return res.writeHead(400).end();

      // Dokploy's edge proxy appends the connecting address on the right.
      const client = req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress;
      const now = Date.now();
      let bucket = attempts.get(client);
      if (!bucket || bucket.until <= now) {
        bucket = { count: 0, until: now + windowMs };
        attempts.set(client, bucket);
      }
      if (bucket.count >= 6) {
        res.setHeader('Retry-After', Math.ceil((bucket.until - now) / 1000));
        return render(res, signIn('Too many attempts. Please try again in a few minutes.'), 429);
      }
      bucket.count++;
      const fullName = names.get(normalize(form.get('username') || ''));
      const supplied = await derive(form.get('password') || '', salt, 32);
      if (!timingSafeEqual(supplied, expected) || !fullName) {
        return render(res, signIn('Check your username and password and try again.'), 401);
      }
      attempts.delete(client);
      sessions.delete(id);
      const next = randomBytes(32).toString('hex');
      sessions.set(next, { fullName, until: Date.now() + lifetime * 1000 });
      setCookie(next);
      return redirect(res, '/welcome');
    }
    if (path === '/login') {
      return signedIn ? redirect(res, '/welcome') : render(res, signIn());
    }
    if (!signedIn) {
      if (path === '/' || path === '/welcome' || path === '/index.html') return redirect(res, '/login');
      return res.writeHead(401).end();
    }
    if (path === '/welcome') return render(res, welcome(session.fullName));
    return true;
  };
}
