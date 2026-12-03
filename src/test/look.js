// 두 앱을 아이폰 크기에서 시간대(아침 · 점심 · 저녁)와 밝은/어두운 화면별로 한 번씩 찍어 눈으로 본다.
// 실행: node test/look.js  → test/shots/look-*.png
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { serve, IPHONE, at } = require('./serve');

const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const DAY = '2026-12-03';
const TIMES = { am: '07:30', noon: '12:40', pm: '21:30' };
// 홈 화면 앱으로 열었을 때의 위아래 여백(상태 막대 59, 홈 막대 34)을 흉내 낸다. Chromium 은 이 값을 주지 않는다.
const INSETS = `:root{padding-top:59px!important;padding-bottom:34px!important;--sat:59px;--sab:34px}
.fake-sb{position:fixed;inset:0 0 auto 0;height:59px;z-index:99;display:flex;align-items:center;justify-content:space-between;padding:14px 34px 0 46px;font:600 16px -apple-system,system-ui,sans-serif;color:#fff;pointer-events:none}
.fake-sb.dark{color:#000}.fake-hb{position:fixed;left:50%;bottom:8px;width:136px;height:5px;margin-left:-68px;border-radius:3px;background:currentColor;opacity:.8;z-index:99;pointer-events:none}`;

async function open(browser, url, slot, scheme, opts) {
  const ctx = await browser.newContext(Object.assign({}, IPHONE, { deviceScaleFactor: 1, colorScheme: scheme }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.clock.setFixedTime(at(DAY, TIMES[slot]));
  await page.addInitScript(() => { try { localStorage.setItem('hanjeol-install-hint', '1'); localStorage.setItem('haruse-install-hint', '1'); } catch (e) {} });
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (opts && opts.insets) {
    await page.addStyleTag({ content: INSETS });
    await page.evaluate((dark) => {
      const sb = document.createElement('div'); sb.className = 'fake-sb' + (dark ? ' dark' : ''); sb.innerHTML = '<span>9:41</span><span>●●● ▮</span>'; document.body.appendChild(sb);
      const hb = document.createElement('div'); hb.className = 'fake-hb'; hb.style.color = getComputedStyle(document.documentElement).getPropertyValue('--wp-ink'); document.body.appendChild(hb);
    }, opts.insets === 'dark');
  }
  await page.waitForTimeout(500);
  return { ctx, page };
}

(async () => {
  const site = await serve();
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ proxy: proxy ? { server: proxy, bypass: '127.0.0.1,localhost' } : undefined });
  const shot = async (page, name) => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(SHOTS, 'look-' + name + '.png') }); console.log(name); };
  const only = process.argv[2] || '';

  if (!only || only === 'hanjeol') {
    for (const scheme of ['light', 'dark']) {
      for (const slot of ['am', 'noon', 'pm']) {
        const { ctx, page } = await open(browser, site.url + 'hanjeol/', slot, scheme, { insets: slot === 'am' && scheme === 'light' ? 'dark' : true });
        await shot(page, `hanjeol-${scheme}-${slot}-1`);
        const n = slot === 'am' ? 1 : slot === 'noon' ? 2 : 5;
        for (let i = 0; i < n; i++) { await page.click('#next'); await page.waitForTimeout(420); }
        if (slot === 'pm') { await page.click('#starters button:nth-child(2)'); await page.keyboard.type('애써 만드는 게 아니라 받는 것'); await page.keyboard.press('Enter'); }
        await shot(page, `hanjeol-${scheme}-${slot}-2`);
        if (slot === 'pm') { await page.click('#note-save'); await shot(page, `hanjeol-${scheme}-${slot}-3`); await page.click('#open-archive'); await page.waitForTimeout(600); await page.click('.entry-head'); await shot(page, `hanjeol-${scheme}-${slot}-4`); }
        await ctx.close();
      }
    }
  }
  if (!only || only === 'haru') {
    for (const scheme of ['light', 'dark']) {
      for (const slot of ['am', 'noon', 'pm']) {
        const { ctx, page } = await open(browser, site.url + 'haru/', slot, scheme, { insets: true });
        await shot(page, `haru-${scheme}-${slot}-1`);
        if (slot === 'am') { await page.click('.mo-cta'); await page.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTop = s.scrollHeight; }); await shot(page, `haru-${scheme}-${slot}-2`); }
        if (slot === 'noon') { await page.click('.opt:nth-child(1)'); await page.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTop = 230; }); await shot(page, `haru-${scheme}-${slot}-2`); }
        if (slot === 'pm') {
          await page.click('.opt:nth-child(1)'); await page.fill('#pm-note', '혼자가 아니라는 말이 오후 내내 남았다');
          await page.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTop = 250; }); await shot(page, `haru-${scheme}-${slot}-2`);
          await page.click('.mo-cta'); await page.evaluate(() => { const s = document.getElementById('scroll'); s.scrollTop = s.scrollHeight; }); await shot(page, `haru-${scheme}-${slot}-3`);
        }
        await ctx.close();
      }
    }
  }
  if (!only || only === 'home') {
    for (const [scheme, slot] of [['light', 'noon'], ['dark', 'pm']]) {
      const { ctx, page } = await open(browser, site.url, slot, scheme, { insets: true });
      await shot(page, `home-${scheme}-${slot}`);
      await ctx.close();
    }
  }
  await browser.close();
  await site.close();
})().catch((e) => { console.error(e); process.exit(1); });
