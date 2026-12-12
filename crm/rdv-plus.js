/* CRM Weskale · module « RDV + » (rdv-plus.js, chargé après app.js).
   Rappels de rendez-vous préparés, export vers l'agenda du téléphone (.ics), mesure des absences.
   Règle de Mehdi : le CRM prépare, l'humain envoie. Aucun envoi automatique, aucun appel réseau, aucune IA.
   Les messages prêts à envoyer suivent la même mécanique que la fenêtre « Message type » d'app.js
   et que automatisations.js : un lien wa.me / mailto qui ouvre le brouillon dans l'application.

   Globales d'app.js utilisées : D, esc, sauver, journal, route, toast, contact, CRM,
   et si elles existent : numeroWhatsApp, nomContact, lieux.

   Données écrites par ce module, et elles seules :
     D.reglages.rdvPlus = { rappels: { actif, delais: [heures], canal }, modeles: { rappel, veille, absence }, organisateur }
     c.rdv.rappelsFaits = [délai en heures déjà marqué envoyé]
     c.rdv.presence     = 'venu' | 'absent' | ''                                                        */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const H = 36e5, JOUR_MS = 864e5;
  const SEUIL_VEILLE = 12;          /* un délai de 12 h ou plus utilise le modèle « la veille » */
  const DUREE_MIN = 60;             /* durée d'un rendez-vous exporté, en minutes */
  const DELAIS_OFFERTS = [72, 48, 24, 12, 4, 2, 1];
  const MAX_DELAIS = 4, MAX_DELAI = 336, MAX_MODELE = 600, MAX_ORG = 120;
  const CANAUX = ['whatsapp', 'email'];
  const PRESENCES = ['venu', 'absent'];
  const ISO_MIN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  const VARS = ['client', 'date', 'heure', 'lieu', 'prestataire'];
  /* Langue des textes livrés : celle de l'interface (i18n.js). Un modèle enregistré identique au texte livré
     (en français ou en anglais) suit la langue ; un modèle retouché reste tel quel. */
  const I18 = window.WKI18N || null;
  const EN = !!(I18 && I18.langue === 'en');
  const dft = (v, p) => (I18 && I18.defaut ? I18.defaut(v, p) : (String(v == null ? '' : v).trim() ? v : p.fr));
  const OBJET_MAIL = EN ? 'Your appointment' : 'Votre rendez-vous';
  const MODELES_LIVRES = {
    veille: { fr: 'Bonjour {{client}}, nous confirmons votre rendez-vous du {{date}} à {{heure}} ({{lieu}}). Si vous devez le déplacer, répondez à ce message. {{prestataire}}',
      en: 'Hello {{client}}, this is to confirm your appointment on {{date}} at {{heure}} ({{lieu}}). If you need to reschedule, just reply to this message. {{prestataire}}' },
    rappel: { fr: 'Bonjour {{client}}, petit rappel : nous vous attendons aujourd’hui à {{heure}} ({{lieu}}). À tout à l’heure. {{prestataire}}',
      en: 'Hello {{client}}, just a quick reminder: we look forward to seeing you today at {{heure}} ({{lieu}}). See you soon. {{prestataire}}' },
    absence: { fr: 'Bonjour {{client}}, nous ne vous avons pas vu au rendez-vous du {{date}} à {{heure}}. Souhaitez-vous en fixer un autre ? {{prestataire}}',
      en: 'Hello {{client}}, we didn’t see you at your appointment on {{date}} at {{heure}}. Would you like to book another one? {{prestataire}}' }
  };

  const DEFAUTS = {
    rappels: { actif: false, delais: [24, 2], canal: 'whatsapp' },
    modeles: { veille: dft('', MODELES_LIVRES.veille), rappel: dft('', MODELES_LIVRES.rappel), absence: dft('', MODELES_LIVRES.absence) },
    organisateur: ''
  };
  const NOM_MODELE = { veille: 'Rappel à 12 h ou plus (la veille)', rappel: 'Rappel à moins de 12 h (le jour même)', absence: 'Message après une absence' };

  /* ---------- validation de nos propres données ----------
     nettoyerReglages() d'app.js laisse passer D.reglages.rdvPlus sans le valider : on le valide ici,
     à chaque lecture, sans jamais planter sur une donnée corrompue. */
  const texte = (x, n) => (typeof x === 'string' ? x : '').replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n);
  function validerReglages(src) {
    const o = (src && typeof src === 'object' && !Array.isArray(src)) ? src : {};
    const sr = (o.rappels && typeof o.rappels === 'object' && !Array.isArray(o.rappels)) ? o.rappels : {};
    let delais = (Array.isArray(sr.delais) ? sr.delais : [])
      .map(x => Math.round(Number(x)))
      .filter(x => Number.isFinite(x) && x >= 1 && x <= MAX_DELAI);
    delais = [...new Set(delais)].sort((a, b) => b - a).slice(0, MAX_DELAIS);
    if (!delais.length) delais = DEFAUTS.rappels.delais.slice();
    const sm = (o.modeles && typeof o.modeles === 'object' && !Array.isArray(o.modeles)) ? o.modeles : {};
    const modeles = {};
    Object.keys(DEFAUTS.modeles).forEach(k => { const v = texte(sm[k], MAX_MODELE).trim(); modeles[k] = v ? dft(v, MODELES_LIVRES[k]) : DEFAUTS.modeles[k]; });
    return {
      rappels: { actif: sr.actif === true, delais, canal: CANAUX.includes(sr.canal) ? sr.canal : DEFAUTS.rappels.canal },
      modeles,
      organisateur: texte(o.organisateur, MAX_ORG).trim()
    };
  }
  let cacheReg = { src: false, val: null };
  function reg() {
    const src = (typeof D !== 'undefined' && D && D.reglages && typeof D.reglages === 'object') ? D.reglages.rdvPlus : undefined;
    if (cacheReg.src !== src) cacheReg = { src, val: validerReglages(src) };
    return cacheReg.val;
  }
  function ecrireReglages(maj) {
    if (typeof D === 'undefined' || !D) return;
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    D.reglages.rdvPlus = validerReglages(maj);   /* objet neuf : le cache se renouvelle */
    sauver();
  }

  /* ---------- lecture d'un rendez-vous ---------- */
  function tRdv(c) {
    const q = c && c.rdv && typeof c.rdv === 'object' ? c.rdv.quand : null;
    if (typeof q !== 'string' || !ISO_MIN.test(q)) return 0;
    const t = new Date(q).getTime();
    return Number.isFinite(t) ? t : 0;
  }
  function faits(c) {
    const l = c && c.rdv && Array.isArray(c.rdv.rappelsFaits) ? c.rdv.rappelsFaits : [];
    return l.map(x => Math.round(Number(x))).filter(x => Number.isFinite(x) && x >= 1 && x <= MAX_DELAI);
  }
  function presence(c) {
    const p = c && c.rdv && typeof c.rdv === 'object' ? c.rdv.presence : '';
    return PRESENCES.includes(p) ? p : '';
  }
  const lieuRdv = c => texte((c.rdv || {}).lieu, 120).trim();
  const objetRdv = c => texte((c.rdv || {}).objet, 160).trim();
  const nomClient = c => String((c && (c.nom || c.entreprise)) || '').trim() || (EN ? 'there' : 'Bonjour');
  const nomFiche = c => (typeof nomContact === 'function' ? nomContact(c) : String((c && (c.entreprise || c.nom)) || 'Sans nom'));
  const joignable = c => (c.desinscrit !== true && c.etape !== 'perdu');
  const waDe = c => (typeof numeroWhatsApp === 'function' ? String(numeroWhatsApp(c) || '') : '');
  const mailDe = c => String((c && c.email) || '').trim();

  const dateLongue = t => t ? new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const heureDe = t => t ? new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  const quandCourt = t => t ? new Date(t).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  /* ---------- messages prêts à envoyer ---------- */
  /* Le modèle « jour même » (« nous vous attendons aujourd'hui ») seulement si le rendez-vous tombe le même
     jour de calendrier que l'envoi : à 23 h 30 pour un rendez-vous à 1 h le lendemain, c'est « la veille ». */
  const memeJour = (a, b) => { const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };
  const modeleAuto = (delai, t, n) => (Number(delai) >= SEUIL_VEILLE || !t || !memeJour(t, Number.isFinite(n) ? n : Date.now()) ? 'veille' : 'rappel');
  function message(c, delai, cle, maintenant) {
    const g = reg(), t = tRdv(c);
    const k = cle && g.modeles[cle] ? cle : modeleAuto(delai, t, maintenant);
    const v = {
      client: nomClient(c),
      date: dateLongue(t),
      heure: heureDe(t),
      lieu: lieuRdv(c),
      prestataire: g.organisateur || String(((D.reglages || {}).identite || {}).entreprise || '').trim()
    };
    return g.modeles[k].replace(/\{\{(\w+)\}\}/g, (m, n) => (VARS.includes(n) ? v[n] : m));
  }

  /* Rappels dont le délai est atteint et qui ne sont pas marqués faits.
     Une seule ligne par rendez-vous : le délai le plus urgent parmi ceux atteints. */
  function aEnvoyer(maintenant) {
    const n = Number.isFinite(maintenant) ? maintenant : Date.now();
    const g = reg();
    if (!g.rappels.actif) return [];
    const out = [];
    (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => {
      const t = tRdv(c);
      if (!t || t <= n || !joignable(c) || presence(c)) return;
      const f = faits(c);
      const atteints = g.rappels.delais.filter(d => n >= t - d * H);
      const restants = atteints.filter(d => !f.includes(d));
      if (!restants.length) return;
      const delai = Math.min.apply(null, restants);
      out.push({ id: c.id, delai, quand: t, canal: g.rappels.canal, modele: modeleAuto(delai, t, n), message: message(c, delai, null, n) });
    });
    return out.sort((a, b) => a.quand - b.quand);
  }

  function marquerEnvoye(id, delai, maintenant) {
    const c = contact(id), t = tRdv(c), n = Number.isFinite(maintenant) ? maintenant : Date.now();
    if (!c || !t) return false;
    const g = reg(), d = Math.round(Number(delai));
    if (!Number.isFinite(d)) return false;
    /* Tous les délais déjà atteints passent pour faits : un rappel plus ancien n'a plus de sens. */
    const atteints = g.rappels.delais.filter(x => n >= t - x * H);
    const liste = [...new Set(faits(c).concat(atteints, [d]))].sort((a, b) => b - a);
    c.rdv.rappelsFaits = liste;
    c.maj = Date.now();
    journal(c.id, 'note', 'Rappel de rendez-vous marqué envoyé (' + d + ' h avant, ' + (g.rappels.canal === 'email' ? 'e-mail' : 'WhatsApp') + ')');
    sauver();
    return true;
  }

  function noterPresence(id, valeur) {
    const c = contact(id);
    if (!c || !tRdv(c) || !PRESENCES.includes(valeur)) return false;
    c.rdv.presence = valeur;
    c.maj = Date.now();
    journal(c.id, 'note', valeur === 'venu' ? 'Rendez-vous : le client est venu' : 'Rendez-vous : le client ne s’est pas présenté');
    sauver();
    return true;
  }

  /* ---------- export .ics (RFC 5545) ---------- */
  const octets = s => (window.TextEncoder ? new TextEncoder().encode(s).length : String(s).length);
  /* Échappement RFC 5545 : antislash, point-virgule, virgule, retours à la ligne. */
  function echapIcs(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }
  /* Pliage à 75 octets : les lignes suivantes commencent par une espace, jamais au milieu d'un caractère. */
  function plier(ligne) {
    const s = String(ligne == null ? '' : ligne);
    if (octets(s) <= 75) return s;
    const sorties = [];
    let cur = '', len = 0;
    for (const ch of s) {
      const n = octets(ch);
      if (len + n > 75) { sorties.push(cur); cur = ' ' + ch; len = 1 + n; }
      else { cur += ch; len += n; }
    }
    sorties.push(cur);
    return sorties.join('\r\n');
  }
  const deuxCh = n => String(n).padStart(2, '0');
  const utc = t => { const d = new Date(t); return '' + d.getUTCFullYear() + deuxCh(d.getUTCMonth() + 1) + deuxCh(d.getUTCDate()) + 'T' + deuxCh(d.getUTCHours()) + deuxCh(d.getUTCMinutes()) + deuxCh(d.getUTCSeconds()) + 'Z'; };
  const uidRdv = c => 'rdv-' + String(c.id).replace(/[^\w-]/g, '') + '@crm.local';

  function vevent(c, maintenant) {
    const t = tRdv(c);
    if (!t) return [];
    const g = reg(), objet = objetRdv(c), lieu = lieuRdv(c);
    const titre = 'RDV · ' + nomFiche(c) + (objet ? ' · ' + objet : '');
    const desc = [objet ? 'Objet : ' + objet : '', lieu ? 'Lieu : ' + lieu : '',
      g.organisateur ? 'Avec : ' + g.organisateur : '', 'Fiche client dans le CRM'].filter(Boolean).join('\n');
    return ['BEGIN:VEVENT',
      'UID:' + uidRdv(c),
      'DTSTAMP:' + utc(maintenant),
      'DTSTART:' + utc(t),
      'DTEND:' + utc(t + DUREE_MIN * 60e3),
      'SUMMARY:' + echapIcs(titre),
      'LOCATION:' + echapIcs(lieu),
      'DESCRIPTION:' + echapIcs(desc),
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + echapIcs(titre),
      'END:VALARM',
      'END:VEVENT'];
  }
  function calendrier(contacts, maintenant) {
    const n = Number.isFinite(maintenant) ? maintenant : Date.now();
    const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CRM//RDV//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
      .concat(contacts.reduce((a, c) => a.concat(vevent(c, n)), []))
      .concat(['END:VCALENDAR']);
    return lignes.map(plier).join('\r\n') + '\r\n';
  }
  const icsRdv = (id, maintenant) => { const c = contact(id); return c && tRdv(c) ? calendrier([c], maintenant) : ''; };
  function rdvAVenir(maintenant) {
    const n = Number.isFinite(maintenant) ? maintenant : Date.now();
    return (Array.isArray(D.contacts) ? D.contacts : []).filter(c => tRdv(c) > n).sort((a, b) => tRdv(a) - tRdv(b));
  }
  const icsTous = maintenant => calendrier(rdvAVenir(maintenant), maintenant);

  function telechargerIcs(nom, texteIcs) {
    if (!texteIcs) { toast('Aucun rendez-vous daté à exporter'); return false; }
    const u = URL.createObjectURL(new Blob([texteIcs], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = u; a.download = nom; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    return true;
  }
  const nomFichier = s => (String(s || 'rendez-vous').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'rendez-vous');

  /* ---------- rapport « Rendez-vous » (chiffres mesurés seulement) ---------- */
  function rapport(maintenant) {
    const n = Number.isFinite(maintenant) ? maintenant : Date.now();
    const debut = n - 30 * JOUR_MS;
    const cs = Array.isArray(D.contacts) ? D.contacts : [];
    const passes = cs.filter(c => { const t = tRdv(c); return t && t >= debut && t <= n; });
    const venus = passes.filter(c => presence(c) === 'venu').length;
    const absents = passes.filter(c => presence(c) === 'absent').length;
    const notes = venus + absents;
    const futurs = rdvAVenir(n);
    const compte = (liste, f) => { const m = {}; liste.forEach(c => { const k = f(c) || '—'; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    return {
      passes: passes.length, venus, absents, notes, nonRenseignes: passes.length - notes,
      tauxAbsence: notes ? Math.round(1000 * absents / notes) / 10 : null,
      aVenir: futurs.length, prochain: futurs.length ? tRdv(futurs[0]) : 0,
      parLieu: compte(passes, lieuRdv), parSource: compte(passes, c => String(c.source || '').trim())
    };
  }

  /* ---------- interface : liste des rappels (vue Agenda) ---------- */
  function lienMessage(c, msg) {
    const g = reg(), wa = waDe(c), mail = mailDe(c);
    const pref = g.rappels.canal === 'email' ? (mail ? 'mail' : (wa ? 'wa' : '')) : (wa ? 'wa' : (mail ? 'mail' : ''));
    if (pref === 'wa') return '<a class="btn btn--petit btn--lime" href="https://wa.me/' + esc(wa) + '?text=' + esc(encodeURIComponent(msg)) + '" target="_blank" rel="noopener noreferrer">Ouvrir WhatsApp</a>';
    if (pref === 'mail') return '<a class="btn btn--petit btn--lime" href="mailto:' + esc(encodeURIComponent(mailDe(c))) + '?subject=' + esc(encodeURIComponent(OBJET_MAIL)) + '&body=' + esc(encodeURIComponent(msg)) + '">Ouvrir l’e-mail</a>';
    return '<span class="tag tag--alerte">Ni numéro ni e-mail sur la fiche</span>';
  }
  function ligneRappel(x) {
    const c = contact(x.id);
    if (!c) return '';
    return '<div class="rp-rappel" data-rp-ligne="' + esc(c.id) + '">' +
      '<div class="rp-rappel__t"><b><a href="#/contact/' + esc(c.id) + '">' + esc(nomFiche(c)) + '</a></b>' +
      '<small>' + esc(quandCourt(x.quand)) + (lieuRdv(c) ? ' · ' + esc(lieuRdv(c)) : '') + ' · rappel ' + esc(String(x.delai)) + ' h avant · modèle ' + esc(x.modele === 'veille' ? 'la veille' : 'le jour même') + '</small></div>' +
      '<textarea class="champ rp-msg" readonly rows="3" data-rp-msg="' + esc(c.id) + '" aria-label="Message prêt à envoyer">' + esc(x.message) + '</textarea>' +
      '<div class="actions rp-rappel__a">' + lienMessage(c, x.message) +
      '<button type="button" class="btn btn--petit" data-rp-copier="' + esc(c.id) + '">Copier le message</button>' +
      '<button type="button" class="btn btn--petit" data-rp-fait="' + esc(c.id) + '" data-rp-delai="' + esc(String(x.delai)) + '">Marquer envoyé</button>' +
      '<button type="button" class="btn btn--petit" data-rp-ics="' + esc(c.id) + '">Ajouter à mon agenda</button>' +
      '</div></div>';
  }
  function blocRappels() {
    const g = reg();
    if (!g.rappels.actif) {
      return '<section class="bloc rp-agenda"><h2>Rappels de rendez-vous</h2>' +
        '<p class="vide">Les rappels sont désactivés. <a href="#/reglages">Les activer dans les réglages</a> : le CRM préparera les messages, tu les enverras toi-même.</p></section>';
    }
    const l = aEnvoyer();
    return '<section class="bloc rp-agenda"><h2>Rappels à envoyer <span class="tag' + (l.length ? ' tag--lime' : '') + '" data-rp-nb>' + l.length + '</span></h2>' +
      '<p class="vide rp-note">Rien n’est envoyé automatiquement : le CRM prépare le message, tu l’ouvres et tu l’envoies. Délais : ' +
      esc(g.rappels.delais.map(d => d + ' h').join(' · ')) + ' · canal préféré : ' + esc(g.rappels.canal === 'email' ? 'e-mail' : 'WhatsApp') + '.</p>' +
      '<div class="rp-liste">' + (l.map(ligneRappel).join('') || '<p class="vide">Aucun rappel à envoyer pour l’instant.</p>') + '</div></section>';
  }
  function blocRapport() {
    const r = rapport();
    const tab = (titre, lignes) => '<table class="table rp-table"><thead><tr><th>' + titre + '</th><th>Rendez-vous</th></tr></thead><tbody>' +
      (lignes.map(([k, n]) => '<tr><td>' + esc(k) + '</td><td>' + n + '</td></tr>').join('') || '<tr><td colspan="2">Aucun</td></tr>') + '</tbody></table>';
    return '<section class="bloc rp-rapport"><h2>Rendez-vous <button type="button" class="btn btn--petit" data-rp-ics-tous>Exporter tous mes RDV</button></h2>' +
      '<div class="rp-kpis">' +
      '<div class="kpi"><span class="mono">30 derniers jours</span><b data-rp-k="passes">' + r.passes + '</b><small>rendez-vous datés et passés</small></div>' +
      '<div class="kpi"><span class="mono">Taux d’absence</span><b data-rp-k="taux">' + (r.tauxAbsence == null ? '—' : r.tauxAbsence.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %') + '</b><small>' + (r.notes ? r.absents + ' absence' + (r.absents > 1 ? 's' : '') + ' sur ' + r.notes + ' présence' + (r.notes > 1 ? 's' : '') + ' notée' + (r.notes > 1 ? 's' : '') : 'aucune présence notée : rien à mesurer') + '</small></div>' +
      '<div class="kpi"><span class="mono">Venus</span><b data-rp-k="venus">' + r.venus + '</b><small>' + r.nonRenseignes + ' sans présence notée</small></div>' +
      '<div class="kpi"><span class="mono">À venir</span><b data-rp-k="avenir">' + r.aVenir + '</b><small>' + (r.prochain ? 'prochain ' + esc(quandCourt(r.prochain)) : 'aucun rendez-vous daté') + '</small></div>' +
      '</div><div class="rp-tables">' + tab('Lieu', r.parLieu) + tab('Source', r.parSource) + '</div>' +
      '<p class="vide rp-note">Chiffres mesurés sur les rendez-vous datés des fiches. Un rendez-vous marqué « tenu » ou « manqué » par les boutons d’origine de la fiche efface sa date : il ne compte plus ici. Pour mesurer, utilise « Venu » / « Absent » du bloc « RDV + ».</p></section>';
  }
  function injecterAgenda() {
    const vue = $('#vue');
    if (!vue || $('.rp-agenda', vue)) return;
    const g = $('.agenda', vue);
    const html = blocRappels() + blocRapport();
    if (g) g.insertAdjacentHTML('beforebegin', html); else vue.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- interface : fiche contact ---------- */
  function blocFiche(c) {
    const g = reg(), t = tRdv(c), n = Date.now(), p = presence(c), f = faits(c);
    const passe = t <= n;
    const restants = g.rappels.delais.filter(d => !f.includes(d));
    let html = '<section class="bloc rp-fiche"><h2>RDV + <span class="tag">' + esc(quandCourt(t)) + '</span></h2>' +
      '<div class="actions rp-fiche__a"><button type="button" class="btn btn--petit btn--lime" data-rp-ics="' + esc(c.id) + '">Ajouter à mon agenda</button></div>';
    if (!g.rappels.actif) html += '<p class="vide">Rappels désactivés. <a href="#/reglages">Les activer</a>.</p>';
    else if (passe) html += '<p class="vide">Rendez-vous passé : plus de rappel à envoyer.</p>';
    else html += '<p class="vide">Rappels prévus : ' + (restants.length ? esc(restants.map(d => d + ' h avant').join(' · ')) : 'aucun, tous marqués envoyés') +
      (f.length ? ' · déjà marqués envoyés : ' + esc(f.map(d => d + ' h').join(' · ')) : '') +
      '. Ils apparaissent dans <a href="#/agenda">l’agenda</a> quand le délai est atteint.</p>';
    if (passe) {
      html += '<div class="rp-presence"><span class="mono">Le client est-il venu ?</span>' +
        '<div class="actions"><button type="button" class="btn btn--petit' + (p === 'venu' ? ' btn--lime' : '') + '" data-rp-presence="venu" data-rp-c="' + esc(c.id) + '">Venu</button>' +
        '<button type="button" class="btn btn--petit' + (p === 'absent' ? ' btn--danger' : '') + '" data-rp-presence="absent" data-rp-c="' + esc(c.id) + '">Absent</button>' +
        (p ? '<span class="tag' + (p === 'venu' ? ' tag--lime' : ' tag--alerte') + '" data-rp-etat>' + (p === 'venu' ? 'Venu' : 'Absent') + '</span>' : '') + '</div></div>';
      if (p === 'absent') {
        const msg = message(c, 0, 'absence');
        html += '<div class="rp-rappel rp-rappel--absence"><div class="rp-rappel__t"><b>Message après absence</b><small>prêt à envoyer, à relire avant</small></div>' +
          '<textarea class="champ rp-msg" readonly rows="3" data-rp-msg="' + esc(c.id) + '" aria-label="Message après absence">' + esc(msg) + '</textarea>' +
          '<div class="actions rp-rappel__a">' + lienMessage(c, msg) +
          '<button type="button" class="btn btn--petit" data-rp-copier="' + esc(c.id) + '">Copier le message</button></div></div>';
      }
    }
    return html + '</section>';
  }
  function injecterFiche(id) {
    const c = contact(id), vue = $('#vue');
    if (!c || !vue || $('.rp-fiche', vue) || !tRdv(c)) return;
    const h = $$('section.bloc > h2', vue).find(x => /^\s*Rendez-vous/.test(x.firstChild ? x.firstChild.textContent : ''));
    if (!h) return;
    h.closest('section').insertAdjacentHTML('afterend', blocFiche(c));
  }

  /* ---------- interface : réglages ---------- */
  function injecterReglages() {
    const vue = $('#vue');
    if (!vue || $('.rp-reg', vue)) return;
    const g = reg();
    const delais = [...new Set(DELAIS_OFFERTS.concat(g.rappels.delais))].sort((a, b) => b - a);
    const html = '<section class="bloc rp-reg" id="rdv-plus"><h2>Rappels de rendez-vous</h2>' +
      '<p class="vide rp-note">Le CRM prépare les messages de rappel ; c’est toi qui les envoies, depuis WhatsApp ou ton e-mail. Rien ne part tout seul.</p>' +
      '<label class="rp-case"><input type="checkbox" data-rp-actif ' + (g.rappels.actif ? 'checked' : '') + '> Activer les rappels de rendez-vous</label>' +
      '<div class="rp-reg__g">' +
      '<div class="rp-champ"><span class="mono">Délais avant le rendez-vous</span><div class="rp-delais">' +
      delais.map(d => '<label class="rp-case"><input type="checkbox" data-rp-delai="' + d + '" ' + (g.rappels.delais.includes(d) ? 'checked' : '') + '> ' + d + ' h</label>').join('') +
      '</div><small class="vide">' + MAX_DELAIS + ' délais au plus. Par défaut 24 h et 2 h.</small></div>' +
      '<label class="rp-champ"><span class="mono">Canal préféré</span><select class="champ" data-rp-canal>' +
      '<option value="whatsapp"' + (g.rappels.canal === 'whatsapp' ? ' selected' : '') + '>WhatsApp</option>' +
      '<option value="email"' + (g.rappels.canal === 'email' ? ' selected' : '') + '>E-mail</option></select></label>' +
      '<label class="rp-champ"><span class="mono">Prestataire affiché dans les messages</span><input class="champ" data-rp-org maxlength="' + MAX_ORG + '" value="' + esc(g.organisateur) + '" placeholder="Ex. Clinique Azur"></label>' +
      Object.keys(DEFAUTS.modeles).map(k => '<label class="rp-champ rp-champ--large"><span class="mono">' + esc(NOM_MODELE[k]) + '</span>' +
        '<textarea class="champ" data-rp-modele="' + k + '" rows="3" maxlength="' + MAX_MODELE + '">' + esc(g.modeles[k]) + '</textarea></label>').join('') +
      '</div><p class="vide rp-note">Variables : <code>{{client}}</code> <code>{{date}}</code> <code>{{heure}}</code> <code>{{lieu}}</code> <code>{{prestataire}}</code>. Un rappel de ' + SEUIL_VEILLE + ' h ou plus utilise le modèle « la veille », en dessous celui « du jour même » (si le rendez-vous tombe un autre jour que l’envoi, c’est « la veille »).</p>' +
      '<div class="actions"><button type="button" class="btn btn--lime" data-rp-reg-ok>Enregistrer</button></div></section>';
    const g2 = $('.grille2', vue);
    if (g2) g2.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
    const rp = $('.rp-reg', vue);
    if (rp && !$('.rp-ical', vue)) { rp.insertAdjacentHTML('afterend', htmlAgenda()); agendaCharger(); }
  }
  /* ---------- lien d'abonnement d'agenda (Google Agenda, Apple, Outlook), fonction Edge crm-ical ----------
     Le jeton n'est montré qu'à sa création (la base n'en garde que l'empreinte) : il vit ici, en mémoire, jusqu'au
     rechargement de la page, jamais dans D ni dans le localStorage. Sans Compte.rpc (copie locale, migration absente),
     le bloc explique qu'il faut le compte en ligne et n'appelle rien. */
  const AG = { jeton: '', etat: null, charge: false, occupe: false };
  const agendaEnLigne = () => !!(window.Compte && typeof Compte.rpc === 'function' && typeof Compte.rpcPermis === 'function'
    && Compte.rpcPermis('crm_agenda_lien_etat') && typeof Compte.urlAgenda === 'function');
  const fI = (g, v) => (I18 && typeof I18.f === 'function' ? I18.f(g, v) : g.replace(/\{(\d+)\}/g, (x, k) => (v[k] == null ? '' : String(v[k]))));
  const dateLisible = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  async function agendaRpc(nom, args) {
    try { const r = await Compte.rpc(nom, args || {}); return r && !r.error && r.data && r.data.ok ? r.data : null; } catch (e) { return null; }
  }
  async function agendaCharger() {
    if (!agendaEnLigne() || AG.charge) return;
    AG.charge = true;
    AG.etat = await agendaRpc('crm_agenda_lien_etat');
    if (!AG.etat) AG.etat = { ok: false };
    peindreAgenda();
  }
  function htmlAgendaEtat() {
    if (!agendaEnLigne()) return '<p class="vide rp-note">Disponible une fois connecté à ton compte en ligne.</p>';
    const e = AG.etat;
    if (!e) return '<p class="vide rp-note">Chargement…</p>';
    if (!e.ok) return '<p class="vide rp-note">Lien d’agenda indisponible pour le moment. Réessaie plus tard.</p>';
    const url = AG.jeton ? Compte.urlAgenda(AG.jeton) : '';
    let h = '';
    if (url) {
      h += '<label class="rp-champ rp-champ--large"><span class="mono">Ton lien d’agenda</span>' +
        '<input class="champ rp-ical__url" data-rp-ical-url readonly translate="no" value="' + esc(url) + '"></label>' +
        '<p class="vide rp-note">Garde ce lien pour toi : toute personne qui l’a voit tes rendez-vous. Il ne sera plus affiché après le rechargement de la page.</p>';
    } else if (e.actif) {
      h += '<p class="rp-note" translate="no">' + esc(fI('Lien actif depuis le {0}.', [dateLisible(e.cree_le)])) + ' ' +
        esc(e.dernier_acces ? fI('Dernière lecture par l’agenda : {0}.', [dateLisible(e.dernier_acces)]) : fI('Aucune lecture par un agenda pour l’instant.', [])) + '</p>' +
        '<p class="vide rp-note">Le lien n’est affiché qu’à sa création. Perdu ? Régénère-le : l’ancien cesse de fonctionner.</p>';
    }
    h += '<div class="actions">';
    if (!e.actif) h += '<button type="button" class="btn btn--lime" data-rp-ical="creer"' + (AG.occupe ? ' disabled' : '') + '>Créer mon lien d’agenda</button>';
    else {
      if (url) h += '<button type="button" class="btn btn--lime" data-rp-ical="copier">Copier le lien</button>';
      h += '<button type="button" class="btn" data-rp-ical="regenerer"' + (AG.occupe ? ' disabled' : '') + '>Régénérer le lien</button>' +
        '<button type="button" class="btn" data-rp-ical="revoquer"' + (AG.occupe ? ' disabled' : '') + '>Désactiver le lien</button>';
    }
    return h + '</div>';
  }
  function htmlAgenda() {
    return '<section class="bloc rp-ical" id="agenda-google"><h2>Google Agenda</h2>' +
      '<p class="vide rp-note">Tes rendez-vous du CRM s’affichent dans Google Agenda, Apple Calendrier ou Outlook grâce à un lien secret. Sens unique : le CRM envoie, l’agenda affiche. Google relit le lien de lui-même : un changement peut mettre plusieurs heures à apparaître.</p>' +
      '<p class="vide rp-note">Ce qui part dans l’agenda : l’objet du rendez-vous, le nom du contact, le lieu et l’heure. Jamais le téléphone, l’e-mail ni les notes.</p>' +
      '<div data-rp-ical-etat>' + htmlAgendaEtat() + '</div>' +
      '<ol class="rp-ical__etapes">' +
      '<li>Crée ton lien, puis copie-le.</li>' +
      '<li>Sur un ordinateur, ouvre Google Agenda (calendar.google.com). À gauche, à côté de « Autres agendas », clique sur « + », puis « À partir de l’URL ».</li>' +
      '<li>Colle le lien et valide. Tes rendez-vous apparaissent sous « Autres agendas », sur l’ordinateur comme sur le téléphone.</li>' +
      '</ol></section>';
  }
  function peindreAgenda() {
    const z = $('[data-rp-ical-etat]');
    if (z) z.innerHTML = htmlAgendaEtat();
  }
  async function actionAgenda(quoi) {
    if (!agendaEnLigne() || AG.occupe) return;
    if (quoi === 'copier') {
      const u = $('[data-rp-ical-url]'), v = u ? u.value : '';
      if (!v) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(() => toast('Lien copié')).catch(() => { u.focus(); u.select(); toast('Copie impossible : le lien est sélectionné'); });
      else { u.focus(); u.select(); toast('Copie impossible : le lien est sélectionné'); }
      return;
    }
    if (quoi === 'regenerer' && !confirm('Régénérer le lien ? L’ancien cessera de fonctionner : il faudra coller le nouveau dans Google Agenda.')) return;
    if (quoi === 'revoquer' && !confirm('Désactiver le lien ? L’agenda abonné ne recevra plus tes rendez-vous.')) return;
    AG.occupe = true; peindreAgenda();
    if (quoi === 'revoquer') {
      const r = await agendaRpc('crm_agenda_lien_revoquer');
      AG.occupe = false;
      if (r) { AG.jeton = ''; AG.etat = { ok: true, actif: false }; toast('Lien d’agenda désactivé'); } else toast('Action impossible pour le moment');
      peindreAgenda(); return;
    }
    let fuseau = '';
    try { fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const r = await agendaRpc('crm_agenda_lien_creer', { p_langue: EN ? 'en' : 'fr', p_fuseau: fuseau });
    AG.occupe = false;
    if (r && typeof r.jeton === 'string' && Compte.urlAgenda(r.jeton)) {
      AG.jeton = r.jeton; AG.etat = { ok: true, actif: true, cree_le: new Date().toISOString(), dernier_acces: null };
      toast(quoi === 'regenerer' ? 'Nouveau lien créé : l’ancien ne fonctionne plus' : 'Lien d’agenda créé');
    } else toast('Création du lien impossible pour le moment');
    peindreAgenda();
  }

  function enregistrerReglages() {
    const s = $('.rp-reg');
    if (!s) return;
    const delais = $$('[data-rp-delai]', s).filter(x => x.checked).map(x => Number(x.dataset.rpDelai));
    if (delais.length > MAX_DELAIS) { toast(MAX_DELAIS + ' délais au plus'); return; }
    const modeles = {};
    Object.keys(DEFAUTS.modeles).forEach(k => { const x = $('[data-rp-modele="' + k + '"]', s); modeles[k] = x ? x.value : ''; });
    const vides = Object.keys(modeles).filter(k => !modeles[k].trim());
    ecrireReglages({
      rappels: { actif: $('[data-rp-actif]', s).checked, delais, canal: ($('[data-rp-canal]', s) || {}).value },
      modeles, organisateur: ($('[data-rp-org]', s) || {}).value || ''
    });
    toast('Rappels de rendez-vous enregistrés' + (delais.length ? '' : ' · aucun délai coché : 24 h et 2 h remis') + (vides.length ? ' · ' + vides.length + ' modèle(s) vide(s) remis au texte d’origine' : ''));
    route();
  }

  /* ---------- un seul écouteur délégué (CSP : aucun onclick dans le HTML) ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-rp-reg-ok],[data-rp-copier],[data-rp-fait],[data-rp-ics],[data-rp-ics-tous],[data-rp-presence],[data-rp-ical]');
    if (!t) return;
    if (t.dataset.rpIcal) { actionAgenda(t.dataset.rpIcal); return; }
    if (t.dataset.rpRegOk !== undefined) { enregistrerReglages(); return; }
    if (t.dataset.rpIcsTous !== undefined) {
      const l = rdvAVenir();
      if (!l.length) { toast('Aucun rendez-vous à venir à exporter'); return; }
      if (telechargerIcs('rendez-vous.ics', icsTous())) toast(l.length + ' rendez-vous exporté' + (l.length > 1 ? 's' : ''));
      return;
    }
    if (t.dataset.rpIcs) {
      const c = contact(t.dataset.rpIcs);
      if (c && telechargerIcs('rdv-' + nomFichier(nomFiche(c)) + '.ics', icsRdv(c.id))) toast('Fichier agenda téléchargé : ouvre-le pour l’ajouter');
      return;
    }
    if (t.dataset.rpCopier) {
      const z = $('[data-rp-msg="' + CSS.escape(t.dataset.rpCopier) + '"]', t.closest('.rp-rappel') || document);
      const texteMsg = z ? z.value : '';
      if (!texteMsg) { toast('Message vide'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texteMsg).then(() => toast('Message copié')).catch(() => { if (z) { z.focus(); z.select(); } toast('Copie impossible : le texte est sélectionné'); });
      else { if (z) { z.focus(); z.select(); } toast('Copie impossible : le texte est sélectionné'); }
      return;
    }
    if (t.dataset.rpFait) {
      const c0 = contact(t.dataset.rpFait), av = c0 && c0.rdv && typeof c0.rdv === 'object' ? { f: Array.isArray(c0.rdv.rappelsFaits) ? c0.rdv.rappelsFaits.slice() : c0.rdv.rappelsFaits, maj: c0.maj } : null;
      if (marquerEnvoye(t.dataset.rpFait, t.dataset.rpDelai)) {
        const ev = D.evenements[D.evenements.length - 1];
        route();
        /* Clic par erreur : « Annuler » remet le rappel à envoyer (rien n'est parti : c'est une simple coche). */
        toastAction('Rappel marqué envoyé', 'Annuler', () => {
          const c = contact(c0.id); if (!c || !c.rdv || typeof c.rdv !== 'object' || !av) return;
          if (av.f === undefined) delete c.rdv.rappelsFaits; else c.rdv.rappelsFaits = av.f;
          c.maj = av.maj;
          if (ev) D.evenements = D.evenements.filter(e => e.id !== ev.id);
          sauver(); route(); toast('Annulé : rappel de nouveau à envoyer');
        });
      }
      return;
    }
    if (t.dataset.rpPresence) {
      if (noterPresence(t.dataset.rpC, t.dataset.rpPresence)) { toast(t.dataset.rpPresence === 'venu' ? 'Présence notée' : 'Absence notée'); route(); }
    }
  });

  /* ---------- branchements ---------- */
  CRM.on('chargement', () => {
    /* Données réparées en mémoire au chargement : une valeur corrompue ne fait jamais planter l'app. */
    if (D && D.reglages && typeof D.reglages === 'object' && !Array.isArray(D.reglages) && D.reglages.rdvPlus !== undefined) D.reglages.rdvPlus = validerReglages(D.reglages.rdvPlus);
    (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => {
      if (!c || !c.rdv || typeof c.rdv !== 'object') return;
      if (c.rdv.rappelsFaits !== undefined) { const f = faits(c); if (f.length) c.rdv.rappelsFaits = [...new Set(f)].sort((a, b) => b - a); else delete c.rdv.rappelsFaits; }
      if (c.rdv.presence !== undefined && !PRESENCES.includes(c.rdv.presence)) c.rdv.presence = '';
    });
  });
  /* Un rendez-vous redaté repart de zéro : les rappels déjà marqués et la présence ne valent plus. */
  CRM.on('rdv', ({ c, type }) => {
    if (type !== 'fixe' || !c || !c.rdv || typeof c.rdv !== 'object') return;
    delete c.rdv.rappelsFaits;
    if (c.rdv.presence !== undefined) c.rdv.presence = '';
  });
  CRM.on('rendu', ({ vue, param }) => {
    if (vue === 'contact') injecterFiche(param);
    else if (vue === 'agenda') injecterAgenda();
    else if (vue === 'reglages') injecterReglages();
  });

  /* Accès pour les tests et d'autres modules (lecture et calcul ; les écritures passent par l'interface). */
  window.RdvPlus = { reglages: reg, valider: validerReglages, aEnvoyer, message, marquerEnvoye, noterPresence, presence, faits,
    ics: icsRdv, icsTous, plier, echapIcs, rapport, rdvAVenir, SEUIL_VEILLE };
})();
