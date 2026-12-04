// Имитация ~40 участников на локальном сервере (PGlite): node scripts/load-sim.js [N] [секунд]
const N = +process.argv[2] || 40, SEC = +process.argv[3] || 60, B = 'http://localhost:3100';
const lat = []; let errs = 0, calls = 0;
async function api(a, { body, token, query = '' } = {}) {
  const t = Date.now();
  try {
    const r = await fetch(B + '/api/' + a + (query ? '?' + query : ''), { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-token': token || '' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json(); lat.push(Date.now() - t); calls++; if (!r.ok) { errs++; } return j;
  } catch (e) { errs++; calls++; return {}; }
}
(async () => {
  const toks = await Promise.all(Array.from({ length: N }, (_, i) => api('register', { body: { name: 'Тест ' + (i + 1), school: 'Мектеп', agree: true, subject: 'Математика' } }).then(r => r.token)));
  console.log('Зарегистрировано одновременно:', toks.filter(Boolean).length, '/', N);
  const techs = ['flipbook', 'hologram', 'vlab', 'arena', 'motion', 'lesson', 'quest', 'story3d'];
  await Promise.all(toks.map((t, i) => api('update_me', { token: t, body: { tech: techs[i % 8] } })));
  await Promise.all(toks.map((t, i) => api('prompt_save', { token: t, body: { text: 'prompt ' + i, final: true } })));
  const end = Date.now() + SEC * 1000;
  await Promise.all(toks.map((t, i) => (async () => { await new Promise(r => setTimeout(r, Math.random() * 10000)); while (Date.now() < end) { await api('me', { token: t, query: 'lite=1' }); await new Promise(r => setTimeout(r, 10000)); } })())
    .concat([(async () => { while (Date.now() < end) { await api('state', { query: 'board=1' }); await new Promise(r => setTimeout(r, 3000)); } })()]));
  await Promise.all(toks.map((t, i) => api('submit', { token: t, body: { title: 'Жұмыс ' + i, consent: true, url: 'https://example.com/' + i, prompt_text: 'p' } })));
  const s = lat.slice().sort((a, b) => a - b), pct = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  console.log('Запросов:', calls, 'ошибок:', errs, '| задержка мс: медиана', pct(.5), 'p95', pct(.95), 'макс', s[s.length - 1]);
})();
