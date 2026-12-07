/* Общие элементы интерфейса AKUR: иконки (SVG вместо эмодзи) и забавные рожицы-аватарки */
(function () {
  var P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    kids: '<circle cx="12" cy="12" r="9"/><path d="M8 14.2c1 1.4 2.4 2 4 2s3-.6 4-2"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    settings: '<path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1"/><circle cx="16" cy="6" r="2.2"/><circle cx="10" cy="12" r="2.2"/><circle cx="18" cy="18" r="2.2"/>',
    play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".9" fill="currentColor"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    bookmarkfill: '<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor" stroke="none"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9c1.4 1.6 1.4 4.4 0 6M18.5 6.5c3 3 3 8 0 11"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    down: '<path d="M5 9l7 7 7-7"/>',
    backspace: '<path d="M9 5h11a1 1 0 011 1v12a1 1 0 01-1 1H9l-6-7z"/><path d="M13 9.500l5 5M18 9.500l-5 5"/>',
    back10: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.400 2.600L3 8"/><path d="M3 3v5h5"/><text x="12" y="15.500" text-anchor="middle" font-size="7.500" font-weight="800" fill="currentColor" stroke="none">10</text>',
    fwd10: '<path d="M21 12a9 9 0 11-9-9 9 9 0 016.400 2.600L21 8"/><path d="M21 3v5h-5"/><text x="12" y="15.500" text-anchor="middle" font-size="7.500" font-weight="800" fill="currentColor" stroke="none">10</text>',
    subs: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M7 11h3M7 15h5M14 11h3M15 15h2"/>',
    speed: '<path d="M4 18a9 9 0 1116 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.300" fill="currentColor"/>',
    fs: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    exitfs: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5 6.5-5s5.700 1.500 6.500 5"/><circle cx="17" cy="9" r="2.8"/><path d="M17 14.500c2.500 0 4.200 1.300 4.800 4"/>',
    logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    warn: '<path d="M12 3.500l10 17.500H2z"/><path d="M12 10v5"/><circle cx="12" cy="18" r=".8" fill="currentColor"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    next: '<path d="M5 5l9 7-9 7z" fill="currentColor" stroke="none"/><path d="M18 5v14"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
    send: '<path d="M4 12l16-8-6 16-2.500-6.500z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.800"/><path d="M21 16l-5-5-8 9"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>',
    hd: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9v6M7 12h4M11 9v6M15 9h1.500a2.500 2.500 0 010 6H15z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    resume: '<circle cx="12" cy="12" r="9"/><path d="M10 8.500v7l6-3.500z" fill="currentColor" stroke="none"/>'
  };
  function ic(name, size, cls) {
    size = size || 18;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }
  function hydrate(root) {
    (root || document).querySelectorAll('[data-ic]').forEach(function (el) {
      if (el.dataset.done) return;
      el.innerHTML = ic(el.dataset.ic, +el.dataset.size || 20); el.dataset.done = '1';
    });
  }
  /* ---- Забавные рожицы (нарисованы с нуля, не персонажи из фильмов) ---- */
  var BG = ['#2f9e6b', '#f2c14e', '#ef7b6a', '#5aa9e6', '#9b7fe8', '#4cc58a', '#f08fc0', '#f29e4c', '#6fd3c4', '#c4d84a', '#7aa2f7', '#e57373'];
  var EYES = ['dots', 'big', 'wink', 'happy', 'sleepy', 'wide'];
  var MOUTH = ['smile', 'grin', 'tongue', 'oh', 'smirk', 'laugh'];
  var NF = 24;
  function face(n, size) {
    n = ((n | 0) % NF + NF) % NF;
    var bg = BG[n % BG.length], e = EYES[(n * 5 + 1) % EYES.length], m = MOUTH[(n * 7 + 2) % MOUTH.length], d = '#12251b';
    var eyes = '';
    if (e === 'dots') eyes = '<circle cx="23" cy="26" r="3.6" fill="' + d + '"/><circle cx="41" cy="26" r="3.6" fill="' + d + '"/>';
    if (e === 'big') eyes = '<circle cx="23" cy="26" r="7.500" fill="#fff"/><circle cx="41" cy="26" r="7.500" fill="#fff"/><circle cx="24.500" cy="27" r="3.600" fill="' + d + '"/><circle cx="39.500" cy="27" r="3.600" fill="' + d + '"/>';
    if (e === 'wink') eyes = '<circle cx="23" cy="26" r="3.800" fill="' + d + '"/><path d="M36 26.500q5 -5 10 0" stroke="' + d + '" stroke-width="3.200" fill="none" stroke-linecap="round"/>';
    if (e === 'happy') eyes = '<path d="M17 28q6 -9 12 0M35 28q6 -9 12 0" stroke="' + d + '" stroke-width="3.200" fill="none" stroke-linecap="round"/>';
    if (e === 'sleepy') eyes = '<path d="M17 26h12M35 26h12" stroke="' + d + '" stroke-width="3.200" stroke-linecap="round"/>';
    if (e === 'wide') eyes = '<ellipse cx="23" cy="26" rx="4.200" ry="6" fill="' + d + '"/><ellipse cx="41" cy="26" rx="4.200" ry="6" fill="' + d + '"/><circle cx="24.200" cy="23.800" r="1.500" fill="#fff"/><circle cx="42.200" cy="23.800" r="1.500" fill="#fff"/>';
    var mouth = '';
    if (m === 'smile') mouth = '<path d="M20 40q12 12 24 0" stroke="' + d + '" stroke-width="3.400" fill="none" stroke-linecap="round"/>';
    if (m === 'grin') mouth = '<path d="M18 38h28q-2 14 -14 14t-14 -14z" fill="' + d + '"/><path d="M21 38h22v4H21z" fill="#fff"/>';
    if (m === 'tongue') mouth = '<path d="M19 39q13 11 26 0z" fill="' + d + '"/><path d="M27 45q5 9 10 0z" fill="#ff7b9c"/>';
    if (m === 'oh') mouth = '<ellipse cx="32" cy="45" rx="5.500" ry="7" fill="' + d + '"/>';
    if (m === 'smirk') mouth = '<path d="M22 44q10 4 20 -4" stroke="' + d + '" stroke-width="3.400" fill="none" stroke-linecap="round"/>';
    if (m === 'laugh') mouth = '<path d="M17 37q15 20 30 0z" fill="' + d + '"/><path d="M24 46q8 6 16 0" stroke="#ff7b9c" stroke-width="4" fill="none" stroke-linecap="round"/>';
    var cheeks = (n % 3 === 0) ? '<circle cx="14" cy="38" r="4" fill="#ff7b9c" opacity=".45"/><circle cx="50" cy="38" r="4" fill="#ff7b9c" opacity=".45"/>' : '';
    return '<svg class="face" viewBox="0 0 64 64" width="' + (size || 40) + '" height="' + (size || 40) + '" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="' + bg + '"/>' + cheeks + eyes + mouth + '</svg>';
  }
  window.UI = { ic: ic, hydrate: hydrate, face: face, FACES: NF };
  window.ic = ic;
  document.addEventListener('DOMContentLoaded', function () { hydrate(); });
})();
