(() => {
  const { sections, speaking, grammar } = window.WORKBOOK;
  const KEY = 'gramatyka-a2-v1', MIN = 10;
  const TYPES = { A: 'Test ABCD', B: 'Luki', C: 'Tłumaczenia' };
  const main = document.getElementById('main');
  const tasks = new Map();
  sections.forEach(s => 'ABC'.split('').forEach(p => s[p].forEach((t, i) => tasks.set(`${s.id}${p}${i + 1}`, { ...t, id: `${s.id}${p}${i + 1}`, s, p, n: i + 1 }))));
  const all = [...tasks.values()];

  // ---------- saved results: { taskId: { r: last, f: first try, n: attempts, t: time, g: last answer, h: first answer } } ----------
  let db = { results: {}, spoken: {} };
  // An answer is an option index (A), a list of gap texts (B), a sentence (C) or '' for "I don't know".
  const answer = v => typeof v === 'string' ? v.slice(0, 500) : [0, 1, 2, 3].includes(v) ? v : Array.isArray(v) ? v.slice(0, 5).map(x => String(x).slice(0, 200)) : undefined;
  const valid = d => {
    const out = { results: {}, spoken: {} };
    if (!d || typeof d !== 'object' || !d.results || typeof d.results !== 'object') return null;
    for (const [id, v] of Object.entries(d.results)) if (tasks.has(id) && v) out.results[id] = { r: v.r ? 1 : 0, f: v.f ? 1 : 0, n: Number(v.n) || 1, t: Number(v.t) || 0, g: answer(v.g), h: answer(v.h) };
    for (const i of Object.keys(d.spoken || {})) if (speaking[i]) out.spoken[i] = 1;
    return out;
  };
  try { db = valid(JSON.parse(localStorage.getItem(KEY))) || db; } catch (e) { /* unreadable data: start clean */ }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { document.getElementById('storage-warning').hidden = false; }
    badge();
  };
  const write = (id, ok, prev, given, attempt) => { db.results[id] = { r: ok ? 1 : 0, f: prev ? prev.f : ok ? 1 : 0, n: (prev ? prev.n : 0) + 1, t: Date.now(), g: given, h: prev ? prev.h : given }; save(); Sync.add([{ c: attempt, k: id, o: ok ? 1 : 0, g: given, t: Date.now() }]); };
  const stat = list => {
    const done = list.map(t => db.results[t.id]).filter(Boolean), ok = done.filter(r => r.r).length;
    return { total: list.length, done: done.length, ok, bad: done.length - ok,
      pct: done.length ? Math.round(ok / done.length * 100) : null,
      first: done.length ? Math.round(done.filter(r => r.f).length / done.length * 100) : null };
  };
  const of = (s, p) => all.filter(t => (!s || t.s === s) && (!p || t.p === p));
  const ranking = () => sections.map(s => ({ s, ...stat(of(s)) })).filter(x => x.done >= MIN).sort((a, b) => a.ok / a.done - b.ok / b.done || b.done - a.done);
  const wrong = s => of(s).filter(t => db.results[t.id] && !db.results[t.id].r);
  const badge = () => { const n = wrong().length; document.getElementById('mistakes').textContent = n || ''; };

  // ---------- helpers ----------
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = v => v === null ? '<span class="none">brak</span>' : v + '%';
  const plural = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
  const zad = n => plural(n, 'zadanie', 'zadania', 'zadań');
  const bar = x => `<span class="bar" role="img" aria-label="Dobrze: ${x.ok}, źle: ${x.bad}, niezrobione: ${x.total - x.done}"><i class="ok" style="width:${x.ok / x.total * 100}%"></i><i class="bad" style="width:${x.bad / x.total * 100}%"></i></span>`;
  const who = () => Sync.who();
  const on = (sel, ev, fn) => main.querySelectorAll(sel).forEach(el => el.addEventListener(ev, e => fn(el, e)));

  // ---------- screens ----------
  function home() {
    const total = stat(all), rank = ranking(), weak = rank.filter(x => x.bad).slice(0, 3);
    main.innerHTML = `
      <h1>Działy</h1>
      <p class="lead">${total.done ? `Zrobione: ${total.done} z ${total.total} zadań. Poprawnie: ${total.pct}%.` : `${sections.length} działów, ${total.total} zadań. Zacznij od dowolnego.`}</p>
      <section class="weak" aria-labelledby="weak-h"><h2 id="weak-h">Najsłabsze działy</h2>
        ${weak.length ? `<ol>${weak.map(x => `<li><div><a href="#/dzial/${x.s.id}">${esc(x.s.title)}</a><span>${x.pct}% poprawnych, ${plural(x.bad, 'błąd', 'błędy', 'błędów')}</span></div><a class="btn small" href="#/cwicz/${x.s.id}">Ćwicz</a></li>`).join('')}</ol>`
        : `<p>${rank.length ? 'W działach z rankingu nie masz teraz żadnych błędów.' : `Dział trafia do rankingu, gdy zrobisz w nim co najmniej ${MIN} zadań.`}</p>`}
      </section>
      <p class="account">${who() ? `Wyniki zapisują się dla nauczyciela: <b>${esc(who().name)}</b>, ${esc(who().class)}. <a href="#/konto">Konto</a>` : 'Masz kod od nauczyciela? <a href="#/konto">Wpisz kod</a>'}</p>
      <div class="legend"><span><i class="ok"></i>dobrze</span><span><i class="bad"></i>źle</span><span><i></i>niezrobione</span></div>
      <ol class="list">${sections.map(s => { const x = stat(of(s)); return `<li><a href="#/dzial/${s.id}"><b class="num">${s.id}</b><span class="name">${esc(s.title)}</span>${bar(x)}<span class="count">${x.done}/${x.total}</span><span class="pct">${x.pct === null ? '' : x.pct + '%'}</span></a></li>`; }).join('')}</ol>`;
  }

  const tip = s => `<p>${esc(s.tip)}</p><p class="kw"><b>Słowa kluczowe:</b> <span lang="en">${esc(s.keywords)}</span></p>`;

  function section(id) {
    const s = sections.find(x => x.id === +id); if (!s) return home();
    const x = stat(of(s)), bad = wrong(s).length;
    main.innerHTML = `<a class="back" href="#/">Wszystkie działy</a><h1>${s.id}. ${esc(s.title)}</h1>
      <p class="lead">${x.done ? `Zrobione: ${x.done} z ${x.total}. Poprawnie: ${x.pct}%.` : zad(x.total) + ' do zrobienia.'}</p>
      <div class="actions"><a class="btn" href="#/cwicz/${s.id}">${x.done === x.total ? (bad ? `Popraw błędy (${bad})` : 'Zrób cały dział od nowa') : x.done ? 'Ćwicz dalej' : 'Zacznij dział'}</a>${bad && x.done < x.total ? `<a class="btn ghost" href="#/bledy/${s.id}">Popraw błędy (${bad})</a>` : ''}${x.done ? `<a class="btn ghost" href="#/test/${s.id}">Rozwiązany test (PDF)</a>` : ''}</div>
      <section class="tip"><h2>Przypomnienie</h2>${tip(s)}</section>
      <h2>Wybierz typ zadań</h2>
      <ul class="types">${Object.entries(TYPES).map(([p, n]) => { const y = stat(of(s, p)); return `<li><a href="#/cwicz/${s.id}/${p}"><b>${n}</b>${bar(y)}<span class="count">${y.done}/${y.total}</span><span class="pct">${y.pct === null ? '' : y.pct + '%'}</span></a></li>`; }).join('')}</ul>`;
  }

  // ---------- practice ----------
  function practice(list, title, back) {
    let i = 0; const log = [];
    const gaps = (t, fn) => { let k = 0; return esc(t.q).replace(/___/g, () => fn(k++)); };
    const next = () => { i++; i < list.length ? show() : summary(); };

    function show() {
      const t = list[i], prev = db.results[t.id], attempt = Sync.uuid();
      const job = { A: 'Wybierz poprawną odpowiedź.', B: t.s.id === 9 ? 'Wpisz when albo while.' : 'Wpisz poprawną formę.', C: 'Przetłumacz na angielski.' }[t.p];
      const body = t.p === 'A'
        ? `<p class="q" lang="en">${gaps(t, () => '<span class="gap">&nbsp;</span>')}</p><div class="opts">${t.options.map((o, k) => `<button type="button" data-k="${k}"><b>${'ABCD'[k]}</b><span lang="en">${esc(o)}</span></button>`).join('')}</div>`
        : `<form autocomplete="off">${t.p === 'B'
          ? `<p class="q" lang="en">${gaps(t, k => `<input lang="en" aria-label="Luka ${k + 1}" autocapitalize="off" autocorrect="off" spellcheck="false" size="${Math.max(12, t.a[k].length + 3)}">`)}</p>`
          : `<p class="q">${esc(t.q)}</p><input class="long" lang="en" aria-label="Twoje tłumaczenie" autocapitalize="off" autocorrect="off" spellcheck="false">`}
          <div class="actions"><button class="btn">Sprawdź</button><button type="button" class="btn ghost" id="idk">Nie wiem, pokaż</button></div></form>`;
      main.innerHTML = `<div class="run"><div class="runhead"><a class="back" href="${back}">Zakończ</a><span>${i + 1} z ${list.length}</span></div>
        <progress max="${list.length}" value="${i}" aria-label="Postęp"></progress>
        <p class="meta">${esc(t.s.id + '. ' + t.s.title)}</p><h1 class="job">${job}</h1>${body}
        <div id="fb" aria-live="polite"></div>
        <details class="tip"><summary>Przypomnienie gramatyczne</summary>${tip(t.s)}</details></div>`;
      const fb = document.getElementById('fb'), form = main.querySelector('form');
      let locked = false;

      const finish = (ok, given) => { write(t.id, ok, prev, given, attempt); log[i] = { t, ok }; };
      const nextBtn = () => `<button type="button" class="btn" id="next">${i + 1 < list.length ? 'Następne' : 'Zobacz wynik'}</button>`;
      const wireNext = () => { const b = document.getElementById('next'); b.onclick = next; b.focus(); };
      const note = t.s.id === 9 && (t.p === 'A' ? t.options[t.a] : t.p === 'B' ? t.a[0] : '').toLowerCase() === 'while';

      if (t.p === 'A') {
        const pick = k => {
          if (locked) return; locked = true;
          const ok = k === t.a; finish(ok, k);
          main.querySelectorAll('.opts button').forEach((b, j) => { b.disabled = true; if (j === t.a) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
          const parts = t.options[t.a].split(' / ');
          main.querySelector('.q').innerHTML = gaps(t, n => `<span class="filled">${esc(parts[n])}</span>`);
          const alt = note && t.options[k].toLowerCase() === 'when';
          fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><p><b>${ok ? 'Dobrze' : 'Źle'}</b>${ok ? '' : `. Poprawna odpowiedź: <span lang="en">${esc(t.options[t.a])}</span>`}</p>${alt ? WHEN : ''}${nextBtn()}</div>`;
          wireNext();
        };
        on('.opts button', 'click', b => pick(+b.dataset.k));
        show.key = e => { const k = '1234'.indexOf(e.key) > -1 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && k > -1) pick(k); };
        return;
      }
      show.key = null;
      const inputs = [...form.querySelectorAll('input')]; inputs[0].focus();
      const lock = () => { locked = true; inputs.forEach(x => { x.readOnly = true; }); form.querySelector('.actions').remove(); };
      const reveal = giveUp => {
        if (locked) return;
        const given = inputs.map(x => x.value.trim());
        if (!giveUp) { const empty = inputs.find(x => !x.value.trim()); if (empty) return empty.focus(); }
        lock();
        const said = giveUp ? '' : t.p === 'B' ? given : given[0];
        if (t.p === 'B') {
          const good = given.map((g, k) => Check.same(g, t.a[k])), ok = !giveUp && good.every(Boolean);
          inputs.forEach((x, k) => x.classList.add(!giveUp && good[k] ? 'right' : 'wrong'));
          finish(ok, said);
          const alt = note && given[0].toLowerCase() === 'when';
          fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><p><b>${ok ? 'Dobrze' : giveUp ? 'Odpowiedź' : 'Źle'}</b>${ok ? '' : `${giveUp ? ':' : '. Poprawna odpowiedź:'} <span lang="en">${esc(t.a.join(' / '))}</span>`}</p>${alt ? WHEN : ''}<div class="actions">${nextBtn()}${ok || giveUp ? '' : '<button type="button" class="btn ghost" id="accept">Zalicz moją odpowiedź</button>'}</div></div>`;
          const acc = document.getElementById('accept');
          if (acc) acc.onclick = () => { finish(true, said); acc.remove(); const box = fb.firstChild; box.className = 'fb ok'; box.querySelector('b').textContent = 'Zaliczone'; wireNext(); };
          return wireNext();
        }
        const ok = !giveUp && Check.same(given[0], t.a);
        if (ok || giveUp) {
          finish(ok, said);
          fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><p><b>${ok ? 'Dobrze' : 'Przykładowe tłumaczenie'}</b></p><p class="model" lang="en">${esc(t.a)}</p>${nextBtn()}</div>`;
          return wireNext();
        }
        fb.innerHTML = `<div class="fb"><p><b>Porównaj z przykładem.</b> Podkreślone słowa różnią się od Twojej wersji. Inne tłumaczenie też może być dobre.</p>
          <p class="model" lang="en">${Check.diff(given[0], t.a).map(([w, same]) => same ? esc(w) : `<u>${esc(w)}</u>`).join(' ')}</p>
          <div class="actions"><button type="button" class="btn good" data-ok="1">Mam dobrze</button><button type="button" class="btn poor" data-ok="0">Mam źle</button></div></div>`;
        fb.querySelectorAll('[data-ok]').forEach(b => { b.onclick = () => { finish(b.dataset.ok === '1', said); next(); }; });
        fb.querySelector('[data-ok]').scrollIntoView({ block: 'nearest' });
      };
      form.onsubmit = e => { e.preventDefault(); reveal(false); };
      document.getElementById('idk').onclick = () => reveal(true);
    }
    const WHEN = '<p class="note">W codziennym angielskim „when” też by tu przeszło. Zeszyt ćwiczy regułę: „while” przy czynności, która trwa.</p>';

    function summary() {
      show.key = null;
      const bad = log.filter(x => !x.ok), ok = log.length - bad.length;
      main.innerHTML = `<h1>Wynik: ${ok} z ${log.length}</h1><p class="lead">${esc(title)}. Poprawnie: ${Math.round(ok / log.length * 100)}%.</p>
        <div class="actions">${bad.length ? `<button class="btn" id="again">Popraw błędy (${bad.length})</button>` : ''}<a class="btn ${bad.length ? 'ghost' : ''}" href="${back}">Wróć</a>${back.startsWith('#/dzial/') ? `<a class="btn ghost" href="${back.replace('dzial', 'test')}">Rozwiązany test (PDF)</a>` : ''}<a class="btn ghost" href="#/statystyki">Statystyki</a></div>
        ${bad.length ? `<h2>Do poprawy</h2><ul class="review">${bad.map(({ t }) => `<li><span ${t.p === 'C' ? '' : 'lang="en"'}>${esc(t.q.replace(/___/g, '…'))}</span><b lang="en">${esc(t.p === 'A' ? t.options[t.a] : t.p === 'B' ? t.a.join(' / ') : t.a)}</b></li>`).join('')}</ul>` : ''}`;
      const a = document.getElementById('again'); if (a) a.onclick = () => practice(bad.map(x => x.t), title, back);
      main.focus(); scrollTo(0, 0);
    }
    onkey = e => { if (show.key && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) show.key(e); };
    show();
  }
  let onkey = null;
  document.addEventListener('keydown', e => onkey && onkey(e));

  function startSection(id, p) {
    const s = sections.find(x => x.id === +id); if (!s) return home();
    const list = of(s, TYPES[p] ? p : null), left = list.filter(t => !(db.results[t.id] || {}).r);
    practice(left.length ? left : list, s.title + (TYPES[p] ? ', ' + TYPES[p].toLowerCase() : ''), `#/dzial/${s.id}`);
  }

  function mistakes(id) {
    const s = sections.find(x => x.id === +id);
    if (id && s) { const l = wrong(s); return l.length ? practice(l, 'Błędy: ' + s.title, `#/dzial/${s.id}`) : section(id); }
    if (id === 'wszystkie' && wrong().length) return practice(wrong().sort(() => Math.random() - .5), 'Błędy ze wszystkich działów', '#/bledy');
    const n = wrong().length;
    main.innerHTML = `<h1>Błędy</h1>${n ? `<p class="lead">Do poprawy: ${zad(n)}. Zadanie znika stąd, gdy odpowiesz dobrze.</p><div class="actions"><a class="btn" href="#/bledy/wszystkie">Powtórz wszystkie</a></div>
      <ul class="types">${sections.map(x => [x, wrong(x).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([x, k]) => `<li><a href="#/bledy/${x.id}"><b>${x.id}. ${esc(x.title)}</b><span class="count">${plural(k, 'błąd', 'błędy', 'błędów')}</span></a></li>`).join('')}</ul>`
      : '<p class="lead">Nie masz teraz błędów do poprawy. Zadania, które pójdą źle, pojawią się tutaj.</p><div class="actions"><a class="btn" href="#/">Wybierz dział</a></div>'}`;
  }

  function stats() {
    const total = stat(all), rank = ranking(), rest = sections.filter(s => !rank.some(x => x.s === s));
    const cell = (s, p) => { const x = stat(of(s, p)); return `<td>${x.pct === null ? '<span class="none">–</span>' : `<b>${x.pct}%</b><small>${x.ok}/${x.done}</small>`}</td>`; };
    const row = (s, pos) => { const x = stat(of(s)); return `<tr><td class="pos">${pos}</td><th scope="row"><a href="#/dzial/${s.id}">${esc(s.title)}</a></th><td class="sum"><b>${pct(x.pct)}</b>${bar(x)}<small>${x.done} z ${x.total}</small></td>${cell(s, 'A')}${cell(s, 'B')}${cell(s, 'C')}<td>${x.first === null ? '<span class="none">–</span>' : x.first + '%'}</td></tr>`; };
    const head = '<thead><tr><th></th><th scope="col">Dział</th><th scope="col">Razem</th><th scope="col">Test</th><th scope="col">Luki</th><th scope="col">Tłumaczenia</th><th scope="col">Za 1. razem</th></tr></thead>';
    main.innerHTML = `<h1>Statystyki</h1>
      <dl class="totals"><div><dt>Wszystkie zadania</dt><dd>${pct(total.pct)}</dd><span>${total.done} z ${total.total} zrobionych</span></div>${Object.entries(TYPES).map(([p, n]) => { const x = stat(of(null, p)); return `<div><dt>${n}</dt><dd>${pct(x.pct)}</dd><span>${x.done} z ${x.total}</span></div>`; }).join('')}</dl>
      <h2>Od najsłabszego działu</h2>
      ${rank.length ? `<div class="scroll"><table>${head}<tbody>${rank.map((x, k) => row(x.s, k + 1)).join('')}</tbody></table></div>` : `<p>Ranking pojawi się, gdy w którymś dziale zrobisz co najmniej ${MIN} zadań.</p>`}
      <p class="hint">Procent liczy się z ostatniej odpowiedzi na każde zadanie, więc rośnie, gdy poprawiasz błędy. Kolumna „Za 1. razem” pokazuje pierwsze podejście i się nie zmienia.</p>
      ${rest.length && rank.length ? `<h2>Za mało odpowiedzi, żeby ocenić</h2><ul class="rest">${rest.map(s => `<li><a href="#/dzial/${s.id}">${esc(s.title)}</a> <span>${stat(of(s)).done}/${MIN}</span></li>`).join('')}</ul>` : ''}
      <h2>Kopia wyników</h2><p>${who() ? 'Wyniki są zapisane na Twoim koncie ucznia. Na innym urządzeniu wystarczy wpisać ten sam kod.' : 'Wyniki są zapisane tylko w tej przeglądarce. Plik z kopią pozwala je odzyskać albo przenieść na inny komputer.'}</p>
      <div class="actions"><button class="btn ghost" id="export">Zapisz kopię</button>${who() ? '' : '<label class="btn ghost">Wczytaj kopię<input type="file" id="import" accept=".json,application/json"></label><button class="btn poor" id="reset">Wyczyść wyniki</button>'}</div><p id="msg" role="status"></p>`;
    const msg = t => { document.getElementById('msg').textContent = t; };
    document.getElementById('export').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
      a.download = `wyniki-gramatyka-a2-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); msg('Kopia zapisana w pobranych plikach.');
    };
    if (who()) return; // the account keeps the full history, so it is not replaced or cleared here
    document.getElementById('import').onchange = async e => {
      let d = null; try { d = valid(JSON.parse(await e.target.files[0].text())); } catch (x) { /* handled below */ }
      if (!d) return msg('To nie jest plik z kopią wyników.');
      if (Object.keys(db.results).length && !confirm('Wczytać kopię? Zastąpi obecne wyniki.')) return;
      db = d; save(); stats(); document.getElementById('msg').textContent = 'Kopia wczytana.';
    };
    document.getElementById('reset').onclick = () => { if (confirm('Usunąć wszystkie wyniki? Nie da się tego cofnąć bez kopii.')) { db = { results: {}, spoken: {} }; save(); stats(); } };
  }

  // ---------- solved test: a printable sheet with given and correct answers ----------
  function sheet(id) {
    const s = sections.find(x => x.id === +id); if (!s) return home();
    const x = stat(of(s)); if (!x.done) return section(id);
    const date = new Date(Math.max(...of(s).map(t => (db.results[t.id] || {}).t || 0))).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    const en = v => `<span lang="en">${esc(v)}</span>`;
    const text = (t, g) => g === undefined ? 'nie zapisano' : g === '' ? 'brak („Nie wiem”)' : t.p === 'A' ? en(`${'ABCD'[g]}) ${t.options[g]}`) : en([].concat(g).join(' / '));
    const key = t => t.p === 'A' ? `${'ABCD'[t.a]}) ${t.options[t.a]}` : [].concat(t.a).join(' / ');
    const item = t => {
      const v = db.results[t.id], ok = !!v.r, known = v.g !== undefined;
      const own = ok && known && !Check.exact(t, v.g);
      return `<li class="${ok ? 'ok' : 'bad'}"><b class="n">${t.n}.</b><div><p class="sq" ${t.p === 'C' ? '' : 'lang="en"'}>${esc(t.q).replace(/___/g, '<span class="gap">&nbsp;</span>')}</p>
        ${t.p === 'A' ? `<p class="so" lang="en">${t.options.map((o, k) => `<span>${'ABCD'[k]}) ${esc(o)}</span>`).join('')}</p>` : ''}
        <p><span class="k">Twoja odpowiedź:</span> <b class="mine">${text(t, v.g)}</b>${own ? ' <span class="k">(zaliczona przez Ciebie)</span>' : ''}</p>
        ${!ok || own || !known ? `<p><span class="k">${t.p === 'C' ? 'Przykład z klucza' : 'Poprawna odpowiedź'}:</span> <b class="key">${en(key(t))}</b></p>` : ''}
        ${ok && !v.f && v.h !== undefined ? `<p class="k">Za pierwszym razem źle: ${text(t, v.h)}</p>` : ''}</div>
        <b class="mark">${ok ? '✓ dobrze' : '✗ źle'}</b></li>`;
    };
    const lost = of(s).some(t => db.results[t.id] && db.results[t.id].g === undefined);
    main.innerHTML = `<div class="noprint"><a class="back" href="#/dzial/${s.id}">Wróć do działu</a>
        <div class="actions"><button class="btn" id="pdf">Pobierz PDF</button></div>
        <p class="hint">Otworzy się okno drukowania. Jako drukarkę (miejsce docelowe) wybierz „Zapisz jako PDF”.</p></div>
      <article class="sheet"><p class="meta">Gramatyka A2, rozwiązany test</p><h1>${s.id}. ${esc(s.title)}</h1>
        <p class="score"><b>${x.ok} z ${x.done}</b> poprawnie (${x.pct}%). Za pierwszym razem: ${x.first}%. Ostatnia odpowiedź: ${date}.</p>
        ${x.done < x.total ? `<p class="k">Arkusz pokazuje zrobione zadania: ${x.done} z ${x.total}.</p>` : ''}
        ${lost ? '<p class="k">„Nie zapisano” oznacza zadanie zrobione, zanim strona zaczęła zapamiętywać odpowiedzi.</p>' : ''}
        ${Object.entries(TYPES).map(([p, n]) => { const list = of(s, p), y = stat(list), left = list.filter(t => !db.results[t.id]).map(t => t.n); return y.done ? `<h2>${p}. ${n}: ${y.ok} z ${y.done}</h2><ol class="solved">${list.filter(t => db.results[t.id]).map(item).join('')}</ol>${left.length ? `<p class="k">Niezrobione: ${left.join(', ')}.</p>` : ''}` : ''; }).join('')}
      </article>`;
    document.getElementById('pdf').onclick = () => {
      // the browser uses the page title as the suggested file name
      const old = document.title; document.title = `Test ${s.id} ${s.title}`.replace(/[\\/:]+/g, ' ').replace(/\s+/g, ' ') + ' ' + new Date().toLocaleDateString('sv');
      addEventListener('afterprint', () => { document.title = old; }, { once: true });
      print();
    };
  }

  function reference() {
    const tab = rows => `<div class="scroll"><table class="ref"><thead><tr>${rows[0].map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    main.innerHTML = `<h1>Gramatyka</h1><h2>Formy</h2>${tab(grammar.forms)}<h2>Kiedy używać</h2>${tab(grammar.usage)}<h2>Często mylone</h2>${tab(grammar.compare)}<h2>Typowe pułapki</h2><ul class="notes">${grammar.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  }

  function talk() {
    main.innerHTML = `<h1>Mówienie</h1><p class="lead">Odpowiadaj na głos pełnymi zdaniami, 3–5 zdań na pytanie. Tu nie ma oceny, odhaczasz to, co już przećwiczone.</p>
      <ol class="talk">${speaking.map((x, i) => `<li><label><input type="checkbox" data-i="${i}" ${db.spoken[i] ? 'checked' : ''}><span lang="en"><b>${i + 1}. ${esc(x.title)}</b>${esc(x.q)}</span></label></li>`).join('')}</ol>`;
    on('[data-i]', 'change', el => { if (el.checked) db.spoken[el.dataset.i] = 1; else delete db.spoken[el.dataset.i]; save(); });
  }

  // ---------- student account ----------
  const ASIDE = KEY + '-przed-kodem'; // results left out when joining; they come back after leaving the account
  const asItems = () => Object.entries(db.results).flatMap(([k, v]) => {
    const t = v.t || Date.now(), last = { c: Sync.uuid(), k, o: v.r, g: v.g, t };
    return v.n > 1 ? [{ c: Sync.uuid(), k, o: v.f, g: v.h, t: t - 1, w: Math.min(v.n - 1, 1000), p: 1 }, last] : [last];
  });
  const TROUBLE = { offline: 'Brak internetu. Odpowiedzi są zapisane tutaj i wyślą się same, gdy wróci połączenie.', error: 'Serwer nie odpowiada. Odpowiedzi są zapisane tutaj i wyślą się później.' };

  function account(info) {
    const w = who();
    if (w) {
      const n = Sync.pending();
      main.innerHTML = `<h1>${esc(w.name)}</h1><p class="lead">${esc(w.class)}. Nauczyciel widzi Twoje odpowiedzi, liczbę prób i daty ćwiczeń.</p>
        <p>Twój kod: <b class="code">${esc(w.code.replace(/(.{4})/, '$1-'))}</b>. Wpisz go na telefonie albo innym komputerze, a wyniki się połączą.</p>
        <p id="msg" role="status">${info || (n ? `Do wysłania: ${plural(n, 'odpowiedź', 'odpowiedzi', 'odpowiedzi')}.` : 'Wszystkie odpowiedzi są wysłane.')}</p>
        <div class="actions"><a class="btn" href="#/">Ćwicz</a>${n ? '<button class="btn ghost" id="send">Wyślij teraz</button>' : ''}<button class="btn ghost" id="leave">Wyloguj z tej przeglądarki</button></div>`;
      const send = document.getElementById('send');
      if (send) send.onclick = async () => { send.disabled = true; const r = await Sync.sync(); account(r === 'gone' ? GONE : TROUBLE[r]); };
      document.getElementById('leave').onclick = async () => {
        if (Sync.pending()) await Sync.sync();
        const left = Sync.pending();
        if (left && !confirm(`Nie udało się wysłać: ${left}. Po wylogowaniu te odpowiedzi przepadną. Wylogować?`)) return;
        Sync.leave();
        let old = null; try { old = valid(JSON.parse(localStorage.getItem(ASIDE))); localStorage.removeItem(ASIDE); } catch (e) { /* nothing set aside */ }
        db.results = old ? old.results : {}; save(); account('Wylogowano. Wyniki zostały na koncie, wrócą po wpisaniu kodu.');
      };
      return;
    }
    main.innerHTML = `<h1>Kod ucznia</h1><p class="lead">Kod dostajesz od nauczyciela. Po wpisaniu nauczyciel zobaczy Twoje odpowiedzi, liczbę prób i daty ćwiczeń, a Ty będziesz mieć te same wyniki na każdym urządzeniu.</p>
      <form id="join" class="form"><label for="code">Kod</label><input id="code" class="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCD-2345"><button class="btn">Dalej</button></form>
      <div id="msg" role="status">${info ? `<p>${info}</p>` : ''}</div><p class="hint">Bez kodu też możesz ćwiczyć. Wyniki zostają wtedy tylko w tej przeglądarce.</p>`;
    const msg = document.getElementById('msg');
    document.getElementById('join').onsubmit = async e => {
      e.preventDefault();
      const code = document.getElementById('code').value, b = e.target.querySelector('button');
      if (Sync.clean(code).length !== 8) { msg.innerHTML = '<p>Kod ma 8 znaków, np. ABCD-2345.</p>'; return; }
      b.disabled = true; let s;
      try { s = await Sync.find(code); } catch (x) { msg.innerHTML = `<p>${x.offline ? 'Brak internetu. Spróbuj, gdy wróci połączenie.' : 'Serwer nie odpowiada. Spróbuj za chwilę.'}</p>`; b.disabled = false; return; }
      b.disabled = false;
      if (!s) { msg.innerHTML = '<p>Nie ma takiego kodu. Sprawdź, czy dobrze go przepisujesz.</p>'; return; }
      const enter = async keep => {
        const items = keep ? asItems() : [];
        if (!keep && Object.keys(db.results).length) { try { localStorage.setItem(ASIDE, JSON.stringify(db)); } catch (x) { /* storage is off */ } db.results = {}; save(); }
        Sync.join(code, s); Sync.add(items);
        msg.innerHTML = '<p>Łączę wyniki…</p>';
        const r = await Sync.sync(); account(r === 'gone' ? GONE : TROUBLE[r]);
      };
      const n = Object.keys(db.results).length;
      msg.innerHTML = `<div class="weak"><h2>${esc(s.name)}, ${esc(s.class)}</h2><p>${n ? `W tej przeglądarce są już wyniki: ${zad(n)}. Jeśli są Twoje, dodaj je do konta.` : 'Czy to Ty?'}</p>
        <div class="actions"><button class="btn" id="yes">${n ? 'Dodaj moje wyniki' : 'Tak, to ja'}</button>${n ? '<button class="btn ghost" id="no">To nie moje, zacznij bez nich</button>' : ''}</div></div>`;
      document.getElementById('yes').onclick = () => enter(true);
      if (n) document.getElementById('no').onclick = () => enter(false);
      document.getElementById('yes').focus();
    };
  }
  const GONE = 'Nauczyciel usunął ten kod. Twoje wyniki zostały w tej przeglądarce.';

  // ---------- routing ----------
  function route() {
    const [, page = '', a, b] = location.hash.split('/'); onkey = null;
    ({ dzial: () => section(a), cwicz: () => startSection(a, b), bledy: () => mistakes(a), statystyki: stats, test: () => sheet(a), gramatyka: reference, mowienie: talk, konto: () => account() }[page] || home)();
    const active = { dzial: '', cwicz: '', test: '' }[page] ?? page;
    document.querySelectorAll('nav a').forEach(x => x.getAttribute('href') === '#/' + active ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  document.querySelector('.skip').onclick = e => { e.preventDefault(); main.focus(); };
  Sync.onState = results => {
    const next = valid({ results }), sum = x => Object.keys(x).sort().map(k => [k, x[k].r, x[k].f, x[k].n].join()).join(';');
    if (!next) return;
    const changed = sum(next.results) !== sum(db.results), [, page = '', a] = location.hash.split('/');
    db.results = next.results; save();
    // never redraw over a running practice or its summary
    if (changed && (['', 'dzial', 'statystyki', 'test'].includes(page) || page === 'bledy' && !a)) { const y = scrollY; route(); scrollTo(0, y); }
  };
  badge(); route(); Sync.sync().then(r => { if (r === 'gone') { const el = main.querySelector('.account'); if (el) el.textContent = GONE; } });
})();
