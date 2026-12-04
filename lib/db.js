// Тонкая обёртка над БД. В проде — Neon (HTTP-драйвер), локально для тестов — PGlite (LOCAL_PGLITE=1).
const SCHEMA = require('./schema');
let sqlNeon = null, pg = null, ready = null;

async function q(text, params) {
  if (process.env.LOCAL_PGLITE) {
    if (!pg) {
      const m = await import('@electric-sql/pglite');
      pg = global.__pg || (global.__pg = new m.PGlite());
    }
    const r = await pg.query(text, params || []);
    return r.rows;
  }
  if (!sqlNeon) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL не задан');
    const { neon } = require('@neondatabase/serverless');
    sqlNeon = neon(process.env.DATABASE_URL);
  }
  return sqlNeon.query(text, params || []);
}

// Создаёт таблицы, только если их ещё нет (основной путь — выполнить db/schema.sql в Neon вручную).
function ensure() {
  if (!ready) ready = (async () => {
    const r = await q("SELECT to_regclass('public.event') AS t");
    if (r[0] && r[0].t) return;
    for (const s of SCHEMA) { try { await q(s); } catch (e) { if (!/already exists|duplicate|concurrently/i.test(String(e.message))) throw e; } }
  })().catch(e => { ready = null; throw e; });
  return ready;
}
async function one(text, params) { const r = await q(text, params); return r[0] || null; }

module.exports = { q, one, ensure };
