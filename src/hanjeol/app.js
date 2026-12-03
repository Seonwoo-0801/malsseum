  /* ── 한절 ── */
  var KEY = 'hanjeol-v1';
  /* 오늘의 말씀. 아직은 시안의 한 절 그대로다. */
  var TODAY = {
    ref: '마태복음 11:28–30',
    text: '수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라 나는 마음이 온유하고 겸손하니 나의 멍에를 메고 내게 배우라 그러면 너희 마음이 쉼을 얻으리니 이는 내 멍에는 쉽고 내 짐은 가벼움이라 하시니라'
  };
  /* 날짜별 한 줄: { v: 1, lines: { 'YYYY-MM-DD': { line, ref, text, at } } } */
  var data = loadStore(KEY, function (d) { return d.lines && typeof d.lines === 'object'; }) || { v: 1, lines: {} };
  var saveFailed = false;
  var slot = null;
  function lineOf(k) { var e = data.lines[k]; return e && typeof e.line === 'string' ? e.line : ''; }
  function startDay() {
    today = dayOf(new Date());
    todayKey = keyOf(today);
    $('#today-date').textContent = full(today);
  }

  /* 카드 덱 */
  var deck = $('#deck');
  var cards = $$('.card', deck);
  var dots = $$('.dot', $('#dots'));
  var prev = $('#prev'), next = $('#next');
  var idx = 0;
  function step() { return cards[1].offsetLeft - cards[0].offsetLeft; }
  function paint() {
    dots.forEach(function (d, i) { d.classList.toggle('is-on', i === idx); });
    prev.disabled = idx === 0;
    next.disabled = idx === cards.length - 1;
  }
  function go(i, instant) {
    i = Math.max(0, Math.min(cards.length - 1, i));
    deck.scrollTo({ left: i * step(), behavior: instant || reduce ? 'auto' : 'smooth' });
  }
  deck.addEventListener('scroll', function () {
    var s = step();
    if (!s) return;
    var i = Math.max(0, Math.min(cards.length - 1, Math.round(deck.scrollLeft / s)));
    if (i !== idx) { idx = i; paint(); }
  }, { passive: true });
  prev.addEventListener('click', function () { go(idx - 1); });
  next.addEventListener('click', function () { go(idx + 1); });
  window.addEventListener('resize', function () { go(idx, true); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return;
    if (archive.classList.contains('is-open')) { if (e.key === 'Escape') closeArchive(); return; }
    if (e.key === 'ArrowRight') go(idx + 1);
    if (e.key === 'ArrowLeft') go(idx - 1);
  });

  /* 내 한 줄 */
  var field = $('#note-field'), hint = $('#note-hint');
  var editing = false;
  function showNote() {
    var line = lineOf(todayKey);
    var done = !!line && !editing;
    $('#note-edit').hidden = done;
    $('#note-save').hidden = done;
    $('#note-done').hidden = !done;
    $('#note-next').hidden = !done;
    if (done) {
      $('#saved-line').textContent = '“' + line + '”';
      $('#saved-meta').textContent = md(today) + ' · ' + TODAY.ref;
      $('#save-warn').hidden = !saveFailed;
    }
  }
  $$('#starters button').forEach(function (b) {
    b.addEventListener('click', function () {
      field.value = b.getAttribute('data-start');
      hint.textContent = '';
      field.focus();
      try { field.setSelectionRange(field.value.length, field.value.length); } catch (e) {}
    });
  });
  field.addEventListener('input', function () { hint.textContent = ''; });
  oneLine(field);
  $('#note-save').addEventListener('click', function () {
    var v = clean(field.value);
    if (!v) { hint.textContent = '한 줄을 적어 주세요. 짧아도 괜찮아요.'; field.focus(); return; }
    data.lines[todayKey] = { line: v, ref: TODAY.ref, text: TODAY.text, at: Date.now() };
    saveFailed = !saveStore(KEY, data);
    editing = false;
    showNote(); renderArchive();
  });
  $('#note-redo').addEventListener('click', function () {
    editing = true;
    field.value = lineOf(todayKey);
    hint.textContent = '';
    showNote();
    field.focus();
    try { field.setSelectionRange(field.value.length, field.value.length); } catch (e) {}
  });

  /* 지난 한 줄 */
  var archive = $('#archive'), app = $('#app');
  function renderArchive() {
    var week = $('#week'); week.textContent = '';
    var keptWeek = 0;
    for (var n = 6; n >= 0; n--) {
      var d = daysAgo(n), kept = !!lineOf(keyOf(d));
      if (kept) keptWeek++;
      var cell = h('div', 'day' + (kept ? ' is-kept' : '') + (n === 0 ? ' is-today' : ''));
      cell.appendChild(h('span', '', n === 0 ? '오늘' : WD[d.getDay()]));
      cell.appendChild(h('b', '', String(d.getDate())));
      week.appendChild(cell);
    }
    $('#archive-count').textContent = '최근 7일 중 ' + keptWeek + '일';
    var keys = Object.keys(data.lines).filter(function (k) { return isDayKey(k) && lineOf(k); }).sort().reverse();
    var list = $('#entries'); list.textContent = '';
    $('#empty').hidden = keys.length > 0;
    list.hidden = keys.length === 0;
    keys.forEach(function (k) {
      var p = data.lines[k];
      var li = h('li', 'entry');
      var head = h('button', 'entry-head'); head.type = 'button'; head.setAttribute('aria-expanded', 'false');
      head.appendChild(h('span', 'entry-line', p.line));
      head.appendChild(h('span', 'entry-meta', (p.ref || TODAY.ref) + ' · ' + when(k)));
      head.appendChild(icon('chev'));
      var verse = h('p', 'entry-verse', p.text || TODAY.text); verse.hidden = true;
      head.addEventListener('click', function () {
        var open = head.getAttribute('aria-expanded') === 'true';
        head.setAttribute('aria-expanded', String(!open)); verse.hidden = open;
      });
      li.appendChild(head); li.appendChild(verse); list.appendChild(li);
    });
  }
  function openArchive() {
    archive.classList.add('is-open'); archive.setAttribute('aria-hidden', 'false');
    try { app.inert = true; } catch (e) {}
    $('#close-archive').focus({ preventScroll: true });
  }
  function closeArchive() {
    archive.classList.remove('is-open'); archive.setAttribute('aria-hidden', 'true');
    try { app.inert = false; } catch (e) {}
    $('#open-archive').focus({ preventScroll: true });
  }
  $('#open-archive').addEventListener('click', openArchive);
  $('#close-archive').addEventListener('click', closeArchive);
  $('#archive-scrim').addEventListener('click', closeArchive);

  /* 시간이 흐르면 하늘을 바꾸고, 앱을 켜 둔 채 하루가 넘어가면 새 하루로 넘긴다. */
  function onClock() {
    var s = nowSlot();
    if (s !== slot) { slot = s; paintSky(s); }
    if (keyOf(dayOf(new Date())) === todayKey) return;
    startDay();
    editing = false; saveFailed = false;
    field.value = ''; hint.textContent = '';
    showNote(); renderArchive(); go(0, true);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) onClock(); });
  window.addEventListener('pageshow', onClock);
  window.addEventListener('focus', onClock);
  setInterval(onClock, 30000);

  startDay(); slot = nowSlot(); paintSky(slot); showNote(); renderArchive(); paint();

  /*PWA*/
  /* '지난 한 줄'에서 펼쳐 보는 말씀의 글꼴도 미리 받아 두어, 인터넷이 없을 때에도 같은 글씨로 보이게 한다. */
  if (document.fonts && document.fonts.load) {
    try { document.fonts.load('400 15px "Noto Serif KR"', TODAY.text); } catch (e) {}
  }
  /*/PWA*/
