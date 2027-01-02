/*
 * ONYX service worker.
 * - Pages: network first, falling back to the last cached copy, then to /offline.
 * - Build assets, brand images and photos: cache first (their URLs are content-hashed or stable).
 * - API calls and React Server Component payloads: always live (never cached).
 * The technician list itself lives in localStorage (the offline pack), not here.
 */
const VERSION = 'onyx-v5';
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
// ONYX Pro, the technicians' app, is the same website on its own address (NEXT_PUBLIC_PRO_URL, "pro.…").
const PRO = self.location.hostname.startsWith('pro.');
const OFFLINE = PRO ? '/pro' : '/offline';
const PRECACHE = PRO
  ? ['/pro', '/pro/jobs', '/pro/proposals', '/pro/messages', '/icons/pro-192.png']
  : ['/', '/offline', '/assistant', '/technicians', '/messages', '/jobs', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => precache(cache, url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (req.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) return;

  if (/^\/(_next\/static|brand|icons|people|photos)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
  }
});

/*
 * Phone alerts. The server words them (packages/core/src/notifications.ts); alerts that
 * share a tag replace each other, so one job never piles up on the lock screen.
 */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'ONYX';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : '',
      tag: typeof data.tag === 'string' ? data.tag : undefined,
      renotify: typeof data.tag === 'string',
      lang: typeof data.lang === 'string' ? data.lang : undefined,
      icon: typeof data.url === 'string' && data.url.startsWith('/pro') ? '/icons/pro-192.png' : '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      vibrate: [120, 60, 120],
      data: { url: typeof data.url === 'string' ? data.url : '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only ever open pages of this site.
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if (open.url !== url && 'navigate' in open) {
          try {
            await open.navigate(url);
            return;
          } catch {
            /* not controlled by this worker yet: open a fresh window below */
          }
        } else {
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});

/* A saved page only works offline with its scripts and styles: keep them too. */
async function precache(pages, url) {
  const res = await fetch(url, { cache: 'no-cache' });
  // A redirected answer can't stand in for a page.
  if (!res.ok || res.redirected) return;
  const isPage = (res.headers.get('content-type') || '').includes('text/html');
  await pages.put(url, res.clone());
  if (!isPage) return;
  const html = await res.text();
  const cache = await caches.open(STATIC);
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s<>()]+\.(?:js|css|woff2)/g) || []);
  await Promise.allSettled([...assets].map(async (asset) => (await cache.match(asset)) || cache.add(asset)));
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetchWithTimeout(req, 8000);
    // Never the return from Google: its address carries the sign-in token.
    const keep = !res.headers.has('X-Onyx-Private') && new URL(req.url).pathname !== '/auth/google';
    if (res.ok && keep) cache.put(req, res.clone());
    return res;
  } catch {
    const saved = await cache.match(req, { ignoreSearch: true });
    if (saved) return saved;
    // Go to the page kept for that, at its own address: shown under another one, the app would crash.
    if (new URL(req.url).pathname !== OFFLINE && (await cache.match(OFFLINE))) return Response.redirect(OFFLINE, 302);
    return Response.error();
  }
}

function fetchWithTimeout(req, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(req, { signal: controller.signal }).finally(() => clearTimeout(timer));
}
