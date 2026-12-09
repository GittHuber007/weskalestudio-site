/* CRM Weskale · page publique de réservation. Sans connexion, sans cookie, sans traceur. */
import { utcEnMur, decalage, libelleDecalage } from './creneaux.js';
import { h, appel, slugDeLaPage, langueDeLaPage, verifierChamps, fuseauVisiteur, suivreHauteur } from './outils.js';

const TXT = {
  fr: {
    titre: 'Prendre rendez-vous', avec: n => 'avec ' + n, duree: d => 'Durée : ' + d + ' min',
    jour: 'Choisissez un jour', heure: 'Choisissez une heure', aucun: 'Aucun créneau libre pour le moment. Revenez plus tard ou utilisez un autre moyen de contact.',
    fuseau: (f, o) => 'Heures affichées dans le fuseau de ' + f + ' (' + o + ').', chezVous: h => 'Chez vous : ' + h,
    infos: 'Vos coordonnées', nom: 'Nom et prénom', tel: 'Téléphone ou WhatsApp', email: 'E-mail', message: 'Message (facultatif)',
    unDesDeux: 'Indiquez au moins un téléphone ou un e-mail.',
    accord: n => 'J’accepte que ' + n + ' utilise ces informations pour gérer ce rendez-vous et me recontacter à son sujet.',
    rappels: 'J’accepte de recevoir un rappel de ce rendez-vous (WhatsApp, SMS ou e-mail). Facultatif.',
    confid: 'Politique de confidentialité', envoyer: 'Réserver ce créneau', envoi: 'Envoi…', changer: 'Changer',
    okTitre: 'Demande de rendez-vous enregistrée', okTexte: (q, n) => q + '. ' + n + ' vous confirmera ce rendez-vous.', autre: 'Réserver un autre créneau',
    pied: n => 'Vos informations sont transmises à ' + n + ' par le CRM Weskale. Elles servent uniquement à traiter votre demande.',
    err: { lien_invalide: 'Ce lien de réservation n’est plus valide.', creneau_pris: 'Ce créneau vient d’être pris. Choisissez-en un autre.', trop_de_demandes: 'Trop de demandes depuis votre connexion. Réessayez dans quelques minutes.', trop_rapide: 'Un instant… vérifiez vos informations puis renvoyez.', reseau: 'Connexion impossible. Vérifiez votre réseau puis réessayez.', invalide: 'Une information est incorrecte.', erreur: 'Le service est momentanément indisponible. Réessayez plus tard.', indisponible: 'Le service est momentanément indisponible. Réessayez plus tard.', complet: 'Le service est momentanément indisponible. Réessayez plus tard.', trop_long: 'Votre message est trop long.' },
    champ: { nom: 'Indiquez votre nom.', telephone: 'Indiquez un téléphone valide (ou un e-mail).', email: 'Indiquez un e-mail valide.', message: 'Votre message est trop long.', consentement: 'Cochez la case d’accord pour envoyer votre demande.' },
    reessayer: 'Réessayer', chargement: 'Chargement des créneaux…', loc: 'fr-FR'
  },
  en: {
    titre: 'Book an appointment', avec: n => 'with ' + n, duree: d => 'Duration: ' + d + ' min',
    jour: 'Choose a day', heure: 'Choose a time', aucun: 'No free slot at the moment. Please come back later or use another way to get in touch.',
    fuseau: (f, o) => 'Times shown in the ' + f + ' time zone (' + o + ').', chezVous: h => 'Your time: ' + h,
    infos: 'Your details', nom: 'Full name', tel: 'Phone or WhatsApp', email: 'Email', message: 'Message (optional)',
    unDesDeux: 'Please give at least a phone number or an email.',
    accord: n => 'I agree that ' + n + ' may use this information to manage this appointment and contact me about it.',
    rappels: 'I agree to receive a reminder of this appointment (WhatsApp, SMS or email). Optional.',
    confid: 'Privacy policy', envoyer: 'Book this slot', envoi: 'Sending…', changer: 'Change',
    okTitre: 'Appointment request received', okTexte: (q, n) => q + '. ' + n + ' will confirm this appointment.', autre: 'Book another slot',
    pied: n => 'Your details are sent to ' + n + ' through the Weskale CRM. They are only used to handle your request.',
    err: { lien_invalide: 'This booking link is no longer valid.', creneau_pris: 'This slot has just been taken. Please choose another one.', trop_de_demandes: 'Too many requests from your connection. Please try again in a few minutes.', trop_rapide: 'One moment… check your details and send again.', reseau: 'Cannot connect. Check your network and try again.', invalide: 'Some information is incorrect.', erreur: 'The service is temporarily unavailable. Please try again later.', indisponible: 'The service is temporarily unavailable. Please try again later.', complet: 'The service is temporarily unavailable. Please try again later.', trop_long: 'Your message is too long.' },
    champ: { nom: 'Please enter your name.', telephone: 'Please enter a valid phone number (or an email).', email: 'Please enter a valid email.', message: 'Your message is too long.', consentement: 'Please tick the consent box to send your request.' },
    reessayer: 'Try again', chargement: 'Loading time slots…', loc: 'en-GB'
  }
};

const S = { lang: langueDeLaPage(), slug: slugDeLaPage(), info: null, jour: '', debut: null, ouvert: Date.now(), fini: null, saisie: {} };
const T = () => TXT[S.lang];
const page = document.getElementById('page');
const nomEntreprise = () => (S.info && S.info.nom) || (S.lang === 'fr' ? 'l’entreprise' : 'the business');

/* Heure de l'entreprise calculée par creneaux.js (même code et mêmes corrections que le serveur), puis mise en forme en UTC. */
const fmt = (t, o) => { const w = utcEnMur(S.info.fuseau, t); return new Intl.DateTimeFormat(T().loc, { timeZone: 'UTC', ...o }).format(new Date(Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi))); };
const fmtIci = (t, o) => new Intl.DateTimeFormat(T().loc, o).format(new Date(t));
const decalageTexte = () => libelleDecalage(S.info.fuseau, Date.now());
const villeFuseau = f => f.split('/').pop().replace(/_/g, ' ');

function entete() {
  return h('div', { class: 'haut' },
    h('div', { class: 'marque' }, h('img', { src: '../assets/logo-w-96.png', alt: '', width: 36, height: 36 }), h('b', {}, (S.info && S.info.nom) || 'Weskale CRM')),
    h('div', { class: 'langues', role: 'group', 'aria-label': 'Langue / Language' },
      ['fr', 'en'].map(l => h('button', { type: 'button', 'aria-pressed': S.lang === l ? 'true' : 'false', lang: l, onclick: () => { S.lang = l; dessiner(); } }, l.toUpperCase()))));
}
function pied() {
  const p = h('p', { class: 'pied' }, T().pied(nomEntreprise()));
  if (S.info && S.info.confidentialite) p.append(' ', h('a', { href: S.info.confidentialite, target: '_blank', rel: 'noopener noreferrer' }, T().confid));
  return p;
}

function dessiner() {
  document.documentElement.lang = S.lang;
  document.title = T().titre + (S.info && S.info.nom ? ' · ' + S.info.nom : '');
  if (!S.info) return;
  page.replaceChildren(entete());
  if (S.info.erreur) { page.append(h('div', { class: 'bloc' }, h('p', { role: 'alert' }, T().err[S.info.erreur] || T().err.erreur),
    S.info.erreur !== 'lien_invalide' ? h('button', { class: 'btn btn--sec mt', type: 'button', onclick: charger }, T().reessayer) : null)); return; }
  if (S.fini) return dessinerFin();
  page.append(h('h1', {}, S.info.titre || T().titre), h('p', { class: 'sous' }, [S.info.nom ? T().avec(S.info.nom) : '', T().duree(S.info.duree), S.info.lieu].filter(Boolean).join(' · ')));

  const parJour = new Map();
  S.info.creneaux.forEach(t => { const d = utcEnMur(S.info.fuseau, t).date; if (!parJour.has(d)) parJour.set(d, []); parJour.get(d).push(t); });
  if (!parJour.size) { page.append(h('div', { class: 'bloc' }, h('p', { class: 'vide' }, T().aucun)), pied()); return; }
  if (!parJour.has(S.jour)) S.jour = parJour.keys().next().value;

  const jours = h('div', { class: 'jours', role: 'group', 'aria-label': T().jour },
    [...parJour.entries()].map(([d, l]) => h('button', { type: 'button', class: 'jour', 'aria-pressed': d === S.jour ? 'true' : 'false', onclick: () => { S.jour = d; S.debut = null; dessiner(); } },
      fmt(l[0], { weekday: 'short' }), h('small', {}, fmt(l[0], { day: 'numeric', month: 'short' })))));
  const heures = h('div', { class: 'heures', role: 'group', 'aria-label': T().heure },
    parJour.get(S.jour).map(t => h('button', { type: 'button', class: 'heure', 'aria-pressed': t === S.debut ? 'true' : 'false', onclick: () => { S.debut = t; dessiner(); document.getElementById('formulaire')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
      fmt(t, { hour: '2-digit', minute: '2-digit' }))));
  const ici = fuseauVisiteur(), autreFuseau = ici && ici !== S.info.fuseau && new Date().getTimezoneOffset() !== -decalageMinutes();
  page.append(h('section', { class: 'bloc' }, h('h2', {}, T().jour), jours, h('h2', { class: 'mt' }, T().heure), heures,
    h('p', { class: 'note' }, T().fuseau(villeFuseau(S.info.fuseau), decalageTexte()))));
  if (S.debut != null) page.append(formulaire(autreFuseau));
  page.append(pied());
}
const decalageMinutes = () => decalage(S.info.fuseau, Date.now());

function champ(cle, libelle, attrs, zone) {
  const el = h(zone ? 'textarea' : 'input', { class: 'champ', id: 'f-' + cle, name: cle, ...attrs, value: S.saisie[cle] || '' });
  el.addEventListener('input', () => { S.saisie[cle] = el.value; el.removeAttribute('aria-invalid'); });
  return h('label', { class: 'l', for: 'f-' + cle }, h('span', {}, libelle), el);
}
function formulaire(autreFuseau) {
  const quand = fmt(S.debut, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const accord = h('input', { type: 'checkbox', id: 'f-accord', checked: S.saisie.accord ? true : false, onchange: e => { S.saisie.accord = e.target.checked; } });
  const rappels = h('input', { type: 'checkbox', id: 'f-rappels', checked: S.saisie.rappels ? true : false, onchange: e => { S.saisie.rappels = e.target.checked; } });
  const erreur = h('p', { class: 'erreur', id: 'f-erreur', role: 'alert' });
  const bouton = h('button', { class: 'btn', type: 'submit' }, T().envoyer);
  const f = h('form', { class: 'bloc', id: 'formulaire', novalidate: true, onsubmit: e => { e.preventDefault(); envoyer(bouton, erreur); } },
    h('div', { class: 'resume' }, h('b', {}, quand), autreFuseau ? h('span', { class: 'mono' }, T().chezVous(fmtIci(S.debut, { weekday: 'short', hour: '2-digit', minute: '2-digit' }))) : null,
      h('button', { type: 'button', class: 'btn btn--sec btn--petit', onclick: () => { S.debut = null; dessiner(); } }, T().changer)),
    h('h2', {}, T().infos),
    h('div', { class: 'champs' },
      champ('nom', T().nom, { autocomplete: 'name', maxlength: 80, required: true }),
      h('div', { class: 'champs champs--2' },
        champ('telephone', T().tel, { type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: 30 }),
        champ('email', T().email, { type: 'email', autocomplete: 'email', maxlength: 160 })),
      h('p', { class: 'note note--serre' }, T().unDesDeux),
      champ('message', T().message, { maxlength: 1000, rows: 3 }, true),
      /* Champ piège : invisible pour un humain, rempli par les robots. */
      h('div', { class: 'piege', 'aria-hidden': 'true' }, h('label', {}, 'Site web', h('input', { type: 'text', name: 'site_web', id: 'f-site_web', tabindex: '-1', autocomplete: 'off' }))),
      h('label', { class: 'accord', for: 'f-accord' }, accord, h('span', {}, T().accord(nomEntreprise()))),
      h('label', { class: 'accord', for: 'f-rappels' }, rappels, h('span', {}, T().rappels)),
      bouton, erreur));
  return f;
}

async function envoyer(bouton, erreur) {
  const v = { ...S.saisie, accord: !!S.saisie.accord };
  const faux = verifierChamps(v, false);
  if ((v.message || '').length > 1000) return montrerErreur(erreur, 'message');
  if (faux) return montrerErreur(erreur, faux);
  bouton.disabled = true; bouton.textContent = T().envoi; erreur.textContent = '';
  const corps = { lien: S.slug, type: 'reservation', debut: S.debut, nom: v.nom, telephone: v.telephone || '', email: v.email || '', message: v.message || '',
    lang: S.lang, fuseau_visiteur: fuseauVisiteur(), consentement: { traitement: true, rappels: !!v.rappels },
    site_web: document.getElementById('f-site_web').value, ouvert_ms: Date.now() - S.ouvert };
  const r = await appel('POST', corps);
  if (r.j.ok) { S.fini = { debut: S.debut }; S.saisie = {}; dessiner(); window.scrollTo(0, 0); return; }
  bouton.disabled = false; bouton.textContent = T().envoyer;
  if (r.j.erreur === 'creneau_pris') { S.debut = null; await charger(); const e = document.createElement('p'); e.className = 'erreur'; e.setAttribute('role', 'alert'); e.textContent = T().err.creneau_pris; page.querySelector('.bloc')?.prepend(e); return; }
  if (r.j.erreur === 'invalide' && r.j.champ) return montrerErreur(erreur, r.j.champ);
  erreur.textContent = T().err[r.j.erreur] || T().err.erreur;
}
function montrerErreur(erreur, cle) {
  erreur.textContent = T().champ[cle] || T().err.invalide;
  const id = cle === 'consentement' ? 'f-accord' : 'f-' + cle, el = document.getElementById(id);
  if (el) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'f-erreur'); el.focus(); }
}

function dessinerFin() {
  const q = fmt(S.fini.debut, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' (' + villeFuseau(S.info.fuseau) + ')';
  page.append(h('section', { class: 'bloc ok', role: 'status' }, h('div', { class: 'coche', 'aria-hidden': 'true' }, '✓'), h('h1', {}, T().okTitre), h('p', { class: 'sous' }, T().okTexte(q, nomEntreprise())),
    h('button', { type: 'button', class: 'btn btn--sec mt', onclick: () => { S.fini = null; S.debut = null; S.ouvert = Date.now(); charger(); } }, T().autre)), pied());
}

async function charger() {
  if (!S.slug) { S.info = { erreur: 'lien_invalide' }; dessiner(); return; }
  page.replaceChildren(h('p', { class: 'vide' }, T().chargement));
  const r = await appel('GET', null, S.slug);
  const j = r.j;
  if (!j.ok) { S.info = { erreur: j.erreur === 'lien_invalide' ? 'lien_invalide' : (j.erreur || 'erreur') }; dessiner(); return; }
  if (!j.reservation) { S.info = { erreur: 'lien_invalide', nom: j.nom }; dessiner(); return; }
  S.info = { nom: String(j.nom || '').slice(0, 80), titre: String(j.titre || '').slice(0, 80), lieu: String(j.lieu || '').slice(0, 60), fuseau: j.fuseau, duree: Number(j.duree) || 30,
    confidentialite: /^https:\/\//.test(j.confidentialite || '') ? j.confidentialite : '', creneaux: (Array.isArray(j.creneaux) ? j.creneaux : []).filter(Number.isFinite) };
  try { new Intl.DateTimeFormat('fr', { timeZone: S.info.fuseau }); } catch (e) { S.info.fuseau = 'Africa/Casablanca'; }
  dessiner();
}
suivreHauteur();
charger();
