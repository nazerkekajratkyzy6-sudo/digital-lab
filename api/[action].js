// Единый API платформы Digital Lab. Маршрут: /api/<action>
const { q, one, ensure } = require('../lib/db');
const A = require('../lib/auth');
const C = require('../lib/config');

const TECH_IDS = C.TECHS.map(t => t.id);
const ACH = { flipbook:'Интерактивті кітап әзірлеуші', hologram:'3D ресурс әзірлеуші', vlab:'Виртуалды зертхана әзірлеуші', arena:'Ойын технологиясын әзірлеуші', motion:'Ыммен басқару технологиясын әзірлеуші', lesson:'Интерактивті сабақ әзірлеуші', quest:'Цифрлық квест әзірлеуші', story3d:'Интерактивті веб-ресурс әзірлеуші' };
const MANUAL = ['checking','html_studio','working_ai','done_check'];

const crypto = require('crypto');
const s = (v, n) => (v == null ? '' : String(v)).slice(0, n || 300);
const b = v => v === true || v === 'true' || v === 1;
const fail = (code, msg) => { const e = new Error(msg); e.code = code; return e; };

function settingsOf(ev) { return Object.assign({}, C.DEFAULTS, ev.settings || {}); }
async function getEvent() { return one('SELECT * FROM event WHERE id=1'); }
async function log(pid, type, data) { try { await q('INSERT INTO activity(participant_id,type,data) VALUES ($1,$2,$3)', [pid, type, data ? JSON.stringify(data) : null]); } catch (e) {} }

// ---------- статусы ----------
function statusOf(p) {
  // только действия, зарегистрированные платформой
  let auto = 'Тіркелді';
  if (p.step === 'choose') auto = 'Іс-шара түрін таңдауда';
  if (p.tech) auto = 'Іс-шара түрі таңдалды';
  if (p.step === 'generator' || p.prompt_draft) auto = 'Промпт әзірлеуде';
  if (p.prompt_final) auto = 'Промпт дайын';
  if (p.ai) auto = 'ЖИ сервисін таңдады';
  if (p.external) auto = 'Жоба әзірлеуде';
  if (p.product_status === 'submitted' || p.product_status === 'revision') auto = 'Жұмысын жіберді';
  if (p.product_status === 'approved') auto = 'Жұмыс жарияланды';
  if (p.vote_locked) auto = 'Дауыс берді';
  if (p.words_done || p.feedback_done) auto = 'Кері байланыс жіберді';
  if ((p.words_done || p.feedback_done) && p.ended) auto = 'Аяқтады';
  if (p.help_open > 0) auto = 'Көмек қажет';
  const mm = { checking:'Нәтижені тексеруде', html_studio:'HTML Studio', working_ai:'Жоба әзірлеуде', done_check:'Нәтижені тексеруде' };
  return { auto, manual: p.manual_status ? (mm[p.manual_status] || null) : null };
}
function presence(p) {
  const age = (Date.now() - new Date(p.last_seen).getTime()) / 1000;
  if (age < 25) return 'active';
  if (p.external && age < 1800) return 'external';
  if (age < 120) return 'recent';
  return 'lost';
}
function stepKey(p) {
  if (p.words_done || p.feedback_done) return 'finish';
  if (p.product_status) return 'publish';
  if (p.external) return 'build';
  if (p.prompt_final || p.prompt_draft) return 'prompt';
  if (p.tech) return 'choose';
  return 'reg';
}

// ---------- публичное состояние ----------
async function publicState(ev) {
  const c = await one(`SELECT
    (SELECT count(*) FROM participants)::int total,
    (SELECT count(*) FROM participants WHERE last_seen > now() - interval '60 seconds')::int online,
    (SELECT count(*) FROM products WHERE status='approved')::int works,
    (SELECT count(*) FROM participants WHERE vote_locked)::int voted,
    (SELECT count(*) FROM participants WHERE vote_abstain)::int abstained,
    (SELECT count(*) FROM products WHERE status='approved' AND readiness<>'unfinished')::int ready,
    (SELECT count(*) FROM participants WHERE words_done)::int words,
    (SELECT count(DISTINCT participant_id) FROM prompts WHERE is_final)::int prompts,
    (SELECT count(*) FROM products WHERE status IN ('submitted','revision','approved'))::int submitted`);
  const tc = await q('SELECT tech, count(*)::int n FROM participants WHERE tech IS NOT NULL GROUP BY tech');
  const techCounts = {}; tc.forEach(r => techCounts[r.tech] = r.n);
  const techUse = {};
  (await q("SELECT techs FROM prompts WHERE techs IS NOT NULL")).forEach(r => { try { JSON.parse(r.techs).forEach(x => techUse[x] = (techUse[x] || 0) + 1); } catch (e) {} });
  const ac = await q('SELECT ai, count(*)::int n FROM participants WHERE ai IS NOT NULL GROUP BY ai');
  const aiCounts = {}; ac.forEach(r => aiCounts[r.ai] = r.n);
  const recent = (await q('SELECT name FROM participants WHERE show_name ORDER BY created_at DESC LIMIT 80')).map(r => r.name);
  return {
    stage: ev.stage, stage_started_at: ev.stage_started_at, timer_end: ev.timer_end, timer_sec: ev.timer_sec, timer_paused: ev.timer_paused, total_end: ev.total_end, total_paused: ev.total_paused, event_no: ev.event_no,
    board_screen: ev.board_screen, board_ref: ev.board_ref, board_timer_end: ev.board_timer_end, board_timer_sec: ev.board_timer_sec,
    voting: ev.voting, results_shown: ev.results_shown, cloud_frozen: ev.cloud_frozen, closed: ev.closed,
    server_now: new Date().toISOString(), counts: c, techCounts, techUse, aiCounts, recent, settings: settingsOf(ev)
  };
}

function productPublic(p, withPrompt) {
  return {
    id: p.id, title: p.title, subject: p.subject, grade: p.grade, tech: p.tech, ai: p.ai, description: p.description, format: p.format,
    url: p.url || null, has_html: !!(p.html || p.has_html), html_name: p.html_name, cover: (p.has_cover || p.cover) ? '/api/cover?id=' + p.id : null,
    techs: (() => { try { return JSON.parse(p.techs || '[]'); } catch (e) { return []; } })(), readiness: p.readiness || 'ready',
    author: p.author, school: p.school, prompt: withPrompt && p.consent ? p.prompt_text : null, has_prompt: !!(p.consent && p.prompt_text)
  };
}
const PUBCOLS = `pr.id,pr.title,pr.subject,pr.grade,pr.tech,pr.ai,pr.description,pr.format,pr.url,(pr.html IS NOT NULL AND pr.html<>'') has_html,pr.html_name,(pr.cover IS NOT NULL AND pr.cover<>'') has_cover,pr.prompt_text,pr.consent,pr.status,pr.note,pr.participant_id,pr.techs,pr.readiness,p.name author,p.school`;

async function results(ev) {
  const set = settingsOf(ev);
  const rows = await q(`SELECT v.nomination, v.product_id, count(*)::int n FROM votes v JOIN products pr ON pr.id=v.product_id WHERE pr.status='approved' GROUP BY 1,2`);
  const out = [];
  for (const nm of set.noms) {
    const r = rows.filter(x => x.nomination === nm.id);
    const max = r.reduce((m, x) => Math.max(m, x.n), 0);
    const winners = max > 0 ? r.filter(x => x.n === max) : [];
    const items = [];
    for (const w of winners) {
      const pr = await one(`SELECT ${PUBCOLS} FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.id=$1`, [w.product_id]);
      if (pr) items.push(productPublic(pr, false));
    }
    out.push({ id: nm.id, name: nm.name, winners: items });
  }
  return out;
}

// ---------- обработчики ----------
const H = {};   // публичные и участника
const AD = {};  // админ (нужен cookie)

H.state = async (req) => {
  const ev = await getEvent();
  const st = await publicState(ev);
  if (req.query.board) {
    if (ev.board_ref && ['work', 'qrwork', 'workprompt', 'workfull'].includes(ev.board_screen)) {
      const pr = await one(`SELECT ${PUBCOLS} FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.id=$1 AND pr.status='approved'`, [ev.board_ref]);
      st.product = pr ? productPublic(pr, true) : null;
    }
    if (ev.results_shown) st.winners = await results(ev);
    if (ev.board_screen === 'gallery' || ev.board_screen === 'thanks') {
      const g = await q(`SELECT pr.id,pr.title,pr.tech,(pr.cover IS NOT NULL AND pr.cover<>'') has_cover,p.name author,p.school FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.status='approved' AND pr.consent ORDER BY pr.updated_at DESC`);
      st.gallery = g.map(x => ({ id: x.id, title: x.title, tech: x.tech, author: x.author, school: x.school, cover: x.has_cover ? '/api/cover?id=' + x.id : null }));
    }
  }
  return st;
};

H.register = async (req) => {
  const d = req.body || {};
  const name = s(d.name, 120).trim(), school = s(d.school, 160).trim();
  if (!name || !school) throw fail(400, 'Аты-жөні мен мектебін толтырыңыз');
  if (!b(d.agree)) throw fail(400, 'Келісімді растаңыз');
  const ip = s(req.headers['x-forwarded-for'] || '', 60).split(',')[0];
  if (await A.tooMany('register', ip || 'x', 200, 600)) throw fail(429, 'Тым көп сұраныс');
  await A.note('register', ip || 'x');
  const ev = await getEvent();
  if (ev.closed) throw fail(403, 'Іс-шара жабық');
  const id = A.rid(8), token = A.newToken();
  const dev = ['phone', 'laptop', 'both'].includes(d.device) ? d.device : 'phone';
  const lang = d.lang === 'ru' ? 'ru' : 'kk';
  await q('INSERT INTO participants(id,name,school,subject,device,lang,consent_publish,show_name) VALUES ($1,$2,$3,$4,$5,$6,false,$7)', [id, name, school, s(d.subject, 80), dev, lang, b(d.show_name)]);
  await q('INSERT INTO tokens(hash,participant_id,label) VALUES ($1,$2,$3)', [A.sha(token), id, dev]);
  await log(id, 'register', { device: dev });
  return { token, id };
};

async function meData(p, lite) {
  const ev = await getEvent();
  const st = await publicState(ev);
  const full = await one(`SELECT p.*,
    EXISTS(SELECT 1 FROM prompts WHERE participant_id=p.id AND tech=p.tech) prompt_draft,
    EXISTS(SELECT 1 FROM prompts WHERE participant_id=p.id AND tech=p.tech AND is_final) prompt_final FROM participants p WHERE p.id=$1`, [p.id]);
  const prompt = full.tech ? await one('SELECT tech,params,original,final_text,is_final,updated_at FROM prompts WHERE participant_id=$1 AND tech=$2', [p.id, full.tech]) : null;
  const prods = await q(`SELECT pr.id,pr.title,pr.subject,pr.grade,pr.tech,pr.ai,pr.description,pr.format,pr.url,pr.html_name,(pr.html IS NOT NULL AND pr.html<>'') has_html,(pr.cover IS NOT NULL AND pr.cover<>'') has_cover,pr.prompt_text,pr.consent,pr.status,pr.note,pr.readiness,pr.techs,pr.updated_at FROM products pr WHERE pr.participant_id=$1`, [p.id]);
  const help = await one("SELECT id,reason,status,created_at FROM help_requests WHERE participant_id=$1 AND status IN ('open','helping') ORDER BY id DESC LIMIT 1", [p.id]);
  const votes = await q('SELECT nomination, product_id FROM votes WHERE participant_id=$1', [p.id]);
  const favs = await q('SELECT product_id FROM favs WHERE participant_id=$1', [p.id]);
  let mine = prods[0] || null;
  if (mine) { mine.cover = mine.has_cover ? '/api/cover?id=' + mine.id : null; try { mine.techs = JSON.parse(mine.techs || '[]'); } catch (e) { mine.techs = []; } }
  const ach = [];
  if (mine && mine.status === 'approved' && mine.readiness !== 'unfinished') { ach.push('Цифрлық ресурс әзірлеуші'); }
  let nominations = [];
  if (ev.results_shown) {
    const res = await results(ev);
    res.forEach(n => n.winners.forEach(w => { if (mine && w.id === mine.id) nominations.push(n.name); }));
  }
  const safe = {};
  ['id','n','name','school','subject','device','lang','step','diag_status','diag_level','diag_consent','tech','tech_changes','ai','format','topic','manual_status','external','consent_publish','vote_locked','vote_abstain','words_done','feedback_done'].forEach(k => safe[k] = full[k]);
  safe.prompt_draft = full.prompt_draft; safe.prompt_final = full.prompt_final;
  if (lite) {
    const pl = prompt ? { tech: prompt.tech, is_final: prompt.is_final, updated_at: prompt.updated_at, lite: true } : null;
    const ml = mine ? { id: mine.id, status: mine.status, note: mine.note, updated_at: mine.updated_at, lite: true } : null;
    return { me: safe, prompt: pl, product: ml, help, votes, favs: favs.map(f => f.product_id), achievements: ach, nominations, state: st, lite: true };
  }
  return { me: safe, prompt, product: mine, help, votes, favs: favs.map(f => f.product_id), achievements: ach, nominations, state: st };
}

H.me = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  await q('UPDATE participants SET last_seen=now() WHERE id=$1', [p.id]);
  return meData(p, !!req.query.lite);
};

H.update_me = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const d = req.body || {};
  const sets = [], vals = [];
  const add = (col, v) => { vals.push(v); sets.push(col + '=$' + vals.length); };
  if (d.step != null) add('step', s(d.step, 24));
  if (d.diag_status != null && ['none', 'pending', 'done'].includes(d.diag_status)) add('diag_status', d.diag_status);
  if (d.diag_level != null) add('diag_level', s(d.diag_level, 200));
  if (d.diag_consent != null) add('diag_consent', b(d.diag_consent));
  if (d.lang != null) add('lang', d.lang === 'ru' ? 'ru' : 'kk');
  if (d.format != null && ['online', 'offline'].includes(d.format)) add('format', d.format);
  if (d.topic != null) add('topic', s(d.topic, 200));
  if (d.consent_publish != null) add('consent_publish', b(d.consent_publish));
  if (d.manual_status !== undefined) add('manual_status', d.manual_status && MANUAL.includes(d.manual_status) ? d.manual_status : null);
  if (d.tech != null) {
    if (!TECH_IDS.includes(d.tech)) throw fail(400, 'Белгісіз іс-шара түрі');
    if (d.tech !== p.tech) { add('tech', d.tech); if (p.tech) add('tech_changes', p.tech_changes + 1); await log(p.id, 'tech', { from: p.tech, to: d.tech }); }
  }
  if (d.ai != null) {
    if (!C.AI_IDS.includes(d.ai)) throw fail(400, 'Белгісіз ЖИ');
    if (d.ai !== p.ai) { add('ai', d.ai); if (p.ai) add('ai_changes', p.ai_changes + 1); await log(p.id, 'ai', { to: d.ai }); }
  }
  if (d.external != null) {
    add('external', b(d.external)); if (b(d.external)) { sets.push('ext_at=now()'); sets.push('ext_count=ext_count+1'); await log(p.id, 'external', { ai: d.ai || p.ai }); }
  }
  if (d.diag_status === 'done' || d.diag_status === 'pending') await log(p.id, 'diag', { s: d.diag_status });
  if (sets.length) { vals.push(p.id); await q('UPDATE participants SET ' + sets.join(',') + ', last_seen=now() WHERE id=$' + vals.length, vals); }
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};

H.join_code = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  await q('DELETE FROM join_codes WHERE participant_id=$1 OR expires_at < now()', [p.id]);
  let code = '';
  for (let i = 0; i < 6; i++) { code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); if (!(await one('SELECT 1 x FROM join_codes WHERE code=$1', [code]))) break; }
  await q("INSERT INTO join_codes(code,participant_id,expires_at) VALUES ($1,$2, now() + interval '10 minutes')", [code, p.id]);
  return { code, ttl: 600 };
};
H.join = async (req) => {
  const ip = s(req.headers['x-forwarded-for'] || '', 60).split(',')[0] || 'x';
  if (await A.tooMany('join', ip, 8, 600)) throw fail(429, 'Тым көп әрекет. 10 минуттан кейін қайталаңыз');
  await A.note('join', ip);
  const code = s((req.body || {}).code, 20).toUpperCase().replace(/\s/g, '');
  const r = await one('SELECT * FROM join_codes WHERE code=$1 AND used=false AND expires_at > now()', [code]);
  if (!r) throw fail(400, 'Код жарамсыз немесе мерзімі өткен');
  await q('UPDATE join_codes SET used=true WHERE code=$1', [code]);
  const token = A.newToken();
  await q('INSERT INTO tokens(hash,participant_id,label) VALUES ($1,$2,$3)', [A.sha(token), r.participant_id, 'second']);
  await q("UPDATE participants SET device='both' WHERE id=$1", [r.participant_id]);
  await log(r.participant_id, 'join_device', null);
  return { token };
};

H.prompt_save = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const d = req.body || {};
  const tech = TECH_IDS.includes(d.tech) ? d.tech : p.tech;
  if (!tech) throw fail(400, 'Алдымен іс-шара түрін таңдаңыз');
  const text = s(d.text, 60000);
  const fin = b(d.final);
  const prev = await one('SELECT updated_at FROM prompts WHERE participant_id=$1 AND tech=$2', [p.id, tech]);
  if (prev && d.base && !d.force && new Date(prev.updated_at).getTime() > new Date(d.base).getTime() + 1000) {
    const cur = await one('SELECT params,original,final_text,is_final,updated_at FROM prompts WHERE participant_id=$1 AND tech=$2', [p.id, tech]);
    const e = fail(409, 'Басқа құрылғыда жаңарақ нұсқа бар'); e.extra = { conflict: true, prompt: cur }; throw e;
  }
  await q(`INSERT INTO prompts(participant_id,tech,params,original,final_text,is_final) VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (participant_id,tech) DO UPDATE SET params=COALESCE(EXCLUDED.params,prompts.params),
      original=CASE WHEN $7 THEN EXCLUDED.original ELSE COALESCE(NULLIF(prompts.original,''),EXCLUDED.original) END,
      final_text=CASE WHEN EXCLUDED.final_text<>'' THEN EXCLUDED.final_text ELSE prompts.final_text END,
      is_final=prompts.is_final OR EXCLUDED.is_final, updated_at=now()`,
    [p.id, tech, d.params && JSON.stringify(d.params).length < 150000 ? JSON.stringify(d.params) : null, s(d.original || (d.original === undefined ? text : ''), 60000), text, fin && text.length > 0, d.from === 'constructor' && !!d.original]);
  if (d.params && typeof d.params === 'object') {
    const ev2 = d.params.ev || {}, tl = Array.isArray(d.params.techs) ? d.params.techs.slice(0, 30).map(x => s(x, 60)).filter(Boolean) : null;
    if (ev2.topic) await q('UPDATE participants SET topic=$2 WHERE id=$1', [p.id, s(ev2.topic, 200)]);
    if (tl) await q('UPDATE prompts SET techs=$3 WHERE participant_id=$1 AND tech=$2', [p.id, tech, JSON.stringify(tl)]);
  }
  await log(p.id, fin ? 'prompt_final' : 'prompt_draft', { tech, len: text.length });
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};
H.prompt_get = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const tech = TECH_IDS.includes(req.query.tech) ? req.query.tech : p.tech;
  const r = tech ? await one('SELECT tech,params,original,final_text,is_final,updated_at FROM prompts WHERE participant_id=$1 AND tech=$2', [p.id, tech]) : null;
  return { prompt: r, me: { name: p.name, school: p.school, subject: p.subject, lang: p.lang, tech: p.tech } };
};

H.help = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const d = req.body || {};
  const reasons = ['constructor', 'prompt', 'refine', 'ai_login', 'limit', 'create', 'html_open', 'submit', 'other'];
  if (!reasons.includes(d.reason)) throw fail(400, 'Себебін таңдаңыз');
  await q("UPDATE help_requests SET status='cancelled', updated_at=now() WHERE participant_id=$1 AND status IN ('open','helping')", [p.id]);
  await q('INSERT INTO help_requests(participant_id,reason,detail,step,tech) VALUES ($1,$2,$3,$4,$5)', [p.id, d.reason, s(d.detail, 400), s(d.step, 24), p.tech]);
  await log(p.id, 'help', { reason: d.reason });
  return meData(p);
};
H.help_cancel = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  await q("UPDATE help_requests SET status='cancelled', updated_at=now() WHERE participant_id=$1 AND status IN ('open','helping')", [p.id]);
  return meData(p);
};

H.submit = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const d = req.body || {};
  const title = s(d.title, 150).trim();
  if (!title) throw fail(400, 'Ресурс атауын жазыңыз');
  if (!b(d.consent)) throw fail(400, 'Жариялауға келісім қажет');
  let url = s(d.url, 600).trim();
  if (url && !/^https?:\/\//i.test(url)) throw fail(400, 'Сілтеме http:// немесе https:// деп басталуы керек');
  const html = d.html ? String(d.html) : '';
  if (html.length > 1500000) throw fail(400, 'HTML файлы 1.5 МБ-тан үлкен');
  const readiness = ['ready', 'prototype', 'unfinished'].includes(d.readiness) ? d.readiness : 'ready';
  if (!url && !html && readiness !== 'unfinished') throw fail(400, 'Жұмыс сілтемесін немесе HTML файлын қосыңыз');
  const pt = await one('SELECT techs FROM prompts WHERE participant_id=$1 AND tech=$2', [p.id, p.tech || '']);
  let techs = Array.isArray(d.techs) ? d.techs.map(x => s(x, 40)).filter(Boolean).slice(0, 20) : null;
  if (!techs) { try { techs = JSON.parse((pt && pt.techs) || '[]'); } catch (e) { techs = []; } }
  const cover = d.cover ? String(d.cover) : '';
  if (cover && (cover.indexOf('data:image/') !== 0 || cover.length > 450000)) throw fail(400, 'Мұқаба суреті жарамсыз немесе тым үлкен');
  const prompt = s(d.prompt_text, 60000);
  const id = A.rid(8);
  const ex = await one('SELECT id FROM products WHERE participant_id=$1', [p.id]);
  if (ex) {
    await q(`UPDATE products SET title=$2,subject=$3,grade=$4,tech=$5,ai=$6,description=$7,format=$8,url=$9,html=$10,html_name=$11,cover=COALESCE($12,products.cover),prompt_text=$13,readiness=$14,techs=$15,consent=true,status=CASE WHEN products.status='hidden' THEN 'hidden' ELSE 'approved' END,note=NULL,updated_at=now() WHERE participant_id=$1`,
      [p.id, title, s(d.subject, 80), s(d.grade, 20), p.tech, p.ai, s(d.description, 600), d.format === 'offline' ? 'offline' : 'online', url || null, html || null, s(d.html_name, 120), cover || null, prompt, readiness, JSON.stringify(techs)]);
  } else {
    await q(`INSERT INTO products(id,participant_id,title,subject,grade,tech,ai,description,format,url,html,html_name,cover,prompt_text,consent,readiness,techs,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true,$15,$16,'approved')`,
      [id, p.id, title, s(d.subject, 80), s(d.grade, 20), p.tech, p.ai, s(d.description, 600), d.format === 'offline' ? 'offline' : 'online', url || null, html || null, s(d.html_name, 120), cover || null, prompt, readiness, JSON.stringify(techs)]);
  }
  await q('UPDATE participants SET consent_publish=true, external=false, manual_status=NULL WHERE id=$1', [p.id]);
  await log(p.id, 'submit', { title, readiness });
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};

H.cover = async (req, res) => {
  const r = await one("SELECT cover, status FROM products WHERE id=$1", [s(req.query.id, 20)]);
  const m = r && r.cover && /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(r.cover);
  if (!m || (r.status !== 'approved' && !A.isAdmin(req) && !(await A.participantFromReq(req)))) { res.statusCode = 404; res.end('Not found'); return null; }
  res.setHeader('Content-Type', m[1]); res.setHeader('Cache-Control', 'private, max-age=120'); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(Buffer.from(m[2], 'base64')); return null;
};
H.gallery = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p && !A.isAdmin(req)) throw fail(401, 'Сессия табылмады');
  const rows = await q(`SELECT ${PUBCOLS},pr.updated_at FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.status='approved' AND pr.consent ORDER BY pr.updated_at DESC`);
  return { items: rows.map(r => productPublic(r, false)) };
};
H.product = async (req) => {
  const id = s(req.query.id, 20);
  const r = await one(`SELECT ${PUBCOLS} FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.id=$1`, [id]);
  if (!r || (r.status !== 'approved' && !A.isAdmin(req))) throw fail(404, 'Жұмыс табылмады немесе әлі жарияланбаған');
  return { item: productPublic(r, true) };
};
// Страница приложения участника: изолируется через CSP sandbox (опак-origin) либо отдельным доменом APP_HOST
H.app = async (req, res) => {
  const id = s(req.query.id, 20);
  const r = await one('SELECT html,status,title FROM products WHERE id=$1', [id]);
  if (!r || !r.html || (r.status !== 'approved' && !A.isAdmin(req))) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('Жұмыс табылмады'); return null; }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const isolatedHost = process.env.APP_HOST && (req.headers.host || '') === process.env.APP_HOST;
  if (!isolatedHost) res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads allow-pointer-lock');
  res.end(r.html);
  return null;
};
H.download = async (req, res) => {
  const id = s(req.query.id, 20), kind = req.query.kind;
  const r = await one('SELECT pr.*, p.name FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.id=$1', [id]);
  if (!r || (r.status !== 'approved' && !A.isAdmin(req))) { res.statusCode = 404; res.end('Not found'); return null; }
  const base = (r.title || 'work').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 50) || 'work';
  if (kind === 'prompt') {
    if (!r.consent || !r.prompt_text) { res.statusCode = 404; res.end('Not found'); return null; }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(base + '_prompt.txt'));
    res.end(r.prompt_text); return null;
  }
  if (!r.html) { res.statusCode = 404; res.end('Not found'); return null; }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(base + '.html'));
  res.setHeader('Content-Security-Policy', 'sandbox');
  res.end(r.html); return null;
};
H.fav = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const id = s((req.body || {}).id, 20);
  const ex = await one('SELECT 1 x FROM favs WHERE participant_id=$1 AND product_id=$2', [p.id, id]);
  if (ex) await q('DELETE FROM favs WHERE participant_id=$1 AND product_id=$2', [p.id, id]);
  else await q("INSERT INTO favs SELECT $1, id FROM products WHERE id=$2 AND status='approved'", [p.id, id]);
  const f = await q('SELECT product_id FROM favs WHERE participant_id=$1', [p.id]);
  return { favs: f.map(x => x.product_id) };
};
H.my_favs = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const rows = await q(`SELECT ${PUBCOLS} FROM favs f JOIN products pr ON pr.id=f.product_id JOIN participants p ON p.id=pr.participant_id WHERE f.participant_id=$1 AND pr.status='approved'`, [p.id]);
  return { items: rows.map(r => productPublic(r, false)) };
};

H.vote = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const ev = await getEvent();
  if (ev.voting !== 'open') throw fail(400, 'Дауыс беру ашық емес');
  if (p.vote_locked) throw fail(400, 'Дауыс жіберіліп қойған');
  const d = req.body || {};
  const set = settingsOf(ev);
  if (!set.noms.some(n => n.id === d.nomination)) throw fail(400, 'Номинация табылмады');
  if (!d.product) { await q('DELETE FROM votes WHERE participant_id=$1 AND nomination=$2', [p.id, d.nomination]); return meData(p); }
  const pr = await one("SELECT id, participant_id FROM products WHERE id=$1 AND status='approved'", [d.product]);
  if (!pr) throw fail(400, 'Жұмыс табылмады');
  if (pr.participant_id === p.id) throw fail(400, 'Өз жұмысыңызға дауыс беруге болмайды');
  await q(`INSERT INTO votes(participant_id,nomination,product_id) VALUES ($1,$2,$3) ON CONFLICT (participant_id,nomination) DO UPDATE SET product_id=EXCLUDED.product_id, updated_at=now()`, [p.id, d.nomination, pr.id]);
  return meData(p);
};
H.vote_lock = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  const ev = await getEvent();
  if (ev.voting !== 'open') throw fail(400, 'Дауыс беру ашық емес');
  const has = await one('SELECT 1 x FROM votes WHERE participant_id=$1 LIMIT 1', [p.id]);
  const abstain = b((req.body || {}).abstain) || !has;
  if (abstain) await q('DELETE FROM votes WHERE participant_id=$1', [p.id]);
  await q('UPDATE participants SET vote_locked=true, vote_abstain=$2 WHERE id=$1', [p.id, abstain]);
  await log(p.id, abstain ? 'vote_abstain' : 'vote_lock', null);
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};
H.results = async () => { const ev = await getEvent(); if (!ev.results_shown) return { winners: null }; return { winners: await results(ev) }; };

H.word = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  if (p.words_done) throw fail(400, 'Сіз жауап берген екенсіз');
  const raw = (req.body || {}).words;
  const arr = (Array.isArray(raw) ? raw : String(raw || '').split(/[,;\n]+/)).map(x => s(x, 30).trim()).filter(Boolean).slice(0, 3);
  if (!arr.length) throw fail(400, '1–3 сөз жазыңыз');
  for (const w of arr) await q('INSERT INTO words(participant_id,word,norm) VALUES ($1,$2,$3)', [p.id, w, w.toLowerCase().replace(/\s+/g, ' ')]);
  await q('UPDATE participants SET words_done=true WHERE id=$1', [p.id]);
  await log(p.id, 'words', null);
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};
H.cloud = async () => {
  const rows = await q("SELECT norm w, count(*)::int c FROM words WHERE hidden=false GROUP BY norm ORDER BY c DESC, norm LIMIT 120");
  const ev = await getEvent();
  return { words: rows, frozen: ev.cloud_frozen };
};

H.feedback = async (req) => {
  const p = await A.participantFromReq(req);
  if (!p) throw fail(401, 'Сессия табылмады');
  if (p.feedback_done) throw fail(400, 'Пікір жіберілген');
  const d = req.body || {};
  const n5 = v => { v = parseInt(v, 10); return v >= 1 && v <= 5 ? v : null; };
  const techs = (Array.isArray(d.techs) ? d.techs : []).filter(t => TECH_IDS.includes(t));
  await q('INSERT INTO feedback(participant_id,useful,confident,techs,liked,suggestion) VALUES ($1,$2,$3,$4,$5,$6)',
    [b(d.anonymous) ? null : p.id, n5(d.useful), n5(d.confident), JSON.stringify(techs), s(d.liked, 600), s(d.suggestion, 1000)]);
  await q('UPDATE participants SET feedback_done=true WHERE id=$1', [p.id]);
  await log(p.id, 'feedback', null);
  return meData(await one('SELECT * FROM participants WHERE id=$1', [p.id]));
};

// ---------- админ ----------
H.admin_login = async (req, res) => {
  const ip = s(req.headers['x-forwarded-for'] || '', 60).split(',')[0] || 'x';
  if (await A.tooMany('admin', ip, 6, 600)) throw fail(429, 'Тым көп әрекет. Бірнеше минуттан кейін қайталаңыз');
  await A.note('admin', ip);
  if (!A.checkPassword((req.body || {}).password)) throw fail(401, 'Құпиясөз қате');
  res.setHeader('Set-Cookie', A.adminCookie());
  return { ok: true };
};
H.admin_logout = async (req, res) => { res.setHeader('Set-Cookie', A.clearCookie()); return { ok: true }; };
H.admin_check = async (req) => ({ admin: A.isAdmin(req) });

AD.a_dash = async () => {
  const ev = await getEvent();
  const st = await publicState(ev);
  const ps = await q(`SELECT p.id,p.n,p.name,p.school,p.subject,p.device,p.created_at,p.last_seen,p.step,p.diag_status,p.diag_level,p.diag_consent,p.tech,p.tech_changes,p.ai,p.ai_changes,p.format,p.topic,p.manual_status,p.external,p.vote_locked,p.words_done,p.feedback_done,
    EXISTS(SELECT 1 FROM prompts x WHERE x.participant_id=p.id AND x.tech=p.tech) prompt_draft,
    EXISTS(SELECT 1 FROM prompts x WHERE x.participant_id=p.id AND x.tech=p.tech AND x.is_final) prompt_final,
    (SELECT x.techs FROM prompts x WHERE x.participant_id=p.id AND x.tech=p.tech) p_techs,
    (SELECT (x.final_text IS NOT NULL AND x.original IS NOT NULL AND x.final_text<>x.original) FROM prompts x WHERE x.participant_id=p.id AND x.tech=p.tech) prompt_edited,
    (SELECT (x.params->'lc'->'ev'->>'topic') FROM prompts x WHERE x.participant_id=p.id AND x.tech=p.tech) lc_topic,
    pr.readiness product_readiness, pr.techs product_techs, p.vote_abstain, p.ext_count,
    pr.id product_id, pr.status product_status, pr.title product_title, pr.url product_url, (pr.html IS NOT NULL AND pr.html<>'') product_has_html,
    (SELECT count(*) FROM help_requests h WHERE h.participant_id=p.id AND h.status IN ('open','helping'))::int help_open
    FROM participants p LEFT JOIN products pr ON pr.participant_id=p.id ORDER BY p.n`);
  ps.forEach(p => { try { p.techs = JSON.parse(p.p_techs || p.product_techs || '[]'); } catch (e) { p.techs = []; } delete p.p_techs; delete p.product_techs; if (!p.topic && p.lc_topic) p.topic = p.lc_topic; p.ended = ev.stage === 'end'; const x = statusOf(p); p.status_auto = x.auto; p.status_manual = x.manual; p.presence = presence(p); p.stage_key = stepKey(p); });
  const help = await q(`SELECT h.id,h.reason,h.detail,h.step,h.tech,h.status,h.created_at,h.updated_at,p.id pid,p.name,p.school FROM help_requests h JOIN participants p ON p.id=h.participant_id WHERE h.status IN ('open','helping') ORDER BY h.created_at`);
  const helpDone = await q(`SELECT h.id,h.reason,h.detail,h.step,h.tech,h.status,h.created_at,h.updated_at,p.id pid,p.name,p.school FROM help_requests h JOIN participants p ON p.id=h.participant_id WHERE h.status='solved' ORDER BY h.updated_at DESC LIMIT 50`);
  const archives = await q('SELECT id,title,event_date,participants,works,created_at FROM archives ORDER BY id DESC');
  const prods = await q(`SELECT pr.id,pr.title,pr.subject,pr.grade,pr.tech,pr.ai,pr.format,pr.url,pr.readiness,pr.techs,(pr.html IS NOT NULL AND pr.html<>'') has_html,pr.status,pr.note,pr.consent,pr.shown,pr.updated_at,p.name author,p.school FROM products pr JOIN participants p ON p.id=pr.participant_id ORDER BY pr.updated_at DESC`);
  const tallies = await q(`SELECT nomination, product_id, count(*)::int n FROM votes GROUP BY 1,2 ORDER BY n DESC`);
  const words = await q('SELECT id, word, hidden FROM words ORDER BY id DESC LIMIT 400');
  const fb = await q(`SELECT f.useful,f.confident,f.techs,f.liked,f.suggestion,f.created_at,p.name FROM feedback f LEFT JOIN participants p ON p.id=f.participant_id ORDER BY f.id DESC`);
  const helpAll = await q('SELECT reason, count(*)::int n FROM help_requests GROUP BY reason ORDER BY n DESC');
  return { state: st, participants: ps, help, helpDone, archives, products: prods, tallies, words, feedback: fb, helpReasons: helpAll, winners: await results(ev) };
};
AD.a_participant = async (req) => {
  const id = s(req.query.id, 20);
  const p = await one('SELECT id,n,name,school,subject,device,created_at,last_seen,step,diag_status,diag_level,diag_consent,tech,ai,format,topic,external FROM participants WHERE id=$1', [id]);
  if (!p) throw fail(404, 'Табылмады');
  const prompts = await q('SELECT tech,params,original,final_text,is_final,techs,updated_at FROM prompts WHERE participant_id=$1', [id]);
  const pr = await one(`SELECT id,title,subject,grade,url,status,format,readiness,techs,ai,description,(html IS NOT NULL AND html<>'') has_html FROM products WHERE participant_id=$1`, [id]);
  const hs = await q('SELECT reason,detail,status,created_at FROM help_requests WHERE participant_id=$1 ORDER BY id DESC', [id]);
  const act = await q('SELECT type,data,at FROM activity WHERE participant_id=$1 ORDER BY id', [id]);
  return { p: Object.assign({}, p, { diag_level: p.diag_consent ? p.diag_level : null }), prompts, product: pr, help: hs, activity: act };
};
AD.a_stage = async (req) => {
  const d = req.body || {}; const ev = await getEvent();
  const set = settingsOf(ev);
  let stage = d.stage;
  if (d.dir) { const i = C.STAGES.indexOf(ev.stage); stage = C.STAGES[Math.max(0, Math.min(C.STAGES.length - 1, i + (d.dir === 'next' ? 1 : -1)))]; }
  if (!C.STAGES.includes(stage)) throw fail(400, 'Белгісіз кезең');
  const sec = d.sec != null ? parseInt(d.sec, 10) || 0 : (set.timings[stage] || 0);
  const screens = { register: 'qr', discovery: 'demo', choose: 'groups', prompt: 'stats', refine: 'stats', build: 'stats', submit: 'stats', showcase: 'gallery', present: 'gallery', vote: 'voting', result: 'nominations', resources: 'ustaz', reflection: 'cloud', feedback: 'cloud', end: 'thanks' };
  await q(`UPDATE event SET stage=$1, stage_started_at=now(), timer_sec=$2, timer_end=CASE WHEN $2>0 THEN now() + ($2 || ' seconds')::interval ELSE NULL END, timer_paused=NULL, board_screen=$3, board_ref=NULL WHERE id=1`, [stage, sec, d.keepBoard ? ev.board_screen : screens[stage]]);
  if (stage === 'vote' && ev.voting === 'closed' && d.openVoting) await q("UPDATE event SET voting='open' WHERE id=1");
  return publicState(await getEvent());
};
AD.a_timer = async (req) => {
  const d = req.body || {}; const ev = await getEvent();
  const total = d.which === 'total';
  const endC = total ? 'total_end' : 'timer_end', pauseC = total ? 'total_paused' : 'timer_paused';
  const left = ev[endC] ? Math.max(0, Math.round((new Date(ev[endC]).getTime() - Date.now()) / 1000)) : (ev[pauseC] != null ? ev[pauseC] : null);
  const setLeft = async (sec) => q(`UPDATE event SET ${endC}=now() + ($1 || ' seconds')::interval, ${pauseC}=NULL WHERE id=1`, [Math.max(1, Math.min(7200, sec))]);
  if (d.op === 'stop') await q(`UPDATE event SET ${endC}=NULL, ${pauseC}=NULL WHERE id=1`);
  else if (d.op === 'pause') { if (ev[endC]) await q(`UPDATE event SET ${endC}=NULL, ${pauseC}=$1 WHERE id=1`, [left]); }
  else if (d.op === 'resume') { if (ev[pauseC] != null) await setLeft(ev[pauseC]); }
  else if (d.op === 'add') {
    const delta = parseInt(d.sec, 10) || 60;
    if (ev[pauseC] != null && !ev[endC]) await q(`UPDATE event SET ${pauseC}=GREATEST(0, ${pauseC} + $1) WHERE id=1`, [delta]);
    else if (left != null) await setLeft(left + delta); else if (delta > 0) await setLeft(delta);
  } else {
    const def = total ? ((settingsOf(ev).totalMin || 40) * 60) : (ev.timer_sec || 60);
    await setLeft(parseInt(d.sec, 10) || def);
    if (!total) await q('UPDATE event SET timer_sec=$1 WHERE id=1', [parseInt(d.sec, 10) || def]);
  }
  return publicState(await getEvent());
};
AD.a_board = async (req) => {
  const d = req.body || {};
  const screens = ['welcome', 'title', 'qr', 'stats', 'demo', 'groups', 'gallery', 'work', 'workprompt', 'workfull', 'voting', 'nominations', 'ustaz', 'cloud', 'thanks', 'qrwork', 'week'];
  if (!screens.includes(d.screen)) throw fail(400, 'Белгісіз экран');
  const sec = parseInt(d.timer, 10) || 0;
  await q("UPDATE event SET board_screen=$1, board_ref=$2, board_timer_sec=$3, board_timer_end=CASE WHEN $3>0 THEN now() + ($3 || ' seconds')::interval ELSE NULL END WHERE id=1", [d.screen, d.ref ? s(d.ref, 20) : null, sec]);
  if (d.ref) await q('UPDATE products SET shown=true WHERE id=$1', [s(d.ref, 20)]);
  return publicState(await getEvent());
};
AD.a_random = async (req) => {
  const d = req.body || {}; const tech = TECH_IDS.includes(d.tech) ? d.tech : null;
  const pick = async () => one("SELECT id FROM products WHERE status='approved' AND consent AND shown=false AND ($1::text IS NULL OR tech=$1) ORDER BY random() LIMIT 1", [tech]);
  let r = await pick();
  if (!r) { await q("UPDATE products SET shown=false WHERE status='approved' AND ($1::text IS NULL OR tech=$1)", [tech]); r = await pick(); }
  if (!r) throw fail(404, 'Жарияланған жұмыс жоқ');
  const sec = parseInt(d.timer, 10) || 0;
  await q("UPDATE products SET shown=true WHERE id=$1", [r.id]);
  await q("UPDATE event SET board_screen='work', board_ref=$1, board_timer_sec=$2, board_timer_end=CASE WHEN $2>0 THEN now() + ($2 || ' seconds')::interval ELSE NULL END WHERE id=1", [r.id, sec]);
  return { id: r.id };
};
AD.a_seq = async (req) => {
  const d = req.body || {}; const ev = await getEvent();
  const list = await q("SELECT pr.id FROM products pr JOIN participants p ON p.id=pr.participant_id WHERE pr.status='approved' AND pr.consent ORDER BY p.n");
  if (!list.length) throw fail(404, 'Жарияланған жұмыс жоқ');
  let i = list.findIndex(x => x.id === ev.board_ref);
  i = i < 0 ? 0 : (i + (d.dir === 'prev' ? -1 : 1) + list.length) % list.length;
  const id = list[i].id, sec = parseInt(d.timer, 10) || 0;
  await q('UPDATE products SET shown=true WHERE id=$1', [id]);
  await q("UPDATE event SET board_screen='work', board_ref=$1, board_timer_sec=$2, board_timer_end=CASE WHEN $2>0 THEN now() + ($2 || ' seconds')::interval ELSE NULL END WHERE id=1", [id, sec]);
  return { id, index: i + 1, total: list.length };
};
AD.a_settings = async (req) => {
  const d = req.body || {}; const ev = await getEvent();
  const cur = ev.settings || {};
  const allow = ['title', 'org', 'school', 'date', 'seminar', 'time', 'topic', 'lessons', 'ustazSite', 'ustazBase', 'goal', 'noms', 'timings', 'totalMin', 'weekFeedback', 'author'];
  const next = Object.assign({}, cur);
  allow.forEach(k => { if (d[k] !== undefined) next[k] = d[k]; });
  if (next.ustazSite && !/^https?:\/\//.test(next.ustazSite)) throw fail(400, 'Ұстаз Промпт сілтемесі http(s):// деп басталуы керек');
  if (next.weekFeedback && !/^https:\/\//.test(next.weekFeedback)) throw fail(400, 'Апталық пікір сілтемесі https:// деп басталуы керек');
  if (next.noms) next.noms = next.noms.slice(0, 8).map((n, i) => ({ id: n.id || 'n' + (i + 1), name: s(n.name, 80) })).filter(n => n.name);
  if (Array.isArray(next.lessons) && next.lessons.some(x => x && x.title && !/^https?:\/\/|^\/[^\/]/.test(String(x.url || '')))) throw fail(400, 'Сабақ сілтемесі http(s):// деп басталуы керек');
  if (next.lessons) next.lessons = next.lessons.slice(0, 12).map(x => ({ title: s(x.title, 120), subject: s(x.subject, 60), grade: s(x.grade, 20), topic: s(x.topic, 160), desc: s(x.desc, 400), url: s(x.url, 600) })).filter(x => x.title && /^https?:\/\/|^\/[^\/]/.test(x.url));
  await q('UPDATE event SET settings=$1 WHERE id=1', [JSON.stringify(next)]);
  return publicState(await getEvent());
};
AD.a_help = async (req) => {
  const d = req.body || {};
  if (!['open', 'helping', 'solved'].includes(d.status)) throw fail(400, 'Қате статус');
  await q('UPDATE help_requests SET status=$1, updated_at=now() WHERE id=$2', [d.status, parseInt(d.id, 10)]);
  return { ok: true };
};
AD.a_product = async (req) => {
  const d = req.body || {};
  if (!['approved', 'revision', 'hidden', 'submitted'].includes(d.status)) throw fail(400, 'Қате статус');
  await q('UPDATE products SET status=$1, note=$2, updated_at=now() WHERE id=$3', [d.status, s(d.note, 300), s(d.id, 20)]);
  return { ok: true };
};
AD.a_voting = async (req) => {
  const d = req.body || {};
  if (d.voting) { if (!['open', 'closed'].includes(d.voting)) throw fail(400, 'Қате'); await q('UPDATE event SET voting=$1 WHERE id=1', [d.voting]); }
  if (d.results_shown != null) await q('UPDATE event SET results_shown=$1 WHERE id=1', [b(d.results_shown)]);
  return publicState(await getEvent());
};
AD.a_word = async (req) => { const d = req.body || {}; await q('UPDATE words SET hidden=$1 WHERE id=$2', [b(d.hidden), parseInt(d.id, 10)]); return { ok: true }; };
AD.a_cloud = async (req) => { await q('UPDATE event SET cloud_frozen=$1 WHERE id=1', [b((req.body || {}).frozen)]); return publicState(await getEvent()); };
AD.a_close = async (req) => { await q('UPDATE event SET closed=$1 WHERE id=1', [b((req.body || {}).closed)]); return publicState(await getEvent()); };
AD.a_delete_participant = async (req) => { await q('DELETE FROM participants WHERE id=$1', [s((req.body || {}).id, 20)]); return { ok: true }; };
async function clearEventData() {
  await q('DELETE FROM participants');
  await q('DELETE FROM words'); await q('DELETE FROM feedback'); await q('DELETE FROM attempts');
  await q("UPDATE event SET stage='register', stage_started_at=now(), timer_end=NULL, timer_paused=NULL, total_end=NULL, total_paused=NULL, board_screen='welcome', board_ref=NULL, voting='closed', results_shown=false, cloud_frozen=false, closed=false WHERE id=1");
}
AD.a_archive = async (req) => {
  const d = req.body || {};
  if (d.confirm !== 'ARCHIVE') throw fail(400, 'ARCHIVE деп жазыңыз');
  const ev = await getEvent(); const set = settingsOf(ev);
  const data = {
    settings: set, archived_at: new Date().toISOString(), winners: await results(ev),
    participants: await q('SELECT n,name,school,subject,device,created_at,tech,ai,topic,vote_locked,vote_abstain,words_done,feedback_done FROM participants ORDER BY n'),
    prompts: await q('SELECT p.name,pp.tech,pp.params,pp.original,pp.final_text,pp.is_final,pp.techs,pp.updated_at FROM prompts pp JOIN participants p ON p.id=pp.participant_id'),
    products: await q('SELECT pr.id,p.name author,p.school,pr.title,pr.subject,pr.grade,pr.tech,pr.ai,pr.description,pr.url,pr.html,pr.html_name,pr.prompt_text,pr.status,pr.readiness,pr.techs,pr.created_at FROM products pr JOIN participants p ON p.id=pr.participant_id'),
    votes: await q('SELECT v.nomination, pr.title, count(*)::int n FROM votes v JOIN products pr ON pr.id=v.product_id GROUP BY 1,2'),
    help: await q('SELECT p.name,h.reason,h.detail,h.step,h.status,h.created_at FROM help_requests h JOIN participants p ON p.id=h.participant_id'),
    feedback: await q('SELECT useful,suggestion,created_at FROM feedback'),
    words: await q('SELECT word,hidden,created_at FROM words'),
    activity: await q('SELECT p.name,a.type,a.data,a.at FROM activity a JOIN participants p ON p.id=a.participant_id ORDER BY a.id')
  };
  const r = await one('INSERT INTO archives(title,event_date,participants,works,data) VALUES ($1,$2,$3,$4,$5) RETURNING id', [set.topic || set.title || '', set.date || '', data.participants.length, data.products.filter(x => x.status === 'approved').length, JSON.stringify(data)]);
  await clearEventData();
  await q('UPDATE event SET event_no=event_no+1 WHERE id=1');
  const next = Object.assign({}, ev.settings || {});
  ['topic', 'date', 'time', 'goal'].forEach(k => { if (d[k] !== undefined) next[k] = s(d[k], 300); });
  await q('UPDATE event SET settings=$1 WHERE id=1', [JSON.stringify(next)]);
  return { ok: true, archive_id: r.id };
};
AD.a_archive_get = async (req, res) => {
  const r = await one('SELECT id,title,event_date,data,created_at FROM archives WHERE id=$1', [parseInt(req.query.id, 10)]);
  if (!r) throw fail(404, 'Табылмады');
  res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=masterclass-archive-' + r.id + '.json');
  res.end(JSON.stringify(r, null, 1)); return null;
};
AD.a_reset = async (req) => {
  if ((req.body || {}).confirm !== 'RESET') throw fail(400, 'RESET деп жазыңыз');
  await clearEventData();
  return { ok: true };
};
const csv = (rows) => {
  if (!rows.length) return '﻿';
  const keys = Object.keys(rows[0]);
  const esc = v => { if (v == null) return ''; if (typeof v === 'object') v = v instanceof Date ? v.toISOString() : JSON.stringify(v); v = String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '﻿' + [keys.join(',')].concat(rows.map(r => keys.map(k => esc(r[k])).join(','))).join('\r\n');
};
AD.a_export = async (req, res) => {
  const kind = req.query.kind; let rows;
  const fmtN = id => { const t = C.TECHS.find(x => x.id === id); return t ? t.name : (id || ''); };
  const tj = v => { try { return JSON.parse(v || '[]').join('; '); } catch (e) { return ''; } };
  if (kind === 'participants') rows = (await q(`SELECT p.n,p.name,p.school,p.subject,p.device,p.created_at,p.last_seen,p.tech,p.topic,pp.techs,pp.is_final,p.ai,pr.title,pr.status,pr.readiness,pr.url,p.vote_locked,p.vote_abstain,p.words_done,p.feedback_done FROM participants p LEFT JOIN prompts pp ON pp.participant_id=p.id AND pp.tech=p.tech LEFT JOIN products pr ON pr.participant_id=p.id ORDER BY p.n`))
    .map(r => ({ '№': r.n, 'Аты-жөні': r.name, 'Ұйым': r.school, 'Пән': r.subject, 'Құрылғы': r.device, 'Тіркелді': r.created_at, 'Соңғы белсенділік': r.last_seen, 'Іс-шара түрі': fmtN(r.tech), 'Тақырып': r.topic, 'Технологиялар': tj(r.techs), 'Промпт': r.is_final ? 'дайын' : (r.is_final === false ? 'черновик' : ''), 'ЖИ құралы': r.ai, 'Жұмыс': r.title, 'Жұмыс күйі': r.status, 'Дайындығы': r.readiness, 'Сілтеме': r.url, 'Дауыс': r.vote_abstain ? 'қалыс' : (r.vote_locked ? 'берді' : ''), 'Ойлар бұлты': r.words_done ? 'иә' : '', 'Кері байланыс': r.feedback_done ? 'иә' : '' }));
  else if (kind === 'products') rows = (await q(`SELECT p.name,p.school,pr.title,pr.subject,pr.grade,pr.tech,pr.techs,pr.ai,pr.format,pr.url,pr.status,pr.readiness,pr.prompt_text,pr.created_at,(SELECT count(*) FROM votes v WHERE v.product_id=pr.id)::int votes FROM products pr JOIN participants p ON p.id=pr.participant_id ORDER BY pr.created_at`))
    .map(r => ({ 'Автор': r.name, 'Ұйым': r.school, 'Атауы': r.title, 'Пән': r.subject, 'Сынып': r.grade, 'Іс-шара түрі': fmtN(r.tech), 'Технологиялар': tj(r.techs), 'ЖИ': r.ai, 'Сілтеме': r.url || (r.status === 'approved' ? '/p/' : ''), 'Күйі': r.status, 'Дайындығы': r.readiness, 'Дауыстар': r.votes, 'Промпт': r.prompt_text, 'Жіберілді': r.created_at }));
  else if (kind === 'prompts') rows = (await q(`SELECT p.name,p.school,pp.tech,pp.techs,pp.is_final,pp.original,pp.final_text,pp.updated_at FROM prompts pp JOIN participants p ON p.id=pp.participant_id ORDER BY p.n`))
    .map(r => ({ 'Аты-жөні': r.name, 'Ұйым': r.school, 'Іс-шара түрі': fmtN(r.tech), 'Технологиялар': tj(r.techs), 'Күйі': r.is_final ? 'дайын' : 'черновик', 'Бастапқы промпт': r.original, 'Соңғы промпт': r.final_text, 'Жаңартылды': r.updated_at }));
  else if (kind === 'feedback') rows = await q(`SELECT f.created_at,f.useful,f.suggestion FROM feedback f ORDER BY f.id`);
  else if (kind === 'words') rows = await q('SELECT word,norm,hidden,created_at FROM words ORDER BY id');
  else if (kind === 'votes') rows = await q(`SELECT v.nomination, pr.title, p.name author, count(*)::int votes FROM votes v JOIN products pr ON pr.id=v.product_id JOIN participants p ON p.id=pr.participant_id GROUP BY 1,2,3 ORDER BY 1,4 DESC`);
  else if (kind === 'help') rows = await q(`SELECT h.created_at,p.name,h.reason,h.detail,h.step,h.tech,h.status,h.updated_at FROM help_requests h JOIN participants p ON p.id=h.participant_id ORDER BY h.id`);
  else throw fail(400, 'Белгісіз түр');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename=digital-lab-' + kind + '.csv');
  res.end(csv(rows)); return null;
};

// ---------- диспетчер ----------
module.exports = async (req, res) => {
  const action = req.query.action;
  try {
    if (action === 'health') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ ok: true, db: !!(process.env.DATABASE_URL || process.env.LOCAL_PGLITE), admin: !!process.env.ADMIN_PASSWORD, secret: !!process.env.SESSION_SECRET })); }
    await ensure();
    let fn = H[action];
    if (!fn && AD[action]) {
      const HOST_OK = ['a_stage', 'a_timer', 'a_board', 'a_seq', 'a_random', 'a_voting', 'a_cloud'];
      if (!A.isAdmin(req) && !HOST_OK.includes(action)) throw fail(401, 'Рұқсат жоқ');
      fn = AD[action];
    }
    if (!fn) throw fail(404, 'Белгісіз әрекет');
    if (req.method === 'POST' && typeof req.body === 'string') { try { req.body = JSON.parse(req.body); } catch (e) { req.body = {}; } }
    const out = await fn(req, res);
    if (out === null || res.writableEnded) return;
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(out));
  } catch (e) {
    if (res.writableEnded) return;
    const code = e.code && typeof e.code === 'number' ? e.code : 500;
    if (code === 500) console.error('API error', action, e);
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(Object.assign({ error: code === 500 ? 'Сервер қатесі: ' + (process.env.DEBUG_ERRORS ? e.message : 'қайталап көріңіз') : e.message }, code !== 500 && e.extra ? e.extra : {})));
  }
};
