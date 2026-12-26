// Student account: every answer goes to a queue in this browser and from there to the teacher's class.
window.Sync = (() => {
  const WHO = 'gramatyka-a2-uczen', QUEUE = 'gramatyka-a2-kolejka';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage is off: app.js shows a warning */ } };
  const queue = () => read(QUEUE) || {};
  const pending = () => Object.keys(queue()).length;
  let onState = () => {}, timer = 0, running = null, changes = 0;

  const uuid = () => {
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  };
  const clean = code => String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');

  function add(items) {
    if (!read(WHO)) return;
    const q = queue(); items.forEach(i => { q[i.c] = i; }); put(QUEUE, q); changes++;
    clearTimeout(timer); timer = setTimeout(sync, 1500);
  }

  async function send(code, items, keepalive) {
    try { return await Api.rpc('grammar_send', { p_code: code, p_items: items }, { keepalive }); } catch (e) {
      if (e.status !== 400) throw e;
      if (items.length === 1) return true; // the server will never take this one: do not block the rest
      const half = items.length >> 1;
      return await send(code, items.slice(0, half)) && await send(code, items.slice(half));
    }
  }

  // Sends what is waiting, then takes the full results, also those from the student's other devices.
  async function run() {
    const who = read(WHO); if (!who) return 'none';
    try {
      for (let items; (items = Object.values(queue()).slice(0, 100)).length;) {
        if (!await send(who.code, items)) return gone();
        const q = queue(); items.forEach(i => { if (JSON.stringify(q[i.c]) === JSON.stringify(i)) delete q[i.c]; }); put(QUEUE, q);
      }
      const before = changes, state = await Api.rpc('grammar_student', { p_code: who.code });
      if (!state) return gone();
      if (before === changes && !pending() && (read(WHO) || {}).code === who.code) { put(WHO, { code: who.code, name: state.name, class: state.class }); onState(state.results); }
      return 'ok';
    } catch (e) { return e.offline ? 'offline' : 'error'; }
  }
  const gone = () => { put(WHO, null); put(QUEUE, null); return 'gone'; };
  const sync = () => running || (running = run().finally(() => { running = null; }));

  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => {
    const who = read(WHO), items = Object.values(queue()).slice(0, 50);
    if (document.visibilityState === 'hidden' && who && items.length) send(who.code, items, true).catch(() => {});
    else if (document.visibilityState === 'visible') sync();
  });

  return {
    uuid, clean, add, sync, pending,
    who: () => read(WHO),
    find: code => Api.rpc('grammar_student', { p_code: clean(code) }),
    join: (code, s) => put(WHO, { code: clean(code), name: s.name, class: s.class }),
    leave: gone,
    set onState(fn) { onState = fn; }
  };
})();
