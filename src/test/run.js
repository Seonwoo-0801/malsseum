// 아이폰 크기 화면에서 사이트 묶음을 실제로 열어 본다: 첫 화면, 한절, 하루 세 번.
// 시간은 한국 시간으로 정해 두고 아침 · 점심 · 저녁, 자정 넘김, 새벽 4시 넘김을 차례로 지난다.
// 실행: node test/run.js   (다 통과하면 0으로 끝난다)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve, SITE, IPHONE, at } = require('./serve');

const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const D1 = '2026-12-03', D2 = '2026-12-04';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  → ' + detail : ''));
}
const settle = (page, ms) => page.waitForTimeout(ms || 350);
// 시계를 옮기고, 앱이 화면에 다시 나타났을 때처럼 알려 준다.
async function setTime(page, day, hm) {
  await page.clock.setFixedTime(at(day, hm));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await settle(page, 200);
}
async function newPage(browser, extra) {
  const ctx = await browser.newContext(Object.assign({}, IPHONE, { deviceScaleFactor: 2 }, extra || {}));
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return { ctx, page, errors };
}
const overflowFree = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);
const serifOk = (page, weight) => page.evaluate((w) => document.fonts.check(w + ' 20px "Noto Serif KR"', '수고하고 멍에'), weight || 600);
const cacheInfo = (page) => page.evaluate(async () => {
  const out = {};
  for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).length;
  return out;
});
const skyOf = (page) => page.evaluate(() => document.documentElement.getAttribute('data-time'));

/* ── 첫 화면 ── */
async function home(browser) {
  console.log('\n[첫 화면]');
  const site = await serve();
  const { ctx, page, errors } = await newPage(browser);
  await page.clock.setFixedTime(at(D1, '12:40'));
  await page.goto(site.url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  check('첫 화면: 두 앱으로 가는 카드가 보임', (await page.locator('.app-card').count()) === 2, (await page.locator('.app-card b').allTextContents()).join(', '));
  check('첫 화면: 아이콘 그림 두 장이 뜸', await page.evaluate(() => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0)));
  check('첫 화면: 가로 넘침 없음', await overflowFree(page));
  await page.screenshot({ path: path.join(SHOTS, 'home.png') });
  await page.click('.app-card[href="hanjeol/"]');
  await page.waitForLoadState('load');
  check('첫 화면 → 한절로 이동', page.url() === site.url + 'hanjeol/' && (await page.title()) === '한절', page.url().replace(site.url, '/'));
  await page.goto(site.url, { waitUntil: 'load' });
  await page.click('.app-card[href="haru/"]');
  await page.waitForLoadState('load');
  check('첫 화면 → 하루 세 번으로 이동', page.url() === site.url + 'haru/' && (await page.title()) === '하루 세 번', page.url().replace(site.url, '/'));
  check('첫 화면: 콘솔 오류 없음', errors.length === 0, errors.join(' | ') || 'none');
  await ctx.close(); await site.close();
}

/* ── 한절 ── */
async function hanjeol(browser) {
  console.log('\n[한절]');
  const site = await serve();
  const url = site.url + 'hanjeol/';
  const { ctx, page, errors } = await newPage(browser);
  await page.clock.setFixedTime(at(D1, '12:40'));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 800);

  check('날짜가 오늘로 표시됨', (await page.textContent('#today-date')) === '12월 3일 목요일', await page.textContent('#today-date'));
  check('낮 12시 40분에는 점심 하늘', (await skyOf(page)) === 'noon');
  check('상태 막대 색(theme-color)이 하늘 맨 위 색과 같음', (await page.getAttribute('meta[name="theme-color"]', 'content')).toUpperCase() === '#5492CC', await page.getAttribute('meta[name="theme-color"]', 'content'));
  check('글꼴(Noto Serif KR) 적용', await serifOk(page));
  check('가로 넘침 없음', await overflowFree(page));
  check('Safari에서 열면 홈 화면 추가 안내가 보임', await page.isVisible('#install'));
  await page.screenshot({ path: path.join(SHOTS, 'hanjeol-1-first-open.png') });
  await page.click('#install-close');
  check('안내를 닫으면 사라짐', !(await page.isVisible('#install')));

  // 카드 넘기기
  for (let i = 0; i < 5; i++) { await page.click('#next'); await settle(page, 450); }
  const dotIndex = () => page.evaluate(() => Array.from(document.querySelectorAll('.dot')).findIndex((d) => d.classList.contains('is-on')));
  check('다음 버튼으로 마지막 장(6/6)까지 이동', (await dotIndex()) === 5 && (await page.isDisabled('#next')), 'dot ' + (await dotIndex()));
  await page.evaluate(() => document.getElementById('deck').scrollTo({ left: 0, behavior: 'instant' }));
  await settle(page, 300);
  check('처음 장으로 돌아가면 이전 버튼이 꺼짐', (await dotIndex()) === 0 && (await page.isDisabled('#prev')));
  await page.evaluate(() => { const d = document.getElementById('deck'); d.scrollTo({ left: d.scrollWidth, behavior: 'instant' }); });
  await settle(page, 300);

  // 한 줄 남기기
  await page.click('#note-save');
  check('빈 한 줄은 안내 문구가 나옴', (await page.textContent('#note-hint')).includes('한 줄을 적어 주세요'));
  await page.click('#starters button:nth-child(2)');
  await page.keyboard.type('애써 만드는 게 아니라 받는 것');
  await page.keyboard.press('Enter');
  check('줄바꿈 키는 줄을 바꾸지 않고 자판을 내림', await page.evaluate(() => document.activeElement !== document.getElementById('note-field') && !document.getElementById('note-field').value.includes('\n')));
  await page.click('#note-save');
  check('남기기 후 저장된 한 줄이 보임', (await page.textContent('#saved-line')) === '“쉼이란 애써 만드는 게 아니라 받는 것”', await page.textContent('#saved-line'));
  check('저장 실패 경고는 보이지 않음', !(await page.isVisible('#save-warn')));
  await page.screenshot({ path: path.join(SHOTS, 'hanjeol-2-saved.png') });

  // 지난 한 줄
  await page.click('#open-archive');
  await settle(page, 600);
  check('지난 한 줄: 최근 7일 중 1일', (await page.textContent('#archive-count')) === '최근 7일 중 1일', await page.textContent('#archive-count'));
  check('지난 한 줄: 오늘 기록 1건', (await page.locator('.entry').count()) === 1 && (await page.textContent('.entry-meta')) === '마태복음 11:28–30 · 오늘', await page.textContent('.entry-meta'));
  await page.click('.entry-head');
  check('기록을 누르면 말씀 본문이 펼쳐짐', await page.isVisible('.entry-verse'));
  await page.screenshot({ path: path.join(SHOTS, 'hanjeol-3-archive.png') });
  await page.mouse.click(196, 4);
  await settle(page, 600);
  check('시트 바깥(어두운 곳)을 누르면 닫힘', !(await page.evaluate(() => document.getElementById('archive').classList.contains('is-open'))));
  await page.click('#open-archive'); await settle(page, 500);
  await page.click('#close-archive'); await settle(page, 600);
  check('닫기 버튼으로도 닫힘', !(await page.evaluate(() => document.getElementById('archive').classList.contains('is-open'))));

  // 고치기: 다시 저장하기 전까지 이전 한 줄이 남아 있어야 한다.
  await page.click('#note-redo');
  check('고치기를 누르면 이전 한 줄이 입력란에 들어옴', (await page.inputValue('#note-field')) === '쉼이란 애써 만드는 게 아니라 받는 것');
  const stillStored = await page.evaluate(() => JSON.parse(localStorage.getItem('hanjeol-v1')).lines);
  check('고치는 중에도 저장된 한 줄은 유지됨 (날짜 2026-12-03)', stillStored['2026-12-03'] && stillStored['2026-12-03'].line === '쉼이란 애써 만드는 게 아니라 받는 것', Object.keys(stillStored).join(','));
  await page.fill('#note-field', '쉼은 내가 만드는 게 아니라 받는 것');
  await page.click('#note-save');
  check('고쳐서 다시 남김', (await page.textContent('#saved-line')) === '“쉼은 내가 만드는 게 아니라 받는 것”');

  // 다시 열기(새로고침)
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  check('서비스 워커가 화면을 맡음', await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)));
  await settle(page, 2500);
  await page.reload({ waitUntil: 'load' });
  await settle(page, 600);
  check('다시 열어도 오늘의 한 줄이 남아 있음', (await page.textContent('#saved-line')) === '“쉼은 내가 만드는 게 아니라 받는 것”');
  check('다시 열면 홈 화면 추가 안내는 다시 뜨지 않음', !(await page.isVisible('#install')));
  const caches1 = await cacheInfo(page);
  check('앱 파일과 글꼴이 기기에 담김', Object.keys(caches1).some((k) => k === 'hanjeol-shell-v2-261203') && (caches1['hanjeol-fonts-v1'] || 0) > 1, JSON.stringify(caches1));

  // 시간이 흐르면 하늘이 바뀐다.
  await setTime(page, D1, '21:30');
  check('밤 9시 30분에는 저녁 하늘', (await skyOf(page)) === 'pm');
  check('저녁 하늘의 상태 막대 색', (await page.getAttribute('meta[name="theme-color"]', 'content')).toUpperCase() === '#14173A', await page.getAttribute('meta[name="theme-color"]', 'content'));

  // 인터넷 끊고 열기: 오프라인으로 바꾸고 서버도 내린다.
  await ctx.setOffline(true);
  await site.close();
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 800);
  check('인터넷 없이도 앱이 열림', (await page.textContent('h1')) === '오늘의 한 절' && (await page.textContent('.v-lead')).includes('수고하고 무거운 짐진 자들아'));
  check('인터넷 없이도 오늘의 한 줄이 남아 있음', (await page.textContent('#saved-line')) === '“쉼은 내가 만드는 게 아니라 받는 것”');
  check('인터넷 없이도 글꼴이 적용됨', await serifOk(page));
  await page.screenshot({ path: path.join(SHOTS, 'hanjeol-4-offline-evening.png') });

  // 자정을 넘겨도 새벽 4시 전까지는 같은 하루다.
  await setTime(page, D2, '01:30');
  check('새벽 1시 30분: 아직 12월 3일로 표시', (await page.textContent('#today-date')) === '12월 3일 목요일', await page.textContent('#today-date'));
  check('새벽 1시 30분: 오늘의 한 줄이 그대로 보임', await page.evaluate(() => !document.getElementById('note-done').hidden));
  // 새벽 4시가 지나면 새 하루.
  await setTime(page, D2, '07:10');
  check('다음 날 아침: 날짜가 12월 4일로 바뀜', (await page.textContent('#today-date')) === '12월 4일 금요일', await page.textContent('#today-date'));
  check('다음 날 아침: 아침 하늘', (await skyOf(page)) === 'am');
  check('다음 날에는 한 줄 입력란이 새로 열림', await page.evaluate(() => !document.getElementById('note-edit').hidden && document.getElementById('note-done').hidden && document.getElementById('note-field').value === ''));
  await page.click('#open-archive');
  await settle(page, 600);
  check('어제 한 줄은 지난 한 줄에 "어제"로 남음', (await page.textContent('.entry-meta')) === '마태복음 11:28–30 · 어제', await page.textContent('.entry-meta'));
  check('지난 한 줄: 최근 7일 중 1일 (어제)', (await page.textContent('#archive-count')) === '최근 7일 중 1일' && (await page.locator('.day.is-kept').count()) === 1 && !(await page.locator('.day.is-today.is-kept').count()));
  await page.click('#close-archive');
  check('한절: 콘솔 오류 없음', errors.length === 0, errors.join(' | ') || 'none');
  await ctx.close();

  // 어두운 화면 모드와 빈 기록 상태 (새 사용자)
  const dark = await newPage(browser, { colorScheme: 'dark' });
  await dark.page.clock.setFixedTime(at(D1, '07:30'));
  await dark.page.setContent(fs.readFileSync(path.join(SITE, 'hanjeol', 'index.html'), 'utf8'), { waitUntil: 'load' });
  await dark.page.evaluate(() => document.fonts.ready);
  await settle(dark.page, 600);
  await dark.page.click('#open-archive');
  await settle(dark.page, 600);
  check('기록이 없으면 빈 상태 안내가 보임', (await dark.page.isVisible('#empty')) && !(await dark.page.isVisible('#entries')));
  await dark.page.screenshot({ path: path.join(SHOTS, 'hanjeol-5-dark-archive-empty.png') });
  await dark.ctx.close();
}

/* ── 하루 세 번 ── */
async function haru(browser) {
  console.log('\n[하루 세 번]');
  const site = await serve();
  const url = site.url + 'haru/';
  const { ctx, page, errors } = await newPage(browser);
  const tab = (m, what) => page.evaluate(([m, what]) => {
    const b = document.getElementById('tab-' + m);
    return what === 'sub' ? b.querySelector('.tab-sub').textContent : what === 'selected' ? b.getAttribute('aria-selected') === 'true' : what === 'disabled' ? b.disabled : b.getAttribute('data-state');
  }, [m, what]);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('haruse-v1') || 'null'));
  const text = (sel) => page.textContent(sel);

  // 아침
  await page.clock.setFixedTime(at(D1, '07:30'));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 800);
  check('날짜가 오늘로 표시됨', (await text('#today-date')) === '12월 3일 목요일', await text('#today-date'));
  check('아침 7시 30분에는 아침 하늘', (await skyOf(page)) === 'am');
  check('상태 막대 색(theme-color)이 하늘 맨 위 색과 같음', (await page.getAttribute('meta[name="theme-color"]', 'content')).toUpperCase() === '#8090C4', await page.getAttribute('meta[name="theme-color"]', 'content'));
  check('글꼴(Noto Serif KR) 적용', await serifOk(page, 400));
  check('아직 열지 않은 점심 · 저녁 말씀의 글꼴도 미리 받아 둠', await serifOk(page, 500));
  check('가로 넘침 없음', await overflowFree(page));
  check('Safari에서 열면 홈 화면 추가 안내가 보임', await page.isVisible('#install'));
  await page.screenshot({ path: path.join(SHOTS, 'haru-0-first-open.png') });
  await page.click('#install-close');
  check('아침: 아침 탭이 골라져 있고 "지금"', (await tab('am', 'selected')) && (await tab('am', 'sub')) === '지금');
  check('아침: 점심 · 저녁은 아직 잠겨 있고 열리는 때가 적힘', (await tab('noon', 'disabled')) && (await tab('pm', 'disabled')) && (await tab('noon', 'sub')) === '오전 11시부터' && (await tab('pm', 'sub')) === '오후 5시부터');
  check('아침: 오늘 0/3', (await text('#ring-count')) === '0/3' && (await text('#week-sum')) === '21번 가운데 0번');
  check('아침: 말씀 세 절이 보임', (await page.locator('#moment .mo-verse p').count()) === 3 && (await text('#moment .mo-name')) === '아침 · 읽기');
  await page.screenshot({ path: path.join(SHOTS, 'haru-1-morning.png') });
  await page.click('.mo-cta');
  await settle(page);
  check('마음에 담기 → 아침 마침', (await tab('am', 'sub')) === '마쳤어요' && (await text('#ring-count')) === '1/3' && (await text('.mo-result')) === '마음에 담았어요');
  check('아침을 마치면 다음 말씀이 언제 열리는지 알려 줌', (await text('.mo-next')) === '다음 말씀은 오전 11시부터 열려요.', await text('.mo-next'));
  check('최근 7일: 21번 가운데 1번', (await text('#week-sum')) === '21번 가운데 1번' && (await page.locator('.wk-dot.is-on').count()) === 1);

  // 점심
  await setTime(page, D1, '12:40');
  check('낮 12시 40분: 점심 하늘, 점심 탭으로 넘어감', (await skyOf(page)) === 'noon' && (await tab('noon', 'selected')) && (await tab('noon', 'sub')) === '지금' && (await tab('am', 'sub')) === '마쳤어요');
  check('점심: 질문과 답 셋이 보임', (await text('.mo-q')) === '오전 동안 혼자 지고 있던 짐이 있었나요?' && (await page.locator('.opt').count()) === 3);
  await page.click('.opt:nth-child(1)');
  await settle(page);
  check('점심: 답을 고르면 이어지는 말이 나오고 마침', (await text('.mo-reply')).startsWith('그 짐 옆자리에') && (await tab('noon', 'sub')) === '마쳤어요' && (await text('#ring-count')) === '2/3');
  check('점심을 마치면 저녁이 언제 열리는지 알려 줌', (await text('.mo-next')) === '다음 말씀은 오후 5시부터 열려요.', await text('.mo-next'));
  await page.click('.opt:nth-child(2)');
  await settle(page);
  check('점심: 답을 바꿀 수 있음', (await text('.mo-reply')).startsWith('감사한 오전이네요') && (await stored()).days['2026-12-03'].noon === '없었어요');
  await page.screenshot({ path: path.join(SHOTS, 'haru-2-noon-answered.png') });

  // 저녁
  await setTime(page, D1, '21:30');
  check('밤 9시 30분: 저녁 하늘, 저녁 탭으로 넘어감', (await skyOf(page)) === 'pm' && (await tab('pm', 'selected')) && (await tab('pm', 'sub')) === '지금');
  check('저녁: 답을 고르기 전에는 한 줄 입력란이 없음', (await page.locator('#pm-note').count()) === 0);
  await page.click('.opt:nth-child(1)');
  await settle(page);
  check('저녁: 답을 고르면 한 줄 입력란과 "하루 마치기"가 나옴', (await page.isVisible('#pm-note')) && (await text('.mo-cta')) === '하루 마치기');
  await page.click('#pm-note');
  await page.keyboard.type('혼자가 아니라는 말이 오후 내내 남았다');
  await page.keyboard.press('Enter');
  check('저녁: 줄바꿈 키는 자판을 내림', await page.evaluate(() => document.activeElement.id !== 'pm-note' && !document.getElementById('pm-note').value.includes('\n')));
  check('저녁: 적는 동안에도 저장됨', (await stored()).days['2026-12-03'].note === '혼자가 아니라는 말이 오후 내내 남았다');
  await page.click('.mo-cta');
  await settle(page);
  check('하루 마치기 → 3/3, 모두 마쳤다는 안내', (await text('#ring-count')) === '3/3' && (await page.isVisible('#all-done')) && (await text('.mo-result')) === '하루를 마쳤어요');
  check('저녁을 마치면 내일을 알려 줌', (await text('.mo-next')) === '내일 아침에 다시 만나요.');
  check('남긴 한 줄에 오늘 저녁 기록이 보임', (await page.isVisible('#lines')) && (await text('.ln-text')) === '혼자가 아니라는 말이 오후 내내 남았다' && (await text('.ln-meta')) === '오늘 저녁', await text('.ln-meta'));
  check('최근 7일: 21번 가운데 3번', (await text('#week-sum')) === '21번 가운데 3번' && (await page.locator('.wk-dot.is-on').count()) === 3);
  await page.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTop = s.scrollHeight; });
  await page.screenshot({ path: path.join(SHOTS, 'haru-3-evening-done.png') });
  await page.click('.mo-foot .pill');
  await settle(page);
  check('고치기를 누르면 적어 둔 한 줄과 함께 다시 열림', (await page.inputValue('#pm-note')) === '혼자가 아니라는 말이 오후 내내 남았다' && (await text('#ring-count')) === '2/3');
  await page.fill('#pm-note', '혼자가 아니라는 말이 하루 종일 남았다');
  await page.click('.mo-cta');
  await settle(page);
  check('고쳐서 다시 마침', (await text('.ln-text')) === '혼자가 아니라는 말이 하루 종일 남았다' && (await text('#ring-count')) === '3/3');
  check('가로 넘침 없음 (저녁)', await overflowFree(page));

  // 다시 열기, 기기에 담긴 파일, 인터넷 없이 열기
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  check('서비스 워커가 화면을 맡음', await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)));
  await settle(page, 2500);
  await page.reload({ waitUntil: 'load' });
  await settle(page, 600);
  check('다시 열어도 오늘 기록이 남아 있음', (await text('#ring-count')) === '3/3' && (await text('.ln-text')) === '혼자가 아니라는 말이 하루 종일 남았다');
  check('다시 열면 홈 화면 추가 안내는 다시 뜨지 않음', !(await page.isVisible('#install')));
  const caches1 = await cacheInfo(page);
  check('앱 파일과 글꼴이 기기에 담김', Object.keys(caches1).some((k) => k === 'haruse-shell-v1-261203') && (caches1['haruse-fonts-v1'] || 0) > 1, JSON.stringify(caches1));

  // 같은 주소의 한절을 함께 열어도 서로의 파일과 기록을 건드리지 않는다.
  const other = await ctx.newPage();
  await other.clock.setFixedTime(at(D1, '21:40'));
  await other.goto(site.url + 'hanjeol/', { waitUntil: 'load' });
  await other.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await settle(other, 2500);
  const both = await cacheInfo(other);
  check('두 앱의 파일이 따로 담김', ['haruse-shell-v1-261203', 'hanjeol-shell-v2-261203'].every((k) => both[k] >= 6), JSON.stringify(both));
  check('한절을 열어도 하루 세 번의 기록은 그대로', (await stored()).days['2026-12-03'].done.pm === true && (await other.evaluate(() => localStorage.getItem('hanjeol-v1'))) === null);
  await other.close();

  await ctx.setOffline(true);
  await site.close();
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 800);
  check('인터넷 없이도 앱이 열리고 기록이 보임', (await text('h1')) === '오늘의 말씀' && (await text('#ring-count')) === '3/3');
  check('인터넷 없이도 글꼴이 적용됨 (저녁 말씀)', await serifOk(page, 500));

  // 자정을 넘겨도 새벽 4시 전까지는 같은 하루, 4시가 지나면 새 하루.
  await setTime(page, D2, '01:30');
  check('새벽 1시 30분: 아직 12월 3일, 저녁 하늘', (await text('#today-date')) === '12월 3일 목요일' && (await skyOf(page)) === 'pm' && (await text('#ring-count')) === '3/3');
  await setTime(page, D2, '07:10');
  check('다음 날 아침: 12월 4일, 0/3, 아침 탭이 "지금"', (await text('#today-date')) === '12월 4일 금요일' && (await text('#ring-count')) === '0/3' && (await tab('am', 'sub')) === '지금' && (await tab('noon', 'disabled')) && !(await page.isVisible('#all-done')));
  check('다음 날: 최근 7일에 어제의 세 번이 남음', (await text('#week-sum')) === '21번 가운데 3번' && (await page.locator('.wk-dot.is-on').count()) === 3);
  check('다음 날: 남긴 한 줄이 "어제 저녁"으로 남음', (await text('.ln-meta')) === '어제 저녁', await text('.ln-meta'));
  check('다음 날 아침, 인터넷 없이도 아침 말씀 글꼴이 적용됨', (await page.locator('#moment .mo-verse p').count()) === 3 && (await serifOk(page, 400)));
  await page.screenshot({ path: path.join(SHOTS, 'haru-4-next-morning-offline.png') });
  check('하루 세 번: 콘솔 오류 없음', errors.length === 0, errors.join(' | ') || 'none');
  await ctx.close();

  // 놓친 말씀: 저녁에 처음 열면 아침 · 점심도 지금 할 수 있다.
  const late = await newPage(browser, { colorScheme: 'dark' });
  await late.page.clock.setFixedTime(at(D1, '21:30'));
  await late.page.setContent(fs.readFileSync(path.join(SITE, 'haru', 'index.html'), 'utf8'), { waitUntil: 'load' });
  await late.page.evaluate(() => document.fonts.ready);
  await settle(late.page, 600);
  const lt = (sel) => late.page.textContent(sel);
  check('저녁에 처음 열면: 저녁이 "지금", 아침 · 점심은 "지금 해도 돼요"', (await lt('#tab-pm .tab-sub')) === '지금' && (await lt('#tab-am .tab-sub')) === '지금 해도 돼요' && (await lt('#tab-noon .tab-sub')) === '지금 해도 돼요');
  await late.page.click('#tab-am');
  await settle(late.page);
  check('놓친 아침을 누르면 아침 말씀이 열림', (await lt('#moment .mo-name')) === '아침 · 읽기' && (await lt('.mo-state')) === '지금 해도 괜찮아요');
  await late.page.click('.mo-cta');
  await settle(late.page);
  check('놓친 아침을 마치면 남은 점심으로 안내', (await lt('.mo-next')) === '점심 말씀이 기다리고 있어요.' && (await lt('.mo-foot .pill')) === '점심 말씀 보기', await lt('.mo-next'));
  await late.page.click('.mo-foot .pill');
  await settle(late.page);
  check('안내 버튼을 누르면 점심 말씀으로 넘어감', (await lt('#moment .mo-name')) === '점심 · 멈춤' && (await late.page.getAttribute('#tab-noon', 'aria-selected')) === 'true');
  await late.page.screenshot({ path: path.join(SHOTS, 'haru-5-dark-catch-up.png') });
  check('놓친 말씀 흐름: 오류 없음', late.errors.length === 0, late.errors.join(' | ') || 'none');
  await late.ctx.close();
}

(async () => {
  for (const f of ['index.html', '.nojekyll', 'hanjeol/index.html', 'hanjeol/sw.js', 'hanjeol/manifest.webmanifest', 'hanjeol/icons/apple-touch-icon.png', 'haru/index.html', 'haru/sw.js', 'haru/manifest.webmanifest', 'haru/icons/apple-touch-icon.png']) {
    if (!fs.existsSync(path.join(SITE, f))) { console.error('missing ' + f + ' in ' + SITE); process.exit(2); }
  }
  for (const app of ['hanjeol', 'haru']) {
    const m = JSON.parse(fs.readFileSync(path.join(SITE, app, 'manifest.webmanifest'), 'utf8'));
    check(app + ': 매니페스트가 하위 폴더 기준이고 아이콘 파일이 모두 있음', m.start_url === './' && m.scope === './' && m.display === 'standalone' && m.icons.every((i) => fs.existsSync(path.join(SITE, app, i.src))), m.name);
  }
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ proxy: proxy ? { server: proxy, bypass: '127.0.0.1,localhost' } : undefined });
  const only = process.argv[2];
  if (!only || only === 'home') await home(browser);
  if (!only || only === 'hanjeol') await hanjeol(browser);
  if (!only || only === 'haru') await haru(browser);
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + ' / ' + results.length + ' passed');
  if (failed.length) console.log('failed:\n  ' + failed.map((f) => f.name).join('\n  '));
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
