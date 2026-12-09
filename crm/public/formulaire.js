/* CRM Weskale · formulaire de contact public, à ouvrir par lien ou à intégrer en iframe.
   Paramètres d'adresse : l (lien public, obligatoire), lang (fr|en), source (ex. site, instagram, vitrine ; 40 caractères max),
   entete=0 (masque le logo et le titre, pour une intégration discrète). */
import { h, appel, slugDeLaPage, langueDeLaPage, verifierChamps, fuseauVisiteur, suivreHauteur } from './outils.js';

const TXT = {
  fr: { titre: 'Nous contacter', sous: n => 'Votre message arrive directement chez ' + n + '.', nom: 'Nom et prénom', entreprise: 'Entreprise (facultatif)', tel: 'Téléphone ou WhatsApp', email: 'E-mail',
    message: 'Votre demande', unDesDeux: 'Indiquez au moins un téléphone ou un e-mail.', accord: n => 'J’accepte que ' + n + ' utilise ces informations pour répondre à ma demande.',
    envoyer: 'Envoyer', envoi: 'Envoi…', okTitre: 'Message envoyé', okTexte: n => n + ' a bien reçu votre demande et vous recontactera.', autre: 'Envoyer un autre message', confid: 'Politique de confidentialité',
    pied: n => 'Vos informations sont transmises à ' + n + ' par le CRM Weskale. Elles servent uniquement à traiter votre demande.', reessayer: 'Réessayer', chargement: 'Chargement…',
    err: { lien_invalide: 'Ce formulaire n’est plus actif.', trop_de_demandes: 'Trop de demandes depuis votre connexion. Réessayez dans quelques minutes.', trop_rapide: 'Un instant… vérifiez vos informations puis renvoyez.', reseau: 'Connexion impossible. Vérifiez votre réseau puis réessayez.', invalide: 'Une information est incorrecte.', erreur: 'Le service est momentanément indisponible. Réessayez plus tard.', indisponible: 'Le service est momentanément indisponible. Réessayez plus tard.', complet: 'Le service est momentanément indisponible. Réessayez plus tard.', trop_long: 'Votre message est trop long.' },
    champ: { nom: 'Indiquez votre nom.', telephone: 'Indiquez un téléphone valide (ou un e-mail).', email: 'Indiquez un e-mail valide.', message: 'Écrivez votre demande (1 000 caractères au plus).', entreprise: 'Nom d’entreprise trop long.', consentement: 'Cochez la case d’accord pour envoyer votre demande.' } },
  en: { titre: 'Contact us', sous: n => 'Your message goes straight to ' + n + '.', nom: 'Full name', entreprise: 'Company (optional)', tel: 'Phone or WhatsApp', email: 'Email',
    message: 'Your request', unDesDeux: 'Please give at least a phone number or an email.', accord: n => 'I agree that ' + n + ' may use this information to answer my request.',
    envoyer: 'Send', envoi: 'Sending…', okTitre: 'Message sent', okTexte: n => n + ' has received your request and will get back to you.', autre: 'Send another message', confid: 'Privacy policy',
    pied: n => 'Your details are sent to ' + n + ' through the Weskale CRM. They are only used to handle your request.', reessayer: 'Try again', chargement: 'Loading…',
    err: { lien_invalide: 'This form is no longer active.', trop_de_demandes: 'Too many requests from your connection. Please try again in a few minutes.', trop_rapide: 'One moment… check your details and send again.', reseau: 'Cannot connect. Check your network and try again.', invalide: 'Some information is incorrect.', erreur: 'The service is temporarily unavailable. Please try again later.', indisponible: 'The service is temporarily unavailable. Please try again later.', complet: 'The service is temporarily unavailable. Please try again later.', trop_long: 'Your message is too long.' },
    champ: { nom: 'Please enter your name.', telephone: 'Please enter a valid phone number (or an email).', email: 'Please enter a valid email.', message: 'Please write your request (1,000 characters max).', entreprise: 'Company name is too long.', consentement: 'Please tick the consent box to send your request.' } }
};
const q = new URLSearchParams(location.search);
const S = { lang: langueDeLaPage(), slug: slugDeLaPage(), info: null, fini: false, ouvert: Date.now(), saisie: {},
  source: /^[\w -]{1,40}$/.test(q.get('source') || '') ? q.get('source') : 'site', entete: q.get('entete') !== '0' };
const T = () => TXT[S.lang];
const page = document.getElementById('page');
const nomEntreprise = () => (S.info && S.info.nom) || (S.lang === 'fr' ? 'l’entreprise' : 'the business');

function langues() {
  return h('div', { class: 'langues', role: 'group', 'aria-label': 'Langue / Language' },
    ['fr', 'en'].map(l => h('button', { type: 'button', 'aria-pressed': S.lang === l ? 'true' : 'false', lang: l, onclick: () => { S.lang = l; dessiner(); } }, l.toUpperCase())));
}
function pied() {
  const p = h('p', { class: 'pied' }, T().pied(nomEntreprise()));
  if (S.info && S.info.confidentialite) p.append(' ', h('a', { href: S.info.confidentialite, target: '_blank', rel: 'noopener noreferrer' }, T().confid));
  return p;
}
function champ(cle, libelle, attrs, zone) {
  const el = h(zone ? 'textarea' : 'input', { class: 'champ', id: 'f-' + cle, name: cle, ...attrs, value: S.saisie[cle] || '' });
  el.addEventListener('input', () => { S.saisie[cle] = el.value; el.removeAttribute('aria-invalid'); });
  return h('label', { class: 'l', for: 'f-' + cle }, h('span', {}, libelle), el);
}

function dessiner() {
  document.documentElement.lang = S.lang;
  document.title = T().titre + (S.info && S.info.nom ? ' · ' + S.info.nom : '');
  if (!S.info) return;
  page.replaceChildren(S.entete ? h('div', { class: 'haut' }, h('div', { class: 'marque' }, h('img', { src: '../assets/logo-w-96.png', alt: '', width: 36, height: 36 }), h('b', {}, S.info.nom || 'Weskale CRM')), langues()) : h('div', { class: 'haut' }, h('span'), langues()));
  if (S.info.erreur) { page.append(h('div', { class: 'bloc' }, h('p', { role: 'alert' }, T().err[S.info.erreur] || T().err.erreur),
    S.info.erreur !== 'lien_invalide' ? h('button', { class: 'btn btn--sec mt', type: 'button', onclick: charger }, T().reessayer) : null)); return; }
  if (S.fini) {
    page.append(h('section', { class: 'bloc ok', role: 'status' }, h('div', { class: 'coche', 'aria-hidden': 'true' }, '✓'), h('h1', {}, T().okTitre), h('p', { class: 'sous' }, T().okTexte(nomEntreprise())),
      h('button', { type: 'button', class: 'btn btn--sec mt', onclick: () => { S.fini = false; S.ouvert = Date.now(); dessiner(); } }, T().autre)), pied());
    return;
  }
  if (S.entete) page.append(h('h1', {}, T().titre), h('p', { class: 'sous' }, T().sous(nomEntreprise())));
  const accord = h('input', { type: 'checkbox', id: 'f-accord', checked: S.saisie.accord ? true : false, onchange: e => { S.saisie.accord = e.target.checked; } });
  const erreur = h('p', { class: 'erreur', id: 'f-erreur', role: 'alert' });
  const bouton = h('button', { class: 'btn', type: 'submit' }, T().envoyer);
  page.append(h('form', { class: 'bloc', novalidate: true, onsubmit: e => { e.preventDefault(); envoyer(bouton, erreur); } },
    h('div', { class: 'champs' },
      h('div', { class: 'champs champs--2' }, champ('nom', T().nom, { autocomplete: 'name', maxlength: 80, required: true }), champ('entreprise', T().entreprise, { autocomplete: 'organization', maxlength: 100 })),
      h('div', { class: 'champs champs--2' }, champ('telephone', T().tel, { type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: 30 }), champ('email', T().email, { type: 'email', autocomplete: 'email', maxlength: 160 })),
      h('p', { class: 'note note--serre' }, T().unDesDeux),
      champ('message', T().message, { maxlength: 1000, rows: 4, required: true }, true),
      h('div', { class: 'piege', 'aria-hidden': 'true' }, h('label', {}, 'Site web', h('input', { type: 'text', name: 'site_web', id: 'f-site_web', tabindex: '-1', autocomplete: 'off' }))),
      h('label', { class: 'accord', for: 'f-accord' }, accord, h('span', {}, T().accord(nomEntreprise()))),
      bouton, erreur)), pied());
}

async function envoyer(bouton, erreur) {
  const v = { ...S.saisie, accord: !!S.saisie.accord };
  let faux = verifierChamps(v, true);
  if (!faux && (v.message || '').length > 1000) faux = 'message';
  if (!faux && (v.entreprise || '').length > 100) faux = 'entreprise';
  if (faux) return montrerErreur(erreur, faux);
  bouton.disabled = true; bouton.textContent = T().envoi; erreur.textContent = '';
  const r = await appel('POST', { lien: S.slug, type: 'lead', nom: v.nom, entreprise: v.entreprise || '', telephone: v.telephone || '', email: v.email || '', message: v.message,
    lang: S.lang, source: S.source, fuseau_visiteur: fuseauVisiteur(), consentement: { traitement: true, rappels: false },
    site_web: document.getElementById('f-site_web').value, ouvert_ms: Date.now() - S.ouvert });
  if (r.j.ok) { S.fini = true; S.saisie = {}; dessiner(); return; }
  bouton.disabled = false; bouton.textContent = T().envoyer;
  if (r.j.erreur === 'invalide' && r.j.champ) return montrerErreur(erreur, r.j.champ);
  erreur.textContent = T().err[r.j.erreur] || T().err.erreur;
}
function montrerErreur(erreur, cle) {
  erreur.textContent = T().champ[cle] || T().err.invalide;
  const el = document.getElementById(cle === 'consentement' ? 'f-accord' : 'f-' + cle);
  if (el) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'f-erreur'); el.focus(); }
}

async function charger() {
  if (!S.slug) { S.info = { erreur: 'lien_invalide' }; dessiner(); return; }
  page.replaceChildren(h('p', { class: 'vide' }, T().chargement));
  const r = await appel('GET', null, S.slug), j = r.j;
  if (!j.ok || !j.formulaire) { S.info = { erreur: !j.ok && j.erreur !== 'lien_invalide' ? (j.erreur || 'erreur') : 'lien_invalide' }; dessiner(); return; }
  S.info = { nom: String(j.nom || '').slice(0, 80), confidentialite: /^https:\/\//.test(j.confidentialite || '') ? j.confidentialite : '' };
  dessiner();
}
suivreHauteur();
charger();
