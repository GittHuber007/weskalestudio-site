/* TopMove : comptes et espace de données en ligne (Supabase).
   Un compte ouvre son propre espace, ou celui d'une équipe qui l'a invité (règles RLS côté base).
   Inscription libre (migration-inscription-libre.sql) : tout e-mail crée son compte, avec la case
   d'acceptation des conditions. Une fois migration-abonnements.sql appliquée, n'entre qu'un compte
   ouvert à la main, invité, ou abonné par le webhook Stripe crm-abonnement (bloc « abonnement payé »).
   Toutes les écritures passent par la fonction crm_enregistrer, qui refuse une écriture
   si quelqu'un a écrit entre-temps (numéro de version géré par la base).
   La base garde un historique automatique (table crm_sauvegardes).
   La clé ci-dessous est la clé publique (publishable) du projet : elle est faite pour le navigateur,
   la protection vient des règles de la base. Aucun mot de passe n'est écrit ici. */
(function () {
  'use strict';
  /* Tant qu'un écran de connexion couvre la page, les raccourcis d'app.js (⌘K / Ctrl+K, « / », « n »)
     ouvraient la recherche ou « Nouveau contact » DERRIÈRE l'écran, volaient le focus du champ e-mail
     et levaient une erreur (D absent). On les arrête ici, en phase de capture, avant app.js.
     Entrée, Tab et la frappe dans les champs passent normalement. */
  window.addEventListener('keydown', function (e) {
    if (!document.querySelector('.cx:not([hidden])')) return;
    var k = String(e.key || '').toLowerCase(), saisie = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '');
    if (((e.metaKey || e.ctrlKey) && k === 'k') || (!saisie && !e.metaKey && !e.ctrlKey && !e.altKey && (k === 'n' || k === '/'))) e.stopPropagation();
  }, true);
  /* La bibliothèque de connexion vient d'un autre domaine : hors réseau, derrière un bloqueur ou
     si son empreinte ne correspond pas, elle n'est pas là. Avant ce garde-fou, cette ligne levait,
     window.Compte n'existait pas, et app.js ouvrait un CRM LOCAL sans écran de connexion : le client
     saisissait dans un espace qui ne partait jamais en ligne et perdait tout au retour du réseau.
     Maintenant : on affiche un écran clair, et on ne charge RIEN et on n'écrit RIEN. */
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    var bloc = document.createElement('div');
    bloc.className = 'cx'; bloc.setAttribute('role', 'dialog'); bloc.setAttribute('aria-modal', 'true');
    bloc.innerHTML = '<div class="cx__carte">'
      + '<div class="cx__logo"><img src="assets/topmove-96.png" alt="" width="40" height="18"><span>TopMove<small>CRM</small></span></div>'
      + '<h1>Connexion impossible</h1>'
      + '<p class="cx__sous">Le CRM n\u2019a pas pu charger ce qu\u2019il lui faut pour te connecter. C\u2019est presque toujours la connexion internet, parfois un bloqueur de publicit\u00e9s ou une extension du navigateur.</p>'
      + '<p class="cx__sous">Tes donn\u00e9es en ligne sont intactes. Si des modifications n\u2019\u00e9taient pas encore enregistr\u00e9es, elles restent gard\u00e9es dans ce navigateur et partiront au retour de la connexion. Le CRM ne s\u2019ouvre pas quand m\u00eame expr\u00e8s, pour que tu ne saisisses rien qui serait perdu.</p>'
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
  /* Copie de secours : UNE PAR ONGLET (wkcrm-cache:<compte>:<onglet>). Avant, tous les onglets d'un
     compte partageaient une seule clé : l'envoi réussi d'un onglet effaçait la copie d'un autre onglet
     encore en attente, ou l'écrasait par la sienne (mesuré, nuit v33 n°8, S3.10-S3.11). Un onglet
     n'efface que sa propre copie, et celles qu'il a reprises au chargement ET envoyées, si personne
     ne les a réécrites depuis. Les anciennes copies (wkcrm-cache:<compte>, sans onglet) sont reprises. */
  var ONGLET = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), nEcrit = 0;
  var reprises = [];   /* copies d'autres onglets (ou d'avant un rechargement) reprises : { cle, sig } */
  function prefixeCache() { return 'wkcrm-cache:' + (etat.user ? etat.user.id : ''); }
  function cleCache() { return prefixeCache() + ':' + ONGLET; }
  function estCleDuCompte(k) { var p = prefixeCache(); return k === p || k.indexOf(p + ':') === 0; }
  function sigCopie(j) { return j ? String(j.ecrit || '') + '|' + String(j.quand || '') : ''; }

  /* ---------- écrans de connexion ---------- */
  var ecran = null;
  function afficher(contenu) {
    if (!ecran) { ecran = el('<div class="cx" role="dialog" aria-modal="true"><div class="cx__carte"></div></div>'); document.body.appendChild(ecran); }
    ecran.hidden = false;
    ecran.querySelector('.cx__carte').innerHTML =
      '<div class="cx__logo"><img src="assets/topmove-96.png" alt="" width="40" height="18"><span>TopMove<small>CRM</small></span></div>' + contenu;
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
    if (/Failed to fetch|NetworkError|Load failed|AuthRetryableFetchError|network/i.test(m + ' ' + ((err && err.name) || ''))) return 'Pas de connexion internet (ou le serveur ne répond pas). Vérifie ta connexion, puis réessaie.';
    if (/invalid format|Unable to validate email/i.test(m)) return 'Cette adresse e-mail est mal écrite. Vérifie-la, puis réessaie.';
    if (/link is invalid|has expired|otp_expired/i.test(m)) return 'Ce lien n’est plus valable : il a expiré ou a déjà servi. Redemande-le avec « Mot de passe oublié ».';
    return m || 'Une erreur est survenue. Réessaie.';
  }
  var lienRetour = function () { return location.origin + location.pathname; };

  /* ---------- acceptation des conditions à l'inscription ----------
     Case obligatoire sur les deux écrans qui créent un compte (« Créer mon compte » et « Paiement
     reçu : crée ton mot de passe »). L'acceptation est gardée dans le compte lui-même, sans table ni
     migration : métadonnées passées à supabase.auth.signUp (options.data → raw_user_meta_data).
     CGU_VERSION = la version affichée en tête de conditions.html (« Version 2.0 du 10/12/2026 ») :
     à changer ici le jour où conditions.html change de version. */
  var CGU_VERSION = '2.0';
  /* Anglais : i18n.js traduit à l'affichage avec son dictionnaire (fichier généré, pas modifié ici).
     Ces textes neufs n'y sont pas encore : compte.js donne lui-même leur version anglaise, et marque le
     libellé translate="no" pour que la couche de traduction n'y touche pas. */
  var EN_CGU = !!(window.WKI18N && window.WKI18N.langue === 'en');
  var TXT_CGU = EN_CGU ? {
    avant: 'I accept the ', conditions: 'subscription terms', et: ' and the ', confid: 'privacy policy',
    manque: 'Tick the box to accept the subscription terms and the privacy policy: without it, the account cannot be created.'
  } : {
    avant: 'J\u2019accepte les ', conditions: 'conditions d\u2019abonnement', et: ' et la ', confid: 'politique de confidentialit\u00e9',
    manque: 'Coche la case pour accepter les conditions d\u2019abonnement et la politique de confidentialit\u00e9 : sans cet accord, le compte ne peut pas \u00eatre cr\u00e9\u00e9.'
  };
  function caseCgu() {
    return '<label class="cx__cgu"' + (EN_CGU ? ' translate="no"' : '') + '><input type="checkbox" data-cx-cgu aria-required="true" aria-invalid="false" aria-describedby="cx-cgu-msg">' +
      '<span>' + TXT_CGU.avant + '<a href="conditions.html" target="_blank" rel="noopener">' + TXT_CGU.conditions + '</a>' + TXT_CGU.et +
      '<a href="confidentialite.html" target="_blank" rel="noopener">' + TXT_CGU.confid + '</a></span></label>';
  }
  /* Style de la case, posé une fois : style.css n'est pas modifié (la règle « .cx label » met les champs
     en colonne et « .cx input » leur donne 48 px de haut : la case reprend une forme de case). */
  (function () {
    if (document.getElementById('cx-cgu-style')) return;
    var st = document.createElement('style'); st.id = 'cx-cgu-style';
    st.textContent = '.cx label.cx__cgu{flex-direction:row;align-items:flex-start;gap:12px;min-height:44px;margin:4px 0 0;padding:6px 0;font-size:13px;line-height:1.5;color:var(--blanc);cursor:pointer}' +
      '.cx label.cx__cgu>span{font:inherit;letter-spacing:0;text-transform:none;color:inherit}' +
      '.cx .cx__cgu input[type=checkbox]{flex:0 0 auto;width:22px;height:22px;min-height:0;margin:0;padding:0;border:0;background:none;box-shadow:none;accent-color:var(--marque);cursor:pointer}' +
      '.cx .cx__cgu input[type=checkbox]:focus-visible{outline:2px solid var(--marque);outline-offset:3px}' +
      '.cx .cx__cgu input[aria-invalid=true]{outline:2px solid #ff6b6b;outline-offset:3px}' +
      '.cx .cx__cgu a{color:var(--blanc);text-decoration:underline;text-underline-offset:3px}' +
      '@media (max-width:900px),(pointer:coarse){.cx .cx__cgu a{display:inline-flex;align-items:center;min-height:44px;vertical-align:middle}}';
    (document.head || document.documentElement).appendChild(st);
  })();
  /* Lit la case avant toute inscription. Non cochée : message clair, case signalée, aucune requête. */
  function cguAcceptees() {
    var c = ecran.querySelector('[data-cx-cgu]');
    if (c && c.checked) { c.setAttribute('aria-invalid', 'false'); return true; }
    if (c) { c.setAttribute('aria-invalid', 'true'); c.focus(); }
    message(TXT_CGU.manque, true);   /* .cx__msg porte id="cx-cgu-msg" : la case le cite dans aria-describedby */
    return false;
  }

  function formConnexion(onOk) {
    afficher('<h1>Connexion</h1><p class="cx__sous">Chaque compte ne voit que son propre CRM.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Mot de passe</span><input type="password" autocomplete="current-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="connexion">Se connecter</button>' +
      '<p class="cx__msg" role="status"></p>' +
      '<div class="cx__liens"><button data-cx-act="vers-creation">Pas encore de compte ? Créer mon compte</button><button data-cx-act="oubli">Mot de passe oublié</button></div>' +
      '<p class="cx__legal"><a href="conditions.html" target="_blank" rel="noopener">Conditions d\u2019abonnement</a> \u00b7 <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialit\u00e9</a></p>');
    brancher(onOk);
  }
  function formCreation(onOk) {
    afficher('<h1>Créer mon compte</h1><p class="cx__sous">Ton e-mail et un mot de passe suffisent. Tu recevras un e-mail pour confirmer ton adresse.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Choisis ton mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      caseCgu() +
      '<button class="btn btn--lime cx__btn" data-cx-act="creation">Créer mon compte</button>' +
      '<p class="cx__msg" role="status" id="cx-cgu-msg"></p>' +
      '<div class="cx__liens"><button data-cx-act="vers-connexion">J\u2019ai d\u00e9j\u00e0 un mot de passe</button></div>');
    brancher(onOk);
  }
  function formNouveauMdp(onOk, annulable) {
    afficher('<h1>Nouveau mot de passe</h1><p class="cx__sous">Choisis ton nouveau mot de passe.</p>' +
      '<label><span>Nouveau mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="nouveau-mdp">Enregistrer</button><p class="cx__msg" role="status"></p>' +
      (annulable ? '<div class="cx__liens"><button data-cx-act="annuler">Annuler</button></div>' : ''));
    brancher(onOk);
    var m = ecran.querySelector('[data-cx="mdp"]'); if (m) m.focus();
  }
  /* Changer son mot de passe une fois connecté (bouton sous l'adresse, en bas du menu). */
  function changerMdp() {
    if (!etat.user || etat.bloque) return;
    formNouveauMdp(function () { cacher(); if (typeof window.toast === 'function') window.toast('Mot de passe changé'); }, true);
  }
  function refuse() { choisirFormule(etat.user && etat.user.email, false, function () {}); }

  /* ---------- abonnement payé (Stripe) ----------
     Le paiement se fait sur la page des offres (offres.html → lien de paiement Stripe). Le webhook
     crm-abonnement ouvre alors l'accès de l'e-mail payeur, et Stripe renvoie ici avec
     ?bienvenue=1&session=cs_… : l'écran « Paiement reçu » attend que l'accès soit actif, puis fait
     créer le mot de passe avec l'e-mail du paiement.
     Sans la migration serveur/migration-abonnements.sql, crm_mon_abonnement et crm_bienvenue n'existent
     pas : rien ne change par rapport à avant (repli silencieux, comme pour l'équipe).
     Textes regroupés dans TXT_ABO : le CRM n'a pas de mécanisme de langue aujourd'hui ; la version
     anglaise viendra se poser à côté le jour où il en aura un. */
  var OFFRES = 'offres.html';
  /* Vente en ligne pas encore ouverte (liens Stripe et migration à poser par Mehdi) : tant que c'est faux,
     un e-mail sans accès voit l'ancien écran « Accès réservé », sans lien vers une page d'offres absente. */
  var VENTE_OUVERTE = window.TOPMOVE_VENTE_OUVERTE === true;   /* les bancs l'allument avant le chargement */
  var PARAMS_ABO = new URLSearchParams(location.search);
  var BIENVENUE = PARAMS_ABO.get('bienvenue') === '1';
  var SESSION_PAIEMENT = /^cs_(test|live)_[A-Za-z0-9_]{10,200}$/.test(PARAMS_ABO.get('session') || '') ? PARAMS_ABO.get('session') : null;
  var ESSAIS_BIENVENUE = 12, PAUSE_BIENVENUE = 1500;   /* environ 18 secondes d'attente du webhook */
  var TXT_ABO = {
    formuleTitre: 'Choisis ta formule',
    formuleSous: function (e) { return (e ? 'L’adresse <b>' + esc(e) + '</b> n’a pas d’abonnement actif.' : 'Cette adresse n’a pas d’abonnement actif.') + ' Choisis une formule : ton accès s’ouvre dès que le paiement passe.'; },
    formuleNote: 'Tu viens de payer avec cette adresse ? L’ouverture de l’accès peut prendre une minute : réessaie.',
    voirFormules: 'Voir les formules',
    arretTitre: 'Abonnement arrêté',
    arretSous: function (e) { return 'L’abonnement de <b>' + esc(e) + '</b> est arrêté. Tes données sont gardées : elles reviennent telles quelles dès qu’un abonnement reprend avec cette adresse.'; },
    arretEquipe: 'L’abonnement de l’espace que tu as rejoint est arrêté. Les données sont gardées. Le titulaire de l’espace peut le reprendre.',
    reprendre: 'Reprendre un abonnement',
    attenteTitre: 'Paiement pas encore confirmé',
    attenteSous: 'Ton paiement n’est pas encore confirmé. Ton accès s’ouvre dès qu’il l’est.',
    patienceTitre: 'Paiement reçu',
    patience: 'Ton accès est en cours d’ouverture…',
    tropLongTitre: 'Encore un instant',
    tropLong: 'L’ouverture de ton accès prend plus de temps que prévu. Réessaie dans une minute. Si rien ne change, écris à Weskale Studio en donnant l’adresse utilisée pour payer.',
    bienvenueTitre: 'Paiement reçu : crée ton mot de passe',
    essaiTitre: 'Essai ouvert : crée ton mot de passe',
    bienvenueSous: function (e) { return 'Ton accès est ouvert pour <b>' + esc(e) + '</b>, l’adresse utilisée au paiement. Choisis ton mot de passe pour entrer.'; },
    bienvenueLibre: 'Écris l’adresse e-mail utilisée au paiement, puis choisis ton mot de passe.',
    dejaCompte: 'Un compte existe déjà pour cette adresse : connecte-toi avec ton mot de passe.',
    reessayer: 'Réessayer', deconnexion: 'Se déconnecter'
  };
  var pause = function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); };
  function nettoyerAdresse() { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
  function versOffres(email) { location.href = OFFRES + (email ? '#email=' + encodeURIComponent(email) : ''); }
  /* Boutons propres à ces écrans : brancher() ne les voit pas (pas de data-cx-act). */
  function brancherAbo(email) {
    var c = ecran.querySelector('.cx__carte');
    var o = c.querySelector('[data-cx-offres]'); if (o) o.addEventListener('click', function () { versOffres(email); });
    var r = c.querySelector('[data-cx-recharger]'); if (r) r.addEventListener('click', function () { location.reload(); });
  }
  /* L'état de son abonnement, ou null (fonction absente, réseau) : null ne bloque jamais. */
  async function lireAbonnement() {
    try {
      var r = await sb.rpc('crm_mon_abonnement');
      if (r.error || !r.data || typeof r.data !== 'object' || r.data.ok !== true) return null;
      return r.data;
    } catch (e) { return null; }
  }
  function choisirFormule(email, note, onOk) {
    if (!VENTE_OUVERTE) {
      afficher('<h1>Accès réservé</h1><p class="cx__sous">' + (email ? 'Le compte <b>' + esc(email) + '</b> n’a pas encore d’espace CRM. ' : '') + 'Contacte Weskale Studio pour obtenir un accès.</p>' +
        '<div class="cx__liens">' + (etat.user ? '<button data-cx-act="deconnexion">Se déconnecter</button>' : '<button data-cx-act="vers-connexion">Retour à la connexion</button>') + '</div>');
      brancher(onOk || function () {});
      return;
    }
    afficher('<h1>' + TXT_ABO.formuleTitre + '</h1><p class="cx__sous">' + TXT_ABO.formuleSous(email) + '</p>' +
      '<button class="btn btn--lime cx__btn" data-cx-offres>' + TXT_ABO.voirFormules + '</button>' +
      (note ? '<p class="cx__sous">' + TXT_ABO.formuleNote + '</p>' : '') +
      '<p class="cx__msg" role="status"></p>' +
      '<div class="cx__liens">' + (etat.user
        ? '<button data-cx-recharger>' + TXT_ABO.reessayer + '</button><button data-cx-act="deconnexion">' + TXT_ABO.deconnexion + '</button>'
        : '<button data-cx-act="vers-creation">' + TXT_ABO.reessayer + '</button><button data-cx-act="vers-connexion">J’ai déjà un mot de passe</button>') + '</div>');
    brancher(onOk || function () {}); brancherAbo(email);
  }
  function abonnementArrete(abo) {
    var email = (etat.user && etat.user.email) || '';
    /* motif 'aucun' (migration-abonnements.sql) : inscrit seul, jamais abonné. Rien n'est « arrêté » :
       il choisit sa formule (ou voit « Accès réservé » tant que la vente n'est pas ouverte). */
    if (abo.motif === 'aucun') { choisirFormule(email, false, function () {}); return; }
    if (abo.motif === 'attente') {
      afficher('<h1>' + TXT_ABO.attenteTitre + '</h1><p class="cx__sous">' + TXT_ABO.attenteSous + '</p>' +
        '<button class="btn btn--lime cx__btn" data-cx-recharger>' + TXT_ABO.reessayer + '</button>' +
        '<div class="cx__liens"><button data-cx-act="deconnexion">' + TXT_ABO.deconnexion + '</button></div>');
    } else {
      var equipe = abo.motif === 'titulaire_coupe';
      afficher('<h1>' + TXT_ABO.arretTitre + '</h1><p class="cx__sous">' + (equipe ? TXT_ABO.arretEquipe : TXT_ABO.arretSous(email)) + '</p>' +
        (equipe ? '' : '<button class="btn btn--lime cx__btn" data-cx-offres>' + TXT_ABO.reprendre + '</button>') +
        '<div class="cx__liens"><button data-cx-act="deconnexion">' + TXT_ABO.deconnexion + '</button></div>');
    }
    brancher(function () {}); brancherAbo(email);
  }
  /* Création du mot de passe après paiement. email connu (session Stripe) : affiché, non modifiable. */
  function formCreationBienvenue(onOk, email, statutAbo) {
    afficher('<h1>' + (statutAbo === 'essai' ? TXT_ABO.essaiTitre : TXT_ABO.bienvenueTitre) + '</h1>' +
      '<p class="cx__sous">' + (email ? TXT_ABO.bienvenueSous(email) : TXT_ABO.bienvenueLibre) + '</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"' + (email ? ' value="' + esc(email) + '" readonly' : '') + '></label>' +
      '<label><span>Choisis ton mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      caseCgu() +
      '<button class="btn btn--lime cx__btn" data-cx-act="creation">Créer mon accès</button>' +
      '<p class="cx__msg" role="status" id="cx-cgu-msg"></p>' +
      '<div class="cx__liens"><button data-cx-act="vers-connexion">J’ai déjà un mot de passe</button></div>');
    if (email) { var m = ecran.querySelector('[data-cx="mdp"]'); if (m) m.focus(); }
    brancher(onOk);
  }
  /* ?bienvenue=1 sans session ouverte : on attend que le webhook ait ouvert l'accès de la session de
     paiement (quelques secondes), puis création du mot de passe, ou connexion si le compte existe. */
  async function formBienvenue(onOk) {
    if (!SESSION_PAIEMENT) { formCreationBienvenue(onOk, null, null); return; }
    afficher('<h1>' + TXT_ABO.patienceTitre + '</h1><p class="cx__sous" aria-live="polite">' + TXT_ABO.patience + '</p><p class="cx__msg" role="status"></p>');
    for (var i = 0; ; i++) {
      var r = null;
      try { r = await sb.rpc('crm_bienvenue', { p_session: SESSION_PAIEMENT }); } catch (e) { r = null; }
      var d = r && !r.error && r.data && typeof r.data === 'object' ? r.data : null;
      if (r && r.error && /PGRST202|Could not find the function/i.test((r.error.code || '') + ' ' + (r.error.message || ''))) {
        formCreationBienvenue(onOk, null, null); return;                        /* migration pas posée */
      }
      if (d && d.etat === 'pret' && typeof d.email === 'string') {
        if (d.compteExiste) {
          formConnexion(onOk);
          var champ = ecran.querySelector('[data-cx="email"]'); if (champ) champ.value = d.email;
          var mdp = ecran.querySelector('[data-cx="mdp"]'); if (mdp) mdp.focus();
          message(TXT_ABO.dejaCompte);
        } else formCreationBienvenue(onOk, d.email, d.statut);
        return;
      }
      if (d && d.etat === 'coupe') { choisirFormule(null, false, onOk); return; }
      if (d && d.etat === 'invalide') { formCreationBienvenue(onOk, null, null); return; }
      if (i + 1 >= ESSAIS_BIENVENUE) break;
      await pause(PAUSE_BIENVENUE);
    }
    afficher('<h1>' + TXT_ABO.tropLongTitre + '</h1><p class="cx__sous">' + TXT_ABO.tropLong + '</p>' +
      '<button class="btn btn--lime cx__btn" data-cx-encore>' + TXT_ABO.reessayer + '</button>' +
      '<div class="cx__liens"><button data-cx-act="vers-connexion">J’ai déjà un mot de passe</button></div>');
    brancher(onOk);
    var b = ecran.querySelector('[data-cx-encore]');
    if (b) b.addEventListener('click', function (e) { e.stopPropagation(); formBienvenue(onOk); });
  }
  function erreurLecture(reessayer) {
    afficher('<h1>Connexion au CRM impossible</h1><p class="cx__sous">Ton CRM n’a pas pu être lu (réseau ou serveur). Rien n’a été modifié. Vérifie ta connexion puis réessaie.</p>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="reessayer">Réessayer</button><p class="cx__msg" role="status"></p>');
    var carte = ecran.querySelector('.cx__carte');
    carte.onclick = function (e) { if (e.target.closest('[data-cx-act="reessayer"]')) { cacher(); reessayer(); } };
  }

  /* Session expirée en cours de travail : on se reconnecte PAR-DESSUS le CRM, sans quitter la page.
     La copie de secours n'est jamais touchée ; une fois reconnecté, l'envoi repart tout seul. */
  var TXT_SESSION = 'Session expirée : reconnecte-toi pour enregistrer (tes modifications sont gardées)';
  function formReconnexion(depuisDeco) {
    if (etat.sortie) return;
    var email = (etat.user && etat.user.email) || '';
    afficher('<h1>Session expirée</h1><p class="cx__sous">Ta session s’est terminée. ' + (etat.attente ? 'Tes modifications pas encore en ligne sont gardées dans ce navigateur : reconnecte-toi ici, sans recharger la page, et elles partent en ligne.' : 'Reconnecte-toi ici pour continuer : tant que tu ne l’as pas fait, rien de ce que tu saisis n’est enregistré en ligne.') + '</p>' +
      (depuisDeco && etat.attente ? '<p class="cx__sous">Te déconnecter maintenant effacerait ces modifications de ce navigateur. Reconnecte-toi d’abord.</p>' : '') +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email" value="' + esc(email) + '"></label>' +
      '<label><span>Mot de passe</span><input type="password" autocomplete="current-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="connexion">Me reconnecter</button>' +
      '<p class="cx__msg" role="status"></p>' +
      '<div class="cx__liens"><button data-cx-act="oubli">Mot de passe oublié</button><button data-cx-act="plus-tard">Plus tard (rien n’est enregistré en ligne d’ici là)</button>' +
      (depuisDeco ? '<button data-cx-act="deco-force">Me déconnecter quand même</button>' : '') + '</div>');
    etat.ecranReco = true;
    var m = ecran.querySelector('[data-cx="mdp"]'); if (m && email) m.focus();
    brancher(reconnecte);
  }
  function boutonReco(montrer) {
    var nc = document.querySelector('.nav__compte'); if (!nc) return;
    var b = nc.querySelector('[data-reco]');
    if (!b && montrer) { b = document.createElement('button'); b.setAttribute('data-reco', ''); b.textContent = 'Se reconnecter'; nc.insertBefore(b, nc.querySelector('[data-deco]')); }
    if (b) b.hidden = !montrer;
  }
  function sessionFinie() {
    etat.bloque = true; clearTimeout(etat.timer); etat.timer = null;
    if (etat.attente) ecrireCache();   /* au cas où un autre onglet l'aurait effacée en se déconnectant */
    statut(TXT_SESSION, true); boutonReco(true);
    if (window.toast) window.toast('Session expirée : reconnecte-toi pour enregistrer. Tes modifications sont gardées dans ce navigateur.');
    formReconnexion(false);
  }
  function reprendre() {
    if (etat.ecranReco) { etat.ecranReco = false; cacher(); }
    if (!etat.bloque) return;
    etat.bloque = false; etat.essais = 0; boutonReco(false);
    statut('Session rétablie : enregistrement…'); programmer(300);
  }
  /* Un AUTRE compte s'est connecté dans ce navigateur : ce qui est à l'écran appartient au premier
     compte et ne doit partir nulle part (crm_enregistrer écrirait dans l'espace du nouveau compte).
     La copie de secours reste sous la clé du premier compte et repartira à sa prochaine connexion. */
  function autreCompte(email) {
    etat.bloque = true; etat.depart = true; clearTimeout(etat.timer); etat.timer = null;
    if (etat.attente) ecrireCache();
    afficher('<h1>Autre compte connecté</h1><p class="cx__sous">Le compte <b>' + esc(email || '') + '</b> vient de se connecter dans ce navigateur. ' +
      (etat.attente ? 'Les modifications non enregistrées de <b>' + esc(etat.user && etat.user.email) + '</b> restent gardées ici et partiront à sa prochaine connexion. ' : '') + 'La page va s’ouvrir sur le CRM du nouveau compte.</p>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="recharger">Continuer</button>');
    ecran.querySelector('.cx__carte').onclick = function (e) { if (e.target.closest('[data-cx-act="recharger"]')) location.reload(); };
  }
  async function reconnecte(user) {
    if (!user || !etat.user || user.id !== etat.user.id) { autreCompte(user && user.email); return; }
    reprendre();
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
      if (act === 'plus-tard') { etat.ecranReco = false; cacher(); return; }
      if (act === 'annuler') { cacher(); return; }
      if (act === 'deco-force') { etat.ecranReco = false; cacher(); await window.Compte.deconnexion(true); return; }
      b.disabled = true;
      try {
        if (act === 'connexion') {
          var r = await sb.auth.signInWithPassword({ email: val('email'), password: ecran.querySelector('[data-cx="mdp"]').value });
          if (r.error) throw r.error; await onOk(r.data.user);
        } else if (act === 'creation') {
          if (!cguAcceptees()) { b.disabled = false; return; }
          var mdp = ecran.querySelector('[data-cx="mdp"]').value;
          if (mdp.length < 8) throw { message: 'Password should be at least 8' };
          /* Trace de l'acceptation, dans le compte (raw_user_meta_data) : version des conditions et date. */
          var s = await sb.auth.signUp({ email: val('email'), password: mdp, options: { emailRedirectTo: lienRetour(),
            data: { cgu_version: CGU_VERSION, cgu_acceptee_le: new Date().toISOString() } } });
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
      } catch (err) {
        /* Inscription refusée par la base : cet e-mail n'a pas d'abonnement actif → choisir sa formule. */
        if (VENTE_OUVERTE && act === 'creation' && /acces_non_autorise|Database error saving new user|abonnement_inactif/i.test((err && err.message) || '')) { choisirFormule(val('email'), true, onOk); return; }
        message(traduire(err), true);
      }
      b.disabled = false;
    };
    carte.onkeydown = function (e) { if (e.key === 'Enter') { var b = ecran.querySelector('.cx__btn'); if (b) b.click(); } };
    carte.onchange = function (e) {
      if (!e.target.matches || !e.target.matches('[data-cx-cgu]') || !e.target.checked) return;
      e.target.setAttribute('aria-invalid', 'false');
      var m = carte.querySelector('.cx__msg'); if (m && m.textContent === TXT_CGU.manque) message('');
    };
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
  /* Fonctions en base effectivement posées (migrations équipe partagée et entrées publiques).
     Un module dont les fonctions ne sont pas ici reste éteint : il teste Compte.rpcPermis(nom). */
  var RPC_PERMISES = ['crm_membres_lister', 'crm_membre_inviter', 'crm_membre_role', 'crm_membre_retirer',
    'crm_entrees_a_traiter', 'crm_entrees_marquer', 'crm_liens_lister', 'crm_lien_creer', 'crm_lien_revoquer',
    /* envoi depuis la boîte du client (migration-envois.sql + migration-envoi-boite.sql) */
    'crm_envois_etat', 'crm_envois_lister', 'crm_boite_etat', 'crm_boite_regler', 'crm_envoi_programmer',
    'crm_envoi_annuler', 'crm_envois_file', 'crm_desinscriptions_a_recuperer', 'crm_desinscriptions_marquer',
    /* lien d'abonnement d'agenda (migration-agenda-ical.sql) : rdv-plus.js reste éteint tant que l'état ne répond pas */
    'crm_agenda_lien_creer', 'crm_agenda_lien_etat', 'crm_agenda_lien_revoquer'];
  function rpcPermis(nom) { return RPC_PERMISES.indexOf(nom) >= 0; }
  function pontRpc(nom, args) {
    var ok = RPC_PERMISES;
    if (ok.indexOf(nom) < 0) return Promise.resolve({ data: null, error: { message: 'rpc_non_autorisee' } });
    return sb.rpc(nom, args || {});
  }
  /* Envoi depuis la boîte du client : la fonction Edge crm-envoi. Deux ponts, chacun en liste blanche.
     Le mot de passe d'application ne passe QUE par boiteMail('relier', …), une seule fois : il n'est
     gardé nulle part ici (ni dans etat, ni dans un cache, ni dans le localStorage). */
  var ROUTES_BOITE = ['relier', 'tester', 'deconnecter'];
  async function appelEnvoi(chemin, corps) {
    try {
      var s = await sb.auth.getSession();
      var jeton = s.data && s.data.session ? s.data.session.access_token : null;
      if (!jeton) return { data: null, error: { message: 'session_absente' } };
      var r = await fetch(SB_URL + '/functions/v1/crm-envoi/' + chemin, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SB_CLE, Authorization: 'Bearer ' + jeton },
        body: JSON.stringify(corps || {}), credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      var t = await r.text(), j = null;
      try { j = JSON.parse(t); } catch (e) {}
      if (!r.ok) return { data: j, error: { message: (j && j.erreur) || ('http_' + r.status) } };
      return { data: j, error: null };
    } catch (e) { return { data: null, error: { message: 'reseau' } }; }
  }
  function envoiMail(corps) { return appelEnvoi('envoyer', corps); }
  function boiteMail(route, corps) {
    if (ROUTES_BOITE.indexOf(route) < 0) return Promise.resolve({ data: null, error: { message: 'route_non_autorisee' } });
    return appelEnvoi('boite/' + route, corps);
  }
  /* Les ponts ne sont posés que si la base connaît crm_boite_etat (migration appliquée) : sans elle,
     envois.js et boite-mail.js restent éteints et n'appellent rien, comme avant. */
  async function brancherEnvoi() {
    try {
      var r = await sb.rpc('crm_boite_etat');
      if (r.error) return;
      window.Compte.envoiMail = envoiMail; window.Compte.boiteMail = boiteMail;
    } catch (e) {}
  }

  async function resoudreEspace() {
    etat.espaceId = null; etat.roleEquipe = null; etat.lectureSeule = false;
    try { delete window.Compte.rpc; delete window.Compte.rpcPermis; delete window.Compte.envoiMail; delete window.Compte.boiteMail; } catch (e0) {}
    /* Sans effet si ce compte n'a aucune invitation en attente. On l'appelle à chaque connexion
       plutôt que de demander à la personne de cliquer sur un lien qu'elle ne verrait pas. */
    try { await sb.rpc('crm_invitation_accepter'); } catch (e) {}
    try {
      var r = await sb.rpc('crm_mon_espace');
      if (!r.error && typeof r.data === 'string' && UUID.test(r.data)) etat.espaceId = r.data;
    } catch (e1) {}
    if (!etat.espaceId) return;                                                 // fonction absente, ou aucun espace : repli silencieux
    window.Compte.rpc = pontRpc; window.Compte.rpcPermis = rpcPermis;
    await brancherEnvoi();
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
    var abo = await lireAbonnement();
    /* Retour de paiement avec une session déjà ouverte : le webhook peut avoir quelques secondes de retard. */
    for (var k = 0; BIENVENUE && k < ESSAIS_BIENVENUE && (!r.data || (abo && abo.autorise === false)); k++) {
      afficher('<h1>' + TXT_ABO.patienceTitre + '</h1><p class="cx__sous" aria-live="polite">' + TXT_ABO.patience + '</p>');
      await pause(PAUSE_BIENVENUE);
      var r2 = await sb.from('crm_acces').select('role, nom').maybeSingle();
      if (!r2.error) r = r2;
      abo = await lireAbonnement();
    }
    if (!r.data) { if (abo && abo.motif) abonnementArrete(abo); else refuse(); return false; }
    if (abo && abo.autorise === false) { abonnementArrete(abo); return false; }   /* abonnement arrêté : rien n'est lu */
    if (BIENVENUE) nettoyerAdresse();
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
      if (!etat.attente) {   // tout est en ligne : la copie de CET onglet disparaît (jamais celle d'un autre onglet)
        try { localStorage.removeItem(cleCache()); } catch (e0) {}
        if (cacheGros) { cacheGros = false; avecDelai(idbSupprimer(cleCache()), 8000).catch(function () {}); }
        return;
      }
      var d = JSON.stringify(etat.donnees);
      var tete = '{"version":' + JSON.stringify(etat.version) + ',"attente":true,"quand":' + Date.now() + ',"ecrit":' + JSON.stringify(ONGLET + '-' + (++nEcrit));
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
    /* Seulement les copies de CE compte (tous ses onglets) : avant, toutes les clés wkcrm-cache: du
       navigateur partaient, y compris la saisie en attente d'un autre compte dont la session avait expiré. */
    try { Object.keys(localStorage).forEach(function (k) { if (estCleDuCompte(k)) localStorage.removeItem(k); }); } catch (e) {}
    cacheGros = false; reprises = [];
    return avecDelai(idbOp('readwrite', function (st) {
      var q = st.getAllKeys();
      q.onsuccess = function () { (q.result || []).forEach(function (k) { if (estCleDuCompte(String(k))) st.delete(k); }); };
      return null;
    }), 8000).catch(function () {});
  }
  /* Départ du compte : en plus de sa copie de secours, on retire ce que le mode local d'app.js a pu
     laisser dans ce navigateur (base « wkcrm » et son marqueur), pour qu'un poste partagé soit net. */
  function effacerToutLeNavigateur() {
    return effacerCaches().then(function () {
      try { localStorage.removeItem('wkcrm-v1-idb'); } catch (e) {}
      /* Filtres gardés par app.js et automatisations.js (pays, villes, recherche…) : ils suivent le compte, pas le navigateur. */
      try { localStorage.removeItem('wkcrm-filtres'); localStorage.removeItem('wkcrm-appelables'); } catch (e3) {}
      return avecDelai(idbSupprimerBase('wkcrm'), 8000).catch(function () {});
    });
  }
  /* Toutes les copies de ce compte (onglets ouverts, fermés, ou d'avant un rechargement), de la plus
     ancienne à la plus récente. */
  async function lireCaches() {
    var liste = [];
    try { Object.keys(localStorage).forEach(function (k) { if (!estCleDuCompte(k)) return; try { var j = JSON.parse(localStorage.getItem(k)); if (j) liste.push({ cle: k, j: j }); } catch (e) {} }); } catch (e0) {}
    try {
      var cles = await avecDelai(idbOp('readonly', function (st) { return st.getAllKeys(); }), 5000);
      for (var i = 0; i < (cles || []).length; i++) {
        var k = String(cles[i]); if (!estCleDuCompte(k)) continue;
        try {
          var u = await avecDelai(idbLire(k), 5000), j2 = u ? JSON.parse(u) : null; if (!j2) continue;
          cacheGros = true;
          var deja = -1; liste.forEach(function (x, n) { if (x.cle === k) deja = n; });
          if (deja < 0) liste.push({ cle: k, j: j2 });
          else if ((j2.quand || 0) > (liste[deja].j.quand || 0)) liste[deja].j = j2;
        } catch (e2) {}
      }
    } catch (e1) {}
    return liste.sort(function (a, b) { return (a.j.quand || 0) - (b.j.quand || 0); });
  }
  /* Après un envoi réussi : les copies reprises sont en ligne. On les efface, sauf si leur onglet
     (encore ouvert) les a réécrites depuis : elles contiennent alors du neuf, et lui appartiennent. */
  function oublierReprises() {
    var l = reprises; reprises = [];
    l.forEach(function (r) {
      if (r.cle === cleCache()) return;
      try { var t = localStorage.getItem(r.cle); if (t && sigCopie(JSON.parse(t)) === r.sig) localStorage.removeItem(r.cle); } catch (e) {}
      avecDelai(idbLire(r.cle), 5000).then(function (u) { if (u && sigCopie(JSON.parse(u)) === r.sig) return idbSupprimer(r.cle); }).catch(function () {});
    });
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
      if (reprises.length) oublierReprises();
      annoncerEnregistrement(revEnvoi);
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
          /* Conflits sans fin (onglet rouvert avec une vieille copie, après un redémarrage par exemple) :
             on arrête d'envoyer au lieu d'insister, et on demande de recharger. Le 11/12/2026, un onglet
             rouvert seul a réessayé pendant six heures et a saturé la base. Rien n'est perdu : la fusion
             est gardée dans la copie locale et repart au rechargement. */
          if (etat.conflits > 8) {
            clearTimeout(etat.timer); etat.timer = null; etat.bloque = true;
            statut('Non enregistré : ton CRM a changé ailleurs. Recharge la page.', true);
            if (window.toast) window.toast('Ton CRM a été modifié ailleurs (autre onglet ou appareil). Recharge la page pour reprendre : tes dernières modifications sont gardées sur cet appareil.');
            return;
          }
          if (etat.conflits > 3) { programmer(Math.min(30000, 1000 * etat.conflits)); return; }
          return envoyer();
        } catch (e2) { m = 'reseau'; }
      }
      /* Un refus de droits SANS session ouverte n'est pas une affaire de rôle : c'est la session qui est finie
         (après la migration d'équipe, une écriture anonyme répond 42501). */
      if (/42501|permission denied|row-level security|new row violates/.test(m)) { try { var gs = await sb.auth.getSession(); if (!gs || !gs.data || !gs.data.session) m += ' non_connecte'; } catch (e5) {} }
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
          if (!connue) { etat.attente = false; ecrireCache(); etat.envoi = false; location.reload(); return; }
          etat.donnees = connue; etat.rev++; if (window.Compte.surFusion) window.Compte.surFusion(connue);
        }
        etat.attente = false; ecrireCache();
        statut('Vidage du CRM bloqué : version en ligne rétablie', true);
        if (window.toast) window.toast('Sécurité : vider tout le CRM d’un coup est bloqué. La version en ligne est rétablie.');
      } else if (/refus_lecture|role_lecture/.test(m) || (!/non_connecte/.test(m) && (etat.roleEquipe ? etat.roleEquipe !== 'patron' : !!(etat.espaceId && etat.user && etat.espaceId !== etat.user.id)) && /42501|row-level security|new row violates|permission denied/.test(m))) {
        /* Un refus ne se lit comme une question de rôle que dans l'espace d'une équipe (rôle connu autre
           que patron, ou espace qui n'est pas le sien). Ailleurs, 42501 veut dire « plus de session ». */
        /* La base refuse l'écriture : dans cet espace, ce compte ne peut que lire. Réessayer
           répéterait le refus, et un message technique ferait croire à une panne de réseau. */
        etat.lectureSeule = true; clearTimeout(etat.timer); etat.timer = null;
        statut('Ton rôle ne permet pas de modifier ce CRM : rien n’a été enregistré', true);
        if (window.toast) window.toast('Ton rôle dans cet espace ne permet pas de modifier le CRM. Ce que tu vois à l’écran n’est pas enregistré. Demande au patron de l’espace de changer ton rôle, puis recharge la page.');
      } else if (SESSION_FINIE.test(m) && etat.essais >= 1) {
        /* Session expirée ou accès retiré : réessayer ne sert à rien. Selon les droits posés en base,
           une écriture sans session répond « JWT expired », « non_connecte » ou « permission denied »
           (42501) : sans rôle d'équipe connu, les trois veulent dire la même chose. */
        sessionFinie();
      } else {
        if (SESSION_FINIE.test(m)) { try { await sb.auth.refreshSession(); } catch (e4) {} }
        if (!etat.bloque) {   /* la bibliothèque a pu annoncer la fin de session pendant le renouvellement */
          etat.essais++;
          var delai = [2, 5, 15, 30, 60][Math.min(etat.essais - 1, 4)] * 1000;
          statut('Non enregistré (connexion) · nouvel essai dans ' + Math.round(delai / 1000) + ' s', true);
          etat.timer = setTimeout(envoyer, delai);
        }
      }
    }
    etat.envoi = false;
    if (etat.attente && !etat.timer && !etat.bloque && !etat.lectureSeule) programmer(400);
  }
  /* ---------- deux onglets ouverts sur le même compte ----------
     Un onglet qui vient d'enregistrer le dit aux autres onglets de ce navigateur (BroadcastChannel :
     rien ne sort de l'appareil, aucune donnée du CRM dans le message). L'onglet resté en retard affiche
     « Modifié dans un autre onglet » et propose de recharger, au lieu de garder sans prévenir une
     version dépassée. La fusion faite à l'enregistrement (envoyer, fusion3) ne change pas. */
  var canal = null, avis = null, avisVersion = 0, revOuverture = null;
  try { if (typeof BroadcastChannel === 'function') canal = new BroadcastChannel('wkcrm-onglets'); } catch (e) { canal = null; }
  function annoncerEnregistrement(revEnvoi) {
    if (avis && Number(etat.version) >= avisVersion) { avis.remove(); avis = null; }   /* cet onglet est à jour */
    /* Réécriture faite à l'ouverture, sans aucune saisie (mise en forme des réglages) : rien à signaler,
       sinon ouvrir un 2e onglet ferait croire au 1er qu'on a modifié le CRM. */
    if (revOuverture !== null && revEnvoi === revOuverture) return;
    if (!canal) return;
    try { canal.postMessage({ type: 'enregistre', espace: espace(), onglet: ONGLET, version: etat.version }); } catch (e) {}
  }
  function texteAvis() {
    return etat.attente
      ? 'Cet onglet a aussi des modifications pas encore en ligne : elles seront fusionnées avec l’autre version à l’enregistrement. Recharge pour tout voir à jour.'
      : 'Cet écran montre une version plus ancienne. Recharge pour voir la dernière.';
  }
  function avisAutreOnglet(version) {
    avisVersion = Math.max(avisVersion, version);
    if (!avis) {
      avis = document.createElement('div');
      avis.className = 'onglet-avis'; avis.setAttribute('role', 'alert');
      avis.innerHTML = '<p><b>Modifié dans un autre onglet.</b> <span data-oa-texte></span></p>' +
        '<div class="onglet-avis__act"><button type="button" class="btn btn--lime btn--petit" data-oa-recharger>Recharger</button>' +
        '<button type="button" class="onglet-avis__x" data-oa-fermer>Plus tard</button></div>';
      avis.addEventListener('click', function (e) {
        if (e.target.closest('[data-oa-recharger]')) location.reload();
        else if (e.target.closest('[data-oa-fermer]')) { avis.remove(); avis = null; }
      });
      document.body.appendChild(avis);
    }
    avis.querySelector('[data-oa-texte]').textContent = texteAvis();
  }
  if (canal) canal.onmessage = function (e) {
    var d = e.data, v = d && Number(d.version);
    if (!d || d.type !== 'enregistre' || d.onglet === ONGLET || !etat.pret || !etat.user || etat.sortie || etat.depart) return;
    if (d.espace !== espace() || !(v > Number(etat.version))) return;   /* autre espace, ou déjà vu */
    avisAutreOnglet(v);
  };
  var SESSION_FINIE = /JWT|jwt|401|PGRST30|not authenticated|non_connecte|acces_non_autorise|42501|permission denied|row-level security|new row violates/;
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
    /* Adresse du lien d'abonnement d'agenda (fonction Edge crm-ical). Le jeton n'est gardé nulle part ici. */
    urlAgenda: function (jeton) { return /^[A-Za-z0-9_-]{43}$/.test(String(jeton)) ? SB_URL + '/functions/v1/crm-ical?t=' + jeton : ''; },
    monRole: function () { return etat.roleEquipe; },
    surFusion: null,

    /* Bloque jusqu'à ce qu'un compte autorisé soit connecté. */
    exigerConnexion: function () {
      return new Promise(async function (resolve) {
        var fini = false;
        async function ok(user) { if (fini) return; if (await verifierAcces(user)) { fini = true; cacher(); resolve(user); } }
        sb.auth.onAuthStateChange(function (ev, session) {
          if (ev === 'PASSWORD_RECOVERY') { formNouveauMdp(etat.pret ? reconnecte : ok); return; }
          if (!etat.pret || etat.sortie || etat.depart) return;   /* avant l'ouverture du CRM, ok() s'en charge */
          var u = session && session.user;
          if ((ev === 'TOKEN_REFRESHED' || ev === 'SIGNED_IN') && u) {
            if (etat.user && u.id !== etat.user.id) { autreCompte(u.email); return; }
            if (etat.bloque) reprendre();
          } else if (ev === 'SIGNED_OUT' && !etat.bloque) sessionFinie();   /* fin de session annoncée par la bibliothèque */
        });
        if (/type=recovery/.test(location.hash)) { formNouveauMdp(ok); return; }
        var s = await sb.auth.getSession();
        if (s.data && s.data.session) { await ok(s.data.session.user); return; }
        /* Aucune session : on garde la copie de secours des modifications non envoyées (session expirée
           côté serveur). Elle est propre à ce compte, invisible des autres, et se réapplique à la reconnexion.
           Seule une déconnexion volontaire l'efface. */
        if (!local) { try { localStorage.removeItem(CLE_ANCIENNE); } catch (e) {} }
        var lienMort = /error_code=otp_expired|error=access_denied/.test(location.hash);
        if (BIENVENUE && !lienMort) formBienvenue(ok); else formConnexion(ok);
        if (lienMort) {
          message('Ce lien n’est plus valable : il a expiré ou a déjà servi. Redemande-le avec « Mot de passe oublié ».', true);
          try { history.replaceState(null, '', location.pathname + location.search); } catch (e5) {}
        }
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
          var caches = await lireCaches(), donnees = serveur, premiere = true;
          /* Modifications restées en attente (coupure, onglet fermé, session expirée, autre onglet) :
             on les réapplique toutes, de la plus ancienne à la plus récente. */
          reprises = [];
          caches.forEach(function (c) {
            var j = c.j; if (!j || !j.attente || !j.donnees) return;
            donnees = (premiere && j.version === etat.version) ? j.donnees : fusion3(j.base, j.donnees, donnees || {});
            premiere = false; reprises.push({ cle: c.cle, sig: sigCopie(j) });
          });
          if (reprises.length) { etat.donnees = donnees; etat.attente = true; }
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
      if (!etat.attente && JSON.stringify(donnees) !== etat.base) revOuverture = etat.rev;   /* seulement pour l'avis entre onglets */
      if (etat.attente || JSON.stringify(donnees) !== etat.base) { etat.donnees = donnees; etat.attente = true; ecrireCache(); programmer(300); }
      else statut('Enregistré en ligne');
      var nc = document.querySelector('.nav__compte'); if (nc) { nc.hidden = false; nc.querySelector('b').textContent = etat.user.email || '';
        if (!nc.querySelector('[data-mdp]')) { var bm = document.createElement('button'); bm.setAttribute('data-mdp', ''); bm.textContent = 'Changer mon mot de passe'; nc.insertBefore(bm, nc.querySelector('[data-deco]')); } }
    },

    /* Appelé à chaque modification. */
    enregistrer: function (donnees) {
      if (etat.chargement || !etat.pret) return;
      etat.donnees = donnees; etat.attente = true; etat.rev++; ecrireCache();
      /* Écriture déjà refusée pour ce rôle : rien ne partira, le statut ne doit pas dire le contraire. */
      if (etat.lectureSeule) { statut('Ton rôle ne permet pas de modifier ce CRM : rien n’a été enregistré', true); return; }
      if (etat.bloque) { statut(TXT_SESSION, true); return; }
      statut('Modifications en cours…');
      if (!etat.envoi && !etat.bloque) programmer(600);
    },
    envoyerMaintenant: function () { if (etat.attente) { clearTimeout(etat.timer); etat.timer = null; return envoyer(); } },

    deconnexion: async function (force) {
      if (etat.sortie) return;
      /* Session expirée avec des modifications en attente : se déconnecter les effacerait, alors que se
         reconnecter les envoie. On propose d'abord la reconnexion ; « Me déconnecter quand même » reste possible. */
      if (etat.bloque && etat.attente && !etat.depart && force !== true) { formReconnexion(true); return; }
      etat.sortie = true;   /* un seul départ à la fois (double clic) */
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

  document.addEventListener('click', function (e) { if (e.target.closest('[data-deco]')) window.Compte.deconnexion(); else if (e.target.closest('[data-mdp]')) changerMdp(); else if (e.target.closest('[data-reco]')) formReconnexion(false); });
  /* Passage en arrière-plan (mobile), fermeture : on envoie tout de suite. */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') window.Compte.envoyerMaintenant(); });
  window.addEventListener('pagehide', function () { window.Compte.envoyerMaintenant(); });
  window.addEventListener('beforeunload', function (e) { if (etat.attente && !etat.depart) { window.Compte.envoyerMaintenant(); e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('online', function () { if (etat.attente) { etat.essais = 0; window.Compte.envoyerMaintenant(); } });
  /* Protection contre l'affichage dans le cadre d'un autre site. */
  if (window.top !== window.self) { try { window.top.location = window.self.location; } catch (e) { document.documentElement.innerHTML = ''; } }
})();
