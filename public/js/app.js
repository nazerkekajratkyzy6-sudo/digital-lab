/* Шеберлік сабағы — режим участника */
(function () {
  var L = DL.L, esc = DL.esc;
  var FLOW = ['discovery', 'choose', 'generator', 'ai', 'workshop', 'submit', 'gallery', 'vote', 'result', 'resources', 'cloud', 'feedback', 'end'];
  var STAGE_SCREEN = { register: 'discovery', discovery: 'discovery', choose: 'choose', prompt: 'generator', refine: 'generator', build: 'workshop', submit: 'submit', showcase: 'gallery', vote: 'vote', present: 'gallery', result: 'result', resources: 'resources', feedback: 'feedback', reflection: 'cloud', end: 'end' };
  var NAMES = {
    discovery: ['Цифрлық сабақ үлгісі', 'Образец цифрового урока'], choose: ['Іс-шара түрін таңдау', 'Выбор формата'], generator: ['Промпт құрастыру', 'Создание промпта'],
    workshop: ['Менің цифрлық жобам', 'Мой цифровой проект'], submit: ['Жұмысты жіберу', 'Отправка работы'], gallery: ['Жұмыстар галереясы', 'Галерея работ'], vote: ['Көрермендер таңдауы', 'Выбор зрителей'],
    ai: ['ЖИ құралын таңдау', 'Выбор ИИ-сервиса'], result: ['Менің цифрлық жетістігім', 'Моё цифровое достижение'], resources: ['Пайдалы ресурстар', 'Полезные ресурсы'], cloud: ['Ойлар бұлты', 'Облако мыслей'], feedback: ['Кері байланыс', 'Обратная связь'], end: ['Қорытынды', 'Завершение']
  };
  var S = { me: null, prompt: null, product: null, help: null, votes: [], favs: [], achievements: [], nominations: [], state: null, screen: 'welcome', f: {}, gal: null, galFilter: {}, err: '', busy: false, sig: '', banner: null, studio: {}, steps: {} };
  try { S.steps = JSON.parse(DL.lsGet('dl_steps') || '{}'); } catch (e) {}
  var $app = document.getElementById('app');

  function applyData(d) {
    S.me = d.me; S.prompt = d.prompt; S.product = d.product; S.help = d.help; S.votes = d.votes || []; S.favs = d.favs || [];
    S.achievements = d.achievements || []; S.nominations = d.nominations || []; S.state = d.state;
    if (S.me && S.me.lang && !DL.lsGet('dl_lang')) DL.setLang(S.me.lang);
  }
  function set(name, val) { S.f[name] = val; }
  function v(name, def) { return S.f[name] != null ? S.f[name] : (def == null ? '' : def); }
  function st() { return S.state || { settings: {}, counts: {} }; }
  function cfg() { return st().settings || {}; }

  /* ---------- каркас ---------- */
  function topbar() {
    if (!S.me) return '<div class="topbar"><div class="in row"><b class="grow">' + L('Шеберлік сабағы', 'Мастер-класс') + '</b>' + langSw() + '</div></div>';
    var i = FLOW.indexOf(S.screen), pct = i < 0 ? 4 : Math.round(((i + 1) / FLOW.length) * 100);
    var t = S.me.tech ? '<span class="badge blue">' + esc(DL.techName(S.me.tech)) + '</span> ' : '';
    return '<div class="topbar"><div class="in"><div class="row"><div class="grow"><b>' + esc(S.me.name) + '</b><div class="small muted">' + t + esc(L(NAMES[S.screen] ? NAMES[S.screen][0] : '', NAMES[S.screen] ? NAMES[S.screen][1] : '')) + ' · ' + (i + 1) + '/' + FLOW.length + '</div></div>' +
      '<button class="btn ghost sm" data-act="menu" aria-label="Menu">⋯</button>' + langSw() + '</div><div class="prog" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div></div></div>';
  }
  function langSw() { return '<span class="row" style="gap:4px"><button class="chip" style="min-height:34px;padding:4px 10px" aria-pressed="' + (DL.lang === 'kk') + '" data-act="lang" data-v="kk">Қаз</button><button class="chip" style="min-height:34px;padding:4px 10px" aria-pressed="' + (DL.lang === 'ru') + '" data-act="lang" data-v="ru">Рус</button></span>'; }
  function stageBar() {
    var s = st(), stg = s.stage; if (!stg || !S.me) return '';
    var target = STAGE_SCREEN[stg], html = ''; if (stg === 'build' && !S.me.ai) target = 'ai';
    var left = DL.timerLeft(s);
    html += '<div class="stagebar"><div class="grow"><b>' + L('Қазір:', 'Сейчас:') + ' ' + esc(DL.stageName(stg, DL.lang)) + '</b>' + (left != null ? ' · <span id="stg-timer">' + DL.fmtTime(left) + '</span>' : '') + '</div>';
    if (target && target !== S.screen) html += '<button class="btn sm gold" data-act="go" data-v="' + target + '">' + L('Өту →', 'Перейти →') + '</button>';
    return html + '</div>';
  }
  function nav(prev, next, nextLabel, nextDisabled) {
    return '<div class="row" style="margin-top:16px">' + (prev ? '<button class="btn ghost" data-act="go" data-v="' + prev + '">← ' + L('Артқа', 'Назад') + '</button>' : '') + '<span class="grow"></span>' +
      (next ? '<button class="btn" data-act="go" data-v="' + next + '"' + (nextDisabled ? ' disabled' : '') + '>' + (nextLabel || L('Әрі қарай', 'Далее')) + ' →</button>' : '') + '</div>';
  }
  function errBox() { return S.err ? '<div class="err" role="alert">' + esc(S.err) + '</div>' : ''; }
  function fab() {
    if (!S.me || S.screen === 'welcome') return '';
    var h = S.help;
    return '<div class="fab"><button class="btn red" data-act="helpopen">' + (h ? L('Көмек сұралды', 'Помощь запрошена') : L('Көмек қажет', 'Нужна помощь')) + '</button></div>';
  }
  function netBadge() {
    var p = DL.pending();
    if (DL.online && !p) return '';
    return '<div class="netbadge badge ' + (DL.online ? 'gold' : 'red') + '">' + (DL.online ? L('Жіберілмеген: ', 'Не отправлено: ') + p : L('Интернет жоқ', 'Нет интернета')) + (p ? ' · ' + L('Интернет байланысы қалпына келгенде жіберіледі', 'Отправится при восстановлении связи') : '') + '</div>';
  }

  function render() {
    var body = '';
    switch (S.screen) {
      case 'welcome': body = scWelcome(); break;
      case 'join': body = scJoin(); break;
      case 'discovery': body = scDiscovery(); break;
      case 'choose': body = scChoose(); break;
      case 'generator': body = scGenerator(); break;
      case 'ai': body = scAi(); break;
      case 'workshop': body = scWorkshop(); break;
      case 'submit': body = scSubmit(); break;
      case 'gallery': body = scGallery(); break;
      case 'vote': body = scVote(); break;
      case 'result': body = scResult(); break;
      case 'resources': body = scResources(); break;
      case 'cloud': body = scCloud(); break;
      case 'feedback': body = scFeedback(); break;
      case 'end': body = scEnd(); break;
      default: body = scWelcome();
    }
    document.getElementById('top').innerHTML = topbar();
    $app.innerHTML = (S.screen === 'welcome' || S.screen === 'join' ? '' : stageBar()) + body;
    document.getElementById('fabwrap').innerHTML = fab();
    document.getElementById('netwrap').innerHTML = netBadge();
    if (S.screen === 'result' || S.screen === 'end' || S.screen === 'resources') drawQrs();
  }
  function typing() { var a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $app.contains(a); }
  function softRender() { if (!typing() && !document.getElementById('modalwrap').firstChild) render(); }

  function go(screen) {
    S.screen = screen; S.err = '';
    try { history.replaceState(null, '', '#/' + screen); } catch (e) { location.hash = '#/' + screen; }
    if (S.me && FLOW.indexOf(screen) >= 0) DL.api('update_me', { body: { step: screen } }).then(applyData).catch(function () {});
    if (screen === 'gallery') loadGallery();
    render(); window.scrollTo(0, 0);
  }

  /* ---------- 1. Регистрация ---------- */
  function scWelcome() {
    var c = cfg();
    return '<div class="hero"><div class="badge">' + esc(c.date || '') + (c.time ? ' · ' + esc(c.time) : '') + '</div><h1 style="margin-top:10px">' + L('Шеберлік сабағына қош келдіңіздер!', 'Добро пожаловать на мастер-класс!') + '</h1>' +
      '<p><b>' + esc(c.topic || '') + '</b></p><p class="muted small">' + esc(c.org || '') + '<br>' + esc(c.seminar || '') + '</p>' +
      '<p style="color:var(--blue-d)"><b>' + L('Көру — түсіну — жоспарлау — жасау — бөлісу', 'Увидеть — понять — спланировать — создать — поделиться') + '</b></p></div>' +
      '<div class="card"><h3>' + L('Тіркелу', 'Регистрация') + '</h3>' + errBox() +
      '<label class="f" for="f_name">' + L('Аты-жөні', 'Имя и фамилия') + '</label><input type="text" id="f_name" data-f="name" autocomplete="name" value="' + esc(v('name')) + '">' +
      '<label class="f" for="f_school">' + L('Мектебі', 'Школа') + '</label><input type="text" id="f_school" data-f="school" value="' + esc(v('school', c.school || '')) + '">' +
      '<label class="f" for="f_subject">' + L('Пәні', 'Предмет') + '</label><input type="text" id="f_subject" data-f="subject" list="subjects" value="' + esc(v('subject', L('Математика', 'Математика'))) + '"><datalist id="subjects"><option value="Математика"><option value="Информатика"><option value="Физика"><option value="Қазақ тілі"><option value="Русский язык"><option value="Ағылшын тілі"><option value="Бастауыш сынып"></datalist>' +
      '<div class="info small" style="margin-top:14px">' + L('Жүргізуші сіздің аты-жөніңізді, мектебіңізді, таңдаған іс-шара түріңізді және жұмыс барысын көреді. Жұмысыңыз бен промптыңыз әріптестерге тек сіздің келісіміңізбен жарияланады. Пошта, телефон нөмірі және құпиясөз сұралмайды.', 'Ведущий видит ваше имя, школу, выбранный формат и ход работы. Ваша работа и промпт публикуются для коллег только с вашего согласия. Почта, телефон и пароль не требуются.') + '</div>' +
      '<label class="row" style="margin:12px 0;gap:10px;align-items:flex-start"><input type="checkbox" id="f_agree" data-f="agree" style="width:24px;height:24px;margin-top:2px" ' + (v('agree') ? 'checked' : '') + '><span>' + L('Осы деректердің жүргізушіге көрінуімен келісемін', 'Согласен(на) с тем, что эти данные видны ведущему') + '</span></label>' +
      '<label class="row" style="margin:4px 0 12px;gap:10px;align-items:flex-start"><input type="checkbox" data-f="showname" style="width:24px;height:24px;margin-top:2px" ' + (v('showname', true) ? 'checked' : '') + '><span class="muted">' + L('Аты-жөнімнің үлкен экранда көрсетілуіне келісемін (міндетті емес)', 'Согласен(на) показать моё имя на большом экране (необязательно)') + '</span></label>' +
      '<button class="btn block" data-act="register"' + (S.busy ? ' disabled' : '') + '>' + L('Бастау', 'Начать') + '</button>' +
      '<p class="center small" style="margin-top:14px"><a href="#" data-act="go" data-v="join">' + L('Басқа құрылғыдан жалғастыру (код)', 'Продолжить с другого устройства (код)') + '</a></p></div>';
  }
  function scJoin() {
    return '<div class="card"><h2>' + L('Екінші құрылғы', 'Второе устройство') + '</h2><p class="muted">' + L('Бірінші құрылғыда ⋯ мәзірінен «Екінші құрылғы» кодын алыңыз (10 минут жарамды).', 'На первом устройстве получите код в меню ⋯ «Второе устройство» (действует 5 минут).') + '</p>' + errBox() +
      '<label class="f" for="f_code">' + L('Код', 'Код') + '</label><input type="text" id="f_code" data-f="code" placeholder="000000" inputmode="numeric" maxlength="7" autocomplete="off" value="' + esc(v('code')) + '">' +
      '<button class="btn block" style="margin-top:12px" data-act="join">' + L('Қосылу', 'Подключиться') + '</button><p class="center"><a href="#" data-act="go" data-v="welcome">← ' + L('Артқа', 'Назад') + '</a></p></div>';
  }

  /* ---------- 2. Цифрлық сабақ үлгісі ---------- */
  function lessonCard(x, main) {
    var u = DL.safeLessonUrl(x.url);
    return '<div class="card"><div class="small muted">' + esc([x.subject, x.grade ? x.grade + ' ' + L('сынып', 'класс') : ''].filter(Boolean).join(' · ')) + '</div><h3 style="margin-top:2px">' + esc(x.title) + '</h3>' +
      (x.topic ? '<p class="small"><b>' + L('Тақырып', 'Тема') + ':</b> ' + esc(x.topic) + '</p>' : '') + (x.desc ? '<p class="muted">' + esc(x.desc) + '</p>' : '') +
      (u ? '<a class="btn' + (main ? '' : ' sec') + '" target="_blank" rel="noopener" href="' + esc(u) + '">' + L('Сабақты ашу', 'Открыть урок') + '</a>' : '') + '</div>';
  }
  function scDiscovery() {
    var c = cfg(), ls = c.lessons || [], h = '';
    if (st().stage === 'register') {
      h += '<div class="card"><h2>' + L('Тіркелдіңіз', 'Вы зарегистрированы') + '</h2><p class="muted">' + L('Жүргізуші шеберлік сабағын бастағанша күте тұрыңыз. Бұл бет автоматты түрде жаңарады.', 'Дождитесь, пока ведущий начнёт мастер-класс. Страница обновится автоматически.') + '</p>' +
        '<p class="small muted">' + L('Ноутбукте жалғастырғыңыз келсе, ⋯ мәзірінен қосылу кодын алыңыз.', 'Чтобы продолжить на ноутбуке, получите код подключения в меню ⋯.') + '</p></div>';
    }
    h += '<div class="card"><h2>' + L('Цифрлық сабақ үлгісі', 'Образец цифрового урока') + '</h2><p class="muted">' + L('Жүргізуші дайын интерактивті сабақты үлкен экранда көрсетеді. Қаласаңыз, өз құрылғыңызда да ашыңыз.', 'Ведущий показывает готовый интерактивный урок на большом экране. При желании откройте его и на своём устройстве.') + '</p></div>';
    if (!ls.length) h += '<div class="info">' + L('Сабақ сілтемесі әлі қосылмаған. Жүргізушіні тыңдаңыз.', 'Ссылка на урок ещё не добавлена. Следите за показом ведущего.') + '</div>';
    ls.forEach(function (x, i) { h += lessonCard(x, i === 0); });
    return h + nav(null, 'choose', null, st().stage === 'register');
  }

  /* ---------- 4. Выбор формата ---------- */
  function scChoose() {
    DL.prefetchUstaz();
    var h = '<div class="card"><h2>' + L('Қандай интерактивті ресурс әзірлейсіз?', 'Какой интерактивный ресурс вы разработаете?') + '</h2><p class="muted">' + L('Форматты таңдаңыз — «Ұстаз Промпт» конструкторы сәйкес профильмен ашылады. Интерактивті технологияларды (симулятор, ойын, квест, 3D, ым-ишара) конструктор ішінде таңдайсыз.', 'Выберите формат — конструктор «Ұстаз Промпт» откроется с нужным профилем. Интерактивные технологии (симулятор, игра, квест, 3D, жесты) вы выберете внутри конструктора.') + '</p></div>';
    DL.TECHS.forEach(function (t) {
      var sel = S.me.tech === t.id;
      h += '<div class="tcard' + (sel ? ' sel' : '') + '"><div class="bd"><div class="row" style="flex-wrap:nowrap;gap:12px;align-items:flex-start"><div class="ico">' + DL.icon(t.id, 26) + '</div><div class="grow">' +
        '<div class="small muted"><b>' + t.no + '</b></div><h3 style="margin:2px 0 6px">' + esc(DL.techName(t.id)) + (sel ? ' <span class="badge green">✓ ' + L('Таңдалды', 'Выбрано') + '</span>' : '') + '</h3></div></div>' +
        '<p>' + esc(L(t.d[0], t.d[1])) + '</p>' +
        '<button class="btn block" data-act="pick" data-v="' + t.id + '">' + (sel ? L('Жалғастыру', 'Продолжить') : L('Таңдау', 'Выбрать')) + '</button></div></div>';
    });
    return h + nav('discovery', S.me.tech ? 'generator' : null);
  }

  /* ---------- 5. Промпт құрастыру + Менің промптым ---------- */
  function generatorUrl() { var b = cfg().ustazBase || '/ustaz/'; return b + (b.indexOf('?') < 0 ? '?' : '&') + 'mode=masterclass&profile=' + encodeURIComponent(S.me.tech) + '&ui=' + DL.lang + (S.me.subject ? '&subject=' + encodeURIComponent(S.me.subject) : ''); }
  function arr(t) { if (Array.isArray(t)) return t; if (typeof t === 'string') { try { var j = JSON.parse(t); return Array.isArray(j) ? j : []; } catch (e) { return []; } } return []; }
  function pTechs() { var p = S.prompt; var t = arr(p && p.params && p.params.techs); if (t.length) return t; return arr(S.product && S.product.techs); }
  function pTopic() { var p = S.prompt, e = p && p.params && p.params.ev; return (e && e.topic) || S.me.topic || ''; }
  function needFormat() { return '<div class="card"><p>' + L('Алдымен іс-шара түрін таңдаңыз.', 'Сначала выберите формат.') + '</p><button class="btn" data-act="go" data-v="choose">' + L('Форматты таңдау', 'Выбрать формат') + '</button></div>'; }
  function refineText() {
    return L('Сен — тәжірибелі әдіскер және промпт-инженерсің. Төмендегі промптты жетілдір: мақсатты, оқушылар жасын, сабақ кезеңдерін, интерактивті тапсырмаларды, бағалау критерийлерін және техникалық талаптарды (бір HTML файл, мобильді және интерактивті тақтаға бейімделген, офлайн жұмыс) нақтыла. Мазмұнды сақта, артық сөзді алып таста. Жауапта тек жетілдірілген промпттың толық мәтінін бер.\n\nПРОМПТ:\n',
      'Ты — опытный методист и промпт-инженер. Улучши промпт ниже: уточни цель, возраст учеников, этапы, интерактивные задания, критерии оценивания и технические требования (один HTML-файл, адаптация для телефона и интерактивной доски, работа офлайн). Сохрани содержание, убери лишнее. В ответе дай только полный текст улучшенного промпта.\n\nПРОМПТ:\n') + (v('promptText', S.prompt && S.prompt.final_text ? S.prompt.final_text : ''));
  }
  function scGenerator() {
    var m = S.me, t = DL.tech(m.tech); if (!t) return needFormat();
    var p = S.prompt, txt = v('promptText', p && p.final_text ? p.final_text : ''), tl = pTechs();
    var h = '<div class="card" style="border-left:6px solid #2563EB"><div class="badge blue">' + esc(DL.techName(t.id)) + '</div><h2 style="margin-top:6px">' + L('Промпт құрастыру', 'Создание промпта') + '</h2>' +
      '<p class="muted">' + L('«Ұстаз Промпт» конструкторы таңдалған профильмен ашылады (жылдам режим). Аяқтаған соң «Промптты сақтау және жалғастыру» түймесін басыңыз.', 'Конструктор «Ұстаз Промпт» откроется с выбранным профилем (быстрый режим). В конце нажмите «Сохранить промпт и продолжить».') + '</p>' +
      '<a class="btn block" href="' + esc(generatorUrl()) + '" data-act="genopen">' + (p ? L('Конструкторға оралу', 'Вернуться в конструктор') : L('Конструкторды ашу', 'Открыть конструктор')) + '</a></div>';
    h += '<div class="card"><h3>' + L('Менің промптым', 'Мой промпт') + ' ' + (p ? (p.is_final ? '<span class="badge green">' + L('Соңғы нұсқа', 'Финальная версия') + '</span>' : '<span class="badge gold">' + L('Черновик', 'Черновик') + '</span>') : '') + '</h3>' +
      (pTopic() ? '<div class="small muted">' + L('Тақырып', 'Тема') + ': <b>' + esc(pTopic()) + '</b></div>' : '') +
      (tl.length ? '<div class="small muted" style="margin:4px 0">' + L('Технологиялар', 'Технологии') + ': ' + tl.map(function (x) { return '<span class="badge gray">' + esc(x) + '</span>'; }).join(' ') + '</div>' : '') + errBox() +
      '<label class="f" for="f_prompt">' + L('Соңғы промпт (өңдеуге болады)', 'Финальный промпт (можно редактировать)') + '</label><textarea id="f_prompt" data-f="promptText" style="min-height:190px" placeholder="' + L('Промпт конструктордан кейін осында пайда болады. Өзіңіз де қоя аласыз.', 'Промпт появится здесь после конструктора. Можно вставить и вручную.') + '">' + esc(txt) + '</textarea>' +
      '<div class="row" style="margin-top:10px"><button class="btn sec" data-act="copyprompt">' + L('Көшіру', 'Копировать') + '</button><button class="btn sec" data-act="dlprompt">TXT</button><button class="btn sec" data-act="savedraft">' + L('Черновикті сақтау', 'Сохранить черновик') + '</button><button class="btn grow" data-act="saveprompt">' + L('Соңғы нұсқа ретінде сақтау', 'Сохранить как финальный') + '</button></div>' +
      (p && p.original && !p.lite ? '<details style="margin-top:12px"><summary class="small" style="cursor:pointer">' + L('Бастапқы промпт (конструктор жасаған)', 'Первоначальный промпт (из конструктора)') + '</summary><pre class="prompt">' + esc(p.original) + '</pre><button class="btn sm ghost" data-act="regen">' + L('Бастапқы нұсқаны қайтару', 'Вернуть первоначальный вариант') + '</button></details>' : '') + '</div>';
    h += '<div class="card"><h3>' + L('Промптты жетілдіру', 'Доработка промпта') + '</h3><p class="small muted">' + L('Промптты өзіңіз түзете аласыз немесе төмендегі нұсқаулықты ЖИ сервисіне жіберіп, жетілдірілген нұсқаны жоғарыдағы өріске қайта қойыңыз.', 'Промпт можно доработать самостоятельно или отправить инструкцию ниже в ИИ-сервис, а улучшенный вариант вставить обратно в поле выше.') + '</p>' +
      (S.refineOpen ? '<pre class="prompt" style="max-height:180px;overflow:auto">' + esc(refineText()) + '</pre>' : '') +
      '<div class="row"><button class="btn sec" data-act="refine">' + (S.refineOpen ? L('Нұсқаулықты жасыру', 'Скрыть инструкцию') : L('Промптты жетілдіру', 'Промптты жетілдіру')) + '</button>' + (S.refineOpen ? '<button class="btn" data-act="copyrefine">' + L('Нұсқаулықты көшіру', 'Скопировать инструкцию') + '</button>' : '') + '</div></div>';
    h += '<div class="row"><button class="btn ghost" data-act="go" data-v="choose">' + L('Форматты өзгерту', 'Изменить формат') + '</button></div>';
    return h + nav('choose', 'ai');
  }

  /* ---------- 6. ЖИ құралын таңдаңыз ---------- */
  var MAIN_AI = ['claude', 'chatgpt', 'gemini_canvas', 'ai_studio'];
  function aiMono(a) { var n = (a.name || '?').replace(/[^A-Za-zА-Яа-я]/g, ''); return '<div style="width:44px;height:44px;border-radius:12px;background:#EAF2FF;color:#1D4ED8;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex:0 0 auto">' + esc(n.slice(0, 2)) + '</div>'; }
  function aiCard(a) {
    var on = S.me.ai === a.id;
    return '<div class="card" style="margin:10px 0;' + (on ? 'border:2px solid var(--blue)' : '') + '"><div class="row" style="flex-wrap:nowrap;gap:12px;align-items:flex-start">' + aiMono(a) + '<div class="grow"><b style="font-size:17px">' + esc(a.name) + '</b>' + (on ? ' <span class="badge green">✓ ' + L('Таңдалды', 'Выбрано') + '</span>' : '') +
      (a.sub ? '<div class="small">' + esc(L(a.sub[0], a.sub[1])) + '</div>' : '') + (a.plus ? '<div class="small muted">' + esc(L(a.plus[0], a.plus[1])) + '</div>' : '') +
      (a.url ? '<div class="small muted">' + esc(L(a.free[0], a.free[1])) + ' · ' + esc(L(a.reg[0], a.reg[1])) + '</div><div class="small" style="word-break:break-all">' + esc(a.url.replace(/^https:\/\//, '')) + '</div>' : '') + '</div></div>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm sec" data-act="copyfinal">' + L('Промптты көшіру', 'Скопировать промпт') + '</button>' + (a.url ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(a.url) + '" data-act="openai2" data-v="' + a.id + '">' + L('Сервисті ашу ↗', 'Открыть сервис ↗') + '</a>' : '') + '<button class="btn sm ' + (on ? 'ghost' : 'sec') + '" data-act="pickai" data-v="' + a.id + '">' + (on ? L('Таңдалды', 'Выбрано') : L('Таңдау', 'Выбрать')) + '</button></div></div>';
  }
  function scAi() {
    if (!DL.tech(S.me.tech)) return needFormat();
    var h = '<div class="card"><h2>' + L('ЖИ құралын таңдаңыз', 'Выберите ИИ-инструмент') + '</h2><p class="small muted">' + L('Сервис жаңа қойындыда ашылады — платформа осында қалады. Лимиттер мен шарттар өзгеруі мүмкін, ресми сайттан тексеріңіз. Ақылы жазылым мен API кілті қажет емес.', 'Сервис откроется в новой вкладке — платформа останется здесь. Лимиты и условия меняются, проверяйте на официальном сайте. Платная подписка и API-ключ не нужны.') + '</p>' + (S.prompt && S.prompt.final_text ? '' : '<div class="warn small">' + L('Промпт әлі сақталмаған.', 'Промпт ещё не сохранён.') + ' <a href="#" data-act="go" data-v="generator">' + L('Промпт құрастыру', 'Составить промпт') + '</a></div>') + '</div>';
    MAIN_AI.forEach(function (id) { var a = DL.ai(id); if (a) h += aiCard(a); });
    var rest = ''; DL.AI.forEach(function (a) { if (MAIN_AI.indexOf(a.id) < 0) rest += aiCard(a); });
    h += '<details class="card"><summary style="cursor:pointer">' + L('Басқа құралдар', 'Другие сервисы') + '</summary>' + rest + '</details>';
    return h + nav('generator', 'workshop');
  }

  /* ---------- 7. Менің цифрлық жобам ---------- */
  function finalPrompt() { var p = S.prompt; return (p && p.final_text) || ''; }
  function scWorkshop() {
    var m = S.me, t = DL.tech(m.tech), left = DL.timerLeft(st()); if (!t) return needFormat();
    var ai = DL.ai(m.ai), fp = finalPrompt(), tl = pTechs();
    var row = function (a, b) { return '<tr><th style="position:static;text-transform:none;width:38%">' + esc(a) + '</th><td>' + b + '</td></tr>'; };
    var h = '<div class="card"><h2>' + L('Менің цифрлық жобам', 'Мой цифровой проект') + '</h2><table class="t"><tbody>' +
      row(L('Іс-шара түрі', 'Формат'), esc(DL.techName(t.id))) + row(L('Тақырып', 'Тема'), esc(pTopic() || '—')) +
      row(L('Технологиялар', 'Технологии'), tl.length ? tl.map(function (x) { return '<span class="badge gray">' + esc(x) + '</span>'; }).join(' ') : '—') +
      row(L('ЖИ сервисі', 'ИИ-сервис'), ai ? esc(ai.name) + ' <a href="#" class="small" data-act="go" data-v="ai">' + L('өзгерту', 'изменить') + '</a>' : '<a href="#" data-act="go" data-v="ai">' + L('Таңдау', 'Выбрать') + '</a>') +
      row(L('Қазіргі кезең', 'Текущий этап'), esc(DL.stageName(st().stage, DL.lang))) + (left != null ? row(L('Қалған уақыт', 'Осталось времени'), '<span id="ws-timer">' + DL.fmtTime(left) + '</span>') : '') + '</tbody></table></div>';
    h += '<div class="card"><h3>' + L('Соңғы промпт', 'Финальный промпт') + '</h3>' + (fp ? '<pre class="prompt" style="max-height:220px;overflow:auto">' + esc(fp) + '</pre>' : '<div class="warn">' + L('Промпт әлі сақталмаған.', 'Промпт ещё не сохранён.') + '</div>') +
      '<div class="grid2" style="margin-top:10px"><button class="btn" data-act="copyfinal">' + L('Промптты көшіру', 'Промптты көшіру') + '</button>' +
      (ai && ai.url ? '<a class="btn sec" target="_blank" rel="noopener" href="' + esc(ai.url) + '" data-act="openai">' + L('ЖИ сервисін ашу ↗', 'ЖИ сервисін ашу ↗') + '</a>' : '<button class="btn sec" data-act="go" data-v="ai">' + L('ЖИ сервисін ашу', 'ЖИ сервисін ашу') + '</button>') +
      '<button class="btn sec" data-act="go" data-v="generator">' + L('Промптты өзгерту', 'Промптты өзгерту') + '</button><a class="btn sec" href="' + esc(generatorUrl()) + '" data-act="genopen">' + L('Конструкторға оралу', 'Конструкторға оралу') + '</a>' +
      '<button class="btn gold" data-act="go" data-v="submit">' + L('Жұмысымды жіберу', 'Жұмысымды жіберу') + '</button><button class="btn red" data-act="helpopen">' + L('Көмек қажет', 'Көмек қажет') + '</button></div>' +
      '<p class="small muted" style="margin-top:8px">' + L('Лимит біткенде немесе сервис ашылмаса — басқа ЖИ сервисін таңдаңыз. Деректеріңіз сақталады.', 'Если закончился лимит или сервис не открывается — выберите другой ИИ-сервис. Данные сохранятся.') + '</p></div>';
    h += '<div class="card"><h3>' + L('Менің жағдайым', 'Мой статус') + '</h3><div class="chips">' + [['working_ai', L('ЖИ сервисінде жұмыс істеп жатырмын', 'Работаю в ИИ-сервисе')], ['checking', L('Нәтижені тексеріп жатырмын', 'Проверяю результат')], ['html_studio', L('HTML Studio-дамын', 'Я в HTML Studio')]].map(function (o) { return '<button class="chip" data-act="mstat" data-v="' + o[0] + '" aria-pressed="' + (m.manual_status === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><p class="small muted">' + L('Платформа сыртқы ЖИ сервисіндегі жұмысты көрмейді — тек осы белгіні және сервис ашылған фактіні.', 'Платформа не видит работу во внешнем ИИ-сервисе — только эту отметку и факт открытия сервиса.') + '</p></div>';
    return h + nav('ai', 'submit');
  }

  /* ---------- 7. Отправка работы + HTML Studio ---------- */
  function htmlChecks(code) {
    var out = [], lc = code.toLowerCase();
    out.push([/<html/.test(lc), '<html>']); out.push([/<body/.test(lc), '<body>']); out.push([/<title/.test(lc), '<title>']);
    var ext = (code.match(/(?:src|href)=["']https?:\/\/[^"']+/gi) || []).length;
    out.push([ext === 0, ext === 0 ? L('Сыртқы сілтемелер жоқ — интернетсіз ашылады', 'Внешних ссылок нет — откроется без интернета') : L('Сыртқы ресурстар: ', 'Внешних ресурсов: ') + ext + L(' (офлайн емес)', ' (не офлайн)'), ext === 0 ? 'ok' : 'warn']);
    out.push([code.length < 1500000, Math.round(code.length / 1024) + ' KB']);
    return out;
  }
  function scSubmit() {
    var m = S.me, pr = S.product, got = v('got', pr ? (pr.has_html ? 'code' : 'link') : '');
    var h = '<div class="card"><h2>' + L('Жұмысты жіберу', 'Отправка работы') + '</h2>';
    if (pr) {
      var stt = { submitted: ['gold', L('Тексерілуде', 'На проверке')], approved: ['green', L('Жарияланды', 'Опубликована')], revision: ['red', L('Жетілдіруге қайтарылды', 'Возвращена на доработку')], hidden: ['gray', L('Жасырылған', 'Скрыта')] }[pr.status] || ['gray', pr.status];
      h += '<div class="ok"><b>' + esc(pr.title) + '</b> — <span class="badge ' + stt[0] + '">' + stt[1] + '</span>' + (pr.note ? '<br>' + esc(pr.note) : '') + '<br><span class="small">' + L('Жұмысты түзетіп қайта жіберуге болады.', 'Работу можно исправить и отправить заново.') + '</span></div>';
      if (pr.status === 'approved') h += '<button class="btn block" data-act="go" data-v="gallery">' + L('Көрмеге өту', 'Перейти в галерею') + '</button>';
    }
    h += '<p class="muted">' + L('Не алдыңыз?', 'Что у вас получилось?') + '</p><div class="chips">' + [['link', '' + L('Жұмыс сілтемесі', 'Рабочая ссылка')], ['file', '' + L('HTML файл', 'HTML-файл')], ['code', '' + L('HTML код', 'HTML-код')], ['zip', 'ZIP'], ['none', '' + L('Аяқталмаған', 'Не завершён')]].map(function (o) { return '<button class="chip" data-act="got" data-v="' + o[0] + '" aria-pressed="' + (got === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (got === 'none') h += '<div class="info" style="margin-top:12px">' + L('Аяқталмаған жоба промптымен бірге сақталады. Ол толық дайын ресурс ретінде есептелмейді, кейін жалғастыра аласыз.', 'Незавершённый проект сохранится вместе с промптом. Он не считается готовым ресурсом, работу можно продолжить позже.') + '</div>';
    h += '</div>';
    if (got) {
      h += '<div class="card"><h3>' + L('Нәтиже', 'Результат') + '</h3>';
      if (got === 'none') h += '<p class="small muted">' + L('Сілтеме немесе файл міндетті емес.', 'Ссылка или файл не обязательны.') + '</p>';
      if (got === 'link') h += '<label class="f" for="f_url">' + L('Жұмыс істейтін интернет-сілтеме', 'Рабочая интернет-ссылка') + '</label><input type="url" id="f_url" data-f="url" placeholder="https://…" value="' + esc(v('url', pr && pr.url ? pr.url : '')) + '"><div class="warn small">' + L('Әңгімеге (чатқа) сілтеме емес, қосымшаның өзіне сілтеме қойыңыз.', 'Вставьте ссылку на само приложение, а не на переписку с чатом.') + '</div>';
      if (got === 'file') h += '<label class="f" for="f_file">' + L('HTML файлын таңдаңыз', 'Выберите HTML-файл') + '</label><input type="file" id="f_file" accept=".html,.htm,text/html" data-act="htmlfile">' + (v('htmlName') ? '<div class="ok small">✓ ' + esc(v('htmlName')) + ' (' + Math.round(v('html').length / 1024) + ' KB)</div>' : '');
      if (got === 'zip') h += '<label class="f" for="f_zip">' + L('ZIP-архивті таңдаңыз (ішінде index.html)', 'Выберите ZIP-архив (внутри index.html)') + '</label><input type="file" id="f_zip" accept=".zip" data-act="zipfile"><div class="small muted">' + L('Тек статикалық жоба: index.html, css, js, суреттер. Сервер коды іске қосылмайды.', 'Только статический проект: index.html, css, js, картинки. Серверный код не запускается.') + '</div>' + (v('htmlName') ? '<div class="ok small">✓ ' + esc(v('htmlName')) + ' (' + Math.round(v('html').length / 1024) + ' KB)</div>' : '');
      if (got === 'code') h += '<label class="f" for="f_code">' + L('HTML кодты қойыңыз', 'Вставьте HTML-код') + '</label><textarea id="f_code" data-f="html" style="min-height:150px;font-family:monospace;font-size:13px" placeholder="&lt;!doctype html&gt;…">' + esc(v('html')) + '</textarea>';
      if ((got === 'file' || got === 'code' || got === 'zip') && v('html')) {
        var chk = htmlChecks(v('html'));
        h += '<div style="margin-top:10px"><b>HTML Studio</b> ' + chk.map(function (c) { return '<span class="badge ' + (c[2] === 'warn' ? 'gold' : (c[0] ? 'green' : 'red')) + '">' + (c[0] || c[2] ? '' : '✗ ') + esc(c[1]) + '</span>'; }).join(' ') + '</div>' +
          '<div class="row" style="margin:8px 0"><button class="btn sec sm" data-act="preview">' + L('Алдын ала қарау', 'Предпросмотр') + '</button><button class="btn sec sm" data-act="dlhtml">' + L('HTML жүктеу', 'Скачать HTML') + '</button></div>';
        if (S.studio.open) {
          var w = { phone: 360, laptop: 760, board: 1100 }[S.studio.size || 'phone'];
          h += '<div class="chips" style="margin:6px 0">' + [['phone', ''], ['laptop', ''], ['board', '' + L('Тақта', 'Доска')]].map(function (o) { return '<button class="chip" data-act="psize" data-v="' + o[0] + '" aria-pressed="' + ((S.studio.size || 'phone') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '<button class="chip" data-act="pfull">⛶</button></div>' +
            '<div style="overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff"><iframe id="prevframe" title="preview" sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock" style="width:' + w + 'px;max-width:none;height:' + (S.studio.size === 'board' ? 520 : 440) + 'px;border:0"></iframe></div>';
        }
      }
      h += '</div>';
      h += '<div class="card"><h3>' + L('Жұмыс карточкасы', 'Карточка работы') + '</h3>' + errBox() +
        '<label class="f" for="f_title">' + L('Ресурс атауы', 'Название ресурса') + '</label><input type="text" id="f_title" data-f="title" value="' + esc(v('title', pr ? pr.title : pTopic())) + '">' +
        '<div class="grid2"><div><label class="f" for="f_psub">' + L('Пәні', 'Предмет') + '</label><input type="text" id="f_psub" data-f="psub" value="' + esc(v('psub', pr ? pr.subject : (m.subject || ''))) + '"></div><div><label class="f" for="f_grade">' + L('Сыныбы', 'Класс') + '</label><input type="text" id="f_grade" data-f="grade" placeholder="5" value="' + esc(v('grade', pr ? pr.grade : '')) + '"></div></div>' +
        '<label class="f" for="f_techs">' + L('Қолданылған технологиялар', 'Использованные технологии') + '</label><input type="text" id="f_techs" data-f="techs" placeholder="' + L('үтір арқылы', 'через запятую') + '" value="' + esc(v('techs', pTechs().join(', '))) + '">' +
        (got === 'none' ? '' : '<div class="f">' + L('Дайындық күйі', 'Статус готовности') + '</div><div class="chips">' + [['ready', L('Дайын ресурс', 'Готовый ресурс')], ['prototype', L('Жұмыс істейтін прототип', 'Рабочий прототип')]].map(function (o) { return '<button class="chip" data-act="ready" data-v="' + o[0] + '" aria-pressed="' + (v('ready', (pr && pr.readiness && pr.readiness !== 'unfinished') ? pr.readiness : 'ready') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>') +
        '<label class="f" for="f_desc">' + L('Қысқаша сипаттама', 'Краткое описание') + '</label><textarea id="f_desc" data-f="desc" style="min-height:80px">' + esc(v('desc', pr ? pr.description : '')) + '</textarea>' +
        '<label class="f" for="f_cover">' + L('Мұқаба / скриншот (міндетті емес)', 'Обложка / скриншот (необязательно)') + '</label><input type="file" id="f_cover" accept="image/*" data-act="coverfile">' + (v('cover') ? '<img alt="" src="' + v('cover') + '" style="max-width:160px;border-radius:10px;margin-top:6px">' : '') +
        '<div class="small muted" style="margin-top:10px">' + L('Формат', 'Формат') + ': <b>' + esc(DL.techName(m.tech)) + '</b> · ' + L('ЖИ', 'ИИ') + ': <b>' + esc(DL.aiName(m.ai)) + '</b> · ' + esc(m.name) + ', ' + esc(m.school) + '</div>' +
        '<label class="f" for="f_pt">' + L('Қолданылған промпт (өңдеуге болады)', 'Использованный промпт (можно отредактировать)') + '</label><textarea id="f_pt" data-f="ptext" style="min-height:90px;font-size:13px">' + esc(v('ptext', S.prompt && S.prompt.final_text ? S.prompt.final_text : '')) + '</textarea>' +
        '<label class="row" style="margin:12px 0;gap:10px;align-items:flex-start"><input type="checkbox" data-f="consent" style="width:24px;height:24px;margin-top:2px" ' + (v('consent') ? 'checked' : '') + '><span>' + L('Аты-жөнімнің, мектебімнің, жұмысымның және промптымның әріптестерге жариялануымен келісемін. Оқушылардың жеке деректері жүктелмейді.', 'Согласен(на) на публикацию моего имени, школы, работы и промпта для коллег. Персональные данные учеников не загружаются.') + '</span></label>' +
        '<div class="card" style="box-shadow:none;background:#F6FAFB"><div class="small muted">' + L('Алдын ала қарау', 'Предпросмотр карточки') + '</div><b>' + esc(v('title', pr ? pr.title : '') || '—') + '</b><div class="small">' + esc(m.name) + ', ' + esc(m.school) + ' · ' + esc(DL.techName(m.tech)) + '</div></div>' +
        (S.sentOk ? '<div class="ok" role="status"><b>' + L('Жұмыс сақталды.', 'Работа сохранена.') + '</b> ' + esc(S.sentOk) + '</div>' : '') + '<button class="btn gold block" data-act="submitwork"' + (S.busy ? ' disabled' : '') + '>' + (pr ? L('Жұмысты жаңарту', 'Обновить работу') : L('Жұмысты жіберу', 'Отправить работу')) + '</button></div>';
    }
    return h + nav('workshop', 'gallery');
  }

  /* ---------- 8. Галерея ---------- */
  function loadGallery() {
    return DL.api('gallery').then(function (d) { var sg = JSON.stringify(d.items.map(function (x) { return x.id; })); var ch = sg !== S.galSig; S.galSig = sg; S.gal = d.items; if (ch && (S.screen === 'gallery' || S.screen === 'vote' || S.screen === 'result' || S.screen === 'end')) softRender(); }).catch(function () {});
  }
  var READY = { ready: ['green', 'Дайын ресурс', 'Готовый ресурс'], prototype: ['gold', 'Прототип', 'Прототип'], unfinished: ['gray', 'Аяқталмаған', 'Не завершён'] };
  function readyBadge(r) { var x = READY[r || 'ready'] || READY.ready; return '<span class="badge ' + x[0] + '">' + L(x[1], x[2]) + '</span>'; }
  function scGallery() {
    var f = S.galFilter, all = S.gal || [], items = all.filter(function (x) {
      if (f.tech && x.tech !== f.tech) return false; if (f.ai && x.ai !== f.ai) return false;
      if (f.subj && x.subject !== f.subj) return false; if (f.author && x.author !== f.author) return false;
      if (f.techn && (x.techs || []).indexOf(f.techn) < 0) return false;
      return true;
    });
    function uniq(k) { var o = {}; all.forEach(function (x) { if (x[k]) o[x[k]] = 1; }); return Object.keys(o).sort(); }
    var tn = {}; all.forEach(function (x) { (x.techs || []).forEach(function (t) { tn[t] = 1; }); });
    function sel(k, label, opts, fmtName) { return '<select data-gf="' + k + '" aria-label="' + label + '"><option value="">' + label + '</option>' + opts.map(function (o) { return '<option value="' + esc(o) + '"' + (f[k] === o ? ' selected' : '') + '>' + esc(fmtName ? fmtName(o) : o) + '</option>'; }).join('') + '</select>'; }
    var h = '<div class="card"><h2>' + L('Цифрлық жұмыстар галереясы', 'Галерея цифровых работ') + '</h2>' +
      '<div class="grid2" style="margin-top:8px">' + sel('tech', L('Іс-шара түрі', 'Формат'), uniq('tech'), DL.techName) + sel('subj', L('Пән', 'Предмет'), uniq('subject')) + sel('techn', L('Технология', 'Технология'), Object.keys(tn).sort()) + sel('ai', L('ЖИ сервисі', 'ИИ-сервис'), uniq('ai'), DL.aiName) + sel('author', L('Автор', 'Автор'), uniq('author')) + '</div>' +
      (S.gal ? '<div class="small muted" style="margin-top:6px">' + items.length + ' / ' + all.length + '</div>' : '') + '</div>';
    if (S.gal == null) h += '<p class="center muted">…</p>';
    else if (!items.length) h += '<div class="card center muted">' + L('Әзірге жарияланған жұмыс жоқ. Жаңа жұмыстар автоматты түрде пайда болады.', 'Пока нет опубликованных работ. Новые появятся автоматически.') + '</div>';
    items.forEach(function (x) {
      var saved = S.favs.indexOf(x.id) >= 0, open = x.url ? DL.safeUrl(x.url) : '/app/' + x.id;
      h += '<div class="card" style="padding:0;overflow:hidden">' + (x.cover ? '<img alt="" loading="lazy" src="' + x.cover + '" style="width:100%;max-height:180px;object-fit:cover;display:block">' : '') +
        '<div style="padding:14px"><h3>' + esc(x.title) + '</h3><div class="small muted">' + esc(x.author) + ' · ' + esc(x.school) + '</div>' +
        '<div class="row" style="margin:6px 0"><span class="badge blue">' + esc(DL.techName(x.tech)) + '</span>' + (x.subject ? '<span class="badge gray">' + esc(x.subject) + (x.grade ? ', ' + esc(x.grade) : '') + '</span>' : '') + (x.ai ? '<span class="badge">' + esc(DL.aiName(x.ai)) + '</span>' : '') + readyBadge(x.readiness) + '</div>' +
        ((x.techs || []).length ? '<div class="small muted">' + L('Технологиялар', 'Технологии') + ': ' + x.techs.map(esc).join(', ') + '</div>' : '') +
        (x.description ? '<p class="small">' + esc(x.description) + '</p>' : '') +
        '<div class="row" style="margin-top:6px">' + (x.url || x.has_html ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(open) + '">' + L('Жұмысты ашу', 'Открыть работу') + '</a>' : '') +
        (x.has_prompt ? '<button class="btn sm sec" data-act="viewprompt" data-v="' + x.id + '">' + L('Промптты көру', 'Промпт') + '</button><button class="btn sm sec" data-act="copypw" data-v="' + x.id + '">' + L('Промптты көшіру', 'Копировать промпт') + '</button><a class="btn sm sec" href="/api/download?id=' + x.id + '&kind=prompt">' + L('Промптты жүктеу', 'Скачать промпт') + '</a>' : '') +
        (x.has_html ? '<a class="btn sm sec" href="/api/download?id=' + x.id + '&kind=html">' + L('Файлды жүктеу', 'Скачать файл') + '</a>' : '') +
        '<button class="btn sm ghost" data-act="share" data-v="' + x.id + '">' + L('Сілтемені көшіру', 'Копировать ссылку') + '</button><button class="btn sm ghost" data-act="qrwork" data-v="' + x.id + '">QR</button><button class="btn sm ghost" data-act="fav" data-v="' + x.id + '" aria-pressed="' + saved + '">' + (saved ? '★ ' + L('Таңдаулыда', 'В избранном') : '☆ ' + L('Таңдаулыларға қосу', 'В избранное')) + '</button></div></div></div>';
    });
    return h + nav('submit', 'vote');
  }

  /* ---------- 9. Көрермендер таңдауы ---------- */
  function scVote() {
    var s = st(), set = cfg(), m = S.me, mine = S.product ? S.product.id : null, nom = (set.noms && set.noms[0]) || { id: 'n1', name: 'Көрермендер таңдауы' };
    var h = '<div class="card"><h2>' + L('Көрермендер таңдауы', 'Выбор зрителей') + '</h2>';
    if (m.vote_locked) return h + '<div class="ok" style="font-size:18px"><b>' + (m.vote_abstain ? L('Сіз қалыс қалдыңыз. Рақмет!', 'Вы воздержались. Спасибо!') : L('Дауысыңыз қабылданды!', 'Ваш голос принят!')) + '</b></div><p class="small muted">' + L('Нәтижелер дауыс беру аяқталғаннан кейін жарияланады.', 'Результаты будут объявлены после завершения голосования.') + '</p></div>' + nav('gallery', 'result');
    if (s.voting !== 'open') return h + '<div class="info">' + L('Дауыс беру жүргізуші командасымен басталады. Әзірше галереядағы жұмыстарды қарап шығыңыз.', 'Голосование начнётся по команде ведущего. Пока посмотрите работы в галерее.') + '</div></div>' + nav('gallery', 'result');
    h += '<p class="muted">' + L('Бір қатысушы — бір дауыс. Өз жұмысыңызға дауыс беруге болмайды. Нәтижелер аяқталғанға дейін жасырын.', 'Один участник — один голос. За свою работу голосовать нельзя. Результаты скрыты до завершения.') + '</p>' + errBox() + '</div>';
    var works = (S.gal || []).filter(function (x) { return x.id !== mine; });
    if (S.gal == null) loadGallery();
    var cur = null; S.votes.forEach(function (x) { if (x.nomination === nom.id) cur = x.product_id; });
    works.forEach(function (x) {
      var sel = cur === x.id;
      h += '<div class="card' + (sel ? ' sel' : '') + '"><h3>' + esc(x.title) + '</h3><p class="small muted">' + esc(x.author) + ' · ' + esc(DL.techName(x.tech)) + '</p>' +
        '<div class="row"><a class="btn sec sm" target="_blank" rel="noopener" href="/p/' + x.id + '">' + L('Жұмысты ашу', 'Открыть работу') + '</a><button class="btn sm grow' + (sel ? ' sec' : '') + '" data-act="votepick" data-v="' + x.id + '" data-n="' + esc(nom.id) + '">' + (sel ? '✓ ' + L('Таңдалды', 'Выбрано') : L('Осы жұмысты таңдаймын', 'Выбираю эту работу')) + '</button></div></div>';
    });
    if (!works.length) h += '<div class="info">' + L('Дауыс беретін жарияланған жұмыс әзірге жоқ.', 'Опубликованных работ для голосования пока нет.') + '</div>';
    h += '<div class="card"><button class="btn block" data-act="votelock"' + (cur ? '' : ' disabled') + '>' + L('Таңдауды растау', 'Подтвердить выбор') + '</button><button class="btn ghost block" style="margin-top:8px" data-act="voteskip">' + L('Қалыс қалу', 'Воздержаться') + '</button><p class="small muted center">' + L('Растағаннан кейін өзгертуге болмайды.', 'После подтверждения изменить выбор нельзя.') + '</p></div>';
    return h + nav('gallery', 'result');
  }

  /* ---------- 10. Менің цифрлық жетістігім ---------- */
  function scResult() {
    var m = S.me, pr = S.product, t = DL.tech(m.tech), set = cfg(), s = st(), tl = pTechs();
    var h = '<div class="hero"><div class="badge gold">' + esc(set.date || '') + '</div><h1 style="margin-top:6px">' + L('Менің цифрлық жетістігім', 'Моё цифровое достижение') + '</h1><p style="font-size:18px"><b>' + esc(m.name) + '</b><br><span class="muted">' + esc(m.school) + '</span></p></div>';
    if (S.achievements.length || S.nominations.length) h += '<div class="card">' + S.nominations.map(function (n) { return '<div class="warn" style="font-size:17px"><b>★ ' + esc(n) + '</b></div>'; }).join('') + S.achievements.map(function (a) { return '<div class="ok" style="font-size:17px"><b>' + esc(a) + '</b></div>'; }).join('') + '</div>';
    else h += '<div class="card"><div class="info">' + L('Жұмысыңыз жарияланғанда «Цифрлық ресурс әзірлеуші» белгісі пайда болады. Жоба аяқталмаса — промпт пен черновик сақталған, жалғастыра аласыз.', 'Когда работа будет опубликована, появится отметка «Цифрлық ресурс әзірлеуші». Если проект не завершён — промпт и черновик сохранены, можно продолжить.') + '</div></div>';
    if (s.results_shown) { h += '<div class="card" id="winners"><h3>' + L('Көрермендер таңдауы', 'Выбор зрителей') + '</h3><div id="winbox" class="muted small">…</div></div>'; loadWinners(); }
    var stx = pr ? ({ submitted: L('Тексерілуде', 'На проверке'), approved: L('Жарияланды', 'Опубликована'), revision: L('Жетілдіруге қайтарылды', 'На доработке'), hidden: L('Жасырылған', 'Скрыта') }[pr.status] || pr.status) : '—';
    h += '<div class="card"><table class="t"><tbody>' +
      row(L('Іс-шара түрі', 'Формат'), t ? DL.techName(t.id) : '—') + row(L('Тақырып', 'Тема'), pTopic() || '—') + row(L('Технологиялар', 'Технологии'), tl.join(', ') || '—') + row(L('ЖИ сервисі', 'ИИ-сервис'), DL.aiName(m.ai)) +
      row(L('Жұмыс', 'Работа'), pr ? pr.title : '—') + row(L('Күйі', 'Статус'), stx) + row(L('Дайындығы', 'Готовность'), pr ? L(READY[pr.readiness || 'ready'][1], READY[pr.readiness || 'ready'][2]) : '—') + '</tbody></table>';
    if (pr && pr.status === 'approved') { var link = DL.origin() + '/p/' + pr.id; h += '<p class="small">' + L('Жұмыс беті:', 'Страница работы:') + ' <a target="_blank" href="' + link + '">' + link + '</a></p><div id="myqr" data-q="' + esc(link) + '" class="center"></div>'; }
    else if (pr && pr.url) h += '<p class="small">' + L('Сілтеме:', 'Ссылка:') + ' <a target="_blank" rel="noopener" href="' + esc(DL.safeUrl(pr.url)) + '">' + esc(pr.url) + '</a></p>';
    if (finalPrompt()) h += '<details style="margin-top:8px"><summary style="cursor:pointer">' + L('Соңғы промпт', 'Финальный промпт') + '</summary><pre class="prompt">' + esc(finalPrompt()) + '</pre></details>';
    h += '<div class="row" style="margin-top:10px">' + (pr && pr.has_html ? '<a class="btn sm sec" href="/api/download?id=' + pr.id + '&kind=html">' + L('Файлды жүктеу', 'Скачать файл') + '</a>' : '') + (finalPrompt() ? '<button class="btn sm sec" data-act="dlprompt">' + L('Промптты жүктеу', 'Скачать промпт') + '</button>' : '') + '<button class="btn sm gold" data-act="mycard">' + L('Карточканы жүктеу (PNG)', 'Скачать карточку (PNG)') + '</button><button class="btn sm sec" data-act="go" data-v="gallery">' + L('Жалпы галерея', 'Общая галерея') + '</button></div>';
    h += '<p class="small muted">' + L('Бұл — шеберлік сабағының естелік карточкасы, ресми сертификат емес.', 'Это памятная карточка мастер-класса, а не официальный сертификат.') + '</p></div>';
    h += favBlock();
    return h + nav('vote', 'resources');
    function row(a, b) { return '<tr><th style="position:static;text-transform:none;width:40%">' + esc(a) + '</th><td>' + esc(b) + '</td></tr>'; }
  }
  function favBlock() {
    if (!S.favs.length) return '';
    if (S.gal == null) loadGallery();
    return '<div class="card"><h3>★ ' + L('Таңдаулы жұмыстар', 'Избранные работы') + '</h3>' + S.favs.map(function (id) { var x = (S.gal || []).filter(function (g) { return g.id === id; })[0]; return x ? '<div style="margin:4px 0"><a target="_blank" href="/p/' + id + '">' + esc(x.title) + '</a> <span class="small muted">— ' + esc(x.author) + '</span>' + (x.has_prompt ? ' · <a href="/api/download?id=' + id + '&kind=prompt" class="small">' + L('промпт', 'промпт') + '</a>' : '') + '</div>' : ''; }).join('') + '</div>';
  }
  function loadWinners() {
    DL.api('results').then(function (d) {
      var el = document.getElementById('winbox'); if (!el || !d.winners) return;
      el.innerHTML = d.winners.map(function (n) { return '<div style="margin:6px 0">' + (n.winners.length ? n.winners.map(function (w) { return '<b>' + esc(w.title) + '</b> — ' + esc(w.author); }).join('<br>') : '—') + '</div>'; }).join('');
    }).catch(function () {});
  }
  function drawQrs() { ['myqr', 'uqr'].forEach(function (id) { var el = document.getElementById(id); if (el) DL.qrInto(el, el.getAttribute('data-q'), 190); }); }
  function ustazUrl() { var u = cfg().ustazSite; return u && /^https?:\/\//.test(u) ? u : DL.origin() + '/ustaz/'; }
  var USTAZ_DESC = ['Педагогтерге арналған жасанды интеллект промпттары мен цифрлық білім беру ресурстарын әзірлеу конструкторлары', 'Промпты искусственного интеллекта для педагогов и конструкторы для разработки цифровых образовательных ресурсов'];
  function ustazBlock() {
    var u = ustazUrl();
    return '<div class="card"><div class="row" style="flex-wrap:nowrap;gap:12px"><div style="width:48px;height:48px;flex:0 0 48px;border-radius:12px;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800">ҰП</div><div><h3 style="margin:0">Ұстаз Промпт</h3><p class="muted small" style="margin:2px 0 0">' + esc(L(USTAZ_DESC[0], USTAZ_DESC[1])) + '</p></div></div>' +
      (S.showUqr ? '<div id="uqr" data-q="' + esc(u) + '" class="center" style="margin-top:10px"></div>' : '') + '<p class="small center" style="word-break:break-all"><a target="_blank" rel="noopener" href="' + esc(u) + '">' + esc(u) + '</a></p>' +
      '<div class="row" style="margin-top:8px"><a class="btn grow" target="_blank" rel="noopener" href="' + esc(u) + '">' + L('Сайтты ашу', 'Открыть сайт') + '</a><button class="btn sec" data-act="copyustaz">' + L('Сілтемені көшіру', 'Скопировать ссылку') + '</button><button class="btn sec" data-act="uqr">QR-код</button><button class="btn sec" data-act="saveustaz">' + L('Карточканы жүктеу', 'Скачать карточку') + '</button></div></div>';
  }
  function ustazCard() {
    var u = ustazUrl(), c = document.createElement('canvas'); c.width = 900; c.height = 1180; var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 1180); x.fillStyle = '#EAF2FF'; x.fillRect(0, 0, 900, 250);
    x.fillStyle = '#0F172A'; x.font = '700 58px Segoe UI, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('Ұстаз Промпт', 450, 110);
    x.fillStyle = '#64748B'; x.font = '25px Segoe UI, Arial, sans-serif'; wrapC(x, L(USTAZ_DESC[0], USTAZ_DESC[1]), 450, 160, 780, 34);
    var q = DL.qrCanvas(u, 600); x.drawImage(q, 150, 310, 600, 600);
    x.fillStyle = '#1D4ED8'; x.font = '600 30px Segoe UI, Arial, sans-serif'; var t = u.replace(/^https?:\/\//, ''); if (t.length > 42) t = t.slice(0, 40) + '…'; x.fillText(t, 450, 990);
    x.fillStyle = '#64748B'; x.font = '24px Segoe UI, Arial, sans-serif'; x.fillText(cfg().org || '', 450, 1090); return c;
    function wrapC(cx, txt, cxp, y, w, lh) { var ws = txt.split(' '), line = ''; ws.forEach(function (wd) { var t2 = line ? line + ' ' + wd : wd; if (cx.measureText(t2).width > w && line) { cx.fillText(line, cxp, y); y += lh; line = wd; } else line = t2; }); if (line) cx.fillText(line, cxp, y); }
  }
  function weekBlock() {
    var u = cfg().weekFeedback; if (!u || !/^https:\/\//.test(u)) return '';
    return '<div class="card"><h3>' + L('Апталық қорытындысы', 'Итоги недели') + '</h3><p class="small muted">' + L('Математика және информатика апталығының нәтижелерін қарап, пікіріңізді қалдырыңыз.', 'Посмотрите итоги недели математики и информатики и оставьте отзыв.') + '</p><a class="btn block" target="_blank" rel="noopener" href="' + esc(u) + '">' + L('Сайтқа өту және пікір қалдыру ↗', 'Перейти и оставить отзыв ↗') + '</a></div>';
  }
  function scResources() {
    return '<div class="card"><h2>' + L('Пайдалы ресурстар', 'Полезные ресурсы') + '</h2><p class="small muted">' + L('Сілтемені сақтап алыңыз: көшіріңіз немесе QR-коды бар карточканы жүктеңіз.', 'Сохраните ссылку: скопируйте её или скачайте карточку с QR-кодом.') + '</p></div>' + ustazBlock() + nav('result', 'cloud');
  }

  /* ---------- 11. Ойлар бұлты ---------- */
  function scCloud() {
    var m = S.me, h = '<div class="card"><h2>' + L('Ойлар бұлты', 'Облако мыслей') + '</h2>';
    if (m.words_done) h += '<div class="ok" style="font-size:17px">' + L('Рақмет! Сөздеріңіз бұлтқа қосылды — үлкен экранға қараңыз.', 'Спасибо! Ваши слова добавлены в облако — смотрите на большой экран.') + '</div>';
    else if (st().cloud_frozen) h += '<div class="info">' + L('Жауап қабылдау тоқтатылды.', 'Приём ответов остановлен.') + '</div>';
    else h += '<p style="font-size:18px">' + L('Бүгінгі шеберлік сабағын 1–3 сөзбен сипаттаңыз', 'Опишите сегодняшний мастер-класс 1–3 словами') + '</p>' + errBox() + '<input type="text" id="f_words" data-f="words" maxlength="90" value="' + esc(v('words')) + '"><p class="small muted">' + L('Сөздерді үтірмен бөліңіз. Есіміңіз көрсетілмейді.', 'Разделяйте слова запятой. Ваше имя не показывается.') + '</p><button class="btn block" data-act="sendwords">' + L('Жіберу', 'Отправить') + '</button>';
    return h + '</div>' + nav('resources', 'feedback');
  }
  /* ---------- 12. Кері байланыс ---------- */
  function scFeedback() {
    var m = S.me, h = '<div class="card"><h2>' + L('Кері байланыс', 'Обратная связь') + '</h2>';
    if (m.feedback_done) h += '<div class="ok">' + L('Пікіріңіз үшін рақмет!', 'Спасибо за отзыв!') + '</div>';
    else {
      var r = v('useful', 0);
      h += errBox() + '<div class="f">' + L('Шеберлік сабағы қаншалықты пайдалы болды?', 'Насколько полезным был мастер-класс?') + '</div><div class="chips">' + [1, 2, 3, 4, 5].map(function (n) { return '<button class="chip" style="min-width:48px" data-act="scale" data-k="useful" data-v="' + n + '" aria-pressed="' + (r === n) + '">' + n + '</button>'; }).join('') + '</div>' +
        '<label class="f" for="f_sug">' + L('Ұсынысыңыз немесе пікіріңіз', 'Ваше предложение или отзыв') + '</label><textarea id="f_sug" data-f="sug" style="min-height:90px">' + esc(v('sug')) + '</textarea><p class="small muted">' + L('Пікір тек ұйымдастырушыға көрінеді.', 'Отзыв виден только организатору.') + '</p><button class="btn block" style="margin-top:8px" data-act="sendfb">' + L('Жіберу', 'Отправить') + '</button>';
    }
    return h + '</div>' + weekBlock() + nav('cloud', 'end');
  }
  /* ---------- 13. Қорытынды ---------- */
  function scEnd() {
    var pr = S.product;
    var h = '<div class="hero center"><h1>' + L('Назарларыңызға рақмет!', 'Благодарим за внимание!') + '</h1><p style="color:var(--blue-d);font-weight:600">' + L('Әр педагогтің идеясы — білім берудегі жаңа мүмкіндік!', 'Идея каждого педагога — новая возможность в образовании!') + '</p><p class="muted">' + L('Бүгінгі тәжірибеңізді жалғастырыңыз. Өз идеяңызды интерактивті білім беру ресурсына айналдырыңыз.', 'Продолжайте сегодняшний опыт. Превратите свою идею в интерактивный образовательный ресурс.') + '</p></div>' +
      '<div class="card"><div class="grid2">' + (finalPrompt() ? '<button class="btn" data-act="dlprompt">' + L('Промптымды сақтау', 'Сохранить мой промпт') + '</button>' : '') + (pr && pr.has_html ? '<a class="btn sec" href="/api/download?id=' + pr.id + '&kind=html">' + L('Жұмысымды жүктеу', 'Скачать мою работу') + '</a>' : '') +
      '<button class="btn sec" data-act="go" data-v="gallery">' + L('Галереяны көру', 'Открыть галерею') + '</button><button class="btn sec" data-act="go" data-v="result">' + L('Менің жетістігім', 'Моё достижение') + '</button></div></div>';
    return h + weekBlock() + favBlock() + ustazBlock();
  }

  /* ---------- модальные окна ---------- */
  function modal(html) { document.getElementById('modalwrap').innerHTML = '<div class="modal-bg" data-act="mbg"><div class="modal" role="dialog" aria-modal="true">' + html + '<div style="margin-top:12px"><button class="btn ghost block" data-act="mclose">' + L('Жабу', 'Закрыть') + '</button></div></div></div>'; }
  function closeModal() { document.getElementById('modalwrap').innerHTML = ''; }
  function helpModal() {
    var h = S.help;
    if (h) { modal('<h3>' + L('Көмек сұранысы жіберілді', 'Запрос помощи отправлен') + '</h3><p>' + esc(DL.helpReason(h.reason, DL.lang)) + ' · ' + (h.status === 'helping' ? '<b>' + L('Көмек көрсетілуде', 'Помощь уже идёт') + '</b>' : L('Жүргізуші көреді', 'Ведущий видит запрос')) + '</p><button class="btn red block" data-act="helpcancel">' + L('Сұранысты болдырмау (өзім шештім)', 'Отменить запрос (решил(а) сам(а))') + '</button>'); return; }
    var reason = v('hreason', '');
    modal('<h3>' + L('Көмек қажет', 'Нужна помощь') + '</h3><div class="chips">' + DL.HELP_REASONS.map(function (r) { return '<button class="chip" data-act="hreason" data-v="' + r[0] + '" aria-pressed="' + (reason === r[0]) + '">' + esc(r[DL.lang === 'ru' ? 2 : 1]) + '</button>'; }).join('') + '</div>' +
      '<label class="f" for="f_hdetail">' + L('Қосымша түсініктеме (міндетті емес)', 'Пояснение (необязательно)') + '</label><textarea id="f_hdetail" data-f="hdetail" style="min-height:70px">' + esc(v('hdetail')) + '</textarea><button class="btn red block" style="margin-top:10px" data-act="helpsend"' + (reason ? '' : ' disabled') + '>' + L('Жіберу', 'Отправить') + '</button>');
  }
  function menuModal() {
    modal('<h3>' + L('Мәзір', 'Меню') + '</h3><button class="btn sec block" data-act="devcode">' + L('Екінші құрылғыны қосу (код)', 'Подключить второе устройство (код)') + '</button><div id="devcode" class="center" style="margin:12px 0"></div><p class="small muted">' + L('Код 5 минут жарамды, бір рет қолданылады.', 'Код действует 5 минут и одноразовый.') + '</p>');
  }

  /* ---------- действия ---------- */
  function fail(e) {
    if (e.net) { S.err = e.queued ? L('Интернет байланысы қалпына келгенде жіберіледі', 'Отправится при восстановлении связи') : L('Интернет жоқ', 'Нет интернета'); }
    else if (e.status === 401 && S.me) { DL.lsDel('dl_token'); S.me = null; S.screen = 'welcome'; S.err = L('Сессия табылмады. Қайта тіркеліңіз.', 'Сессия не найдена. Зарегистрируйтесь снова.'); }
    else S.err = e.message; S.busy = false; render();
  }
  function readFile(file, asDataUrl) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; asDataUrl ? r.readAsDataURL(file) : r.readAsText(file); }); }
  function resizeImage(file) {
    return readFile(file, true).then(function (url) { return new Promise(function (res) { var im = new Image(); im.onload = function () { var k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.78)); }; im.onerror = function () { res(''); }; im.src = url; }); });
  }
  function inlineZip(file) {
    return DL.loadZip().then(function () { return file.arrayBuffer(); }).then(function (buf) { return JSZip.loadAsync(buf); }).then(function (zip) {
      var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
      if (names.some(function (n) { return n.indexOf('..') >= 0 || n.charAt(0) === '/' || n.indexOf('\\') >= 0; })) throw new Error(L('Архивте қауіпті жолдар бар', 'В архиве опасные пути файлов'));
      if (names.length > 300) throw new Error(L('Архивте файл тым көп', 'Слишком много файлов в архиве'));
      var idx = names.filter(function (n) { return /(^|\/)index\.html?$/i.test(n); }).sort(function (a, b) { return a.length - b.length; })[0];
      if (!idx) throw new Error(L('Архивте index.html табылмады', 'В архиве не найден index.html'));
      var base = idx.replace(/[^\/]*$/, '');
      var mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2', woff: 'font/woff' };
      return zip.file(idx).async('string').then(function (html) {
        var jobs = [];
        html = html.replace(/<link[^>]+href=["']([^"':#]+\.css)["'][^>]*>/gi, function (m0, p) { var n = base + p.replace(/^\.\//, ''); if (!zip.files[n]) return m0; var k = '@@C' + jobs.length + '@@'; jobs.push(zip.file(n).async('string').then(function (t) { return [k, '<style>' + t.replace(/<\/style/gi, '<\\/style') + '</style>']; })); return k; });
        html = html.replace(/<script([^>]*)\ssrc=["']([^"':#]+\.js)["']([^>]*)><\/script>/gi, function (m0, a, p, b2) { var n = base + p.replace(/^\.\//, ''); if (!zip.files[n]) return m0; var k = '@@J' + jobs.length + '@@'; jobs.push(zip.file(n).async('string').then(function (t) { return [k, '<script' + a + b2 + '>' + t.replace(/<\/script/gi, '<\\/script') + '</script>']; })); return k; });
        html = html.replace(/(src|href)=["']([^"':#]+\.(png|jpe?g|gif|svg|webp|mp3|woff2?))["']/gi, function (m0, attr, p, ext) { var n = base + p.replace(/^\.\//, ''); if (!zip.files[n]) return m0; var k = '@@I' + jobs.length + '@@'; jobs.push(zip.file(n).async('base64').then(function (t) { return [k, attr + '="data:' + mime[ext.toLowerCase()] + ';base64,' + t + '"']; })); return k; });
        return Promise.all(jobs).then(function (rs) { rs.forEach(function (r) { html = html.split(r[0]).join(r[1]); }); return html; });
      });
    });
  }
  function canvasCard() {
    var m = S.me, pr = S.product, t = DL.tech(m.tech), c = document.createElement('canvas'); c.width = 1200; c.height = 760; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 1200, 760); g.addColorStop(0, '#EAF2FF'); g.addColorStop(.6, '#EAF2FF'); g.addColorStop(1, '#EAF2FF'); x.fillStyle = g; x.fillRect(0, 0, 1200, 760);
    x.fillStyle = '#fff'; rr(x, 40, 40, 1120, 680, 28); x.fill(); x.strokeStyle = '#E2E8F0'; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#2563EB'; x.font = 'bold 26px Arial'; x.fillText('VIBE CODING · ' + (cfg().date || ''), 80, 100);
    x.fillStyle = '#0F172A'; x.font = 'bold 56px Arial'; x.fillText(DL.lang === 'ru' ? 'Мой цифровой итог' : 'Менің цифрлық жетістігім', 80, 180);
    x.font = 'bold 40px Arial'; x.fillText(m.name, 80, 260); x.fillStyle = '#64748B'; x.font = '28px Arial'; x.fillText(m.school, 80, 305);
    x.fillStyle = '#0F172A'; x.font = '30px Arial'; wrap(x, (pr ? pr.title : '—'), 80, 380, 700, 38);
    x.fillStyle = '#64748B'; x.font = '26px Arial'; x.fillText((t ? DL.techName(t.id) : '') + (m.ai ? ' · ' + DL.aiName(m.ai) : ''), 80, 470);
    x.fillStyle = '#1D4ED8'; x.font = 'bold 28px Arial'; var yy = 540; S.achievements.concat(S.nominations).slice(0, 4).forEach(function (a) { x.fillText('★ ' + a, 80, yy); yy += 40; });
    if (pr && pr.status === 'approved') { try { x.drawImage(DL.qrCanvas(DL.origin() + '/p/' + pr.id, 280), 850, 360, 260, 260); } catch (e) {} }
    x.fillStyle = '#64748B'; x.font = '20px Arial'; x.fillText(DL.lang === 'ru' ? 'Памятная карточка мастер-класса (не сертификат ПК)' : 'Шеберлік сабағының естелік карточкасы (сертификат емес)', 80, 690);
    function rr(c2, a, b, w, h, r) { c2.beginPath(); c2.moveTo(a + r, b); c2.arcTo(a + w, b, a + w, b + h, r); c2.arcTo(a + w, b + h, a, b + h, r); c2.arcTo(a, b + h, a, b, r); c2.arcTo(a, b, a + w, b, r); c2.closePath(); }
    function wrap(c2, text, a, b, mw, lh) { var words = String(text).split(' '), line = ''; for (var i = 0; i < words.length; i++) { var test = line + words[i] + ' '; if (c2.measureText(test).width > mw && line) { c2.fillText(line, a, b); line = words[i] + ' '; b += lh; } else line = test; } c2.fillText(line, a, b); }
    return c;
  }

  document.addEventListener('click', function (e) {
    var el = e.target; while (el && el !== document && !(el.getAttribute && el.getAttribute('data-act'))) el = el.parentNode;
    if (!el || el === document) return;
    var act = el.getAttribute('data-act'), val = el.getAttribute('data-v');
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    if (/^(htmlfile|zipfile|coverfile|step)$/.test(act)) return; // обрабатываются в change
    var m = S.me;
    switch (act) {
      case 'go': S.busy = false; closeModal(); go(val); break;
      case 'lang': DL.setLang(val); if (m) DL.api('update_me', { body: { lang: val } }).catch(function () {}); render(); break;
      case 'dev': set('device', val); render(); break;
      case 'register':
        if (S.busy) return; S.busy = true; S.err = ''; render();
        DL.api('register', { body: { name: v('name'), school: v('school', cfg().school || ''), subject: v('subject', L('Математика', 'Математика')), device: (/Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'phone' : 'laptop'), show_name: !!v('showname', true), agree: !!v('agree'), lang: DL.lang } }).then(function (d) {
          DL.lsSet('dl_token', d.token); return DL.api('me');
        }).then(function (d) { applyData(d); S.busy = false; S.f = {}; if (!showPick()) go('discovery'); }).catch(fail); break;
      case 'join':
        S.err = ''; DL.api('join', { body: { code: v('code') } }).then(function (d) { DL.lsSet('dl_token', d.token); return DL.api('me'); }).then(function (d) { applyData(d); S.f = {}; go(STAGE_SCREEN[st().stage] || 'discovery'); }).catch(fail); break;
      case 'pick': DL.post('update_me', { tech: val, step: 'generator' }).then(function (d) { applyData(d); go('generator'); }).catch(fail); break;
      case 'genopen': DL.api('update_me', { body: { step: 'generator' } }).catch(function () {}); break;
      case 'copyprompt': DL.copy(v('promptText', '')).then(function () { DL.toast(L('Көшірілді', 'Скопировано')); }, function () { DL.toast(L('Қолмен көшіріңіз', 'Скопируйте вручную')); }); break;
      case 'dlprompt': DL.download('prompt_' + DL.safeName(m.name) + '.txt', v('promptText', S.prompt && S.prompt.final_text ? S.prompt.final_text : '')); break;
      case 'savedraft':
        var dt = v('promptText', S.prompt ? S.prompt.final_text : '');
        if (!dt.trim()) { S.err = L('Промпт бос', 'Промпт пустой'); render(); return; }
        DL.post('prompt_save', { tech: m.tech, text: dt, final: false, base: S.prompt && S.prompt.updated_at, force: true }).then(function (d) { applyData(d); S.f.promptText = null; S.err = ''; DL.toast(L('Черновик сақталды', 'Черновик сохранён')); render(); }).catch(function (er) { if (er.queued) DL.toast(L('Интернет қалпына келгенде жіберіледі', 'Отправится при восстановлении связи')); else fail(er); }); break;
      case 'regen': if (S.prompt && S.prompt.original && confirm(L('Қолмен енгізілген өзгерістер бастапқы нұсқамен ауыстырылады. Жалғастыру керек пе?', 'Ручные изменения будут заменены первоначальным вариантом. Продолжить?'))) { set('promptText', S.prompt.original); render(); } break;
      case 'refine': S.refineOpen = !S.refineOpen; render(); break;
      case 'copyrefine': DL.copy(refineText()).then(function () { DL.toast(L('Нұсқаулық көшірілді', 'Инструкция скопирована')); }, function () { DL.toast(L('Қолмен көшіріңіз', 'Скопируйте вручную')); }); break;
      case 'openai2': DL.api('update_me', { body: { external: true, ai: val } }).then(applyData).catch(function () {}); break;
      case 'copypw': DL.api('product', { query: { id: val } }).then(function (d) { return DL.copy(d.item.prompt || ''); }).then(function () { DL.toast(L('Промпт көшірілді', 'Промпт скопирован')); }).catch(function () { DL.toast(L('Көшіру сәтсіз', 'Не удалось скопировать')); }); break;
      case 'saveprompt':
        var txt = v('promptText', S.prompt ? S.prompt.final_text : '');
        if (!txt.trim()) { S.err = L('Промпт бос', 'Промпт пустой'); render(); return; }
        DL.post('prompt_save', { tech: m.tech, text: txt, final: true }).then(function (d) { applyData(d); S.f.promptText = null; go('workshop'); }).catch(function (er) { if (er.queued) { S.prompt = { final_text: txt, is_final: true }; DL.toast(L('Интернет қалпына келгенде жіберіледі', 'Отправится при восстановлении связи')); go('workshop'); } else fail(er); }); break;
      case 'fmt': DL.post('update_me', { format: val }).then(applyData).then(render).catch(fail); break;
      case 'pickai': DL.post('update_me', { ai: val }).then(applyData).then(render).catch(fail); break;
      case 'openai': DL.api('update_me', { body: { external: true, ai: m.ai } }).then(applyData).catch(function () {}); break;
      case 'copyfinal': DL.copy(finalPrompt()).then(function () { DL.toast(L('Промпт көшірілді', 'Промпт скопирован')); S.steps[0] = true; DL.lsSet('dl_steps', JSON.stringify(S.steps)); }, function () { DL.toast(L('Қолмен көшіріңіз', 'Скопируйте вручную')); }); break;
      case 'mstat': DL.api('update_me', { body: { manual_status: m.manual_status === val ? null : val } }).then(applyData).then(render).catch(fail); break;
      case 'got': set('got', val); render(); break;
      case 'ready': set('ready', val); render(); break;
      case 'preview': S.studio.open = !S.studio.open; render(); mountPreview(); break;
      case 'psize': S.studio.size = val; render(); mountPreview(); break;
      case 'pfull': var fr = document.getElementById('prevframe'); if (fr && fr.requestFullscreen) fr.requestFullscreen(); break;
      case 'dlhtml': DL.download(DL.safeName(v('title', 'resource')) + '.html', v('html'), 'text/html;charset=utf-8'); break;
      case 'submitwork':
        if (S.busy) return; S.busy = true; S.err = ''; render();
        var got = v('got', ''), body = { title: v('title', S.product ? S.product.title : ''), subject: v('psub', m.subject), grade: v('grade', S.product ? S.product.grade : ''), description: v('desc', S.product ? S.product.description : ''), format: m.format, prompt_text: v('ptext', S.prompt ? S.prompt.final_text : ''), consent: !!v('consent'), cover: v('cover'), readiness: got === 'none' ? 'unfinished' : v('ready', (S.product && S.product.readiness && S.product.readiness !== 'unfinished') ? S.product.readiness : 'ready'), techs: String(v('techs', pTechs().join(', '))).split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean) };
        if (got === 'link') body.url = v('url', S.product ? S.product.url : ''); else if (got && got !== 'none') { body.html = v('html'); body.html_name = v('htmlName', 'index.html'); }
        DL.post('submit', body).then(function (d) { applyData(d); S.busy = false; S.f.consent = false; S.sentOk = (d.product ? '«' + d.product.title + '» — ' : '') + L('галереяда жарияланды.', 'опубликована в галерее.'); DL.toast(L('Жұмыс сақталды', 'Работа сохранена')); render(); window.scrollTo(0, 0); }).catch(function (er) { S.busy = false; if (er.queued) { DL.toast(L('Интернет қалпына келгенде жіберіледі', 'Отправится при восстановлении связи')); render(); } else fail(er); }); break;
      case 'viewprompt': DL.api('product', { query: { id: val } }).then(function (d) { modal('<h3>' + esc(d.item.title) + '</h3><pre class="prompt">' + esc(d.item.prompt || '') + '</pre><div class="row"><button class="btn" data-act="copyp" data-v="' + d.item.id + '">' + L('Көшіру', 'Копировать') + '</button><a class="btn sec" href="/api/download?id=' + d.item.id + '&kind=prompt">' + L('.txt жүктеу', 'Скачать .txt') + '</a></div>'); window._pt = d.item.prompt; }).catch(fail); break;
      case 'copyp': DL.copy(window._pt || '').then(function () { DL.toast(L('Көшірілді', 'Скопировано')); }); break;
      case 'zipwork':
        Promise.all([fetch('/api/download?id=' + val + '&kind=html').then(function (r) { return r.text(); }), fetch('/api/download?id=' + val + '&kind=prompt').then(function (r) { return r.text(); })]).then(function (a) {
          if (!window.JSZip) { DL.toast(L('Желі баяу, қайталап көріңіз', 'Сеть медленная, повторите'), 3000); DL.loadZip(); return; } var z = new JSZip(); z.file('index.html', a[0]); z.file('prompt.txt', a[1]); return z.generateAsync({ type: 'blob' });
        }).then(function (blob) { var l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = 'work_' + val + '.zip'; document.body.appendChild(l); l.click(); setTimeout(function () { document.body.removeChild(l); }, 500); }).catch(function () { DL.toast(L('Жүктеу сәтсіз', 'Не удалось скачать')); }); break;
      case 'fav': DL.api('fav', { body: { id: val } }).then(function (d) { S.favs = d.favs; render(); }).catch(fail); break;
      case 'share': var u = DL.origin() + '/p/' + val; if (navigator.share) navigator.share({ url: u, title: 'Шеберлік сабағы' }).catch(function () {}); else DL.copy(u).then(function () { DL.toast(L('Сілтеме көшірілді', 'Ссылка скопирована')); }); break;
      case 'qrwork': modal('<h3>QR</h3><div id="mq" class="center"></div><p class="small center">' + esc(DL.origin() + '/p/' + val) + '</p>'); DL.qrInto(document.getElementById('mq'), DL.origin() + '/p/' + val, 260); break;
      case 'votepick': DL.api('vote', { body: { nomination: el.getAttribute('data-n'), product: val } }).then(function (d) { applyData(d); S.err = ''; render(); }).catch(function (er) { S.err = er.message; render(); }); break;
      case 'voteskip': if (!confirm(L('Қалыс қалуды растайсыз ба?', 'Подтвердить, что вы воздерживаетесь?'))) break; DL.api('vote_lock', { body: { abstain: true } }).then(function (d) { applyData(d); render(); }).catch(fail); break;
      case 'votelock': DL.api('vote_lock', { body: {} }).then(function (d) { applyData(d); render(); }).catch(fail); break;
      case 'mycard': var cv = canvasCard(); var a2 = document.createElement('a'); a2.href = cv.toDataURL('image/png'); a2.download = 'my-result-card.png'; document.body.appendChild(a2); a2.click(); document.body.removeChild(a2); break;
      case 'sendwords': DL.api('word', { body: { words: v('words') } }).then(function (d) { applyData(d); render(); }).catch(fail); break;
      case 'scale': set(el.getAttribute('data-k'), parseInt(val, 10)); render(); break;
      case 'fbtech': var a3 = v('fbTechs', []).slice(), ix = a3.indexOf(val); if (ix >= 0) a3.splice(ix, 1); else a3.push(val); set('fbTechs', a3); render(); break;
      case 'copyustaz': DL.copy(ustazUrl()).then(function () { DL.toast(L('Сілтеме көшірілді', 'Ссылка скопирована')); }); break;
      case 'uqr': S.showUqr = !S.showUqr; render(); break;
      case 'saveustaz': var cv2 = ustazCard(), a4 = document.createElement('a'); a4.href = cv2.toDataURL('image/png'); a4.download = 'ustaz-prompt.png'; document.body.appendChild(a4); a4.click(); document.body.removeChild(a4); break;
      case 'sendfb': if (!v('useful', 0) && !String(v('sug')).trim()) { S.err = L('Баға қойыңыз немесе пікір жазыңыз', 'Поставьте оценку или напишите отзыв'); render(); break; } DL.api('feedback', { body: { useful: v('useful', 0) || null, suggestion: v('sug'), anonymous: true } }).then(function (d) { applyData(d); S.err = ''; render(); }).catch(fail); break;
      case 'helpopen': S.f.hreason = ''; helpModal(); break;
      case 'hreason': set('hreason', val); helpModal(); break;
      case 'helpsend': DL.api('help', { body: { reason: v('hreason'), detail: v('hdetail'), step: S.screen } }).then(function (d) { applyData(d); closeModal(); render(); DL.toast(L('Сұраныс жіберілді', 'Запрос отправлен')); }).catch(function (er) { closeModal(); fail(er); }); break;
      case 'helpcancel': DL.api('help_cancel', { body: {} }).then(function (d) { applyData(d); closeModal(); render(); }).catch(fail); break;
      case 'menu': menuModal(); break;
      case 'devcode': DL.api('join_code', { body: {} }).then(function (d) { document.getElementById('devcode').innerHTML = '<div style="font-size:34px;font-weight:700;letter-spacing:3px;color:var(--teal-d)">' + esc(d.code) + '</div>'; }).catch(fail); break;
      case 'mbg': if (e.target === el) closeModal(); break;
      case 'mclose': closeModal(); break;
    }
  });
  function mountPreview() { var fr = document.getElementById('prevframe'); if (fr) fr.srcdoc = v('html'); }

  document.addEventListener('change', function (e) {
    var el = e.target, act = el.getAttribute && el.getAttribute('data-act');
    if (el.getAttribute && el.getAttribute('data-gf')) { S.galFilter[el.getAttribute('data-gf')] = el.value; render(); return; }
    if (el.getAttribute && el.getAttribute('data-vote')) {
      var nom = el.getAttribute('data-vote');
      DL.api('vote', { body: { nomination: nom, product: el.value || null } }).then(function (d) { applyData(d); S.err = ''; }).catch(function (er) { S.err = er.message; render(); }); return;
    }
    if (act === 'step') { S.steps[el.getAttribute('data-v')] = el.checked; DL.lsSet('dl_steps', JSON.stringify(S.steps)); return; }
    if (act === 'htmlfile' && el.files[0]) { if (el.files[0].size > 1500000) { S.err = L('Файл 1.5 МБ-тан үлкен', 'Файл больше 1.5 МБ'); render(); return; } readFile(el.files[0]).then(function (t) { set('html', t); set('htmlName', el.files[0].name); S.err = ''; render(); }); }
    if (act === 'zipfile' && el.files[0]) { inlineZip(el.files[0]).then(function (t) { if (t.length > 1500000) throw new Error(L('Жинақталған HTML тым үлкен', 'Собранный HTML слишком большой')); set('html', t); set('htmlName', el.files[0].name); S.err = ''; render(); }).catch(function (er) { S.err = er.message; render(); }); }
    if (act === 'coverfile' && el.files[0]) resizeImage(el.files[0]).then(function (u) { set('cover', u); render(); });
  });
  document.addEventListener('input', function (e) {
    var el = e.target, f = el.getAttribute && el.getAttribute('data-f'); if (!f) return;
    var val = el.type === 'checkbox' ? el.checked : el.value; set(f, val);
    if (f === 'html' || f === 'promptText' || f === 'ptext' || f === 'url' || f === 'title') { try { DL.lsSet('dl_f_' + f, String(val).slice(0, 200000)); } catch (er) {} }
  });
  document.addEventListener('change', function (e) { var el = e.target, f = el.getAttribute && el.getAttribute('data-f'); if (f && el.type === 'checkbox') set(f, el.checked); if (f === 'html' && el.tagName === 'TEXTAREA') { set('html', el.value); render(); } });

  /* ---------- опрос сервера ---------- */
  function poll() {
    if (!DL.token() || !S.me || document.hidden) return;
    return DL.api('me', { query: { lite: 1 } }).then(function (d) {
      var needFull = (d.prompt && (!S.prompt || S.prompt.updated_at !== d.prompt.updated_at)) || (d.product && (!S.product || S.product.updated_at !== d.product.updated_at)) || (!d.prompt && S.prompt) || (!d.product && S.product);
      if (needFull && !typing()) return DL.api('me').then(function (f) { handle(f); });
      if (d.prompt && S.prompt) d.prompt = S.prompt; else if (d.prompt) d.prompt = null;
      if (d.product && S.product) d.product = Object.assign({}, S.product, { status: d.product.status, note: d.product.note });
      handle(d);
    }).catch(function (e) { if (e.status === 401) fail(e); return false; });
    function handle(d) {
      var prevStage = S.state ? S.state.stage : null, sig = JSON.stringify([d.state.stage, d.state.voting, d.state.results_shown, d.me.tech, d.me.vote_locked, d.me.words_done, d.help && d.help.status, d.product && d.product.status, d.product && d.product.updated_at, d.prompt && d.prompt.updated_at, d.achievements.length, d.nominations.length, JSON.stringify(d.state.settings.lessons || []), d.state.settings.ustazSite, d.state.counts.works]);
      applyData(d);
      if (prevStage && prevStage !== d.state.stage) { DL.toast(L('Жаңа кезең: ', 'Новый этап: ') + DL.stageName(d.state.stage, DL.lang), 4000); try { if (navigator.vibrate) navigator.vibrate(120); } catch (er) {} }
      if (sig !== S.sig) { S.sig = sig; if (S.screen === 'gallery' || S.screen === 'vote') loadGallery(); softRender(); }
      var tm = document.getElementById('stg-timer'); if (tm) { var l = DL.timerLeft(d.state); if (l != null) tm.textContent = DL.fmtTime(l); }
    }
  }
  DL.loop(function () { return poll(); }, function () { var g = S.state && S.state.stage; return (g === 'register' || g === 'end') ? 15000 : 10000; });
  setInterval(function () { var l = S.state && DL.timerLeft(S.state); if (l == null) return; ['stg-timer', 'ws-timer'].forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = (id === 'ws-timer' ? '' : '') + DL.fmtTime(l); }); }, 1000);
  DL.loop(function () { if (S.screen === 'gallery' && !typing()) return loadGallery(); }, function () { return 20000; });
  DL.onNet(function () { render(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { poll(); DL.flush(); } });

  /* ---------- старт ---------- */
  function showPick() {
    var m = /[?&]fmt=([a-z]+)/.exec(location.search); if (!m || !DL.tech(m[1]) || !S.me) return false;
    try { history.replaceState(null, '', location.pathname + '?show=1#/generator'); } catch (e) {}
    DL.post('update_me', { tech: m[1], step: 'generator' }).then(function (d) { applyData(d); go('generator'); }).catch(fail); return true;
  }
  function start() {
    var hash = (location.hash || '').replace(/^#\/?/, '');
    var SHOW = /[?&]show=1/.test(location.search);
    if (!DL.token()) { S.screen = hash === 'join' ? 'join' : 'welcome'; DL.api('state').then(function (s) { S.state = s; if (SHOW) { var c = s.settings || {}; if (!S.f.name) S.f.name = c.author || ''; if (!S.f.school) S.f.school = c.school || ''; S.f.agree = true; S.f.showname = false; } render(); }).catch(function () { render(); }); render(); return; }
    DL.api('me').then(function (d) {
      applyData(d);
      var seen = DL.lsGet('dl_seen_stage');
      S.screen = FLOW.indexOf(hash) >= 0 ? hash : (FLOW.indexOf(d.me.step) >= 0 ? d.me.step : 'discovery');
      if (d.me.external && S.screen === 'workshop') { DL.api('update_me', { body: { external: false } }).then(applyData).catch(function () {}); }
      ['html', 'promptText', 'ptext', 'url', 'title'].forEach(function (k) { var x = DL.lsGet('dl_f_' + k); if (x) S.f[k] = x; });
      if (S.screen === 'gallery' || S.screen === 'vote') loadGallery();
      render(); showPick();
    }).catch(function (e) { if (e.status === 401) { DL.lsDel('dl_token'); S.screen = 'welcome'; } render(); });
  }
  window.addEventListener('hashchange', function () { var h = (location.hash || '').replace(/^#\/?/, ''); if (S.me && FLOW.indexOf(h) >= 0 && h !== S.screen) { S.screen = h; if (h === 'gallery') loadGallery(); render(); } });
  start();
})();
