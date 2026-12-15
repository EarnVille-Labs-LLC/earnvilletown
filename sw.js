/* EarnVille service worker.
   1) Keeps a copy of the game on the device, so it opens right away, even with slow or no internet.
      Each time the game opens, it checks the internet for a newer version in the background.
      If there is one, it saves it and tells the game, which shows "A new version is ready".
   2) Shows notifications and opens the game when one is tapped. */
const CACHE = 'ev-game-v2';
const served = {};   // which version of the game each open window got
const hash = t => { let h = 0; for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + ':' + h; };
const latest = async () => { const r = await (await caches.open(CACHE)).match('/__ev_latest'); return r ? r.text() : ''; };
// outside files the game needs to start: the Firebase sign-in/database code and the fonts (these never change at the same address)
const OUTSIDE = u => (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
const KEEP = p => p === '/' || p.endsWith('/play.html') || p.endsWith('/hall.html') || p.startsWith('/hall/') || p.startsWith('/icons/') || p.startsWith('/whatsnew/') ||
  p === '/firebase-config.js' || p === '/demo-town.json' || /\.(png|jpe?g|svg|webp|gif|woff2?|webmanifest)$/.test(p);

// saved right away when the worker is installed (not only after the game has used them once), so the game can start with no internet
const FIREBASE_JS = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'].map(f => 'https://www.gstatic.com/firebasejs/13.3.0/' + f);
const precache = async () => {
  const cache = await caches.open(CACHE);
  await Promise.all([...FIREBASE_JS.map(u => new Request(u, {mode: 'no-cors'})), new Request('/firebase-config.js'), new Request('/play.html'), new Request('/hall.html')].map(async req => {
    try { if (await cache.match(req)) return; const res = await fetch(req); if (res && (res.ok || res.type === 'opaque')) await cache.put(req, res); } catch (e) {}
  }));
  try {   // the hall's own files too, so the hall opens with no internet
    const h = await cache.match('/hall.html'); const t = h ? await h.clone().text() : '';
    const files = [...t.matchAll(/src="(\/hall\/[^"]+)"/g)].map(m => m[1]);
    await Promise.all(files.map(async f => { try { if (await cache.match(f)) return; const r = await fetch(f); if (r && r.ok) await cache.put(f, r); } catch (e) {} }));
  } catch (e) {}
};
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await precache();
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (OUTSIDE(url)) {   // saved once, then always from the device (works offline)
    e.respondWith(caches.open(CACHE).then(async cache => { const saved = await cache.match(req); if (saved) return saved;
      const res = await fetch(req); if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {}); return res; }));
    return;
  }
  if (url.origin !== self.location.origin || !KEEP(url.pathname)) return;   // Firebase data and everything else: straight to the internet as usual
  const isGame = url.pathname.endsWith('/play.html'), isPage = isGame || url.pathname.endsWith('/hall.html');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = isPage ? url.origin + url.pathname : req;   // the game (and the hall) is saved once, whatever is after the ? in its address
    const saved = await cache.match(key, isPage ? {ignoreSearch: true} : undefined);
    if (isGame && saved && e.resultingClientId) served[e.resultingClientId] = hash(await saved.clone().text());
    const fresh = fetch(req, isGame ? {cache: 'no-cache'} : undefined).then(async res => {
      if (!res || !res.ok || res.type !== 'basic') return res;
      await cache.put(key, res.clone());
      if (isGame) {   // remember the newest version; a window that got an older one is told "a new version is ready"
        const h = hash(await res.clone().text());
        await cache.put('/__ev_latest', new Response(h));
        if (!saved && e.resultingClientId) served[e.resultingClientId] = h;
        for (const c of await self.clients.matchAll({type: 'window'})) if (served[c.id] && served[c.id] !== h) c.postMessage({type: 'ev-update'});
      }
      return res;
    }).catch(() => null);
    if (saved) { e.waitUntil(fresh); return saved; }   // open right away from the device; update in the background
    return (await fresh) || fetch(req);
  })());
});

self.addEventListener('message', e => {   // the game asks: is there a newer version than mine?
  if (!e.data || e.data.type !== 'ev-check' || !e.source) return;
  e.waitUntil(latest().then(h => { const mine = served[e.source.id]; if (h && mine && mine !== h) e.source.postMessage({type: 'ev-update'}); }));
});
self.addEventListener('push', e => {   // for notifications sent from a server later
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = {body: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.title || 'EarnVille', {body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: d.tag || 'ev', data: {url: d.url || '/play.html'}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/play.html';
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for (const c of list) if (c.url.includes('/play.html') && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
