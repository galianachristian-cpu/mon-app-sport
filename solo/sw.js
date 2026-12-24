/* Mon Sport (dossier solo/) : installation et usage hors ligne. Ses copies sont à part de celles de l'appli du foyer. */
const CACHE = 'solo-v196';
const CORE = ['./', './index.html', './manifest.webmanifest', '../vendor/firebase-app-compat-9.22.0.js', '../vendor/firebase-firestore-compat-9.22.0.js', '../vendor/firebase-auth-compat-9.22.0.js', '../icon-192-v2.png', '../icon-512-v2.png', '../apple-touch-icon-v2.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // seulement ses propres anciennes copies : celles des autres applis du site restent en place
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('solo-v') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || /\.(mp4|webm)$/.test(url.pathname)) return;
  const keep = (key, r) => { if (r.ok){ const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; };
  // page : réseau d'abord (toujours la dernière version), sinon la copie gardée
  if (/\/tuto(\.html|\/)/.test(url.pathname)) return; // le tuto ne doit jamais prendre la place de l'appli dans la copie hors ligne
  if (req.mode === 'navigate'){ e.respondWith(fetch(req).then(r => keep('./index.html', r)).catch(() => caches.open(CACHE).then(c => c.match('./index.html')))); return; }
  // fichiers du site : copie gardée, mise à jour en arrière-plan
  e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(hit => { const net = fetch(req).then(r => keep(req, r)).catch(() => hit); return hit || net; }));
});

// clic sur une notification de rappel : on rouvre l'appli
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => 'focus' in x && x.url.includes('/solo/'));
    return c ? c.focus() : self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
  }));
});
