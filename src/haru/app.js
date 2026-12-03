  /* ── 하루 세 번: 같은 말씀을 하루 세 번, 세 가지 관점으로 ── */
  var KEY = 'haruse-v1';
  var VERSES = [
    ['28', '수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라'],
    ['29', '나는 마음이 온유하고 겸손하니 나의 멍에를 메고 내게 배우라 그러면 너희 마음이 쉼을 얻으리니'],
    ['30', '이는 내 멍에는 쉽고 내 짐은 가벼움이라 하시니라']
  ];
  var ORDER = ['am', 'noon', 'pm'];
  var M = {
    am: {
      name: '아침', act: '읽기', icon: 'rise', from: '오전 4시',
      think: '예수님은 잘 해낸 사람이 아니라 수고하고 짐 진 사람을 부르세요. 오늘 하루를 ‘해내야 할 일’이 아니라 ‘와도 된다’는 초대로 시작해 볼 수 있어요.',
      close: '오늘 하루를 ‘와도 된다’는 초대로 시작해요.'
    },
    noon: {
      name: '점심', act: '멈춤', icon: 'sun', from: '오전 11시', short: '나의 멍에를 메고 내게 배우라', cite: '마태복음 11:29',
      think: '멍에는 두 마리 소가 나란히 메는 나무 틀이에요. 혼자 끄는 것이 아니라, 옆자리에 함께 메는 분이 계신다고 볼 수 있어요.',
      q: '오전 동안 혼자 지고 있던 짐이 있었나요?',
      opts: [
        { t: '있었어요', re: '그 짐 옆자리에 함께 메는 분이 계세요. 지금 한 번 말씀드려 보세요.' },
        { t: '없었어요', re: '감사한 오전이네요. 오후에도 그 가벼움이 이어지길 바라요.' },
        { t: '모르겠어요', re: '괜찮아요. 오후에는 ‘혼자가 아니다’ 이 한 마디만 기억해 보세요.' }
      ]
    },
    pm: {
      name: '저녁', act: '돌아보기', icon: 'moon', from: '오후 5시', short: '내 멍에는 쉽고 내 짐은 가벼움이라', cite: '마태복음 11:30',
      think: '쉼은 짐이 사라져서가 아니라, 지는 방식이 달라져서 온다고 볼 수 있어요. 오늘의 짐은 여기 내려놓고 쉬어도 돼요.',
      q: '오늘 이 말씀이 떠오른 순간이 있었나요?',
      opts: [
        { t: '떠올랐어요', re: '말씀이 하루 속으로 들어왔네요. 그 순간을 한 줄로 남겨 보세요.' },
        { t: '잊고 지냈어요', re: '괜찮아요. 지금 다시 읽는 이 순간도 말씀 앞에 선 시간이에요.' }
      ],
      close: '오늘의 짐은 여기 내려놓고 편히 쉬세요.'
    }
  };
  var SUB = { done: '마쳤어요', now: '지금', missed: '지금 해도 돼요' };

  /* 날짜별 기록: { v: 1, days: { 'YYYY-MM-DD': { done: { am, noon, pm }, noon: '고른 답', pm: '고른 답', note: '한 줄' } } } */
  var data = loadStore(KEY, function (d) { return d.days && typeof d.days === 'object'; }) || { v: 1, days: {} };
  var saveFailed = false;
  var slot = null, sel = null;
  function blank() { return { done: { am: false, noon: false, pm: false }, noon: '', pm: '', note: '' }; }
  function rec(k) {
    var d = data.days[k];
    return d && typeof d === 'object' && d.done && typeof d.done === 'object' ? d : blank();
  }
  function day() { return rec(todayKey); }
  function change(fn) {
    var d = day(); fn(d);
    data.days[todayKey] = d;
    saveFailed = !saveStore(KEY, data);
  }
  function chosen(m) { var d = day(); return (M[m].opts || []).filter(function (x) { return x.t === d[m]; })[0] || null; }
  function doneTag(m) { return m === 'am' ? '마음에 담았어요' : m === 'noon' ? '‘' + day().noon + '’라고 답했어요' : '하루를 마쳤어요'; }
  function count() { var d = day(); return ORDER.filter(function (m) { return d.done[m]; }).length; }
  function stateOf(m) {
    var i = ORDER.indexOf(m), t = ORDER.indexOf(slot);
    return day().done[m] ? 'done' : i === t ? 'now' : i < t ? 'missed' : 'soon';
  }
  /* 마친 말씀 아래에 붙는 한 줄: 다음 말씀이 언제 열리는지, 또는 지금 열려 있는지. */
  function nextInfo(m) {
    var d = day();
    for (var j = ORDER.indexOf(m) + 1; j < 3; j++) {
      var k = ORDER[j];
      if (d.done[k]) continue;
      return stateOf(k) === 'soon' ? { text: '다음 말씀은 ' + M[k].from + '부터 열려요.' } : { text: M[k].name + ' 말씀이 기다리고 있어요.', go: k };
    }
    return { text: '내일 아침에 다시 만나요.' };
  }

  /* ── 그리기 ── */
  var scroller = $('#scroll');
  function paintTop() {
    var d = day(), n = count();
    $('#today-date').textContent = full(today);
    $('#ring-count').textContent = n + '/3';
    $('#ring').setAttribute('aria-label', '오늘 세 번 가운데 ' + n + '번');
    $$('.rg').forEach(function (c) { c.classList.toggle('is-on', !!d.done[c.getAttribute('data-m')]); });
    $('#all-done').hidden = n < 3;
  }

  var tabEls = {};
  function buildTabs() {
    var box = $('#tabs');
    ORDER.forEach(function (m) {
      var b = h('button', 'tab'); b.type = 'button'; b.id = 'tab-' + m; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'moment');
      b.appendChild(h('span', 'tab-top')); b.appendChild(h('span', 'tab-sub'));
      b.addEventListener('click', function () { if (b.disabled || sel === m) return; show(m); });
      box.appendChild(b); tabEls[m] = b;
    });
  }
  function paintTabs() {
    ORDER.forEach(function (m) {
      var b = tabEls[m], st = stateOf(m), top = b.firstChild;
      b.setAttribute('data-state', st);
      b.setAttribute('aria-selected', String(sel === m));
      b.disabled = st === 'soon';
      top.textContent = ''; top.appendChild(icon(st === 'done' ? 'check' : M[m].icon)); top.appendChild(document.createTextNode(M[m].name));
      b.lastChild.textContent = st === 'soon' ? M[m].from + '부터' : SUB[st];
    });
  }
  function show(m) {
    sel = m; paintTabs(); paintMoment('all');
    var top = $('#tabs').offsetTop - 12;
    if (scroller.scrollTop > top) scroller.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
  }

  function paintMoment(fresh) {
    var m = sel, mm = M[m], d = day(), st = stateOf(m), done = !!d.done[m], ans = chosen(m);
    var f = document.createDocumentFragment(), q;
    var head = h('div', 'mo-head');
    var name = h('p', 'mo-name'); name.appendChild(icon(mm.icon)); name.appendChild(document.createTextNode(mm.name + ' · ' + mm.act)); head.appendChild(name);
    if (st === 'now') head.appendChild(h('span', 'mo-badge', '지금'));
    else if (st === 'missed') head.appendChild(h('span', 'mo-state', '지금 해도 괜찮아요'));
    f.appendChild(head);

    if (m === 'am') {
      q = h('blockquote', 'mo-verse');
      VERSES.forEach(function (v) { var p = h('p'); p.appendChild(h('span', 'vn', v[0])); p.appendChild(document.createTextNode(v[1])); q.appendChild(p); });
    } else {
      q = h('blockquote', 'mo-verse is-one', '“' + mm.short + '”'); q.appendChild(h('cite', '', mm.cite));
    }
    f.appendChild(q);
    f.appendChild(h('p', 'mo-label', '이렇게 생각해 볼 수 있어요'));
    f.appendChild(h('p', 'mo-think', mm.think));

    if (m !== 'am') {
      f.appendChild(h('p', 'mo-q', mm.q));
      var opts = h('div', 'mo-opts');
      mm.opts.forEach(function (o) {
        var bt = h('button', 'opt', o.t); bt.type = 'button'; bt.setAttribute('aria-pressed', String(d[m] === o.t));
        bt.addEventListener('click', function () {
          if (day()[m] === o.t) return;
          change(function (x) { x[m] = o.t; if (m === 'noon') x.done.noon = true; });
          render('reply');
        });
        opts.appendChild(bt);
      });
      f.appendChild(opts);
      if (ans) { var re = h('p', 'mo-reply' + (fresh === 'reply' ? ' is-new' : ''), ans.re); re.setAttribute('role', 'status'); f.appendChild(re); }
    }

    if (m === 'am' && !done) {
      var c = h('button', 'mo-cta', '마음에 담기'); c.type = 'button';
      c.addEventListener('click', function () { change(function (x) { x.done.am = true; }); render('end'); });
      f.appendChild(c);
    }
    if (m === 'pm' && !done && ans) {
      var ta = h('textarea', 'mo-note'); ta.id = 'pm-note'; ta.maxLength = 80; ta.rows = 2; ta.value = d.note || '';
      ta.placeholder = '오늘의 한 줄. 적지 않아도 괜찮아요'; ta.setAttribute('aria-label', '오늘의 한 줄');
      ta.setAttribute('enterkeyhint', 'done'); ta.setAttribute('autocomplete', 'off');
      ta.addEventListener('input', function () { change(function (x) { x.note = clean(ta.value); }); });
      oneLine(ta);
      f.appendChild(ta);
      var c2 = h('button', 'mo-cta', '하루 마치기'); c2.type = 'button';
      c2.addEventListener('click', function () { change(function (x) { x.note = clean(ta.value); x.done.pm = true; }); render('end'); });
      f.appendChild(c2);
    }
    if (m === 'pm' && done && d.note) {
      var ln = h('p', 'mo-line'); ln.appendChild(h('span', '', '오늘의 한 줄')); ln.appendChild(document.createTextNode(d.note)); f.appendChild(ln);
    }
    if (saveFailed) f.appendChild(h('p', 'mo-warn', '이 기기에 저장하지 못했어요. 화면을 닫으면 오늘의 기록이 사라질 수 있어요.'));

    if (done) {
      var end = h('div', 'mo-end' + (fresh === 'end' || fresh === 'reply' ? ' is-new' : ''));
      if (m !== 'noon') {
        var r = h('p', 'mo-result'); r.appendChild(icon('check')); r.appendChild(document.createTextNode(doneTag(m))); end.appendChild(r);
        end.appendChild(h('p', 'mo-close', mm.close));
      }
      var nx = nextInfo(m), foot = h('div', 'mo-foot');
      foot.appendChild(h('p', 'mo-next', nx.text));
      if (nx.go) {
        var go = h('button', 'pill', M[nx.go].name + ' 말씀 보기'); go.type = 'button'; go.appendChild(icon('next'));
        go.addEventListener('click', function () { show(nx.go); });
        foot.appendChild(go);
      } else if (m === 'pm') {
        var redo = h('button', 'pill is-quiet', '고치기'); redo.type = 'button';
        redo.addEventListener('click', function () { change(function (x) { x.done.pm = false; }); render(); });
        foot.appendChild(redo);
      }
      end.appendChild(foot);
      f.appendChild(end);
    }

    var box = $('#moment');
    box.setAttribute('aria-labelledby', 'tab-' + m); box.setAttribute('data-m', m); box.setAttribute('data-state', st);
    box.textContent = ''; box.appendChild(f);
    box.classList.remove('is-in');
    if (fresh === 'all') { void box.offsetWidth; box.classList.add('is-in'); }
  }

  function paintWeek() {
    var g = $('#week-grid'); g.textContent = '';
    g.appendChild(h('span'));
    for (var n = 6; n >= 0; n--) g.appendChild(h('span', 'wk-day' + (n === 0 ? ' is-today' : ''), n === 0 ? '오늘' : WD[daysAgo(n).getDay()]));
    var total = 0;
    ORDER.forEach(function (m) {
      var lab = h('span', 'wk-lab'); lab.setAttribute('role', 'img'); lab.setAttribute('aria-label', M[m].name); lab.appendChild(icon(M[m].icon)); g.appendChild(lab);
      for (var n2 = 6; n2 >= 0; n2--) {
        var on = !!rec(keyOf(daysAgo(n2))).done[m];
        if (on) total++;
        g.appendChild(h('i', 'wk-dot ' + m + (on ? ' is-on' : '')));
      }
    });
    $('#week-sum').textContent = '21번 가운데 ' + total + '번';
  }
  function paintLines() {
    var keys = Object.keys(data.days).filter(function (k) { if (!isDayKey(k)) return false; var d = rec(k); return d.done.pm && clean(d.note); }).sort().reverse();
    var list = $('#lines-list'); list.textContent = '';
    $('#lines').hidden = keys.length === 0;
    keys.forEach(function (k) {
      var li = h('li'); li.appendChild(h('p', 'ln-text', rec(k).note)); li.appendChild(h('p', 'ln-meta', when(k) + ' 저녁')); list.appendChild(li);
    });
  }
  function render(fresh) { paintTop(); paintTabs(); paintMoment(fresh); paintWeek(); paintLines(); }

  /* 시간이 흐르면 하늘과 '지금'의 말씀을 바꾸고, 하루가 넘어가면 새 하루로 넘긴다. */
  function onClock() {
    var s = nowSlot(), t = dayOf(new Date()), k = keyOf(t);
    if (s === slot && k === todayKey) return;
    slot = s; today = t; todayKey = k; sel = s; saveFailed = false;
    paintSky(s); render('all');
    scroller.scrollTop = 0;
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) onClock(); });
  window.addEventListener('pageshow', onClock);
  window.addEventListener('focus', onClock);
  setInterval(onClock, 30000);

  today = dayOf(new Date()); todayKey = keyOf(today); slot = nowSlot(); sel = slot;
  paintSky(slot); buildTabs(); render();

  /*PWA*/
  /* 아직 열지 않은 말씀의 글꼴도 미리 받아 두어, 인터넷이 없을 때에도 같은 글씨로 보이게 한다. */
  if (document.fonts && document.fonts.load) {
    try {
      document.fonts.load('400 18px "Noto Serif KR"', VERSES.map(function (v) { return v[1]; }).join(' '));
      document.fonts.load('500 19px "Noto Serif KR"', '“”' + M.noon.short + M.pm.short);
    } catch (e) {}
  }
  /*/PWA*/
