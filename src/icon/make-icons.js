// 아이콘 원본(hanjeol.html, haru.html)을 1024 크기로 그려 PNG 두 장씩(일반, 마스크용)을 만든다. 크기별 축소는 resize.py가 한다.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
  for (const app of ['hanjeol', 'haru']) {
    const out = path.join(__dirname, 'png', app);
    fs.mkdirSync(out, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
    await page.goto('file://' + path.join(__dirname, app + '.html'));
    await page.evaluate(() => document.fonts.ready);
    if (app === 'hanjeol') {
      const loaded = await page.evaluate(() => document.fonts.check('600 100px "Noto Serif KR"', '한절'));
      if (!loaded) throw new Error('Noto Serif KR did not load; the icon would use a fallback font');
    }
    await page.waitForTimeout(300);
    await page.locator('#icon').screenshot({ path: path.join(out, 'icon-1024.png') });
    await page.evaluate(() => document.getElementById('icon').classList.add('maskable'));
    await page.waitForTimeout(100);
    await page.locator('#icon').screenshot({ path: path.join(out, 'icon-maskable-1024.png') });
    await page.close();
    console.log(app, 'rendered icon-1024.png and icon-maskable-1024.png');
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
