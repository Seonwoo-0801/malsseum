// 사이트 묶음을 GitHub Pages 처럼 하위 경로(/malsseum/) 아래에서 내어 준다. 점검 스크립트들이 함께 쓴다.
const http = require('http');
const fs = require('fs');
const path = require('path');

const SITE = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(__dirname, '..', 'out', 'site');
const BASE = '/malsseum/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (!p.startsWith(BASE)) { res.writeHead(404); res.end('not found'); return; }
    p = p.slice(BASE.length - 1);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(SITE, p);
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    server,
    url: 'http://127.0.0.1:' + server.address().port + BASE,
    close: () => new Promise((r) => { server.close(r); if (server.closeAllConnections) server.closeAllConnections(); })
  })));
}

const IPHONE = {
  viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  locale: 'ko-KR', timezoneId: 'Asia/Seoul'
};
// 한국 시간으로 그날 몇 시 몇 분인지 정한다.
const at = (day, hm) => new Date(day + 'T' + hm + ':00+09:00');

module.exports = { serve, SITE, IPHONE, at };
