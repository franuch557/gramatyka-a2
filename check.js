// Answer comparison: ignores case, punctuation, contractions and BrE/AmE differences.
(function (root) {
  const NUM = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
  const SAME = [
    ['\\btv\\b', 'television'], ['\\bcan not\\b', 'cannot'], ['\\bprogram\\b', 'programme'], ['\\bcenter\\b', 'centre'],
    ['neighbor', 'neighbour'], ['travel(ing|ed)\\b', 'travell$1'], ['\\bapartment', 'flat'], ['\\bvacation', 'holiday'],
    ['\\bon (the )?weekends?\\b', 'at weekends'], ['\\bat (the )?weekends?\\b', 'at weekends'], ['recogniz', 'recognis'],
    ['\\btill\\b', 'until'], ['\\bo clock\\b', '']
  ];
  function variants(text) {
    let t = ' ' + text.toLowerCase().replace(/[’‘`´]/g, "'").trim() + ' ';
    t = t.replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b/g, 'cannot').replace(/n't\b/g, ' not')
      .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will');
    let list = [''];
    t.split(/'s\b/).forEach((chunk, i) => {
      // 's can mean "is", "has" or possession, so every reading is kept
      list = i === 0 ? [chunk] : list.flatMap(p => [' is', ' has', 's'].map(x => p + x + chunk));
    });
    return list.map(clean);
  }
  function clean(t) {
    t = t.replace(/'/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    SAME.forEach(([a, b]) => { t = t.replace(new RegExp(a, 'g'), b); });
    return t.split(/\s+/).filter(Boolean).map(w => NUM.includes(w) ? String(NUM.indexOf(w)) : w).join(' ');
  }
  function same(given, expected) {
    const e = new Set(variants(expected));
    return clean(given) !== '' && variants(given).some(v => e.has(v));
  }
  // Marks words of `expected` that are missing from `given` (longest common subsequence).
  function diff(given, expected) {
    const words = expected.split(/\s+/), g = variants(given)[0].split(' '), e = words.map(w => variants(w)[0]);
    const L = Array.from({ length: e.length + 1 }, () => Array(g.length + 1).fill(0));
    for (let i = e.length - 1; i >= 0; i--) for (let j = g.length - 1; j >= 0; j--)
      L[i][j] = e[i] === g[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < e.length) {
      if (j < g.length && e[i] === g[j]) { out.push([words[i], true]); i++; j++; }
      else if (j < g.length && L[i][j + 1] > L[i + 1][j]) j++;
      else { out.push([words[i], false]); i++; }
    }
    return out;
  }
  // Is the answer right by the key? t.p is the task type: A = option index, B = list of gaps, C = sentence.
  const exact = (t, g) => t.p === 'A' ? g === t.a : t.p === 'B' ? Array.isArray(g) && t.a.every((a, k) => same(g[k] || '', a)) : typeof g === 'string' && same(g, t.a);
  const api = { same, diff, exact };
  if (typeof module !== 'undefined') module.exports = api; else root.Check = api;
})(this);
