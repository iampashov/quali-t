/* Quali-T service worker: makes the installed app open instantly and show a friendly screen when offline.
   - navigations: network first, offline.html when the network is gone (data always comes from the server, nothing sensitive is cached)
   - hashed build assets (/assets/*): cache first (immutable file names)
   - other same-origin GETs (icons, logos, data/cities.json): stale-while-revalidate
   - cross-origin (Supabase, Google, fonts): untouched */
const VERSION = 'qt-sw-2026-12-18b'
const SCOPE = self.registration.scope // https://host/quali-t/
const OFFLINE = SCOPE + 'offline.html'
const PRECACHE = [OFFLINE, SCOPE + 'icons/icon-192.png', SCOPE + 'icons/icon-512.png', SCOPE + 'favicon.svg']

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting() })

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return
  const url = new URL(req.url); if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') { e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(OFFLINE))); return } // no-cache = revalidate, so a dead network really falls back to the offline screen
  if (url.pathname.includes('/assets/')) { e.respondWith(caches.open(VERSION).then(async c => { const hit = await c.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res })); return }
  if (/\.(png|svg|jpg|jpeg|webp|json|webmanifest|ico)$/.test(url.pathname) || url.pathname === OFFLINE) {
    e.respondWith(caches.open(VERSION).then(async c => { const hit = await c.match(req); const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res }).catch(() => hit); return hit || net }))
  }
})
