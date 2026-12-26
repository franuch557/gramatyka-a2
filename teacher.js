(() => {
  const { sections } = window.WORKBOOK, TOTAL = 720, SESSION = 'gramatyka-a2-nauczyciel', DAY = 864e5;
  const TYPES = { A: 'Test ABCD', B: 'Luki', C: 'Tłumaczenia' };
  const main = document.getElementById('main'), out = document.getElementById('logout');
  const tasks = new Map();
  sections.forEach(s => 'ABC'.split('').forEach(p => s[p].forEach((t, i) => tasks.set(`${s.id}${p}${i + 1}`, { ...t, s, p, n: i + 1 }))));

  // ---------- helpers ----------
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
  const share = (a, b) => b ? Math.round(a / b * 100) : null;
  const pct = v => v === null ? '<span class="none">–</span>' : v + '%';
  const nice = c => c.replace(/(.{4})/, '$1-');
  const date = t => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const bar = (ok, bad, total) => `<span class="bar" role="img" aria-label="Dobrze: ${ok}, źle: ${bad}, niezrobione: ${total - ok - bad}"><i class="ok" style="width:${ok / total * 100}%"></i><i class="bad" style="width:${bad / total * 100}%"></i></span>`;
  const legend = '<div class="legend"><span><i class="ok"></i>dobrze</span><span><i class="bad"></i>źle</span><span><i></i>niezrobione</span></div>';
  const tile = (label, value, note = '') => `<div><dt>${label}</dt><dd>${value}</dd><span>${note}</span></div>`;
  const $ = id => document.getElementById(id);

  // ---------- session ----------
  let session = null; try { session = JSON.parse(localStorage.getItem(SESSION)); } catch (e) { /* log in again */ }
  const keep = s => {
    session = s && { access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 };
    try { session ? localStorage.setItem(SESSION, JSON.stringify(session)) : localStorage.removeItem(SESSION); } catch (e) { /* storage is off: the session lasts until the page closes */ }
  };
  let renewing = null;
  async function token() {
    if (session.until - Date.now() > 60000) return session.access;
    renewing = renewing || Api.call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh } }).then(keep).finally(() => { renewing = null; });
    try { await renewing; } catch (e) { throw e.offline || e.status >= 500 ? e : { status: 401 }; }
    return session.access;
  }
  const rpc = async (name, body) => Api.rpc(name, body, { token: await token() });
  const table = async (path, method, body) => Api.call(`/rest/v1/${path}`, { method, body, token: await token(), headers: { Prefer: 'return=representation' } });

  // The same accounts as in the Matura 2027 app: the login name is stored as an address, no e-mail is ever sent.
  const PL = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'x', ż: 'z' };
  const norm = u => u.trim().normalize('NFC').toLowerCase();
  const address = u => [...norm(u)].map(c => PL[c] ? '+' + PL[c] : c).join('') + '@konto.matura2027.app';
  const signIn = async (user, password) => keep(await Api.call('/auth/v1/token?grant_type=password', { body: { email: address(user), password } }));

  const why = e => e.offline ? 'Brak internetu. Sprawdź połączenie.' : /too many classes/.test(e.message) ? 'Możesz mieć najwyżej 20 klas.' : /too many students/.test(e.message) ? 'Klasa może mieć najwyżej 60 uczniów.' : 'Serwer nie odpowiedział. Spróbuj za chwilę.';

  function login(create) {
    out.hidden = true;
    main.innerHTML = `<h1>${create ? 'Załóż konto nauczyciela' : 'Zaloguj się'}</h1>
      <p class="lead">${create ? 'Nie podajesz maila, więc zapisz hasło: nie da się go odzyskać na stronie.' : 'Panel pokazuje wyniki i postępy uczniów z Twoich klas.'}</p>
      <form id="auth" class="form stack"><label for="user">Nazwa użytkownika</label><input id="user" autocomplete="username" autocapitalize="off" spellcheck="false" required>
        <label for="pass">Hasło</label><input id="pass" type="password" autocomplete="${create ? 'new-password' : 'current-password'}" required>
        <button class="btn">${create ? 'Załóż konto' : 'Zaloguj'}</button></form>
      <p id="msg" role="status"></p><p><button type="button" class="link" id="swap">${create ? 'Mam już konto' : 'Nie mam konta, chcę je założyć'}</button></p>
      <p class="hint">Konto z aplikacji Matura 2027 działa też tutaj.</p>`;
    $('swap').onclick = () => login(!create);
    $('auth').onsubmit = async e => {
      e.preventDefault();
      const user = norm($('user').value), pass = $('pass').value, b = e.target.querySelector('button'), msg = t => { $('msg').textContent = t; b.disabled = false; };
      if (create && !/^[a-z0-9ąćęłńóśźż][a-z0-9ąćęłńóśźż_.-]{2,29}$/.test(user)) return msg('Nazwa: 3–30 znaków, litery, cyfry, kropka, myślnik lub podkreślnik.');
      if (create && pass.length < 8) return msg('Hasło musi mieć co najmniej 8 znaków.');
      b.disabled = true;
      try {
        if (create) await Api.call('/functions/v1/rejestracja', { body: { username: user, password: pass } });
        await signIn(user, pass); route();
      } catch (x) { msg(x.message === 'zajeta' ? 'Ta nazwa jest zajęta. Wybierz inną.' : x.status === 400 ? 'Zła nazwa użytkownika albo hasło.' : why(x)); }
    };
  }

  // ---------- classes ----------
  async function classes() {
    const list = await table('grammar_classes?select=id,name,grammar_students(count)&order=name', 'GET');
    return () => {
      main.innerHTML = `<h1>Twoje klasy</h1>${list.length ? `<ul class="types plain">${list.map(c => `<li><a href="#/klasa/${c.id}"><b>${esc(c.name)}</b><span class="count">${plural(c.grammar_students[0].count, 'uczeń', 'uczniów', 'uczniów')}</span></a></li>`).join('')}</ul>` : '<p class="lead">Załóż pierwszą klasę, a potem dodaj do niej uczniów. Każdy dostanie własny kod.</p>'}
        <h2>Nowa klasa</h2><form id="new" class="form"><label for="name">Nazwa</label><input id="name" maxlength="60" placeholder="np. 2b, grupa pierwsza" required><button class="btn">Załóż klasę</button></form><p id="msg" role="status"></p>`;
      $('new').onsubmit = async e => {
        e.preventDefault(); const name = $('name').value.trim(); if (!name) return;
        try { const [c] = await table('grammar_classes', 'POST', { name }); location.hash = `#/klasa/${c.id}/uczniowie`; } catch (x) { fail(x, $('msg')); }
      };
    };
  }

  const sums = s => Object.values(s.sections).reduce((a, x) => a.map((v, i) => v + x[i]), [0, 0, 0, 0]); // done, right, right at first try, tries
  const weakest = s => Object.entries(s.sections).filter(([, x]) => x[0] >= 10).map(([id, x]) => ({ id: +id, v: share(x[1], x[0]) })).sort((a, b) => a.v - b.v)[0];
  const title = id => sections.find(s => s.id === +id).title;
  const SORT = {
    name: ['Imię', () => 0],
    weak: ['Najniższy wynik', (a, b) => (a.pct ?? 101) - (b.pct ?? 101)],
    done: ['Najwięcej zrobione', (a, b) => b.sum[0] - a.sum[0]],
    last: ['Ostatnio ćwiczył(a)', (a, b) => new Date(b.last || 0) - new Date(a.last || 0)]
  };
  let sort = 'name';

  async function getClass(id) {
    const [[c], list] = await Promise.all([table(`grammar_classes?id=eq.${encodeURIComponent(id)}&select=id,name`, 'GET'), rpc('grammar_class_report', { p_class: id })]);
    if (!c) throw { status: 404 };
    list.sort((a, b) => a.name.localeCompare(b.name, 'pl')).forEach(s => { s.sum = sums(s); s.pct = share(s.sum[1], s.sum[0]); });
    return { c, list };
  }
  const tabs = (c, on) => `<a class="back" href="#/">Twoje klasy</a><h1>${esc(c.name)}</h1><div class="tabs"><a href="#/klasa/${c.id}" ${on ? '' : 'aria-current="page"'}>Wyniki</a><a href="#/klasa/${c.id}/uczniowie" ${on ? 'aria-current="page"' : ''}>Uczniowie i kody</a></div>`;

  async function klass(id) {
    const { c, list } = await getClass(id);
    return () => {
      const all = list.reduce((a, s) => a.map((v, i) => v + s.sum[i]), [0, 0, 0, 0]), week = list.filter(s => s.last && Date.now() - new Date(s.last) < 7 * DAY).length;
      if (!list.length) { main.innerHTML = `${tabs(c)}<p class="lead">W tej klasie nie ma jeszcze uczniów.</p><a class="btn" href="#/klasa/${c.id}/uczniowie">Dodaj uczniów</a>`; return; }
      const sec = sections.map(s => { const x = list.map(u => u.sections[s.id]).filter(Boolean), done = x.reduce((a, v) => a + v[0], 0), ok = x.reduce((a, v) => a + v[1], 0); return { s, done, users: x.length, v: share(ok, done) }; });
      const rated = sec.filter(x => x.done >= 10).sort((a, b) => a.v - b.v);
      main.innerHTML = `${tabs(c)}
        <dl class="totals">${tile('Aktywni uczniowie', `${week} z ${list.length}`, 'w ostatnich 7 dniach')}${tile('Poprawnie', pct(share(all[1], all[0])), 'ostatnia odpowiedź')}${tile('Za 1. razem', pct(share(all[2], all[0])), 'pierwsza odpowiedź')}${tile('Wszystkie próby', all[3].toLocaleString('pl-PL'), `na ${plural(all[0], 'zadanie', 'zadania', 'zadań')}`)}</dl>
        <div class="bartop"><h2>Uczniowie</h2><label>Kolejność <select id="sort">${Object.entries(SORT).map(([k, v]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div>
        ${legend}<div class="scroll"><table class="wide"><thead><tr><th scope="col">Uczeń</th><th scope="col">Zrobione</th><th scope="col">Poprawnie</th><th scope="col">Za 1. razem</th><th scope="col">Próby</th><th scope="col">Najsłabszy dział</th><th scope="col">Ostatnio</th></tr></thead><tbody id="rows"></tbody></table></div>
        <p class="hint">Próby to wszystkie udzielone odpowiedzi, także powtórki. Najsłabszy dział pojawia się od 10 zrobionych zadań w dziale.</p>
        <h2>Co idzie klasie najsłabiej</h2>${rated.length ? `<p class="hint">Procent poprawnych odpowiedzi całej klasy, od najsłabszego działu.</p><ul class="hbars">${rated.map(x => `<li><span>${esc(x.s.title)}</span><i><b style="width:${x.v}%"></b></i><strong>${x.v}%</strong><small>${plural(x.users, 'uczeń', 'uczniów', 'uczniów')}, ${plural(x.done, 'zadanie', 'zadania', 'zadań')}</small></li>`).join('')}</ul>` : '<p>Zestawienie pojawi się, gdy klasa zrobi w jakimś dziale co najmniej 10 zadań.</p>'}`;
      const rows = () => {
        $('rows').innerHTML = [...list].sort(SORT[sort][1]).map(s => { const [done, ok, first, tries] = s.sum, w = weakest(s); return `<tr><th scope="row"><a href="#/uczen/${s.id}/${c.id}">${esc(s.name)}</a></th><td class="sum">${bar(ok, done - ok, TOTAL)}<small>${done} z ${TOTAL}</small></td><td><b>${pct(s.pct)}</b></td><td>${pct(share(first, done))}</td><td>${tries}</td><td>${w ? `${esc(title(w.id))}<small>${w.v}%</small>` : '<span class="none">–</span>'}</td><td class="nowrap">${s.last ? date(s.last) : '<span class="none">jeszcze nie</span>'}</td></tr>`; }).join('');
      };
      rows(); $('sort').onchange = e => { sort = e.target.value; rows(); };
    };
  }

  async function people(id) {
    const { c, list } = await getClass(id);
    return () => {
      main.innerHTML = `${tabs(c, true)}
        ${list.length ? `<p class="lead">Każdy uczeń wchodzi na stronę z ćwiczeniami, klika „Wpisz kod” i podaje swój kod.</p>
        <ul class="codes">${list.map(s => `<li><span>${esc(s.name)}</span><b class="code">${nice(s.code)}</b><span class="noprint"><button type="button" class="link" data-name="${s.id}">Zmień imię</button><button type="button" class="link red" data-del="${s.id}">Usuń</button></span></li>`).join('')}</ul>
        <div class="actions noprint"><button class="btn ghost" id="print">Drukuj kody</button></div>` : '<p class="lead">Wpisz uczniów, a strona nada każdemu osobny kod.</p>'}
        <div class="noprint"><h2>Dodaj uczniów</h2><form id="add" class="form stack"><label for="names">Jedna osoba w wierszu. Wystarczy imię albo pseudonim.</label><textarea id="names" rows="5" required></textarea><button class="btn">Dodaj</button></form>
        <p id="msg" role="status"></p>
        <h2>Klasa</h2><div class="actions"><button class="btn ghost" id="rename">Zmień nazwę</button><button class="btn poor" id="drop">Usuń klasę</button></div></div>`;
      const act = async fn => { try { await fn(); route(); } catch (x) { fail(x, $('msg')); } };
      $('add').onsubmit = e => {
        e.preventDefault(); const names = $('names').value.split('\n').map(x => x.trim().slice(0, 60)).filter(Boolean);
        if (names.length) act(() => table('grammar_students', 'POST', names.map(name => ({ class_id: c.id, name }))));
      };
      if ($('print')) $('print').onclick = () => print();
      main.querySelectorAll('[data-name]').forEach(b => { b.onclick = () => { const s = list.find(x => x.id === b.dataset.name), n = (prompt('Imię lub pseudonim', s.name) || '').trim().slice(0, 60); if (n && n !== s.name) act(() => table(`grammar_students?id=eq.${s.id}`, 'PATCH', { name: n })); }; });
      main.querySelectorAll('[data-del]').forEach(b => { b.onclick = () => { const s = list.find(x => x.id === b.dataset.del); if (confirm(`Usunąć: ${s.name}? Znikną też wszystkie wyniki tej osoby. Nie da się tego cofnąć.`)) act(() => table(`grammar_students?id=eq.${s.id}`, 'DELETE')); }; });
      $('rename').onclick = () => { const n = (prompt('Nazwa klasy', c.name) || '').trim().slice(0, 60); if (n && n !== c.name) act(() => table(`grammar_classes?id=eq.${c.id}`, 'PATCH', { name: n })); };
      $('drop').onclick = async () => { if (!confirm(`Usunąć klasę ${c.name}? Znikną uczniowie i wszystkie ich wyniki. Nie da się tego cofnąć.`)) return; try { await table(`grammar_classes?id=eq.${c.id}`, 'DELETE'); location.hash = '#/'; } catch (x) { fail(x, $('msg')); } };
    };
  }

  // ---------- one student ----------
  // Replays all answers in order, so every day knows its own state.
  function replay(log) {
    const now = {}, days = new Map();
    log.forEach(a => {
      const x = now[a.k] = now[a.k] || { first: a.o, n: 0 }; Object.assign(x, { ok: a.o, g: a.g, t: a.t }); x.n += a.w;
      const d = new Date(a.t); d.setHours(12, 0, 0, 0); const k = +d;
      const y = days.get(k) || { t: k, ok: 0, all: 0 }; if (!a.p) { y.all++; if (a.o) y.ok++; }
      y.known = Object.values(now).filter(v => v.ok).length; y.done = Object.keys(now).length; days.set(k, y);
    });
    return { now, days: [...days.values()].filter(d => d.all).sort((a, b) => a.t - b.t) };
  }

  async function student(id, classId) {
    const [{ c, list }, log] = await Promise.all([getClass(classId), rpc('grammar_student_report', { p_student: id })]);
    const s = list.find(x => x.id === id); if (!s) throw { status: 404 };
    return () => {
      const back = `<a class="back" href="#/klasa/${c.id}">${esc(c.name)}</a><h1>${esc(s.name)}</h1>`;
      if (!log.length) { main.innerHTML = `${back}<p class="lead">Jeszcze nie ma odpowiedzi. Kod tej osoby: <b class="code">${nice(s.code)}</b></p>`; return; }
      const { now, days } = replay(log.filter(a => tasks.has(a.k))), [done, ok, first, tries] = s.sum;
      const done_ = Object.entries(now).map(([k, v]) => ({ k, ...v, task: tasks.get(k) }));
      main.innerHTML = `${back}<p class="lead">Ostatnie ćwiczenia: ${date(s.last)}. ${plural(days.length, 'dzień', 'dni', 'dni')} z ćwiczeniami.</p>
        <dl class="totals">${tile('Zrobione', done, `z ${TOTAL} zadań`)}${tile('Poprawnie', pct(share(ok, done)), 'ostatnia odpowiedź')}${tile('Za 1. razem', pct(share(first, done)), 'pierwsza odpowiedź')}${tile('Próby', tries, `średnio ${(tries / done).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} na zadanie`)}</dl>
        <h2>Postępy</h2><div class="charts" id="charts"></div>
        <h2>Działy</h2>${legend}<div class="scroll"><table class="wide"><thead><tr><th scope="col">Dział</th><th scope="col">Zrobione</th><th scope="col">Poprawnie</th><th scope="col">Za 1. razem</th><th scope="col">Próby</th></tr></thead><tbody>${sections.filter(x => s.sections[x.id]).map(x => { const [d, o, f, n] = s.sections[x.id]; return `<tr><th scope="row">${x.id}. ${esc(x.title)}</th><td class="sum">${bar(o, d - o, 36)}<small>${d} z 36</small></td><td><b>${share(o, d)}%</b></td><td>${share(f, d)}%</td><td>${n}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="bartop"><h2>Odpowiedzi</h2><label>Dział <select id="sec"><option value="">wszystkie</option>${sections.filter(x => s.sections[x.id]).map(x => `<option value="${x.id}">${x.id}. ${esc(x.title)}</option>`).join('')}</select></label><label>Pokaż <select id="kind"><option value="bad">błędy</option><option value="hard">zadania z 3 i więcej próbami</option><option value="all">wszystkie</option></select></label></div>
        <div id="answers"></div>`;
      const box = $('charts');
      lineChart(box, { title: 'Opanowane zadania', hint: 'Ile zadań ma dobrą ostatnią odpowiedź.', points: days.map(d => ({ t: d.t, v: d.known, note: `z ${plural(d.done, 'zrobionego', 'zrobionych', 'zrobionych')}` })) });
      lineChart(box, { title: 'Poprawność w dniach ćwiczeń', hint: 'Procent dobrych odpowiedzi danego dnia.', max: 100, unit: '%', points: days.map(d => ({ t: d.t, v: share(d.ok, d.all), note: `${d.ok} z ${plural(d.all, 'odpowiedzi', 'odpowiedzi', 'odpowiedzi')}` })) });

      const said = (t, g) => g === null || g === undefined ? 'nie zapisano' : g === '' ? 'brak („Nie wiem”)' : `<span lang="en">${esc(t.p === 'A' ? t.options[g] ?? '?' : [].concat(g).join(' / '))}</span>`;
      const key = t => t.p === 'A' ? t.options[t.a] : [].concat(t.a).join(' / ');
      let limit = 50;
      const answers = () => {
        const sec = $('sec').value, kind = $('kind').value;
        const l = done_.filter(x => (!sec || x.task.s.id === +sec) && (kind === 'all' || (kind === 'bad' ? !x.ok : x.n >= 3))).sort((a, b) => a.task.s.id - b.task.s.id || a.task.p.localeCompare(b.task.p) || a.task.n - b.task.n);
        $('answers').innerHTML = l.length ? `<ol class="solved">${l.slice(0, limit).map(x => { const t = x.task, own = x.ok && x.g !== null && !Check.exact(t, x.g); return `<li class="${x.ok ? 'ok' : 'bad'}"><b class="n">${x.k.replace(/([ABC])/, ' $1')}</b><div><p class="sq" ${t.p === 'C' ? '' : 'lang="en"'}>${esc(t.q).replace(/___/g, '<span class="gap">&nbsp;</span>')}</p><p><span class="k">Odpowiedź:</span> <b class="mine">${said(t, x.g)}</b>${own ? ' <span class="k">(uczeń zaliczył ją sobie sam)</span>' : ''}</p>${!x.ok || own ? `<p><span class="k">${t.p === 'C' ? 'Przykład z klucza' : 'Poprawnie'}:</span> <b class="key" lang="en">${esc(key(t))}</b></p>` : ''}<p class="k">${t.s.id}. ${esc(t.s.title)}, ${TYPES[t.p].toLowerCase()}</p></div><b class="mark">${x.ok ? '✓ dobrze' : '✗ źle'}<small>${plural(x.n, 'próba', 'próby', 'prób')}</small></b></li>`; }).join('')}</ol>${l.length > limit ? `<button class="btn ghost" id="more">Pokaż więcej (${l.length - limit})</button>` : ''}` : '<p>Nie ma takich zadań.</p>';
        if ($('more')) $('more').onclick = () => { limit += 100; answers(); };
      };
      answers(); $('sec').onchange = $('kind').onchange = () => { limit = 50; answers(); };
    };
  }

  // ---------- routing ----------
  function fail(e, box) {
    if (e.status === 401) { keep(null); return login(); }
    if (!e.offline && !e.status) throw e;
    if (box) { box.textContent = why(e); return; }
    main.innerHTML = e.status === 404 || e.status === 400 ? '<h1>Nie ma takiej strony</h1><p class="lead">Klasa albo uczeń mogły zostać usunięte.</p><a class="btn" href="#/">Twoje klasy</a>' : `<h1>Nie udało się wczytać</h1><p class="lead">${why(e)}</p><button class="btn" id="again">Spróbuj ponownie</button>`;
    if ($('again')) $('again').onclick = route;
  }
  let turn = 0;
  async function route() {
    const [, page = '', a, b] = location.hash.split('/'), my = ++turn;
    if (!session) return login();
    out.hidden = false; main.setAttribute('aria-busy', 'true');
    try {
      const draw = await (page === 'klasa' ? (b === 'uczniowie' ? people(a) : klass(a)) : page === 'uczen' ? student(a, b) : classes());
      if (my === turn) { draw(); scrollTo(0, 0); }
    } catch (e) { if (my === turn) fail(e); } finally { if (my === turn) main.removeAttribute('aria-busy'); }
  }
  out.onclick = async () => { try { await Api.call('/auth/v1/logout', { token: session.access, body: {} }); } catch (e) { /* the local session ends anyway */ } keep(null); location.hash = '#/'; login(); };
  addEventListener('hashchange', route);
  route();
})();
