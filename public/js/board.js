/* Vibe Coding — Presenter Mode (интерактивная доска) */
(function () {
  var esc = DL.esc, L = DL.L;
  var B = { st: null, local: null, showPrompt: false, sig: '', lastWorks: null, cloudSig: '', cloud: null, lang: DL.lang };
  var $stage = document.getElementById('stage');
  var COLORS = ['#2563EB', '#0EA5E9', '#1D4ED8', '#1D4ED8', '#64748B', '#B91C1C', '#1D4ED8'];

  function head(title) {
    var s = B.st, c = s.counts;
    return '<div class="top"><div class="logo">VIBE CODING</div><div class="grow"></div><div class="pill"><b>' + c.total + '</b> ' + L('қатысушы', 'участников') + '</div><div class="pill">' + esc(DL.stageName(s.stage, DL.lang)) + '</div></div>' + (title ? '<h2>' + title + '</h2>' : '');
  }
  function timerHtml(field) { var l = DL.timerLeft(B.st, field); if (l == null) return ''; return '<div class="timer' + (l < 10 ? ' low' : '') + '" data-tf="' + field + '">' + DL.fmtTime(l) + '</div>'; }

  function shortLink() { return location.host + '/'; }
  function scWelcome() {
    var s = B.st, c = s.settings, rec = (s.recent || []).slice(0, 40);
    return '<div class="top"><div class="logo">' + esc(c.org || '') + '</div><div class="grow"></div><div class="pill">' + esc(c.date) + (c.time ? ' | ' + esc(c.time) : '') + '</div></div>' +
      '<div class="welcome"><div class="wl"><div class="sub" style="font-size:2.6vh">' + esc(c.seminar || '') + '</div><h1 style="font-size:5.6vh;margin:1.2vh 0">' + L('Шеберлік сабағына қош келдіңіздер!', 'Добро пожаловать на мастер-класс!') + '</h1>' +
      '<div class="bigtxt" style="font-size:3.8vh;color:#1D4ED8;max-width:none;margin-top:1vh">' + esc(c.topic) + '</div>' +
      (c.goal ? '<div class="sub" style="margin-top:2vh;font-size:2.4vh;max-width:44vw">' + esc(c.goal) + '</div>' : '') + '<div class="sub" style="margin-top:2.4vh;font-weight:600;color:#0F172A">' + L('Көру — түсіну — жоспарлау — жасау — бөлісу', 'Увидеть — понять — спланировать — создать — поделиться') + '</div>' +
      '<div class="card" style="margin-top:3vh;display:inline-block;min-width:24vw"><div class="sub">' + L('Тіркелгендер', 'Зарегистрировано') + '</div><div style="font-size:9vh;font-weight:800;color:#2563EB;line-height:1">' + s.counts.total + '</div>' +
      '</div>' + (rec.length ? '<div style="margin-top:2vh;display:flex;flex-wrap:wrap;gap:.8vh .6vw;max-height:30vh;overflow:hidden">' + rec.map(function (n) { return '<span class="pill" style="font-size:2vh;padding:.6vh 1vw">' + esc(n) + '</span>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="wr"><div class="card" style="padding:2vh"><div id="qrbox" data-qr="' + esc(location.origin + '/') + '" style="width:38vh"></div></div><div class="sub" style="margin-top:2vh;font-size:2.6vh;color:#0F172A">' + L('QR-кодты сканерлеп, шеберлік сабағына қосылыңыз', 'Отсканируйте QR-код и присоединяйтесь к мастер-классу') + '</div><div class="sub" style="font-size:3vh;font-weight:700;color:#1D4ED8;margin-top:1vh">' + esc(shortLink()) + '</div></div></div>';
  }
  function scQr() { return scWelcome(); }
  function scTitle() {
    var c = B.st.settings;
    return '<div class="top"><div class="logo">' + esc(c.org || '') + '</div><div class="grow"></div><div class="pill">' + esc(c.date || '') + (c.time ? ' | ' + esc(c.time) : '') + '</div></div>' +
      '<div class="center" style="flex:1"><div class="sub" style="font-size:2.6vh;font-weight:600">' + esc(c.seminar || '') + '</div><div class="sub" style="font-size:2.4vh;margin-top:3vh;letter-spacing:.08em;text-transform:uppercase;color:#1D4ED8;font-weight:700">' + L('Шеберлік сабағы', 'Мастер-класс') + '</div>' +
      '<h1 style="font-size:7.4vh;max-width:80vw;margin-top:1.4vh;line-height:1.12">' + esc(c.topic || '') + '</h1>' + (c.goal ? '<div class="sub" style="font-size:2.6vh;max-width:64vw;margin-top:2.4vh">' + esc(c.goal) + '</div>' : '') +
      '<div style="width:12vw;height:.5vh;background:#2563EB;border-radius:1vh;margin:4vh 0 3vh"></div>' + (c.author ? '<div style="font-size:3.4vh;font-weight:700">' + esc(c.author) + '</div>' : '') + '<div class="sub" style="font-size:2.4vh;margin-top:.8vh">' + L('Көру — түсіну — жоспарлау — жасау — бөлісу', 'Увидеть — понять — спланировать — создать — поделиться') + '</div></div>';
  }
  function scStats() {
    var c = B.st.counts, tcount = Object.keys(B.st.techCounts).length, tot = c.total || 1;
    function k(n, l, of) { return '<div class="card" style="text-align:center"><div style="font-size:10vh;font-weight:800;color:#2563EB;line-height:1">' + n + '</div><div class="sub">' + l + '</div>' + (of != null ? '<div class="bar"><i style="width:' + Math.min(100, Math.round(n / tot * 100)) + '%"></i></div>' : '') + '</div>'; }
    return head(DL.stageName(B.st.stage, DL.lang)) + '<div style="text-align:center">' + timerHtml('timer_end') + '</div><div class="grid" style="grid-template-columns:repeat(4,1fr);align-content:center">' + k(c.total, L('қатысушы', 'участников')) + k(tcount + ' / 12', L('іс-шара түрі таңдалды', 'форматов выбрано')) + k(c.prompts || 0, L('промпт дайын', 'промптов готово'), 1) + k(c.submitted || 0, L('жұмыс жіберілді', 'работ отправлено'), 1) + '</div>' + (B.st.total_end || B.st.total_paused != null ? '<div class="sub" style="text-align:center">' + L('Жалпы уақыт', 'Общее время') + ': <b data-tf="total_end">' + DL.fmtTime(DL.timerLeft(B.st, 'total_end') || 0) + '</b></div>' : '');
  }
  function lessonList() { return (B.st.settings.lessons || []).filter(function (x) { return DL.safeLessonUrl(x.url); }); }
  function scDemo() {
    var ls = lessonList(), idx = Math.min(B.lessonIdx || 0, Math.max(0, ls.length - 1)), x = ls[idx];
    if (!x) return head(L('Цифрлық сабақ үлгісі', 'Образец цифрового урока')) + '<div class="center"><div class="bigtxt" style="font-size:4.4vh">' + L('Дайын интерактивті сабақ көрсетіледі', 'Будет показан готовый интерактивный урок') + '</div></div>';
    var meta = [x.subject, x.grade ? x.grade + ' ' + L('сынып', 'класс') : ''].filter(Boolean).join(' · ');
    return head(L('Цифрлық сабақ үлгісі', 'Образец цифрового урока')) + '<div class="center" style="align-items:flex-start;text-align:left;max-width:80vw;margin:0 auto"><div class="sub" style="font-size:3vh">' + esc(meta) + '</div><h1 style="font-size:6.4vh;margin:1vh 0">' + esc(x.title) + '</h1>' +
      (x.topic ? '<div style="font-size:3.4vh;color:#1D4ED8;font-weight:600">' + esc(x.topic) + '</div>' : '') + (x.desc ? '<div class="sub" style="margin-top:2vh;max-width:70vw">' + esc(x.desc) + '</div>' : '') +
      '<div style="margin-top:4vh"><button class="btn" data-act="lessonfs" data-v="' + idx + '">' + L('Сабақты ашу', 'Открыть урок') + '</button></div></div>' +
      (ls.length > 1 ? '<div style="text-align:center;margin-top:2vh">' + ls.map(function (y, i) { return '<button class="btn sec sm" style="margin:0 .5vw' + (i === idx ? ';border-color:#2563EB' : '') + '" data-act="lessonpick" data-v="' + i + '">' + esc(y.title) + '</button>'; }).join('') + '</div>' : '');
  }
  function scGroups() {
    var tc = B.st.techCounts, total = B.st.counts.total || 1;
    return head(L('Іс-шара түрлері — көрсету үшін басыңыз', 'Форматы — нажмите, чтобы показать')) + '<div class="grid" style="grid-template-columns:repeat(4,1fr);align-content:center">' + DL.TECHS.map(function (t) { var n = tc[t.id] || 0; return '<div class="card" data-act="demofmt" data-v="' + t.id + '" style="cursor:pointer"><div class="tc"><div class="ic">' + '<span class="mono">' + t.icon + '</span>' + '</div><b>' + esc(DL.techName(t.id)) + '</b><span class="n">' + n + '</span></div><div class="bar"><i style="width:' + Math.round(n / total * 100) + '%"></i></div></div>'; }).join('') + '</div>';
  }
  function scGallery() {
    var g = B.st.gallery || [];
    var c = B.st.counts;
    return head(L('Цифрлық жұмыстар галереясы', 'Галерея цифровых работ')) + '<div style="display:flex;gap:2vw;margin-bottom:1.6vh">' + [[c.total, L('қатысушы', 'участников')], [c.submitted || 0, L('жіберілген жұмыс', 'отправлено работ')], [c.ready || 0, L('дайын ресурс', 'готовых ресурсов')]].map(function (x) { return '<div class="pill" style="font-size:2.2vh"><b>' + x[0] + '</b> ' + x[1] + '</div>'; }).join('') + '</div>' + (g.length ? '<div class="gal">' + g.slice(0, 80).map(function (x, i) { var t = DL.tech(x.tech); return '<div class="card gcard" data-open="' + x.id + '" style="animation-delay:' + (i * 60) + 'ms"><div class="cv" style="background-image:' + (x.cover ? 'url(' + x.cover + ')' : 'linear-gradient(135deg,#EAF2FF,#2563EB)') + ';font-size:2.4vh;font-weight:700;color:#fff">' + (x.cover ? '' : esc(DL.techName(x.tech))) + '</div><div class="bd"><b>' + esc(x.title) + '</b><span>' + esc(x.author) + ' · ' + esc(x.school) + '</span></div></div>'; }).join('') + '</div>' : '<div class="center sub">' + L('Жұмыстар жақында пайда болады…', 'Работы скоро появятся…') + '</div>');
  }
  function scWork() {
    var p = B.st.product; if (!p) return head('') + '<div class="center sub">…</div>';
    var open = p.url ? DL.safeUrl(p.url) : '/app/' + p.id;
    if (!B.local && B.st.board_screen === 'workprompt') B.showPrompt = true;
    if (!B.local && B.st.board_screen === 'workfull') return '<div style="position:fixed;inset:0;background:#fff;display:flex;flex-direction:column"><div style="display:flex;align-items:center;gap:1.4vw;padding:1vh 2vw;border-bottom:1px solid #E2E8F0"><b style="font-size:2.4vh">' + esc(p.title) + '</b><span class="sub" style="font-size:2vh">' + esc(p.author) + '</span><span style="flex:1"></span>' + timerHtml('board_timer_end') + '</div>' + (p.has_html ? '<iframe title="work" sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock" src="/app/' + p.id + '" style="flex:1;border:0;width:100%"></iframe>' : '<div class="center" style="flex:1"><div class="bigtxt" style="font-size:4vh">' + L('Жұмыс сыртқы сілтемеде — «Жұмысты ашу» түймесімен ашыңыз', 'Работа по внешней ссылке — откройте кнопкой «Открыть работу»') + '</div><a class="btn" target="_blank" rel="noopener" href="' + esc(open) + '">' + L('Жұмысты ашу ↗', 'Открыть работу ↗') + '</a></div>') + '</div>';
    return head('') + '<div class="work"><div class="main"><div style="display:flex;align-items:center;gap:2vw"><div style="flex:1"><h1 style="margin:0">' + esc(p.title) + '</h1><div class="sub">' + esc(p.author) + ' · ' + esc(p.school) + ' · <span class="badge">' + esc(DL.techName(p.tech)) + '</span>' + ((p.techs || []).length ? ' <span class="sub" style="font-size:1.8vh">' + p.techs.slice(0, 4).map(esc).join(' · ') + '</span>' : '') + '</div></div>' + timerHtml('board_timer_end') + '<a class="btn" target="_blank" rel="noopener" href="' + esc(open) + '">' + L('Жұмысты ашу ↗', 'Запустить ↗') + '</a>' + (p.has_prompt ? '<button class="btn sec sm" data-act="prompt">' + L('Промпт', 'Промпт') + '</button>' : '') + '</div>' +
      '<div style="flex:1;min-height:0;display:flex;margin-top:2vh">' + (B.showPrompt && p.prompt ? '<div class="card" style="flex:1;overflow:auto;font-size:2.2vh;white-space:pre-wrap">' + esc(p.prompt) + '</div>' : (p.has_html ? '<iframe title="work" sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock" src="/app/' + p.id + '"></iframe>' : '<div class="card center" style="flex:1"><div class="bigtxt" style="font-size:4vh">' + L('Жұмыс жаңа қойындыда ашылады', 'Работа откроется в новой вкладке') + '</div><div class="sub">' + L('Сыртқы сайттар кірістіруге тыйым салуы мүмкін', 'Внешние сайты могут запрещать встраивание') + '</div></div>')) + '</div></div>' +
      '<div class="side"><div class="card"><div id="qrbox"></div><div class="sub" style="font-size:2vh;margin-top:1vh">' + L('Жұмыс беті', 'Страница работы') + '</div></div></div></div>';
  }
  function scQrWork() { var p = B.st.product; if (!p) return head('') + '<div class="center">…</div>'; return head('') + '<div class="center"><h1>' + esc(p.title) + '</h1><div class="sub">' + esc(p.author) + ' · ' + esc(p.school) + '</div><div id="qrbox" style="width:46vh;margin:2vh 0"></div></div>'; }
  function scVoting() {
    var c = B.st.counts, pct = c.total ? Math.round(c.voted / c.total * 100) : 0, open = B.st.voting === 'open';
    return head(L('Көрермендер таңдауы', 'Выбор зрителей')) + '<div class="center"><div class="bigtxt" style="font-size:5vh">' + (open ? L('Дауыс беру жүріп жатыр', 'Идёт голосование') : L('Дауыс беру басталуын күтіңіз', 'Голосование скоро начнётся')) + '</div><div style="font-size:14vh;font-weight:800;color:#2563EB;line-height:1.1;margin:2vh 0">' + c.voted + ' / ' + c.total + '</div><div class="bar" style="width:60vw;height:3vh"><i style="width:' + pct + '%"></i></div><div class="sub" style="margin-top:2vh">' + L('Қатысушылар телефондарында дауыс береді', 'Участники голосуют на телефонах') + '</div>' + timerHtml('timer_end') + '</div>';
  }
  function scNominations() {
    var s = B.st, c = s.counts, w = s.winners, tcount = Object.keys(s.techCounts).length, ais = Object.keys(s.aiCounts || {}).map(function (id) { return DL.aiName(id); });
    function k(n, l) { return '<div class="card" style="text-align:center"><div style="font-size:8vh;font-weight:800;color:#2563EB;line-height:1">' + n + '</div><div class="sub" style="font-size:2.2vh">' + l + '</div></div>'; }
    var h = head(L('Шеберлік сабағының нәтижесі', 'Итоги мастер-класса')) + '<div class="grid" style="grid-template-columns:repeat(4,1fr);flex:0 0 auto">' + k(c.total, L('қатысушы', 'участников')) + k(c.prompts || 0, L('промпт', 'промптов')) + k(c.works, L('дайын өнім', 'готовых продуктов')) + k(tcount, L('іс-шара түрі', 'форматов')) + '</div>' +
      '<div class="sub" style="margin:1.4vh 0;text-align:center">' + (ais.length ? L('Қолданылған ЖИ құралдары: ', 'Использованные ИИ-сервисы: ') + ais.map(esc).join(', ') : '') + '</div>';
    if (!w) return h + '<div class="center"><div class="bigtxt" style="font-size:4.4vh">' + L('Көрермендер таңдауы жақында жарияланады…', 'Выбор зрителей будет объявлен…') + '</div></div>';
    var n = w[0] || { name: '', winners: [] };
    h += '<div class="card nom" style="border-top:1vh solid #2563EB;flex:0 0 auto"><div class="sub" style="font-weight:700;color:#1D4ED8">' + esc(n.name) + '</div>' + (n.winners.length ? n.winners.map(function (x) { return '<div style="margin-top:1vh"><div style="font-size:4vh;font-weight:800">' + esc(x.author) + '</div><div class="sub">' + esc(x.school) + '</div><div style="font-size:3vh">«' + esc(x.title) + '»</div><button class="btn sec sm" style="margin-top:1vh" data-open="' + x.id + '">' + L('Жұмысты ашу', 'Открыть работу') + '</button></div>'; }).join('') : '<div class="sub">—</div>') + '</div>';
    return h + '<div class="center" style="flex:0 0 auto;margin-top:2vh"><b style="font-size:3.2vh;color:#1D4ED8">' + L('Цифрлық ресурс әзірлеуші — барлық дайын өнім авторларына!', 'Цифрлық ресурс әзірлеуші — всем авторам готовых продуктов!') + '</b></div>';
  }
  function ustazUrl() { var u = B.st.settings.ustazSite; return u && /^https?:\/\//.test(u) ? u : location.origin + '/ustaz/'; }
  function scUstaz() {
    return head('') + '<div class="welcome"><div class="wl"><div class="sub" style="font-size:2.6vh;font-weight:700;color:#1D4ED8">' + L('Пайдалы ресурстар', 'Полезные ресурсы') + '</div><h1 style="font-size:7vh;margin-top:1vh">Ұстаз Промпт</h1><div class="sub" style="font-size:2.8vh;margin-top:2vh;max-width:46vw">' + L('Педагогтерге арналған жасанды интеллект промпттары мен цифрлық білім беру ресурстарын әзірлеу конструкторлары', 'Промпты искусственного интеллекта для педагогов и конструкторы для разработки цифровых образовательных ресурсов') + '</div></div><div class="wr"><div class="card" style="padding:2vh"><div id="qrbox" data-qr="' + esc(ustazUrl()) + '" style="width:44vh"></div></div><div class="sub" style="font-size:2.8vh;font-weight:700;color:#1D4ED8;margin-top:1.4vh;word-break:break-all">' + esc(ustazUrl().replace(/^https?:\/\//, '')) + '</div></div></div>';
  }
  function weekUrl() { var u = B.st.settings.weekFeedback; return u && /^https:\/\//.test(u) ? u : ''; }
  function scWeek() {
    var u = weekUrl(); if (!u) return head('') + '<div class="center sub">' + L('Сілтеме баптауларда көрсетілмеген', 'Ссылка не указана в настройках') + '</div>';
    return head('') + '<div class="welcome"><div class="wl"><div class="sub" style="font-size:2.6vh;font-weight:700;color:#1D4ED8">' + esc(B.st.settings.seminar || '') + '</div><h1 style="font-size:6.4vh;margin-top:1.4vh">' + L('Апталық қорытындысы', 'Итоги недели') + '</h1><div class="sub" style="font-size:3vh;margin-top:2vh;max-width:44vw;color:#0F172A">' + L('QR-кодты сканерлеп, апталық нәтижелерін қарап, пікіріңізді қалдырыңыз', 'Отсканируйте QR-код, посмотрите итоги недели и оставьте отзыв') + '</div></div><div class="wr"><div class="card" style="padding:2vh"><div id="qrbox" data-qr="' + esc(u) + '" style="width:46vh"></div></div><div class="sub" style="font-size:2.6vh;font-weight:700;color:#1D4ED8;margin-top:1.4vh;word-break:break-all">' + esc(u.replace(/^https:\/\//, '')) + '</div><a class="btn" style="margin-top:2vh" target="_blank" rel="noopener" href="' + esc(u) + '">' + L('Сайтқа өту ↗', 'Перейти на сайт ↗') + '</a></div></div>';
  }
  function scCloud() { return head(L('Ойлар бұлты', 'Облако мыслей')) + '<div id="cloud"></div>'; }
  function scThanks() {
    var c = B.st.settings, n = B.st.counts;
    function q(id, url, cap) { return '<div style="text-align:center"><div class="card" style="padding:1vh;display:inline-block"><div id="' + id + '" data-qr="' + esc(url) + '" style="width:18vh"></div></div><div class="sub" style="font-size:2vh;font-weight:600;color:#0F172A">' + cap + '</div></div>'; }
    return '<div class="top"><div class="logo">' + esc(c.org || '') + '</div><div class="grow"></div><div class="pill">' + esc(c.date || '') + '</div></div>' +
      '<div class="center" style="flex:1"><h1 style="font-size:8vh;margin:0">' + L('Назарларыңызға рақмет!', 'Благодарим за внимание!') + '</h1><div class="bigtxt" style="font-size:3.6vh;color:#1D4ED8;margin-top:1.6vh">' + L('Әр педагогтің идеясы — білім берудегі жаңа мүмкіндік!', 'Идея каждого педагога — новая возможность в образовании!') + '</div>' +
      '<div class="sub" style="margin-top:1.6vh;font-size:2.4vh">' + esc(c.topic || '') + '</div>' +
      '<div style="display:flex;gap:2vw;justify-content:center;margin-top:2.4vh"><div class="card" style="text-align:center;min-width:16vw"><div style="font-size:7vh;font-weight:800;color:#2563EB;line-height:1">' + n.total + '</div><div class="sub" style="font-size:2vh">' + L('қатысушы', 'участников') + '</div></div><div class="card" style="text-align:center;min-width:16vw"><div style="font-size:7vh;font-weight:800;color:#2563EB;line-height:1">' + (n.ready || 0) + '</div><div class="sub" style="font-size:2vh">' + L('цифрлық ресурс', 'цифровых ресурсов') + '</div></div></div>' +
      '<div class="sub" style="margin-top:2.4vh;font-size:2.4vh;color:#0F172A">' + L('Бүгінгі тәжірибеңізді жалғастырыңыз. Өз идеяңызды интерактивті білім беру ресурсына айналдырыңыз.', 'Продолжайте сегодняшний опыт. Превратите свою идею в интерактивный образовательный ресурс.') + '</div></div>' +
      '<div style="display:flex;align-items:flex-end;gap:3vw;justify-content:center">' + q('qr2', location.origin + '/#/gallery', L('Жұмыстар галереясы', 'Галерея работ')) + q('qr1', ustazUrl(), 'Ұстаз Промпт') + (weekUrl() ? q('qr3', weekUrl(), L('Апталық қорытынды', 'Итоги недели')) + '<a class="btn" style="align-self:center" target="_blank" rel="noopener" href="' + esc(weekUrl()) + '">' + L('Апталық қорытынды ↗', 'Итоги недели ↗') + '</a>' : '') + '<div class="sub" style="font-size:2.2vh;font-weight:700;color:#1D4ED8;align-self:center;word-break:break-all;max-width:24vw">' + esc(ustazUrl().replace(/^https?:\/\//, '')) + '</div></div>';
  }
  function render() {
    var s = B.st; if (!s) return;
    var screen = B.local ? 'work' : s.board_screen, html = ''; if (!B.local && screen === 'work') B.showPrompt = false;
    if (B.local && B.local.product) { s = B.st = Object.assign({}, B.st, { product: B.local.product }); }
    switch (screen) { case 'qr': html = scQr(); break; case 'title': html = scTitle(); break; case 'stats': html = scStats(); break; case 'demo': html = scDemo(); break; case 'groups': html = scGroups(); break; case 'gallery': html = scGallery(); break; case 'work': case 'workprompt': case 'workfull': html = scWork(); break; case 'qrwork': html = scQrWork(); break; case 'voting': html = scVoting(); break; case 'nominations': html = scNominations(); break; case 'ustaz': html = scUstaz(); break; case 'cloud': html = scCloud(); break; case 'thanks': html = scThanks(); break; case 'week': html = scWeek(); break; default: html = scTitle(); }
    $stage.innerHTML = (B.local ? '<div style="position:absolute;right:4vw;top:3vh;z-index:5"><button class="btn sec sm" data-act="back">← ' + L('Артқа', 'Назад') + '</button></div>' : '') + html;
    var qb = document.getElementById('qrbox');
    if (!qb) { /* qr по атрибуту */ }
    var qs = document.querySelectorAll('[data-qr]'); for (var qi = 0; qi < qs.length; qi++) DL.qrInto(qs[qi], qs[qi].getAttribute('data-qr'), 480);
    if (qb && !qb.getAttribute('data-qr')) { var url = screen === 'qr' ? location.origin + '/' : location.origin + '/p/' + (s.product ? s.product.id : ''); DL.qrInto(qb, url, 560); }
    if (screen === 'cloud') { B.cloudSig = ''; drawCloud(); }

  }

  /* ---------- облако слов ---------- */
  function drawCloud() {
    var box = document.getElementById('cloud'); if (!box || !B.cloud) return;
    var sig = JSON.stringify(B.cloud.words); if (sig === B.cloudSig) return; B.cloudSig = sig;
    var W = box.clientWidth, H = box.clientHeight, words = B.cloud.words.slice(0, 60); if (!words.length || !W) { box.innerHTML = '<div class="center sub" style="height:100%">' + L('Сөздер күтілуде…', 'Ждём слова…') + '</div>'; return; }
    var max = words[0].c, min = words[words.length - 1].c, base = Math.min(W, H * 1.6) / 11;
    var ctx = document.createElement('canvas').getContext('2d'), placed = [], out = [];
    words.forEach(function (w, i) {
      var scale = max === min ? 1 : (0.55 + 0.45 * (w.c - min) / (max - min)), size = Math.round(base * (0.55 + 1.1 * scale * scale)) + (w.c === max && words.length > 1 ? Math.round(base * .4) : 0);
      ctx.font = '700 ' + size + 'px Segoe UI, Arial'; var tw = ctx.measureText(w.w).width + 14, th = size * 1.12;
      var a = 0, r = 0, x, y, ok = false, cx = W / 2, cy = H / 2, tries = 0;
      while (!ok && tries < 1800) { x = cx + r * Math.cos(a) * 1.7 - tw / 2; y = cy + r * Math.sin(a) - th / 2; ok = x >= 0 && y >= 0 && x + tw <= W && y + th <= H && !placed.some(function (p) { return !(x + tw < p[0] || x > p[0] + p[2] || y + th < p[1] || y > p[1] + p[3]); }); a += 0.35; r += 0.9; tries++; }
      if (ok) { placed.push([x, y, tw, th]); out.push('<span style="left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;font-size:' + size + 'px;color:' + COLORS[i % COLORS.length] + ';animation-delay:' + (i * 50) + 'ms">' + esc(w.w.charAt(0).toUpperCase() + w.w.slice(1)) + '</span>'); }
    });
    box.innerHTML = out.join('');
  }

  /* ---------- конфетти (умеренное) ---------- */
  var cf = document.getElementById('confetti'), cfCtx = cf.getContext('2d'), parts = [], cfRun = false;
  function confetti() {
    cf.width = window.innerWidth; cf.height = window.innerHeight; parts = [];
    for (var i = 0; i < 70; i++) parts.push({ x: Math.random() * cf.width, y: -Math.random() * cf.height * .5, vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2, s: 6 + Math.random() * 7, c: COLORS[i % COLORS.length], r: Math.random() * 6 });
    if (!cfRun) { cfRun = true; (function f() { cfCtx.clearRect(0, 0, cf.width, cf.height); var alive = 0; parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.r += .1; if (p.y < cf.height + 20) alive++; cfCtx.save(); cfCtx.translate(p.x, p.y); cfCtx.rotate(p.r); cfCtx.fillStyle = p.c; cfCtx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cfCtx.restore(); }); if (alive) requestAnimationFrame(f); else { cfRun = false; cfCtx.clearRect(0, 0, cf.width, cf.height); } })(); }
  }

  function toastNew() { var t = document.getElementById('toastNew'); t.textContent = '' + L('Жаңа цифрлық өнім дайын!', 'Новый цифровой продукт готов!'); t.className = 'show'; setTimeout(function () { t.className = ''; }, 3500); }

  /* ---------- события ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target; while (el && el !== document && !(el.getAttribute && (el.getAttribute('data-open') || el.getAttribute('data-act')))) el = el.parentNode;
    if (!el || el === document) return;
    var id = el.getAttribute('data-open'), act = el.getAttribute('data-act');
    if (id) DL.api('product', { query: { id: id } }).then(function (d) { workOverlay(d.item); });
    if (act === 'back') { B.local = null; B.showPrompt = false; render(); }
    if (act === 'prompt') { B.showPrompt = !B.showPrompt; render(); }
    if (act === 'lessonpick') { B.lessonIdx = +el.getAttribute('data-v'); render(); }
    if (act === 'lessonfs') { var ls = lessonList(), x = ls[+el.getAttribute('data-v')]; if (x) overlay(x.url, x.title); }
    if (act === 'demofmt') overlay('/?show=1&fmt=' + encodeURIComponent(el.getAttribute('data-v')) + '#/choose', L('Көрсету режимі', 'Режим показа') + ' · ' + DL.techName(el.getAttribute('data-v')));
  });
  function workOverlay(p) {
    var src = p.has_html ? '/app/' + p.id : DL.safeUrl(p.url || '');
    overlay(src, p.title + ' — ' + p.author, p);
  }
  function overlay(url, title, work) {
    var old = document.getElementById('lessonov'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'lessonov'; ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = '<div style="display:flex;align-items:center;gap:1.2vw;padding:.8vh 1.2vw;border-bottom:1px solid #E2E8F0;background:#F5F9FF"><button class="btn sm" id="lessonx">← ' + L('Шеберлік сабағына оралу', 'Вернуться на мастер-класс') + '</button><b style="font-size:2.2vh;flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + esc(title || '') + '</b>' + (work && work.prompt ? '<button class="btn sec sm" id="ovprompt">' + L('Промпт', 'Промпт') + '</button>' : '') + (work && work.has_html ? '<a class="btn sec sm" href="/api/download?id=' + work.id + '&kind=html">HTML ↓</a>' : '') + '<a class="btn sec sm" target="_blank" rel="noopener" href="' + esc(url) + '">' + L('Жаңа қойындыда', 'В новой вкладке') + ' ↗</a></div><div style="flex:1;display:flex;min-height:0"><iframe src="' + esc(url) + '" style="flex:1;width:100%;border:0" ' + (work && work.has_html ? 'sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock allow-popups" ' : '') + 'allow="fullscreen; clipboard-write" allowfullscreen></iframe><div id="ovp" style="display:none;width:38vw;overflow:auto;border-left:1px solid #E2E8F0;padding:2vh 1.4vw;white-space:pre-wrap;font-size:1.9vh;background:#F5F9FF"></div></div>';
    document.body.appendChild(ov);
    document.getElementById('lessonx').onclick = function () { ov.remove(); B.sig = ''; poll(); };
    var pb = document.getElementById('ovprompt'); if (pb) pb.onclick = function () { var d = document.getElementById('ovp'); if (d.style.display === 'none') { d.textContent = work.prompt; d.style.display = 'block'; } else d.style.display = 'none'; };
  }
  document.getElementById('fs').onclick = function () { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen(); };

  function poll() {
    return DL.api('state', { query: { board: 1 } }).then(function (s) {
      document.getElementById('conn').textContent = '';
      var prevWorks = B.st ? B.st.counts.works : null;
      var sig = JSON.stringify([s.board_screen, s.board_ref, s.stage, s.counts, s.total_end, s.total_paused, s.timer_paused, s.techCounts, s.voting, s.results_shown, s.winners && 1, (s.gallery || []).map(function (g) { return g.id; }), s.product && s.product.id, JSON.stringify(s.settings.lessons || []), s.settings.ustazSite, s.settings.weekFeedback, s.aiCounts, s.recent, s.board_timer_end]);
      B.st = s; if (B.local) { /* локально открытая работа не сбрасывается */ }
      if (prevWorks != null && s.counts.works > prevWorks) toastNew();
      if (s.board_screen !== (B.prevScreen || s.board_screen) || s.board_ref !== B.prevRef) B.local = null;
      B.prevScreen = s.board_screen; B.prevRef = s.board_ref;
      if (sig !== B.sig) { B.sig = sig; render(); }
      if (typeof hcRender === 'function') hcRender();
      if (s.board_screen === 'cloud' && !B.local) return DL.api('cloud').then(function (c) { if (!c.frozen || !B.cloud) { B.cloud = c; drawCloud(); } });
    }).catch(function () { document.getElementById('conn').textContent = L('Байланыс жоқ — қайта жалғануда…', 'Нет связи — переподключение…'); return false; });
  }

  /* ---------- панель ведущего на доске (только после входа) ---------- */
  var HC = { admin: true, open: true };
  function hcApi(a, body) { return DL.api(a, { body: body || {} }).then(function () { return poll(); }).catch(function (e) { alert(e.message); }); }
  function hcRender() {
    var el = document.getElementById('hc'), tg = document.getElementById('hctog');
    if (!HC.admin || !HC.open || !B.st) { HC.sig = ''; el.className = 'hide'; el.innerHTML = ''; document.body.className = ''; tg.textContent = HC.admin ? '⚙ ' + L('Басқару', 'Управление') : '⚙'; return; }
    var s = B.st, i = -1; DL.STAGES.forEach(function (x, k) { if (x[0] === s.stage) i = k; });
    var left = DL.timerLeft(s);
    el.className = ''; document.body.className = 'hcon'; tg.textContent = '✕';
    var paused = s.timer_paused != null && !s.timer_end;
    var sg = JSON.stringify([s.stage, s.board_screen, s.board_ref, s.voting, s.results_shown, !!s.timer_end, paused, DL.lang]); if (sg === HC.sig && el.innerHTML) return; HC.sig = sg;
    var h = '<button data-hc="prev">←</button><span class="st">' + (i + 1) + '/15 · ' + esc(DL.stageName(s.stage, DL.lang)) + '</span>' + (s.stage === 'register' && s.board_screen !== 'qr' ? '<button class="pri" data-hc="toqr">QR ' + L('тіркеу', 'регистрация') + ' →</button>' : '<button class="pri" data-hc="next">' + L('Келесі', 'Далее') + ' →</button>') +
      '<span data-tf="timer_end" style="min-width:5vw;text-align:center;font-weight:700">' + (left != null ? DL.fmtTime(left) : '—') + '</span>' +
      (paused ? '<button data-hc="resume">▶</button>' : (s.timer_end ? '<button data-hc="pause">❚❚</button>' : '<button data-hc="tstart">▶</button>')) + '<button data-hc="plus">+1</button><button data-hc="minus">−1</button>' +
      '<span class="grow"></span>';
    if (['showcase', 'present', 'submit'].indexOf(s.stage) >= 0 || ['gallery', 'work', 'workprompt', 'workfull', 'qrwork'].indexOf(s.board_screen) >= 0)
      h += '<button data-hc="gal">' + L('Галерея', 'Галерея') + '</button><button data-hc="wprev">‹</button><button class="gold" data-hc="wnext">' + L('Келесі жұмыс', 'След. работа') + ' ›</button><button data-hc="wrand">' + L('Кездейсоқ', 'Случайно') + '</button>' + (s.board_ref ? '<button data-hc="wprompt">' + L('Промпт', 'Промпт') + '</button><button data-hc="wfull">⛶ ' + L('Жұмыс', 'Работа') + '</button><button data-hc="wqr">QR</button>' : '');
    if (s.stage === 'vote' || s.stage === 'result') h += (s.voting === 'open' ? '<button class="gold" data-hc="vclose">' + L('Дауыс беруді аяқтау', 'Завершить голосование') + '</button>' : '<button class="gold" data-hc="vopen">' + L('Дауыс беруді бастау', 'Начать голосование') + '</button>') + '<button data-hc="res">' + (s.results_shown ? L('Нәтижені жасыру', 'Скрыть итоги') : L('Нәтижені көрсету', 'Показать итоги')) + '</button>';
    if (s.stage === 'end' && s.settings.weekFeedback) h += '<button data-hc="week">' + L('Апталық қорытынды QR', 'QR итогов недели') + '</button>';
    h += '<button class="gold" data-hc="show">' + L('Өзім көрсетемін', 'Показать самой') + '</button>';
    if (s.stage === 'register') h += '<button data-hc="reset">' + L('Тест деректерін өшіру', 'Сбросить тест') + '</button>';
    h += '<select data-hc="screen" aria-label="screen"><option value="">' + L('Экран…', 'Экран…') + '</option>' + [['welcome', 'Титул'], ['qr', 'QR тіркеу'], ['stats', 'Статистика'], ['demo', 'Дайын ресурс'], ['groups', 'Іс-шара түрлері'], ['gallery', 'Галерея'], ['voting', 'Дауыс беру'], ['nominations', 'Нәтиже'], ['ustaz', 'Ұстаз Промпт'], ['cloud', 'Ойлар бұлты'], ['thanks', 'Қорытынды'], ['week', 'Апталық қорытынды']].map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>';
    el.innerHTML = h;
  }
  document.getElementById('hctog').onclick = function () { HC.open = !HC.open; hcRender(); };
  document.getElementById('hc').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-hc]') : null; if (!b || b.tagName === 'SELECT') return;
    var a = b.getAttribute('data-hc'), s = B.st, ref = s.board_ref;
    var m = { toqr: ['a_board', { screen: 'qr' }], prev: s.stage === 'register' || (s.stage === 'discovery' && false) ? ['a_board', { screen: 'welcome' }] : ['a_stage', { dir: 'prev' }], next: ['a_stage', { dir: 'next' }], pause: ['a_timer', { op: 'pause' }], resume: ['a_timer', { op: 'resume' }], tstart: ['a_timer', { op: 'start' }], plus: ['a_timer', { op: 'add', sec: 60 }], minus: ['a_timer', { op: 'add', sec: -60 }],
      gal: ['a_board', { screen: 'gallery' }], wprev: ['a_seq', { dir: 'prev' }], wnext: ['a_seq', { dir: 'next' }], wrand: ['a_random', {}], wprompt: ['a_board', { screen: s.board_screen === 'workprompt' ? 'work' : 'workprompt', ref: ref }], wfull: ['a_board', { screen: s.board_screen === 'workfull' ? 'work' : 'workfull', ref: ref }], wqr: ['a_board', { screen: s.board_screen === 'qrwork' ? 'work' : 'qrwork', ref: ref }],
      vopen: ['a_voting', { voting: 'open' }], vclose: ['a_voting', { voting: 'closed' }], res: ['a_voting', { results_shown: !s.results_shown }], week: ['a_board', { screen: 'week' }] }[a];
    if (a === 'show') { overlay('/?show=1', L('Көрсету режимі: мен қатысушы ретінде', 'Режим показа: я как участник')); return; }
    if (a === 'reset') {
      var pw = window.prompt(L('Барлық қатысушылар мен жұмыстар өшіріледі. Жүргізуші құпиясөзін енгізіңіз', 'Все участники и работы будут удалены. Введите пароль ведущего')); if (!pw) return;
      DL.api('admin_login', { body: { password: pw } }).then(function () { return DL.api('a_reset', { body: { confirm: 'RESET' } }); }).then(function () { try { localStorage.removeItem('dl_token'); } catch (x) {} B.sig = ''; return poll(); }).catch(function (er) { alert(er.message); }); return;
    }
    if (m) hcApi(m[0], m[1]);
  });
  document.getElementById('hc').addEventListener('change', function (e) { if (e.target.getAttribute('data-hc') === 'screen' && e.target.value) hcApi('a_board', { screen: e.target.value }); });
  poll(); DL.loop(function () { return poll(); }, function () { return 3000; });
  setInterval(function () { if (!B.st) return; var els = document.querySelectorAll('[data-tf]'); for (var i = 0; i < els.length; i++) { var l = DL.timerLeft(B.st, els[i].getAttribute('data-tf')); if (l == null) continue; els[i].textContent = DL.fmtTime(l); if (!(els[i].closest && els[i].closest('#hc'))) els[i].className = 'timer' + (l < 10 ? ' low' : ''); } }, 500);
  window.addEventListener('resize', function () { B.cloudSig = ''; drawCloud(); });

})();
