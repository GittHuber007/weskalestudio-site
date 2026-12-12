/* CRM Weskale · module « Envoi par e-mail : ta boîte » (boite-mail.js, chargé APRÈS envois.js).
   Décision de Mehdi (09/12/2026) : les messages partent de la propre boîte du client (Gmail, OVH, Ionos…),
   reliée en SMTP avec un mot de passe d'application. Aucun service d'envoi partagé.

   Ce que fait ce module :
     1. Réglages › « Ta boîte d'envoi » : relier sa boîte (préréglages par fournisseur, aide pas à pas, lien
        officiel), la tester (un e-mail à soi-même), la déconnecter ; plafond par jour, espacement, et l'accord
        « relancer même si la vérification des réponses (IMAP) est impossible » (éteint par défaut).
     2. « Relances automatiques depuis ta boîte » (éteint par défaut) : quand une série « Relance 1 sur 2 »
        démarre, la relance 1 est programmée à J+2 et la relance 2 à J+4 sur le serveur, qui les envoie même
        CRM fermé. Allumer ne rattrape pas les séries déjà commencées (même règle qu'envois.js).
     3. La file : programmé, envoyé, annulé (et pourquoi), en erreur ; annuler une relance programmée.
        L'état revient dans le journal du contact ; une réponse trouvée dans la boîte (IMAP) marque le
        contact « À répondre » dans la Boîte du CRM.
     4. Les désinscriptions faites par le lien des e-mails reviennent dans la liste des désinscrits.

   LE MOT DE PASSE : lu dans le champ au moment du clic, envoyé UNE fois à la fonction Edge, et le champ est
   vidé avant même la réponse. Il n'est jamais mis dans D, ni dans le localStorage, ni dans une variable
   qui survit à l'appel. Le serveur ne le renvoie jamais.

   Sans Compte.boiteMail (copie de test sans compte, ou migration pas appliquée) : rien ne s'affiche, rien
   n'est appelé. Globales d'app.js utilisées : D, esc, sauver, journal, route, toast, contact, nomContact,
   fmtDate, remplirModele, peutContacter, familleAuto, normaliserCle, CRM.
   Écrit seulement : D.reglages.envoiBoite = { relances, depuis, modele1, modele2, sujet }, et, en reflet de
   ce que dit le serveur : journal(), t.fait des tâches « relance1/relance2 » de la série (via CRM.auto),
   c.aRepondre, c.desinscrit et D.desinscrits. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const JOUR = 864e5, H = 36e5;
  const SYNCHRO = 5 * 60e3;
  const EMAIL_OK = /^[^@\s"<>()[\]\\,;:]{1,128}@[A-Za-z0-9.-]{1,128}\.[A-Za-z]{2,24}$/;
  const HOTE_OK = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
  const TROU = /\{\w+\}|\{\{\w+\}\}|\[à compléter|\[to fill in/;   /* marqueur FR ou EN (langue de l'interface) */
  const objet = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const txt = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

  /* ---------- 1. préréglages ----------
     Serveurs tirés de la documentation publique de chaque fournisseur. Le bouton « Relier » les vérifie
     (identification réelle) AVANT d'enregistrer quoi que ce soit : un réglage faux ne passe pas.
     Port 465 partout : Supabase interdit en sortie les ports 25 et 587. */
  const PRE = {
    gmail: { nom: 'Gmail', domaines: ['gmail.com', 'googlemail.com'], smtp: ['smtp.gmail.com', 465, 'ssl'], imap: ['imap.gmail.com', 993],
      lien: 'https://myaccount.google.com/apppasswords', lienTexte: 'Mots de passe des applications (Google)',
      etapes: ['Active la validation en deux étapes de ton compte Google : sans elle, Google ne propose pas de mot de passe d’application.',
        'Ouvre la page « Mots de passe des applications » (lien ci-dessous).', 'Donne-lui un nom, par exemple « CRM », puis « Créer ».',
        'Copie les 16 lettres affichées dans le champ « Mot de passe d’application ». Google ne les remontrera plus.'] },
    workspace: { nom: 'Google Workspace (ton domaine chez Google)', domaines: [], smtp: ['smtp.gmail.com', 465, 'ssl'], imap: ['imap.gmail.com', 993],
      lien: 'https://myaccount.google.com/apppasswords', lienTexte: 'Mots de passe des applications (Google)',
      etapes: ['Même démarche que Gmail : validation en deux étapes, puis « Mots de passe des applications ».',
        'Si la page dit que l’option n’est pas disponible, l’administrateur de ton domaine l’a désactivée : demande-lui de l’autoriser.'] },
    yahoo: { nom: 'Yahoo', domaines: ['yahoo.com', 'yahoo.fr', 'ymail.com'], smtp: ['smtp.mail.yahoo.com', 465, 'ssl'], imap: ['imap.mail.yahoo.com', 993],
      lien: 'https://login.yahoo.com/myaccount/security/', lienTexte: 'Sécurité du compte (Yahoo)',
      etapes: ['Ouvre la page « Sécurité du compte » (lien ci-dessous).', 'Choisis « Générer un mot de passe d’application », nomme-le « CRM ».', 'Copie le mot de passe affiché ici.'] },
    ovh: { nom: 'OVHcloud (MX Plan)', domaines: [], smtp: ['ssl0.ovh.net', 465, 'ssl'], imap: ['ssl0.ovh.net', 993],
      lien: 'https://www.ovh.com/manager/', lienTexte: 'Espace client OVHcloud',
      etapes: ['OVH ne propose pas de mot de passe d’application : c’est le mot de passe de la boîte e-mail elle-même (pas celui du compte OVH).',
        'Pour le changer : espace client OVHcloud › Web Cloud › E-mails › ta boîte › « Changer le mot de passe ».',
        'Offres Email Pro ou Exchange : leur serveur d’envoi n’écoute que sur le port 587, que notre serveur ne peut pas joindre. Elles ne peuvent pas être reliées.'] },
    ionos: { nom: 'IONOS', domaines: [], smtp: ['smtp.ionos.fr', 465, 'ssl'], imap: ['imap.ionos.fr', 993],
      lien: 'https://my.ionos.fr/', lienTexte: 'Espace client IONOS',
      etapes: ['IONOS ne propose pas de mot de passe d’application : c’est le mot de passe de la boîte e-mail.', 'Pour le changer : espace client IONOS › E-mail › ta boîte › Mot de passe.'] },
    orange: { nom: 'Orange', domaines: ['orange.fr', 'wanadoo.fr'], smtp: ['smtp.orange.fr', 465, 'ssl'], imap: ['imap.orange.fr', 993],
      lien: 'https://espace-client.orange.fr/', lienTexte: 'Espace client Orange',
      etapes: ['Utilise le mot de passe de ta messagerie Orange.', 'Si l’identification échoue, vérifie dans l’espace client Orange que l’accès depuis un logiciel de messagerie est autorisé.'] },
    free: { nom: 'Free', domaines: ['free.fr'], smtp: ['smtp.free.fr', 465, 'ssl'], imap: ['imap.free.fr', 993],
      lien: 'https://subscribe.free.fr/login/', lienTexte: 'Espace abonné Free',
      etapes: ['Utilise le mot de passe de ta boîte Free.', 'Si l’identification échoue, vérifie dans l’espace abonné que l’envoi depuis un logiciel de messagerie est activé.'] },
    sfr: { nom: 'SFR', domaines: ['sfr.fr', 'neuf.fr'], smtp: ['smtp.sfr.fr', 465, 'ssl'], imap: ['imap.sfr.fr', 993],
      lien: 'https://www.sfr.fr/mon-espace-client/', lienTexte: 'Espace client SFR',
      etapes: ['Utilise le mot de passe de ta messagerie SFR.'] },
    outlook: { nom: 'Outlook.com, Hotmail, Live', domaines: ['outlook.com', 'outlook.fr', 'hotmail.com', 'hotmail.fr', 'live.com', 'live.fr', 'msn.com'],
      bloque: 'Une boîte Outlook.com ou Hotmail ne peut pas être reliée aujourd’hui. Microsoft a coupé l’identification par mot de passe (même d’application) en SMTP pour ces comptes, et son serveur d’envoi n’écoute que sur le port 587, que notre serveur ne peut pas joindre. Utilise une autre adresse pour l’envoi (Gmail, OVH, IONOS…).' },
    m365: { nom: 'Microsoft 365 (ton domaine chez Microsoft)', domaines: [],
      bloque: 'Une boîte Microsoft 365 ne peut pas être reliée aujourd’hui. Son envoi SMTP passe uniquement par le port 587 (smtp.office365.com), que notre serveur ne peut pas joindre, et il est souvent désactivé par l’administrateur de l’entreprise (« SMTP AUTH désactivé »). Ce n’est pas une erreur de ta part : il faudra un raccordement Microsoft dédié, qui n’existe pas encore.' },
    icloud: { nom: 'iCloud', domaines: ['icloud.com', 'me.com', 'mac.com'],
      bloque: 'Une boîte iCloud ne peut pas être reliée aujourd’hui : Apple n’indique que le port 587 pour l’envoi, que notre serveur ne peut pas joindre. Utilise une autre adresse pour l’envoi.' },
    autre: { nom: 'Autre fournisseur', domaines: [], smtp: ['', 465, 'ssl'], imap: ['', 993],
      etapes: ['Cherche « serveur SMTP » dans l’aide de ton fournisseur : il faut le nom du serveur et un port en SSL/TLS (465 en général).',
        'Les ports 25 et 587 ne peuvent pas être utilisés : notre serveur ne peut pas les joindre.', 'Mot de passe : un mot de passe d’application si ton fournisseur en propose, sinon celui de la boîte.'] }
  };
  const ORDRE = ['gmail', 'workspace', 'yahoo', 'ovh', 'ionos', 'orange', 'free', 'sfr', 'outlook', 'm365', 'icloud', 'autre'];
  function prereglagePour(adresse) {
    const d = String(adresse || '').toLowerCase().split('@')[1] || '';
    return ORDRE.find(k => PRE[k].domaines.includes(d)) || '';
  }

  /* ---------- 2. état (en mémoire seulement : rien de la boîte n'est écrit dans D) ---------- */
  const ST = { etat: null, file: [], fileLue: false, four: '', confirmer: false, notes: new Map(), tentes: new Set(), synchroEnCours: false, derniereSynchro: 0 };
  const actif = () => !!(window.Compte && Compte.user && typeof Compte.boiteMail === 'function' && typeof Compte.rpc === 'function');
  const role = () => { try { return window.Compte && typeof Compte.monRole === 'function' ? (Compte.monRole() || (ST.etat && ST.etat.role) || '') : ''; } catch (e) { return ''; } };
  const lecture = () => role() === 'lecture';
  /* Lu par envois.js : null = module inactif ; sinon ce qui est connu de la boîte (jamais de secret). */
  function etatPublic() {
    if (!actif()) return null;
    const e = objet(ST.etat);
    return e.reliee === true
      ? { reliee: true, adresse: txt(e.adresse, 160), nom: txt(e.nom, 80), plafond: Number(e.plafond) || 100, espacement: Number(e.espacement) || 60 }
      : { reliee: false, espacement: 60 };
  }

  function config() {
    const d = typeof D !== 'undefined' && D ? D : null;
    const o = objet(d && objet(d.reglages).envoiBoite);
    const c = { relances: o.relances === true, depuis: Number.isFinite(Number(o.depuis)) ? Math.max(0, Math.round(Number(o.depuis))) : 0,
      modele1: txt(o.modele1, 140), modele2: txt(o.modele2, 140), sujet: txt(o.sujet, 200) };
    if (c.relances && !c.depuis) c.depuis = Date.now();   /* dans le doute, on programme moins, pas plus */
    return c;
  }

  async function rpc(nom, args) {
    try { const r = await Compte.rpc(nom, args || {}); return objet(r).error ? { ok: false, erreur: txt(objet(objet(r).error).message, 60) } : { ok: true, data: objet(r).data }; }
    catch (e) { return { ok: false, erreur: 'reseau' }; }
  }
  async function lireEtat() {
    const r = await rpc('crm_boite_etat');
    if (r.ok && r.data && typeof r.data === 'object') ST.etat = r.data;
    return r.ok;
  }
  async function lireFile() {
    const r = await rpc('crm_envois_file', { p_limite: 300 });
    if (r.ok && Array.isArray(r.data)) { ST.file = r.data.filter(x => x && typeof x === 'object'); ST.fileLue = true; }
    return r.ok;
  }

  /* ---------- 3. textes ---------- */
  const RAISONS = {
    reponse: 'le contact a répondu (message trouvé dans ta boîte)', etape_changee: 'le contact a changé d’étape',
    contact_supprime: 'contact supprimé', desinscrit: 'contact désinscrit', alcool: 'contact exclu (alcool)',
    adresse_changee: 'l’adresse de la fiche a changé', utilisateur: 'annulée à la main', boite_deconnectee: 'boîte déconnectée',
    trop_tard: 'due depuis plus de 3 jours : pas envoyée', imap_impossible: 'vérification des réponses impossible (IMAP) : pas envoyée sans ton accord',
    imap_absent: 'aucune vérification des réponses (IMAP) configurée : pas envoyée sans ton accord', etat_inconnu: 'coupure pendant l’envoi : vérifie dans « Envoyés » avant de renvoyer',
    pas_son_contact: 'contact attribué à un autre membre', role_lecture: 'rôle lecture seule', boite_absente: 'aucune boîte reliée',
    deja_envoye: 'déjà envoyée', erreur_serveur: 'erreur du service d’envoi', non_autorise: 'compte non autorisé',
    port_bloque: 'les ports 25 et 587 ne sont pas joignables depuis notre serveur : prends le port 465 (SSL/TLS)',
    serveur_invalide: 'nom de serveur invalide', port_invalide: 'port invalide', securite_invalide: 'sécurité à choisir',
    identifiant_invalide: 'identifiant invalide', mdp_invalide: 'mot de passe d’application manquant', adresse_invalide: 'adresse invalide',
    serveur_imap_invalide: 'serveur IMAP invalide', port_imap_invalide: 'port IMAP invalide', cle_absente: 'service d’envoi pas encore configuré',
    route_non_autorisee: 'action refusée', session_absente: 'session expirée : reconnecte-toi', http_404: 'service d’envoi pas encore déployé'
  };
  const raison = r => RAISONS[r] || (window.Envois && typeof Envois.raisonTexte === 'function' ? Envois.raisonTexte(r) : String(r || ''));
  const ETATS = { programme: ['Programmée', ''], 'en-cours': ['En cours', ''], envoye: ['Envoyée', 'tag--lime'], annule: ['Annulée', ''], erreur: ['Erreur', 'tag--alerte'] };

  /* ---------- 4. Réglages : ta boîte ---------- */
  const champ = (k, lib, val, extra) => '<label class="bm-champ"><span class="mono">' + esc(lib) + '</span><input class="champ" data-bm="' + k + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '></label>';
  function aide(k) {
    const p = PRE[k]; if (!p) return '';
    if (p.bloque) return '<div class="bm-aide bm-aide--bloque" role="alert"><b>' + esc(p.nom) + '</b><p>' + esc(p.bloque) + '</p></div>';
    return '<div class="bm-aide"><b>' + esc(p.nom) + ' : créer le mot de passe</b><ol>' + (p.etapes || []).map(e => '<li>' + esc(e) + '</li>').join('') + '</ol>' +
      (p.lien ? '<a class="btn btn--petit" href="' + esc(p.lien) + '" target="_blank" rel="noopener noreferrer">' + esc(p.lienTexte || 'Ouvrir') + ' ↗</a>' : '') + '</div>';
  }
  function formulaire() {
    const k = ST.four || 'gmail', p = PRE[k] || PRE.autre, s = p.smtp || ['', 465, 'ssl'], i = p.imap || ['', 993];
    const bloque = !!p.bloque;
    return '<div class="bm-form" data-bm-form>' +
      '<div class="champs champs--2">' +
      champ('adresse', 'Ton adresse e-mail', '', 'type="email" maxlength="160" autocomplete="email" placeholder="toi@gmail.com"') +
      '<label class="bm-champ"><span class="mono">Fournisseur</span><select class="champ" data-bm="four">' + ORDRE.map(x => '<option value="' + x + '"' + (x === k ? ' selected' : '') + '>' + esc(PRE[x].nom) + '</option>').join('') + '</select></label>' +
      '</div>' + aide(k) +
      (bloque ? '' :
        '<div class="champs champs--2">' +
        champ('nom', 'Nom affiché', '', 'maxlength="80" placeholder="Ton entreprise"') +
        champ('identifiant', 'Identifiant (souvent ton adresse)', '', 'maxlength="200" autocomplete="username"') +
        champ('smtpHote', 'Serveur d’envoi (SMTP)', s[0], 'maxlength="253" autocapitalize="off" spellcheck="false"') +
        champ('smtpPort', 'Port', s[1], 'type="number" min="1" max="65535" inputmode="numeric"') +
        '<label class="bm-champ"><span class="mono">Sécurité</span><select class="champ" data-bm="securite"><option value="ssl"' + (s[2] === 'ssl' ? ' selected' : '') + '>SSL/TLS (port 465)</option><option value="starttls"' + (s[2] === 'starttls' ? ' selected' : '') + '>STARTTLS</option></select></label>' +
        '<label class="bm-champ"><span class="mono">Mot de passe d’application</span><input class="champ" data-bm="motDePasse" type="password" maxlength="200" autocomplete="new-password" spellcheck="false"></label>' +
        champ('imapHote', 'Serveur de réception (IMAP), pour voir les réponses', i[0], 'maxlength="253" autocapitalize="off" spellcheck="false"') +
        champ('imapPort', 'Port IMAP', i[1], 'type="number" min="1" max="65535" inputmode="numeric"') +
        '</div>' +
        '<p class="ev-note">Le mot de passe part une seule fois, chiffré en transit, vers notre serveur, qui vérifie l’identification puis le garde chiffré. Il ne revient jamais dans le CRM. Les ports 25 et 587 ne sont pas joignables depuis notre serveur : SSL/TLS sur 465.</p>' +
        '<div class="actions bm-a"><button type="button" class="btn btn--lime" data-bm-relier>Relier ma boîte</button></div>') +
      '</div>';
  }
  function vueReliee(e) {
    const imap = e.imapEtat === 'ok' ? '<span class="tag tag--lime">Réponses vérifiées (IMAP)</span>'
      : e.imapEtat === 'impossible' ? '<span class="tag tag--alerte">IMAP impossible' + (e.imapRaison ? ' · ' + esc(raison(String(e.imapRaison).replace(/^imap_/, ''))) : '') + '</span>'
      : '<span class="tag tag--alerte">IMAP non configuré</span>';
    const sansImap = !!e.sansImap;
    return '<div class="bm-reliee">' +
      '<div class="bm-ligne"><span class="bm-ligne__t"><b>' + esc(e.adresse) + '</b><small>' + esc((e.nom ? e.nom + ' · ' : '') + e.smtpHote + ':' + e.smtpPort + ' · ' + (e.securite === 'starttls' ? 'STARTTLS' : 'SSL/TLS')) + '</small></span><span class="tag tag--lime">Reliée</span></div>' +
      '<div class="bm-etats">' + imap + '<span class="tag">' + (Number(e.envoisJour) || 0) + ' / ' + (Number(e.plafond) || 100) + ' envois aujourd’hui</span>' +
      (e.testeLe ? '<span class="tag">Testée le ' + esc(fmtDate(Date.parse(e.testeLe))) + '</span>' : '<span class="tag">Pas encore testée</span>') +
      (e.derniereErreur ? '<span class="tag tag--alerte">Dernière erreur : ' + esc(raison(e.derniereErreur)) + '</span>' : '') + '</div>' +
      (e.imapEtat !== 'ok' ? '<p class="ev-note bm-alerte">' + (sansImap
        ? 'La vérification des réponses n’est pas possible et tu as accepté de relancer quand même : un contact qui t’a répondu peut recevoir une relance.'
        : 'Le CRM ne peut pas vérifier si un contact t’a répondu : <b>aucune relance automatique ne partira</b> tant que l’IMAP ne marche pas, sauf si tu coches l’accord ci-dessous.') + '</p>' : '') +
      '<div class="champs champs--2">' +
      champ('plafond', 'Plafond d’envois par jour (1 à 200)', Number(e.plafond) || 100, 'type="number" min="1" max="200" step="1" inputmode="numeric"') +
      champ('espacement', 'Secondes au moins entre deux envois (20 à 3600)', Number(e.espacement) || 60, 'type="number" min="20" max="3600" step="1" inputmode="numeric"') +
      '</div>' +
      '<label class="bm-case"><input type="checkbox" data-bm="sansImap"' + (sansImap ? ' checked' : '') + '> <span>J’accepte que les relances partent même quand le CRM ne peut pas vérifier les réponses dans ma boîte (IMAP).</span></label>' +
      '<div class="actions bm-a"><button type="button" class="btn btn--lime" data-bm-regler>Enregistrer</button>' +
      '<button type="button" class="btn" data-bm-tester>Tester (un e-mail à moi-même)</button>' +
      (ST.confirmer ? '<button type="button" class="btn btn--danger" data-bm-deco-ok>Confirmer : déconnecter et annuler mes relances programmées</button><button type="button" class="btn" data-bm-deco-non>Garder</button>'
        : '<button type="button" class="btn" data-bm-deco>Déconnecter</button>') + '</div>' +
      '</div>';
  }
  function blocRelances() {
    const c = config(), e = objet(ST.etat);
    const ms = (Array.isArray(D.modeles) ? D.modeles : []).map(m => txt(objet(m).titre, 140)).filter(Boolean);
    const sel = (k, val) => '<select class="champ" data-bm-cfg="' + k + '"' + (lecture() ? ' disabled' : '') + '><option value="">— choisir un message type —</option>' + ms.map(t => '<option' + (t === val ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>';
    const manque = c.relances && (!c.modele1 || !c.modele2) ? '<p class="ev-note bm-alerte">Choisis le message type de chaque relance : sans lui, rien n’est programmé.</p>' : '';
    return '<div class="bm-relances"><p class="mono ev-titre">Relances automatiques depuis ta boîte</p>' +
      '<label class="ev-inter"><span class="ev-bascule"><input type="checkbox" data-bm-cfg="relances"' + (c.relances ? ' checked' : '') + (lecture() || e.reliee !== true ? ' disabled' : '') + ' aria-label="Relances automatiques"><i></i></span>' +
      '<span class="ev-inter__t"><b>Envoyer la série « Relance 1 sur 2 » toute seule</b><small>Relance 1 à J+2, relance 2 à J+4, depuis ta boîte, même CRM fermé. Avant chaque envoi, le serveur relit la fiche (supprimée, désinscrite, alcool, étape changée : annulée) et cherche dans ta boîte une réponse du contact (trouvée : annulée, et le contact passe « À répondre »).</small></span></label>' +
      '<div class="champs champs--2">' +
      '<label class="bm-champ"><span class="mono">Message type de la relance 1</span>' + sel('modele1', c.modele1) + '</label>' +
      '<label class="bm-champ"><span class="mono">Message type de la relance 2</span>' + sel('modele2', c.modele2) + '</label>' +
      '<label class="bm-champ"><span class="mono">Objet (vide = le nom du message type)</span><input class="champ" data-bm-cfg="sujet" maxlength="200" value="' + esc(c.sujet) + '"' + (lecture() ? ' disabled' : '') + '></label>' +
      '</div>' + manque +
      '<p class="ev-note">Éteint au départ. Allumer ne rattrape pas les séries déjà commencées : seules celles qui démarrent ensuite sont programmées. Le pied de chaque message contient le lien « Ne plus recevoir de messages ».</p>' +
      (lecture() ? '' : '<div class="actions bm-a"><button type="button" class="btn btn--lime" data-bm-cfg-ok>Enregistrer les relances</button></div>') +
      '</div>';
  }
  function blocBoite() {
    const e = objet(ST.etat);
    let corps;
    if (lecture()) corps = '<p class="vide ev-note">Rôle lecture seule : pas de boîte à relier, aucun envoi depuis ce compte.</p>';
    else if (!ST.etat) corps = '<p class="vide ev-note">Lecture de l’état de ta boîte…</p>';
    else corps = e.reliee === true ? vueReliee(e) : '<p class="vide ev-note">Les e-mails du CRM partent de <b>ta propre boîte</b> : ils arrivent comme un message écrit par toi, et ils apparaissent dans tes « Envoyés ». Chaque membre de l’équipe relie la sienne.</p>' + formulaire();
    return '<section class="bloc bm-reg" aria-live="polite"><h2>Ta boîte d’envoi</h2>' + corps + (lecture() || !ST.etat ? '' : blocRelances()) + '</section>';
  }
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.bm-reg', vue) || !actif()) return;
    const ev = $('.ev-reg', vue);
    if (ev) ev.insertAdjacentHTML('beforebegin', blocBoite()); else vue.insertAdjacentHTML('beforeend', blocBoite());
    vue.insertAdjacentHTML('beforeend', blocFile('Relances par e-mail', ST.file));
  }
  function rafraichir() {
    const s = $('.bm-reg'); if (s) s.outerHTML = blocBoite();
    document.querySelectorAll('.bm-file').forEach(f => { const id = f.dataset.bmContact || ''; f.outerHTML = blocFile(f.dataset.bmTitre || 'Relances par e-mail', id ? ST.file.filter(x => x.contact === id) : ST.file, id); });
  }

  /* ---------- 5. la file ---------- */
  function peutAnnuler(x) { return !lecture() && (x.mien === true || role() === 'patron' || role() === ''); }
  function blocFile(titre, liste, idContact) {
    const l = (liste || []).slice(0, 100);
    const lignes = l.map(x => {
      const c = contact(x.contact), [lib, cls] = ETATS[x.etat] || [x.etat, ''];
      const quand = Date.parse(x.quand);
      return '<div class="ev-ligne bm-fl"><span class="ev-ligne__t"><b>' + esc((c ? nomContact(c) : x.destinataire) + ' · relance ' + (Number(x.rang) || 1) + ' sur 2') + '</b>' +
        '<small>' + esc((Number.isFinite(quand) ? fmtDate(quand) + ' ' + new Date(quand).toTimeString().slice(0, 5) : '') + ' · ' + x.destinataire + (x.boite ? ' · depuis ' + x.boite : '')) + '</small>' +
        (x.raison ? '<small class="bm-raison">' + esc(raison(x.raison)) + '</small>' : '') + '</span>' +
        '<span class="bm-fl__a"><span class="tag ' + cls + '">' + esc(lib) + '</span>' +
        (x.etat === 'programme' && peutAnnuler(x) ? '<button type="button" class="btn btn--petit" data-bm-annuler="' + esc(x.id) + '">Annuler</button>' : '') + '</span></div>';
    }).join('');
    const notes = idContact ? (ST.notes.get(idContact) ? '<p class="ev-note bm-alerte">' + esc(ST.notes.get(idContact)) + '</p>' : '') : '';
    return '<section class="bloc bm-file"' + (idContact ? ' data-bm-contact="' + esc(idContact) + '"' : '') + ' data-bm-titre="' + esc(titre) + '"><h2>' + esc(titre) + ' <span class="tag">' + l.length + '</span></h2>' + notes +
      (l.length ? '<div class="ev-liste">' + lignes + '</div>' : '<p class="vide">' + (ST.fileLue ? 'Aucune relance programmée.' : 'Lecture de la file…') + '</p>') + '</section>';
  }
  function injecterAutomatisations() {
    const vue = $('#vue'); if (!vue || $('.bm-file', vue) || !actif()) return;
    vue.insertAdjacentHTML('beforeend', blocFile('Relances par e-mail', ST.file));
  }
  function injecterFiche(id) {
    const vue = $('#vue'); if (!vue || $('.bm-file', vue) || !actif() || !contact(id)) return;
    const l = ST.file.filter(x => x.contact === id);
    if (!l.length && !ST.notes.get(id)) return;
    vue.insertAdjacentHTML('beforeend', blocFile('Relances programmées par e-mail', l, id));
  }

  /* ---------- 6. programmer les séries (relance 1 à J+2, relance 2 à J+4) ---------- */
  const famille = t => typeof familleAuto === 'function' ? familleAuto(objet(t).auto) : String(objet(t).auto || '').split('-')[0];
  const cleSerie = (c, t, rang) => ('serie.' + String(c.id) + '.' + String(t.id) + '.' + rang).replace(/[^A-Za-z0-9|_.:@+-]/g, '');
  function estAMoi(c) {
    try {
      if (!window.Equipe || typeof Equipe.assigne !== 'function') return true;
      const a = Equipe.assigne(c), moi = Equipe.monId();
      return role() === 'commercial' ? !!a && a === moi : (!a || a === moi);
    } catch (e) { return true; }
  }
  function texteDe(titre, c) {
    const m = (Array.isArray(D.modeles) ? D.modeles : []).find(x => objet(x).titre === titre);
    if (!m) return '';
    let t = typeof remplirModele === 'function' ? remplirModele(String(objet(m).texte || ''), c) : String(objet(m).texte || '');
    const sig = window.Envois && typeof Envois.reglages === 'function' ? txt(Envois.reglages().signature, 400) : '';
    t = t.trim();
    if (sig && t.indexOf(sig) < 0) t += '\n\n' + sig;
    return t;
  }
  async function programmer() {
    const cfg = config(), e = objet(ST.etat);
    if (!cfg.relances || e.reliee !== true || lecture() || !ST.fileLue) return 0;
    const deja = new Set(ST.file.map(x => x.cle));
    let n = 0;
    const taches = (Array.isArray(D.taches) ? D.taches : []).filter(t => t && !t.fait && famille(t) === 'relance1' && Number(t.cree) >= cfg.depuis);
    for (const t of taches.slice(0, 20)) {
      const c = contact(t.contact);
      if (!c || !estAMoi(c) || (typeof peutContacter === 'function' && !peutContacter(c))) continue;
      const k1 = cleSerie(c, t, 1), k2 = cleSerie(c, t, 2);
      if (deja.has(k1) || ST.tentes.has(k1)) continue;
      ST.tentes.add(k1);
      const dest = txt(c.email, 160).toLowerCase();
      if (!EMAIL_OK.test(dest)) { ST.notes.set(c.id, 'Relances par e-mail non programmées : aucune adresse e-mail valable sur la fiche.'); continue; }
      if (!cfg.modele1 || !cfg.modele2) continue;
      const t1 = texteDe(cfg.modele1, c), t2 = texteDe(cfg.modele2, c);
      if (!t1 || !t2 || TROU.test(t1) || TROU.test(t2)) { ST.notes.set(c.id, 'Relances par e-mail non programmées : le message type contient encore un passage à compléter, ou n’existe plus.'); continue; }
      const q1 = Number(t.echeance) || Date.now() + 2 * JOUR, q2 = q1 + 2 * JOUR;
      const commun = { p_contact: c.id, p_destinataire: dest, p_etape: String(c.etape || ''), p_depuis: new Date(Number(t.cree) || Date.now()).toISOString() };
      const r1 = await rpc('crm_envoi_programmer', { ...commun, p_sujet: cfg.sujet || cfg.modele1, p_texte: t1, p_quand: new Date(Math.max(q1, Date.now() + 60e3)).toISOString(), p_rang: 1, p_cle: k1 });
      const d1 = objet(r1.data);
      if (!r1.ok || d1.ok !== true) { ST.notes.set(c.id, 'Relances par e-mail non programmées : ' + raison(d1.erreur || r1.erreur)); continue; }
      const r2 = await rpc('crm_envoi_programmer', { ...commun, p_sujet: cfg.sujet || cfg.modele2, p_texte: t2, p_quand: new Date(Math.max(q2, Date.now() + 2 * JOUR)).toISOString(), p_rang: 2, p_cle: k2 });
      const d2 = objet(r2.data);
      journal(c.id, 'tache', 'Relance 1 (J+2) ' + (d2.ok === true ? 'et relance 2 (J+4) programmées' : 'programmée (relance 2 refusée : ' + raison(d2.erreur || r2.erreur) + ')') + ' par e-mail depuis ' + txt(e.adresse, 160), true);
      ST.notes.delete(c.id);
      n++;
    }
    return n;
  }

  /* ---------- 7. reflet de ce que dit le serveur, et annulations ---------- */
  const marque = x => 'bm:' + x.id + ':' + x.etat;
  const dejaReflete = k => (Array.isArray(D.evenements) ? D.evenements : []).some(e => e && e.bmFile === k);
  const tacheDe = x => { const m = /^serie\.[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.\d$/.exec(String(x.cle || '')); return m ? (D.taches || []).find(t => t && t.id === m[1]) : null; };
  function refleter() {
    if (lecture()) return 0;
    let n = 0;
    for (const x of ST.file) {
      if (!['envoye', 'annule', 'erreur'].includes(x.etat)) continue;
      const k = marque(x); if (dejaReflete(k)) continue;
      const c = contact(x.contact); if (!c) continue;
      const rang = Number(x.rang) === 2 ? 2 : 1;
      if (x.etat === 'envoye') {
        journal(c.id, 'message', 'Relance ' + rang + ' sur 2 envoyée par e-mail à ' + x.destinataire + (x.boite ? ' depuis ' + x.boite : ''), true, { sens: 'sortant', bmFile: k });
        /* La tâche de la série est faite : la suite (relance 2, puis « Perdu ? ») se planifie comme à la main. */
        const t = rang === 1 ? tacheDe(x) : (D.taches || []).find(y => y && y.contact === c.id && !y.fait && famille(y) === 'relance2');
        if (t && !t.fait) {
          t.fait = true;
          try { if (CRM.auto && typeof CRM.auto.relanceFaite === 'function') CRM.auto.relanceFaite(c, t); } catch (e) {}
        }
      } else if (x.etat === 'annule' && x.raison === 'reponse') {
        c.aRepondre = true;
        journal(c.id, 'message', 'Réponse reçue de ' + x.destinataire + ' (vue dans ta boîte) : relances par e-mail annulées', true, { sens: 'entrant', bmFile: k });
        try { if (CRM.auto && typeof CRM.auto.fermerRelances === 'function') CRM.auto.fermerRelances(c, 'a répondu par e-mail'); } catch (e) {}
      } else {
        journal(c.id, 'note', 'Relance ' + rang + ' sur 2 par e-mail ' + (x.etat === 'annule' ? 'annulée' : 'NON envoyée') + ' : ' + raison(x.raison), true, { bmFile: k });
      }
      c.maj = Date.now();
      n++;
    }
    return n;
  }
  /* Une relance programmée n'a plus lieu d'être quand sa tâche a été faite à la main ou fermée
     (appel où le contact décroche, série arrêtée) : on l'annule sur le serveur. */
  async function reconcilier() {
    if (lecture()) return 0;
    let n = 0;
    for (const x of ST.file.filter(y => y.etat === 'programme' && peutAnnuler(y))) {
      const t = tacheDe(x);
      const ouverte1 = !!t && !t.fait;
      const ouverte2 = (D.taches || []).some(y => y && y.contact === x.contact && !y.fait && famille(y) === 'relance2');
      const garder = Number(x.rang) === 2 ? (ouverte1 || ouverte2) : ouverte1;
      if (garder) continue;
      const r = await rpc('crm_envoi_annuler', { p_id: x.id });
      if (r.ok && objet(r.data).ok === true) { x.etat = 'annule'; x.raison = 'utilisateur'; n++; }
    }
    return n;
  }
  /* Désinscriptions faites par le lien des e-mails : elles entrent dans la liste du CRM. */
  async function recupererDesinscriptions() {
    if (lecture()) return 0;
    const r = await rpc('crm_desinscriptions_a_recuperer');
    if (!r.ok || !Array.isArray(r.data) || !r.data.length) return 0;
    const emails = r.data.map(x => txt(objet(x).email, 260).toLowerCase()).filter(x => EMAIL_OK.test(x));
    if (!Array.isArray(D.desinscrits)) D.desinscrits = [];
    const deja = new Set(D.desinscrits.map(x => String(x).toLowerCase()));
    emails.forEach(m => {
      const k = typeof normaliserCle === 'function' ? normaliserCle(m) || m : m;
      if (!deja.has(k)) { D.desinscrits.push(k); deja.add(k); }
      (D.contacts || []).forEach(c => {
        if (c && txt(c.email, 160).toLowerCase() === m && c.desinscrit !== true) {
          c.desinscrit = true; c.maj = Date.now();
          journal(c.id, 'note', 'Désinscrit par le lien « Ne plus recevoir de messages » d’un e-mail : ne plus contacter.', true);
        }
      });
    });
    sauver();
    await rpc('crm_desinscriptions_marquer', { p_emails: emails });
    return emails.length;
  }

  async function synchroniser(force) {
    if (!actif() || ST.synchroEnCours || typeof D === 'undefined' || !D) return;
    if (!force && Date.now() - ST.derniereSynchro < 30e3) return;
    ST.synchroEnCours = true; ST.derniereSynchro = Date.now();
    let change = 0;
    try {
      await lireEtat();
      await lireFile();
      change += refleter();
      change += await recupererDesinscriptions();
      change += await reconcilier();
      const p = await programmer();
      if (p) { change += p; await lireFile(); }
      if (change) sauver();
    } catch (e) { console.warn('Boîte d’envoi · synchro :', e); }
    finally { ST.synchroEnCours = false; }
    const a = document.activeElement;
    if (change && (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) route(); else rafraichir();
  }

  /* ---------- 8. gestes ---------- */
  const val = (k, r) => { const x = $('[data-bm="' + k + '"]', r); return x ? (x.type === 'checkbox' ? x.checked : x.value) : ''; };
  async function relier(bouton) {
    const f = bouton.closest('[data-bm-form]'); if (!f) return;
    const champMdp = $('[data-bm="motDePasse"]', f);
    const corps = {
      adresse: txt(val('adresse', f), 160).toLowerCase(), nom: txt(val('nom', f), 80), identifiant: txt(val('identifiant', f), 200) || txt(val('adresse', f), 160).toLowerCase(),
      smtpHote: txt(val('smtpHote', f), 253).toLowerCase(), smtpPort: Number(val('smtpPort', f)), securite: val('securite', f),
      imapHote: txt(val('imapHote', f), 253).toLowerCase(), imapPort: Number(val('imapPort', f)) || 993
    };
    const p = PRE[ST.four]; if (p && p.bloque) { toast('Cette boîte ne peut pas être reliée : lis l’explication ci-dessus'); return; }
    const erreur = !EMAIL_OK.test(corps.adresse) ? 'Adresse e-mail invalide'
      : !HOTE_OK.test(corps.smtpHote) ? 'Serveur d’envoi invalide'
      : [25, 587].includes(corps.smtpPort) ? 'Les ports 25 et 587 ne sont pas joignables depuis notre serveur : prends 465 (SSL/TLS)'
      : !(corps.smtpPort > 0 && corps.smtpPort < 65536) ? 'Port invalide'
      : corps.imapHote && !HOTE_OK.test(corps.imapHote) ? 'Serveur IMAP invalide'
      : !champMdp || !champMdp.value ? 'Colle le mot de passe d’application' : '';
    if (erreur) { toast(erreur); return; }
    /* Le mot de passe est pris dans le champ et le champ est vidé AVANT l'appel : il ne reste nulle part. */
    corps.motDePasse = champMdp.value; champMdp.value = '';
    bouton.disabled = true; bouton.textContent = 'Vérification auprès de ta boîte…';
    let r;
    try { r = await Compte.boiteMail('relier', corps); } catch (e) { r = { data: null, error: { message: 'reseau' } }; }
    corps.motDePasse = '';
    const d = objet(objet(r).data);
    if (d.ok === true) {
      journal('', 'note', 'Boîte d’envoi reliée : ' + corps.adresse + (d.imap === 'ok' ? ' (réponses vérifiées par IMAP)' : ' (IMAP ' + (d.imap === 'impossible' ? 'impossible' : 'non configuré') + ')'), true);
      sauver();
      toast(d.imap === 'ok' ? 'Boîte reliée · réponses vérifiées' : 'Boîte reliée · la vérification des réponses (IMAP) ne marche pas');
      await lireEtat(); route();
    } else {
      toast('Boîte non reliée : ' + raison(d.erreur || objet(objet(r).error).message));
      bouton.disabled = false; bouton.textContent = 'Relier ma boîte';
    }
  }
  async function tester(bouton) {
    bouton.disabled = true; bouton.textContent = 'Envoi du test…';
    let r; try { r = await Compte.boiteMail('tester', {}); } catch (e) { r = { error: { message: 'reseau' } }; }
    const d = objet(objet(r).data);
    toast(d.ok === true ? 'Test envoyé : regarde ta boîte de réception' : 'Test non envoyé : ' + raison(d.erreur || objet(objet(r).error).message));
    await lireEtat(); rafraichir();
  }
  async function deconnecter() {
    let r; try { r = await Compte.boiteMail('deconnecter', {}); } catch (e) { r = { error: { message: 'reseau' } }; }
    ST.confirmer = false;
    if (objet(objet(r).data).ok === true) {
      journal('', 'note', 'Boîte d’envoi déconnectée : ses relances programmées sont annulées', true); sauver();
      toast('Boîte déconnectée'); await lireEtat(); await lireFile(); route();
    } else { toast('Déconnexion impossible : ' + raison(objet(objet(r).data).erreur || objet(objet(r).error).message)); rafraichir(); }
  }
  async function regler() {
    const s = $('.bm-reg'); if (!s) return;
    const plafond = Math.min(200, Math.max(1, Math.round(Number(val('plafond', s)) || 100)));
    const espacement = Math.min(3600, Math.max(20, Math.round(Number(val('espacement', s)) || 60)));
    const sansImap = val('sansImap', s) === true;
    const r = await rpc('crm_boite_regler', { p_plafond: plafond, p_espacement: espacement, p_sans_imap: sansImap });
    if (r.ok && objet(r.data).ok === true) {
      journal('', 'note', 'Boîte d’envoi : plafond ' + plafond + '/jour · ' + espacement + ' s entre deux envois · relances sans vérification IMAP : ' + (sansImap ? 'oui' : 'non'), true); sauver();
      toast('Enregistré'); await lireEtat(); rafraichir();
    } else toast('Non enregistré : ' + raison(objet(r.data).erreur || r.erreur));
  }
  function enregistrerConfig() {
    const s = $('.bm-reg'); if (!s || lecture()) return;
    const v = k => { const x = $('[data-bm-cfg="' + k + '"]', s); return x ? (x.type === 'checkbox' ? x.checked : x.value) : ''; };
    const avant = config();
    const neuf = { relances: v('relances') === true && objet(ST.etat).reliee === true, depuis: avant.depuis, modele1: txt(v('modele1'), 140), modele2: txt(v('modele2'), 140), sujet: txt(v('sujet'), 200) };
    /* Allumer repart de maintenant : les séries déjà commencées ne sont pas rattrapées. */
    if (neuf.relances && !avant.relances) neuf.depuis = Date.now();
    D.reglages = objet(D.reglages); D.reglages.envoiBoite = neuf;
    journal('', 'note', 'Relances automatiques par e-mail : ' + (neuf.relances ? 'allumées' : 'éteintes') + (neuf.modele1 ? ' · relance 1 « ' + neuf.modele1 + ' »' : '') + (neuf.modele2 ? ' · relance 2 « ' + neuf.modele2 + ' »' : ''), true);
    sauver();
    toast(neuf.relances ? 'Relances automatiques allumées' : 'Relances automatiques éteintes');
    synchroniser(true);
  }
  async function annuler(bouton, id) {
    bouton.disabled = true;
    const r = await rpc('crm_envoi_annuler', { p_id: id });
    if (r.ok && objet(r.data).ok === true) {
      const x = ST.file.find(y => y.id === id);
      if (x) { x.etat = 'annule'; x.raison = 'utilisateur'; }
      toast('Relance annulée');
      await lireFile(); refleter(); sauver(); rafraichir();
    } else { toast('Annulation impossible : ' + raison(objet(r.data).erreur || r.erreur)); bouton.disabled = false; }
  }

  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-bm-relier],[data-bm-tester],[data-bm-deco],[data-bm-deco-ok],[data-bm-deco-non],[data-bm-regler],[data-bm-cfg-ok],[data-bm-annuler]');
    if (!t || !actif() || typeof D === 'undefined' || !D) return;
    const ds = t.dataset, err = e => { console.warn('Boîte d’envoi :', e); toast('Action impossible'); };
    if (ds.bmRelier !== undefined) relier(t).catch(err);
    else if (ds.bmTester !== undefined) tester(t).catch(err);
    else if (ds.bmDeco !== undefined) { ST.confirmer = true; rafraichir(); }
    else if (ds.bmDecoNon !== undefined) { ST.confirmer = false; rafraichir(); }
    else if (ds.bmDecoOk !== undefined) { t.disabled = true; deconnecter().catch(err); }
    else if (ds.bmRegler !== undefined) regler().catch(err);
    else if (ds.bmCfgOk !== undefined) enregistrerConfig();
    else if (ds.bmAnnuler) annuler(t, ds.bmAnnuler).catch(err);
  });
  /* Fournisseur : choisi à la main, ou deviné depuis l'adresse. Les champs du formulaire sont remplacés
     par le préréglage, mais l'adresse et le nom déjà tapés sont gardés. Le mot de passe n'est jamais recopié. */
  function changerFour(k, f) {
    const garde = { adresse: val('adresse', f), nom: val('nom', f), identifiant: val('identifiant', f) };
    ST.four = PRE[k] ? k : 'autre';
    f.outerHTML = formulaire();
    const n = $('[data-bm-form]');
    if (!n) return;
    Object.entries(garde).forEach(([c, v]) => { const x = $('[data-bm="' + c + '"]', n); if (x && v) x.value = v; });
    remplirIdentifiant(n, garde.adresse);
  }
  /* L'identifiant suit l'adresse tant que la personne ne l'a pas tapé elle-même. */
  function remplirIdentifiant(f, adresse) {
    const id = $('[data-bm="identifiant"]', f), a = String(adresse || '').trim().toLowerCase();
    if (id && a && (!id.value || id.value === ST.idAuto)) { id.value = a; ST.idAuto = a; }
  }
  document.addEventListener('change', ev => {
    const t = ev.target; if (!t || !t.closest || !t.closest('[data-bm-form]')) return;
    const f = t.closest('[data-bm-form]');
    if (t.dataset.bm === 'four') changerFour(t.value, f);
    else if (t.dataset.bm === 'adresse') { const k = prereglagePour(t.value); if (k && k !== ST.four) changerFour(k, f); else remplirIdentifiant(f, t.value); }
  });

  /* ---------- 9. branchement ---------- */
  CRM.on('chargement', () => { setTimeout(() => synchroniser(true), 1200); });
  CRM.on('rendu', x => {
    if (typeof D === 'undefined' || !D || !actif()) return;
    const vue = objet(x).vue;
    try {
      if (vue === 'reglages') injecterReglages();
      else if (vue === 'automatisations') injecterAutomatisations();
      else if (vue === 'contact') injecterFiche(objet(x).param);
    } catch (e) { console.warn('Boîte d’envoi · rendu :', e); }
  });
  setInterval(() => { if (document.visibilityState === 'visible') synchroniser(false); }, SYNCHRO);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchroniser(false); });

  window.BoiteMail = { etat: etatPublic, config, prereglagePour, PREREGLAGES: PRE, synchroniser, programmer, refleter, reconcilier, recupererDesinscriptions, file: () => ST.file.slice(), raison };
})();
