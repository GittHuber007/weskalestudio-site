/* CRM Weskale · module « Envoi par e-mail » (envois.js, chargé après app.js et après les six modules).
   Il ne rédige aucun message : il donne une sortie à ce que le CRM prépare déjà.
     · relances du moteur de règles  : tâches qui portent un message type (automatisations.js) ;
     · rappels de rendez-vous        : RdvPlus.aEnvoyer() (rdv-plus.js) ;
     · demandes d'avis               : Notifs.aDemander() (notifs.js) ;
     · bloc Messages de la fiche     : la fenêtre « Message type » d'app.js.

   Deux garanties traitées comme le cœur du module, pas comme un détail :
     1. JAMAIS DEUX FOIS. Chaque message a une clé stable (la tâche, ou le couple rendez-vous + délai, ou
        le contact pour un avis, ou l'empreinte du texte pour un envoi à la main). La clé entre dans
        D.envois AVANT l'appel au serveur et n'en sort jamais, quel que soit le résultat. Une clé déjà
        présente ne repart pas, ici ni côté base (index unique user_id + cle de migration-envois.sql).
        Aucun réessai automatique : un message dont on ne sait pas s'il est parti ne repart pas.
     2. JAMAIS À UN DÉSINSCRIT. Avant chaque envoi : c.desinscrit, estDesinscrit(c) (la liste
        D.desinscrits), c.alcool et raisonExclusion(c). Pas d'adresse, adresse mal formée : rien ne part.
        La base revérifie de son côté (crm_envoi_desinscrit).

   Rien ne part tout seul tant qu'un interrupteur n'est pas allumé dans Réglages ; ils sont tous éteints
   au départ. Quand on en allume un, seuls les messages qui deviennent dus APRÈS l'allumage partent seuls :
   l'arriéré reste à envoyer à la main (sinon allumer l'interrupteur enverrait cent messages d'un coup).

   Sans Compte.rpc / Compte.envoiMail (copie de test, version locale sans compte) : le module s'affiche,
   explique qu'aucun envoi n'est possible, et n'envoie rien.

   Globales d'app.js utilisées : D, esc, sauver, journal, route, toast, contact, nomContact, fmtDate,
   estDesinscrit, raisonExclusion, remplirModele, CRM.
   Données écrites par ce module, et elles seules :
     D.reglages.envois = { expediteur, nom, signature, sujets:{relance,rappel,avis},
                           auto:{relances,rappels,avis,depuis}, plafond }
     D.envois = [{ cle, type, contact, dest, sujet, modele, quand, etat, erreur }]  (1000 au plus)
   Il n'écrit ni sur une tâche, ni sur un contact : pour marquer un rappel envoyé il passe par
   RdvPlus.marquerEnvoye(), l'interface prévue pour ça. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const H = 36e5, JOUR_MS = 864e5;
  const INTERVALLE = 60e3;          /* un battement par minute, onglet visible seulement */
  const PAR_PASSE = 5;              /* 5 messages au plus par battement : pas de rafale */
  const RETARD_MAX = 3 * JOUR_MS;   /* un message dû depuis plus de 3 jours ne part plus tout seul */
  /* 100 par jour et par boîte par défaut : sous les limites des boîtes grand public (Gmail, Yahoo, OVH…),
     pour que le CRM ne fasse jamais bloquer la boîte du client. */
  const PLAFOND_DEFAUT = 100, PLAFOND_MAX = 200, PLAFOND_MIN = 1;
  const PLAFOND_DEST = 3;           /* 3 messages par destinataire et par 24 h */
  const MAX_REGISTRE = 1000, MAX_SIGNATURE = 400, MAX_SUJET = 200, MAX_TEXTE = 20000;
  const EMAIL_OK = /^[^@\s]{1,128}@[^@\s]{1,128}\.[A-Za-z]{2,24}$/;
  const CLE_OK = /^[A-Za-z0-9|_.:@+-]{1,160}$/;
  const TROU = /\{\w+\}|\{\{\w+\}\}|\[à compléter|\[to fill in/;   /* marqueur FR ou EN (langue de l'interface) */
  const TYPES = ['relance', 'rappel', 'avis', 'manuel'];
  const ETATS = ['en-cours', 'envoye', 'echec'];
  const NOM_TYPE = { relance: 'Relance', rappel: 'Rappel de rendez-vous', avis: 'Demande d’avis', manuel: 'Message' };
  const FEMININ = { relance: true, avis: true };      /* accord : « Relance envoyée », « Rappel de rendez-vous envoyé » */
  /* Objets livrés en deux langues : un objet enregistré identique à l'un d'eux suit la langue de l'interface. */
  const I18 = window.WKI18N || null;
  const SUJETS_LIVRES = { rappel: { fr: 'Votre rendez-vous', en: 'Your appointment' }, avis: { fr: 'Votre avis sur notre travail', en: 'Your feedback on our work' } };
  const sujetLivre = (v, k) => (I18 && I18.defaut ? I18.defaut(v, SUJETS_LIVRES[k], false) : v);
  const EN = !!(I18 && I18.langue === 'en');
  const SUJET_DEFAUT = { relance: '', rappel: SUJETS_LIVRES.rappel[EN ? 'en' : 'fr'], avis: SUJETS_LIVRES.avis[EN ? 'en' : 'fr'] };
  /* Ce que le serveur peut répondre, traduit pour l'utilisateur. */
  const RAISONS = {
    deja_envoye: 'déjà envoyé : ce message ne repart pas',
    desinscrit: 'contact désinscrit : rien n’a été envoyé',
    adresse_invalide: 'adresse e-mail refusée par le prestataire',
    expediteur_invalide: 'adresse d’expéditeur incomplète',
    expediteur_refuse: 'ce domaine d’expédition n’est pas autorisé',
    expediteur_non_verifie: 'le domaine d’envoi n’est pas encore vérifié chez le prestataire',
    plafond_atteint: 'plafond du jour atteint',
    plafond_destinataire: 'trop de messages à ce destinataire aujourd’hui',
    quota_fournisseur: 'quota du prestataire atteint : réessaie plus tard',
    panne_fournisseur: 'prestataire injoignable : rien ne repart tout seul',
    message_refuse: 'message refusé par le prestataire',
    cle_absente: 'l’envoi n’est pas encore configuré côté serveur',
    cle_refusee: 'accès refusé par le prestataire',
    base_indisponible: 'base indisponible : rien n’a été envoyé',
    non_autorise: 'compte non autorisé',
    hors_ligne: 'envoi impossible sans compte connecté',
    sujet_vide: 'objet du message vide',
    texte_vide: 'message vide',
    texte_incomplet: 'le message contient encore un passage à compléter',
    invalide: 'message mal formé',
    reseau: 'réseau indisponible : rien n’a été envoyé',
    /* envoi depuis la boîte du client (SMTP) */
    boite_absente: 'aucune boîte reliée : relie ta boîte dans Réglages',
    trop_rapproche: 'deux envois trop rapprochés : réessaie dans une minute',
    role_lecture: 'rôle lecture seule : aucun envoi',
    pas_son_contact: 'contact attribué à un autre membre',
    contact_supprime: 'contact introuvable en ligne : attends l’enregistrement puis réessaie',
    alcool: 'contact exclu (alcool)',
    adresse_changee: 'l’adresse de la fiche a changé : réessaie',
    auth_refusee: 'ta boîte refuse l’identification : vérifie le mot de passe d’application',
    mdp_application_requis: 'ta boîte exige un mot de passe d’application',
    smtp_desactive: 'l’envoi SMTP est désactivé pour cette boîte',
    connexion_impossible: 'serveur de ta boîte injoignable',
    tls_refuse: 'connexion sécurisée refusée par le serveur de ta boîte',
    starttls_absent: 'le serveur de ta boîte ne propose pas STARTTLS',
    serveur_refuse: 'le serveur de ta boîte a refusé la connexion',
    delai_depasse: 'le serveur de ta boîte ne répond pas',
    connexion_fermee: 'connexion coupée par le serveur de ta boîte',
    protocole: 'réponse incompréhensible du serveur de ta boîte',
    etat_inconnu: 'connexion coupée pendant l’envoi : vérifie dans « Envoyés » de ta boîte avant de renvoyer',
    adresse_refusee: 'adresse refusée par le serveur',
    refus_temporaire: 'refus temporaire du serveur : réessaie plus tard',
    refus_serveur: 'message refusé par le serveur de ta boîte',
    message_trop_gros: 'message trop long pour le serveur',
    secret_illisible: 'boîte à relier de nouveau (mot de passe illisible)',
    erreur: 'erreur du service d’envoi'
  };
  const raisonTexte = r => RAISONS[r] || String(r || 'raison inconnue');
  /* Raisons où l'on sait que RIEN n'est parti. Les autres laissent un doute : on ne renvoie pas. */
  const SANS_DOUTE = new Set(['desinscrit', 'adresse_invalide', 'expediteur_invalide', 'expediteur_refuse',
    'expediteur_non_verifie', 'plafond_atteint', 'plafond_destinataire', 'cle_absente', 'cle_refusee',
    'base_indisponible', 'non_autorise', 'hors_ligne', 'sujet_vide', 'texte_vide', 'texte_incomplet',
    'invalide', 'reseau', 'message_refuse', 'boite_absente', 'trop_rapproche', 'role_lecture', 'pas_son_contact',
    'contact_supprime', 'alcool', 'adresse_changee', 'auth_refusee', 'mdp_application_requis', 'smtp_desactive',
    'connexion_impossible', 'tls_refuse', 'starttls_absent', 'serveur_refuse', 'delai_depasse', 'connexion_fermee',
    'protocole', 'adresse_refusee', 'refus_temporaire', 'refus_serveur', 'message_trop_gros', 'secret_illisible']);

  const enVol = new Set();          /* clés en cours dans cet onglet : deux battements ne se croisent pas */
  let enCours = false, dernierEtat = null;

  /* ---------- 1. lecture et validation de nos propres données ----------
     nettoyerReglages() d'app.js laisse passer D.reglages.envois sans le valider, et nettoyer() laisse
     passer D.envois : on valide ici, à chaque lecture, sans jamais planter sur une donnée abîmée. */
  const objet = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const texte = (x, n) => (typeof x === 'string' ? x : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, n);
  const entete = (x, n) => texte(x, n).replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  const nb = (v, min, max, def) => { const x = Math.round(Number(v)); return v !== '' && v != null && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def; };
  const donnees = () => objet(typeof D !== 'undefined' ? D : null);
  const reglages = () => objet(donnees().reglages);

  function validerReglages(src) {
    const o = objet(src), a = objet(o.auto), s = objet(o.sujets);
    let exp = entete(o.expediteur, 160).toLowerCase();
    if (!EMAIL_OK.test(exp)) exp = '';
    const g = {
      expediteur: exp,
      nom: entete(o.nom, 80),
      signature: texte(o.signature, MAX_SIGNATURE).trim(),
      sujets: { relance: entete(s.relance, MAX_SUJET), rappel: sujetLivre(entete(s.rappel, MAX_SUJET), 'rappel'), avis: sujetLivre(entete(s.avis, MAX_SUJET), 'avis') },
      auto: { relances: a.relances === true, rappels: a.rappels === true, avis: a.avis === true, depuis: nb(a.depuis, 0, Date.now() + JOUR_MS, 0) },
      plafond: nb(o.plafond, PLAFOND_MIN, PLAFOND_MAX, PLAFOND_DEFAUT)
    };
    /* Sans adresse d'expéditeur valable, aucun interrupteur ne tient : rien ne peut partir. */
    if (!g.expediteur) { g.auto.relances = false; g.auto.rappels = false; g.auto.avis = false; }
    /* Un interrupteur allumé sans date d'allumage (donnée abîmée) : on prend maintenant, jamais 0.
       Dans le doute, on envoie moins, pas plus. */
    if ((g.auto.relances || g.auto.rappels || g.auto.avis) && !g.auto.depuis) g.auto.depuis = Date.now();
    return g;
  }
  /* Boîte reliée (boite-mail.js) : null si le module n'est pas chargé ; sinon son état connu.
     Les messages partent de LA boîte du compte connecté : l'expéditeur, le nom et le plafond viennent d'elle. */
  const boite = () => { try { return window.BoiteMail && typeof BoiteMail.etat === 'function' ? BoiteMail.etat() : null; } catch (e) { return null; } };
  function lire() {
    const g = validerReglages(reglages().envois), b = boite();
    if (!b) return g;
    g.boite = true;
    g.espacement = nb(b.espacement, 20, 3600, 60);
    if (!b.reliee) { g.expediteur = ''; return g; }
    g.expediteur = entete(b.adresse, 160).toLowerCase();
    if (b.nom) g.nom = entete(b.nom, 80);
    g.plafond = Math.min(g.plafond, nb(b.plafond, PLAFOND_MIN, PLAFOND_MAX, PLAFOND_DEFAUT));
    return g;
  }
  const actifs = g => g.auto.relances || g.auto.rappels || g.auto.avis;

  function validerRegistre(src) {
    const l = Array.isArray(src) ? src : [], vues = new Set(), out = [];
    for (const x of l) {
      const o = objet(x), cle = entete(o.cle, 160);
      if (!CLE_OK.test(cle) || vues.has(cle)) continue;
      vues.add(cle);
      out.push({
        cle, type: TYPES.includes(o.type) ? o.type : 'manuel',
        contact: entete(o.contact, 64), dest: entete(o.dest, 160).toLowerCase(),
        sujet: entete(o.sujet, MAX_SUJET), modele: entete(o.modele, 140),
        quand: nb(o.quand, 0, Date.now() + JOUR_MS, 0),
        etat: ETATS.includes(o.etat) ? o.etat : 'echec',
        erreur: entete(o.erreur, 80)
      });
    }
    return out.slice(-MAX_REGISTRE);
  }
  /* Appelé au chargement : les données sont remises en forme une fois pour toutes dans D. */
  function valider() {
    const d = donnees(); if (!d) return null;
    d.reglages = objet(d.reglages); d.reglages.envois = validerReglages(d.reglages.envois);
    d.envois = validerRegistre(d.envois);
    return d.reglages.envois;
  }

  /* ---------- 2. registre : la garantie « jamais deux fois » ---------- */
  const registre = () => { const d = donnees(); if (!Array.isArray(d.envois)) d.envois = []; return d.envois; };
  const clesFaites = () => new Set(registre().map(x => entete(objet(x).cle, 160)));
  const deja = cle => clesFaites().has(cle);
  const jourDe = t => new Date(t).toISOString().slice(0, 10);
  const compteJour = (maintenant) => { const j = jourDe(Number.isFinite(maintenant) ? maintenant : Date.now()); return registre().filter(x => jourDe(nb(objet(x).quand, 0, Date.now() + JOUR_MS, 0)) === j).length; };
  const compteDest = (dest, maintenant) => { const n = Number.isFinite(maintenant) ? maintenant : Date.now(); return registre().filter(x => objet(x).dest === dest && nb(objet(x).quand, 0, n + JOUR_MS, 0) > n - 24 * H).length; };
  function inscrire(ligne) {
    const r = registre(); r.push(ligne);
    if (r.length > MAX_REGISTRE) donnees().envois = r.slice(-MAX_REGISTRE);
    return ligne;
  }
  const ligneDe = cle => registre().find(x => objet(x).cle === cle) || null;

  /* Empreinte d'un texte : deux envois à la main du même texte au même contact sont le même message. */
  function empreinte(s) {
    s = String(s == null ? '' : s);
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < s.length; i++) {
      const k = s.charCodeAt(i);
      a = Math.imul(a ^ k, 16777619) >>> 0;
      b = Math.imul(b + k * (i + 1), 2654435761) >>> 0;
    }
    return ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8);
  }
  const cleTache = id => 'relance.' + entete(id, 80).replace(/[^A-Za-z0-9_.-]/g, '');
  const cleRappel = (id, quand, delai) => 'rappel.' + entete(id, 80).replace(/[^A-Za-z0-9_.-]/g, '') + '.' + entete(quand, 20).replace(/[^0-9T:-]/g, '') + '.' + nb(delai, 0, 999, 0) + 'h';
  const cleAvis = id => 'avis.' + entete(id, 80).replace(/[^A-Za-z0-9_.-]/g, '');
  const cleManuel = (id, sujet, corps) => 'manuel.' + entete(id, 80).replace(/[^A-Za-z0-9_.-]/g, '') + '.' + empreinte(sujet + '\n' + corps);

  /* ---------- 3. garde-fous destinataire ---------- */
  /* Rôle dans l'espace : la base fait foi (Compte.monRole), sinon le rôle déclaré dans l'équipe locale.
     Le serveur refait ce contrôle : ici, on évite seulement d'afficher un bouton qui serait refusé. */
  function roleEnvoi() {
    try { if (window.Compte && typeof Compte.monRole === 'function' && Compte.monRole()) return Compte.monRole(); } catch (e) {}
    try { if (window.Equipe && typeof Equipe.role === 'function') return Equipe.role(); } catch (e) {}
    return '';
  }
  function refus(c, dest) {
    if (!c || typeof c !== 'object') return 'contact introuvable';
    const role = roleEnvoi();
    if (role === 'lecture') return 'rôle lecture seule : aucun envoi';
    if (role === 'commercial' && window.Equipe && typeof Equipe.assigne === 'function' && typeof Equipe.monId === 'function') {
      try { if (Equipe.assigne(c) !== Equipe.monId()) return 'contact attribué à un autre membre'; } catch (e) {}
    }
    if (c.desinscrit === true) return 'contact désinscrit : ne plus contacter';
    if (typeof estDesinscrit === 'function') { try { if (estDesinscrit(c)) return 'contact dans la liste des désinscrits'; } catch (e) { return 'liste des désinscrits illisible : rien n’est envoyé'; } }
    if (c.alcool === true) return 'contact exclu (alcool)';
    if (typeof raisonExclusion === 'function') { try { const r = raisonExclusion(c); if (r) return String(r); } catch (e) {} }
    const d = entete(dest, 160).toLowerCase();
    if (!d) return 'aucune adresse e-mail sur la fiche';
    if (!EMAIL_OK.test(d)) return 'adresse e-mail mal formée';
    return '';
  }
  const adresseDe = c => entete(objet(c).email, 160).toLowerCase();

  /* ---------- 4. construction des messages ---------- */
  const enLigne = () => !!(window.Compte && Compte.user && typeof Compte.rpc === 'function' && typeof Compte.envoiMail === 'function');
  function avecSignature(corps, g) {
    const t = texte(corps, MAX_TEXTE).trim();
    if (!g.signature || t.indexOf(g.signature) >= 0) return t;
    return t + '\n\n' + g.signature;
  }
  const modeles = () => { const d = donnees(); return Array.isArray(d.modeles) ? d.modeles : []; };
  function modeleTexte(titre) {
    const m = modeles().find(x => objet(x).titre === titre);
    return m ? texte(objet(m).texte, MAX_TEXTE) : '';
  }

  /* Relances : tâches créées par le moteur de règles qui portent un message type. */
  function taches() {
    const d = donnees();
    return (Array.isArray(d.taches) ? d.taches : []).filter(t => objet(t).message !== undefined && !objet(t).fait);
  }
  function itemTache(t, g) {
    const o = objet(t), c = contact(o.contact);
    const dest = adresseDe(c);
    const brut = modeleTexte(o.message);
    const corps = brut && typeof remplirModele === 'function' ? remplirModele(brut, c) : brut;
    const pret = avecSignature(corps, g);
    return {
      cle: cleTache(o.id), type: 'relance', contact: objet(c).id || '', dest,
      sujet: g.sujets.relance || entete(o.message, MAX_SUJET) || entete(o.titre, MAX_SUJET),
      texte: pret, modele: entete(o.message, 140), du: nb(o.echeance, 0, Date.now() + 400 * JOUR_MS, 0),
      titre: entete(o.titre, 140), tache: entete(o.id, 80)
    };
  }

  /* Rappels de rendez-vous : rdv-plus.js dit déjà quoi envoyer et quand. */
  function rappels(maintenant) {
    if (!(window.RdvPlus && typeof RdvPlus.aEnvoyer === 'function')) return [];
    try { const l = RdvPlus.aEnvoyer(maintenant); return Array.isArray(l) ? l : []; } catch (e) { console.warn('Envois · rappels :', e); return []; }
  }
  function itemRappel(x, g) {
    const o = objet(x), c = contact(o.id), dest = adresseDe(c);
    const delai = nb(o.delai, 0, 999, 0);
    return {
      cle: cleRappel(o.id, objet(objet(c).rdv).quand, delai), type: 'rappel', contact: objet(c).id || '', dest,
      sujet: g.sujets.rappel || SUJET_DEFAUT.rappel, texte: avecSignature(o.message, g),
      modele: 'rappel ' + delai + ' h', du: nb(o.quand, 0, Date.now() + 400 * JOUR_MS, 0) - delai * H,
      titre: 'Rappel ' + delai + ' h avant', delai
    };
  }

  /* Demandes d'avis : notifs.js dit déjà à qui, et avec quel texte. */
  function avis() {
    if (!(window.Notifs && typeof Notifs.aDemander === 'function')) return [];
    try { const l = Notifs.aDemander(); return Array.isArray(l) ? l : []; } catch (e) { console.warn('Envois · avis :', e); return []; }
  }
  const lienAvis = () => { try { return window.Notifs && typeof Notifs.avis === 'function' ? entete(objet(Notifs.avis()).lien, 300) : ''; } catch (e) { return ''; } };
  function itemAvis(c, g) {
    const o = objet(c), dest = adresseDe(o);
    let corps = '';
    try { if (window.Notifs && typeof Notifs.message === 'function') corps = texte(Notifs.message(o.id, 'mail'), MAX_TEXTE); } catch (e) { corps = ''; }
    return {
      cle: cleAvis(o.id), type: 'avis', contact: entete(o.id, 64), dest,
      sujet: g.sujets.avis || SUJET_DEFAUT.avis, texte: avecSignature(corps, g),
      modele: 'avis', du: nb(o.maj, 0, Date.now() + JOUR_MS, 0), titre: 'Demande d’avis'
    };
  }

  /* Un envoi à la main : le texte que l'utilisateur a sous les yeux. */
  function itemManuel(c, sujet, corps) {
    const o = objet(c), s = entete(sujet, MAX_SUJET), t = avecSignature(corps, lire());
    return { cle: cleManuel(o.id, s, t), type: 'manuel', contact: entete(o.id, 64), dest: adresseDe(o), sujet: s, texte: t, modele: '', du: Date.now(), titre: s };
  }

  /* Un rappel plus LOINTAIN ne part jamais après un rappel plus PROCHE déjà envoyé pour le même
     rendez-vous. Sans ça, un rendez-vous pris 2 h à l'avance avec des délais de 24 h et 2 h enverrait
     deux messages d'affilée : rdv-plus.js propose le plus urgent, puis l'autre reste « restant ».
     L'ordre normal (24 h puis 2 h) passe, lui, sans gêne. Garde-fou de l'envoi automatique seulement :
     à la main, c'est l'utilisateur qui décide. */
  function rappelDepasse(it) {
    if (!it || it.type !== 'rappel') return false;
    const prefixe = String(it.cle).replace(/\.\d+h$/, '') + '.';
    return registre().some(x => {
      const c = String(objet(x).cle || '');
      if (c.indexOf(prefixe) !== 0) return false;
      const m = /\.(\d+)h$/.exec(c);
      return !!m && Number(m[1]) <= nb(it.delai, 0, 999, 0);
    });
  }

  /* Un message est-il envoyable tel quel ? (Le serveur refait tous ces contrôles.) */
  function pretAEnvoyer(it) {
    if (!it || !CLE_OK.test(String(it.cle || ''))) return 'invalide';
    if (!TYPES.includes(it.type)) return 'invalide';
    const r = refus(contact(it.contact), it.dest); if (r) return r;
    if (!entete(it.sujet, MAX_SUJET)) return 'objet du message vide';
    const t = texte(it.texte, MAX_TEXTE).trim();
    if (t.length < 10) return 'message vide ou trop court';
    if (TROU.test(t)) return 'le message contient encore un passage à compléter';
    if (it.type === 'avis' && !lienAvis()) return 'aucun lien d’avis dans les réglages';
    return '';
  }

  /* Ce qui doit partir tout seul, maintenant. Seuls les interrupteurs allumés comptent, et seuls les
     messages devenus dus après l'allumage : l'arriéré reste à la main. */
  function aFaire(maintenant) {
    const n = Number.isFinite(maintenant) ? maintenant : Date.now();
    const g = lire(), faites = clesFaites(), out = [];
    if (!g.expediteur) return out;
    const prendre = it => {
      if (!it || faites.has(it.cle) || enVol.has(it.cle) || rappelDepasse(it)) return;
      if (!(it.du >= g.auto.depuis)) return;                 /* dû avant l'allumage : à la main */
      if (!(it.du <= n && it.du > n - RETARD_MAX)) return;   /* pas encore dû, ou dû depuis trop longtemps */
      if (pretAEnvoyer(it)) return;
      faites.add(it.cle); out.push(it);
    };
    if (g.auto.relances) taches().forEach(t => prendre(itemTache(t, g)));
    if (g.auto.rappels) rappels(n).forEach(x => prendre(itemRappel(x, g)));
    if (g.auto.avis) avis().forEach(c => prendre(itemAvis(c, g)));
    return out.sort((a, b) => a.du - b.du);
  }

  /* ---------- 5. envoi ---------- */
  async function appeler(it, g) {
    let r;
    /* Le serveur relit la fiche en ligne avant d'envoyer : on pousse d'abord les modifications en attente. */
    try { if (typeof Compte.envoyerMaintenant === 'function') await Compte.envoyerMaintenant(); } catch (e) {}
    try {
      r = await Compte.envoiMail({
        cle: it.cle, type: it.type, contact: it.contact, destinataire: it.dest, expediteur: g.expediteur, nom: g.nom,
        sujet: entete(it.sujet, MAX_SUJET), texte: texte(it.texte, MAX_TEXTE).trim(),
        modele: entete(it.modele, 140), plafond: g.plafond, plafondDest: PLAFOND_DEST
      });
    } catch (e) { return { ok: false, erreur: 'reseau' }; }
    const d = objet(r).data;
    if (objet(d).ok === true) return { ok: true };
    if (objet(d).erreur) return { ok: false, erreur: entete(objet(d).erreur, 60) };
    const m = entete(objet(objet(r).error).message, 80);
    return { ok: false, erreur: /r[ée]seau|network|fetch|failed/i.test(m) ? 'reseau' : (m || 'panne_fournisseur') };
  }

  /* Envoie UN message. Renvoie { ok, erreur }. N'envoie jamais deux fois la même clé, jamais à un exclu. */
  async function envoyer(it) {
    const g = lire();
    const blocage = pretAEnvoyer(it);
    if (blocage) return { ok: false, erreur: blocage };
    if (!g.expediteur) return { ok: false, erreur: 'aucune adresse d’expéditeur dans les réglages' };
    if (deja(it.cle)) { const l = ligneDe(it.cle); return { ok: false, erreur: 'deja_envoye', etat: l && l.etat }; }
    if (enVol.has(it.cle)) return { ok: false, erreur: 'envoi déjà en cours' };
    const n = Date.now();
    if (compteJour(n) >= g.plafond) return { ok: false, erreur: 'plafond_atteint' };
    if (compteDest(it.dest, n) >= PLAFOND_DEST) return { ok: false, erreur: 'plafond_destinataire' };
    if (g.boite && trop(n, g)) return { ok: false, erreur: 'trop_rapproche' };
    if (!enLigne()) return { ok: false, erreur: 'hors_ligne' };

    /* La clé est posée AVANT l'appel : même si la page se ferme pendant l'envoi, rien ne repartira. */
    const ligne = inscrire({ cle: it.cle, type: it.type, contact: it.contact, dest: it.dest, sujet: entete(it.sujet, MAX_SUJET), modele: entete(it.modele, 140), quand: n, etat: 'en-cours', erreur: '' });
    enVol.add(it.cle);
    sauver();
    let r;
    try { r = await appeler(it, g); }
    finally { enVol.delete(it.cle); }
    ligne.etat = r.ok ? 'envoye' : 'echec';
    ligne.erreur = r.ok ? '' : entete(r.erreur, 80);
    const qui = nomContact ? nomContact(contact(it.contact)) : it.contact;
    const e_ = FEMININ[it.type] ? 'e' : '';
    /* sens : la Boîte affiche cette ligne comme un envoi (ou un échec), jamais comme un message reçu. */
    journal(it.contact, 'message', r.ok
      ? NOM_TYPE[it.type] + ' envoyé' + e_ + ' par e-mail à ' + it.dest + (it.modele ? ' · ' + it.modele : '')
      : NOM_TYPE[it.type] + ' NON envoyé' + e_ + ' à ' + it.dest + ' · ' + raisonTexte(r.erreur), true, { sens: 'sortant' });
    if (r.ok && it.type === 'rappel' && window.RdvPlus && typeof RdvPlus.marquerEnvoye === 'function') {
      try { RdvPlus.marquerEnvoye(it.contact, it.delai); } catch (e) { console.warn('Envois · marquerEnvoye :', e); }
    }
    const c = contact(it.contact); if (c) c.maj = Date.now();
    sauver();
    if (!r.ok) console.warn('Envois : ' + qui + ' · ' + raisonTexte(r.erreur));
    return r;
  }

  /* Espacement entre deux envois de la même boîte (le serveur le revérifie). */
  const dernierEnvoi = () => registre().reduce((m, x) => Math.max(m, nb(objet(x).quand, 0, Date.now() + JOUR_MS, 0)), 0);
  const trop = (n, g) => dernierEnvoi() > n - nb(g.espacement, 20, 3600, 60) * 1e3;

  /* ---------- 6. battement automatique ---------- */
  async function battement(maintenant) {
    if (enCours) return 0;
    const g = lire();
    if (!actifs(g) || !enLigne()) return 0;
    enCours = true;
    let n = 0;
    try {
      /* Boîte du client : un message par battement au plus, et seulement si l'espacement est passé. */
      const n0 = Number.isFinite(maintenant) ? maintenant : Date.now();
      const l = g.boite ? (trop(n0, g) ? [] : aFaire(maintenant).slice(0, 1)) : aFaire(maintenant).slice(0, PAR_PASSE);
      for (const it of l) { const r = await envoyer(it); if (r.ok) n++; }
      if (l.length) {
        sauver();
        const a = document.activeElement;
        if (n) toast(n + ' message' + (n > 1 ? 's' : '') + ' envoyé' + (n > 1 ? 's' : '') + ' par e-mail');
        if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) route();
      }
    } catch (e) { console.warn('Envois · battement :', e); }
    finally { enCours = false; }
    return n;
  }

  /* ---------- 7. interface : les boutons, là où un message est préparé ---------- */
  const bouton = (attr, id, lib, classe) => '<button type="button" class="btn btn--petit ' + (classe || '') + ' ev-btn" ' + attr + '="' + esc(id) + '">' + esc(lib) + '</button>';
  function etatCourt(ligne) {
    if (!ligne) return '';
    if (ligne.etat === 'envoye') return '<span class="tag tag--lime ev-etat">Envoyé ' + esc(fmtDate(ligne.quand)) + '</span>';
    if (ligne.etat === 'en-cours') return '<span class="tag ev-etat">Envoi en cours…</span>';
    return '<span class="tag tag--alerte ev-etat">Non envoyé · ' + esc(raisonTexte(ligne.erreur)) + '</span>';
  }
  /* Ce qu'on affiche à la place d'un bouton quand l'envoi n'est pas possible. */
  function empeche(it) {
    const g = lire();
    if (!g.expediteur) return 'Renseigne ton adresse d’expéditeur dans Réglages pour envoyer par e-mail.';
    if (!enLigne()) return 'Envoi par e-mail indisponible : il demande un compte connecté (cette copie n’en a pas).';
    const b = pretAEnvoyer(it);
    return b ? 'Pas d’envoi par e-mail : ' + raisonTexte(b) : '';
  }
  function zoneEnvoi(attr, id, lib, it, extra) {
    const l = ligneDe(it.cle);
    if (l) return etatCourt(l);
    const m = empeche(it);
    if (m) return '<span class="ev-note">' + esc(m) + '</span>';
    return bouton(attr, id, lib, 'btn--lime') + (extra || '');
  }

  /* 7a. relances : à côté du bouton « ✎ Message » des tâches (liste des tâches, fiche, panneau du jour). */
  function injecterTaches() {
    const g = lire(), m = new Map(taches().map(t => [objet(t).id, t]));
    if (!m.size) return;
    $$('[data-coche]').forEach(b => {
      const t = m.get(b.dataset.coche); if (!t) return;
      const parent = b.parentElement; if (!parent || $('.ev-relance', parent)) return;
      const it = itemTache(t, g);
      const html = '<span class="ev-relance">' + zoneEnvoi('data-ev-relance', objet(t).id, 'Envoyer par e-mail', it) + '</span>';
      const actions = parent.querySelector('.ligne__actions');
      if (actions) actions.insertAdjacentHTML('beforebegin', html); else parent.insertAdjacentHTML('beforeend', html);
    });
  }

  /* 7b. rappels de rendez-vous : dans chaque ligne de rappel de l'agenda et de la fiche. */
  function injecterRappels() {
    const g = lire();
    const parId = new Map(rappels().map(x => [objet(x).id, x]));
    $$('.rp-rappel').forEach(bloc => {
      if ($('.ev-rappel', bloc)) return;
      const actions = bloc.querySelector('.rp-rappel__a'); if (!actions) return;
      const champ = bloc.querySelector('[data-rp-msg]'); if (!champ) return;
      const id = champ.dataset.rpMsg, c = contact(id); if (!c) return;
      let it, attr = 'data-ev-rappel';
      if (bloc.classList.contains('rp-rappel--absence')) { it = itemManuel(c, (g.sujets.rappel || SUJET_DEFAUT.rappel), champ.value); attr = 'data-ev-texte'; }
      else { const x = parId.get(id); if (!x) return; it = itemRappel(x, g); }
      actions.insertAdjacentHTML('beforeend', '<span class="ev-rappel">' + zoneEnvoi(attr, id, 'Envoyer par e-mail', it) + '</span>');
    });
  }

  /* 7c. demandes d'avis : dans le bloc « Avis client » de la fiche. */
  function injecterAvis(id) {
    const c = contact(id); if (!c) return;
    const actions = $('.nf-avis__actions'); if (!actions || $('.ev-avis', actions)) return;
    const it = itemAvis(c, lire());
    actions.insertAdjacentHTML('beforeend', '<span class="ev-avis">' + zoneEnvoi('data-ev-avis', id, 'Envoyer la demande d’avis par e-mail', it) + '</span>');
  }

  /* 7d. bloc Messages de la fiche : la fenêtre « Message type » d'app.js, quel que soit le chemin
         qui l'ouvre (fiche, tâche, module). Un observateur suffit : pas de clic à intercepter. */
  function injecterModale() {
    const modale = $('#modale'); if (!modale) return;
    const champ = $('[data-msg-texte]', modale); if (!champ) return;
    const actions = $('.actions', modale); if (!actions || $('.ev-modale', actions)) return;
    const b = $('[data-msg-mail], [data-msg-copier]', actions);
    const id = b ? (b.dataset.msgMail || b.dataset.msgCopier) : '';
    const c = contact(id); if (!c) return;
    const sel = $('[data-msg-modele]', modale);
    const titre = sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '';
    const it = itemManuel(c, lire().sujets.relance || titre, champ.value);
    actions.insertAdjacentHTML('beforeend', '<span class="ev-modale">' + zoneEnvoi('data-ev-texte', id, 'Envoyer par e-mail', it) + '</span>');
  }
  function surveillerModale() {
    const m = $('#modale'); if (!m || !window.MutationObserver) return;
    new MutationObserver(() => { try { injecterModale(); } catch (e) {} }).observe(m, { childList: true, subtree: true });
  }

  /* 7e. fiche : rappel de ce qui est parti pour ce contact. */
  function injecterFiche(id) {
    const c = contact(id), vue = $('#vue');
    if (!c || !vue || $('.ev-fiche', vue)) return;
    const l = registre().filter(x => objet(x).contact === id).slice(-8).reverse();
    const g = lire();
    const corps = l.length
      ? '<div class="ev-liste">' + l.map(x => '<div class="ev-ligne"><span class="ev-ligne__t"><b>' + esc(NOM_TYPE[x.type] || x.type) + '</b><small>' + esc(x.sujet || '—') + ' · ' + esc(x.dest) + '</small></span>' + etatCourt(x) + '</div>').join('') + '</div>'
      : '<p class="vide">Aucun e-mail envoyé à ce contact par le CRM.</p>';
    const r = refus(c, adresseDe(c));
    const note = r ? '<p class="ev-note">' + esc('Aucun envoi possible : ' + r) + '</p>'
      : !g.expediteur ? '<p class="ev-note">Renseigne ton adresse d’expéditeur dans <a href="#/reglages">Réglages</a>.</p>'
      : !enLigne() ? '<p class="ev-note">Envoi indisponible : cette copie n’a pas de compte connecté.</p>' : '';
    vue.insertAdjacentHTML('beforeend', '<section class="bloc ev-fiche"><h2>E-mails envoyés</h2>' + note + corps + '</section>');
  }

  /* ---------- 8. Réglages : « Envoi automatique » ---------- */
  function blocReglages() {
    const g = lire(), n = compteJour();
    const inter = (k, lib, aide) => '<label class="ev-inter"><span class="ev-bascule"><input type="checkbox" data-ev-auto="' + k + '" ' + (g.auto[k] ? 'checked' : '') + ' aria-label="' + esc(lib) + '"><i></i></span><span class="ev-inter__t"><b>' + esc(lib) + '</b><small>' + esc(aide) + '</small></span></label>';
    const champ = (k, lib, val, extra) => '<label class="ev-champ"><span class="mono">' + esc(lib) + '</span><input class="champ" data-ev="' + k + '" value="' + esc(val) + '" ' + (extra || '') + '></label>';
    return '<section class="bloc ev-reg"><h2>Envoi automatique des e-mails</h2>' +
      '<p class="vide ev-note">Le CRM peut envoyer lui-même les messages qu’il prépare. ' +
      (enLigne() ? 'Chaque envoi laisse une trace et ne part qu’une fois.' : '<b>Indisponible dans cette copie : l’envoi demande un compte connecté. Les réglages s’enregistrent, rien ne partira.</b>') +
      '</p>' +
      '<div class="champs champs--2">' +
      (g.boite
        ? '<p class="ev-champ ev-note">' + (g.expediteur ? 'Expéditeur : <b>' + esc(g.expediteur) + '</b>, ta boîte reliée ci-dessus.' : 'Aucune boîte reliée : relie ta boîte ci-dessus, sinon rien ne part.') + '</p>'
        : champ('expediteur', 'Adresse d’expéditeur', g.expediteur, 'type="email" maxlength="160" placeholder="contact@tondomaine.com"')) +
      champ('nom', 'Nom affiché', g.nom, 'maxlength="80" placeholder="Weskale Studio"') +
      champ('sujetRelance', 'Objet des relances (vide = le nom du message type)', g.sujets.relance, 'maxlength="200"') +
      champ('sujetRappel', 'Objet des rappels de rendez-vous', g.sujets.rappel, 'maxlength="200" placeholder="' + esc(SUJET_DEFAUT.rappel) + '"') +
      champ('sujetAvis', 'Objet des demandes d’avis', g.sujets.avis, 'maxlength="200" placeholder="' + esc(SUJET_DEFAUT.avis) + '"') +
      (g.boite ? '' : champ('plafond', 'Plafond d’envois par jour (1 à ' + PLAFOND_MAX + ')', g.plafond, 'type="number" min="1" max="' + PLAFOND_MAX + '" step="1"')) +
      '</div>' +
      '<label class="ev-champ ev-champ--large"><span class="mono">Signature ajoutée à la fin de chaque message</span><textarea class="champ" rows="3" maxlength="' + MAX_SIGNATURE + '" data-ev="signature">' + esc(g.signature) + '</textarea></label>' +
      '<p class="mono ev-titre">Ce qui part tout seul</p>' +
      '<div class="ev-inters">' +
      inter('relances', 'Relances du moteur de règles', 'Les tâches qui portent un message type partent à leur échéance.') +
      inter('rappels', 'Rappels de rendez-vous', 'Aux délais réglés dans « RDV + », par e-mail quand le contact en a une.') +
      inter('avis', 'Demandes d’avis', 'Après la livraison, une seule fois par client, avec ton lien d’avis.') +
      '</div>' +
      '<p class="vide ev-note">Tout est éteint au départ. Quand tu allumes un interrupteur, seuls les messages qui deviennent dus ensuite partent seuls : ce qui attendait déjà reste à envoyer à la main. Un message dû depuis plus de ' + (RETARD_MAX / JOUR_MS) + ' jours ne part jamais tout seul. Jamais plus de ' + PLAFOND_DEST + ' e-mails au même destinataire en 24 h, et jamais à un contact désinscrit.</p>' +
      '<div class="actions ev-reg__a"><button type="button" class="btn btn--lime" data-ev-ok>Enregistrer</button>' +
      '<span class="tag ev-compteur" data-ev-compteur>' + n + ' / ' + g.plafond + ' envois aujourd’hui</span></div>' +
      '</section>';
  }
  function blocHistorique() {
    const l = registre().slice(-50).reverse();
    const lignes = l.map(x => '<tr><td>' + esc(fmtDate(x.quand)) + '</td><td>' + esc(NOM_TYPE[x.type] || x.type) + '</td><td>' + esc(x.dest) + '</td><td>' + esc(x.sujet || '—') + '</td><td>' + etatCourt(x) + '</td></tr>').join('');
    return '<section class="bloc ev-hist"><h2>Historique des envois <span class="tag">' + registre().length + '</span></h2>' +
      (l.length
        ? '<div class="ev-table"><table class="table"><thead><tr><th>Quand</th><th>Type</th><th>Destinataire</th><th>Objet</th><th>État</th></tr></thead><tbody>' + lignes + '</tbody></table></div>'
        : '<p class="vide">Aucun envoi pour l’instant.</p>') +
      '<p class="vide ev-note" data-ev-serveur>' + (enLigne() ? 'Vérification côté serveur…' : 'Trace locale seulement : sans compte connecté, le serveur n’est pas interrogé.') + '</p></section>';
  }
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.ev-reg', vue)) return;
    /* L'envoi automatique n'est pas dans l'offre et n'est pas déployé : sans le service d'envoi,
       on n'affiche pas de réglages qui laisseraient croire que des messages partent seuls. */
    if (!enLigne()) return;
    vue.insertAdjacentHTML('beforeend', blocReglages() + blocHistorique());
    if (enLigne()) comparerServeur();
  }
  /* L'historique local est une copie : le serveur reste la référence. On le dit, chiffres en main. */
  async function comparerServeur() {
    const z = $('[data-ev-serveur]'); if (!z) return;
    try {
      const r = await Compte.rpc('crm_envois_etat', {});
      if (objet(r).error || !objet(r).data) { z.textContent = 'État du serveur indisponible pour l’instant.'; return; }
      const d = objet(objet(r).data);
      dernierEtat = d;
      z.textContent = 'Serveur : ' + nb(d.n, 0, 1e6, 0) + ' / ' + nb(d.plafond, 1, 1e6, PLAFOND_MAX) + ' envois aujourd’hui · ' +
        nb(d.enCours, 0, 1e6, 0) + ' en cours · ' + nb(d.echecs, 0, 1e6, 0) + ' échec(s) sur 7 jours.';
    } catch (e) { z.textContent = 'État du serveur indisponible pour l’instant.'; }
  }

  function enregistrerReglages() {
    const sec = $('.ev-reg'); if (!sec) return;
    const v = k => { const x = $('[data-ev="' + k + '"]', sec); return x ? x.value : ''; };
    const avant = lire();
    /* Avec une boîte reliée, l'expéditeur est celui de la boîte, pas un champ libre. */
    const exp = avant.boite ? avant.expediteur : entete(v('expediteur'), 160).toLowerCase();
    if (exp && !EMAIL_OK.test(exp)) { toast('Adresse d’expéditeur invalide : il faut une adresse complète (contact@tondomaine.com)'); return; }
    const auto = {};
    $$('[data-ev-auto]', sec).forEach(x => { auto[x.dataset.evAuto] = x.checked === true; });
    const neuf = {
      expediteur: exp, nom: entete(v('nom'), 80), signature: texte(v('signature'), MAX_SIGNATURE).trim(),
      sujets: { relance: entete(v('sujetRelance'), MAX_SUJET), rappel: entete(v('sujetRappel'), MAX_SUJET), avis: entete(v('sujetAvis'), MAX_SUJET) },
      auto: { relances: auto.relances === true, rappels: auto.rappels === true, avis: auto.avis === true, depuis: avant.auto.depuis },
      plafond: avant.boite ? validerReglages(reglages().envois).plafond : nb(v('plafond'), PLAFOND_MIN, PLAFOND_MAX, PLAFOND_DEFAUT)
    };
    /* Un interrupteur qui s'allume repart de maintenant : l'arriéré ne s'envoie jamais d'un coup. */
    const allume = ['relances', 'rappels', 'avis'].some(k => neuf.auto[k] && !avant.auto[k]);
    if (allume || !neuf.auto.depuis) neuf.auto.depuis = Date.now();
    const g = validerReglages(neuf);
    /* Ce que l'enregistrement a changé de lui-même, dit en clair. */
    const demandes = ['relances', 'rappels', 'avis'].some(k => auto[k] === true), notes = [];
    if (demandes && !actifs(g)) notes.push(avant.boite ? 'envoi automatique laissé éteint : relie d’abord ta boîte' : 'envoi automatique laissé éteint : il faut d’abord une adresse d’expéditeur');
    const plafondTape = avant.boite ? NaN : Number(String(v('plafond')).trim() === '' ? NaN : v('plafond'));
    if (Number.isFinite(plafondTape) && plafondTape > PLAFOND_MAX) notes.push('plafond ramené à ' + g.plafond + ' envois par jour (le maximum)');
    else if (Number.isFinite(plafondTape) && plafondTape < PLAFOND_MIN) notes.push('plafond ramené à ' + g.plafond + ' envoi par jour (le minimum)');
    const d = donnees(); d.reglages = objet(d.reglages); d.reglages.envois = g;
    journal('', 'note', 'Envoi automatique par e-mail : relances ' + (g.auto.relances ? 'oui' : 'non') +
      ' · rappels ' + (g.auto.rappels ? 'oui' : 'non') + ' · avis ' + (g.auto.avis ? 'oui' : 'non') +
      ' · plafond ' + g.plafond + '/jour' + (g.expediteur ? ' · expéditeur ' + g.expediteur : ' · aucun expéditeur'), true);
    sauver();
    toast((actifs(g) ? 'Enregistré · envoi automatique actif' + (enLigne() ? '' : ' (mais rien ne partira : pas de compte connecté)') : 'Enregistré · aucun envoi automatique') + (notes.length ? ' · ' + notes.join(' · ') : ''));
    route();
  }

  /* ---------- 9. gestes ---------- */
  async function surClic(ds, cible) {
    const g = lire();
    let it = null;
    if (ds.evRelance) { const t = taches().find(x => objet(x).id === ds.evRelance); if (!t) { toast('Tâche introuvable'); return; } it = itemTache(t, g); }
    else if (ds.evRappel) { const x = rappels().find(y => objet(y).id === ds.evRappel); if (!x) { toast('Ce rappel n’est plus à envoyer'); return; } it = itemRappel(x, g); }
    else if (ds.evAvis) { const c = contact(ds.evAvis); if (!c) { toast('Contact introuvable'); return; } it = itemAvis(c, g); }
    else if (ds.evTexte) {
      const c = contact(ds.evTexte); if (!c) { toast('Contact introuvable'); return; }
      const bloc = cible.closest('.rp-rappel') || cible.closest('#modale') || document;
      const champ = bloc.querySelector('[data-msg-texte]') || bloc.querySelector('[data-rp-msg]');
      if (!champ) { toast('Message introuvable'); return; }
      const sel = bloc.querySelector('[data-msg-modele]');
      const titre = sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : (g.sujets.rappel || SUJET_DEFAUT.rappel);
      it = itemManuel(c, g.sujets.relance || titre, champ.value);
    }
    if (!it) return;
    const b = pretAEnvoyer(it);
    if (b) { toast('Rien n’est envoyé : ' + raisonTexte(b)); return; }
    if (!enLigne()) { toast('Envoi par e-mail indisponible : il demande un compte connecté'); return; }
    if (deja(it.cle)) { toast('Ce message est déjà parti : il ne repart pas'); route(); return; }
    const libelle = cible.textContent;
    cible.disabled = true; cible.textContent = 'Envoi…';
    const r = await envoyer(it);
    toast(r.ok ? 'E-mail envoyé à ' + it.dest : 'Non envoyé : ' + raisonTexte(r.erreur) + (SANS_DOUTE.has(r.erreur) ? '' : ' · état inconnu, vérifie chez le prestataire avant de renvoyer'));
    /* La fenêtre « Message type » n'est pas reconstruite par route() : on y remet l'état à la main. */
    if (cible.isConnected) {
      const zone = cible.parentElement;
      const l = ligneDe(it.cle);
      if (zone && l) zone.innerHTML = etatCourt(l);
      else { cible.disabled = false; cible.textContent = libelle; }
    }
    route();
  }
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-ev-relance],[data-ev-rappel],[data-ev-avis],[data-ev-texte],[data-ev-ok]');
    if (!t || typeof D === 'undefined' || !D) return;
    if (t.dataset.evOk !== undefined) { enregistrerReglages(); return; }
    surClic(t.dataset, t).catch(e => { console.warn('Envois · clic :', e); toast('Envoi impossible'); });
  });

  /* ---------- 10. branchement ---------- */
  CRM.on('chargement', () => {
    valider();
    surveillerModale();
    setTimeout(() => { battement(); }, 1500);
  });
  CRM.on('rendu', x => {
    if (typeof D === 'undefined' || !D) return;
    const vue = objet(x).vue;
    try {
      injecterTaches();
      injecterRappels();
      if (vue === 'contact') { injecterAvis(objet(x).param); injecterFiche(objet(x).param); }
      else if (vue === 'reglages') injecterReglages();
      injecterModale();
    } catch (e) { console.warn('Envois · rendu :', e); }
  });
  setInterval(() => { if (document.visibilityState === 'visible') battement(); }, INTERVALLE);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') battement(); });

  /* Accès pour les tests et les autres modules (lecture, calcul, et l'envoi que l'utilisateur déclenche). */
  window.Envois = {
    reglages: lire, valider, validerReglages, registre, aFaire, envoyer, refus, pretAEnvoyer, battement,
    itemTache, itemRappel, itemAvis, itemManuel, taches, rappels, avis, enLigne, deja, ligneDe, rappelDepasse,
    compteJour, compteDest, empreinte, raisonTexte, roleEnvoi,
    PLAFOND_DEFAUT, PLAFOND_MAX, PLAFOND_DEST, PAR_PASSE, RETARD_MAX
  };
})();
