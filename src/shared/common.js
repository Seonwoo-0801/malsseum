  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  var ICON = {
    rise: 'M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 6v2.5M4.8 10.3l1.8 1.8M19.2 10.3l-1.8 1.8',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4',
    moon: 'M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2z',
    check: 'M5.5 12.5l4.2 4.2 8.8-9.4',
    chev: 'M6.5 9.5l5.5 5.5 5.5-5.5',
    next: 'M9.5 6.5l5.5 5.5-5.5 5.5'
  };
  function icon(name, cls) {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICON[name]); s.appendChild(p); return s;
  }

  /* 날짜와 시간대. 하루는 새벽 4시에 넘어간다. 자정을 넘겨 남긴 기록도 잠들기 전 그날의 것으로 두려는 것이다. */
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var DAY_STARTS = 4;
  var today, todayKey;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayOf(t) { var d = new Date(t.getTime()); d.setHours(d.getHours() - DAY_STARTS); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function full(d) { return md(d) + ' ' + WD[d.getDay()] + '요일'; }
  function daysAgo(n) { return new Date(today.getFullYear(), today.getMonth(), today.getDate() - n); }
  function keyDate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function when(k) {
    if (k === todayKey) return '오늘';
    if (k === keyOf(daysAgo(1))) return '어제';
    var d = keyDate(k);
    return (d.getFullYear() !== today.getFullYear() ? d.getFullYear() + '년 ' : '') + md(d);
  }
  function isDayKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }
  /* 아침은 오전 4시부터, 점심은 오전 11시부터, 저녁은 오후 5시부터. */
  function slotOf(t) { var H = t.getHours(); return H >= 4 && H < 11 ? 'am' : H >= 11 && H < 17 ? 'noon' : 'pm'; }
  var forced = null;
  function nowSlot() { return forced || slotOf(new Date()); }

  /* 하늘을 시간대에 맞춘다. */
  var themeMeta = $('meta[name="theme-color"]');
  function paintSky(slot) {
    if (root.getAttribute('data-time') !== slot) root.setAttribute('data-time', slot);
    syncTheme();
  }
  function syncTheme() {
    if (!themeMeta) return;
    try { var c = getComputedStyle(root).getPropertyValue('--sky-0').trim(); if (c) themeMeta.setAttribute('content', c); } catch (e) {}
  }
  if (window.matchMedia) {
    var scheme = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () { setTimeout(syncTheme, 0); };
    if (scheme.addEventListener) scheme.addEventListener('change', onScheme); else if (scheme.addListener) scheme.addListener(onScheme);
  }

  /* 저장: 기록은 이 기기에만 둔다. */
  function loadStore(key, ok) {
    try { var d = JSON.parse(localStorage.getItem(key)); if (d && typeof d === 'object' && ok(d)) return d; } catch (e) {}
    return null;
  }
  function saveStore(key, d) {
    try { localStorage.setItem(key, JSON.stringify(d)); return true; } catch (e) { return false; }
  }
  /* 한 줄 입력란: 줄바꿈 대신 자판을 내리고, 자판이 내려간 뒤 화면이 밀린 채 남지 않게 한다. */
  var afterTyping = function () {};
  function oneLine(field) {
    field.addEventListener('beforeinput', function (e) {
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); field.blur(); }
    });
    field.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); field.blur(); }
    });
    field.addEventListener('blur', function () {
      setTimeout(function () { try { window.scrollTo(0, 0); } catch (e) {} }, 80);
      afterTyping();
    });
  }
  function clean(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }

  /*PWA*/
  /* 홈 화면 앱: 한 번 연 뒤에는 인터넷 없이도 열리게 준비한다. */
  var FONT_CACHE = '__PREFIX__-fonts-v1';
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  /* 처음 연 화면에서 받은 글꼴은 서비스 워커를 거치지 않으므로 여기서 따로 담아 둔다. */
  function warmFonts() {
    if (!('caches' in window) || !window.performance || !performance.getEntriesByType) return;
    var urls = performance.getEntriesByType('resource').map(function (e) { return e.name; })
      .filter(function (u) { return /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u); });
    if (!urls.length) return;
    caches.open(FONT_CACHE).then(function (c) {
      urls.forEach(function (u) {
        c.match(u, { ignoreVary: true }).then(function (hit) { if (!hit) return c.add(u); }).catch(function () {});
      });
    }).catch(function () {});
  }
  window.addEventListener('load', function () { setTimeout(warmFonts, 1200); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(warmFonts, 400); });
  /* 글자를 적으면 새 글꼴 조각을 받기도 하므로, 적고 난 뒤에도 한 번 더 담는다. */
  afterTyping = function () { setTimeout(warmFonts, 600); };
  if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist().catch(function () {}); } catch (e) {} }

  /* Safari에서 열었을 때만 홈 화면 추가 방법을 알려 준다. */
  var HINT_KEY = '__PREFIX__-install-hint';
  var standalone = navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  var iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var hintSeen = false;
  try { hintSeen = localStorage.getItem(HINT_KEY) === '1'; } catch (e) {}
  if (iOS && !standalone && !hintSeen) {
    var install = $('#install');
    install.hidden = false;
    $('#install-close').addEventListener('click', function () {
      install.hidden = true;
      try { localStorage.setItem(HINT_KEY, '1'); } catch (e) {}
    });
  }
  /*/PWA*/
  /*ART*/
  /* 미리보기 전용: 아래 막대로 아침 · 점심 · 저녁을 바꿔 본다. */
  function syncRemote() {
    var s = nowSlot();
    $$('#remote [data-slot]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-slot') === s)); });
  }
  $$('#remote [data-slot]').forEach(function (b) {
    b.addEventListener('click', function () { forced = b.getAttribute('data-slot'); syncRemote(); onClock(); });
  });
  syncRemote();
  /*/ART*/
