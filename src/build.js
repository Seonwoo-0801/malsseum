// 한 벌의 원본에서 두 가지를 만든다.
//  1) 사이트 묶음: 웹 주소에 올리면 홈 화면 앱이 되는 파일 (첫 화면 index.html, hanjeol/, haru/)
//  2) 미리보기: Claude 안에서 바로 열어 보는 페이지 (out/previews/*.html)
// 사이트 묶음은 기본으로 out/site 에 쓰고, SITE_DIR 을 주면 그곳에 쓴다 (저장소에서는 SITE_DIR=. 로 맨 위에 쓴다).
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(ROOT, 'out', 'site');
const PREVIEWS = path.join(ROOT, 'out', 'previews');
const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&family=Noto+Serif+KR:wght@400;500;600&display=swap';

// build 는 앱 파일이 바뀔 때마다 올린다. 서비스 워커가 이 값으로 옛 파일을 비운다.
const APPS = [
  {
    dir: 'hanjeol', prefix: 'hanjeol', name: '한절', build: 'v2-261203', artifact: '261203_한절_홈화면앱_v2',
    desc: '하루에 말씀 한 절, 세 가지 관점, 그리고 내 한 줄.'
  },
  {
    dir: 'haru', prefix: 'haruse', name: '하루 세 번', build: 'v1-261203', artifact: '261203_하루세번_홈화면앱_v1',
    desc: '같은 말씀을 하루 세 번. 아침에는 읽고, 점심에는 멈추고, 저녁에는 돌아봅니다.'
  }
];

const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };

// pick(text, 'PWA') 는 홈 화면 앱에만 들어갈 부분을 남기고 미리보기 전용 부분을 뺀다. 'ART' 는 그 반대.
function pick(text, keep) {
  const drop = keep === 'PWA' ? 'ART' : 'PWA';
  return text
    .replace(new RegExp(`[ \\t]*<!--${drop}-->[\\s\\S]*?<!--/${drop}-->\\n?`, 'g'), '')
    .replace(new RegExp(`[ \\t]*/\\*${drop}\\*/[\\s\\S]*?/\\*/${drop}\\*/\\n?`, 'g'), '')
    .replace(new RegExp(`<!--/?${keep}-->`, 'g'), '')
    .replace(new RegExp(`[ \\t]*/\\*/?${keep}\\*/\\n?`, 'g'), '');
}
// 첫 화면처럼 두 전용 부분이 모두 필요 없는 곳에서는 둘 다 뺀다.
function plain(text) {
  return text.replace(/[ \t]*\/\*(PWA|ART)\*\/[\s\S]*?\/\*\/\1\*\/\n?/g, '');
}
function leftovers(label, text) {
  const left = text.match(/<!--\/?(PWA|ART|REMOTE|INSTALL)-->|\/\*\/?(PWA|ART)\*\/|__[A-Z]+__/g);
  if (left) throw new Error(label + ': leftover build markers ' + left.join(' '));
}

const base = read('shared', 'base.css');
const common = read('shared', 'common.js');
const early = read('shared', 'early.js').trim();
const install = read('shared', 'install.html');
const remote = read('shared', 'remote.html');
const swTemplate = read('shared', 'sw.js');
// 화면 가장자리(노치, 홈 막대)만큼 위아래를 비운다. 미리보기에서는 Claude 가 같은 일을 해 준다.
const SKELETON = `:root { color-scheme: light; padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
[hidden] { display: none !important; }
`;

function head(title, desc, extra) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#5492CC">
${extra}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<script>${early}</script>
`;
}

for (const app of APPS) {
  const fill = (text) => text.split('__PREFIX__').join(app.prefix).split('__BUILD__').join(app.build).split('__NAME__').join(app.name);
  const css = base + '\n' + read(app.dir, 'style.css');
  const body = read(app.dir, 'body.html')
    .replace('<!--REMOTE-->\n', '<!--ART-->' + remote + '<!--/ART-->\n')
    .replace('<!--INSTALL-->\n', '<!--PWA-->' + install + '<!--/PWA-->\n');
  const js = fill(common + '\n' + read(app.dir, 'app.js'));

  const pwa = head(app.name, app.desc, `<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${app.name}">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
`) + `<style>
${SKELETON}${pick(css, 'PWA')}</style>
</head>
<body>
${pick(body, 'PWA')}<script>
(function () {
  'use strict';
${pick(js, 'PWA')}})();
</script>
</body>
</html>
`;
  const out = path.join(SITE, app.dir);
  write(path.join(out, 'index.html'), pwa);
  write(path.join(out, 'sw.js'), fill(swTemplate));
  write(path.join(out, 'manifest.webmanifest'), read(app.dir, 'manifest.webmanifest'));
  const icons = path.join(ROOT, 'icon', 'png', app.dir);
  for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
    fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
    fs.copyFileSync(path.join(icons, f), path.join(out, 'icons', f));
  }

  const preview = `<title>${app.artifact}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
${pick(css, 'ART')}</style>
<script>${early}</script>

${pick(body, 'ART')}<script>
(function () {
  'use strict';
${pick(js, 'ART')}})();
</script>
`;
  write(path.join(PREVIEWS, app.artifact + '.html'), preview);
  leftovers(app.dir + ' pwa', pwa); leftovers(app.dir + ' sw', fill(swTemplate)); leftovers(app.dir + ' preview', preview);
  console.log(app.dir.padEnd(8), 'index.html', pwa.length, 'chars;', app.artifact + '.html', preview.length, 'chars');
}

// 첫 화면: 두 앱으로 가는 길. 앱이 아니라 그냥 페이지라서 서비스 워커도 매니페스트도 없다.
const home = head('말씀 앱', '한절과 하루 세 번, 말씀 앱 두 가지.', `<link rel="icon" type="image/png" sizes="192x192" href="haru/icons/icon-192.png">
<link rel="apple-touch-icon" href="haru/icons/apple-touch-icon.png">
`) + `<style>
${SKELETON}${plain(base)}
${read('home', 'style.css')}</style>
</head>
<body>
${read('home', 'body.html')}</body>
</html>
`;
leftovers('home', home);
write(path.join(SITE, 'index.html'), home);
write(path.join(SITE, '.nojekyll'), '');
console.log('home     index.html', home.length, 'chars →', SITE);
