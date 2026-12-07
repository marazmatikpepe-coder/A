/* qr.js — компактный генератор QR-кодов для AKUR (байтовый режим, коррекция M, версии 1–6, до 106 байт).
   Без внешних библиотек. Использование: AkurQR.svg("https://...", {size:280}) -> строка <svg>. */
(function (root) {
  var EXP = new Array(512), LOG = new Array(256), x = 1, i;
  for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  var mul = function (a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; };
  function genPoly(n) { var p = [1], j, k; for (j = 0; j < n; j++) { var q = new Array(p.length + 1).fill(0); for (k = 0; k < p.length; k++) { q[k] ^= p[k]; q[k + 1] ^= mul(p[k], EXP[j]); } p = q; } return p; }
  function rs(data, n) { var g = genPoly(n), r = new Array(n).fill(0); data.forEach(function (d) { var f = d ^ r[0]; r.shift(); r.push(0); for (var k = 0; k < n; k++) r[k] ^= mul(g[k + 1], f); }); return r; }
  // версия: [блоков, данных в блоке, EC в блоке, центр выравнивающего узора]
  var V = [null, [1, 16, 10, 0], [1, 28, 16, 18], [1, 44, 26, 22], [2, 32, 18, 26], [2, 43, 24, 30], [4, 27, 16, 34]];

  function build(text) {
    var bytes = Array.from(new TextEncoder().encode(text)), ver = 0;
    for (var v = 1; v <= 6; v++) if (4 + 8 + 8 * bytes.length <= 8 * V[v][0] * V[v][1]) { ver = v; break; }
    if (!ver) throw new Error("QR: текст слишком длинный");
    var nb = V[ver][0], db = V[ver][1], ec = V[ver][2], total = nb * db, bits = [];
    var put = function (val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >> k) & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
    for (var t = 0; t < 4 && bits.length < total * 8; t++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var cw = []; for (var a = 0; a < bits.length; a += 8) { var o = 0; for (var b = 0; b < 8; b++) o = (o << 1) | bits[a + b]; cw.push(o); }
    for (var pad = 0; cw.length < total; pad++) cw.push(pad % 2 ? 0x11 : 0xec);
    var blocks = [], ecs = [];
    for (var bi = 0; bi < nb; bi++) { var d = cw.slice(bi * db, (bi + 1) * db); blocks.push(d); ecs.push(rs(d, ec)); }
    var fin = [], c, r;
    for (c = 0; c < db; c++) for (r = 0; r < nb; r++) fin.push(blocks[r][c]);
    for (c = 0; c < ec; c++) for (r = 0; r < nb; r++) fin.push(ecs[r][c]);
    var data = []; fin.forEach(function (b) { for (var k = 7; k >= 0; k--) data.push((b >> k) & 1); });
    var n = 17 + 4 * ver, M = [], R = [];
    for (r = 0; r < n; r++) { M.push(new Array(n).fill(0)); R.push(new Array(n).fill(false)); }
    var setF = function (rr, cc, val) { if (rr >= 0 && rr < n && cc >= 0 && cc < n) { M[rr][cc] = val ? 1 : 0; R[rr][cc] = true; } };
    var finder = function (r0, c0) { for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) { var in7 = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6; var on = in7 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)); setF(r0 + dr, c0 + dc, on); } };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (i = 8; i < n - 8; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    if (V[ver][3]) { var p = V[ver][3]; for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) setF(p + dr, p + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1); }
    setF(n - 8, 8, 1);
    for (i = 0; i < 9; i++) { if (!R[8][i]) setF(8, i, 0); if (!R[i][8]) setF(i, 8, 0); }
    for (i = 0; i < 8; i++) { if (!R[8][n - 1 - i]) setF(8, n - 1 - i, 0); if (!R[n - 1 - i][8]) setF(n - 1 - i, 8, 0); }
    // данные зигзагом
    var idx = 0, dir = -1, row = n - 1;
    for (var col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (var k = 0; k < 2; k++) { var cc = col - k; if (!R[row][cc]) { M[row][cc] = idx < data.length ? data[idx] : 0; idx++; } }
        row += dir; if (row < 0 || row >= n) { row -= dir; dir = -dir; break; }
      }
    }
    var cond = [
      function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; },
      function (r, c) { return (r + c) % 3 === 0; }, function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
      function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; }, function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; },
      function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }];
    function withMask(m) {
      var Q = M.map(function (row) { return row.slice(); }), rr, cc;
      for (rr = 0; rr < n; rr++) for (cc = 0; cc < n; cc++) if (!R[rr][cc] && cond[m](rr, cc)) Q[rr][cc] ^= 1;
      var fd = m, d2 = fd << 10; for (var bit = 14; bit >= 10; bit--) if ((d2 >> bit) & 1) d2 ^= 0x537 << (bit - 10);
      var fmt = ((fd << 10) | d2) ^ 0x5412;
      for (var q = 0; q < 15; q++) {
        var md = (fmt >> q) & 1;
        if (q < 6) Q[q][8] = md; else if (q < 8) Q[q + 1][8] = md; else Q[n - 15 + q][8] = md;
        if (q < 8) Q[8][n - q - 1] = md; else if (q < 9) Q[8][15 - q] = md; else Q[8][15 - q - 1] = md;
      }
      Q[n - 8][8] = 1;
      return Q;
    }
    function penalty(Q) {
      var s = 0, rr, cc, run, dark = 0, line;
      for (var pass = 0; pass < 2; pass++) for (rr = 0; rr < n; rr++) {
        run = 1;
        for (cc = 1; cc < n; cc++) {
          var a1 = pass ? Q[cc][rr] : Q[rr][cc], b1 = pass ? Q[cc - 1][rr] : Q[rr][cc - 1];
          if (a1 === b1) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1;
        }
      }
      for (rr = 0; rr < n - 1; rr++) for (cc = 0; cc < n - 1; cc++) { var v0 = Q[rr][cc]; if (v0 === Q[rr][cc + 1] && v0 === Q[rr + 1][cc] && v0 === Q[rr + 1][cc + 1]) s += 3; }
      for (rr = 0; rr < n; rr++) for (cc = 0; cc < n; cc++) dark += Q[rr][cc];
      s += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
      return s;
    }
    var best = null, bp = 1e9;
    for (var m = 0; m < 8; m++) { var Q = withMask(m), pn = penalty(Q); if (pn < bp) { bp = pn; best = Q; } }
    return best;
  }

  function svg(text, o) {
    o = o || {}; var Q = build(text), n = Q.length, mg = o.margin == null ? 4 : o.margin, size = o.size || 256;
    var path = "", r, c;
    for (r = 0; r < n; r++) { var c0 = -1; for (c = 0; c <= n; c++) { var on = c < n && Q[r][c]; if (on && c0 < 0) c0 = c; if (!on && c0 >= 0) { path += "M" + (c0 + mg) + " " + (r + mg) + "h" + (c - c0) + "v1h-" + (c - c0) + "z"; c0 = -1; } } }
    var t = n + 2 * mg;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + " " + t + '" width="' + size + '" height="' + size + '" shape-rendering="crispEdges" role="img" aria-label="QR-код"><rect width="' + t + '" height="' + t + '" fill="' + (o.light || "#fff") + '"/><path d="' + path + '" fill="' + (o.dark || "#000") + '"/></svg>';
  }
  var api = { matrix: build, svg: svg };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AkurQR = api;
})(typeof window !== "undefined" ? window : this);
