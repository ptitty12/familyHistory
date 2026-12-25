import { createAccess } from './access.mjs';
import { backGuard } from './screens.mjs';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { offlineAtlas } from './atlas.mjs';
import { gzipSync } from 'node:zlib';
import { archiveKey, documents, openDocument } from './archive.mjs';

const key = archiveKey(process.env.ARCHIVE_KEY);
const authorize = createAccess(key);
const routes = new Map();
const latest = new Set(['guide', 'register', 'collection']);
const latestLinks = [];
const archiveLinks = [];
const content = id => new URL('./content/' + id + '.enc', import.meta.url);
async function readScan(number) {
  const id = 'scan-' + number;
  return openDocument(key, id, await readFile(content(id)));
}
let atlas;
for (const [id, ext, type, title] of documents) {
  const file = id + '.' + ext;
  const links = latest.has(id) ? latestLinks : archiveLinks;
  links.push('<a href="/downloads/' + file + '" download>' + title +
    ' <small>' + ext.toUpperCase() + '</small></a>');
  // Avoid keeping a second copy of the offline atlas in memory inside the ZIP.
  if (ext === 'zip') {
    const size = statSync(content(id)).size - 28; // IV and authentication tag
    routes.set('/downloads/' + file, { type, file, size, load: async () =>
      openDocument(key, id, await readFile(content(id))) });
    continue;
  }
  let data;
  try {
    const sealed = readFileSync(content(id));
    data = openDocument(key, id, sealed);
  } catch {
    throw new Error('Cannot open ' + id + '. Check ARCHIVE_KEY and encrypted content.');
  }
  if (id === 'atlas') {
    atlas = JSON.parse(data);
    routes.set('/downloads/' + file, { type, file, size: atlas.size, stream: () => offlineAtlas(atlas.html, readScan) });
    for (let number = 1; number <= atlas.count; number++) {
      routes.set('/scans/' + number + '.jpg', { type: 'image/jpeg', scan: number });
    }
  } else {
    routes.set('/downloads/' + file, { type, data, file });
  }
}

const menu = `
<style>
.downloads{margin-left:auto;margin-right:8px}
header form{margin:0 0 0 8px}
header form button{white-space:nowrap}
@media(max-width:650px){
  header .pill span,header kbd{display:none}
  header .pill{padding:10px}
  header .mark{font-size:clamp(17px,5.8vw,24px)}
  header form{margin-left:5px}
  header form .pill{font-size:12px;padding:10px 8px}
}
@media(max-width:375px){header .mark svg{display:none}}
#downloads{width:min(430px,93vw);color:var(--ink)}
#downloads .inner a{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:16px 0;text-decoration:none}
#downloads h2{font-size:33px}
#downloads .cap.group{margin-top:24px}
#downloads small{flex-shrink:0}
@media(max-width:580px){.downloads{margin-right:5px}.downloads span{display:none}header .downloads{padding:11px}}
</style>
<button class="pill downloads" aria-label="Download files" onclick="document.getElementById('downloads').showModal()">
<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 15v6h16v-6"/></svg>
<span>Downloads</span></button>`;
const logout = '<form method="post" action="/logout"><button class="pill">Sign out</button></form>';
const startTab = `<script>
  if (location.hash === '#records') go(1);
  if (location.hash === '#stories') go(4);
</script>`;
const dialog = `<dialog id="downloads">
<div class="close"><div class="cap">Private archive</div><form method="dialog"><button class="x" aria-label="Close downloads">×</button></form></div>
<div class="inner"><h2>Family files</h2><p>These downloads include living relatives. Please keep your copies private.</p>
<div class="cap group">Latest research</div>${latestLinks.join('')}
<div class="cap group">Complete archive</div>${archiveLinks.join('')}</div></dialog>`;
// Keep offscreen gallery scans out of the initial page load.
const html = atlas.html.replaceAll('<img src=', '<img loading="lazy" decoding="async" src=')
  .replace('<title>', '<link rel="icon" href="data:,"><title>')
  .replace('<button class="pill" onclick="lookup()', menu + '<button class="pill" onclick="lookup()')
  .replace('</svg>Search <kbd>', '</svg><span>Search</span> <kbd>')
  .replace('class="pill" onclick="lookup()', 'class="pill" aria-label="Search" onclick="lookup()')
  .replace('</header>', logout + '</header>' + dialog)
  .replace('</body>', startTab + backGuard + '</body>');
const data = Buffer.from(html);
const page = { type: 'text/html; charset=utf-8', data, compressed: gzipSync(data) };
routes.set('/', page);
routes.set('/index.html', page);


async function handleRequest(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const path = req.url.split('?')[0];
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD, POST' }).end();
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
  if (await authorize(req, res, path) !== true) return;
  const asset = routes.get(path);
  if (!asset) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', asset.type);
  if (asset.file) res.setHeader('Content-Disposition', 'attachment; filename="' + asset.file + '"');
  if (asset.load) {
    res.setHeader('Content-Length', asset.size);
    if (req.method === 'HEAD') return res.end();
    return res.end(await asset.load());
  }
  if (asset.stream) {
    res.setHeader('Content-Length', asset.size);
    if (req.method === 'HEAD') return res.end();
    await pipeline(asset.stream(), res);
    return;
  }
  let body = asset.scan ? await readScan(asset.scan) : asset.data;
  if (asset.compressed) {
    res.setHeader('Vary', 'Accept-Encoding');
    if (/(^|,\s*)gzip\s*(,|$)/i.test(req.headers['accept-encoding'] || '')) {
      body = asset.compressed;
      res.setHeader('Content-Encoding', 'gzip');
    }
  }
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}
const server = createServer((req, res) => {
  handleRequest(req, res).catch(() => {
    if (res.headersSent) return res.destroy();
    res.removeHeader('Content-Length');
    res.writeHead(500).end();
  });
});
server.listen(3000, '0.0.0.0', () => console.log('Archive ready on port 3000.'));
