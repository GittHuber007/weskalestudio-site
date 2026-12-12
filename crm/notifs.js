/* CRM Weskale · module « Notifications et avis » (notifs.js, chargé après app.js).
   Deux manques face à GoHighLevel : être prévenu de ce qui attend aujourd'hui, et demander un avis en un clic.
   Utilise les globales d'app.js : D, esc, sauver, journal, route, toast, contact, nomContact, debutJour, versIso,
   fmtDate, fmtHeure, finDevis, estSigne, estExclu, raisonExclusion, numeroWhatsApp, CRM.
   Rien n'est envoyé : la demande d'avis ouvre un brouillon WhatsApp ou e-mail, c'est Mehdi qui envoie.
   La permission des notifications n'est demandée QUE sur clic du bouton « Activer les notifications ».
   Données écrites :
     D.reglages.notifs = { actif, heure: 'HH:MM', tachesDuJour, retards, rdvAvant (h), devisExpirant (j) }
     D.reglages.avis   = { lien (https), modeleWhatsapp, modeleMail, declencheur }
     sur un contact     : c.avisDemande (horodatage), c.avisFait (horodatage)
   Rien d'autre n'est touché. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const JOUR_MS = 864e5, HEURE_MS = 36e5, MINUTE_MS = 6e4;
  const INTERVALLE = 60e3;                       /* un seul battement, une fois par minute, onglet visible */
  const HEURE_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
  const LIEN_OK = /^https:\/\/[^\s<>"']{4,300}$/i;
  const MOTIF_RAPPEL = /rappel|relanc|appel|t[ée]l[ée]phon/i;
  const ETAPES_AVIS = ['livre', 'suivi'];
  const DECLENCHEURS = [['deux', 'Livré et Suivi client'], ['livre', 'Livré seulement'], ['suivi', 'Suivi client seulement']];
  const MAX_MODELE = 1200;
  const MODELE_WA = 'Bonjour {{client}}, le projet est livré. Si le travail vous a convenu, un avis public nous aide beaucoup : {{lien}}\nMerci,\n{{prestataire}}';
  const MODELE_MAIL = 'Bonjour {{client}},\n\nLe projet est livré. Si le résultat vous a convenu, un avis public nous aide beaucoup à être trouvés : {{lien}}\n\nQuelques lignes suffisent. Merci pour votre temps.\n\n{{prestataire}}';
  /* Textes livrés en deux langues : un modèle enregistré identique au texte livré (français ou anglais) suit
     la langue de l'interface ; un modèle retouché reste tel quel (WKI18N.defaut, i18n.js). */
  const I18 = window.WKI18N || null;
  const EN = !!(I18 && I18.langue === 'en');
  const dft = (v, p) => (I18 && I18.defaut ? I18.defaut(v, p) : v);
  const LIVRE_WA = { fr: MODELE_WA, en: 'Hello {{client}}, the project has been delivered. If you were happy with the work, a public review would help us a lot: {{lien}}\nThank you,\n{{prestataire}}' };
  const LIVRE_MAIL = { fr: MODELE_MAIL, en: 'Hello {{client}},\n\nThe project has been delivered. If you were happy with the result, a public review would really help others find us: {{lien}}\n\nA few lines are enough. Thank you for your time.\n\n{{prestataire}}' };
  const SUJET_MAIL = EN ? 'Your feedback on our work' : 'Votre avis sur notre travail';
  const ICONE = '<svg class="ico" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/></svg>';

  /* État de l'écran en mémoire. Ce qui a déjà été notifié (résumé du jour, rendez-vous) est en plus gardé dans
     ce navigateur (localStorage, propre à l'appareil, hors des données du CRM) : un rechargement ne renvoie rien. */
  const E = { nav: null, ouvert: false, minuteur: null, dejaJour: '', dejaRdv: new Set(), memoLu: false };
  const CLE_MEMO = 'wkcrm-notifs-envoyees';
  const cleMemo = () => { let u = ''; try { u = (window.Compte && window.Compte.user && (window.Compte.user.id || window.Compte.user.email)) || ''; } catch (e) {} return CLE_MEMO + (u ? ':' + u : ''); };
  function lireMemo() {
    try { const m = JSON.parse(localStorage.getItem(cleMemo()) || 'null');
      if (m && typeof m === 'object') {
        if (typeof m.jour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.jour) && m.jour > E.dejaJour) E.dejaJour = m.jour;
        if (Array.isArray(m.rdv)) m.rdv.slice(-300).forEach(k => { if (typeof k === 'string' && k.length < 200) E.dejaRdv.add(k); });
      } } catch (e) {}
  }
  function ecrireMemo() { try { localStorage.setItem(cleMemo(), JSON.stringify({ jour: E.dejaJour, rdv: [...E.dejaRdv].slice(-300) })); } catch (e) {} }

  /* ---------- lecture et validation des données (nettoyerReglages laisse passer nos clés sans les valider) ---------- */
  const bool = (v, def) => typeof v === 'boolean' ? v : def;
  const nb = (v, min, max, def) => { const x = Math.round(Number(v)); return v !== '' && v != null && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def; };
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
  const lienOk = u => LIEN_OK.test(String(u == null ? '' : u).trim());
  const objet = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const donnees = () => objet(typeof D !== 'undefined' ? D : null);
  const reglages = () => objet(donnees().reglages);
  const contacts = () => Array.isArray(donnees().contacts) ? donnees().contacts : [];
  const taches = () => Array.isArray(donnees().taches) ? donnees().taches : [];

  function notifs() {
    const r = objet(reglages().notifs);
    return {
      actif: bool(r.actif, false),
      heure: HEURE_OK.test(r.heure) ? r.heure : '08:30',
      tachesDuJour: bool(r.tachesDuJour, true),
      retards: bool(r.retards, true),
      rdvAvant: nb(r.rdvAvant, 1, 72, 24),
      devisExpirant: nb(r.devisExpirant, 0, 30, 3)
    };
  }
  /* Modèles d'avis tels qu'ils sont enregistrés (lien vide = pas de lien à nous). */
  function avisBrut() {
    const r = objet(reglages().avis);
    return {
      lien: lienOk(r.lien) ? String(r.lien).trim() : '',
      modeleWhatsapp: txt(r.modeleWhatsapp, MAX_MODELE) || MODELE_WA,
      modeleMail: txt(r.modeleMail, MAX_MODELE) || MODELE_MAIL,
      declencheur: DECLENCHEURS.some(x => x[0] === r.declencheur) ? r.declencheur : 'deux'
    };
  }
  /* Lien d'avis : UNE seule clé, D.reglages.lienAvis, celle qu'app.js lit pour la variable {lien_avis} des messages types.
     Demandes d'avis (ici), envoi d'avis (envois.js) et messages types ne peuvent plus diverger. */
  const lienUnique = () => lienOk(reglages().lienAvis) ? String(reglages().lienAvis).trim() : '';
  function avis() {
    const a = avisBrut();
    a.lien = lienUnique();
    a.modeleWhatsapp = dft(a.modeleWhatsapp, LIVRE_WA);
    a.modeleMail = dft(a.modeleMail, LIVRE_MAIL);
    return a;
  }
  /* Au chargement : on remet nos clés en forme, et une donnée corrompue est jetée sans faire planter l'app. */
  function valider() {
    try {
      const d = donnees(); if (!d.reglages || typeof d.reglages !== 'object' || Array.isArray(d.reglages)) d.reglages = {};
      d.reglages.notifs = notifs();
      /* Ancien lien gardé seulement ici (avis.lien) : il devient le lien unique s'il n'y en a pas d'autre.
         S'il y en a deux, celui des messages types (lienAvis) l'emporte : c'est celui que les clients ont déjà reçu. */
      const ancien = avisBrut().lien;
      if (ancien && !lienOk(d.reglages.lienAvis)) d.reglages.lienAvis = ancien;
      d.reglages.avis = avisBrut();
      d.reglages.avis.lien = lienUnique();
      const max = Date.now() + 366 * JOUR_MS;
      contacts().forEach(c => {
        if (!c || typeof c !== 'object') return;
        ['avisDemande', 'avisFait'].forEach(k => {
          if (c[k] == null) return;
          const t = Math.round(Number(c[k]));
          if (!Number.isFinite(t) || t <= 0 || t > max) delete c[k]; else c[k] = t;
        });
      });
    } catch (e) { console.warn('Notifications : données illisibles, valeurs par défaut', e); }
  }
  function ecrireNotifs(f) {
    const d = donnees(); if (!d.reglages || typeof d.reglages !== 'object' || Array.isArray(d.reglages)) d.reglages = {};
    const n = notifs(); f(n); d.reglages.notifs = n; sauver();
  }

  /* ---------- ce qui attend aujourd'hui ---------- */
  const expireLe = c => (typeof finDevis === 'function' && c.projet && c.projet.devisEnvoi) ? finDevis(c.projet) : 0;
  const signe = c => typeof estSigne === 'function' ? estSigne(c) : false;
  function elements() {
    const r = notifs(), n = Date.now(), jour0 = debutJour(n), demain = jour0 + JOUR_MS;
    const ouvertes = taches().filter(t => t && typeof t === 'object' && !t.fait && Number.isFinite(Number(t.echeance)));
    const parDate = (a, b) => a.echeance - b.echeance;
    const retards = r.retards ? ouvertes.filter(t => t.echeance < jour0).sort(parDate) : [];
    const jour = r.tachesDuJour ? ouvertes.filter(t => t.echeance >= jour0 && t.echeance < demain).sort(parDate) : [];
    /* Rappels non faits : les relances et appels prévus plus tard, donc jamais comptés deux fois. */
    const rappels = ouvertes.filter(t => t.echeance >= demain && MOTIF_RAPPEL.test(String(t.titre || ''))).sort(parDate);
    const limite = n + r.rdvAvant * HEURE_MS;
    const rdv = contacts().filter(c => c && c.rdv && c.rdv.quand).map(c => ({ c, t: new Date(c.rdv.quand).getTime() }))
      .filter(x => Number.isFinite(x.t) && x.t >= n && x.t <= limite).sort((a, b) => a.t - b.t);
    const devis = r.devisExpirant >= 0 ? contacts().filter(c => {
      if (!c || c.etape !== 'devis' || signe(c)) return false;
      const f = expireLe(c);
      return f && f >= jour0 && f <= n + r.devisExpirant * JOUR_MS;
    }).sort((a, b) => expireLe(a) - expireLe(b)) : [];
    return { retards, jour, rdv, devis, rappels };
  }
  const compter = e => e.retards.length + e.jour.length + e.rdv.length + e.devis.length + e.rappels.length;
  function resume(e) {
    const p = [];
    if (e.jour.length) p.push(e.jour.length + ' tâche' + (e.jour.length > 1 ? 's' : '') + ' du jour');
    if (e.retards.length) p.push(e.retards.length + ' en retard');
    if (e.rdv.length) p.push(e.rdv.length + ' rendez-vous');
    if (e.devis.length) p.push(e.devis.length + (e.devis.length > 1 ? ' devis qui expirent' : ' devis qui expire'));
    if (e.rappels.length) p.push(e.rappels.length + ' rappel' + (e.rappels.length > 1 ? 's' : '') + ' à venir');
    return p.length ? p.join(' · ') : 'Rien en attente aujourd’hui.';
  }

  /* ---------- avis ---------- */
  function etapesConcernees() { const d = avis().declencheur; return d === 'deux' ? ETAPES_AVIS : [d]; }
  function aDemander() {
    const et = etapesConcernees();
    return contacts().filter(c => c && et.includes(c.etape) && !c.avisDemande && !c.avisFait && !estExclu(c))
      .sort((a, b) => (b.maj || 0) - (a.maj || 0));
  }
  function prestataire() {
    const r = reglages();
    /* Aucun nom par défaut : le CRM d'un client ne signe JAMAIS du nom d'un autre. */
    return txt(objet(r.identite).entreprise, 80).trim() || txt(objet(r.emetteur).nom, 120).trim();
  }
  function remplir(modele, c) {
    const v = { client: EN ? (String(c.entreprise || c.nom || '').trim() || 'there') : (nomContact(c) || 'votre entreprise'), prestataire: prestataire(), lien: avis().lien };
    const LIBELLES = EN ? { client: 'client name', prestataire: 'your name or business, in Settings', lien: 'review link, in Settings' }
      : { client: 'nom du client', prestataire: 'ton nom ou ton entreprise, dans Réglages', lien: 'lien d’avis, dans Réglages' };
    return String(modele).replace(/\{\{(client|prestataire|lien)\}\}/g, (m, k) => String(v[k] || '').trim() || (EN ? '[to fill in: ' : '[à compléter : ') + LIBELLES[k] + ']');
  }
  function demanderAvis(c, canal) {
    if (!c) return;
    if (estExclu(c)) { toast(raisonExclusion(c) + ' : aucune demande d’avis'); return; }
    const a = avis();
    if (!a.lien) { toast('Colle d’abord le lien d’avis dans Réglages (https://…)'); return; }
    const message = remplir(canal === 'mail' ? a.modeleMail : a.modeleWhatsapp, c);
    if (canal === 'mail') {
      if (!c.email) { toast('Pas d’e-mail sur cette fiche'); return; }
      window.location.href = 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(SUJET_MAIL) + '&body=' + encodeURIComponent(message);
    } else {
      const wa = numeroWhatsApp(c);
      if (!wa) { toast('Pas de numéro WhatsApp utilisable sur cette fiche'); return; }
      window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(message), '_blank', 'noopener');
    }
    c.avisDemande = Date.now(); c.maj = c.avisDemande;
    journal(c.id, 'message', 'Demande d’avis préparée (' + (canal === 'mail' ? 'e-mail' : 'WhatsApp') + ') · rien n’a été envoyé automatiquement');
    sauver(); toast('Brouillon ouvert : relis-le et envoie-le toi-même'); route();
  }
  function marquerAvisFait(c) {
    if (!c) return;
    const fait = c.avisFait, maj = c.maj;
    c.avisFait = Date.now(); c.maj = c.avisFait;
    journal(c.id, 'note', 'Avis client reçu (noté à la main)');
    const ev = D.evenements[D.evenements.length - 1], av = { fait, maj };
    sauver(); route();
    /* Clic par erreur : « Annuler » remet la fiche comme avant (date, journal). */
    toastAction('Avis noté comme reçu', 'Annuler', () => {
      const x = contact(c.id); if (!x) return;
      if (av.fait === undefined) delete x.avisFait; else x.avisFait = av.fait;
      x.maj = av.maj;
      if (ev) D.evenements = D.evenements.filter(e => e.id !== ev.id);
      sauver(); route(); toast('Annulé : avis de nouveau en attente');
    });
  }

  /* ---------- panneau « Aujourd'hui » (dans la fenêtre de l'app, fermé par Échap ou le voile) ---------- */
  function lignePanneau(titre, sous, id) {
    const corps = '<span class="ligne__t"><b>' + esc(titre) + '</b><small>' + sous + '</small></span>';
    return id
      ? '<button type="button" class="ligne nf-ligne" data-ouvrir="' + esc(id) + '">' + corps + '</button>'
      : '<div class="ligne nf-ligne nf-ligne--fixe">' + corps + '</div>';
  }
  function nomDe(idContact) { const c = idContact ? contact(idContact) : null; return c ? esc(nomContact(c)) : 'Sans client'; }
  function section(titre, n, html, vide) {
    return '<section class="nf-sec"><h3>' + esc(titre) + (n ? ' <span class="tag">' + n + '</span>' : '') + '</h3>' +
      '<div class="liste">' + (html || '<p class="vide">' + esc(vide) + '</p>') + '</div></section>';
  }
  function htmlPanneau() {
    const e = elements(), n = compter(e), r = notifs(), a = aDemander(), now = Date.now();
    const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const corps =
      section('En retard', e.retards.length, e.retards.map(t => lignePanneau(t.titre || 'Tâche', fmtDate(t.echeance) + ' · ' + nomDe(t.contact), t.contact)).join(''), r.retards ? 'Rien en retard.' : 'Masqué dans les réglages.') +
      section('Tâches du jour', e.jour.length, e.jour.map(t => lignePanneau(t.titre || 'Tâche', heure(t.echeance) + ' · ' + nomDe(t.contact), t.contact)).join(''), r.tachesDuJour ? 'Aucune tâche aujourd’hui.' : 'Masqué dans les réglages.') +
      section('Rendez-vous · ' + r.rdvAvant + ' h', e.rdv.length, e.rdv.map(x => lignePanneau(nomContact(x.c), fmtHeure(x.t) + (x.c.rdv.lieu ? ' · ' + esc(x.c.rdv.lieu) : '') + (x.c.rdv.objet ? ' · ' + esc(x.c.rdv.objet) : ''), x.c.id)).join(''), 'Aucun rendez-vous dans les prochaines ' + r.rdvAvant + ' h.') +
      section('Devis qui expirent', e.devis.length, e.devis.map(c => { const j = Math.ceil((expireLe(c) - now) / JOUR_MS); return lignePanneau(nomContact(c), 'expire le ' + fmtDate(expireLe(c)) + ' · ' + (j <= 0 ? 'aujourd’hui' : 'dans ' + j + ' j'), c.id); }).join(''), 'Aucun devis qui expire dans ' + r.devisExpirant + ' j.') +
      section('Rappels à venir', e.rappels.length, e.rappels.map(t => lignePanneau(t.titre || 'Rappel', fmtDate(t.echeance) + ' · ' + nomDe(t.contact), t.contact)).join(''), 'Aucun rappel prévu.') +
      section('Avis à demander', a.length, a.map(c => lignePanneau(nomContact(c), 'étape ' + nomEtape(c.etape) + ' · avis jamais demandé', c.id)).join(''), 'Aucun client à solliciter.');
    return '<h2 class="nf-titre">Aujourd’hui <span class="tag ' + (n ? 'tag--alerte' : '') + '">' + n + '</span></h2>' +
      '<p class="vide nf-intro">Ce qui attend aujourd’hui. Chaque ligne ouvre la fiche du client.</p>' +
      '<div class="nf-panneau">' + corps + '</div>' +
      '<div class="actions nf-actions">' + boutonPermission() + '<a class="btn" href="#/reglages" data-fermer>Réglages</a><button type="button" class="btn" data-fermer>Fermer</button></div>';
  }
  function ouvrirPanneau() {
    const m = $('#modale'), v = $('#voile'); if (!m || !v) return;
    m.innerHTML = htmlPanneau(); v.hidden = false; E.ouvert = true;
    const f = $('[data-fermer]', m); if (f) f.focus();
  }
  function rafraichirPanneau() { if (E.ouvert && $('#voile') && !$('#voile').hidden && $('.nf-panneau')) ouvrirPanneau(); }

  /* ---------- pastille de la navigation ---------- */
  function injecterNav() {
    if (E.nav && document.body.contains(E.nav)) return;
    const panneau = $('.nav__plus-panneau'); if (!panneau) return;
    if ($('.nf-nav', panneau)) { E.nav = $('.nf-nav', panneau); return; }
    const html = '<button type="button" class="nf-nav" data-nf-panneau aria-label="Aujourd’hui : ce qui attend"><i aria-hidden="true">' + ICONE + '</i><span>Aujourd’hui</span><b class="pastille nf-pastille"></b></button>';
    const cher = $('.nav__plus-cherche', panneau);
    if (cher) cher.insertAdjacentHTML('afterend', html); else panneau.insertAdjacentHTML('afterbegin', html);
    E.nav = $('.nf-nav', panneau);
  }
  function majPastilleNotifs() {
    injecterNav();
    const p = E.nav && $('.nf-pastille', E.nav); if (!p) return;
    let n = 0;
    try { n = compter(elements()); } catch (e) { console.warn('Notifications :', e); }
    p.textContent = n || '';
    E.nav.classList.toggle('nf-nav--du', n > 0);
  }

  /* ---------- notifications du navigateur ---------- */
  const dispo = () => typeof window.Notification === 'function';
  function permission() { try { return dispo() ? String(Notification.permission) : 'indisponible'; } catch (e) { return 'indisponible'; } }
  function etatTexte() {
    const p = permission(), r = notifs();
    if (p === 'indisponible') return 'Ce navigateur ne gère pas les notifications : le panneau « Aujourd’hui » fonctionne quand même.';
    if (p === 'denied') return 'Notifications refusées pour ce site. Le panneau « Aujourd’hui » fonctionne quand même ; pour les réactiver, autorise-les dans les réglages du navigateur.';
    if (p === 'default') return 'Permission pas encore demandée. Elle ne le sera qu’au clic sur le bouton ci-dessous.';
    return r.actif ? 'Notifications autorisées et actives.' : 'Notifications autorisées, mais éteintes ici : coche « Prévenir par notification ».';
  }
  function boutonPermission() {
    const p = permission(), r = notifs();
    if (p === 'granted' && r.actif) return '';
    if (p === 'denied' || p === 'indisponible') return '';
    return '<button type="button" class="btn btn--lime" data-nf-permission>Activer les notifications</button>';
  }
  /* Appelée UNIQUEMENT depuis le clic de l'utilisateur. Aucun appel au chargement, aucune relance automatique. */
  function activerNotifications() {
    if (!dispo()) { toast('Ce navigateur ne gère pas les notifications'); return; }
    const p = permission();
    if (p === 'denied') { toast('Notifications refusées dans le navigateur : à réautoriser dans ses réglages'); return; }
    if (p === 'granted') { ecrireNotifs(n => n.actif = true); toast('Notifications activées (application ouverte seulement)'); route(); rafraichirPanneau(); return; }
    let prom;
    try { prom = Notification.requestPermission(); } catch (e) { toast('Permission impossible à demander'); return; }
    Promise.resolve(prom).then(etat => {
      if (etat === 'granted') { ecrireNotifs(n => n.actif = true); toast('Notifications activées (application ouverte seulement)'); }
      else toast('Notifications refusées : le panneau « Aujourd’hui » continue de fonctionner');
      route(); rafraichirPanneau();
    }).catch(() => { toast('Permission impossible à demander'); });
  }
  function envoyer(titre, corps, etiquette) {
    try {
      const n = new Notification(String(titre), { body: String(corps), tag: 'weskale-crm-' + (etiquette || 'jour'), lang: 'fr' });
      n.onclick = () => { try { window.focus(); } catch (e) {} ouvrirPanneau(); try { n.close(); } catch (e) {} };
      return true;
    } catch (e) { console.warn('Notification impossible :', e); return false; }
  }
  /* Un seul battement par minute, rien quand l'onglet est caché. */
  function battement() {
    try {
      if (document.visibilityState !== 'visible') return;
      const r = notifs();
      if (!r.actif || permission() !== 'granted') return;
      if (!E.memoLu) { E.memoLu = true; lireMemo(); }
      const n = Date.now(), jour0 = debutJour(n), [h, m] = r.heure.split(':').map(Number);
      const e = elements(), cle = versIso(n);
      if (n >= jour0 + h * HEURE_MS + m * MINUTE_MS && E.dejaJour !== cle) {
        E.dejaJour = cle; ecrireMemo();
        const total = compter(e);
        envoyer(total ? 'Aujourd’hui · ' + total + ' en attente' : 'Aujourd’hui · rien en attente', resume(e));
      }
      e.rdv.filter(x => x.t - n <= HEURE_MS).forEach(x => {
        const k = x.c.id + '|' + x.c.rdv.quand;
        if (E.dejaRdv.has(k)) return;
        E.dejaRdv.add(k); ecrireMemo();
        const min = Math.max(0, Math.round((x.t - n) / MINUTE_MS));
        /* Une étiquette par rendez-vous : deux rendez-vous dans l'heure donnent deux notifications. */
        envoyer('Rendez-vous dans ' + min + ' min', nomContact(x.c) + (x.c.rdv.lieu ? ' · ' + x.c.rdv.lieu : '') + (x.c.rdv.objet ? ' · ' + x.c.rdv.objet : ''), 'rdv-' + k);
      });
      if (E.dejaRdv.size > 300) { E.dejaRdv = new Set([...E.dejaRdv].slice(-200)); ecrireMemo(); }
    } catch (e) { console.warn('Notifications :', e); }
  }
  function demarrer() { if (E.minuteur) return; E.minuteur = setInterval(battement, INTERVALLE); }

  /* ---------- fiche contact : demander un avis ---------- */
  function blocAvis(c) {
    const a = avis(), wa = numeroWhatsApp(c), dem = c.avisDemande, fait = c.avisFait;
    const b = (attr, lib, cls) => '<button type="button" class="btn btn--petit ' + (cls || '') + '" ' + attr + '="' + esc(c.id) + '">' + lib + '</button>';
    let etat = '';
    if (fait) etat = '<p class="nf-etat"><span class="tag tag--lime">Avis reçu</span> le ' + esc(fmtDate(fait)) + '</p>';
    else if (dem) etat = '<p class="nf-etat"><span class="tag tag--etape">Avis demandé</span> le ' + esc(fmtDate(dem)) + ' · rien n’est envoyé tout seul</p>';
    const actions = [];
    if (!a.lien) actions.push('<p class="nf-alerte">Colle le lien de ta fiche d’avis dans Réglages (https:// seulement) pour pouvoir le demander. <a href="#/reglages">Aller aux réglages</a></p>');
    else if (estExclu(c)) actions.push('<p class="nf-alerte">' + esc(raisonExclusion(c)) + ' : aucune demande d’avis.</p>');
    else {
      if (wa) actions.push(b('data-nf-avis-wa', 'Demander un avis · WhatsApp', 'btn--lime'));
      if (c.email) actions.push(b('data-nf-avis-mail', 'Demander un avis · e-mail'));
      if (!wa && !c.email) actions.push('<p class="nf-alerte">Ni numéro WhatsApp ni e-mail sur cette fiche.</p>');
      if (dem && !fait) actions.push(b('data-nf-avis-fait', 'Avis reçu'));
    }
    return '<section class="bloc nf-avis" aria-label="Demande d’avis"><h2>Avis client</h2>' + etat +
      '<p class="vide nf-avis__intro">Le bouton ouvre un brouillon prêt (WhatsApp ou e-mail) avec le lien d’avis. Rien n’est envoyé automatiquement : tu relis et tu envoies.</p>' +
      '<div class="actions nf-avis__actions">' + actions.join('') + '</div></section>';
  }
  function injecterFiche(id) {
    const c = contact(id), vue = $('#vue'); if (!c || !vue || $('.nf-avis', vue)) return;
    if (!ETAPES_AVIS.includes(c.etape)) return;
    const h = $$('section.bloc > h2', vue).find(x => /^\s*Historique/.test(x.firstChild ? x.firstChild.textContent : ''));
    const s = h && h.closest('section');
    if (s) s.insertAdjacentHTML('beforebegin', blocAvis(c)); else vue.insertAdjacentHTML('beforeend', blocAvis(c));
  }

  /* ---------- réglages ---------- */
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.nf-reg', vue)) return;
    const r = notifs(), a = avis();
    const cas = (k, lib, on) => '<label class="nf-case"><input type="checkbox" data-nf-r="' + k + '" ' + (on ? 'checked' : '') + '> ' + lib + '</label>';
    const html = '<section class="bloc nf-reg" id="notifications-avis"><h2>Notifications et avis</h2>' +
      '<p class="nf-note">Vérité à savoir : ces notifications ne s’affichent que lorsque cette application est <b>ouverte</b> dans un onglet. Fermée, elle n’envoie rien. Le panneau « Aujourd’hui » de la navigation marche toujours, lui.</p>' +
      '<p class="vide nf-reg__etat">' + esc(etatTexte()) + '</p>' +
      (boutonPermission() ? '<div class="actions nf-reg__perm">' + boutonPermission() + '</div>' : '') +
      '<div class="nf-reg__grille">' +
        cas('actif', 'Prévenir par notification', r.actif) +
        '<label class="nf-champ"><span class="mono">Heure du résumé du jour</span><input class="champ" type="time" data-nf-r="heure" value="' + esc(r.heure) + '"></label>' +
        cas('tachesDuJour', 'Compter les tâches du jour', r.tachesDuJour) +
        cas('retards', 'Compter les tâches en retard', r.retards) +
        '<label class="nf-champ"><span class="mono">Rendez-vous annoncés (heures à l’avance)</span><input class="champ" type="number" min="1" max="72" step="1" data-nf-r="rdvAvant" value="' + esc(r.rdvAvant) + '"></label>' +
        '<label class="nf-champ"><span class="mono">Devis signalés (jours avant expiration)</span><input class="champ" type="number" min="0" max="30" step="1" data-nf-r="devisExpirant" value="' + esc(r.devisExpirant) + '"></label>' +
      '</div>' +
      '<h3 class="nf-reg__h3">Demande d’avis</h3>' +
      '<p class="vide nf-reg__intro">Variables : <span class="nf-var">{{client}}</span> <span class="nf-var">{{prestataire}}</span> <span class="nf-var">{{lien}}</span>. Aucun envoi automatique : le bouton de la fiche ouvre un brouillon.</p>' +
      '<div class="nf-reg__grille nf-reg__grille--large">' +
        '<label class="nf-champ"><span class="mono">Lien de la fiche d’avis (Google, Trustpilot… https:// seulement)</span><input class="champ" data-nf-a="lien" value="' + esc(a.lien) + '" placeholder="https://…" maxlength="300"></label>' +
        '<p class="vide nf-reg__herite">Le même lien sert aux messages types (variable {lien_avis}, bloc « Automatisations ») : le changer ici le change aussi là.</p>' +
        '<label class="nf-champ"><span class="mono">Qui demande</span><select class="champ" data-nf-a="declencheur">' + DECLENCHEURS.map(([k, l]) => '<option value="' + k + '" ' + (a.declencheur === k ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' +
        '<label class="nf-champ"><span class="mono">Modèle WhatsApp</span><textarea class="champ" rows="4" maxlength="' + MAX_MODELE + '" data-nf-a="modeleWhatsapp">' + esc(a.modeleWhatsapp) + '</textarea></label>' +
        '<label class="nf-champ"><span class="mono">Modèle e-mail</span><textarea class="champ" rows="6" maxlength="' + MAX_MODELE + '" data-nf-a="modeleMail">' + esc(a.modeleMail) + '</textarea></label>' +
      '</div>' +
      '<div class="actions nf-reg__actions"><button type="button" class="btn btn--lime" data-nf-enregistrer>Enregistrer</button></div></section>';
    const h = $$('section.bloc > h2', vue).find(x => /^\s*Raccourcis clavier/.test(x.textContent));
    const s = h && h.closest('section');
    if (s) s.insertAdjacentHTML('beforebegin', html); else vue.insertAdjacentHTML('beforeend', html);
  }
  function enregistrerReglages() {
    const s = $('.nf-reg'); if (!s) return;
    const val = k => { const x = $('[data-nf-a="' + k + '"]', s); return x ? x.value : ''; };
    const lien = String(val('lien')).trim();
    if (lien && !lienOk(lien)) { toast('Le lien d’avis doit commencer par https:// (http:// refusé)'); return; }
    const d = donnees(); if (!d.reglages || typeof d.reglages !== 'object' || Array.isArray(d.reglages)) d.reglages = {};
    const n = notifs();
    $$('[data-nf-r]', s).forEach(x => {
      const k = x.dataset.nfR;
      if (x.type === 'checkbox') n[k] = x.checked;
      else if (k === 'heure') n.heure = HEURE_OK.test(x.value) ? x.value : n.heure;
      else n[k] = nb(x.value, k === 'rdvAvant' ? 1 : 0, k === 'rdvAvant' ? 72 : 30, n[k]);
    });
    d.reglages.notifs = n;
    d.reglages.lienAvis = lien;
    d.reglages.avis = {
      lien,
      modeleWhatsapp: txt(val('modeleWhatsapp'), MAX_MODELE).trim() || MODELE_WA,
      modeleMail: txt(val('modeleMail'), MAX_MODELE).trim() || MODELE_MAIL,
      declencheur: DECLENCHEURS.some(x => x[0] === val('declencheur')) ? val('declencheur') : 'deux'
    };
    sauver(); toast('Notifications et avis enregistrés'); route();
  }

  /* ---------- branchements : un seul écouteur délégué par type (CSP : pas de onclick dans le HTML) ---------- */
  document.addEventListener('click', ev => {
    /* Le panneau est posé dans la fenêtre de l'app : elle le ferme elle-même, on le note pour ne plus le rafraîchir. */
    if (E.ouvert && (ev.target.id === 'voile' || ev.target.closest('[data-fermer],[data-ouvrir]'))) E.ouvert = false;
    const t = ev.target.closest('[data-nf-panneau],[data-nf-permission],[data-nf-enregistrer],[data-nf-avis-wa],[data-nf-avis-mail],[data-nf-avis-fait]');
    if (!t || typeof D === 'undefined' || !D) return;
    if (t.dataset.nfPanneau !== undefined) { const k = document.getElementById('navPlus'); if (k) k.checked = false; ouvrirPanneau(); }
    else if (t.dataset.nfPermission !== undefined) activerNotifications();
    else if (t.dataset.nfEnregistrer !== undefined) enregistrerReglages();
    else if (t.dataset.nfAvisWa) demanderAvis(contact(t.dataset.nfAvisWa), 'whatsapp');
    else if (t.dataset.nfAvisMail) demanderAvis(contact(t.dataset.nfAvisMail), 'mail');
    else if (t.dataset.nfAvisFait) marquerAvisFait(contact(t.dataset.nfAvisFait));
  });
  /* Échap ferme le voile (app.js) : le panneau n'est plus à l'écran. */
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') E.ouvert = false; });

  function pourVue(vue, param) {
    majPastilleNotifs();
    if (vue === 'contact') injecterFiche(param);
    else if (vue === 'reglages') injecterReglages();
  }
  /* Idempotent : l'app peut émettre « chargement » plusieurs fois (fusion d'un autre appareil). */
  function demarrage() {
    valider(); injecterNav(); demarrer();
    /* L'app a pu charger ses données et rendre sa première vue avant que ce script ne soit exécuté : on rattrape. */
    const [v, p] = (location.hash.replace(/^#\/?/, '') || 'tableau').split('/');
    pourVue(v, p);
  }
  CRM.on('chargement', demarrage);
  CRM.on('rendu', ({ vue, param }) => pourVue(vue, param));
  if (typeof D !== 'undefined' && D && Array.isArray(D.contacts)) demarrage();

  /* Accès pour les tests et d'autres modules (lecture, et les actions que l'utilisateur déclenche lui-même). */
  window.Notifs = {
    elements, compter: () => compter(elements()), resume: () => resume(elements()), aDemander,
    reglages: notifs, avis, remplir, message: (id, canal) => remplir(canal === 'mail' ? avis().modeleMail : avis().modeleWhatsapp, contact(id)),
    permission, battement, ouvrir: ouvrirPanneau, valider
  };
})();
