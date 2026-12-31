// Служебный помощник сайта: запоминает страницы, чтобы игры открывались без интернета.
// Когда интернет есть — всегда берёт свежую версию, поэтому обновления приходят сразу.
// Файл собирается автоматически (node build.mjs): вместо меток подставляются версия и список страниц.

const VERSION = '4045831dee';
const CACHE = 'risunki-' + VERSION;
const CORE = [["index.html","./"],["manifest.webmanifest"],["games/luchiki/index.html","games/luchiki/"],["games/luchiki/manifest.webmanifest"],["games/gonki/index.html","games/gonki/"],["games/gonki/manifest.webmanifest"],["games/domik/index.html","games/domik/"],["games/domik/manifest.webmanifest"],["games/raskraska/index.html","games/raskraska/"],["games/raskraska/manifest.webmanifest"],["games/yarmarka/index.html","games/yarmarka/"],["games/yarmarka/manifest.webmanifest"],["games/pokatushki/index.html","games/pokatushki/"],["games/pokatushki/manifest.webmanifest"],["games/park/index.html","games/park/"],["games/park/manifest.webmanifest"],["games/geroy/index.html","games/geroy/"],["assets/icons/icon-192.png"],["assets/icons/icon-512.png"],["assets/icons/icon-maskable-512.png"],["assets/icons/apple-touch-icon.png"]];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          CORE.map(([url, alias]) =>
            fetch(url, { cache: 'reload' }).then((res) => {
              if (!res.ok) throw new Error(url);
              return cache.put(alias || url, res); // страница лежит один раз, под коротким адресом (см. klyuch)
            }).catch((e) => {
              if (alias) throw e; // страницы обязательны; значок или манифест докачаются позже
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('risunki-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Под каким адресом страница лежит в запасе: games/x/index.html и games/x/ — одно и то же */
const klyuch = (url) => url.origin + url.pathname.replace(/\/index\.html$/, '/');

/** Страницы: сначала сеть (свежая версия), а если её нет или она медленная — сохранённая копия */
async function page(url) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(klyuch(url));
  const fresh = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(async (res) => {
    // ответ после переадресации браузер не примет как страницу — отдаём настоящую переадресацию
    if (res.redirected) return Response.redirect(res.url, 302);
    if (!res.ok) return res;
    // есть запасная копия — ждём страницу целиком: оборвётся связь на середине, откроется сохранённая, а не пустой экран
    if (saved) res = new Response(await res.blob(), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    cache.put(klyuch(url), res.clone());
    return res;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  return Promise.race([fresh, wait(4000).then(() => saved)]).catch(() => saved);
}

/** Картинки и прочее: сохранённая копия, а если её нет — сеть */
async function asset(url) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(url, { ignoreSearch: true });
  if (saved) return saved;
  const res = await fetch(url.href);
  if (res.ok) cache.put(url.origin + url.pathname, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/__') || url.pathname.includes('/tools/') || url.pathname.includes('/shots/')) return;
  const isPage = req.mode === 'navigate' || req.destination === 'document' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  event.respondWith(isPage ? page(url) : asset(url));
});
