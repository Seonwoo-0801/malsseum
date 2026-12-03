/* __NAME__ 서비스 워커: 한 번 연 뒤에는 인터넷 없이도 앱이 열리게 한다.
   앱 파일은 인터넷이 되면 새 것을 받고, 안 되면 담아 둔 것을 쓴다. 글꼴은 담아 둔 것을 먼저 쓴다. */
const SHELL_CACHE = '__PREFIX__-shell-__BUILD__';
const FONT_CACHE = '__PREFIX__-fonts-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SLOW_NETWORK_MS = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('__PREFIX__-') && k !== SHELL_CACHE && k !== FONT_CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* 응답을 이미 돌려준 뒤에 끝나는 저장도 있어서, 수명 연장이 거절돼도 넘어간다. */
function keepAlive(event, promise) {
  try { event.waitUntil(promise); } catch (e) {}
}

/* Safari는 주소가 옮겨진(redirect) 응답을 화면 이동에 쓰지 못하므로 새 응답으로 다시 싼다. */
async function unwrapRedirect(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function shellResponse(event) {
  const request = event.request;
  const cache = await caches.open(SHELL_CACHE);
  let cached = await cache.match(request, { ignoreSearch: true });
  if (!cached && request.mode === 'navigate') cached = await cache.match('./index.html');

  const network = fetch(request).then(unwrapRedirect).then((response) => {
    if (response && response.ok) keepAlive(event, cache.put(request, response.clone()).catch(() => {}));
    return response;
  });
  if (!cached) return network;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (response) => { if (!settled) { settled = true; clearTimeout(timer); resolve(response); } };
    const timer = setTimeout(() => finish(cached), SLOW_NETWORK_MS);
    network.then((response) => finish(response && response.ok ? response : cached), () => finish(cached));
  });
}

async function fontResponse(event) {
  const request = event.request;
  const cache = await caches.open(FONT_CACHE);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.ok || response.type === 'opaque')) {
    keepAlive(event, cache.put(request, response.clone()).catch(() => {}));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    /* 이 앱 폴더 안의 파일만 맡는다. 같은 주소의 다른 앱은 건드리지 않는다. */
    if (!url.pathname.startsWith(new URL('./', self.location.href).pathname)) return;
    event.respondWith(shellResponse(event));
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(fontResponse(event));
  }
});
