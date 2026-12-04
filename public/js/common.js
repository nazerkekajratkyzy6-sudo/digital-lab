/* Digital Lab — общие функции: API, язык, данные технологий, QR. Совместимо со старыми браузерами (без ?. и ??). */
(function () {
  var DL = window.DL = {};
  var LS = window.localStorage;
  function lsGet(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { LS.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { LS.removeItem(k); } catch (e) {} }
  DL.lsGet = lsGet; DL.lsSet = lsSet; DL.lsDel = lsDel;

  DL.lang = lsGet('dl_lang') === 'ru' ? 'ru' : 'kk';
  DL.setLang = function (l) { DL.lang = l; lsSet('dl_lang', l); lsSet('ustaz_ui', l); };
  DL.L = function (kk, ru) { return DL.lang === 'ru' ? ru : kk; };
  DL.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  DL.token = function () { return lsGet('dl_token'); };

  /* ---------- API + очередь повторной отправки ---------- */
  DL.online = true;
  var listeners = [];
  DL.onNet = function (f) { listeners.push(f); };
  function setOnline(v) { if (DL.online !== v) { DL.online = v; listeners.forEach(function (f) { f(v); }); } }

  DL.api = function (action, opts) {
    opts = opts || {};
    var url = '/api/' + action;
    if (opts.query) { var qs = []; for (var k in opts.query) qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(opts.query[k])); url += '?' + qs.join('&'); }
    var h = { 'Content-Type': 'application/json' };
    var tk = opts.token || DL.token(); if (tk) h['x-token'] = tk;
    return fetch(url, { method: opts.body ? 'POST' : 'GET', headers: h, credentials: 'same-origin', body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) {
        setOnline(true);
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          if (!r.ok) { var e = new Error((j && j.error) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
          return j;
        });
      }, function (err) { setOnline(false); var e = new Error('NET'); e.net = true; throw e; });
  };
  // POST с очередью: при обрыве сети запрос сохраняется и отправляется позже
  var QK = 'dl_queue';
  function qGet() { try { return JSON.parse(lsGet(QK) || '[]'); } catch (e) { return []; } }
  DL.pending = function () { return qGet().length; };
  DL.post = function (action, body) {
    return DL.api(action, { body: body }).catch(function (e) {
      if (e.net) { var q = qGet(); q = q.filter(function (x) { return !(x.action === action && (action === 'prompt_save' || action === 'submit')); }); q.push({ action: action, body: body, at: Date.now() }); lsSet(QK, JSON.stringify(q)); e.queued = true; }
      throw e;
    });
  };
  DL.flush = function () {
    var q = qGet(); if (!q.length || !DL.token()) return Promise.resolve(false);
    var item = q[0];
    return DL.api(item.action, { body: item.body }).then(function () {
      var cur = qGet(); cur.shift(); lsSet(QK, JSON.stringify(cur)); return true;
    }, function (e) { if (!e.net) { var c = qGet(); c.shift(); lsSet(QK, JSON.stringify(c)); } return false; });
  };
  setInterval(function () { if (DL.pending()) DL.flush().then(function (done) { if (done) listeners.forEach(function (f) { f(DL.online, true); }); }); }, 5000);

  /* ---------- 12 форматов (id = PROFILES[].id в ustaz/index.html) ---------- */
  var FM = [
    ['daily', 'Күнделікті сабақ', 'Повседневный урок', 'Полноценный интерактивный предметный урок для повседневной практики.', 'Полноценный интерактивный предметный урок для повседневной практики.'],
    ['open', 'Ашық сабақ', 'Открытый урок', 'Методикалық ойластырылған ашық сабақ: интерактивті тапсырмалар, ойын элементтері, бағалау және рефлексия.', 'Методически продуманный открытый урок: интерактивные задания, игровые элементы, оценивание и рефлексия.'],
    ['classhour', 'Сынып сағаты', 'Классный час', 'Тәрбиелік мақсаты бар интерактивті сынып сағаты: талқылау, өмірлік жағдаяттар, рефлексия.', 'Интерактивный классный час с воспитательной целью: обсуждение, жизненные ситуации, рефлексия.'],
    ['tarbie', 'Тәрбиелік іс-шара', 'Воспитательное мероприятие', 'Ұлттық және жалпыадамзаттық құндылықтарға, командалық іс-әрекетке негізделген іс-шара.', 'Мероприятие на национальных и общечеловеческих ценностях, командной деятельности и интерактивных заданиях.'],
    ['extra', 'Сыныптан тыс іс-шара', 'Внеклассное мероприятие', 'Танымдық, шығармашылық және ойын тапсырмалары бар сыныптан тыс іс-шара.', 'Внеклассное мероприятие с познавательными, творческими и игровыми заданиями.'],
    ['contest', 'Зияткерлік сайыс', 'Интеллектуальное соревнование', 'Командалар, раундтар, тапсырмалар, таймер және нәтиже есебі бар сайыс.', 'Соревнование с командами, раундами, заданиями, таймером и подсчётом результатов.'],
    ['master', 'Шеберлік сабағы', 'Мастер-класс', 'Көрсету, практика, өнім жасау және кері байланысы бар интерактивті шеберлік сабағы.', 'Интерактивный мастер-класс с демонстрацией, практикой, созданием продукта и обратной связью.'],
    ['seminar', 'Семинар немесе тренинг', 'Семинар или тренинг', 'Ақпараттық блоктар, практикалық тапсырмалар және талқылауы бар семинар не тренинг.', 'Семинар или тренинг с информационными блоками, практическими заданиями и обсуждением.'],
    ['week', 'Пән апталығы', 'Предметная неделя', 'Пән апталығына арналған ресурс: бағдарлама, тапсырмалар, байқаулар, іс-шаралар.', 'Ресурс для предметной недели: программа, задания, конкурсы и мероприятия.'],
    ['parents', 'Ата-аналар жиналысы', 'Родительское собрание', 'Ақпараттық блоктар, талқылау және кері байланысы бар интерактивті жиналыс.', 'Интерактивное собрание с информационными блоками, обсуждением и обратной связью.'],
    ['project', 'Білім беру жобасы', 'Образовательный проект', 'Зерттеу кезеңдері, практикалық тапсырмалар және нәтижені ұсынуы бар жоба.', 'Образовательный проект с исследовательскими этапами, практикой и представлением результатов.'],
    ['other', 'Өзге іс-шара', 'Другой формат', 'Басқа білім беру форматы — педагог өзі анықтайды.', 'Другой образовательный формат, который педагог определяет сам.']
  ];
  DL.TECHS = FM.map(function (x, i) { return { id: x[0], no: (i < 9 ? '0' : '') + (i + 1), name: x[1], nameRu: x[2], sub: [x[1], x[2]], d: [x[3], x[4]], use: [x[3], x[4]], c1: '#2563EB', c2: '#EAF2FF', icon: (i < 9 ? '0' : '') + (i + 1) }; });
  DL.FORMATS = DL.TECHS;
  DL.tech = function (id) { for (var i = 0; i < DL.TECHS.length; i++) if (DL.TECHS[i].id === id) return DL.TECHS[i]; return null; };
  DL.techName = function (id, lang) { var t = DL.tech(id); return t ? ((lang || DL.lang) === 'ru' ? t.nameRu : t.name) : '—'; };

  /* ---------- ЖИ-сервисы (условия бесплатных тарифов меняются — проверять по официальным сайтам) ---------- */
  DL.AI = [
    { id: 'gemini_canvas', name: 'Gemini', sub: ['Canvas режимінде интерактивті бет жасайды', 'Создаёт интерактивную страницу в режиме Canvas'], plus: ['Google аккаунтымен кіру, нәтиже бірден көрінеді', 'Вход через Google, результат виден сразу'], url: 'https://gemini.google.com/', reg: ['Google аккаунты', 'Аккаунт Google'], free: ['Тегін нұсқасы бар, шектеулі', 'Есть бесплатный доступ с лимитами'],
      how: ['Gemini-де Canvas құралын таңдап, промптты қойыңыз; нәтиже оң жақта көрінеді. Код қойындысынан HTML кодты алуға болады.', 'В Gemini выберите инструмент Canvas, вставьте промпт; результат появится рядом. HTML-код можно взять на вкладке кода.'] },
    { id: 'ai_studio', name: 'Google AI Studio', sub: ['Қосымша жасау режимі (Build)', 'Режим создания приложений (Build)'], plus: ['Жобаны іске қосып, кодты алуға болады', 'Можно запустить проект и взять код'], url: 'https://aistudio.google.com/', reg: ['Google аккаунты', 'Аккаунт Google'], free: ['Тегін шектеулі қолжетімділік бар', 'Есть бесплатный доступ с лимитами'],
      how: ['Қосымша жасау режимінде промптты қойыңыз; нәтижені іске қосып, кодты көшіріңіз.', 'В режиме создания приложений вставьте промпт; запустите результат и скопируйте код.'] },
    { id: 'claude', name: 'Claude', sub: ['Artifacts: жұмыс істейтін HTML беті', 'Artifacts: работающая HTML-страница'], plus: ['Ұзын промпттарды жақсы ұстанады, бетті бөлісуге болады', 'Хорошо следует длинным промптам, страницей можно поделиться'], url: 'https://claude.ai/', reg: ['Тіркелу қажет (email немесе Google)', 'Нужна регистрация (email или Google)'], free: ['Тегін тарифте шектеулер бар', 'На бесплатном тарифе есть лимиты'],
      how: ['Промптты чатқа қойыңыз — Claude HTML файлын Artifact ретінде көрсетеді. Кодты көшіріңіз немесе жүктеп алыңыз.', 'Вставьте промпт в чат — Claude покажет HTML как Artifact. Скопируйте код или скачайте файл.'] },
    { id: 'chatgpt', name: 'ChatGPT', sub: ['Canvas: код жазу және алдын ала қарау', 'Canvas: написание кода и предпросмотр'], plus: ['Кең таралған, кодты түзетуге ыңғайлы', 'Широко известен, удобно исправлять код'], url: 'https://chatgpt.com/', reg: ['Тіркелу ұсынылады', 'Рекомендуется регистрация'], free: ['Тегін нұсқасында шектеулер бар', 'В бесплатной версии есть лимиты'],
      how: ['Промптты қойып, HTML кодты алыңыз; «.html» ретінде сақтаңыз немесе HTML Studio-ға қойыңыз.', 'Вставьте промпт, получите HTML-код; сохраните как «.html» или вставьте в HTML Studio.'] },
    { id: 'bolt', name: 'Bolt.new', url: 'https://bolt.new/', reg: ['Тіркелу қажет', 'Нужна регистрация'], free: ['Тегін лимит шектеулі; жариялау шарттарын тексеріңіз', 'Бесплатный лимит ограничен; условия публикации проверьте'],
      how: ['Промптты қойып, жоба құрылуын күтіңіз; кодты жүктеп алуға болады (шарттарды тексеріңіз).', 'Вставьте промпт и дождитесь сборки проекта; код можно скачать (проверьте условия).'] },
    { id: 'lovable', name: 'Lovable', url: 'https://lovable.dev/', reg: ['Тіркелу қажет', 'Нужна регистрация'], free: ['Тегін лимит шектеулі; жариялау шарттарын тексеріңіз', 'Бесплатный лимит ограничен; условия публикации проверьте'],
      how: ['Промптты қойып, қосымша жасалуын күтіңіз; жариялау мүмкіндігі тарифке байланысты болуы мүмкін.', 'Вставьте промпт и дождитесь сборки; возможность публикации может зависеть от тарифа.'] },
    { id: 'other', name: 'Басқа / Другой', url: '', reg: ['—', '—'], free: ['—', '—'], how: ['Өзіңіз білетін ЖИ құралын пайдаланыңыз.', 'Используйте любой другой ИИ-сервис, который вы знаете.'] }
  ];
  DL.ai = function (id) { for (var i = 0; i < DL.AI.length; i++) if (DL.AI[i].id === id) return DL.AI[i]; return null; };
  DL.aiName = function (id) { var a = DL.ai(id); return a ? a.name : '—'; };

  DL.HELP_REASONS = [
    ['constructor', 'Конструкторды толтыра алмай тұрмын', 'Не получается заполнить конструктор'], ['prompt', 'Промпт құрастыра алмай тұрмын', 'Не получается сформировать промпт'],
    ['refine', 'Промптты жетілдіре алмай тұрмын', 'Не получается доработать промпт'], ['ai_login', 'ЖИ сервисіне кіре алмай тұрмын', 'Не могу войти в ИИ-сервис'],
    ['limit', 'Тегін лимит бітті', 'Закончился лимит'], ['create', 'Ресурс жасай алмай тұрмын', 'Не получается создать ресурс'],
    ['html_open', 'HTML ашылмай тұр', 'Не открывается HTML'], ['submit', 'Жұмысты жібере алмай тұрмын', 'Не получается отправить работу'], ['other', 'Басқа', 'Другое']
  ];
  DL.helpReason = function (id, lang) { for (var i = 0; i < DL.HELP_REASONS.length; i++) if (DL.HELP_REASONS[i][0] === id) return DL.HELP_REASONS[i][lang === 'ru' ? 2 : 1]; return id; };

  DL.STAGES = [
    ['register', 'Тіркелу', 'Регистрация'], ['discovery', 'Дайын ресурсты көру', 'Демонстрация'], ['choose', 'Іс-шара түрін таңдау', 'Выбор формата'],
    ['prompt', 'Промпт құрастыру', 'Создание промпта'], ['refine', 'Промптты жетілдіру', 'Доработка промпта'], ['build', 'ЖИ құралымен жұмыс', 'Работа с ИИ-сервисом'],
    ['submit', 'Жұмысты жіберу', 'Отправка работы'], ['showcase', 'Галерея', 'Галерея'], ['present', 'Жұмыстарды таныстыру', 'Презентация работ'],
    ['vote', 'Дауыс беру', 'Голосование'], ['result', 'Нәтиже', 'Итоги'], ['resources', 'Пайдалы ресурстар', 'Полезные ресурсы'],
    ['reflection', 'Ойлар бұлты', 'Облако мыслей'], ['feedback', 'Кері байланыс', 'Обратная связь'], ['end', 'Қорытынды', 'Завершение']
  ];
  DL.stageName = function (id, lang) { for (var i = 0; i < DL.STAGES.length; i++) if (DL.STAGES[i][0] === id) return DL.STAGES[i][lang === 'ru' ? 2 : 1]; return id; };

  /* ---------- QR ---------- */
  DL.qrCanvas = function (text, px) {
    var q = window.qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), m = 2, cell = Math.max(2, Math.floor(px / (n + 2 * m)));
    var size = cell * (n + 2 * m);
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.fillStyle = '#0F172A';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
    return c;
  };
  DL.qrInto = function (el, text, px) { el.innerHTML = ''; try { var c = DL.qrCanvas(text, px || 220); c.style.maxWidth = '100%'; c.style.height = 'auto'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'QR'); el.appendChild(c); } catch (e) { el.textContent = text; } };
  DL.origin = function () { return location.origin; };

  /* ---------- прочее ---------- */
  DL.fmtTime = function (sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; };
  DL.timerLeft = function (st, field) {
    field = field || 'timer_end'; var end = st[field];
    if (!end) { var pf = { timer_end: 'timer_paused', total_end: 'total_paused' }[field]; return pf && st[pf] != null ? st[pf] : null; }
    var skew = Date.now() - new Date(st.server_now).getTime();
    return (new Date(end).getTime() + skew - Date.now()) / 1000;
  };
  DL.copy = function (txt) {
    return new Promise(function (res, rej) {
      function fb() { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); ok ? res() : rej(); }
      try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(res, fb); else fb(); } catch (e) { fb(); }
    });
  };
  DL.download = function (name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    if (window.navigator.msSaveBlob) return window.navigator.msSaveBlob(blob, name);
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500);
  };
  DL.safeName = function (s) { return String(s || 'work').replace(/[^\wА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі-]+/g, '_').slice(0, 50) || 'work'; };
  // ссылки без опасных схем
  DL.safeUrl = function (u) { return /^https?:\/\//i.test(u || '') ? u : ''; };
  DL.toast = function (msg, ms) {
    var d = document.getElementById('dl-toast'); if (!d) { d = document.createElement('div'); d.id = 'dl-toast'; d.setAttribute('role', 'status'); document.body.appendChild(d); }
    d.textContent = msg; d.className = 'show'; clearTimeout(DL._tt); DL._tt = setTimeout(function () { d.className = ''; }, ms || 2500);
  };
})();

/* Лёгкая загрузка: JSZip только когда нужен ZIP; тяжёлый «Ұстаз Промпт» подгружается заранее в фоне */
DL.loadZip = function () {
  if (window.JSZip) return Promise.resolve();
  if (DL._zip) return DL._zip;
  DL._zip = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/vendor/jszip.min.js'; s.onload = ok; s.onerror = function () { DL._zip = null; no(new Error('zip')); }; document.head.appendChild(s); });
  return DL._zip;
};
DL.prefetchUstaz = function () {
  if (DL._pf) return; DL._pf = 1;
  var c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
  setTimeout(function () { ['/ustaz/index.html', '/ustaz/masterclass.js'].forEach(function (u) { var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); }); }, 4000);
};

/* ---------- Направления (по ТЗ), иконки, служебное ---------- */
(function () {
  var P = {
    daily: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    open: '<path d="M3 5h8a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-5a3 3 0 0 0-1 .2"/><path d="M21 5v13h-5"/>',
    classhour: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20a6 6 0 0 1 12 0M15 20a4.5 4.5 0 0 1 6-4"/>',
    tarbie: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
    extra: '<path d="M12 3l2.6 5.4 5.9.9-4.3 4.1 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.3l5.9-.9z"/>',
    contest: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
    master: '<path d="M4 17l6-6 4 4 6-8"/><path d="M15 7h5v5"/>',
    seminar: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    week: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    parents: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4 3v-3H6a2 2 0 0 1-2-2z"/>',
    project: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>',
    other: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'
  };
  DL.icon = function (id, px) { return '<svg width="' + (px || 24) + '" height="' + (px || 24) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[id] || '') + '</svg>'; };
  /* Экономичный опрос: setTimeout-цикл, паузa в фоне, растущие интервалы при ошибках */
  DL.loop = function (fn, getMs) {
    var fails = 0;
    function tick() {
      var ms = getMs ? getMs() : 10000;
      setTimeout(function () {
        if (document.hidden) { tick(); return; }
        var r; try { r = fn(); } catch (e) { r = null; }
        Promise.resolve(r).then(function (ok) { fails = ok === false ? fails + 1 : 0; }, function () { fails++; }).then(function () { tick(); });
      }, Math.min(60000, ms * Math.pow(2, Math.min(fails, 3))));
    }
    tick();
  };
  DL.safeLessonUrl = function (u) { return /^https?:\/\//i.test(u || '') || /^\/[^\/]/.test(u || '') ? u : ''; };
})();
