/* Ménage Maison (dossier menage/) : installation et ouverture hors ligne. Ses copies sont à part de celles des autres applis du site. */
const CACHE = 'menage-v1';
const CORE = ['./', './index.html', './moteur.js', './police.woff2', './manifest.webmanifest', './icone-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('menage-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // la base passe toujours par le réseau
  const cle = req.mode === 'navigate' ? './index.html' : req;
  // réseau d'abord : la page et ses calculs restent toujours de la même version ; sinon la copie gardée
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(cle, c)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(cle))));
});
