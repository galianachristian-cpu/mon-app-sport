/* Ménage Maison (dossier menage/) : installation et ouverture hors ligne. Ses copies sont à part de celles des autres applis du site. */
// Publiée à deux adresses du même site (/mon-app-sport/menage/ et /menage-maison/) : chacune garde ses propres copies.
const SUITE = self.registration.scope.includes('/menage-maison/') ? '-seule' : '', CACHE = 'menage-v19' + SUITE;
const CORE = ['./', './index.html', './moteur.js', './police.woff2', './manifest.webmanifest', './manifest-ios.webmanifest', './icone-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('menage-') && k.endsWith('-seule') === !!SUITE && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // la base passe toujours par le réseau
  const cle = req.mode === 'navigate' ? './index.html' : req;
  // réseau d'abord : la page et ses calculs restent toujours de la même version ; sinon la copie gardée
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(cle, c)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(cle))));
});

// rappel envoyé par la fonction « rappels » ; « renotify » : la relance sonne même si le rappel du matin est encore affiché
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.titre || 'Ménage Maison', { body: d.corps || '', icon: 'icone-192.png', badge: 'icone-192.png', tag: 'menage', renotify: true, lang: 'fr' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.url.startsWith(self.registration.scope)); return c ? c.focus() : self.clients.openWindow('./'); }));
});
