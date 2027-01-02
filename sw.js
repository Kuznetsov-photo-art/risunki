// Служебный помощник сайта: запоминает страницы, чтобы игры открывались без интернета.
// Когда интернет есть — всегда берёт свежую версию, поэтому обновления приходят сразу.
// Файл собирается автоматически (node build.mjs): вместо меток подставляются версия и список страниц.

const VERSION = '51285aa8c6';
const CACHE = 'risunki-' + VERSION;
const CORE = [["index.html","./"],["manifest.webmanifest"],["games/luchiki/index.html","games/luchiki/"],["games/luchiki/manifest.webmanifest"],["games/gonki/index.html","games/gonki/"],["games/gonki/manifest.webmanifest"],["games/domik/index.html","games/domik/"],["games/domik/manifest.webmanifest"],["games/raskraska/index.html","games/raskraska/"],["games/raskraska/manifest.webmanifest"],["games/yarmarka/index.html","games/yarmarka/"],["games/yarmarka/manifest.webmanifest"],["games/pokatushki/index.html","games/pokatushki/"],["games/pokatushki/manifest.webmanifest"],["games/park/index.html","games/park/"],["games/park/manifest.webmanifest"],["games/geroy/index.html","games/geroy/"],["assets/icons/icon-192.png"],["assets/icons/icon-512.png"],["assets/icons/icon-maskable-512.png"],["assets/icons/apple-touch-icon.png"]];
const MUZYKA = {"assets/muzyka/akvapark-gorka.js":"bc7d8d6c96f08911ed1ceac5c0a57cd1fe426062","assets/muzyka/akvapark.js":"eba262165936ccc22990dafe28f558091cc5160d","assets/muzyka/domik-dvor.js":"68ae50177d5163fba69e5f70b4344c828738e732","assets/muzyka/domik.js":"4a44b9fd3174f55e18a454a397ec4f296327b1f5","assets/muzyka/geroy.js":"533dbb933aa8bae548b845cf868eacb047b1fddb","assets/muzyka/glavnyy-1.js":"58e95a72de2b0106eb2a6260393bf78c8ca692fe","assets/muzyka/glavnyy-2.js":"325c21ecc166f4ac6d117f01e489d6e2d80278f5","assets/muzyka/glavnyy-3.js":"a561dc54f8797d19e1cee60c2db32b7672e45f48","assets/muzyka/gonki-pobeda.js":"37ffd7bcd90c43a100ddba43ebaa56da0ed63039","assets/muzyka/gonki.js":"9731ad6ce86e4e101b8b5ce3526edbd43ace63f2","assets/muzyka/luchiki-gory.js":"d7885118052de804a007eeff38829d6617f821b6","assets/muzyka/luchiki-les.js":"2dab589d3f9d1089d3ceaf73e236304d84e66394","assets/muzyka/luchiki-zamok.js":"d69ced02740d5719db291f51ede5e3524c9643ca","assets/muzyka/park-karusel.js":"f27b74d99ec6a017cfd42741a6f3e13d24ef3984","assets/muzyka/park.js":"3a0d03f6610a207023ec26c50deb582c0f44ba91","assets/muzyka/pesnya.js":"526b48d00a7cabe9cd8c3b29812a6504a6fa46a8","assets/muzyka/pokatushki-spusk.js":"6ff25340970331b3f0b38f79474e8be9b3123fe5","assets/muzyka/pokatushki.js":"7134bf307c51856ab577ac5fac415e1e90cfb505","assets/muzyka/pripev.js":"9effa79a64b67c6c0670bc6c2591b4a48d17dd27","assets/muzyka/raskraska.js":"f46b8827e10555ba1eb8ea04d066c7d82d5d64ef","assets/muzyka/yarmarka.js":"b756ee1f3a9a46be543f61717813dce27e669efc"}; // дорожка → отпечаток файла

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
      .then(() => perenesti().catch(() => {})) // не вышло — дорожка скачается снова, когда её сыграют
      .then(() => self.skipWaiting())
  );
});

/** Дорожки, которые уже слышали, берём из старого запаса, если они не изменились: после обновления своя музыка есть и без сети */
async function perenesti() {
  const cache = await caches.open(CACHE);
  for (const k of await caches.keys()) {
    if (!k.startsWith('risunki-') || k === CACHE) continue;
    const staryy = await caches.open(k);
    for (const [url, otpechatok] of Object.entries(MUZYKA)) {
      try {
        const res = await staryy.match(url);
        if (!res || (await cache.match(url))) continue;
        const h = new Uint8Array(await crypto.subtle.digest('SHA-1', await res.clone().arrayBuffer()));
        if (Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('') === otpechatok) await cache.put(url, res);
      } catch {} // битая или не поместилась — остальные дорожки всё равно переносим
    }
  }
}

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
