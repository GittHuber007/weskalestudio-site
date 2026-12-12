/* CRM Weskale : service worker. Rend l'app installable et ouvre l'interface sans réseau.

   Réseau d'abord pour les fichiers de l'app (on a toujours la dernière version publiée),
   copie en cache en secours. Les données ne sont JAMAIS mises en cache : seules les requêtes
   GET de ce site passent ici, Supabase et le CDN ne sont pas touchés, et les fichiers de
   données du site sont exclus explicitement (PRIVE).

   Il n'y a PLUS de liste de fichiers à tenir à la main et PLUS de numéro de cache à monter
   à chaque publication : la liste est relue dans index.html à chaque installation et à chaque
   navigation (au plus une fois par minute), et une publication est donc prise en compte toute
   seule. Un fichier manquant ne vide plus le cache : les autres sont gardés et le raté est
   écrit dans ./__sw-etat.json, lisible depuis la page avec
   caches.match('./__sw-etat.json').then(r => r && r.json()).
   Quand la liste change (nouvelle version publiée), les pages ouvertes reçoivent
   postMessage({ type: 'wkcrm-nouvelle-version' }), et une page peut aussi demander à tout
   moment postMessage({ type: 'wkcrm-verifier' }) pour recevoir
   { type: 'wkcrm-etat', signature, manquants } : c'est ce qui permet un bandeau
   « nouvelle version disponible » sans jamais recharger la page toute seule. */

const CACHE = 'wkcrm-app';                 // nom stable : rien à monter à la main
const ETAT = './__sw-etat.json';           // compte rendu de la dernière mise en cache
const SOCLE = ['./', './index.html', './manifest.json',
  './assets/topmove-96.png', './assets/topmove-icone-192.png', './assets/topmove-icone-512.png',
  './assets/InterTight.woff2', './assets/JetBrainsMono.woff2'];
const PRIVE = /donnees|corrections-liens|__sw-etat/;   // jamais en cache : données, pas du code
const HORS_CACHE = /\/videos\//;          // vidéos d'aide (20-25 Mo, lecture par plages) : réseau seul, jamais en cache
const DELAI_SYNC = 60000;                  // au plus une vérification par minute
let dernierSync = 0;

/* Une seule entrée par fichier, sans le ?v= : le cache ne grossit pas à chaque publication
   et c'est toujours la dernière version téléchargée qui est gardée. */
function cle(url) { const u = new URL(url, location.href); u.search = ''; u.hash = ''; return u.href; }

/* La liste des fichiers de l'app, lue dans index.html : <script src> et <link href>. */
function extraire(html) {
  const l = [], re = /(?:src|href)\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const u = m[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//') || u.startsWith('#')) continue;   // CDN, data:, ancres
    if (!/\.(?:js|css)(?:\?|$)/.test(u)) continue;                                             // seulement le code
    l.push('./' + u.replace(/^\.?\//, ''));            // on garde le ?v= : c'est le signal de publication
  }
  return [...new Set(SOCLE.concat(l))];
}

async function lireEtat(c) { try { const r = await c.match(ETAT); return r ? await r.json() : null; } catch (e) { return null; } }
async function ecrireEtat(c, etat) {
  try { await c.put(ETAT, new Response(JSON.stringify(etat), { headers: { 'content-type': 'application/json' } })); } catch (e) {}
}
async function prevenir(msg) {
  const cs = await self.clients.matchAll({ includeUncontrolled: true });
  cs.forEach(c => { try { c.postMessage(msg); } catch (e) {} });
}

/* Met le cache à jour à partir de index.html. Ne retélécharge tout que si la liste a changé. */
async function synchroniser(raison) {
  const c = await caches.open(CACHE);
  /* Caches des versions précédentes : supprimés sans attendre un changement de ce fichier. */
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  const ancien = await lireEtat(c);
  let rep, liste;
  try {
    rep = await fetch('./index.html', { cache: 'no-cache' });     // revalidation : 304 si rien n'a bougé
    if (!rep.ok) throw new Error('index.html → ' + rep.status);
    liste = extraire(await rep.clone().text());
  } catch (err) {
    await ecrireEtat(c, Object.assign({}, ancien, { raison, quand: new Date().toISOString(), erreur: String((err && err.message) || err) }));
    return;
  }
  try { const copie = rep.clone(); await c.put(cle('./index.html'), rep); await c.put(cle('./'), copie); } catch (e) {}

  const signature = liste.join('|');
  const nouvelle = !!(ancien && ancien.signature && ancien.signature !== signature);
  if (ancien && ancien.signature === signature && !(ancien.manquants || []).length && raison !== 'install') {
    await ecrireEtat(c, Object.assign({}, ancien, { raison, quand: new Date().toISOString(), erreur: null }));
    return;                                                        // rien de neuf : on s'arrête là
  }

  /* Un fichier par un fichier : un 404 ne fait plus perdre tous les autres. */
  const manquants = [];
  await Promise.all(liste.map(async u => {
    try {
      const r2 = await fetch(u, { cache: 'no-cache' });
      if (!r2.ok) throw new Error(String(r2.status));
      await c.put(cle(u), r2);
    } catch (err) { manquants.push(u + ' → ' + ((err && err.message) || 'échec')); }
  }));

  /* Ménage : un module retiré de index.html ne reste pas servi depuis le cache. */
  const gardes = new Set(liste.map(cle).concat([new URL(ETAT, location.href).href]));
  for (const req of await c.keys()) {
    const u = new URL(req.url);
    if (!/^\/[^/]+\.(?:js|css)$/.test(u.pathname.replace(registrationScope(), '/'))) continue;
    if (!gardes.has(cle(req.url))) await c.delete(req);
  }

  if (manquants.length) console.warn('[sw] fichiers NON mis en cache (' + manquants.length + ') :', manquants);
  await ecrireEtat(c, {
    cache: CACHE, raison, quand: new Date().toISOString(), signature,
    demandes: liste.length, enCache: liste.length - manquants.length, manquants, erreur: null
  });
  if (nouvelle) prevenir({ type: 'wkcrm-nouvelle-version', fichiers: liste.length });
}

/* Chemin du fichier relatif au dossier de l'app (…/crm/app.js → /app.js). */
function registrationScope() { return new URL('./', location.href).pathname; }

self.addEventListener('install', e => { e.waitUntil(synchroniser('install')); self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Une page peut demander « où en est la version publiée ? ». Réponse :
   { type:'wkcrm-etat', signature, manquants }. La page compare la signature à celle qu'elle
   avait au chargement : si elle a changé, c'est qu'une nouvelle version est publiée.
   C'est ce qui permet à un onglet resté ouvert de proposer la mise à jour sans rien perdre. */
self.addEventListener('message', e => {
  const d = e.data;
  if (d !== 'wkcrm-sync' && !(d && d.type === 'wkcrm-verifier')) return;
  dernierSync = Date.now();
  e.waitUntil((async () => {
    await synchroniser('message').catch(() => {});
    const et = await lireEtat(await caches.open(CACHE));
    const rep = { type: 'wkcrm-etat', signature: et && et.signature, manquants: (et && et.manquants) || [], quand: et && et.quand };
    const cibles = e.source ? [e.source] : await self.clients.matchAll({ includeUncontrolled: true });
    cibles.forEach(c => { try { c.postMessage(rep); } catch (err) {} });
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || PRIVE.test(u.pathname) || HORS_CACHE.test(u.pathname)) return;

  /* Une publication est prise en compte toute seule : à chaque navigation on revérifie
     index.html (une fois par minute au plus, et on ne retélécharge que si la liste a changé). */
  if (r.mode === 'navigate' && Date.now() - dernierSync > DELAI_SYNC) {
    dernierSync = Date.now();
    e.waitUntil(synchroniser('navigation').catch(() => {}));
  }

  e.respondWith(fetch(r)
    .then(rep => {
      if (rep.ok && rep.type === 'basic') { const copie = rep.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(cle(r.url), copie))); }
      return rep;
    })
    .catch(() => caches.match(cle(r.url))
      .then(x => x || (r.mode === 'navigate' ? caches.match(cle('./index.html')) : null))
      /* Un fichier absent du cache ne doit JAMAIS renvoyer la page HTML : un <script> recevrait
         du HTML et casserait l'app avec une erreur de syntaxe. On renvoie une vraie erreur réseau. */
      .then(x => x || new Response('Hors réseau : ce fichier n’est pas enregistré sur l’appareil.',
        { status: 504, statusText: 'hors reseau', headers: { 'content-type': 'text/plain; charset=utf-8' } }))));
});
