// Локальный сервер для проверки интерфейсов (PGlite вместо Neon): node scripts/dev-server.js [порт]
process.env.LOCAL_PGLITE = '1';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-pass-123';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-0123456789abcdef';
process.env.DEBUG_ERRORS = '1';
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const handler = require('../api/[action].js');
const root = path.join(__dirname, '..', 'public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer((req, res) => {
  const u = url.parse(req.url, true);
  let p = u.pathname, m;
  const readBody = cb => { let b = ''; req.on('data', d => b += d); req.on('end', () => { try { req.body = b ? JSON.parse(b) : undefined; } catch (e) { req.body = {}; } cb(); }); };
  if ((m = p.match(/^\/api\/([a-z_]+)$/))) { req.query = Object.assign({ action: m[1] }, u.query); return readBody(() => handler(req, res)); }
  if ((m = p.match(/^\/app\/([a-z0-9]+)$/))) { req.query = { action: 'app', id: m[1] }; return handler(req, res); }
  if (p.match(/^\/p\/[a-z0-9]+$/)) p = '/p.html';
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
}).listen(+process.argv[2] || 3100, () => console.log('dev server on', +process.argv[2] || 3100));
