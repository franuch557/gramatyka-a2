// Single-series line chart over dates: crosshair with tooltip, arrow keys, and a table with the same numbers.
// points: [{ t: ms, v: number, note: string }], sorted by date. unit is added to every value ('%' or '').
window.lineChart = (box, { title, hint, points, max, unit = '' }) => {
  const NS = 'http://www.w3.org/2000/svg', H = 220, P = { l: 44, r: 52, t: 14, b: 28 };
  const day = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('pl-PL', o);
  const el = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text !== undefined) n.textContent = text; return n; };
  const html = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

  const fig = html('figure', 'chart'), cap = html('figcaption'), plot = html('div', 'plot'), tip = html('div', 'charttip');
  cap.append(html('b', '', title), html('span', '', hint)); tip.hidden = true;
  const table = html('details'), t = html('table'), tb = html('tbody');
  table.append(html('summary', '', 'Pokaż liczby w tabeli'));
  points.slice().reverse().forEach(p => { const r = html('tr'); r.append(html('th', '', day(p.t, { day: 'numeric', month: 'long', year: 'numeric' })), html('td', '', p.v + unit), html('td', '', p.note)); tb.append(r); });
  t.append(tb); table.append(t); fig.append(cap, plot, table); box.append(fig);

  // a round step that gives 3-5 gridlines
  const top = max || Math.max(4, ...points.map(p => p.v));
  const step = max === 100 ? 25 : [1, 2, 5, 10, 20, 25, 50, 100, 200].find(s => top / s <= 4) || 200, yMax = Math.ceil(top / step) * step;

  function draw() {
    const W = plot.clientWidth; if (!W) return;
    const t0 = points[0].t, t1 = points[points.length - 1].t;
    const x = v => P.l + (t1 === t0 ? .5 : (v - t0) / (t1 - t0)) * (W - P.l - P.r), y = v => H - P.b - v / yMax * (H - P.t - P.b);
    const last = points[points.length - 1];
    const svg = el('svg', { width: W, height: H, role: 'img', tabindex: 0, 'aria-label': `${title}. Ostatnio: ${last.v}${unit}. Strzałki w lewo i w prawo pokazują kolejne dni.` });
    for (let v = 0; v <= yMax; v += step) svg.append(el('line', { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), class: 'grid' }), el('text', { x: P.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, v + unit));
    // date labels at measured points, at least 80 px apart, first and last always
    let shown = [points[0]];
    points.slice(1, -1).forEach(p => { if (x(p.t) - x(shown[shown.length - 1].t) >= 80 && x(t1) - x(p.t) >= 80) shown.push(p); });
    if (points.length > 1 && x(t1) - x(t0) >= 60) shown.push(last);
    shown.forEach(p => svg.append(el('text', { x: x(p.t), y: H - 8, 'text-anchor': 'middle' }, day(p.t))));
    if (points.length > 1) svg.append(el('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)} ${y(p.v)}`).join(''), class: 'line' }));
    (points.length <= 40 ? points : [last]).forEach(p => svg.append(el('circle', { cx: x(p.t), cy: y(p.v), r: 4.5, class: 'dot' })));
    svg.append(el('text', { x: x(t1) + 10, y: y(last.v) + 4, class: 'end' }, last.v + unit));
    const cross = el('line', { y1: P.t, y2: H - P.b, class: 'cross', visibility: 'hidden' }); svg.append(cross);

    let at = points.length - 1;
    const show = i => {
      at = i; const p = points[i], px = x(p.t);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
      tip.replaceChildren(html('b', '', p.v + unit), html('span', '', day(p.t, { weekday: 'short', day: 'numeric', month: 'long' })), html('span', '', p.note)); tip.hidden = false;
      const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, px + 12 + w > W ? px - w - 12 : px + 12)) + 'px';
    };
    const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', e => { const mx = e.clientX - svg.getBoundingClientRect().left; show(points.reduce((b, p, i) => Math.abs(x(p.t) - mx) < Math.abs(x(points[b].t) - mx) ? i : b, 0)); });
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide); svg.addEventListener('focus', () => show(at));
    svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(Math.max(0, Math.min(points.length - 1, at + d))); } });
    tip.hidden = true; plot.replaceChildren(svg, tip);
  }
  let width = 0; new ResizeObserver(() => { if (plot.clientWidth !== width) { width = plot.clientWidth; draw(); } }).observe(plot);
};
