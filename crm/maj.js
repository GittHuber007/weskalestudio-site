/* CRM Weskale : bandeau « nouvelle version disponible ».

   Chargé par index.html avec <script src="maj.js?v=1"></script>, juste avant </body>.
   Un <script> écrit directement dans index.html serait refusé par la CSP de la page
   (script-src 'self') : d'où ce fichier à part. Le service worker le met en cache tout seul,
   puisqu'il lit la liste des fichiers dans index.html. À ne charger qu'une fois.

   Il demande au service worker où en est la version publiée (au chargement, au retour sur
   l'onglet, et toutes les 10 minutes), et prévient si elle a changé.
   Il ne recharge JAMAIS la page tout seul : l'utilisateur choisit le moment, rien n'est perdu.
   Il ne couvre jamais la barre de navigation, et il réserve la place qu'il prend en bas du
   document pour que la fin de la page reste atteignable (voir placer()).
   Banc : registre/tests-crm/scripts/hors-ligne/07-bandeau.js et 08-bandeau-place.js. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var signature = null, barre = null, padBas = '';
  /* « Plus tard » repousse le rappel, il ne l'éteint pas : avant, le bandeau ne revenait plus pour
     cette version jusqu'au rechargement suivant (nuit v33 n°8, mineur 13). Il revient au premier
     contrôle (retour sur l'onglet, ou toutes les 10 minutes) passé 30 minutes, ou tout de suite si
     une version encore plus récente est publiée entre-temps. `signature` reste celle de la page chargée. */
  var REPORT = 30 * 60000, reporteA = 0, reportee = null, vue = null;

  function demander() {
    navigator.serviceWorker.ready.then(function (reg) {
      var cible = navigator.serviceWorker.controller || reg.active;
      if (cible) cible.postMessage({ type: 'wkcrm-verifier' });
    }).catch(function () {});
  }

  /* Hauteur déjà occupée en bas de l'écran : la barre de navigation du téléphone, et le
     bandeau « Non enregistré » qui se glisse juste au-dessus d'elle. Mesurée à chaque fois,
     donc le bandeau suit si Web Designer change la barre. 0 sur grand écran. */
  function basOccupe() {
    var h = 0;
    ['.nav', '.nav__plus-panneau'].forEach(function (s) {
      var e = document.querySelector(s);
      if (!e) return;
      var st = getComputedStyle(e);
      if (st.display === 'none' || st.visibility === 'hidden') return;
      if (st.position !== 'fixed' && st.position !== 'absolute') return;
      var r = e.getBoundingClientRect();
      if (!r.height || r.bottom < innerHeight - 120) return;        // pas ancré en bas de l'écran
      h = Math.max(h, Math.round(innerHeight - r.top));
    });
    return Math.min(h, Math.round(innerHeight * 0.4));              // garde-fou si un panneau s'ouvre
  }

  /* Le bandeau ne doit JAMAIS couvrir la navigation, ni rendre la fin de la page inatteignable :
     on se pose au-dessus de la barre du bas, et on réserve la place prise en bas du document. */
  function placer() {
    if (!barre) return;
    var bas = basOccupe();
    barre.style.bottom = (bas + 12) + 'px';
    document.body.style.paddingBottom = (barre.offsetHeight + bas + 24) + 'px';
  }

  /* Une fenêtre ouverte (« Nouveau contact », recherche, devis, contrat, rapport…) passe avant le bandeau :
     au téléphone, il couvrait le champ Notes de « Nouveau contact » (nuit v33 n°7, mineur 13). Il se cache
     tant qu'une fenêtre est ouverte et revient à sa fermeture. Rien n'est perdu, rien n'est rechargé. */
  var FENETRES = '#voile:not([hidden]),[aria-modal="true"],.dv,.ct,.ob-rap,.cat-sel,.ai-visite';
  var obs = null, aFaire = false;
  function fenetreOuverte() {
    var l = document.querySelectorAll(FENETRES);
    for (var i = 0; i < l.length; i++) {
      if (barre && barre.contains(l[i])) continue;
      if (l[i].classList.contains('cx')) continue;   /* écran de connexion : c'est une page, le bandeau y reste comme avant */
      if (l[i].getClientRects().length && getComputedStyle(l[i]).visibility !== 'hidden') return true;
    }
    return false;
  }
  function ajuster() {
    aFaire = false;
    if (!barre) return;
    var cache = fenetreOuverte();
    barre.style.display = cache ? 'none' : 'flex';
    if (!cache) placer();
  }
  function surveiller() { if (aFaire) return; aFaire = true; setTimeout(ajuster, 30); }

  function fermer() {
    if (!barre) return;
    if (obs) { obs.disconnect(); obs = null; }
    reporteA = Date.now(); reportee = vue;
    barre.remove(); barre = null;
    document.body.style.paddingBottom = padBas;
    removeEventListener('resize', placer);
  }

  function montrer() {
    if (barre || document.getElementById('majBandeau')) return;   /* jamais deux bandeaux */
    padBas = document.body.style.paddingBottom || '';
    barre = document.createElement('div');
    barre.id = 'majBandeau';
    barre.setAttribute('role', 'status');
    /* Compact et calé en bas à droite. Mesuré : un bandeau pleine largeur, ou posé à
       bottom:12px sur téléphone, couvre toute la barre de navigation du bas (Tableau,
       Pipeline, Contacts, Tâches, Plus) et intercepte les clics. D'où placer(). */
    barre.style.cssText = 'position:fixed;right:12px;bottom:12px;left:auto;max-width:calc(100vw - 24px);'
      + 'z-index:9999;display:flex;gap:10px 14px;'
      + 'align-items:center;justify-content:flex-end;flex-wrap:wrap;padding:12px 16px;border-radius:14px;'
      + 'background:var(--carte,#141414);border:1px solid var(--trait2,#333);color:var(--blanc,#fff);'
      + 'font:500 13px/1.4 "Inter Tight",system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.6)';
    var t = document.createElement('span');
    t.textContent = 'Une nouvelle version du CRM est disponible.';
    var ok = document.createElement('button');
    ok.textContent = 'Mettre à jour';
    ok.style.cssText = 'background:var(--marque,#c8f531);color:#000;border:0;border-radius:10px;padding:9px 16px;'
      + 'min-height:44px;min-width:44px;font:inherit;font-weight:600;cursor:pointer';
    ok.onclick = function () { location.reload(); };
    var plus = document.createElement('button');
    plus.textContent = 'Plus tard';
    plus.style.cssText = 'background:none;border:0;padding:0 6px;color:var(--sourd,#9a9a9a);font:inherit;'
      + 'min-height:44px;min-width:44px;text-decoration:underline;text-underline-offset:3px;cursor:pointer';
    plus.onclick = fermer;
    barre.appendChild(t); barre.appendChild(ok); barre.appendChild(plus);
    document.body.appendChild(barre);
    placer();
    addEventListener('resize', placer);
    /* attributs suivis : pas « style », que placer() et ajuster() écrivent eux-mêmes */
    if ('MutationObserver' in window) {
      obs = new MutationObserver(surveiller);
      obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'aria-modal', 'open'] });
    }
    ajuster();
  }

  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.type !== 'wkcrm-etat' || !d.signature) return;
    if (signature === null) { signature = d.signature; return; }   /* première réponse : référence */
    if (d.signature === signature) return;
    if (d.signature !== reportee || Date.now() - reporteA >= REPORT) { vue = d.signature; montrer(); }
  });

  demander();
  setInterval(demander, 600000);                                    /* toutes les 10 minutes */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') demander(); });
})();
