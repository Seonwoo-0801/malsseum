// 미리보기 페이지(Artifact용)를 게시 때와 비슷한 뼈대에 넣어 휴대폰 폭과 넓은 화면에서 한 번 본다.
// 실행: node test/look-preview.js → test/shots/preview-*.png
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { at } = require('./serve');

const OUT = path.join(__dirname, '..', 'out', 'previews');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const wrap = (fragment) => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>${fragment}</body></html>`;

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
  for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith('.html'))) {
    const app = file.includes('한절') ? 'hanjeol' : 'haru';
    for (const [name, opts, slot] of [
      ['phone', { viewport: { width: 393, height: 760 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, 'am'],
      ['wide-dark', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'dark' }, 'pm'],
      ['wide-light', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }, 'noon']
    ]) {
      const ctx = await browser.newContext(Object.assign({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' }, opts));
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      await page.clock.setFixedTime(at('2026-12-03', '15:20'));
      await page.setContent(wrap(fs.readFileSync(path.join(OUT, file), 'utf8')), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      await page.click('#remote [data-slot="' + slot + '"]');
      await page.waitForTimeout(1100);
      if (app === 'hanjeol' && name !== 'phone') { await page.click('#next'); await page.click('#next'); await page.waitForTimeout(700); }
      const info = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        install: !!document.getElementById('install'),
        sw: /serviceWorker/.test(document.documentElement.innerHTML),
        sky: document.documentElement.getAttribute('data-time'),
        pressed: Array.from(document.querySelectorAll('#remote [aria-pressed="true"]')).map((b) => b.textContent).join(','),
        title: document.title
      }));
      await page.screenshot({ path: path.join(SHOTS, 'preview-' + app + '-' + name + '.png') });
      console.log(app, name, JSON.stringify(info), 'errors:', errors.join(' | ') || 'none');
      await ctx.close();
    }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
