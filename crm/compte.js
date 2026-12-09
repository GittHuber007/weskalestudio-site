/* CRM Weskale : comptes et espace de données en ligne (Supabase).
   Un compte ouvre son propre espace, ou celui d'une équipe qui l'a invité (règles RLS côté base).
   Seuls les e-mails ajoutés dans crm_acces peuvent s'inscrire et entrer.
   Toutes les écritures passent par la fonction crm_enregistrer, qui refuse une écriture
   si quelqu'un a écrit entre-temps (numéro de version géré par la base).
   La base garde un historique automatique (table crm_sauvegardes).
   La clé ci-dessous est la clé publique (publishable) du projet : elle est faite pour le navigateur,
   la protection vient des règles de la base. Aucun mot de passe n'est écrit ici. */
(function () {
  'use strict';
  /* La bibliothèque de connexion vient d'un autre domaine : hors réseau, derrière un bloqueur ou
     si son empreinte ne correspond pas, elle n'est pas là. Avant ce garde-fou, cette ligne levait,
     window.Compte n'existait pas, et app.js ouvrait un CRM LOCAL sans écran de connexion : le client
     saisissait dans un espace qui ne partait jamais en ligne et perdait tout au retour du réseau.
     Maintenant : on affiche un écran clair, et on ne charge RIEN et on n'écrit RIEN. */
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    var bloc = document.createElement('div');
    bloc.className = 'cx'; bloc.setAttribute('role', 'dialog'); bloc.setAttribute('aria-modal', 'true');
    bloc.innerHTML = '<div class="cx__carte">'
      + '<div class="cx__logo"><img src="assets/logo-w-96.png" alt="" width="40" height="18"><span>Weskale<small>CRM</small></span></div>'
      + '<h1>Connexion impossible</h1>'
      + '<p class="cx__sous">Le CRM n\u2019a pas pu charger ce qu\u2019il lui faut pour te connecter. C\u2019est presque toujours la connexion internet, parfois un bloqueur de publicit\u00e9s ou une extension du navigateur.</p>'
      + '<p class="cx__sous">Tes donn\u00e9es sont intactes : elles sont en ligne, rien n\u2019a \u00e9t\u00e9 modifi\u00e9. Le CRM ne s\u2019ouvre pas quand m\u00eame expr\u00e8s, pour que tu ne saisisses rien qui serait perdu.</p>'
      + '<button class="btn btn--lime cx__btn" data-cx-recharger>R\u00e9essayer</button>'
      + '</div>';
    var poser = function () {
      document.body.appendChild(bloc);
      var b = bloc.querySelector('[data-cx-recharger]');
      if (b) b.addEventListener('click', function () { location.reload(); });
    };
    if (document.body) poser(); else addEventListener('DOMContentLoaded', poser);
    /* Un Compte qui ne rend jamais la main : charger() s'arrête là, aucune donnée locale n'est lue ni écrite. */
    window.Compte = {
      indisponible: true, user: null, role: null, nom: null, surFusion: null,
      /* equipe.js interroge ces deux-là sans savoir si la connexion a pu se faire : ici, on ne sait rien. */
      espaceId: function () { return null; }, monRole: function () { return null; },
      exigerConnexion: function () { return new Promise(function () {}); },
      preparer: function () { return new Promise(function () {}); },
      enregistrer: function () {}, envoyerMaintenant: function () {}, deconnexion: function () { location.reload(); },
      etat: function () { return { indisponible: true, attente: false, pret: false }; }
    };
    return;
  }
  var SB_URL = 'https://qlwubgdhimtvtelkxgzc.supabase.co';
  var SB_CLE = 'sb_publishable_sDyyhsyX6_mDB63UExJtrQ_g5vjWWyl';
  var CLE_ANCIENNE = 'wkcrm-v1';
  var sb = window.supabase.createClient(SB_URL, SB_CLE, { auth: { persistSession: true, storageKey: 'wkcrm-auth', detectSessionInUrl: true } });
  var local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);

  var etat = {
    user: null, role: null, nom: null,
    espaceId: null,     // espace ouvert : le sien, ou celui d'une équipe qui l'a invité
    roleEquipe: null,   // son rôle dans cet espace ; sert à expliquer un refus, jamais à l'autoriser
    lectureSeule: false,// la base a refusé l'écriture : réessayer ne ferait que répéter le refus
    pret: false,        // vrai seulement après une lecture réussie de l'espace
    chargement: true,   // pendant le chargement, aucun enregistrement automatique
    version: 0,         // version connue du serveur (0 = aucun espace en ligne)
    base: null,         // texte JSON de la dernière version synchronisée
    donnees: null,      // dernière version locale à envoyer
    attente: false,     // des modifications ne sont pas encore en ligne
    envoi: false, timer: null, essais: 0,
    rev: 0,             // compteur de modifications locales
    bloque: false,      // session expirée : plus d'envoi tant qu'on n'est pas reconnecté
    conflits: 0, sortie: false
  };

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cleCache() { return 'wkcrm-cache:' + (etat.user ? etat.user.id : ''); }

  /* ---------- écrans de connexion ---------- */
  var ecran = null;
  function afficher(contenu) {
    if (!ecran) { ecran = el('<div class="cx" role="dialog" aria-modal="true"><div class="cx__carte"></div></div>'); document.body.appendChild(ecran); }
    ecran.hidden = false;
    ecran.querySelector('.cx__carte').innerHTML =
      '<div class="cx__logo"><img src="assets/logo-w-96.png" alt="" width="40" height="18"><span>Weskale<small>CRM</small></span></div>' + contenu;
    var p = ecran.querySelector('input'); if (p) p.focus();
  }
  function cacher() { if (ecran) ecran.hidden = true; }
  function message(txt, erreur) { var m = ecran && ecran.querySelector('.cx__msg'); if (m) { m.textContent = txt; m.className = 'cx__msg' + (erreur ? ' cx__msg--err' : ''); } }

  function traduire(err) {
    var m = (err && err.message) || '';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Confirme d’abord ton e-mail : clique sur le lien reçu, puis reconnecte-toi.';
    if (/User already registered/i.test(m)) return 'Ce compte existe déjà : connecte-toi, ou utilise « Mot de passe oublié ».';
    if (/Password should be at least/i.test(m)) return 'Le mot de passe doit faire au moins 8 caractères.';
    if (/acces_non_autorise|Database error saving new user/i.test(m)) return 'Cet e-mail n’est pas autorisé. Contacte Weskale Studio pour obtenir un accès.';
    if (/rate limit/i.test(m)) return 'Trop d’essais d’affilée. Réessaie dans quelques minutes.';
    return m || 'Une erreur est survenue. Réessaie.';
  }
  var lienRetour = function () { return location.origin + location.pathname; };

  function formConnexion(onOk) {
    afficher('<h1>Connexion</h1><p class="cx__sous">Accès réservé. Chaque compte ne voit que son propre CRM.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Mot de passe</span><input type="password" autocomplete="current-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="connexion">Se connecter</button>' +
      '<p class="cx__msg" role="status"></p>' +
      '<div class="cx__liens"><button data-cx-act="vers-creation">Première connexion : créer mon mot de passe</button><button data-cx-act="oubli">Mot de passe oublié</button></div>' +
      '<p class="cx__legal"><a href="conditions.html" target="_blank" rel="noopener">Conditions d\u2019abonnement</a> \u00b7 <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialit\u00e9</a></p>');
    brancher(onOk);
  }
  function formCreation(onOk) {
    afficher('<h1>Créer mon accès</h1><p class="cx__sous">Uniquement pour un e-mail déjà autorisé par Weskale Studio.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Choisis ton mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="creation">Créer mon accès</button>' +
      '<p class="cx__msg" role="status"></p>' +
      '<p class="cx__legal">En cr\u00e9ant ton acc\u00e8s, tu acceptes les <a href="conditions.html" target="_blank" rel="noopener">conditions d\u2019abonnement</a> et la <a href="confidentialite.html" target="_blank" rel="noopener">page confidentialit\u00e9</a>.</p>' +
      '<div class="cx__liens"><button data-cx-act="vers-connexion">J\u2019ai d\u00e9j\u00e0 un mot de passe</button></div>');
    brancher(onOk);
  }
  function formNouveauMdp(onOk) {
    afficher('<h1>Nouveau mot de passe</h1><p class="cx__sous">Choisis ton nouveau mot de passe.</p>' +
      '<label><span>Nouveau mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="nouveau-mdp">Enregistrer</button><p class="cx__msg" role="status"></p>');
    brancher(onOk);
  }
  function refuse() {
    afficher('<h1>Accès réservé</h1><p class="cx__sous">Le compte <b>' + esc(etat.user && etat.user.email) + '</b> n’a pas encore d’espace CRM. Contacte Weskale Studio.</p>' +
      '<button class="btn cx__btn" data-cx-act="deconnexion">Se déconnecter</button>');
    brancher(function () {});
  }
  function erreurLecture(reessayer) {
    afficher('<h1>Connexion au CRM impossible</h1><p class="cx__sous">Ton CRM n’a pas pu être lu (réseau ou serveur). Rien n’a été modifié. Vérifie ta connexion puis réessaie.</p>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="reessayer">Réessayer</button><p class="cx__msg" role="status"></p>');
    var carte = ecran.querySelector('.cx__carte');
    carte.onclick = function (e) { if (e.target.closest('[data-cx-act="reessayer"]')) { cacher(); reessayer(); } };
  }

  function val(k) { var i = ecran.querySelector('[data-cx="' + k + '"]'); return i ? i.value.trim() : ''; }
  function brancher(onOk) {
    var carte = ecran.querySelector('.cx__carte');
    carte.onclick = async function (e) {
      var b = e.target.closest('[data-cx-act]'); if (!b) return;
      var act = b.getAttribute('data-cx-act');
      if (act === 'vers-creation') return formCreation(onOk);
      if (act === 'vers-connexion') return formConnexion(onOk);
      if (act === 'deconnexion') { await window.Compte.deconnexion(); return; }
      b.disabled = true;
      try {
        if (act === 'connexion') {
          var r = await sb.auth.signInWithPassword({ email: val('email'), password: ecran.querySelector('[data-cx="mdp"]').value });
          if (r.error) throw r.error; await onOk(r.data.user);
        } else if (act === 'creation') {
          var mdp = ecran.querySelector('[data-cx="mdp"]').value;
          if (mdp.length < 8) throw { message: 'Password should be at least 8' };
          var s = await sb.auth.signUp({ email: val('email'), password: mdp, options: { emailRedirectTo: lienRetour() } });
          if (s.error) throw s.error;
          if (s.data.session) await onOk(s.data.user);
          else message('C’est presque fini : ouvre l’e-mail de confirmation reçu à ' + val('email') + ', clique sur le lien, puis connecte-toi ici.');
        } else if (act === 'oubli') {
          if (!val('email')) throw { message: 'Écris ton e-mail ci-dessus, puis clique sur « Mot de passe oublié ».' };
          var o = await sb.auth.resetPasswordForEmail(val('email'), { redirectTo: lienRetour() });
          if (o.error) throw o.error; message('Si cet e-mail a un accès, un lien pour choisir un nouveau mot de passe vient d’y être envoyé.');
        } else if (act === 'nouveau-mdp') {
          var n = ecran.querySelector('[data-cx="mdp"]').value;
          if (n.length < 8) throw { message: 'Password should be at least 8' };
          var u = await sb.auth.updateUser({ password: n }); if (u.error) throw u.error;
          history.replaceState(null, '', location.pathname); await onOk(u.data.user);
        }
      } catch (err) { message(traduire(err), true); }
      b.disabled = false;
    };
    carte.onkeydown = function (e) { if (e.key === 'Enter') { var b = ecran.querySelector('.cx__btn'); if (b) b.click(); } };
  }

  /* ---------- quel espace ce compte ouvre-t-il ? ----------
     Avant, un compte = son propre espace. Maintenant une équipe peut partager un espace
     (table crm_membres, côté base). On résout l'espace UNE FOIS à la connexion : si on le
     redemandait à chaque lecture, une invitation acceptée au milieu d'une session déplacerait
     les écritures en cours vers un autre espace.
     Tant que la migration n'est pas posée, ces fonctions n'existent pas en base : on retombe
     sur l'identifiant du compte, c'est-à-dire exactement le comportement d'avant. C'est voulu,
     et c'est la seule chose qui compte ici : aucun compte existant ne doit perdre son CRM
     parce qu'une fonction manque. Aucun de ces appels n'affiche d'erreur pour cette raison. */
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function espace() { return etat.espaceId || (etat.user ? etat.user.id : ''); }
  /* Le rôle n'est lu que pour écrire un message compréhensible quand la base refuse l'écriture.
     La forme renvoyée par crm_membres_lister() n'est pas figée : on cherche son e-mail dans tout
     ce qui ressemble à une liste, et un rôle introuvable reste null (on ne suppose rien). */
  async function lireRoleEquipe() {
    try {
      var r = await sb.rpc('crm_membres_lister');
      if (r.error || !r.data) return null;
      var liste = Array.isArray(r.data) ? r.data : (Array.isArray(r.data.membres) ? r.data.membres : null);
      if (!liste) return null;
      var moi = String((etat.user && etat.user.email) || '').toLowerCase();
      for (var i = 0; i < liste.length; i++) {
        var m = liste[i];
        if (m && typeof m === 'object' && String(m.email == null ? '' : m.email).toLowerCase() === moi) {
          return typeof m.role === 'string' ? m.role : null;
        }
      }
    } catch (e) {}
    return null;
  }
  /* Pont vers la base pour equipe.js, limité aux quatre fonctions de gestion des membres.
     Il n'est posé sur window.Compte que si la base connaît les fonctions d'équipe : sans la
     migration, Compte.rpc reste absent et entrees.js, clients.js, paiement.js restent éteints
     comme avant. */
  var RPC_PERMISES = ['crm_membres_lister', 'crm_membre_inviter', 'crm_membre_role', 'crm_membre_retirer',
    'crm_entrees_a_traiter', 'crm_entrees_marquer', 'crm_liens_lister', 'crm_lien_creer', 'crm_lien_revoquer'];
  function rpcPermis(nom) { return RPC_PERMISES.indexOf(nom) >= 0; }
  function pontRpc(nom, args) {
    var ok = RPC_PERMISES;
    if (ok.indexOf(nom) < 0) return Promise.resolve({ data: null, error: { message: 'rpc_non_autorisee' } });
    return sb.rpc(nom, args || {});
  }
  async function resoudreEspace() {
    etat.espaceId = null; etat.roleEquipe = null; etat.lectureSeule = false;
    try { delete window.Compte.rpc; delete window.Compte.rpcPermis; } catch (e0) {}
    /* Sans effet si ce compte n'a aucune invitation en attente. On l'appelle à chaque connexion
       plutôt que de demander à la personne de cliquer sur un lien qu'elle ne verrait pas. */
    try { await sb.rpc('crm_invitation_accepter'); } catch (e) {}
    try {
      var r = await sb.rpc('crm_mon_espace');
      if (!r.error && typeof r.data === 'string' && UUID.test(r.data)) etat.espaceId = r.data;
    } catch (e1) {}
    if (!etat.espaceId) return;                                                 // fonction absente, ou aucun espace : repli silencieux
    window.Compte.rpc = pontRpc; window.Compte.rpcPermis = rpcPermis;
    if (etat.espaceId === (etat.user && etat.user.id)) { etat.roleEquipe = 'patron'; return; }   // son propre espace
    etat.roleEquipe = await lireRoleEquipe();
  }

  async function verifierAcces(user) {
    etat.user = user;
    var r = await sb.from('crm_acces').select('role, nom').maybeSingle();
    while (r.error) {   /* réseau ou serveur : ce n'est pas un refus d'accès */
      await new Promise(function (res) { erreurLecture(res); });
      r = await sb.from('crm_acces').select('role, nom').maybeSingle();
    }
    if (!r.data) { refuse(); return false; }
    etat.role = r.data.role; etat.nom = r.data.nom;
    await resoudreEspace();
    return true;
  }

  /* ---------- fusion à trois (dernière version commune, la mienne, celle du serveur) ---------- */
  var egal = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  function listeIds(l) { return Array.isArray(l) && l.every(function (x) { return x && typeof x === 'object' && typeof x.id === 'string'; }); }
  function fusionListe(b, m, s) {
    var mb = {}, mm = {}, ms = {}, out = [], vus = {};
    b.forEach(function (x) { mb[x.id] = x; }); m.forEach(function (x) { mm[x.id] = x; }); s.forEach(function (x) { ms[x.id] = x; });
    s.forEach(function (x) {
      var id = x.id; vus[id] = 1;
      if (mm[id]) out.push(!mb[id] ? mm[id] : egal(mm[id], mb[id]) ? x : egal(x, mb[id]) ? mm[id] : fusionObjet(mb[id], mm[id], x));   // modifié des deux côtés : champ par champ
      else if (!mb[id] || !egal(x, mb[id])) out.push(x);                          // nouveau ou modifié ailleurs : on garde
      // sinon : je l'ai supprimé et personne ne l'a touché ailleurs → supprimé
    });
    m.forEach(function (x) {
      if (vus[x.id]) return;
      if (!mb[x.id] || !egal(x, mb[x.id])) out.push(x);                           // ajouté par moi, ou modifié par moi
      // sinon : supprimé ailleurs sans que je le touche → supprimé
    });
    return out;
  }
  function fusionObjet(b, m, s) {
    var out = {}, cles = {};
    [b, m, s].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { cles[k] = 1; }); });
    Object.keys(cles).forEach(function (k) {
      var v = egal(m[k], b[k]) ? s[k] : m[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && b[k] && s[k] && typeof b[k] === 'object' && typeof s[k] === 'object' && !egal(m[k], b[k]) && !egal(s[k], b[k])) v = fusionObjet(b[k], m[k], s[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  function fusionPrimitifs(b, m, s) {
    var cle = function (x) { return JSON.stringify(x); }, enB = {}, enM = {}, out = [], vus = {};
    b.forEach(function (x) { enB[cle(x)] = 1; }); m.forEach(function (x) { enM[cle(x)] = 1; });
    s.concat(m).forEach(function (x) { var k = cle(x); if (vus[k]) return; if (enB[k] && !enM[k]) return; vus[k] = 1; out.push(x); });   // retiré par moi → retiré
    return out;
  }
  function fusion3(baseTxt, mien, serveur) {
    var base = {}; try { base = baseTxt ? JSON.parse(baseTxt) : {}; } catch (e) {}
    var out = {}, cles = {};
    [base, mien, serveur].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { cles[k] = 1; }); });
    Object.keys(cles).forEach(function (k) {
      var b = base[k], m = mien[k], s = serveur[k];
      if (listeIds(m || []) && listeIds(s || []) && listeIds(b || []) && (Array.isArray(m) || Array.isArray(s))) out[k] = fusionListe(b || [], m || [], s || []);
      else if (Array.isArray(m) && Array.isArray(s) && (b == null || Array.isArray(b))) out[k] = fusionPrimitifs(b || [], m, s);   // listes sans identifiant (désinscrits, métiers, messages types) : union
      else out[k] = egal(m, b) ? s : m;
      if (out[k] === undefined) delete out[k];
    });
    return out;
  }

  /* ---------- copie locale des modifications non envoyées (par compte) ----------
     Le stockage simple du navigateur plafonne vers 5 Mo. Au-delà, il refuse TOUT : un espace de
     plusieurs Mo plus une coupure réseau ne laissait aucune copie, et fermer l'onglet perdait le
     travail de la journée. On relaie donc dans la base du navigateur (IndexedDB), sans limite utile. */
  var IDB_NOM = 'wkcrm-compte', IDB_MAG = 'cache';
  var cacheGros = false;   /* vrai dès que la copie de secours est passée dans IndexedDB */
  function avecDelai(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('délai')); }, ms); })]);
  }
  function idbOuvrir() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('pas de base navigateur')); return; }
      var r;
      try { r = indexedDB.open(IDB_NOM, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(IDB_MAG)) r.result.createObjectStore(IDB_MAG); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('ouverture refusée')); };
      r.onblocked = function () { rej(new Error('base bloquée par un autre onglet')); };
    });
  }
  function idbOp(mode, f) {
    return idbOuvrir().then(function (db) {
      return new Promise(function (res, rej) {
        var tx, q;
        try { tx = db.transaction(IDB_MAG, mode); q = f(tx.objectStore(IDB_MAG)); } catch (e) { try { db.close(); } catch (e9) {} rej(e); return; }
        tx.oncomplete = function () { try { db.close(); } catch (e8) {} res(q ? q.result : null); };
        tx.onerror = function () { try { db.close(); } catch (e7) {} rej(tx.error || new Error('écriture refusée')); };
        tx.onabort = function () { try { db.close(); } catch (e6) {} rej(tx.error || new Error('abandon')); };
      });
    });
  }
  var idbEcrire = function (cle, txt) { return idbOp('readwrite', function (st) { return st.put(txt, cle); }); };
  var idbLire = function (cle) { return idbOp('readonly', function (st) { return st.get(cle); }); };
  /* On supprime TOUJOURS par clé, jamais par st.clear() : le magasin contient une copie par compte,
     et un clear() détruirait le travail non envoyé d'un autre compte du même navigateur (mesuré). */
  var idbSupprimer = function (cle) { return idbOp('readwrite', function (st) { return st.delete(cle); }); };
  /* Supprime toute une base du navigateur. Sert au départ : la base « wkcrm » appartient au mode
     local d'app.js et ne doit rien laisser derrière elle sur un poste partagé. */
  var idbSupprimerBase = function (nom) {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { res(false); return; }
      var r;
      try { r = indexedDB.deleteDatabase(nom); } catch (e) { rej(e); return; }
      r.onsuccess = function () { res(true); };
      r.onerror = function () { rej(r.error || new Error('suppression refusée')); };
      r.onblocked = function () { rej(new Error('base ouverte dans un autre onglet')); };
    });
  };

  function ecrireCache() {
    try {
      if (!etat.attente) {   // tout est en ligne : aucune copie ne traîne, ni ici ni dans la base du navigateur
        try { localStorage.removeItem(cleCache()); } catch (e0) {}
        if (cacheGros) { cacheGros = false; avecDelai(idbSupprimer(cleCache()), 8000).catch(function () {}); }
        return;
      }
      var d = JSON.stringify(etat.donnees);
      var tete = '{"version":' + JSON.stringify(etat.version) + ',"attente":true,"quand":' + Date.now();
      var complet = tete + ',"base":' + JSON.stringify(etat.base) + ',"donnees":' + d + '}';
      var court = tete + ',"base":null,"donnees":' + d + '}';   /* sans la copie de base : au moins mes modifications */
      if (!cacheGros) {
        try { localStorage.setItem(cleCache(), complet); return; } catch (e) {}
        try { localStorage.setItem(cleCache(), court); return; } catch (e1) {}
      }
      cacheGros = true;
      avecDelai(idbEcrire(cleCache(), court), 8000).then(function () {
        try { localStorage.removeItem(cleCache()); } catch (e2) {}   /* la place n'est rendue qu'une fois la copie confirmée ailleurs */
      }).catch(function () {
        statut('Sauvegarde impossible sur cet appareil : télécharge une sauvegarde tout de suite', true);
      });
    } catch (e3) { statut('Stockage du navigateur plein : garde cet onglet ouvert jusqu’à l’enregistrement', true); }
  }
  /* Efface les copies de secours de CE compte. Renvoie une promesse : au départ, on l'attend
     avant de recharger la page, sinon la suppression peut ne jamais partir. */
  function effacerCaches() {
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('wkcrm-cache:') === 0) localStorage.removeItem(k); }); } catch (e) {}
    cacheGros = false;
    return avecDelai(idbSupprimer(cleCache()), 8000).catch(function () {});
  }
  /* Départ du compte : en plus de sa copie de secours, on retire ce que le mode local d'app.js a pu
     laisser dans ce navigateur (base « wkcrm » et son marqueur), pour qu'un poste partagé soit net. */
  function effacerToutLeNavigateur() {
    return effacerCaches().then(function () {
      try { localStorage.removeItem('wkcrm-v1-idb'); } catch (e) {}
      return avecDelai(idbSupprimerBase('wkcrm'), 8000).catch(function () {});
    });
  }
  async function lireCache() {
    try { var t = localStorage.getItem(cleCache()); if (t) return JSON.parse(t); } catch (e) {}
    try { var u = await avecDelai(idbLire(cleCache()), 5000); if (u) { cacheGros = true; return JSON.parse(u); } } catch (e1) {}
    return null;
  }

  function statut(txt, alerte) {
    var p = document.querySelector('.nav__compte small');
    /* L'alerte est annoncée aux lecteurs d'écran, et elle démasque son bloc elle-même :
       deux des cinq alertes (stockage impossible, stockage plein) tombent avant toute connexion,
       quand .nav__compte porte encore l'attribut hidden. */
    if (p) { p.textContent = txt; p.classList.toggle('nav__compte--alerte', !!alerte); p.setAttribute('role', 'status'); p.setAttribute('aria-live', alerte ? 'assertive' : 'polite'); if (alerte) { var b = p.closest('.nav__compte'); if (b) b.hidden = false; } }
  }

  /* ---------- envoi ---------- */
  async function envoyer() {
    if (!etat.pret || !etat.attente || etat.envoi || !etat.donnees || etat.bloque || etat.lectureSeule) return;
    etat.envoi = true; clearTimeout(etat.timer);
    statut('Enregistrement…');
    var aEnvoyer = etat.donnees, texte = JSON.stringify(aEnvoyer), revEnvoi = etat.rev;
    try {
      var r = await sb.rpc('crm_enregistrer', { p_donnees: JSON.parse(texte), p_version: etat.version });
      if (r.error) throw r.error;
      etat.version = r.data; etat.base = texte; etat.essais = 0; etat.conflits = 0;
      if (etat.rev === revEnvoi) etat.attente = false;       // rien de nouveau pendant l'envoi
      ecrireCache();
      statut(etat.attente ? 'Modifications en cours…' : 'Enregistré en ligne · ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      var m = (err && ((err.message || '') + ' ' + (err.code || ''))) || '';
      if (/conflit_version|40001/.test(m) && etat.roleEquipe === 'lecture') m = 'refus_lecture';
      if (/conflit_version|40001/.test(m)) {
        /* Quelqu'un a écrit entre-temps : on récupère sa version et on fusionne au lieu de jeter. */
        try {
          var s = await sb.from('crm_espaces').select('donnees, version').eq('user_id', espace()).maybeSingle();
          if (s.error) throw s.error;
          var serveur = s.data ? s.data.donnees : {};
          var fusion = fusion3(etat.base, etat.donnees, serveur);
          etat.version = s.data ? s.data.version : 0;
          etat.base = JSON.stringify(serveur);
          etat.donnees = fusion; etat.attente = true; etat.rev++; ecrireCache();
          if (window.Compte.surFusion) window.Compte.surFusion(fusion);
          etat.envoi = false; etat.conflits++;
          if (etat.conflits > 3) { programmer(Math.min(30000, 1000 * etat.conflits)); return; }
          return envoyer();
        } catch (e2) { m = 'reseau'; }
      }
      if (/garde_vidage/.test(m)) {
        /* La base refuse de vider le CRM : on réaffiche la version en ligne au lieu de garder (et renvoyer) la version vide. */
        try {
          var g = await sb.from('crm_espaces').select('donnees, version').eq('user_id', espace()).maybeSingle();
          if (!g.error && g.data) { etat.version = g.data.version; etat.base = JSON.stringify(g.data.donnees); etat.donnees = g.data.donnees; etat.attente = false; etat.rev++; ecrireCache(); if (window.Compte.surFusion) window.Compte.surFusion(g.data.donnees); }
          else throw new Error('relecture');
        } catch (e3) {
          /* Relecture impossible : on revient à la dernière version en ligne connue, jamais à l'écran vide.
             Sans elle, on recharge la page, qui relit la base. */
          var connue = null; try { connue = etat.base ? JSON.parse(etat.base) : null; } catch (e4) {}
          if (!connue) { location.reload(); return; }
          etat.donnees = connue; etat.rev++; if (window.Compte.surFusion) window.Compte.surFusion(connue);
        }
        etat.attente = false; ecrireCache();
        statut('Vidage du CRM bloqué : version en ligne rétablie', true);
        if (window.toast) window.toast('Sécurité : vider tout le CRM d’un coup est bloqué. La version en ligne est rétablie.');
      } else if (/refus_lecture|role_lecture|42501|row-level security|new row violates/.test(m) || (etat.roleEquipe === 'lecture' && /permission denied/.test(m))) {
        /* La base refuse l'écriture : dans cet espace, ce compte ne peut que lire. Réessayer
           répéterait le refus, et un message technique ferait croire à une panne de réseau. */
        etat.lectureSeule = true; clearTimeout(etat.timer); etat.timer = null;
        statut('Ton rôle ne permet pas de modifier ce CRM : rien n’a été enregistré', true);
        if (window.toast) window.toast('Ton rôle dans cet espace ne permet pas de modifier le CRM. Ce que tu vois à l’écran n’est pas enregistré. Demande au patron de l’espace de changer ton rôle, puis recharge la page.');
      } else if (/JWT|jwt|401|PGRST30|not authenticated|acces_non_autorise|permission denied/.test(m) && etat.essais >= 1) {
        /* Session expirée ou accès retiré : réessayer ne sert à rien. Les modifications restent gardées dans ce navigateur. */
        etat.bloque = true; clearTimeout(etat.timer); etat.timer = null;
        statut('Session expirée : reconnecte-toi pour enregistrer (tes modifications sont gardées)', true);
        if (window.toast) window.toast('Session expirée : déconnecte-toi puis reconnecte-toi. Tes modifications sont gardées dans ce navigateur.');
      } else {
        if (/JWT|jwt|401|PGRST30|not authenticated/.test(m)) { try { await sb.auth.refreshSession(); } catch (e4) {} }
        etat.essais++;
        var delai = [2, 5, 15, 30, 60][Math.min(etat.essais - 1, 4)] * 1000;
        statut('Non enregistré (connexion) · nouvel essai dans ' + Math.round(delai / 1000) + ' s', true);
        etat.timer = setTimeout(envoyer, delai);
      }
    }
    etat.envoi = false;
    if (etat.attente && !etat.timer && !etat.bloque && !etat.lectureSeule) programmer(400);
  }
  function programmer(ms) { clearTimeout(etat.timer); etat.timer = setTimeout(function () { etat.timer = null; envoyer(); }, ms); }

  window.Compte = {
    get user() { return etat.user; },
    get role() { return etat.role; },
    get nom() { return etat.nom; },
    get email() { return etat.user && etat.user.email; },
    get attente() { return etat.attente; },
    /* Lus par equipe.js : l'espace réellement ouvert (celui du compte tant que la migration
       d'équipe n'est pas posée) et le rôle du compte dans cet espace (null = inconnu). */
    espaceId: function () { return espace() || null; },
    monRole: function () { return etat.roleEquipe; },
    surFusion: null,

    /* Bloque jusqu'à ce qu'un compte autorisé soit connecté. */
    exigerConnexion: function () {
      return new Promise(async function (resolve) {
        var fini = false;
        async function ok(user) { if (fini) return; if (await verifierAcces(user)) { fini = true; cacher(); resolve(user); } }
        sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') formNouveauMdp(ok); if ((ev === 'TOKEN_REFRESHED' || ev === 'SIGNED_IN') && etat.bloque) { etat.bloque = false; etat.essais = 0; statut('Session rétablie : enregistrement…'); programmer(300); } });
        if (/type=recovery/.test(location.hash)) { formNouveauMdp(ok); return; }
        var s = await sb.auth.getSession();
        if (s.data && s.data.session) { await ok(s.data.session.user); return; }
        /* Aucune session : on garde la copie de secours des modifications non envoyées (session expirée
           côté serveur). Elle est propre à ce compte, invisible des autres, et se réapplique à la reconnexion.
           Seule une déconnexion volontaire l'efface. */
        if (!local) { try { localStorage.removeItem(CLE_ANCIENNE); } catch (e) {} }
        formConnexion(ok);
      });
    },

    /* Lit l'espace en ligne. Renvoie les données à afficher. Ne rend la main qu'après une lecture réussie. */
    preparer: async function () {
      for (;;) {
        var r = await Promise.race([sb.from('crm_espaces').select('donnees, version').eq('user_id', espace()).maybeSingle(), new Promise(function (res) { setTimeout(function () { res({ error: { message: 'delai' } }); }, 20000); })]);
        if (!r.error) {
          var serveur = r.data ? r.data.donnees : null;
          etat.version = r.data ? r.data.version : 0;
          etat.base = serveur ? JSON.stringify(serveur) : null;
          etat.pret = true;
          var cache = await lireCache(), donnees = serveur;
          /* Modifications restées en attente (coupure, onglet fermé) : on les réapplique. */
          if (cache && cache.attente && cache.donnees) {
            donnees = cache.version === etat.version ? cache.donnees : fusion3(cache.base, cache.donnees, serveur || {});
            etat.donnees = donnees; etat.attente = true;
          }
          /* Première fois seulement (aucun espace en ligne) : proposer d'importer les données de ce navigateur. */
          if (!r.data && !donnees && etat.role === 'proprietaire') {
            var ancien = null; try { ancien = JSON.parse(localStorage.getItem(CLE_ANCIENNE) || 'null'); } catch (e) {}
            if (ancien && Array.isArray(ancien.contacts) && ancien.contacts.length &&
                confirm('Importer dans ton compte les ' + ancien.contacts.length + ' contacts enregistrés dans ce navigateur ?')) {
              donnees = ancien; etat.donnees = donnees; etat.attente = true;
            }
          }
          return donnees;
        }
        await new Promise(function (res) { erreurLecture(res); });
      }
    },

    /* Fin du chargement : on n'envoie que si quelque chose a vraiment changé. */
    finChargement: function (donnees) {
      etat.chargement = false;
      if (etat.attente || JSON.stringify(donnees) !== etat.base) { etat.donnees = donnees; etat.attente = true; ecrireCache(); programmer(300); }
      else statut('Enregistré en ligne');
      var nc = document.querySelector('.nav__compte'); if (nc) { nc.hidden = false; nc.querySelector('b').textContent = etat.user.email || ''; }
    },

    /* Appelé à chaque modification. */
    enregistrer: function (donnees) {
      if (etat.chargement || !etat.pret) return;
      etat.donnees = donnees; etat.attente = true; etat.rev++; ecrireCache();
      /* Écriture déjà refusée pour ce rôle : rien ne partira, le statut ne doit pas dire le contraire. */
      if (etat.lectureSeule) { statut('Ton rôle ne permet pas de modifier ce CRM : rien n’a été enregistré', true); return; }
      statut('Modifications en cours…');
      if (!etat.envoi && !etat.bloque) programmer(600);
    },
    envoyerMaintenant: function () { if (etat.attente) { clearTimeout(etat.timer); etat.timer = null; return envoyer(); } },

    deconnexion: async function () {
      if (etat.sortie) return; etat.sortie = true;   /* un seul départ à la fois (double clic) */
      try {
      for (var i = 0; i < 40 && etat.envoi; i++) await new Promise(function (res) { setTimeout(res, 250); });   /* attendre l'envoi en cours */
      if (etat.attente) { await window.Compte.envoyerMaintenant(); }
      for (var j = 0; j < 40 && etat.envoi; j++) await new Promise(function (res) { setTimeout(res, 250); });
      /* Des modifications pas encore en ligne : la déconnexion les efface. On le dit en clair,
         et on télécharge une sauvegarde sur l'appareil AVANT d'effacer quoi que ce soit. */
      var telecharge = false;
      if (etat.attente) {
        if (!confirm('Des modifications ne sont pas encore enregistrées en ligne.\n\nSi tu te déconnectes maintenant, elles seront PERDUES.\n\nOK : une sauvegarde est téléchargée sur cet appareil, puis tu es déconnecté.\nAnnuler : tu restes connecté et le CRM réessaie d’enregistrer.')) { etat.sortie = false; return; }
        try {
          var nom = 'crm-modifications-non-enregistrees-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json';
          var a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([JSON.stringify(etat.donnees)], { type: 'application/json' }));
          a.download = nom; a.click(); telecharge = true;
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
        } catch (e0) { if (!confirm('La sauvegarde n’a pas pu être téléchargée. Se déconnecter quand même et perdre ces modifications ?')) { etat.sortie = false; return; } }
      }
      try { localStorage.removeItem(cleCache()); if (!local) localStorage.removeItem(CLE_ANCIENNE); } catch (e) {}
      await effacerToutLeNavigateur();   /* attendu : sinon le rechargement coupe la suppression */
      await sb.auth.signOut();
      /* Un téléchargement lancé juste avant une navigation peut être annulé par le navigateur :
         on laisse au fichier le temps de partir avant de recharger. */
      if (telecharge) await new Promise(function (res) { setTimeout(res, 1500); });
      location.reload();
      } catch (e) { etat.sortie = false; }
    }
  };

  document.addEventListener('click', function (e) { if (e.target.closest('[data-deco]')) window.Compte.deconnexion(); });
  /* Passage en arrière-plan (mobile), fermeture : on envoie tout de suite. */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') window.Compte.envoyerMaintenant(); });
  window.addEventListener('pagehide', function () { window.Compte.envoyerMaintenant(); });
  window.addEventListener('beforeunload', function (e) { if (etat.attente) { window.Compte.envoyerMaintenant(); e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('online', function () { if (etat.attente) { etat.essais = 0; window.Compte.envoyerMaintenant(); } });
  /* Protection contre l'affichage dans le cadre d'un autre site. */
  if (window.top !== window.self) { try { window.top.location = window.self.location; } catch (e) { document.documentElement.innerHTML = ''; } }
})();
