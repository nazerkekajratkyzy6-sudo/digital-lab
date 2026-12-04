/* Vibe Coding — Live Control (панель ведущего) */
(function () {
  var esc = DL.esc;
  var A = { ok: false, d: null, tab: 'overview', f: {}, err: '', connected: true, edit: null, last: 0 };
  var $root = document.getElementById('root');
  var TABS = [['overview', 'Шолу'], ['people', 'Қатысушылар'], ['groups', 'Іс-шара түрлері'], ['prompts', 'Промпттар'], ['ai', 'ЖИ құралдары'], ['help', 'Көмек'], ['works', 'Жұмыстар'], ['board', 'Галерея / экран'], ['vote', 'Дауыс беру'], ['cloud', 'Ойлар бұлты'], ['feedback', 'Пікірлер'], ['stages', 'Кезеңдер'], ['report', 'Есеп / экспорт'], ['settings', 'Баптаулар']];
  var STAGE_TIPS = { register: 'Тіркелу: QR арқылы', discovery: 'Дайын ресурсты көрсетіңіз', choose: 'Қатысушылар 12 іс-шара түрінің бірін таңдайды', prompt: 'Ұстаз Промпт конструкторында промпт құрастыру', refine: 'Промптты жетілдіру', build: 'ЖИ құралын таңдау және цифрлық ресурс әзірлеу', submit: 'Жұмысты жіберу', showcase: 'Жұмыстар галереясы', present: 'Жұмыстарды таныстыру', vote: 'Көрермендер таңдауы — дауыс беру', result: 'Нәтиже', resources: 'Пайдалы ресурстар', reflection: 'Ойлар бұлты', feedback: 'Кері байланыс', end: 'Қорытынды' };
  function ago(t) { var s = (Date.now() - new Date(t).getTime()) / 1000; if (s < 10) return 'сейчас'; if (s < 60) return Math.round(s) + ' с'; if (s < 3600) return Math.round(s / 60) + ' мин'; return Math.round(s / 3600) + ' ч'; }
  function hhmm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function api(a, body, query) { return DL.api(a, { body: body, query: query }); }
  function typing() { var a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $root.contains(a); }

  /* ---------- вход ---------- */
  function loginView() {
    $root.innerHTML = '<div class="wrap" style="max-width:420px"><div class="hero"><h2>Live Control</h2><p class="muted">Шеберлік сабағын басқару орталығы</p></div><div class="card">' + (A.err ? '<div class="err">' + esc(A.err) + '</div>' : '') +
      '<label class="f" for="pw">Құпиясөз / Пароль</label><input type="password" id="pw" autocomplete="current-password"><button class="btn block" style="margin-top:12px" id="loginbtn">Кіру / Войти</button></div></div>';
    var go = function () { api('admin_login', { password: document.getElementById('pw').value }).then(function () { A.err = ''; start(); }).catch(function (e) { A.err = e.message; loginView(); }); };
    document.getElementById('loginbtn').onclick = go; document.getElementById('pw').onkeydown = function (e) { if (e.keyCode === 13) go(); };
  }

  /* ---------- вспомогательные вычисления ---------- */
  function buckets(ps) {
    var b = { reg: 0, choose: 0, prompt: 0, build: 0, check: 0, publish: 0, finish: 0 };
    ps.forEach(function (p) {
      var k = 'reg';
      if (p.tech) k = 'choose'; if (p.tech && p.prompt_draft) k = 'prompt'; if (p.ai || p.external) k = 'build';
      if (p.manual_status === 'checking' || p.manual_status === 'done_check' || p.manual_status === 'html_studio') k = 'check';
      if (p.product_status === 'submitted' || p.product_status === 'revision') k = 'check'; if (p.product_status === 'approved') k = 'publish'; if (p.words_done || p.feedback_done) k = 'finish';
      b[k]++;
    });
    return b;
  }
  function barRow(label, n, total, extra) { var pct = total ? Math.round(n / total * 100) : 0; return '<tr><td style="width:190px">' + esc(label) + '</td><td><div class="bar"><i style="width:' + pct + '%"></i></div></td><td style="width:90px"><b>' + n + '</b> <span class="muted small">(' + pct + '%)</span></td>' + (extra || '') + '</tr>'; }

  /* ---------- шапка ---------- */
  function header() {
    var s = A.d.state, left = DL.timerLeft(s), helpN = A.d.help.length;
    var stageSel = '<select id="stagesel" style="width:auto;min-height:38px;padding:6px">' + DL.STAGES.map(function (x) { return '<option value="' + x[0] + '"' + (s.stage === x[0] ? ' selected' : '') + '>' + x[1] + (x[2] !== x[1] ? ' / ' + x[2] : '') + '</option>'; }).join('') + '</select>';
    return '<div class="hdr"><div class="in"><div class="row"><b style="font-size:19px">Vibe Coding — Live Control</b> <span class="live">LIVE</span><span class="grow"></span>' +
      '<span class="badge ' + (A.connected ? 'green' : 'red') + '">' + (A.connected ? 'связь есть' : 'нет связи') + '</span>' +
      (s.settings.weekFeedback ? '<a class="btn sm gold" target="_blank" rel="noopener" href="' + esc(s.settings.weekFeedback) + '">Апталық қорытынды ↗</a>' : '') + '<a class="btn sm ghost" target="_blank" href="/board.html">Доска</a><button class="btn sm ghost" data-a="logout">Выйти</button></div>' +
      '<div class="row" style="margin-top:8px"><span>Этап: <b>' + esc(DL.stageName(s.stage, 'ru')) + '</b></span>' + stageSel +
      '<span class="badge gray" id="gtimer">' + (left != null ? DL.fmtTime(left) : '—') + '</span><span class="grow"></span>' +
      '<span><b>' + s.counts.total + '</b> (онлайн ' + s.counts.online + ')</span><span>✓ работ: <b>' + s.counts.works + '</b></span><span class="' + (helpN ? 'badge red' : 'muted') + '">' + helpN + '</span></div>' +
      '<div class="row" style="margin-top:8px">' +
      '<button class="btn sm sec" data-a="stage" data-dir="prev">Артқа</button><button class="btn sm" data-a="stage" data-dir="next">Келесі кезең →</button>' +
      '<span class="small muted">Этап:</span>' + (s.timer_paused != null && !s.timer_end ? '<button class="btn sm gold" data-a="timer" data-op="resume">▶ Жалғастыру</button>' : (s.timer_end ? '<button class="btn sm sec" data-a="timer" data-op="pause">❚❚ Пауза</button>' : '<button class="btn sm sec" data-a="timer" data-op="start" data-sec="' + (s.timer_sec || 60) + '">▶ Бастау</button>')) + '<button class="btn sm ghost" data-a="timer" data-op="add" data-sec="60">+1 мин</button><button class="btn sm ghost" data-a="timer" data-op="add" data-sec="-60">−1 мин</button><button class="btn sm ghost" data-a="timer" data-op="stop">■ Аяқтау</button>' +
      '<span class="small muted" style="margin-left:10px">Жалпы:</span><span class="badge gray" id="ttimer">' + (DL.timerLeft(s, 'total_end') != null ? DL.fmtTime(DL.timerLeft(s, 'total_end')) : '—') + '</span>' + (s.total_paused != null && !s.total_end ? '<button class="btn sm gold" data-a="ttimer" data-op="resume">▶</button>' : (s.total_end ? '<button class="btn sm sec" data-a="ttimer" data-op="pause">❚❚</button>' : '<button class="btn sm sec" data-a="ttimer" data-op="start">▶ ' + ((s.settings.totalMin || 40)) + ' мин</button>')) + '<button class="btn sm ghost" data-a="ttimer" data-op="add" data-sec="120">+2</button><button class="btn sm ghost" data-a="ttimer" data-op="add" data-sec="-120">−2</button><span class="grow"></span></div><div class="row" style="margin-top:8px">' +
      '<button class="btn sm sec" data-a="board" data-screen="demo">Дайын ресурс</button><button class="btn sm sec" data-a="board" data-screen="gallery">Жұмыстарды көрсету</button>' +
      (s.voting === 'open' ? '<button class="btn sm red" data-a="voting" data-v="closed">Дауыс беруді аяқтау</button>' : '<button class="btn sm gold" data-a="voting" data-v="open">Дауыс беруді бастау</button>') +
      '<button class="btn sm sec" data-a="showres" data-v="' + (!s.results_shown) + '">' + (s.results_shown ? 'Нәтижелерді жасыру' : 'Нәтижелерді көрсету') + '</button>' +
      '<button class="btn sm sec" data-a="stage" data-stage="reflection">Ойлар бұлты</button><button class="btn sm ghost" data-a="stage" data-stage="end">Шеберлік сабағын аяқтау</button></div>' +
      '<div class="small muted" style="margin-top:4px">' + esc(STAGE_TIPS[s.stage] || '') + '</div></div></div>';
  }

  /* ---------- вкладки ---------- */
  function tabOverview() {
    var d = A.d, ps = d.participants, s = d.state, n = ps.length;
    var c = function (f) { return ps.filter(f).length; };
    var kp = [['Зарегистрировано', n], ['Подключены сейчас', s.counts.online], ['С телефона', c(function (p) { return p.device === 'phone' || p.device === 'both'; })], ['С ноутбука', c(function (p) { return p.device === 'laptop' || p.device === 'both'; })],
      ['Выбрали формат', c(function (p) { return p.tech; })], ['Заполняют конструктор', c(function (p) { return p.tech && p.prompt_draft && !p.prompt_final; })], ['Сформировали промпт', c(function (p) { return p.prompt_final; })], ['Дорабатывают промпт', c(function (p) { return p.prompt_edited; })],
      ['Выбрали ИИ-сервис', c(function (p) { return p.ai; })], ['Приступили к разработке', c(function (p) { return p.external || p.ext_count > 0 || p.manual_status; })], ['Отправили работу', d.products.length], ['Опубликовано', s.counts.works],
      ['Нуждаются в помощи', d.help.length, 1], ['Проголосовали', s.counts.voted], ['Отправили рефлексию', c(function (p) { return p.words_done; })], ['Оставили отзыв', c(function (p) { return p.feedback_done; })]];
    var h = '<div class="kpis">' + kp.map(function (k) { return '<div class="kpi' + (k[2] && k[1] ? ' warnk' : '') + '"><b>' + k[1] + '</b><span>' + k[0] + '</span></div>'; }).join('') + '</div>';
    var tc = {}; DL.TECHS.forEach(function (t) { tc[t.id] = 0; }); ps.forEach(function (p) { if (p.tech && tc[p.tech] != null) tc[p.tech]++; });
    h += '<div class="grid2"><div class="card"><h3>Іс-шара түрлері бойынша</h3><table class="t">' + DL.TECHS.map(function (t) { return barRow(DL.techName(t.id, 'kk'), tc[t.id], n); }).join('') + '</table></div>';
    var b = buckets(ps), lab = { reg: 'Регистрация', choose: 'Выбор формата', prompt: 'Промпт', build: 'Разработка', check: 'Проверка', publish: 'Публикация', finish: 'Завершение' };
    var max = Object.keys(b).reduce(function (m, k) { return b[k] > b[m] ? k : m; }, 'reg');
    h += '<div class="card"><h3>Жұмыс барысы</h3><table class="t">' + Object.keys(lab).map(function (k) { return barRow(lab[k], b[k], n); }).join('') + '</table><p class="small muted">Больше всего участников на этапе: <b>' + lab[max] + '</b> (' + b[max] + '). Все показатели — из реальных действий на платформе.</p></div></div>';
    if (d.help.length) h += '<div class="card" style="border-left:5px solid var(--red)"><h3>Просят помощь</h3>' + helpTable(d.help) + '</div>';
    return h;
  }
  function personRow(p) {
    var pr = p.prompt_final ? '<span class="badge green">дайын</span>' + (p.prompt_edited ? ' <span class="badge gray">өңделді</span>' : '') : (p.prompt_draft ? '<span class="badge gold">черновик</span>' : '—');
    var rd = { ready: 'дайын', prototype: 'прототип', unfinished: 'аяқталмаған' }[p.product_readiness] || '';
    var prod = p.product_status ? '<span class="badge ' + ({ approved: 'green', submitted: 'gold', revision: 'red', hidden: 'gray' }[p.product_status] || '') + '">' + ({ approved: 'жарияланды', submitted: 'тексеруде', revision: 'жетілдіруде', hidden: 'жасырын' }[p.product_status] || p.product_status) + '</span>' + (rd ? '<div class="small muted">' + rd + '</div>' : '') : '—';
    var link = p.product_url ? ' <a target="_blank" rel="noopener" href="' + esc(DL.safeUrl(p.product_url)) + '">↗</a>' : (p.product_has_html ? ' <a target="_blank" href="/app/' + p.product_id + '">↗</a>' : '');
    var pres = { active: 'активен', recent: 'недавно', external: 'во внешнем сервисе', lost: 'нет сигнала' }[p.presence];
    var dev = { phone: 'телефон', laptop: 'ноутбук', both: 'телефон + ноутбук' }[p.device] || esc(p.device || '');
    var st = '<span class="badge' + (p.help_open ? ' red' : '') + '">' + esc(p.status_auto) + '</span>' + (p.status_manual ? '<div class="small muted">✎ ' + esc(p.status_manual) + '</div>' : '');
    return '<tr class="' + (p.help_open ? 'hl' : '') + '"><td><a href="#" data-a="person" data-id="' + p.id + '"><b>' + esc(p.name) + '</b></a></td><td>' + esc(p.school) + '</td><td>' + esc(p.subject || '') + '</td><td>' + hhmm(p.created_at) + '</td><td>' + dev + '</td>' +
      '<td>' + (p.tech ? esc(DL.techName(p.tech, 'kk')) : '—') + '</td><td>' + esc(p.topic || '') + '</td><td class="small">' + ((p.techs || []).map(esc).join(', ') || '—') + '</td><td>' + st + '</td><td>' + pr + '</td><td>' + (p.ai ? esc(DL.aiName(p.ai)) : '—') + '</td><td>' + prod + link + '</td>' +
      '<td><span class="dot ' + p.presence + '"></span>' + ago(p.last_seen) + '<div class="small muted">' + pres + '</div></td><td>' + (p.help_open ? '<span class="badge red">иә</span>' : '—') + '</td></tr>';
  }
  function tabPeople() {
    var f = A.f, ps = A.d.participants.filter(function (p) {
      if (f.q && (p.name + ' ' + p.school).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
      if (f.school && p.school !== f.school) return false; if (f.tech && p.tech !== f.tech) return false; if (f.ai && p.ai !== f.ai) return false;
      if (f.status && p.status_auto !== f.status) return false; if (f.help && !p.help_open) return false;
      if (f.work === 'none' && p.product_status) return false; if (f.work === 'sent' && !p.product_status) return false;
      return true;
    });
    var all = A.d.participants, uniq = function (k) { var o = {}; all.forEach(function (p) { if (p[k]) o[p[k]] = 1; }); return Object.keys(o); };
    var sel = function (k, lab, opts, fn) { return '<select data-f="' + k + '" style="width:auto;min-height:38px;padding:6px"><option value="">' + lab + '</option>' + opts.map(function (o) { return '<option value="' + esc(o) + '"' + (f[k] === o ? ' selected' : '') + '>' + esc(fn ? fn(o) : o) + '</option>'; }).join('') + '</select>'; };
    var statuses = ['Тіркелді', 'Іс-шара түрі таңдалды', 'Промпт құрастыруда', 'Промпт дайын', 'ЖИ сервисінде жұмыс істеуде', 'Жұмыс жіберілді', 'Тексерілуде', 'Жарияланды', 'Көмек қажет', 'Дауыс берді', 'Рефлексия аяқталды'];
    return '<div class="row" style="margin-bottom:8px"><input type="search" data-f="q" placeholder="Поиск по имени / школе" value="' + esc(f.q || '') + '" style="max-width:260px;min-height:38px;padding:6px 10px">' + sel('school', 'Школа', uniq('school')) + sel('tech', 'Формат', DL.TECHS.map(function (t) { return t.id; }), function (o) { return DL.techName(o, 'kk'); }) + sel('ai', 'ИИ', uniq('ai'), DL.aiName) + sel('status', 'Этап/статус', statuses) +
      sel('work', 'Работа', ['sent', 'none'], function (o) { return o === 'sent' ? 'отправили' : 'не отправили'; }) + '<label><input type="checkbox" data-f="help" ' + (f.help ? 'checked' : '') + '> только помощь</label><span class="grow"></span><span class="muted small">' + ps.length + ' из ' + all.length + '</span></div>' +
      '<div class="scroll"><table class="t"><thead><tr><th>Ф.И.О.</th><th>Организация</th><th>Предмет</th><th>Регистрация</th><th>Устройства</th><th>Формат</th><th>Тема</th><th>Технологии</th><th>Текущий этап</th><th>Промпт</th><th>ИИ-сервис</th><th>Работа</th><th>Активность</th><th>Помощь</th></tr></thead><tbody>' + ps.map(personRow).join('') + '</tbody></table></div>' +
      '<p class="small muted">Автоматически подтверждённые события платформы показаны бейджами; отметки, которые участник поставил сам, — с пометкой ✎. Активность во внешних нейросетях платформа не видит. Отсутствие сигнала не означает, что человек прекратил работу.</p>';
  }
  function tabGroups() {
    var ps = A.d.participants, prods = A.d.products, n = ps.length;
    var h = '<div class="card"><h3>Іс-шара түрлері</h3><table class="t"><thead><tr><th>Формат</th><th></th><th>Участников</th><th>Промптов</th><th>Работ завершено</th></tr></thead>' + DL.TECHS.map(function (t) {
      var g = ps.filter(function (p) { return p.tech === t.id; });
      return barRow(DL.techName(t.id, 'kk'), g.length, n, '<td>' + g.filter(function (p) { return p.prompt_final; }).length + '</td><td>' + g.filter(function (p) { return p.product_status === 'approved' && p.product_readiness !== 'unfinished'; }).length + '</td>');
    }).join('') + '</table></div>';
    function cnt(list) { var o = {}; list.forEach(function (x) { if (x) o[x] = (o[x] || 0) + 1; }); return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return [k, o[k]]; }); }
    var subj = cnt(ps.map(function (p) { return p.subject; })), tech = cnt([].concat.apply([], ps.map(function (p) { return p.techs || []; }))), ai = cnt(ps.map(function (p) { return p.ai && DL.aiName(p.ai); }));
    var withT = ps.filter(function (p) { return (p.techs || []).length; }).length;
    h += '<div class="grid2"><div class="card"><h3>Предметы</h3><table class="t">' + (subj.map(function (x) { return barRow(x[0], x[1], n); }).join('') || '<tr><td class="muted">—</td></tr>') + '</table></div>' +
      '<div class="card"><h3>ИИ-сервисы</h3><table class="t">' + (ai.map(function (x) { return barRow(x[0], x[1], n); }).join('') || '<tr><td class="muted">—</td></tr>') + '</table></div></div>' +
      '<div class="card"><h3>Технологии внутри ресурсов</h3><table class="t">' + (tech.map(function (x) { return barRow(x[0], x[1], withT); }).join('') || '<tr><td class="muted">Пока нет данных из конструктора</td></tr>') + '</table><p class="small muted">Один участник может выбрать несколько технологий, поэтому сумма больше числа участников. Процент — от ' + withT + ' участников, у которых в конструкторе выбраны технологии. Отдельных групп по технологиям нет.</p></div>' +
      '<div class="kpis"><div class="kpi"><b>' + ps.filter(function (p) { return p.prompt_final; }).length + '</b><span>Промптов создано</span></div><div class="kpi"><b>' + prods.filter(function (p) { return p.status === 'approved' && p.readiness !== 'unfinished'; }).length + '</b><span>Работ завершено</span></div><div class="kpi"><b>' + prods.filter(function (p) { return p.readiness === 'unfinished'; }).length + '</b><span>Незавершённых (с промптом)</span></div></div>';
    return h;
  }
  function tabAi() {
    var ps = A.d.participants, o = {}; DL.AI.forEach(function (a) { o[a.id] = { n: 0, done: 0, ch: 0 }; });
    ps.forEach(function (p) { if (p.ai && o[p.ai]) { o[p.ai].n++; if (p.product_status === 'approved') o[p.ai].done++; o[p.ai].ch += p.ai_changes ? 1 : 0; } });
    var total = ps.filter(function (p) { return p.ai; }).length;
    return '<div class="card"><h3>ЖИ құралдары бойынша</h3><table class="t"><thead><tr><th>Сервис</th><th></th><th>Участников</th><th>Готовых продуктов</th><th>Сменили сервис</th></tr></thead>' + DL.AI.map(function (a) { return barRow(a.name, o[a.id].n, total, '<td>' + o[a.id].done + '</td><td>' + o[a.id].ch + '</td>'); }).join('') + '</table></div>' +
      '<div class="card"><h3>Кто что выбрал</h3>' + DL.AI.map(function (a) { var g = ps.filter(function (p) { return p.ai === a.id; }); return g.length ? '<p><b>' + a.name + '</b>: ' + g.map(function (p) { return esc(p.name); }).join(', ') + '</p>' : ''; }).join('') + '</div>';
  }
  function helpTable(list, done) {
    var stl = { open: ['red', 'Ожидает помощи'], helping: ['blue', 'Помощь оказывается'], solved: ['green', 'Решено'] };
    return '<table class="t"><thead><tr><th>Участник</th><th>Текущий этап</th><th>Причина</th><th>Время</th><th>Статус</th><th></th></tr></thead><tbody>' + list.map(function (h) {
      var x = stl[h.status] || ['gray', h.status];
      return '<tr><td><a href="#" data-a="person" data-id="' + h.pid + '"><b>' + esc(h.name) + '</b></a><div class="small muted">' + esc(h.school) + '</div></td><td>' + esc(DL.stageName(h.step, 'ru') !== h.step ? DL.stageName(h.step, 'ru') : (h.step || '')) + '</td><td>' + esc(DL.helpReason(h.reason, 'ru')) + (h.detail ? '<div class="small muted">' + esc(h.detail) + '</div>' : '') + '</td><td>' + hhmm(h.created_at) + ' (' + ago(h.created_at) + ')</td><td><span class="badge ' + x[0] + '">' + x[1] + '</span></td>' +
        '<td>' + (done ? '<button class="btn sm ghost" data-a="helps" data-id="' + h.id + '" data-v="open">Вернуть в очередь</button>' : (h.status !== 'helping' ? '<button class="btn sm sec" data-a="helps" data-id="' + h.id + '" data-v="helping">Помощь оказывается</button> ' : '<button class="btn sm ghost" data-a="helps" data-id="' + h.id + '" data-v="open">Ожидает</button> ') + '<button class="btn sm" data-a="helps" data-id="' + h.id + '" data-v="solved">Решено</button>') + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function tabHelp() {
    var d = A.d;
    return '<div class="card"><h3>Очередь запросов помощи</h3>' + (d.help.length ? helpTable(d.help) : '<p class="muted">Активных запросов нет.</p>') + '</div>' +
      '<div class="card"><h3>Решённые</h3>' + ((d.helpDone || []).length ? helpTable(d.helpDone, true) : '<p class="muted">—</p>') + '</div>' +
      '<div class="card"><h3>Частые затруднения</h3>' + (d.helpReasons.length ? '<table class="t">' + d.helpReasons.map(function (r) { return '<tr><td>' + esc(DL.helpReason(r.reason, 'ru')) + '</td><td><b>' + r.n + '</b></td></tr>'; }).join('') + '</table>' : '<p class="muted">—</p>') + '</div><p class="small muted">Запросы помощи не показываются на общей доске.</p>';
  }
  function tabWorks() {
    var d = A.d;
    return '<div class="scroll"><table class="t"><thead><tr><th>Автор</th><th>Название</th><th>Формат</th><th>ИИ</th><th>Формат</th><th>Статус</th><th>Проверить</th><th>Действия</th></tr></thead><tbody>' + (d.products.map(function (p) {
      var open = p.url ? '<a target="_blank" rel="noopener" href="' + esc(DL.safeUrl(p.url)) + '">Открыть ссылку ↗</a>' : (p.has_html ? '<a target="_blank" href="/app/' + p.id + '">Открыть HTML ↗</a>' : '—');
      return '<tr><td><b>' + esc(p.author) + '</b><div class="small muted">' + esc(p.school) + '</div></td><td>' + esc(p.title) + '<div class="small muted">' + esc(p.subject || '') + ' ' + esc(p.grade || '') + '</div></td><td>' + esc(DL.techName(p.tech)) + '</td><td>' + esc(DL.aiName(p.ai)) + '</td><td>' + esc(p.format) + '</td><td><span class="badge ' + ({ approved: 'green', submitted: 'gold', revision: 'red', hidden: 'gray' }[p.status] || '') + '">' + p.status + '</span>' + (p.note ? '<div class="small">' + esc(p.note) + '</div>' : '') + '</td><td>' + open + '</td>' +
        '<td><button class="btn sm" data-a="prod" data-id="' + p.id + '" data-v="approved">Одобрить</button> <button class="btn sm sec" data-a="prodnote" data-id="' + p.id + '" data-v="revision">На доработку</button> <button class="btn sm ghost" data-a="prod" data-id="' + p.id + '" data-v="hidden">Скрыть</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="muted">Работ пока нет</td></tr>') + '</tbody></table></div><p class="small muted">После одобрения работа появляется в галерее участников и на доске. Внешние ссылки открываются в отдельной вкладке.</p>';
  }
  function tabBoard() {
    var s = A.d.state, appr = A.d.products.filter(function (p) { return p.status === 'approved'; }).sort(function (a, b) { return a.author.localeCompare(b.author); });
    var scr = [['welcome', 'Титул'], ['qr', 'Қош келдіңіздер + QR тіркеу'], ['stats', 'Статистика'], ['demo', 'Дайын ресурс'], ['groups', 'Іс-шара түрлері'], ['gallery', 'Жұмыстар галереясы'], ['voting', 'Көрермендер таңдауы'], ['nominations', 'Нәтижелер'], ['ustaz', 'Пайдалы ресурстар'], ['cloud', 'Ойлар бұлты'], ['thanks', 'Қорытынды'], ['week', 'Апталық пікір QR']];
    var cur = appr.filter(function (p) { return p.id === s.board_ref; })[0];
    var onWork = ['work', 'workprompt', 'workfull', 'qrwork'].indexOf(s.board_screen) >= 0;
    return '<div class="card"><h3>Что показывать на доске</h3><p class="muted small">Сейчас на доске: <b>' + esc(s.board_screen) + '</b>. Откройте <a target="_blank" href="/board.html">/board.html</a> на интерактивной панели — экран переключается автоматически. Участники смотрят работы на своих телефонах независимо от доски.</p><div class="chips">' + scr.map(function (x) { return '<button class="chip" data-a="board" data-screen="' + x[0] + '" aria-pressed="' + (s.board_screen === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><h3>Демонстрация работ</h3><p class="small">Опубликовано: <b>' + appr.length + '</b>' + (onWork && cur ? ' · на доске: <b>' + esc(cur.title) + '</b> — ' + esc(cur.author) : '') + '</p>' +
      '<div class="row"><select id="bsel" style="max-width:420px"><option value="">— выбрать автора —</option>' + appr.map(function (p) { return '<option value="' + p.id + '"' + (s.board_ref === p.id ? ' selected' : '') + '>' + esc(p.author + ' — ' + p.title) + '</option>'; }).join('') + '</select>' +
      '<select id="btimer" style="width:auto"><option value="0">без таймера</option><option value="30">30 с</option><option value="60">60 с</option><option value="90">90 с</option><option value="120">2 мин</option></select><button class="btn sm" data-a="bshow">Открыть работу</button></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn sm sec" data-a="bseq" data-v="prev">← Предыдущая</button><button class="btn sm sec" data-a="bseq" data-v="next">Следующая →</button><button class="btn sm gold" data-a="brand">Случайная работа</button><select id="brtech" style="width:auto"><option value="">любой формат</option>' + DL.TECHS.map(function (t) { return '<option value="' + t.id + '">' + DL.techName(t.id, 'kk') + '</option>'; }).join('') + '</select></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn sm sec" data-a="bmode" data-v="work"' + (cur ? '' : ' disabled') + '>Работа</button><button class="btn sm sec" data-a="bmode" data-v="workprompt"' + (cur ? '' : ' disabled') + '>Промпт</button><button class="btn sm sec" data-a="bmode" data-v="workfull"' + (cur ? '' : ' disabled') + '>Полный экран</button><button class="btn sm sec" data-a="bmode" data-v="qrwork"' + (cur ? '' : ' disabled') + '>QR работы</button><button class="btn sm ghost" data-a="board" data-screen="gallery">← В галерею</button></div>' +
      '<p class="small muted">«По порядку» идёт по номеру регистрации. Случайный выбор не повторяет показанные работы, пока остаются непоказанные. Внешние сайты могут запрещать встраивание — тогда работа открывается кнопкой на доске.</p></div>';
  }
  function tabVote() {
    var d = A.d, s = d.state, noms = s.settings.noms, byId = {}; d.products.forEach(function (p) { byId[p.id] = p; });
    return '<div class="card"><h3>Цифрлық идеялар фестивалі</h3><p>Статус: <span class="badge ' + (s.voting === 'open' ? 'green' : 'gray') + '">' + (s.voting === 'open' ? 'голосование идёт' : 'закрыто') + '</span> · проголосовали: <b>' + s.counts.voted + '</b> из ' + s.counts.total + ' · результаты на доске: <b>' + (s.results_shown ? 'показаны' : 'скрыты') + '</b></p>' +
      '<div class="row"><button class="btn gold" data-a="voting" data-v="open">Дауыс беруді бастау</button><button class="btn red" data-a="voting" data-v="closed">Дауыс беруді аяқтау</button><button class="btn sec" data-a="showres" data-v="' + (!s.results_shown) + '">' + (s.results_shown ? 'Нәтижелерді жасыру' : 'Нәтижелерді көрсету') + '</button><button class="btn sec" data-a="board" data-screen="nominations">Номинации на доску</button></div></div>' +
      '<div class="card"><h3>Промежуточные голоса (видны только вам)</h3>' + noms.map(function (n) { var rows = d.tallies.filter(function (t) { return t.nomination === n.id; }); return '<p><b>' + esc(n.name) + '</b>: ' + (rows.map(function (r) { return esc(byId[r.product_id] ? byId[r.product_id].title : '?') + ' — ' + r.n; }).join('; ') || '—') + '</p>'; }).join('') + '</div>' +
      '<div class="card"><h3>Победители по номинациям</h3>' + d.winners.map(function (n) { return '<p><b>' + esc(n.name) + '</b>: ' + (n.winners.map(function (w) { return esc(w.title) + ' — ' + esc(w.author); }).join('; ') || '—') + '</p>'; }).join('') + '<p class="small muted">При равенстве голосов — совместные победители. Подсчёт выполняется на сервере. Публичного рейтинга и последних мест нет.</p></div>';
  }
  function tabCloud() {
    var d = A.d, s = d.state;
    return '<div class="card"><h3>Ойлар бұлты</h3><div class="row"><button class="btn sec" data-a="board" data-screen="cloud">Экранда көрсету</button><button class="btn sec" data-a="cloudpng">PNG жүктеу</button><button class="btn sec" data-a="stage" data-stage="reflection">Запустить рефлексию</button><button class="btn ' + (s.cloud_frozen ? 'gold' : 'sec') + '" data-a="freeze" data-v="' + (!s.cloud_frozen) + '">' + (s.cloud_frozen ? 'Возобновить обновление' : 'Остановить обновление') + '</button><a class="btn sec" href="/api/a_export?kind=words">CSV</a></div>' +
      '<p class="muted small">Модерация: скройте неподходящие ответы (кликните по слову). Имена авторов не хранятся в облаке.</p><div>' + (d.words.map(function (w) { return '<button class="chip" style="' + (w.hidden ? 'opacity:.45;text-decoration:line-through' : '') + '" data-a="word" data-id="' + w.id + '" data-v="' + (!w.hidden) + '">' + esc(w.word) + '</button> '; }).join('') || '<span class="muted">Слов пока нет</span>') + '</div></div>';
  }

  function tabPrompts() {
    var ps = A.d.participants.filter(function (p) { return p.prompt_draft || p.prompt_final; });
    return '<div class="card"><h3>Промпттар</h3><p class="muted small">Промпт мәтінін көру үшін қатысушының атын басыңыз.</p><table class="t"><thead><tr><th>Қатысушы</th><th>Формат</th><th>Тақырып</th><th>Күйі</th><th>ЖИ құралы</th></tr></thead><tbody>' + (ps.map(function (p) { return '<tr><td><a href="#" data-a="person" data-id="' + p.id + '"><b>' + esc(p.name) + '</b></a><div class="small muted">' + esc(p.school) + '</div></td><td>' + esc(p.tech ? DL.techName(p.tech) : '—') + '</td><td>' + esc(p.topic || '') + '</td><td>' + (p.prompt_final ? '<span class="badge green">дайын</span>' : '<span class="badge gold">жоба</span>') + '</td><td>' + esc(p.ai ? DL.aiName(p.ai) : '—') + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="muted">Әзірге промпт жоқ</td></tr>') + '</tbody></table></div>';
  }
  function tabStages() {
    var s = A.d.state, e = s.settings.timings || {};
    return '<div class="card"><h3>Кезеңдерді басқару</h3><p class="muted small">Кезеңді тек жүргізуші ауыстырады. Таймер аяқталғанда кезең өздігінен ауыспайды.</p><table class="t"><thead><tr><th>Кезең</th><th>Ұзақтығы</th><th></th></tr></thead><tbody>' + DL.STAGES.map(function (x) { return '<tr' + (s.stage === x[0] ? ' class="hl"' : '') + '><td><b>' + esc(x[1]) + '</b><div class="small muted">' + esc(STAGE_TIPS[x[0]] || '') + '</div></td><td>' + (e[x[0]] ? Math.round(e[x[0]] / 60 * 10) / 10 + ' мин' : '—') + '</td><td><button class="btn sm ' + (s.stage === x[0] ? '' : 'sec') + '" data-a="stage" data-stage="' + x[0] + '">' + (s.stage === x[0] ? 'Қазір осы кезең' : 'Ауысу') + '</button>' + (e[x[0]] ? ' <button class="btn sm ghost" data-a="timer" data-op="start" data-sec="' + e[x[0]] + '">Таймер</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function exportCloud() { DL.api('cloud').then(function (r) { drawPng((r.words || []).slice(0, 60)); }); }
  function drawPng(ws) {
    if (!ws.length) { DL.toast('Сөздер жоқ'); return; }
    var W = 1600, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H); var max = ws[0].c, min = ws[ws.length - 1].c, cols = ['#2563EB', '#1D4ED8', '#0F172A', '#64748B'], placed = [];
    ws.forEach(function (w, i) {
      var sc = max === min ? 1 : .4 + .6 * (w.c - min) / (max - min), size = Math.round(34 + 90 * sc * sc); x.font = '700 ' + size + 'px Arial'; var tw = x.measureText(w.w).width, th = size, a = 0, r = 0, px, py, ok = false, t = 0;
      while (!ok && t < 3000) { px = W / 2 + r * Math.cos(a) * 1.8 - tw / 2; py = H / 2 + r * Math.sin(a) + th / 2; ok = px > 10 && px + tw < W - 10 && py - th > 10 && py < H - 10 && !placed.some(function (q) { return !(px + tw < q[0] || px > q[0] + q[2] || py < q[1] - q[3] || py - th > q[1]); }); a += .35; r += .6; t++; }
      if (ok) { placed.push([px, py, tw, th]); x.fillStyle = cols[i % cols.length]; x.fillText(w.w, px, py); }
    });
    var l = document.createElement('a'); l.href = c.toDataURL('image/png'); l.download = 'oilar-bulty.png'; document.body.appendChild(l); l.click(); l.remove();
  }
  function tabFeedback() {
    var fb = A.d.feedback, rated = fb.filter(function (x) { return x.useful; });
    var avg = rated.length ? (rated.reduce(function (s, x) { return s + x.useful; }, 0) / rated.length).toFixed(2) : '—';
    var dist = [1, 2, 3, 4, 5].map(function (k) { return rated.filter(function (x) { return x.useful === k; }).length; });
    return '<div class="kpis"><div class="kpi"><b>' + fb.length + '</b><span>Отзывов</span></div><div class="kpi"><b>' + avg + '</b><span>Полезность (1–5)</span></div></div>' +
      '<div class="card"><h3>Оценки</h3><table class="t">' + dist.map(function (n, i) { return barRow(String(i + 1), n, rated.length); }).join('') + '</table></div>' +
      '<div class="card"><h3>Ұсыныстар мен пікірлер</h3>' + (fb.filter(function (x) { return x.liked || x.suggestion; }).map(function (x) { return '<div style="border-bottom:1px solid var(--line);padding:6px 0"><span class="small muted">' + hhmm(x.created_at) + (x.useful ? ' · ' + x.useful + '/5' : '') + '</span><br>' + esc(x.suggestion || x.liked) + '</div>'; }).join('') || '—') + '<p class="small muted">Отзывы анонимны и не выводятся на общий экран.</p></div>';
  }
  function tabReport() {
    var d = A.d, ps = d.participants, n = ps.length;
    return '<div class="card"><h3>Итоговая аналитика</h3><table class="t"><tbody>' +
      [['Зарегистрировано педагогов', n], ['Промптов создано', ps.filter(function (p) { return p.prompt_final; }).length], ['Работ отправлено', d.products.length], ['Опубликовано', d.state.counts.works], ['Готовых ресурсов', d.state.counts.ready || 0], ['Незавершённые (с промптом)', d.products.filter(function (p) { return p.readiness === 'unfinished'; }).length], ['Запросов помощи', d.helpReasons.reduce(function (s, r) { return s + r.n; }, 0)], ['Проголосовали', d.state.counts.voted], ['Воздержались', d.state.counts.abstained || 0], ['Ответов в облаке', ps.filter(function (p) { return p.words_done; }).length], ['Отзывов', d.feedback.length]].map(function (r) { return '<tr><td>' + r[0] + '</td><td><b>' + r[1] + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="card"><h3>Экспорт (CSV для Excel, UTF-8)</h3><div class="row">' + [['participants', 'Участники (формат, тема, технологии, ИИ, статусы)'], ['prompts', 'Промпты'], ['products', 'Работы и ссылки'], ['votes', 'Результаты голосования'], ['feedback', 'Обратная связь'], ['words', 'Облако слов'], ['help', 'Запросы помощи']].map(function (x) { return '<a class="btn sec" href="/api/a_export?kind=' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div><p class="small muted">Токены и технические ключи в экспорт не попадают. Для PDF-отчёта используйте «Печать» браузера на этой вкладке.</p></div>';
  }
  function tabSettings() {
    var s = A.d.state.settings, e = A.edit || (A.edit = JSON.parse(JSON.stringify(s)));
    var inp = function (k, label, ph) { return '<label class="f">' + label + '</label><input type="text" data-s="' + k + '" value="' + esc(e[k] || '') + '" placeholder="' + esc(ph || '') + '">'; };
    return '<div class="card"><h3>Мероприятие</h3>' + inp('title', 'Название') + inp('org', 'Ұйым') + inp('school', 'Мектеп') + inp('date', 'Күні') + inp('time', 'Уақыты') + inp('seminar', 'Апталық / семинар') + inp('topic', 'Тема мастер-класса') + inp('author', 'Автор (титулда)') + inp('goal', 'Мақсаты') + inp('totalMin', 'Жалпы ұзақтығы (минут)', '40') + '</div>' +
      '<div class="card"><h3>Ұстаз Промпт</h3>' + inp('ustazSite', 'Оригинал сайт «Ұстаз Промпт» (Пайдалы ресурстар және қорытынды экран)', 'https://…') + inp('ustazBase', 'Мастер-класс конструкторы (жол)', '/ustaz/') + inp('weekFeedback', 'Апталық қорытындысы — пікір сайты (QR)', 'https://…') + '<p class="small muted">Жұмыс кезінде қатысушылар /ustaz/?mode=masterclass ашады. Оригинал сайт тек «Пайдалы ресурстар» мен қорытынды экранда көрсетіледі. Конструкторды жаңарту үшін public/ustaz/index.html файлын ауыстырыңыз (соңында masterclass.js жолы қалуы керек).</p></div>' +
      '<div class="card"><h3>Цифрлық сабақ үлгілері</h3><p class="small muted">Біріншісі — негізгі үлгі, қалғандары — қосымша тізімде. Сабақтар өзгертілмейді, тек ашылады.</p>' + (e.lessons || []).map(function (x, i) { return '<div class="row" style="margin:6px 0">' + ['title:Атауы', 'subject:Пән', 'grade:Сынып', 'topic:Тақырып', 'desc:Сипаттама', 'url:Сілтеме https://…'].map(function (f) { var k = f.split(':')[0]; return '<input type="text" data-ed="' + i + ':' + k + '" value="' + esc(x[k] || '') + '" placeholder="' + esc(f.slice(k.length + 1)) + '" style="max-width:' + (k === 'grade' ? 90 : 190) + 'px">'; }).join('') + '<button class="btn sm ghost" data-a="eddel" data-i="' + i + '">✕</button></div>'; }).join('') + '<button class="btn sm sec" data-a="edadd">+ Сабақ қосу</button></div>' +
      '<div class="card"><h3>Номинации</h3>' + (e.noms || []).map(function (x, i) { return '<div class="row" style="margin:6px 0"><input type="text" data-nm="' + i + '" value="' + esc(x.name) + '" class="grow"><button class="btn sm ghost" data-a="nmdel" data-i="' + i + '">✕</button></div>'; }).join('') + '<button class="btn sm sec" data-a="nmadd">+ Номинация</button> <span class="small muted">быстрый режим: оставьте 1–2 номинации</span></div>' +
      '<div class="card"><h3>Длительность этапов (секунды)</h3><div class="row">' + Object.keys(e.timings || {}).map(function (k) { return '<label style="width:130px" class="small">' + esc(DL.stageName(k, 'ru')) + '<input type="number" data-tm="' + k + '" value="' + e.timings[k] + '" style="min-height:38px"></label>'; }).join('') + '</div></div>' +
      '<button class="btn gold" data-a="savesettings">Сохранить настройки</button><span id="setmsg" class="small"></span>' +
      '<div class="card" style="margin-top:20px"><h3>Жаңа іс-шара және архив</h3><p class="small muted">Ағымдағы нәтижелер (қатысушылар, промпттар, жұмыстар, дауыстар, пікірлер, облако) архивке сақталады, содан кейін жаңа іс-шара таза басталады. Баптаулар (сабақтар, сілтемелер, тайминг) сақталады. Іс-шаралар деректері араласпайды.</p><div class="row"><button class="btn gold" data-a="archive">Архивтеу және жаңа іс-шара бастау…</button></div>' + ((A.d.archives || []).length ? '<table class="t" style="margin-top:10px"><thead><tr><th>№</th><th>Іс-шара</th><th>Күні</th><th>Қатысушы</th><th>Жұмыс</th><th>Архивтелді</th><th></th></tr></thead><tbody>' + A.d.archives.map(function (r) { return '<tr><td>' + r.id + '</td><td>' + esc(r.title || '') + '</td><td>' + esc(r.event_date || '') + '</td><td>' + r.participants + '</td><td>' + r.works + '</td><td>' + hhmm(r.created_at) + ' ' + new Date(r.created_at).toLocaleDateString() + '</td><td><a class="btn sm sec" href="/api/a_archive_get?id=' + r.id + '">JSON</a></td></tr>'; }).join('') + '</tbody></table>' : '<p class="small muted">Архив бос.</p>') + '</div>' +
      '<div class="card" style="margin-top:20px;border-color:var(--red)"><h3>Опасная зона</h3><div class="row"><button class="btn sec" data-a="close" data-v="' + (!A.d.state.closed) + '">' + (A.d.state.closed ? 'Открыть регистрацию' : 'Закрыть регистрацию') + '</button><button class="btn red" data-a="reset">Очистить данные мероприятия…</button></div><p class="small muted">Перед очисткой выгрузите CSV. Для нового мероприятия измените название, дату, ссылки и номинации выше.</p></div>';
  }

  /* ---------- отрисовка ---------- */
  function render() {
    if (!A.d) return;
    var tabs = '<div class="tabs">' + TABS.map(function (t) { var badge = t[0] === 'help' && A.d.help.length ? ' (' + A.d.help.length + ')' : ''; return '<button class="' + (A.tab === t[0] ? 'on' : '') + '" data-a="tab" data-v="' + t[0] + '">' + t[1] + badge + '</button>'; }).join('') + '</div>';
    var fn = { overview: tabOverview, people: tabPeople, groups: tabGroups, ai: tabAi, help: tabHelp, works: tabWorks, board: tabBoard, vote: tabVote, cloud: tabCloud, prompts: tabPrompts, stages: tabStages, feedback: tabFeedback, report: tabReport, settings: tabSettings }[A.tab];
    $root.innerHTML = header() + '<div class="wrapw">' + tabs + (A.err ? '<div class="err">' + esc(A.err) + '</div>' : '') + fn() + '</div>';
    var ss = document.getElementById('stagesel'); if (ss) ss.onchange = function () { act('stage', { stage: ss.value }); };
  }
  function modal(html) { document.getElementById('modalwrap').innerHTML = '<div class="modal-bg" data-a="mbg"><div class="modal">' + html + '<div style="margin-top:12px"><button class="btn ghost block" data-a="mclose">Закрыть</button></div></div></div>'; }

  function load() {
    return api('a_dash').then(function (d) { A.d = d; A.connected = true; A.last = Date.now(); if (!typing() && !document.getElementById('modalwrap').firstChild) render(); else { var t = document.getElementById('gtimer'); } }).catch(function (e) { if (e.status === 401) { A.ok = false; loginView(); return; } A.connected = false; var b = document.querySelector('.hdr .badge'); if (b) { b.className = 'badge red'; b.textContent = 'нет связи'; } });
  }
  function act(a, body, then) { return api(a, body).then(function (r) { A.err = ''; load(); if (then) then(r); }).catch(function (e) { A.err = e.message; render(); }); }

  function readSettings() {
    var e = A.edit; if (!e) return null;
    document.querySelectorAll('[data-s]').forEach(function (i) { e[i.getAttribute('data-s')] = i.value.trim(); });
    document.querySelectorAll('[data-ed]').forEach(function (i) { var p = i.getAttribute('data-ed').split(':'); e.lessons[+p[0]][p[1]] = i.value.trim(); });
    document.querySelectorAll('[data-nm]').forEach(function (i) { e.noms[+i.getAttribute('data-nm')].name = i.value.trim(); });
    document.querySelectorAll('[data-tm]').forEach(function (i) { e.timings[i.getAttribute('data-tm')] = parseInt(i.value, 10) || 0; });
    return e;
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target; while (el && el !== document && !(el.getAttribute && el.getAttribute('data-a'))) el = el.parentNode;
    if (!el || el === document) return;
    var a = el.getAttribute('data-a'), v = el.getAttribute('data-v'), id = el.getAttribute('data-id');
    if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
    switch (a) {
      case 'tab': readSettings(); A.tab = v; render(); break;
      case 'logout': api('admin_logout', {}).then(function () { A.ok = false; A.d = null; loginView(); }); break;
      case 'stage': act('a_stage', el.getAttribute('data-dir') ? { dir: el.getAttribute('data-dir') } : { stage: el.getAttribute('data-stage') }); break;
      case 'timer': act('a_timer', { op: el.getAttribute('data-op'), sec: parseInt(el.getAttribute('data-sec'), 10) || 0 }); break;
      case 'ttimer': act('a_timer', { which: 'total', op: el.getAttribute('data-op'), sec: parseInt(el.getAttribute('data-sec'), 10) || 0 }); break;
      case 'bseq': act('a_seq', { dir: v, timer: document.getElementById('btimer').value }); break;
      case 'bmode': var cr = A.d.state.board_ref || document.getElementById('bsel').value; if (cr) act('a_board', { screen: v, ref: cr }); break;
      case 'archive': var cf = window.prompt('Ағымдағы нәтижелер архивке сақталып, жаңа іс-шара басталады. Растау үшін ARCHIVE деп жазыңыз'); if (cf) act('a_archive', { confirm: cf }, function () { DL.toast('Архивтелді. Жаңа іс-шара дайын'); A.edit = null; }); break;
      case 'board': act('a_board', { screen: el.getAttribute('data-screen') }); break;
      case 'voting': act('a_voting', { voting: v }); break;
      case 'showres': act('a_voting', { results_shown: v === 'true' }); break;
      case 'helps': act('a_help', { id: id, status: v }); break;
      case 'prod': act('a_product', { id: id, status: v, note: '' }); break;
      case 'prodnote': var note = window.prompt('Комментарий автору (что доработать):', ''); if (note !== null) act('a_product', { id: id, status: v, note: note }); break;
      case 'word': act('a_word', { id: id, hidden: v === 'true' }); break;
      case 'freeze': act('a_cloud', { frozen: v === 'true' }); break;
      case 'close': act('a_close', { closed: v === 'true' }); break;
      case 'bshow': var sel = document.getElementById('bsel').value; if (sel) act('a_board', { screen: 'work', ref: sel, timer: document.getElementById('btimer').value }); break;
      case 'bqr': var s2 = document.getElementById('bsel').value; if (s2) act('a_board', { screen: 'qrwork', ref: s2 }); break;
      case 'brand': act('a_random', { tech: document.getElementById('brtech').value, timer: document.getElementById('btimer').value }); break;
            case 'person': api('a_participant', null, { id: id }).then(personModal); break;
      case 'cloudpng': exportCloud(); break;
      case 'edadd': readSettings(); A.edit.lessons = A.edit.lessons || []; A.edit.lessons.push({ title: '', subject: '', grade: '', topic: '', desc: '', url: '' }); render(); break;
      case 'eddel': readSettings(); A.edit.lessons.splice(+el.getAttribute('data-i'), 1); render(); break;
      case 'nmadd': readSettings(); A.edit.noms.push({ id: 'n' + Date.now().toString(36), name: '' }); render(); break;
      case 'nmdel': readSettings(); A.edit.noms.splice(+el.getAttribute('data-i'), 1); render(); break;
      case 'savesettings':
        var e = readSettings(); api('a_settings', e).then(function () { A.edit = null; A.err = ''; load(); DL.toast('Сохранено'); }).catch(function (er) { A.err = er.message; render(); }); break;
      case 'reset': var c = window.prompt('Все участники, работы, голоса и слова будут удалены. Для подтверждения введите RESET'); if (c) act('a_reset', { confirm: c }, function () { DL.toast('Данные очищены'); }); break;
      case 'delp': if (window.confirm('Удалить участника и его данные?')) api('a_delete_participant', { id: id }).then(function () { document.getElementById('modalwrap').innerHTML = ''; load(); }); break;
      case 'mbg': if (ev.target === el) document.getElementById('modalwrap').innerHTML = ''; break;
      case 'mclose': document.getElementById('modalwrap').innerHTML = ''; break;
    }
  });
  document.addEventListener('input', function (ev) { var k = ev.target.getAttribute && ev.target.getAttribute('data-f'); if (k) { A.f[k] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value; if (ev.target.type === 'search') { var p = ev.target.selectionStart; render(); var ni = document.querySelector('[data-f="q"]'); if (ni) { ni.focus(); try { ni.setSelectionRange(p, p); } catch (e) {} } } } });
  document.addEventListener('change', function (ev) { var k = ev.target.getAttribute && ev.target.getAttribute('data-f'); if (k) { A.f[k] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value; render(); } });

  function personModal(r) {
    var p = r.p, evn = { register: 'Регистрация', tech: 'Выбор формата', prompt_draft: 'Черновик промпта (автосохранение)', prompt_final: 'Промпт сохранён', ai: 'Выбор ИИ-сервиса', external: 'Открыт внешний ИИ-сервис', help: 'Запрос помощи', submit: 'Отправка работы', vote_lock: 'Голос отправлен', vote_abstain: 'Воздержался', words: 'Облако слов', feedback: 'Обратная связь', join_device: 'Подключено второе устройство' };
    var pm = r.prompts.filter(function (x) { return x.tech === p.tech; })[0] || r.prompts[0], lc = pm && pm.params && pm.params.lc, ev = (lc && lc.ev) || {};
    var techs = []; try { techs = JSON.parse((pm && pm.techs) || '[]'); } catch (e) {}
    var row = function (a, b) { return b ? '<tr><th style="position:static;text-transform:none;width:36%">' + a + '</th><td>' + b + '</td></tr>' : ''; };
    var dev = { phone: 'телефон', laptop: 'ноутбук', both: 'телефон + ноутбук' }[p.device] || esc(p.device || '');
    var setH = lc ? '<table class="t"><tbody>' + row('Профиль', esc(DL.techName(lc.profile || p.tech, 'kk'))) + row('Режим', lc.mode === 'pro' ? 'профессиональный' : 'быстрый') + row('Тема', esc(ev.topic || '')) + row('Предмет', esc(ev.subject || '')) + row('Класс / аудитория', esc(ev.grade || '')) + row('Длительность', esc(ev.duration ? ev.duration + ' мин' : '')) + row('Язык', esc(ev.lang || '')) + row('Этапов', (lc.stages || []).length ? String(lc.stages.length) : '') + row('Технологии', techs.map(esc).join(', ')) + '</tbody></table>' : '<p class="muted small">Настройки конструктора ещё не сохранены.</p>';
    var rd = r.product ? ({ ready: 'готовый ресурс', prototype: 'рабочий прототип', unfinished: 'не завершён' }[r.product.readiness] || '') : '';
    modal('<h3>' + esc(p.name) + '</h3><table class="t"><tbody>' + row('Организация', esc(p.school)) + row('Предмет', esc(p.subject || '')) + row('Регистрация', hhmm(p.created_at)) + row('Устройства', dev) + row('Последняя активность', ago(p.last_seen)) + row('Формат', esc(p.tech ? DL.techName(p.tech, 'kk') : '—')) + row('ИИ-сервис', esc(p.ai ? DL.aiName(p.ai) : '—')) + '</tbody></table>' +
      '<h3>Настройки конструктора</h3>' + setH +
      (pm ? '<h3>Первоначальный промпт</h3><pre class="prompt" style="max-height:200px;overflow:auto">' + esc(pm.original || '—') + '</pre><h3>Финальный промпт ' + (pm.is_final ? '<span class="badge green">финальный</span>' : '<span class="badge gold">черновик</span>') + '</h3><pre class="prompt" style="max-height:240px;overflow:auto">' + esc(pm.final_text || '—') + '</pre>' : '<p class="muted">Промпта пока нет</p>') +
      '<h3>Работа</h3>' + (r.product ? '<p><b>' + esc(r.product.title) + '</b> · ' + esc(r.product.status) + (rd ? ' · ' + rd : '') + ' ' + (r.product.url ? '<a target="_blank" rel="noopener" href="' + esc(DL.safeUrl(r.product.url)) + '">ссылка ↗</a>' : (r.product.has_html ? '<a target="_blank" href="/app/' + r.product.id + '">HTML ↗</a>' : '')) + '</p>' : '<p class="muted">Работа ещё не отправлена</p>') +
      (r.help.length ? '<h3>Запросы помощи</h3>' + r.help.map(function (h) { return '<div class="small">' + hhmm(h.created_at) + ' — ' + esc(DL.helpReason(h.reason, 'ru')) + ' (' + h.status + ')' + (h.detail ? ': ' + esc(h.detail) : '') + '</div>'; }).join('') : '') +
      '<h3>История действий на платформе</h3>' + r.activity.map(function (a) { return '<div class="small">' + hhmm(a.at) + ' — ' + esc(evn[a.type] || a.type) + (a.data && a.data.to ? ': ' + esc(DL.techName(a.data.to, 'kk') !== '—' ? DL.techName(a.data.to, 'kk') : a.data.to) : '') + (a.data && a.data.ai ? ': ' + esc(DL.aiName(a.data.ai)) : '') + '</div>'; }).join('') +
      '<p class="small muted">Показаны только события внутри платформы. Содержимое внешних чатов (Claude, ChatGPT, Gemini) и экран участника платформе недоступны.</p><button class="btn sm red" data-a="delp" data-id="' + p.id + '">Удалить данные участника</button>');
  }
  function start() { api('admin_check').then(function (r) { if (r.admin) { A.ok = true; load(); } else loginView(); }).catch(function () { loginView(); }); }
  start();
})();
