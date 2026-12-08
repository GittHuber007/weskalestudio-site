/* CRM Weskale : service worker. Rend l'app installable et ouvre l'interface sans réseau.
   Réseau d'abord pour les fichiers de l'app (toujours la dernière version), copie en cache en secours.
   Ne met JAMAIS en cache les données : seules les requêtes GET de ce site sont concernées ; Supabase et le CDN passent sans copie. */
const CACHE = 'wkcrm-app-v6';
const FICHIERS = ['./', './index.html', './app.js', './compte.js', './style.css', './manifest.json', './assets/logo-w-96.png', './assets/icone-192.png', './assets/InterTight.woff2', './assets/JetBrainsMono.woff2', './automatisations.js', './automatisations.css', './devis.js', './devis.css', './contrats.js', './contrats.css', './catalogue.js', './catalogue.css', './rdv-plus.js', './rdv-plus.css', './notifs.js', './notifs.css', './boite.js', './boite.css', './equipe.js', './equipe.css', './entrees.js', './public/creneaux.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /donnees|corrections-liens/.test(u.pathname)) return;
  e.respondWith(fetch(r).then(rep => { if (rep.ok && rep.type === 'basic') { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(r, copie)); } return rep; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('./index.html'))));
});
