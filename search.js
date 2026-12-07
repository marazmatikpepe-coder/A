/* Умный поиск AKUR: игнорирует знаки, е/ё, й/и, к/г и другие созвучные буквы, понимает неверную раскладку и мелкие опечатки */
(function (root) {
  var RU_EN = { 'й':'q','ц':'w','у':'e','к':'r','е':'t','н':'y','г':'u','ш':'i','щ':'o','з':'p','х':'[','ъ':']','ф':'a','ы':'s','в':'d','а':'f','п':'g','р':'h','о':'j','л':'k','д':'l','ж':';','э':"'",'я':'z','ч':'x','с':'c','м':'v','и':'b','т':'n','ь':'m','б':',','ю':'.' };
  var EN_RU = {}; Object.keys(RU_EN).forEach(function (k) { EN_RU[RU_EN[k]] = k; });
  function swap(s, map) { return s.split('').map(function (c) { return map[c] !== undefined ? map[c] : c; }).join(''); }
  // всё, кроме букв и цифр, считается пробелом: - ( ) ! ? : @ & , . и т.д.
  function basic(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim(); }
  function compact(s) { return basic(s).replace(/\s/g, ''); }
  // созвучные: глухие/звонкие пары и безударные гласные приводим к одной букве
  var PH = { 'й':'и','ы':'и','э':'е','е':'и','ю':'у','я':'а','о':'а','ъ':'','ь':'','к':'г','п':'б','т':'д','ф':'в','с':'з','ш':'ж','щ':'ж','ц':'з','ч':'ж','х':'г' };
  function phon(s) { return compact(s).replace(/[йыэеюяоъькптфсшщцчх]/g, function (c) { return PH[c]; }).replace(/(.)\1+/g, '$1'); }
  function lev(a, b) {
    var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    var prev = [], cur = [], i, j; for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) { cur = [i]; for (j = 1; j <= n; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]); prev = cur; }
    return prev[n];
  }
  function windowDist(q, c) {            // минимальное расстояние q до любого куска c такой же длины
    if (c.length <= q.length) return lev(q, c);
    var best = 99; for (var i = 0; i + q.length <= c.length; i++) { var d = lev(q, c.substr(i, q.length)); if (d < best) best = d; if (!best) break; }
    return best;
  }
  // оценка совпадения запроса с текстом: -1 нет совпадения, 100 — идеально
  function score(query, text) {
    var qb = basic(query), tb = basic(text); if (!qb || !tb) return -1;
    var qc = qb.replace(/\s/g, ''), tc = tb.replace(/\s/g, '');
    if (qc === tc) return 100;
    if (tc.indexOf(qc) >= 0) return tb.split(' ').some(function (w) { return w.indexOf(qb.split(' ')[0]) === 0; }) ? 90 : 84;
    if (qc.indexOf(tc) >= 0 && tc.length >= 3) return 80;
    var qp = phon(query), tp = phon(text);
    if (qp && qp === tp) return 76;
    if (qp.length >= 3 && tp.indexOf(qp) >= 0) return 68;
    if (qp.length >= 3 && tb.split(' ').some(function (w) { return phon(w).indexOf(qp) === 0; })) return 66;
    if (qp.length >= 4) {
      var lim = Math.max(1, Math.floor(qp.length / 4)), d = windowDist(qp, tp);
      if (d <= lim) return 56 - d * 4;
    }
    return -1;
  }
  function variants(q) { var b = basic(q); return b ? [b, swap(b, RU_EN), swap(b, EN_RU)] : []; }
  function best(query, fields) {
    var vs = variants(query), top = -1;
    (fields || []).forEach(function (f) { if (!f) return; vs.forEach(function (v) { var s = score(v, f); if (s > top) top = s; }); });
    return top;
  }
  root.AkSearch = { basic: basic, compact: compact, phon: phon, score: score, best: best, lev: lev, swap: swap };
  if (typeof module !== 'undefined') module.exports = root.AkSearch;
})(typeof window !== 'undefined' ? window : globalThis);
