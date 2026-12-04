/* Vibe Coding × Ұстаз Промпт — «Masterclass Mode».
   Включается ТОЛЬКО при ?mode=masterclass (маршрут ustaz/?mode=masterclass&profile=<id>&ui=kk|ru&subject=<предмет>).
   Обычный сайт «Ұстаз Промпт» без этого параметра не меняется. Профиль и открытие конструктора выполняет
   сам конструктор (параметры profile/subject/lang/ui); здесь — только мост с платформой:
   скрытие каталога, подстановка данных автора, сохранение на сервер, синхронизация, кнопки возврата. */
(function () {
  var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  if (q.get('mode') !== 'masterclass') return;
  var PID = q.get('profile') || '';
  var token = null; try { token = localStorage.getItem('dl_token'); } catch (e) {}
  var LL = function (kk, ru) { return UI === 'ru' ? ru : kk; };
  var me = null, lastSig = '', baseAt = null, status = 'saved', loaded = false, finalSaved = false, saving = false;

  var css = document.createElement('style');
  css.textContent = '.nav,#footLine,#copyLine,.lc-banner,[data-la="lib"],[data-lc-go]{display:none!important}#brandBtn{pointer-events:none}' +
    '#mcbar{position:sticky;top:0;z-index:50;background:#fff;border-bottom:1px solid #E2E8F0;padding:8px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-family:system-ui,Arial,sans-serif;font-size:14px;color:#0F172A}' +
    '#mcbar b{font-size:15px}#mcbar .pill{background:#EAF2FF;color:#1D4ED8;border-radius:99px;padding:3px 10px;font-weight:600;font-size:12.5px}#mcst{font-size:12.5px;color:#64748B}' +
    '#mcbar button,#mcbot button{font:inherit;border-radius:8px;border:1px solid #2563EB;background:#fff;color:#1D4ED8;padding:8px 12px;cursor:pointer;min-height:40px}' +
    '#mcbot{position:fixed;left:0;right:0;bottom:0;z-index:50;background:rgba(255,255,255,.97);border-top:1px solid #E2E8F0;padding:10px 12px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;font-family:system-ui,Arial,sans-serif}' +
    '#mcbot button.pri{background:#2563EB;color:#fff;border-color:#2563EB;font-weight:700}#mcbot button[disabled]{opacity:.5;cursor:not-allowed}body{padding-bottom:84px}' +
    '#mcmsg{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#0F172A;color:#fff;border-radius:8px;padding:10px 16px;z-index:60;display:none;max-width:90%;font-family:system-ui,Arial,sans-serif}' +
    '#mcgate{position:fixed;inset:0;background:#F5F9FF;z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,Arial,sans-serif;text-align:center;color:#0F172A}#mcgate a{display:inline-block;margin-top:14px;background:#2563EB;color:#fff;border-radius:8px;padding:12px 18px;text-decoration:none}';
  document.head.appendChild(css);

  function msg(t, ms) { var d = document.getElementById('mcmsg'); if (!d) { d = document.createElement('div'); d.id = 'mcmsg'; document.body.appendChild(d); } d.textContent = t; d.style.display = 'block'; clearTimeout(msg._t); msg._t = setTimeout(function () { d.style.display = 'none'; }, ms || 3000); }
  function api(path, body) {
    return fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-token': token || '' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || r.status); e.status = r.status; e.data = j; throw e; } return j; }); });
  }
  function setStatus(s) {
    status = s; var el = document.getElementById('mcst'); if (!el) return;
    el.textContent = { saved: LL('Сақталды', 'Сохранено'), saving: LL('Сақталуда…', 'Сохраняется…'), offline: LL('Интернет байланысы жоқ', 'Нет интернета'), retry: LL('Қайта қосылуда…', 'Переподключение…') }[s] || '';
  }
  function queue(action, body) { try { var qq = JSON.parse(localStorage.getItem('dl_queue') || '[]'); qq = qq.filter(function (x) { return x.action !== action; }); qq.push({ action: action, body: body, at: Date.now() }); localStorage.setItem('dl_queue', JSON.stringify(qq)); } catch (e) {} }

  if (!token) {
    var g = document.createElement('div'); g.id = 'mcgate';
    g.innerHTML = '<div><h2>' + LL('Алдымен платформада тіркеліңіз', 'Сначала зарегистрируйтесь на платформе') + '</h2><p>' + LL('Сессия табылмады.', 'Сессия не найдена.') + '</p><a href="/">' + LL('Платформаға өту', 'Перейти на платформу') + '</a></div>';
    document.body.appendChild(g); return;
  }

  var LCs = function () { return window.USTAZ_LC && window.USTAZ_LC.state(); };
  function techs() {
    var out = [], L0 = LCs(); if (!L0) return out;
    var M = null; try { M = MECH; } catch (e) {}
    (L0.stages || []).forEach(function (s) { (s.mech || []).forEach(function (m) { var n = M && M[m] && M[m].t ? M[m].t[1] : m; if (out.indexOf(n) < 0) out.push(n); }); });
    return out;
  }
  function snapshot() {
    var L0 = LCs(); if (!L0) return null;
    var c = JSON.parse(JSON.stringify(L0)); delete c._pick; delete c._back; delete c._open;
    return c;
  }
  function body(final) {
    var L0 = LCs(); var txt = L0.prompt || '';
    var gen = txt; try { gen = window.USTAZ_LC.build() || txt; } catch (e) {}
    return { tech: PID, params: { _mc: 2, lc: snapshot(), techs: techs(), ev: { topic: L0.ev && L0.ev.topic, subject: L0.ev && L0.ev.subject, grade: L0.ev && L0.ev.grade } }, text: txt, original: gen, from: 'constructor', final: !!final, base: baseAt };
  }
  function send(b, force) {
    if (force) b.force = true;
    setStatus('saving');
    return api('prompt_save', b).then(function (d) {
      baseAt = (d.prompt && d.prompt.updated_at) || new Date().toISOString(); setStatus('saved'); return d;
    }).catch(function (e) {
      if (e.status === 409 && e.data && e.data.prompt) {
        if (confirm(LL('Басқа құрылғыда жаңарақ нұсқа бар. Соны жүктеу керек пе? («Бас тарту» — осы құрылғыдағы нұсқаны сақтау)', 'На другом устройстве есть более новая версия. Загрузить её? («Отмена» — сохранить версию этого устройства)'))) { applyServer(e.data.prompt); setStatus('saved'); baseAt = e.data.prompt.updated_at; return null; }
        return send(b, true);
      }
      if (!e.status) { setStatus('offline'); queue('prompt_save', b); return null; }
      if (e.status === 401) { try { localStorage.removeItem('dl_token'); } catch (x) {} location.reload(); return null; }
      msg(e.message); setStatus('retry'); return null;
    });
  }
  function saveDraft() {
    if (!loaded || saving || !LCs() || !LCs().profile) return;
    var sg = JSON.stringify(snapshot()) + '|' + (LCs().prompt || ''); if (sg === lastSig) return;
    var b = body(false); b.final = false; lastSig = sg; send(b);
  }
  function applyServer(p) {
    var st = p.params && p.params.lc; if (!st) return;
    var cur = LCs(), keep = { masterclass: true }; if (cur && cur._back) keep._back = cur._back;
    window.USTAZ_LC.set(Object.assign({}, st, keep));
    var L1 = LCs(); if (p.final_text && p.final_text !== L1.prompt) { L1.prompt = p.final_text; L1.edited = true; }
    lastSig = JSON.stringify(snapshot()) + '|' + (L1.prompt || '');
    var b = document.getElementById('navLC'); if (b) b.click();
  }
  function goPlatform(screen) { location.href = '/#/' + screen; }
  function copyPrompt() {
    var L0 = LCs(); var t = L0 && L0.prompt; if (!t) { msg(LL('Алдымен промпт жасаңыз', 'Сначала сформируйте промпт')); return; }
    var ok = function () { msg(LL('Промпт көшірілді', 'Промпт скопирован')); };
    try { navigator.clipboard.writeText(t).then(ok, function () { msg(LL('Промптты белгілеп, қолмен көшіріңіз', 'Выделите промпт и скопируйте вручную')); }); } catch (e) { msg(LL('Промптты белгілеп, қолмен көшіріңіз', 'Выделите промпт и скопируйте вручную')); }
  }
  function saveFinal() {
    var L0 = LCs(); if (!L0 || !L0.profile) return;
    if (!L0.prompt) { L0.prompt = window.USTAZ_LC.build(); L0.edited = false; window.USTAZ_LC.set(snapshot()); }
    saving = true;
    var b = body(true); lastSig = '';
    send(b).then(function (d) { saving = false; if (d !== null || status === 'offline') { finalSaved = true; goPlatform('workshop'); } });
  }

  function buildBars() {
    var bar = document.createElement('div'); bar.id = 'mcbar';
    bar.innerHTML = '<b id="mcname"></b><span class="pill">' + LL('Шеберлік сабағы', 'Мастер-класс') + '</span><span id="mcst"></span><span style="flex:1"></span>' +
      '<button id="mcchg">' + LL('Іс-шара түрін өзгерту', 'Изменить формат') + '</button><button id="mcback">' + LL('Шеберлік сабағына оралу', 'Вернуться на мастер-класс') + '</button>';
    var wrap = document.querySelector('.wrap'); wrap.parentNode.insertBefore(bar, wrap);
    var bot = document.createElement('div'); bot.id = 'mcbot';
    bot.innerHTML = '<button id="mccopy">' + LL('Промптты көшіру', 'Скопировать промпт') + '</button><button class="pri" id="mcsave">' + LL('Промптты сақтау және жалғастыру', 'Сохранить промпт и продолжить') + '</button>';
    document.body.appendChild(bot);
    document.getElementById('mcchg').onclick = function () { saveDraft(); goPlatform('choose'); };
    document.getElementById('mcback').onclick = function () { saveDraft(); location.href = '/'; };
    document.getElementById('mccopy').onclick = copyPrompt;
    document.getElementById('mcsave').onclick = saveFinal;
    setStatus('saved');
  }

  function init() {
    if (!window.USTAZ_LC || !PID) { document.body.insertAdjacentHTML('afterbegin', '<div style="padding:20px;font-family:sans-serif">' + LL('Профиль көрсетілмеген', 'Профиль не указан') + ' — <a href="/#/choose">←</a></div>'); return; }
    // только универсальный конструктор: экран может быть только 'lc'
    var _render = render; render = function () { S.view = 'lc'; _render(); };
    buildBars();
    var L0 = LCs();
    L0.masterclass = true; if (L0.mode !== 'pro') L0.mode = 'quick';
    api('prompt_get?tech=' + encodeURIComponent(PID)).then(function (d) {
      me = d.me; var n = document.getElementById('mcname'); if (n) n.textContent = me.name;
      var cur = LCs();
      // данные автора из регистрации (только пустые поля)
      cur.author = cur.author || {}; if (!cur.author.fio) cur.author.fio = me.name || ''; if (!cur.author.org) cur.author.org = me.school || ''; if (!cur.author.subj) cur.author.subj = me.subject || '';
      var srv = d.prompt;
      if (srv && srv.params && srv.params.lc) {
        var localHas = cur.profile === PID && cur.ev && (cur.ev.topic || cur.ev.goal);
        var local = localStorage.getItem('mc_base_' + PID);
        if (!localHas || !local || new Date(srv.updated_at) > new Date(local)) {
          if (localHas && local && new Date(srv.updated_at) > new Date(local) && !confirm(LL('Басқа құрылғыда жаңарақ нұсқа бар. Жүктеу керек пе?', 'На другом устройстве есть более новая версия. Загрузить её?'))) { baseAt = local; }
          else { applyServer(srv); baseAt = srv.updated_at; }
        } else baseAt = srv.updated_at;
        try { localStorage.setItem('mc_base_' + PID, baseAt); } catch (e) {}
      } else if (srv && srv.final_text && !cur.prompt) { cur.prompt = srv.final_text; cur.edited = true; baseAt = srv.updated_at; }
      cur.masterclass = true; window.USTAZ_LC.set(snapshot());
      var b = document.getElementById('navLC'); if (b) b.click();
      lastSig = JSON.stringify(snapshot()) + '|' + (LCs().prompt || ''); loaded = true;
    }).catch(function (e) {
      if (e.status === 401) { try { localStorage.removeItem('dl_token'); } catch (x) {} location.reload(); return; }
      loaded = true; setStatus('offline');
    });
    setInterval(function () { saveDraft(); try { if (baseAt) localStorage.setItem('mc_base_' + PID, baseAt); } catch (e) {} }, 5000);
    window.addEventListener('pagehide', saveDraft);
    window.addEventListener('online', function () { setStatus('retry'); saveDraft(); });
    window.addEventListener('offline', function () { setStatus('offline'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 0); }); else setTimeout(init, 0);
})();
