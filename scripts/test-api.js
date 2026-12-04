// Автотест API на локальной БД PGlite: node scripts/test-api.js
process.env.LOCAL_PGLITE = '1';
process.env.ADMIN_PASSWORD = 'test-pass-123';
process.env.SESSION_SECRET = 'test-secret-0123456789abcdef';
process.env.DEBUG_ERRORS = '1';
const h = require('../api/[action].js');
let fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; } else { fails++; console.log('  FAIL:', m); } }
async function call(action, { method = 'GET', body, token, query = {}, cookie, host } = {}) {
  return new Promise((resolve) => {
    const req = { method, body, query: Object.assign({ action }, query), headers: { 'x-token': token, cookie, host: host || 'localhost', 'x-forwarded-for': '1.2.3.4' } };
    const res = { statusCode: 200, headers: {}, writableEnded: false, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(t) { this.writableEnded = true; let j = null; try { j = JSON.parse(t); } catch (e) {} resolve({ code: this.statusCode, json: j, text: t, headers: this.headers }); } };
    h(req, res);
  });
}
(async () => {
  let r = await call('health'); ok(r.json && r.json.ok, 'health');
  r = await call('state'); ok(r.code === 200 && r.json.stage === 'register', 'initial state ' + JSON.stringify(r.json));
  // регистрация
  r = await call('register', { method: 'POST', body: { name: 'Алия', school: 'Школа 1', subject: 'Математика', device: 'phone' } }); ok(r.code === 400, 'register needs consent');
  const toks = [];
  for (let i = 1; i <= 4; i++) { r = await call('register', { method: 'POST', body: { name: 'Участник ' + i, school: 'Школа ' + i, subject: 'Математика', device: 'phone', agree: true } }); ok(r.code === 200 && r.json.token, 'register ' + i); toks.push(r.json.token); }
  r = await call('me', { token: toks[0] }); ok(r.json.me.name === 'Участник 1' && r.json.me.n === 1, 'me');
  r = await call('me', { token: 'bad' }); ok(r.code === 401, 'bad token 401');
  // технология
  r = await call('update_me', { method: 'POST', token: toks[0], body: { tech: 'nope' } }); ok(r.code === 400, 'bad tech');
  for (let i = 0; i < 4; i++) { r = await call('update_me', { method: 'POST', token: toks[i], body: { tech: i < 2 ? 'daily' : 'open' } }); ok(r.json.me.tech, 'tech ' + i); }
  r = await call('update_me', { method: 'POST', token: toks[1], body: { tech: 'master' } }); ok(r.json.me.tech_changes === 1 && r.json.me.tech === 'master', 'tech change counted');
  r = await call('state'); ok(r.json.techCounts.daily === 1 && r.json.techCounts.master === 1 && r.json.techCounts.open === 2, 'group counts ' + JSON.stringify(r.json.techCounts));
  // второе устройство
  r = await call('join_code', { method: 'POST', token: toks[0] }); ok(/^\d{6}$/.test(r.json.code), 'join code is 6 digits: ' + r.json.code);
  const code = r.json.code;
  r = await call('join', { method: 'POST', body: { code: '000000' } }); ok(r.code === 400, 'wrong code');
  r = await call('join', { method: 'POST', body: { code } }); ok(r.code === 200 && r.json.token, 'join ok');
  const tok2 = r.json.token;
  r = await call('me', { token: tok2 }); ok(r.json.me.name === 'Участник 1', 'second device same session');
  r = await call('join', { method: 'POST', body: { code } }); ok(r.code === 400, 'code single use');
  // промпт
  r = await call('prompt_save', { method: 'POST', token: toks[0], body: { text: 'Draft prompt', params: { a: 1 } } }); ok(r.json.me.prompt_draft && !r.json.me.prompt_final, 'prompt draft');
  r = await call('prompt_save', { method: 'POST', token: toks[0], body: { text: 'Final prompt', final: true } }); ok(r.json.me.prompt_final && r.json.prompt.final_text === 'Final prompt', 'prompt final');
  r = await call('update_me', { method: 'POST', token: toks[0], body: { ai: 'claude', format: 'offline', external: true } }); ok(r.json.me.ai === 'claude' && r.json.me.external, 'ai + external');
  // конфликт версий и технологии (новый конструктор)
  r = await call('prompt_get', { token: toks[0], query: { tech: 'daily' } }); const upd = r.json.prompt && r.json.prompt.updated_at; ok(upd, 'prompt_get has updated_at');
  await new Promise(r2 => setTimeout(r2, 1300));
  r = await call('prompt_save', { method: 'POST', token: toks[0], body: { tech: 'daily', text: 'Phone version', params: { lc: { profile: 'daily' }, techs: ['game', 'quest'], ev: { topic: 'Дроби' } }, base: upd } }); ok(r.code === 200, 'save with base ok ' + r.code);
  r = await call('prompt_save', { method: 'POST', token: toks[0], body: { tech: 'daily', text: 'Laptop stale', base: upd } }); ok(r.code === 409 && r.json.prompt, 'stale base gives 409');
  r = await call('prompt_save', { method: 'POST', token: toks[0], body: { tech: 'daily', text: 'Laptop forced', base: upd, force: true } }); ok(r.code === 200, 'force overrides');
  r = await call('state'); ok(r.json.techUse && r.json.techUse.game === 1 && r.json.techUse.quest === 1, 'technology usage ' + JSON.stringify(r.json.techUse));
  // помощь
  r = await call('help', { method: 'POST', token: toks[0], body: { reason: 'xxx' } }); ok(r.code === 400, 'help bad reason');
  r = await call('help', { method: 'POST', token: toks[0], body: { reason: 'html_open', detail: 'не нахожу', step: 'build' } }); ok(r.json.help && r.json.help.reason === 'html_open', 'help created');
  // админ без cookie
  r = await call('a_dash'); ok(r.code === 401, 'admin needs auth');
  r = await call('admin_login', { method: 'POST', body: { password: 'wrong' } }); ok(r.code === 401, 'wrong password');
  r = await call('admin_login', { method: 'POST', body: { password: 'test-pass-123' } }); ok(r.code === 200 && /dl_admin=/.test(r.headers['set-cookie']), 'admin login');
  const cookie = r.headers['set-cookie'].split(';')[0];
  r = await call('a_dash', { cookie }); ok(r.code === 200 && r.json.participants.length === 4, 'dash');
  const p0 = r.json.participants.find(p => p.name === 'Участник 1');
  ok(p0.status_auto === 'Көмек қажет' && p0.help_open === 1, 'status help ' + p0.status_auto);
  ok(r.json.help.length === 1 && r.json.help[0].name === 'Участник 1', 'help queue');
  r = await call('a_help', { method: 'POST', cookie, body: { id: r.json.help[0].id, status: 'solved' } }); ok(r.code === 200, 'help solved');
  r = await call('a_participant', { cookie, query: { id: p0.id } }); ok(r.json.activity.length > 3, 'activity chronology');
  // отправка работ
  const prods = [];
  for (let i = 0; i < 4; i++) {
    r = await call('submit', { method: 'POST', token: toks[i], body: { title: 'Работа ' + i, description: 'd', url: 'https://example.com/' + i, consent: true, prompt_text: 'prompt ' + i, format: 'online' } });
    ok(r.code === 200 && r.json.product, 'submit ' + i + ' ' + JSON.stringify(r.json).slice(0, 100));
    prods.push(r.json.product.id);
  }
  r = await call('submit', { method: 'POST', token: toks[0], body: { title: 'x', consent: false, url: 'https://a.b' } }); ok(r.code === 400, 'submit needs consent');
  r = await call('submit', { method: 'POST', token: toks[0], body: { title: 'x', consent: true } }); ok(r.code === 400, 'submit needs link or html');
  r = await call('submit', { method: 'POST', token: toks[0], body: { title: 'x', consent: true, url: 'javascript:alert(1)' } }); ok(r.code === 400, 'js url rejected');
  r = await call('submit', { method: 'POST', token: toks[3], body: { title: 'HTML работа', consent: true, html: '<h1>hi</h1><script>document.title=1</script>', html_name: 'a.html', prompt_text: 'pp' } }); ok(r.code === 200, 'html resubmit replaces');
  r = await call('gallery', { token: toks[0] }); ok(r.json.items.length === 0, 'gallery empty before approval');
  r = await call('product', { query: { id: prods[0] } }); ok(r.code === 404, 'unapproved product hidden');
  for (const id of prods) { r = await call('a_product', { method: 'POST', cookie, body: { id, status: 'approved' } }); ok(r.code === 200, 'approve'); }
  r = await call('gallery', { token: toks[0] }); ok(r.json.items.length === 4, 'gallery after approval');
  r = await call('gallery'); ok(r.code === 401, 'gallery needs session');
  r = await call('product', { query: { id: prods[0] } }); ok(r.json.item.prompt === 'prompt 0', 'product page prompt w/ consent');
  r = await call('app', { query: { id: prods[3] } }); ok(r.code === 200 && /sandbox/.test(r.headers['content-security-policy']) && /<h1>hi/.test(r.text), 'app served sandboxed');
  r = await call('app', { query: { id: prods[0] } }); ok(r.code === 404, 'no html → 404');
  r = await call('download', { query: { id: prods[3], kind: 'html' } }); ok(r.code === 200 && /attachment/.test(r.headers['content-disposition']), 'download html');
  r = await call('download', { query: { id: prods[0], kind: 'prompt' } }); ok(r.code === 200 && r.text === 'prompt 0', 'download prompt');
  r = await call('fav', { method: 'POST', token: toks[0], body: { id: prods[1] } }); ok(r.json.favs.length === 1, 'fav add');
  // голосование
  r = await call('vote', { method: 'POST', token: toks[0], body: { nomination: 'n1', product: prods[1] } }); ok(r.code === 400, 'vote closed');
  r = await call('a_voting', { method: 'POST', cookie, body: { voting: 'open' } }); ok(r.json.voting === 'open', 'voting open');
  r = await call('vote', { method: 'POST', token: toks[0], body: { nomination: 'n1', product: prods[0] } }); ok(r.code === 400, 'cannot vote own');
  r = await call('vote', { method: 'POST', token: toks[0], body: { nomination: 'nX', product: prods[1] } }); ok(r.code === 400, 'bad nomination');
  r = await call('vote', { method: 'POST', token: toks[0], body: { nomination: 'n1', product: prods[1] } }); ok(r.code === 200 && r.json.votes.length === 1, 'vote');
  r = await call('vote', { method: 'POST', token: tok2, body: { nomination: 'n1', product: prods[2] } }); ok(r.json.votes.length === 1 && r.json.votes[0].product_id === prods[2], 'second device = same voter, replaces');
  r = await call('vote_lock', { method: 'POST', token: toks[0] }); ok(r.json.me.vote_locked, 'lock');
  r = await call('vote', { method: 'POST', token: toks[0], body: { nomination: 'n1', product: prods[3] } }); ok(r.code === 400, 'locked cannot change');
  await call('vote', { method: 'POST', token: toks[1], body: { nomination: 'n1', product: prods[2] } });
  await call('vote', { method: 'POST', token: toks[2], body: { nomination: 'n1', product: prods[3] } });
  r = await call('results'); ok(r.json.winners === null, 'results hidden');
  r = await call('state', { query: { board: '1' } }); ok(!r.json.winners, 'board no winners');
  r = await call('a_voting', { method: 'POST', cookie, body: { voting: 'closed', results_shown: true } });
  r = await call('results'); const n1 = r.json.winners.find(n => n.id === 'n1'); ok(n1.winners.length === 1 && n1.winners[0].id === prods[2], 'winner computed server-side: ' + JSON.stringify(n1.winners.map(w => w.title)));
  ok(!JSON.stringify(r.json).includes('votes'), 'no vote counts in public results');
  // слова
  r = await call('word', { method: 'POST', token: toks[0], body: { words: ['Керемет', 'ЖИ', 'керемет', 'x'] } }); ok(r.json.me.words_done, 'words');
  await call('word', { method: 'POST', token: toks[1], body: { words: 'керемет, жаңа' } });
  r = await call('word', { method: 'POST', token: toks[1], body: { words: 'ещё' } }); ok(r.code === 400, 'words once');
  r = await call('cloud'); const kr = r.json.words.find(w => w.w === 'керемет'); ok(kr && kr.c === 3, 'cloud merges case ' + JSON.stringify(r.json.words));
  r = await call('a_dash', { cookie }); const wid = r.json.words.find(w => w.word === 'жаңа').id;
  await call('a_word', { method: 'POST', cookie, body: { id: wid, hidden: true } });
  r = await call('cloud'); ok(!r.json.words.find(w => w.w === 'жаңа'), 'hidden word removed');
  // обратная связь
  r = await call('feedback', { method: 'POST', token: toks[0], body: { useful: 5, confident: 4, techs: ['daily', 'zzz'], liked: 'всё', anonymous: true } }); ok(r.json.me.feedback_done, 'feedback');
  r = await call('feedback', { method: 'POST', token: toks[0], body: { useful: 1 } }); ok(r.code === 400, 'feedback once');
  r = await call('a_dash', { cookie }); ok(r.json.feedback.length === 1 && r.json.feedback[0].name === null, 'anonymous feedback has no author');
  // этапы и доска
  r = await call('a_stage', { method: 'POST', cookie, body: { stage: 'build' } }); ok(r.json.stage === 'build' && r.json.timer_end, 'stage + timer');
  r = await call('a_stage', { method: 'POST', cookie, body: { stage: 'showcase' } }); ok(r.json.stage === 'showcase' && r.json.board_screen === 'gallery', 'showcase → gallery screen');
  r = await call('a_stage', { method: 'POST', cookie, body: { dir: 'next' } }); ok(r.json.stage === 'present', 'next stage after gallery is presentation');
  r = await call('a_stage', { method: 'POST', cookie, body: { stage: 'vote' } }); ok(r.json.stage === 'vote' && r.json.board_screen === 'voting', 'vote → voting screen');
  r = await call('a_random', { method: 'POST', cookie, body: {} }); ok(r.json.id, 'random work');
  const seen = new Set([r.json.id]);
  for (let i = 0; i < 3; i++) { r = await call('a_random', { method: 'POST', cookie, body: {} }); seen.add(r.json.id); }
  ok(seen.size === 4, 'random no repeats until all shown (' + seen.size + ')');
  r = await call('state', { query: { board: '1' } }); ok(r.json.board_screen === 'work' && r.json.product && r.json.product.id, 'board shows work');
  r = await call('a_board', { method: 'POST', cookie, body: { screen: 'nope' } }); ok(r.code === 400, 'bad screen');
  r = await call('a_settings', { method: 'POST', cookie, body: { ustazSite: 'javascript:x' } }); ok(r.code === 400, 'bad ustaz url');
  r = await call('a_settings', { method: 'POST', cookie, body: { lessons: [{ title: 'Урок', url: 'javascript:x' }] } }); ok(r.code === 400, 'bad lesson url');
  r = await call('a_settings', { method: 'POST', cookie, body: { ustazSite: 'https://example.com/lab', lessons: [{ title: 'Урок 1', subject: 'Математика', grade: '5', topic: 'Бөлшек', desc: 'd', url: 'https://example.com/l1' }], noms: [{ name: 'Бір' }, { name: 'Екі' }] } }); ok(r.json.settings.ustazSite === 'https://example.com/lab' && r.json.settings.lessons.length === 1 && r.json.settings.lessons[0].title === 'Урок 1', 'settings saved');
  r = await call('a_export', { cookie, query: { kind: 'participants' } }); ok(r.code === 200 && /Участник 1/.test(r.text), 'csv export');
  r = await call('a_export', { cookie: 'x', query: { kind: 'participants' } }); ok(r.code === 401, 'export needs admin');
  r = await call('a_delete_participant', { method: 'POST', cookie, body: { id: p0.id } }); r = await call('a_dash', { cookie }); ok(r.json.participants.length === 3, 'delete participant cascades');
  // lite-опрос, обложки, имена на доске
  r = await call('me', { token: toks[1], query: { lite: '1' } }); ok(r.json.lite && r.json.product && r.json.product.lite && !r.json.product.url, 'lite me is small');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  r = await call('submit', { method: 'POST', token: toks[1], body: { title: 'С обложкой', consent: true, url: 'https://example.com/c', cover: png } }); ok(r.code === 200 && /\/api\/cover\?id=/.test(r.json.product.cover || ''), 'cover is a URL, not inline data');
  r = await call('cover', { query: { id: r.json.product.id }, cookie }); ok(r.code === 200 && /image\/png/.test(r.headers['content-type']), 'cover served as image');
  r = await call('cover', { query: { id: 'nope' } }); ok(r.code === 404, 'cover 404');
  r = await call('state'); ok(Array.isArray(r.json.recent) && r.json.recent.length === 0, 'names hidden without consent');
  r = await call('register', { method: 'POST', body: { name: 'Показать Имя', school: 'S', agree: true, show_name: true } }); ok(r.code === 200, 'register show_name');
  r = await call('state'); ok(r.json.recent.indexOf('Показать Имя') >= 0 && typeof r.json.counts.prompts === 'number', 'recent names + prompt count');
  // ---------- новые функции ----------
  r = await call('a_timer', { method: 'POST', cookie, body: { op: 'start', sec: 120 } }); ok(r.json.timer_end, 'stage timer start');
  r = await call('a_timer', { method: 'POST', cookie, body: { op: 'pause' } }); ok(!r.json.timer_end && r.json.timer_paused > 100, 'stage timer pause keeps seconds ' + r.json.timer_paused);
  r = await call('a_timer', { method: 'POST', cookie, body: { op: 'add', sec: 60 } }); ok(r.json.timer_paused > 160, 'extend while paused');
  r = await call('a_timer', { method: 'POST', cookie, body: { op: 'resume' } }); ok(r.json.timer_end && r.json.timer_paused == null, 'resume');
  r = await call('a_timer', { method: 'POST', cookie, body: { op: 'add', sec: -60 } }); ok(r.json.timer_end, 'shorten');
  r = await call('a_timer', { method: 'POST', cookie, body: { which: 'total', op: 'start' } }); ok(r.json.total_end, 'total timer start (40 min default)');
  r = await call('a_timer', { method: 'POST', cookie, body: { which: 'total', op: 'pause' } }); ok(r.json.total_paused > 2300, 'total timer pause ' + r.json.total_paused);
  // незавершённая работа без ссылки
  r = await call('register', { method: 'POST', body: { name: 'Незавершённый', school: 'S', agree: true } }); const tu = r.json.token;
  await call('update_me', { method: 'POST', token: tu, body: { tech: 'open' } });
  r = await call('submit', { method: 'POST', token: tu, body: { title: 'Черновик', consent: true, readiness: 'unfinished', prompt_text: 'p', techs: ['Квест', 'Викторина'] } }); ok(r.code === 200 && r.json.product.readiness === 'unfinished', 'unfinished submit allowed without link');
  r = await call('submit', { method: 'POST', token: tu, body: { title: 'X', consent: true, readiness: 'ready' } }); ok(r.code === 400, 'ready work needs link or file');
  r = await call('a_dash', { cookie }); const un = r.json.products.find(x => x.title === 'Черновик');
  await call('a_product', { method: 'POST', cookie, body: { id: un.id, status: 'approved' } });
  r = await call('me', { token: tu }); ok(r.json.achievements.length === 0, 'no developer badge for unfinished work');
  r = await call('gallery', { token: tu }); const gi = r.json.items.find(x => x.id === un.id); ok(gi && gi.readiness === 'unfinished' && gi.techs.length === 2, 'gallery has readiness + techs');
  // показ по порядку и режимы доски
  r = await call('a_seq', { method: 'POST', cookie, body: { dir: 'next' } }); ok(r.json.id && r.json.total >= 2, 'sequential next');
  const firstId = r.json.id;
  r = await call('a_seq', { method: 'POST', cookie, body: { dir: 'next' } }); ok(r.json.id !== firstId, 'sequential moves');
  r = await call('a_board', { method: 'POST', cookie, body: { screen: 'workprompt', ref: firstId } }); ok(r.json.board_screen === 'workprompt', 'board prompt mode');
  r = await call('state', { query: { board: 1 } }); ok(r.json.product && r.json.product.id === firstId, 'board gets product in prompt mode');
  r = await call('a_board', { method: 'POST', cookie, body: { screen: 'workfull', ref: firstId } }); ok(r.json.board_screen === 'workfull', 'board fullscreen mode');
  // помощь: статусы
  r = await call('help', { method: 'POST', token: tu, body: { reason: 'limit', step: 'build' } }); ok(r.json.help && r.json.help.reason === 'limit', 'new help reason limit');
  r = await call('a_dash', { cookie }); const hid = r.json.help.find(h => h.name === 'Незавершённый').id;
  await call('a_help', { method: 'POST', cookie, body: { id: hid, status: 'solved' } });
  r = await call('a_dash', { cookie }); ok(r.json.helpDone.some(h => h.id === hid), 'solved list');
  await call('a_help', { method: 'POST', cookie, body: { id: hid, status: 'open' } });
  r = await call('a_dash', { cookie }); ok(r.json.help.some(h => h.id === hid), 'reopen help');
  // экспорт промптов
  await call('prompt_save', { method: 'POST', token: tu, body: { tech: 'open', text: 'Edited', original: 'Generated', from: 'constructor', final: true } });
  r = await call('prompt_get', { token: tu, query: { tech: 'open' } }); ok(r.json.prompt.original === 'Generated' && r.json.prompt.final_text === 'Edited', 'original and final kept separately');
  await call('prompt_save', { method: 'POST', token: tu, body: { tech: 'open', text: 'Manual 2', final: true } });
  r = await call('prompt_get', { token: tu, query: { tech: 'open' } }); ok(r.json.prompt.original === 'Generated', 'manual edit keeps original');
  r = await call('a_export', { cookie, query: { kind: 'prompts' } }); ok(r.code === 200 && /Соңғы промпт/.test(r.text || ''), 'prompts export ' + r.code + ' ' + String(r.text).slice(0, 200));
  r = await call('a_export', { cookie, query: { kind: 'participants' } }); ok(!/token|hash/i.test(r.text || ''), 'export without secrets');
  // воздержание
  await call('a_voting', { method: 'POST', cookie, body: { voting: 'open' } });
  r = await call('vote_lock', { method: 'POST', token: tu, body: { abstain: true } }); ok(r.json.me.vote_locked && r.json.me.vote_abstain, 'abstain');
  r = await call('state'); ok(r.json.counts.abstained >= 1, 'abstained counted');
  // архив и новое мероприятие
  r = await call('a_archive', { method: 'POST', cookie, body: { confirm: 'no' } }); ok(r.code === 400, 'archive needs confirm');
  r = await call('a_archive', { method: 'POST', cookie, body: { confirm: 'ARCHIVE', date: '05.12.2026' } }); ok(r.json.ok && r.json.archive_id, 'archive created');
  const aid = r.json.archive_id;
  r = await call('state'); ok(r.json.counts.total === 0 && r.json.stage === 'register' && r.json.event_no === 2 && r.json.settings.date === '05.12.2026', 'new event is clean, settings kept');
  r = await call('a_dash', { cookie }); ok(r.json.archives.length === 1 && r.json.archives[0].participants > 0, 'archive listed');
  r = await call('a_archive_get', { cookie, query: { id: aid } }); ok(r.code === 200 && /"participants"/.test(r.text || ''), 'archive download');
  r = await call('me', { token: tu }); ok(r.code === 401, 'old tokens invalid after new event');
  // перебор кода
  for (let i = 0; i < 9; i++) r = await call('join', { method: 'POST', body: { code: String(100000 + i) } });
  ok(r.code === 429, 'join brute-force limited');
  console.log('\nPASS', passes, 'FAIL', fails);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
