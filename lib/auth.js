const crypto = require('crypto');
const { q, one } = require('./db');

const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const rid = (n) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; const b = crypto.randomBytes(n); let s = ''; for (let i = 0; i < n; i++) s += a[b[i] % a.length]; return s; };
const newToken = () => crypto.randomBytes(24).toString('hex');

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET не задан (минимум 16 символов)');
  return s;
}
function sign(v) { return crypto.createHmac('sha256', secret()).update(v).digest('hex'); }
function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

function adminCookie() {
  const exp = Date.now() + 12 * 3600 * 1000;
  const v = 'a.' + exp;
  return 'dl_admin=' + v + '.' + sign(v) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200' + (process.env.LOCAL_PGLITE ? '' : '; Secure');
}
function clearCookie() { return 'dl_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'; }
function isAdmin(req) {
  const c = (req.headers.cookie || '').split(/;\s*/).find(x => x.indexOf('dl_admin=') === 0);
  if (!c) return false;
  const val = c.slice(9); const i = val.lastIndexOf('.');
  if (i < 0) return false;
  const v = val.slice(0, i), sig = val.slice(i + 1);
  if (!safeEq(sig, sign(v))) return false;
  const exp = +v.split('.')[1];
  return exp > Date.now();
}
function checkPassword(pw) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) throw new Error('ADMIN_PASSWORD не задан');
  return safeEq(sha(pw || ''), sha(real));
}
async function participantFromReq(req) {
  const t = req.headers['x-token'];
  if (!t) return null;
  return one('SELECT p.* FROM tokens k JOIN participants p ON p.id=k.participant_id WHERE k.hash=$1', [sha(t)]);
}
async function tooMany(kind, key, max, windowSec) {
  const r = await one("SELECT count(*)::int c FROM attempts WHERE kind=$1 AND key=$2 AND at > now() - ($3 || ' seconds')::interval", [kind, key, String(windowSec)]);
  return r.c >= max;
}
async function note(kind, key) { await q('INSERT INTO attempts(kind,key) VALUES ($1,$2)', [kind, key]); }

module.exports = { sha, rid, newToken, adminCookie, clearCookie, isAdmin, checkPassword, participantFromReq, tooMany, note };
