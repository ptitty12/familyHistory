import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { archiveKey, documents, openDocument } from './archive.mjs';

const key = archiveKey(process.env.ARCHIVE_KEY);
const password = process.env.FAMILY_PASSWORD;
if (!password || password.length < 12 || password === process.env.ARCHIVE_KEY) {
  throw new Error('Set a separate FAMILY_PASSWORD with at least 12 characters.');
}
const digest = value => createHash('sha256').update(value).digest();
const expected = digest('Basic ' + Buffer.from('family:' + password).toString('base64'));
const routes = new Map();
const links = [];
let html;
for (const [id, ext, type, title] of documents) {
  let data;
  try {
    const sealed = readFileSync(new URL('./content/' + id + '.enc', import.meta.url));
    data = openDocument(key, id, sealed);
  } catch {
    throw new Error('Cannot open ' + id + '. Check ARCHIVE_KEY and encrypted content.');
  }
  const file = id + '.' + ext;
  routes.set('/downloads/' + file, { type, data, file });
  links.push('<a href="/downloads/' + file + '" download>' + title +
    ' <small>' + ext.toUpperCase() + '</small></a>');
  if (id === 'atlas') html = data.toString('utf8');
}

// Leave the downloadable original intact. Serve the web version with separate scans.
let number = 0;
html = html.replace(/data:image\/jpeg;base64,([a-zA-Z0-9+/=]+)/g, (_, base64) => {
  const url = '/scans/' + (++number) + '.jpg';
  routes.set(url, { type: 'image/jpeg', data: Buffer.from(base64, 'base64') });
  return url;
});
const menu = `
<style>
.downloads{margin-left:auto;margin-right:8px}
#downloads{width:min(430px,93vw);color:var(--ink)}
#downloads .inner a{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:16px 0;text-decoration:none}
#downloads h2{font-size:33px}
@media(max-width:580px){.downloads{margin-right:5px}.downloads span{display:none}header .downloads{padding:11px}}
</style>
<button class="pill downloads" aria-label="Download files" onclick="document.getElementById('downloads').showModal()">
<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 15v6h16v-6"/></svg>
<span>Downloads</span></button>`;
const dialog = `<dialog id="downloads">
<div class="close"><div class="cap">Private archive</div><form method="dialog"><button class="x" aria-label="Close downloads">×</button></form></div>
<div class="inner"><h2>Family files</h2><p>These downloads include living relatives. Please keep your copies private.</p>${links.join('')}</div></dialog>`;
html = html.replace('<title>', '<link rel="icon" href="data:,"><title>')
  .replace('<button class="pill" onclick="lookup()', menu + '<button class="pill" onclick="lookup()')
  .replace('</header>', '</header>' + dialog);
const data = Buffer.from(html);
const page = { type: 'text/html; charset=utf-8', data, compressed: gzipSync(data) };
routes.set('/', page);
routes.set('/index.html', page);
html = undefined;

const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const path = req.url.split('?')[0];
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (path === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    return;
  }
  // Never prompt for credentials over HTTP routed by the reverse proxy.
  if (req.headers['x-forwarded-proto'] === 'http') {
    res.writeHead(403, { 'Content-Type': 'text/plain' }).end('Please open the HTTPS address.');
    return;
  }
  if (!timingSafeEqual(digest(req.headers.authorization ?? ''), expected)) {
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Private archive", charset="UTF-8"' }).end();
    return;
  }
  const asset = routes.get(path);
  if (!asset) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', asset.type);
  if (asset.file) res.setHeader('Content-Disposition', 'attachment; filename="' + asset.file + '"');
  let body = asset.data;
  if (asset.compressed) {
    res.setHeader('Vary', 'Accept-Encoding');
    if (/(^|,\s*)gzip\s*(,|$)/i.test(req.headers['accept-encoding'] || '')) {
      body = asset.compressed;
      res.setHeader('Content-Encoding', 'gzip');
    }
  }
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
});
server.listen(3000, '0.0.0.0', () => console.log('Archive ready on port 3000.'));
