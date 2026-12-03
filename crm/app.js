/* CRM Weskale Studio · V1 locale (données de démonstration dans le navigateur). */
'use strict';

const ETAPES = [
  ['a-contacter', 'À contacter'], ['contacte', 'Contacté, sans réponse'], ['nouveau', 'Nouveau message'], ['a-revoir', 'À revoir'], ['lien', 'Lien envoyé'], ['rdv', 'Rendez-vous'],
  ['appel', 'Appel tenu'], ['devis', 'Devis envoyé'], ['signe', 'Devis signé'], ['production', 'En production'],
  ['livre', 'Livré'], ['suivi', 'Client suivi'], ['perdu', 'Perdu']
];
const SOURCES = ['Instagram', 'WhatsApp', 'Prospection', 'Prospection mail', 'Pub Meta', 'Site', 'Recommandation', 'Appel', "Appel d'offres"];
const FERMES = ['perdu', 'livre', 'suivi'];
const AVANT = ['a-contacter', 'contacte'];
const MAX_COL = 40;
const DEVISES = ['USD', 'MAD', 'EUR'];
const CLE = 'wkcrm-v1';
const JOUR = 864e5;

/* ---------- outils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const nomEtape = k => (ETAPES.find(e => e[0] === k) || [k, esc(k)])[1];
const debutJour = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
const fmtDate = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) : '';
const fmtHeure = t => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtMontant = (v, d) => {
  if (!v) return '';
  const n = Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
  return d === 'USD' ? n + ' $' : d === 'EUR' ? n + ' €' : n + ' MAD';
};
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); }

/* ---------- données ---------- */
let D;
async function chargerWeskale() {
  try { const r = await fetch('donnees-weskale.json', { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) {}
  return null;
}
/* Liens Instagram et site vérifiés : appliqués par id, sans toucher au reste des données du navigateur. */
async function appliquerCorrectionsLiens() {
  let k = null;
  try { const r = await fetch('corrections-liens.json', { cache: 'no-store' }); if (r.ok) k = await r.json(); } catch (e) {}
  if (!k || !Array.isArray(k.liens) || D.correctionsLiens === k.version) return;
  let n = 0;
  k.liens.forEach(x => { const c = D.contacts.find(y => y.id === x.id); if (!c) return;
    ['instagram', 'site'].forEach(f => { if (x[f] !== undefined && x[f] !== c[f]) { c[f] = x[f]; n++; } }); });
  D.correctionsLiens = k.version; if (n) toast(n + ' liens Instagram et site mis à jour (vérifiés le ' + (k.verifie_le || '') + ')');
}
/* Nettoyage défensif : seules des valeurs connues entrent dans l'affichage (protège contre une sauvegarde piégée). */
const ID_OK = /^[\w-]{1,64}$/;
function nettoyer(n) {
  if (!n || typeof n !== 'object') return vide();
  ['contacts', 'taches', 'evenements', 'appels', 'desinscrits', 'modeles'].forEach(k => { if (!Array.isArray(n[k])) n[k] = []; });
  const etapes = ETAPES.map(e => e[0]), issues = ISSUES.map(i => i[0]), corresp = {};
  n.contacts = n.contacts.filter(c => c && typeof c === 'object').map(c => {
    if (typeof c.id !== 'string' || !ID_OK.test(c.id)) { const nid = uid(); corresp[c.id] = nid; c.id = nid; }
    if (!etapes.includes(c.etape)) c.etape = 'a-contacter';
    if (c.devise && !DEVISES.includes(c.devise)) c.devise = 'MAD';
    if (c.valeur != null && c.valeur !== '' && !Number.isFinite(Number(c.valeur))) c.valeur = 0;
    if (!Array.isArray(c.tags)) c.tags = [];
    return c;
  });
  const idsC = new Set(n.contacts.map(c => c.id));
  const lien = x => { if (x.contact in corresp) x.contact = corresp[x.contact]; return x; };
  ['taches', 'evenements', 'appels'].forEach(k => { n[k] = n[k].filter(x => x && typeof x === 'object').map(lien).map(x => { if (typeof x.id !== 'string' || !ID_OK.test(x.id)) x.id = uid(); if (x.contact != null && !idsC.has(x.contact) && k !== 'taches') x.contact = null; return x; }); });
  n.appels.forEach(a => { if (!issues.includes(a.issue)) a.issue = 'joint'; if (a.duree != null && !Number.isFinite(Number(a.duree))) a.duree = 0; });
  n.modeles = n.modeles.filter(m => m && typeof m === 'object').map(m => ({ titre: String(m.titre ?? ''), texte: String(m.texte ?? '') }));
  n.desinscrits = n.desinscrits.filter(x => typeof x === 'string' || typeof x === 'number').map(String);
  if (n.metiers != null) n.metiers = Array.isArray(n.metiers) ? n.metiers.filter(x => typeof x === 'string') : [];
  return n;
}
const vide = () => ({ contacts: [], taches: [], evenements: [], desinscrits: [], appels: [], version: 1, origine: 'compte' });
async function charger() {
  if (window.Compte) {
    /* Version en ligne : un compte autorisé, un espace par compte, lecture obligatoire avant toute écriture. */
    await Compte.exigerConnexion();
    Compte.surFusion = donnees => { D = nettoyer(donnees); route(); toast('Modifications d’un autre appareil fusionnées'); };
    D = nettoyer((await Compte.preparer()) || vide());
  } else {
    let local = null; try { local = JSON.parse(localStorage.getItem(CLE)); } catch (e) {}
    D = local;
    if (!D || !Array.isArray(D.contacts)) { const w = await chargerWeskale(); D = w || demo(); }
    D = nettoyer(D);
  }
  migrerAppels();
  if (!window.Compte || Compte.role === 'proprietaire') await appliquerCorrectionsLiens();
  /* Contacts déjà passés en « Devis envoyé » sans date : la date prend le jour où la carte a été déplacée. */
  D.contacts.filter(c => c.etape === 'devis' && !(c.projet && c.projet.devisEnvoi)).forEach(c => { projetDe(c).devisEnvoi = versIso(c.maj || Date.now()); journal(c.id, 'note', 'Date d’envoi du devis mise au ' + fmtDate(enMs(c.projet.devisEnvoi)) + ' (automatique)'); });
  D.contacts.filter(c => c.projet).forEach(automatismes);
  if (window.Compte) { Compte.finChargement(D); majPastille(); }
  else sauver();
  document.querySelector('.nav__demo').textContent = window.Compte ? '' : (D.origine === 'donnees-weskale' ? 'Données Weskale · ' + (D.compile_le || '').slice(0, 10) : 'Données de démonstration');
}
function sauver() {
  if (window.Compte) { if (Compte.user) Compte.enregistrer(D); }
  else { try { localStorage.setItem(CLE, JSON.stringify(D)); } catch (e) { toast('Sauvegarde impossible dans ce navigateur'); } }
  majPastille();
}

function demo() {
  const n = Date.now(), c = [], t = [], ev = [];
  const ajout = (nom, entreprise, pays, source, etape, valeur, devise, tags, joursCree, extra = {}) => {
    const id = uid();
    c.push({ id, nom, entreprise, pays, source, etape, valeur, devise, tags, email: '', telephone: '', instagram: '', notes: '', cree: n - joursCree * JOUR, maj: n - joursCree * JOUR / 2, accord: false, desinscrit: false, alcool: false, ...extra });
    ev.push({ id: uid(), contact: id, type: 'creation', texte: 'Contact créé · source ' + source, quand: n - joursCree * JOUR });
    return id;
  };
  const a = ajout('Sara B. (démo)', 'Clinique Azur (démo)', 'Émirats', 'Instagram', 'rdv', 4500, 'USD', ['clinique', 'agent vocal'], 3);
  const b = ajout('Youssef K. (démo)', 'Pâtisserie Lune (démo)', 'Maroc', 'Pub Meta', 'nouveau', 0, 'MAD', ['commerce'], 1);
  const cc = ajout('Claire D. (démo)', 'Institut Lumen (démo)', 'Suisse', 'Prospection', 'lien', 3800, 'EUR', ['beauté'], 5);
  const d = ajout('Marc V. (démo)', 'Agence Rive (démo)', 'Belgique', 'Recommandation', 'devis', 6900, 'USD', ['site', 'SEO'], 9);
  const e = ajout('Nadia R. (démo)', 'Bijoux Atlas (démo)', 'Maroc', 'Prospection', 'appel', 6000, 'USD', ['bijouterie'], 7);
  const f = ajout('Omar T. (démo)', 'Restaurant Cèdre (démo)', 'France', 'Site', 'signe', 2400, 'EUR', ['restaurant'], 14);
  const g = ajout('Lina M. (démo)', 'Boutique Ivoire (démo)', 'Maroc', 'WhatsApp', 'production', 18000, 'MAD', ['e-commerce'], 21);
  const h = ajout('Paul S. (démo)', 'Cabinet Orée (démo)', 'France', 'Instagram', 'a-revoir', 0, 'EUR', ['dentiste'], 2);
  ajout('Inès F. (démo)', 'Spa Mirage (démo)', 'Émirats', 'Instagram', 'perdu', 0, 'USD', ['refus'], 12);
  ajout('Hugo L. (démo)', 'Studio Fauve (démo)', 'France', 'Recommandation', 'livre', 3200, 'EUR', ['vidéo'], 30);
  const tache = (contact, titre, dans) => t.push({ id: uid(), contact, titre, echeance: debutJour(n + dans * JOUR) + 10 * 36e5, fait: false, cree: n });
  tache(a, "Préparer l'appel : besoins de la clinique", 0);
  tache(b, 'Répondre au message (pub Meta)', 0);
  tache(cc, 'Relance 1 · lien de réservation', -1);
  tache(d, 'Relancer le devis', 1);
  tache(e, 'Envoyer le devis bijouterie', 2);
  tache(g, 'Livrer la maquette produit', 4);
  ev.push({ id: uid(), contact: a, type: 'message', texte: 'Instagram : « Bonjour, on cherche à automatiser la prise de rendez-vous. »', quand: n - 3 * JOUR + 36e5 });
  ev.push({ id: uid(), contact: a, type: 'etape', texte: 'Étape : Lien envoyé → Rendez-vous', quand: n - 2 * JOUR });
  ev.push({ id: uid(), contact: d, type: 'note', texte: 'Devis envoyé par WhatsApp, appel prévu après lecture.', quand: n - 1 * JOUR });
  return { contacts: c, taches: t, evenements: ev, desinscrits: [], version: 1 };
}

const contact = id => D.contacts.find(x => x.id === id);
function journal(contactId, type, texte) { D.evenements.push({ id: uid(), contact: contactId, type, texte, quand: Date.now() }); }
function changerEtape(c, etape, silencieux, sansSauver) {
  if (c.etape === etape) return;
  const avant = c.etape, majAvant = c.maj, signeAvant = c.signeLe;
  const projetAvant = c.projet ? JSON.parse(JSON.stringify(c.projet)) : undefined;
  const tachesAvant = new Set(D.taches.map(t => t.id)), evtsAvant = D.evenements.length;
  journal(c.id, 'etape', 'Étape : ' + nomEtape(c.etape) + ' → ' + nomEtape(etape));
  c.etape = etape; c.maj = Date.now();
  if (etape === 'signe' && !c.signeLe) c.signeLe = Date.now();
  /* Devis envoyé sans date : la date d'envoi prend le jour J (modifiable dans la fiche). */
  if (etape === 'devis') { const p = projetDe(c); if (!p.devisEnvoi) { p.devisEnvoi = versIso(Date.now()); journal(c.id, 'note', 'Date d’envoi du devis mise au ' + fmtDate(enMs(p.devisEnvoi)) + ' (automatique)'); } }
  /* Étapes client : le suivi s'ouvre et les tâches automatiques se créent, quel que soit le chemin (glisser, fiche, lot, appel). */
  if (ETAPES_CLIENT.includes(etape)) automatismes(c);
  if (!sansSauver) sauver();
  if (!silencieux) toastAction((c.entreprise || c.nom || 'Contact') + ' → ' + nomEtape(etape), 'Annuler', () => {
    c.etape = avant; c.maj = majAvant;
    if (signeAvant === undefined) delete c.signeLe; else c.signeLe = signeAvant;
    if (projetAvant === undefined) delete c.projet; else c.projet = projetAvant;
    D.taches = D.taches.filter(t => t.contact !== c.id || tachesAvant.has(t.id));
    D.evenements.splice(evtsAvant);
    sauver(); route(); toast('Annulé : retour à ' + nomEtape(avant));
  });
}
function toastAction(m, label, fn) {
  const t = $('#toast'); t.innerHTML = esc(m) + ' <button class="toast__btn">' + esc(label) + '</button>'; t.hidden = false;
  t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 6000);
}
function tachesOuvertes() { return D.taches.filter(t => !t.fait); }
function majPastille() {
  const fin = debutJour(Date.now()) + JOUR;
  const n = tachesOuvertes().filter(t => t.echeance < fin).length;
  $('#nbTaches').textContent = n || '';
}

/* ---------- suivi client : devis, paiements, projet, après-vente ---------- */
const ELEMENTS = [['photos', 'Photos des pièces'], ['textes', 'Textes et informations'], ['inventaire', 'Liste des pièces (inventaire)'], ['domaine', 'Accès au nom de domaine'], ['logo', 'Logo et charte']];
const JALONS = [['maquette', 'Maquette présentée'], ['retouches1', 'Retouches, série 1'], ['retouches2', 'Retouches, série 2'], ['miseEnLigne', 'Mise en ligne']];
const ETAPES_CLIENT = ['devis', 'signe', 'production', 'livre', 'suivi'];
const enMs = s => s ? new Date(s + 'T10:00').getTime() : 0;
const versIso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const plusMois = (s, m) => { const d = new Date(s + 'T10:00'); d.setMonth(d.getMonth() + m); return d.getTime(); };
function projetDe(c) {
  if (!c.projet) c.projet = {};
  const p = c.projet;
  if (p.devisValidite == null) p.devisValidite = 30;
  if (p.hebergementMois == null) p.hebergementMois = 12;
  if (p.acompte == null && c.valeur) p.acompte = Math.round(c.valeur / 2);
  if (p.solde == null && c.valeur) p.solde = c.valeur - (p.acompte || 0);
  p.elements = p.elements || {};
  return p;
}
const finDevis = p => p.devisEnvoi ? enMs(p.devisEnvoi) + (p.devisValidite ?? 30) * JOUR : 0;
const finHebergement = p => p.miseEnLigne ? plusMois(p.miseEnLigne, p.hebergementMois ?? 12) : 0;
const familleAuto = a => String(a || '').split('-')[0];
function tacheAuto(c, cle, titre, echeance) {
  const sig = titre + '|' + echeance;
  const siennes = D.taches.filter(t => t.contact === c.id && t.auto && familleAuto(t.auto) === cle);
  const ouvertes = siennes.filter(t => !t.fait);
  ouvertes.slice(1).forEach(t => { t.fait = true; t.auto = cle; });   /* anciens doublons (clé qui changeait avec le n° ou la date) */
  const ex = ouvertes[0] || siennes[0];
  if (ex) {
    ex.auto = cle;
    /* Mise à jour seulement si le calcul a changé : un report manuel (+1 j) n'est pas écrasé à chaque ouverture. */
    if (!ex.fait && ex.autoSig !== sig) { ex.titre = titre; if (ex.autoSig) ex.echeance = echeance; ex.autoSig = sig; }
    return false;
  }
  if (((c.projet || {}).autosSupprimees || []).includes(cle)) return false;
  D.taches.push({ id: uid(), contact: c.id, titre, echeance, fait: false, cree: Date.now(), auto: cle, autoSig: sig });
  return true;
}
function automatismes(c) {
  const p = projetDe(c);
  if (p.devisEnvoi && !p.acomptePaye && !['perdu'].includes(c.etape)) {
    const fin = finDevis(p), rel = Math.max(enMs(p.devisEnvoi) + 3 * JOUR, fin - 7 * JOUR);
    if (tacheAuto(c, 'devis', 'Relancer le devis' + (p.devisNum ? ' n° ' + p.devisNum : '') + ' (expire le ' + fmtDate(fin) + ')', rel)) journal(c.id, 'tache', 'Relance du devis planifiée avant son échéance');
  }
  if (c.etape === 'signe' && !p.acomptePaye) tacheAuto(c, 'acompte', 'Envoyer le lien de paiement de l\'acompte (' + fmtMontant(p.acompte, c.devise) + ')', Date.now());
  if (p.miseEnLigne && Number(p.hebergementMois ?? 12) > 0) {
    const fin = finHebergement(p);
    if (tacheAuto(c, 'hebergement', 'Hébergement offert : fin le ' + fmtDate(fin) + ' ' + new Date(fin).getFullYear() + ', proposer la suite', fin - 30 * JOUR)) journal(c.id, 'tache', 'Rappel de fin d\'hébergement planifié');
  }
}
/* Ce que le client doit maintenant : la même règle pour le Tableau et la page Devis. */
function duClient(c) {
  const p = c.projet; if (!p || c.etape === 'perdu') return [];
  const out = [];
  if (['signe', 'production', 'livre', 'suivi'].includes(c.etape) && !p.acomptePaye && Number(p.acompte) > 0) out.push({ quoi: 'Acompte', montant: Number(p.acompte) });
  if (['livre', 'suivi'].includes(c.etape) && !p.soldePaye && Number(p.solde) > 0) out.push({ quoi: 'Solde', montant: Number(p.solde) });
  return out;
}
function etatArgent(c) {
  const p = c.projet; if (!p) return [];
  const out = [], n = Date.now();
  if (p.devisEnvoi && c.etape === 'devis') { const j = Math.ceil((finDevis(p) - n) / JOUR); out.push({ type: 'devis', txt: j >= 0 ? `Devis ${p.devisNum || ''} : expire dans ${j} j` : `Devis ${p.devisNum || ''} : expiré depuis ${-j} j`, urgent: j <= 7 }); }
  duClient(c).forEach(d => out.push({ type: 'argent', txt: d.quoi + ' à encaisser : ' + fmtMontant(d.montant, c.devise), urgent: true, montant: d.montant }));
  if (p.miseEnLigne) { const j = Math.ceil((finHebergement(p) - n) / JOUR); if (j <= 45) out.push({ type: 'heberg', txt: j >= 0 ? `Hébergement offert : fin dans ${j} j` : `Hébergement offert : terminé depuis ${-j} j`, urgent: true }); }
  return out;
}
function blocSuivi(c) {
  if (!ETAPES_CLIENT.includes(c.etape) && !c.projet) return `<section class="bloc"><h2>Suivi client</h2><p class="vide" style="margin-bottom:10px">S'ouvre à l'envoi du devis.</p><button class="btn btn--petit" data-ouvrir-suivi>Ouvrir le suivi client</button></section>`;
  const p = projetDe(c);
  const ch = (k, l, type = 'text', extra = '') => `<label><span class="mono">${l}</span><input class="champ" type="${type}" value="${esc(p[k] ?? '')}" data-p="${k}" ${extra}></label>`;
  const paye = (k, l) => `<label class="paye"><input type="checkbox" data-p-paye="${k}" ${p[k] ? 'checked' : ''}> ${l}${p[k] ? ' · le ' + fmtDate(enMs(p[k])) : ''}</label>`;
  const lien = u => /^https?:\/\//i.test(String(u || '').trim()) ? ` <a class="btn btn--petit" href="${esc(String(u).trim())}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : '';
  const fournis = ELEMENTS.filter(([k]) => p.elements[k]).length;
  const etat = etatArgent(c);
  return `<section class="bloc"><h2>Devis et paiements</h2>
    ${etat.length ? `<div class="alertes">${etat.map(a => `<span class="tag ${a.urgent ? 'tag--alerte' : ''}">${esc(a.txt)}</span>`).join('')}</div>` : ''}
    <div class="champs champs--2">
      ${ch('devisNum', 'N° du devis')}${ch('devisEnvoi', 'Envoyé le', 'date')}
      ${ch('devisValidite', 'Validité (jours)', 'number', 'min="1"')}
      <label><span class="mono">Expire le</span><input class="champ" value="${p.devisEnvoi ? fmtDate(finDevis(p)) : ''}" disabled></label>
      ${ch('acompte', 'Acompte (' + c.devise + ')', 'number', 'min="0" step="100"')}${ch('solde', 'Solde (' + c.devise + ')', 'number', 'min="0" step="100"')}
    </div>
    <div class="drapeaux">${paye('acomptePaye', 'Acompte reçu')}${paye('soldePaye', 'Solde reçu')}</div>
    <div class="champs">${ch('devisFichier', 'Fichier du devis')}<label><span class="mono">Lien de paiement</span><div class="duo" style="grid-template-columns:1fr auto"><input class="champ" value="${esc(p.lienPaiement || '')}" data-p="lienPaiement" placeholder="https://…">${lien(p.lienPaiement)}</div></label></div>
  </section>
  <section class="bloc"><h2>Projet <span class="tag">${fournis}/${ELEMENTS.length} éléments reçus</span></h2>
    <div class="champs"><label><span class="mono">Maquette</span><div class="duo" style="grid-template-columns:1fr auto"><input class="champ" value="${esc(p.lienMaquette || '')}" data-p="lienMaquette" placeholder="https://…">${lien(p.lienMaquette)}</div></label></div>
    <p class="mono" style="margin:10px 0 6px">Le client doit fournir</p>
    <div class="drapeaux">${ELEMENTS.map(([k, l]) => `<label><input type="checkbox" data-p-el="${k}" ${p.elements[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <p class="mono" style="margin:12px 0 6px">Étapes (date faite)</p>
    <div class="champs champs--2">${JALONS.map(([k, l]) => ch(k, l, 'date')).join('')}</div>
  </section>
  <section class="bloc"><h2>Après-vente</h2>
    <div class="champs champs--2">${ch('hebergementMois', 'Hébergement offert (mois)', 'number', 'min="0"')}
      <label><span class="mono">Fin de l'hébergement offert</span><input class="champ" value="${p.miseEnLigne ? fmtDate(finHebergement(p)) + ' ' + new Date(finHebergement(p)).getFullYear() : 'à la mise en ligne'}" disabled></label></div>
    <p class="vide" style="margin-top:8px">Un rappel se crée 30 jours avant la fin, pour proposer la suite (hébergement, maintenance).</p>
  </section>`;
}
function brancherSuivi(c) {
  const o = $('[data-ouvrir-suivi]');
  if (o) o.addEventListener('click', () => { projetDe(c); sauver(); route(); });
  if (!c.projet) return;
  const p = c.projet;
  document.querySelectorAll('[data-p]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.p;
    p[k] = el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value.trim();
    /* Acompte modifié à la main : le solde suit, tant qu'il n'est pas payé. */
    if (k === 'acompte' && !p.soldePaye && Number(c.valeur) > 0) p.solde = Math.max(0, Number(c.valeur) - p.acompte);
    if (k === 'devisEnvoi' && p[k]) {
      journal(c.id, 'note', 'Devis ' + (p.devisNum || '') + ' envoyé le ' + fmtDate(enMs(p[k])));
      const o = x => ETAPES.findIndex(e => e[0] === x);
      if (o(c.etape) < o('devis')) changerEtape(c, 'devis', true, true);
    }
    if (JALONS.some(j => j[0] === k) && p[k]) journal(c.id, 'note', (JALONS.find(j => j[0] === k) || [k, k])[1] + ' : ' + fmtDate(enMs(p[k])));
    automatismes(c); c.maj = Date.now(); sauver(); route();
  }));
  document.querySelectorAll('[data-p-paye]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.pPaye; p[k] = el.checked ? versIso(Date.now()) : '';
    if (el.checked) journal(c.id, 'note', (k === 'acomptePaye' ? 'Acompte' : 'Solde') + ' reçu : ' + fmtMontant(k === 'acomptePaye' ? p.acompte : p.solde, c.devise));
    if (el.checked && k === 'acomptePaye' && c.etape === 'signe') changerEtape(c, 'production');
    D.taches.filter(t => t.contact === c.id && !t.fait && k === 'acomptePaye' && ['acompte', 'devis'].includes(familleAuto(t.auto))).forEach(t => t.fait = true);
    c.maj = Date.now(); sauver(); route();
  }));
  document.querySelectorAll('[data-p-el]').forEach(el => el.addEventListener('change', () => {
    p.elements[el.dataset.pEl] = el.checked; c.maj = Date.now(); sauver(); route();
  }));
}

/* ---------- routeur ---------- */
const VUES = { agenda: vAgenda, tableau: vTableau, pipeline: vPipeline, prospection: vProspection, devis: vDevis, contacts: vContacts, contact: vFiche, taches: vTaches, appels: vAppels, suivi: vSuivi, analytics: vAnalytics, reglages: vReglages };
function route() {
  const [r, p] = (location.hash.replace(/^#\/?/, '') || 'tableau').split('/');
  const f = VUES[r] || vTableau;
  document.querySelectorAll('.nav__liens a').forEach(a => { const on = a.dataset.r === (r === 'contact' ? 'contacts' : r); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const meme = route.derniere === location.hash, y = window.scrollY;
  route.derniere = location.hash;
  $('#vue').innerHTML = f(p) || '';
  if (f.apres) f.apres(p);
  window.scrollTo(0, meme ? y : 0);
}

/* ---------- tableau de bord ---------- */
function totauxPipeline(filtre = () => true) {
  const t = {};
  D.contacts.filter(c => !FERMES.includes(c.etape) && c.valeur && filtre(c))
    .forEach(c => t[c.devise] = (t[c.devise] || 0) + Number(c.valeur));
  return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0';
}
function ligneTache(t) {
  const c = contact(t.contact); const fin = debutJour(Date.now());
  const enRetard = !t.fait && t.echeance < fin;
  return `<div class="ligne ligne--tache"><button class="coche ${t.fait ? 'on' : ''}" data-coche="${t.id}" aria-label="Terminer">${t.fait ? '✓' : ''}</button>
    <div class="ligne__t"><b>${esc(t.titre)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(c.entreprise || c.nom)}</a> · ` : (window.Compte && Compte.role !== 'proprietaire' ? '' : '<span class="tag">Weskale</span> ')}<span class="${enRetard ? 'retard' : ''}">${enRetard ? 'en retard · ' : ''}${fmtDate(t.echeance)}</span></small></div>${t.fait ? '' : `<span class="ligne__actions"><button class="mini" data-reporter="${t.id}" title="Reporter à demain">+1 j</button><button class="mini" data-suppr-tache="${t.id}" title="Supprimer" aria-label="Supprimer">×</button></span>`}</div>`;
}
function vTableau() {
  const n = Date.now(), fin = debutJour(n) + JOUR;
  const aujourdhui = tachesOuvertes().filter(t => t.echeance < fin).sort((a, b) => a.echeance - b.echeance);
  const nouveaux = D.contacts.filter(c => c.cree > n - 7 * JOUR).length;
  const rdv = D.contacts.filter(c => c.etape === 'rdv').length;
  const gagnes = D.contacts.filter(c => ['signe', 'production', 'livre', 'suivi'].includes(c.etape)).length;
  const fermes = gagnes + D.contacts.filter(c => c.etape === 'perdu').length;
  const recent = [...D.evenements].filter(e => e.type !== 'creation').sort((a, b) => b.quand - a.quand).slice(0, 8);
  return `<div class="tete"><div><h1>Bonjour <em>${esc((window.Compte && Compte.nom) || (window.Compte ? '' : 'Mehdi'))}</em></h1><p>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
    <div class="actions"><button class="btn" data-chercher>⌕ Rechercher</button><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  ${(() => { const js = joursDepuisSauvegarde(); return !window.Compte && (js === null || js > 7) ? `<div class="bandeau">Dernière sauvegarde : ${js === null ? 'jamais' : 'il y a ' + js + ' jours'}. Tes données ne sont que dans ce navigateur. <button class="btn btn--petit btn--lime" data-sauvegarde>Sauvegarder maintenant</button></div>` : ''; })()}
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">Pipeline ouvert</span><b>${totauxPipeline()}</b><small>hors livrés et perdus</small></div>
    <div class="kpi"><span class="mono">À faire aujourd'hui</span><b>${aujourdhui.length}</b><small>tâches et relances</small></div>
    <div class="kpi"><span class="mono">Rendez-vous</span><b>${rdv}</b><small>contacts à l'étape rendez-vous</small></div>
    <div class="kpi"><span class="mono">Prospection</span><b>${D.contacts.filter(c => c.etape === 'a-contacter').length}</b><small>à contacter · ${D.contacts.filter(c => c.etape === 'contacte').length} sans réponse</small></div>
  </div>
  <div class="grille2">
    <section class="bloc"><h2>Aujourd'hui <a class="btn btn--petit" href="#/taches">Toutes les tâches</a></h2>
      <div class="liste">${aujourdhui.map(ligneTache).join('') || '<p class="vide">Rien d\'urgent aujourd\'hui.</p>'}</div></section>
    <section class="bloc"><h2>Activité récente</h2><div class="liste">${recent.map(e => { const c = contact(e.contact);
      return `<div class="ligne"><div class="ligne__t"><b>${esc(e.texte)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(c.entreprise || c.nom)}</a> · ` : ''}${fmtHeure(e.quand)}</small></div></div>`; }).join('') || '<p class="vide">Aucune activité.</p>'}</div></section>
  </div>
  ${(() => { const items = D.contacts.filter(c => c.projet && c.etape !== 'perdu').flatMap(c => etatArgent(c).map(a => ({ c, ...a })));
    const du = {}; items.filter(a => a.type === 'argent').forEach(a => du[a.c.devise] = (du[a.c.devise] || 0) + Number(a.montant || 0));
    const total = Object.entries(du).map(([d, v]) => fmtMontant(v, d)).join(' · ');
    return `<section class="bloc" style="margin-top:16px"><h2>Argent et échéances ${total ? `<span class="tag tag--lime">À encaisser : ${total}</span>` : ''}</h2><div class="liste">${items.sort((a, b) => b.urgent - a.urgent).map(a => `<div class="ligne cliquable" data-ouvrir="${a.c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(a.c.entreprise || a.c.nom)}</b><small>${esc(a.txt)}</small></div><span class="tag ${a.urgent ? 'tag--alerte' : ''}">${a.type === 'devis' ? 'Devis' : a.type === 'argent' ? 'Paiement' : 'Hébergement'}</span></div>`).join('') || '<p class="vide">Aucun devis, paiement ou hébergement à suivre.</p>'}</div></section>`; })()}
  ${(() => { const r = D.contacts.filter(c => c.rdv && c.rdv.quand && new Date(c.rdv.quand).getTime() >= Date.now() - 2 * 36e5).sort((a, b) => new Date(a.rdv.quand) - new Date(b.rdv.quand)).slice(0, 6);
    return `<section class="bloc" style="margin-top:16px"><h2>Prochains rendez-vous <a class="btn btn--petit" href="#/agenda">Agenda</a></h2><div class="liste">${r.map(c => `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(nomContact(c))}</b><small>${new Date(c.rdv.quand).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(c.rdv.lieu || '')}${c.rdv.objet ? ' · ' + esc(c.rdv.objet) : ''}</small></div></div>`).join('') || '<p class="vide">Aucun rendez-vous daté. Fixe-les dans la fiche du client, bloc « Rendez-vous ».</p>'}</div></section>`; })()}
  <section class="bloc" style="margin-top:16px"><h2>Comptes clés <a class="btn btn--petit" href="#/contacts" data-cles>Voir tout</a></h2><div class="liste">${D.contacts.filter(c => c.cle && c.etape !== 'perdu').sort((a, b) => ETAPES.findIndex(e => e[0] === b.etape) - ETAPES.findIndex(e => e[0] === a.etape)).map(c => {
    const p = D.taches.filter(t => t.contact === c.id && !t.fait).sort((a, b) => a.echeance - b.echeance)[0];
    return `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(c.entreprise)}</b><small>${p ? '→ ' + esc(p.titre) + ' · ' + fmtDate(p.echeance) : esc((c.notes || '').slice(0, 90))}</small></div><span class="tag tag--etape">${nomEtape(c.etape)}</span><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>`; }).join('')}</div></section>
  <section class="bloc" style="margin-top:16px"><h2>Pipeline par étape</h2><div class="liste">${ETAPES.map(([k, l]) => {
    const n2 = D.contacts.filter(c => c.etape === k).length; return n2 ? `<div class="ligne"><div class="ligne__t"><b>${l}</b></div><span class="tag">${n2}</span><small class="mono">${totauxPipeline(c => c.etape === k) === '0' ? '' : totauxPipeline(c => c.etape === k)}</small></div>` : ''; }).join('')}</div></section>`;
}

/* ---------- pipeline ---------- */
const FP = { source: '', pays: '' };
function vPipeline() {
  const pays = [...new Set(D.contacts.map(c => c.pays).filter(Boolean))].sort();
  const ok = c => (!FP.source || c.source === FP.source) && (!FP.pays || c.pays === FP.pays);
  return `<div class="tete"><div><h1>Pipeline</h1><p>Glissez une carte pour changer d'étape.</p></div><div class="actions"><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  <div class="filtres"><select class="champ" data-fp="source"><option value="">Toutes les sources</option>${SOURCES.map(s => `<option ${FP.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
  <select class="champ" data-fp="pays"><option value="">Tous les pays</option>${pays.map(s => `<option ${FP.pays === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
  <p class="vide" style="padding:0 0 12px">Les affaires en cours. Les ${D.contacts.filter(c => AVANT.includes(c.etape)).length} prospects pas encore engagés sont dans <a href="#/prospection">À contacter</a>.</p>
  <div class="kanban">${ETAPES.filter(([k]) => !AVANT.includes(k)).map(([k, l]) => { const cs = D.contacts.filter(c => c.etape === k && ok(c)).sort((a, b) => (b.cle - a.cle) || (b.maj - a.maj));
    return `<div class="col" data-col="${k}"><div class="col__t"><b>${l}<span>${cs.length}</span></b><small>${totauxPipeline(c => c.etape === k && ok(c))}</small></div>
      <div class="col__c">${cs.slice(0, MAX_COL).map(c => { const prochaine = D.taches.filter(t => t.contact === c.id && !t.fait).sort((a, b) => a.echeance - b.echeance)[0];
        return `<a class="carte" draggable="true" data-carte="${c.id}" href="#/contact/${c.id}"><b>${esc(c.entreprise || c.nom)}</b><small>${esc(c.nom)}${c.pays ? ' · ' + esc(c.pays) : ''}</small>
        <div class="carte__bas"><span class="tag">${esc(c.source)}</span><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>
        ${prochaine ? `<small style="margin-top:6px" class="${prochaine.echeance < debutJour(Date.now()) ? 'retard' : ''}">→ ${esc(prochaine.titre)} · ${fmtDate(prochaine.echeance)}</small>` : ''}</a>`; }).join('')}${cs.length > MAX_COL ? `<a class="btn btn--petit" href="#/contacts" data-voir-etape="${k}">+ ${cs.length - MAX_COL} autres dans Contacts</a>` : ''}</div></div>`; }).join('')}</div>`;
}
let kanbanX = 0;
vPipeline.apres = () => {
  let glisse = null, x = null, boucle = null;
  const k = $('.kanban');
  if (k) { k.scrollLeft = kanbanX; k.addEventListener('scroll', () => kanbanX = k.scrollLeft); }
  // Défilement automatique : en glissant une carte près du bord gauche ou droit, les colonnes défilent.
  const defiler = () => {
    if (!glisse || !k) { boucle = null; return; }
    if (x !== null) { const r = k.getBoundingClientRect(), zone = 140;
      if (x > r.right - zone) k.scrollLeft += Math.ceil(18 * (x - (r.right - zone)) / zone) + 4;
      else if (x < r.left + zone) k.scrollLeft -= Math.ceil(18 * ((r.left + zone) - x) / zone) + 4; }
    boucle = requestAnimationFrame(defiler);
  };
  vPipeline.suivi = e => { if (glisse) { x = e.clientX; e.preventDefault(); } };
  if (!vPipeline.branche) { document.addEventListener('dragover', e => vPipeline.suivi && vPipeline.suivi(e)); vPipeline.branche = true; }
  document.querySelectorAll('[data-carte]').forEach(el => {
    el.addEventListener('dragstart', e => { glisse = el.dataset.carte; el.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glisse); if (k) k.style.scrollSnapType = 'none'; if (!boucle) boucle = requestAnimationFrame(defiler); });
    el.addEventListener('dragend', () => { el.classList.remove('drag'); glisse = null; x = null; if (k) k.style.scrollSnapType = ''; });
  });
  document.querySelectorAll('[data-col]').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('survol'); });
    col.addEventListener('dragleave', () => col.classList.remove('survol'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('survol'); const id = glisse || e.dataTransfer.getData('text/plain'); const c = contact(id);
      if (c) { changerEtape(c, col.dataset.col); route(); } glisse = null; });
  });
};

/* ---------- contacts ---------- */
const FC = { q: '', etape: '', source: '', metier: '', pays: '', cles: false, tri: 'maj', sens: -1, limite: 150, sel: new Set() };
const TRIS = { nom: c => nomContact(c).toLowerCase(), etape: c => ETAPES.findIndex(e => e[0] === c.etape), valeur: c => Number(c.valeur) || 0, maj: c => c.maj || c.cree || 0, pays: c => (c.pays || '').toLowerCase() };
function contactsFiltres() {
  const q = FC.q.toLowerCase();
  return D.contacts.filter(c => (!FC.cles || c.cle) && (!FC.etape || c.etape === FC.etape) && (!FC.source || c.source === FC.source) && (!FC.metier || metierDe(c) === FC.metier) && (!FC.pays || paysDe(c) === FC.pays) &&
    (!q || [c.nom, c.entreprise, c.email, c.telephone, c.instagram, c.pays, c.ville, c.notes, (c.tags || []).join(' ')].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => { const f = TRIS[FC.tri], x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * FC.sens; });
}
function vContacts() {
  const cs = contactsFiltres();
  const visibles = new Set(cs.map(c => c.id));
  [...FC.sel].forEach(id => { if (!visibles.has(id)) FC.sel.delete(id); });
  const pays = [...new Set(D.contacts.map(paysDe))].sort();
  const th = (k, l, cl = '') => `<th class="${cl} triable" data-tri="${k}">${l}${FC.tri === k ? (FC.sens > 0 ? ' ↑' : ' ↓') : ''}</th>`;
  const tousCoches = cs.length && cs.slice(0, FC.limite).every(c => FC.sel.has(c.id));
  return `<div class="tete"><div><h1>Contacts</h1><p>${D.contacts.length} contacts · ${cs.length} affichés</p></div>
    <div class="actions"><label class="btn">Importer un CSV<input type="file" accept=".csv,text/csv" data-import hidden></label><button class="btn" data-export>Exporter</button><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  <div class="filtres"><input class="champ" style="flex:1;min-width:200px" placeholder="Rechercher un nom, une entreprise, un tag…" value="${esc(FC.q)}" data-fc="q">
    <select class="champ" data-fc="etape"><option value="">Toutes les étapes</option>${ETAPES.map(([k, l]) => `<option value="${k}" ${FC.etape === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="champ" data-fc="metier"><option value="">Tous les métiers</option>${listeMetiers().map(m => `<option ${FC.metier === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
    <select class="champ" data-fc="pays"><option value="">Tous les pays</option>${pays.map(p => `<option ${FC.pays === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
    <select class="champ" data-fc="source"><option value="">Toutes les sources</option>${SOURCES.map(s => `<option ${FC.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <label class="btn" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-fc-cles ${FC.cles ? 'checked' : ''}> Comptes clés</label></div>
  ${FC.sel.size ? `<div class="barre-sel"><b>${FC.sel.size} sélectionné${FC.sel.size > 1 ? 's' : ''}</b>
    <select class="champ" data-lot="etape"><option value="">Changer l'étape…</option>${ETAPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select class="champ" data-lot="metier"><option value="">Changer le métier…</option>${listeMetiers().map(m => `<option>${esc(m)}</option>`).join('')}</select>
    <input class="champ" placeholder="+ tag, Entrée" data-lot-tag style="width:140px">
    <button class="btn btn--petit" data-lot-relance>Relancer demain</button>
    <button class="btn btn--petit btn--danger" data-lot-suppr>Supprimer</button>
    <button class="btn btn--petit" data-lot-vider>Désélectionner</button></div>` : ''}
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th style="width:34px"><input type="checkbox" data-sel-tous ${tousCoches ? 'checked' : ''} aria-label="Tout sélectionner"></th>${th('nom', 'Contact')}${th('etape', 'Étape')}<th class="cache-m">Métier</th>${th('pays', 'Pays', 'cache-m')}${th('valeur', 'Valeur')}${th('maj', 'Mis à jour', 'cache-m')}</tr></thead><tbody>
  ${cs.slice(0, FC.limite).map(c => `<tr class="cliquable ${FC.sel.has(c.id) ? 'choisi' : ''}" data-ouvrir="${c.id}"><td><input type="checkbox" data-sel="${c.id}" ${FC.sel.has(c.id) ? 'checked' : ''} aria-label="Sélectionner"></td><td><b>${c.cle ? '★ ' : ''}${esc(c.entreprise || c.nom)}</b><small>${esc(c.nom)}${c.ville ? ' · ' + esc(c.villeCourte || c.ville) : ''}${c.desinscrit ? ' · <span class="retard">désinscrit</span>' : ''}</small></td>
    <td><span class="tag tag--etape">${nomEtape(c.etape)}</span></td><td class="cache-m"><small>${esc(metierDe(c))}</small></td><td class="cache-m">${esc(paysDe(c))}</td><td>${fmtMontant(c.valeur, c.devise)}</td><td class="cache-m">${fmtDate(c.maj)}</td></tr>`).join('') ||
    '<tr><td colspan="7" class="vide" style="padding:18px">Aucun contact ne correspond.</td></tr>'}</tbody></table></div>
  ${cs.length > FC.limite ? `<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn" data-plus>Afficher ${Math.min(150, cs.length - FC.limite)} de plus (${cs.length - FC.limite} restants)</button></div>` : ''}`;
}
function vFiche(id) {
  const c = contact(id);
  if (!c) return `<a class="retour" href="#/contacts">← Contacts</a><p class="vide">Contact introuvable.</p>`;
  const fil = D.evenements.filter(e => e.contact === id).sort((a, b) => b.quand - a.quand);
  const ts = D.taches.filter(t => t.contact === id).sort((a, b) => a.fait - b.fait || a.echeance - b.echeance);
  const icone = { note: '✎', etape: '→', creation: '+', message: '✉', tache: '✓' };
  return `<a class="retour" href="#/pipeline">← Pipeline</a>
  <div class="fiche">
    <section class="bloc">
      <div class="ident">${c.cle ? '<span class="tag tag--lime">★ Compte clé</span>' : ''}<h1>${esc(c.entreprise || c.nom)}</h1><p>${esc(c.nom)}${c.priorite ? ' · priorité ' + esc(c.priorite) : ''}</p>${c.site ? `<p><a href="${esc(/^https?:/.test(c.site) ? c.site : 'https://' + c.site)}" target="_blank" rel="noopener noreferrer" style="color:var(--lime)">${esc(c.site.replace(/^https?:\/\//, '').slice(0, 48))} ↗</a></p>` : ''}</div>
      <div class="raccourcis">${actionsRapides(c)}</div>
      <div class="champs">
        <label><span class="mono">Étape</span><select class="champ" data-champ="etape">${ETAPES.map(([k, l]) => `<option value="${k}" ${c.etape === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label><span class="mono">Valeur</span><div class="duo"><input class="champ" type="number" min="0" step="100" value="${esc(c.valeur || '')}" data-champ="valeur"><select class="champ" data-champ="devise">${DEVISES.map(d => `<option ${c.devise === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div></label>
        <label><span class="mono">Nom</span><input class="champ" value="${esc(c.nom)}" data-champ="nom"></label>
        <label><span class="mono">Entreprise</span><input class="champ" value="${esc(c.entreprise)}" data-champ="entreprise"></label>
        <label><span class="mono">Métier</span><select class="champ" data-champ="metier">${listeMetiers().map(m => `<option ${metierDe(c) === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <label><span class="mono">Source</span><select class="champ" data-champ="source">${SOURCES.map(s => `<option ${c.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label><span class="mono">Ville · Pays</span><div class="duo" style="grid-template-columns:1fr 1fr"><input class="champ" value="${esc(c.ville)}" data-champ="ville"><input class="champ" value="${esc(c.pays)}" data-champ="pays"></div></label>
        <label><span class="mono">Site</span><input class="champ" value="${esc(c.site)}" data-champ="site"></label>
        <label><span class="mono">Ce qu'on sait</span><textarea class="champ" style="min-height:110px;resize:vertical" data-champ="notes">${esc(c.notes)}</textarea></label>
        <label><span class="mono">E-mail</span><input class="champ" type="email" value="${esc(c.email)}" data-champ="email"></label>
        <label><span class="mono">Téléphone</span><input class="champ" type="tel" value="${esc(c.telephone)}" data-champ="telephone"></label>
        <label><span class="mono">Instagram</span><input class="champ" value="${esc(c.instagram)}" data-champ="instagram" placeholder="@compte"></label>
        <label><span class="mono">Tags</span><div style="display:flex;flex-wrap:wrap;gap:6px">${(c.tags || []).map((t, i) => `<span class="tag tag--lime">${esc(t)}<button data-suppr-tag="${i}" aria-label="Retirer">×</button></span>`).join('')}
          <input class="champ" style="flex:1;min-width:110px;padding:5px 9px" placeholder="+ tag, Entrée" data-ajout-tag></div></label>
        <div class="drapeaux">
          <label><input type="checkbox" data-champ="accord" ${c.accord ? 'checked' : ''}> Accord pour être recontacté</label>
          <label><input type="checkbox" data-champ="desinscrit" ${c.desinscrit ? 'checked' : ''}> Désinscrit (ne plus contacter)</label>
          <label><input type="checkbox" data-champ="alcool" ${c.alcool ? 'checked' : ''}> Vend de l'alcool (exclu)</label>
        </div>
        <button class="btn btn--danger btn--petit" data-suppr-contact style="align-self:flex-start;margin-top:6px">Supprimer le contact</button>
      </div>
    </section>
    <div style="display:flex;flex-direction:column;gap:16px">
      ${blocRdv(c)}
      ${blocSuivi(c)}
      <section class="bloc"><h2>Tâches et relances <button class="btn btn--petit" data-relances>Planifier 2 relances (48 h)</button></h2>
        <div class="saisie" style="flex-direction:row;flex-wrap:wrap"><input class="champ" style="flex:1;min-width:180px" placeholder="Nouvelle tâche" data-t-titre><input class="champ" type="date" value="${versIso(Date.now())}" data-t-date><button class="btn btn--lime" data-t-ajout>Ajouter</button></div>
        <div class="liste">${ts.map(ligneTache).join('') || '<p class="vide">Aucune tâche.</p>'}</div></section>
      <section class="bloc"><h2>Historique <button class="btn btn--petit" data-noter-appel="${c.id}">☎ Noter un appel</button></h2>
        <div class="saisie"><textarea class="champ" placeholder="Ajouter une note (appel, besoin, objection…)" data-note></textarea><button class="btn btn--lime" style="align-self:flex-end" data-note-ajout>Enregistrer la note</button></div>
        <div class="fil">${fil.map(e => `<div class="evt"><i>${icone[e.type] || '•'}</i><div><p>${esc(e.texte)}</p><small>${fmtHeure(e.quand)}</small></div></div>`).join('')}</div></section>
    </div>
  </div>`;
}
vFiche.apres = id => {
  const c = contact(id); if (!c) return;
  brancherSuivi(c); brancherRdv(c);
  document.querySelectorAll('[data-champ]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.champ;
    if (k === 'etape') { changerEtape(c, el.value); route(); return; }
    const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value.trim();
    if (k === 'desinscrit') {
      const cles = clesContact(c);
      if (v) { journal(c.id, 'note', 'Marqué désinscrit : ne plus contacter.'); const dej = new Set(D.desinscrits.map(normaliserCle)); cles.forEach(x => { if (!dej.has(x)) D.desinscrits.push(x); }); }
      else { if (!confirm('Retirer ' + nomContact(c) + ' de la liste des désinscrits ? Il pourra de nouveau être contacté et importé.')) { el.checked = true; return; }
        D.desinscrits = D.desinscrits.filter(x => !cles.includes(normaliserCle(x))); journal(c.id, 'note', 'Retiré des désinscrits.'); }
    }
    if (k === 'alcool' && v) journal(c.id, 'note', 'Vend de l’alcool : exclu de la prospection et des relances.');
    const ancienne = Number(c.valeur) || 0;
    c[k] = v; c.maj = Date.now();
    /* Valeur modifiée : acompte et solde suivent (même proportion), tant que rien n'est payé. */
    if (k === 'valeur' && c.projet && !c.projet.soldePaye) { const p = c.projet;
      if (!p.acomptePaye) { const part = ancienne > 0 && Number(p.acompte) > 0 ? Number(p.acompte) / ancienne : 0.5; p.acompte = Math.round(v * part); }
      p.solde = Math.max(0, v - (Number(p.acompte) || 0)); automatismes(c); }
    sauver(); toast('Enregistré');
    if (['nom', 'entreprise', 'valeur', 'devise'].includes(k)) route();
  }));
  const tagIn = $('[data-ajout-tag]');
  tagIn.addEventListener('keydown', e => { if (e.key === 'Enter' && tagIn.value.trim()) { c.tags = [...new Set([...(c.tags || []), tagIn.value.trim()])]; sauver(); route(); } });
  document.querySelectorAll('[data-suppr-tag]').forEach(b => b.addEventListener('click', () => { c.tags.splice(+b.dataset.supprTag, 1); sauver(); route(); }));
  $('[data-note-ajout]').addEventListener('click', () => { const t = $('[data-note]').value.trim(); if (!t) return; journal(c.id, 'note', t); c.maj = Date.now(); sauver(); route(); });
  $('[data-t-ajout]').addEventListener('click', () => { const t = $('[data-t-titre]').value.trim(); if (!t) return;
    const d = $('[data-t-date]').value ? new Date($('[data-t-date]').value + 'T10:00').getTime() : Date.now();
    D.taches.push({ id: uid(), contact: c.id, titre: t, echeance: d, fait: false, cree: Date.now() }); journal(c.id, 'tache', 'Tâche ajoutée : ' + t); sauver(); route(); });
  $('[data-t-titre]').addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-t-ajout]').click(); });
  $('[data-relances]').addEventListener('click', () => {
    if (c.desinscrit || c.alcool) { toast(c.desinscrit ? 'Contact désinscrit : aucune relance' : 'Vend de l’alcool : exclu des relances'); return; }
    [1, 2].forEach(i => D.taches.push({ id: uid(), contact: c.id, titre: 'Relance ' + i + ' (48 h)', echeance: Date.now() + i * 2 * JOUR, fait: false, cree: Date.now() }));
    journal(c.id, 'tache', '2 relances planifiées, à 48 h d\'écart'); sauver(); route();
  });
  $('[data-suppr-contact]').addEventListener('click', () => {
    if (!confirm('Supprimer définitivement ' + (c.entreprise || c.nom) + ' et son historique ?')) return;
    D.contacts = D.contacts.filter(x => x.id !== c.id); D.taches = D.taches.filter(t => t.contact !== c.id); D.evenements = D.evenements.filter(e => e.contact !== c.id); D.appels = D.appels.filter(a => a.contact !== c.id);
    sauver(); location.hash = '#/contacts';
  });
};

/* ---------- tâches ---------- */
function vTaches() {
  const n = Date.now(), aj = debutJour(n), fin = aj + JOUR;
  const o = tachesOuvertes().sort((a, b) => a.echeance - b.echeance);
  const groupe = (titre, ts) => `<section class="bloc" style="margin-bottom:14px"><h2>${titre} <span class="tag">${ts.length}</span></h2><div class="liste">${ts.map(ligneTache).join('') || '<p class="vide">Rien ici.</p>'}</div></section>`;
  const faites = D.taches.filter(t => t.fait).sort((a, b) => b.echeance - a.echeance).slice(0, 10);
  return `<div class="tete"><div><h1>Tâches</h1><p>Relances, appels, livrables.</p></div></div>
    <section class="bloc" style="margin-bottom:14px"><h2>Nouvelle tâche</h2><div class="saisie" style="flex-direction:row;flex-wrap:wrap;gap:8px">
      <input class="champ" style="flex:2;min-width:200px" placeholder="Que faut-il faire ?" data-nt="titre">
      <input class="champ" style="flex:1;min-width:180px" list="liste-contacts-t" placeholder="Client (facultatif)" data-nt="contact"><datalist id="liste-contacts-t">${D.contacts.filter(c => c.etape !== 'perdu').map(c => `<option value="${esc(nomContact(c))}">`).join('')}</datalist>
      <input class="champ" type="date" value="${versIso(Date.now())}" data-nt="date"><button class="btn btn--lime" data-nt-ok>Ajouter</button></div></section>
    ${groupe('En retard', o.filter(t => t.echeance < aj))}${groupe("Aujourd'hui", o.filter(t => t.echeance >= aj && t.echeance < fin))}${groupe('À venir', o.filter(t => t.echeance >= fin))}${groupe('Terminées récemment', faites)}`;
}

/* ---------- page devis ---------- */
function statutDevis(c) {
  const p = c.projet || {}, ordre = k => ETAPES.findIndex(e => e[0] === k);
  if (c.etape === 'perdu') return ['Perdu', ''];
  if (ordre(c.etape) >= ordre('signe')) return p.soldePaye ? ['Payé', 'tag--lime'] : p.acomptePaye ? ['Acompte reçu', 'tag--lime'] : ['Signé, acompte attendu', 'tag--alerte'];
  if (p.devisEnvoi && finDevis(p) < Date.now()) return ['Expiré', 'tag--alerte'];
  return ['En attente', ''];
}
function vDevis() {
  const l = D.contacts.filter(c => c.projet && c.projet.devisEnvoi).sort((a, b) => enMs(b.projet.devisEnvoi) - enMs(a.projet.devisEnvoi));
  const somme = f => { const t = {}; l.forEach(c => { const v = f(c); if (v) t[c.devise] = (t[c.devise] || 0) + v; }); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; };
  const attente = l.filter(c => statutDevis(c)[0] === 'En attente' || statutDevis(c)[0] === 'Expiré');
  const signes = l.filter(c => !['En attente', 'Expiré', 'Perdu'].includes(statutDevis(c)[0]));
  const decides = l.filter(c => statutDevis(c)[0] !== 'En attente');
  const aEncaisser = (() => { const t = {}; D.contacts.forEach(c => duClient(c).forEach(d => t[c.devise] = (t[c.devise] || 0) + d.montant)); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; })();
  return `<div class="tete"><div><h1>Devis</h1><p>Tous les devis envoyés, leur échéance et ce qui a été payé.</p></div></div>
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">En attente de réponse</span><b>${attente.length}</b><small>${somme(c => attente.includes(c) ? Number(c.valeur) || 0 : 0)}</small></div>
    <div class="kpi"><span class="mono">Signés</span><b>${signes.length}</b><small>${somme(c => signes.includes(c) ? Number(c.valeur) || 0 : 0)}</small></div>
    <div class="kpi"><span class="mono">Taux de signature</span><b>${decides.length ? Math.round(100 * signes.length / decides.length) + ' %' : '—'}</b><small>sur les devis tranchés</small></div>
    <div class="kpi"><span class="mono">À encaisser</span><b style="font-size:20px">${aEncaisser}</b><small>acomptes et soldes dus</small></div>
  </div>
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th>Client</th><th>N°</th><th>Montant</th><th>Envoyé</th><th>Expire</th><th>Statut</th><th>Acompte</th><th>Solde</th></tr></thead><tbody>
  ${l.map(c => { const p = c.projet, [s, cl] = statutDevis(c), j = Math.ceil((finDevis(p) - Date.now()) / JOUR);
    return `<tr class="cliquable" data-ouvrir="${c.id}"><td><b>${esc(nomContact(c))}</b></td><td class="mono">${esc(p.devisNum || '')}</td><td>${fmtMontant(c.valeur, c.devise)}</td><td>${fmtDate(enMs(p.devisEnvoi))}</td><td>${fmtDate(finDevis(p))}${s === 'En attente' ? ` <small class="${j <= 7 ? 'retard' : 'mono'}">· ${j} j</small>` : ''}</td><td><span class="tag ${cl}">${s}</span></td><td>${p.acomptePaye ? '✓ ' + fmtDate(enMs(p.acomptePaye)) : fmtMontant(p.acompte, c.devise)}</td><td>${p.soldePaye ? '✓ ' + fmtDate(enMs(p.soldePaye)) : fmtMontant(p.solde, c.devise)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="vide">Aucun devis envoyé. Un devis apparaît ici dès que sa date d\'envoi est remplie dans la fiche client.</td></tr>'}
  </tbody></table></div>`;
}

/* ---------- page à contacter ---------- */
const METIERS_BASE = ['Bijouterie', 'Immobilier', 'Clinique dentaire', 'Santé et médical', 'Auto-école', 'École', "Appel d'offres", 'E-commerce et boutique', 'Autre'];
const listeMetiers = () => [...METIERS_BASE.filter(m => m !== 'Autre'), ...((D && D.metiers) || []), 'Autre'];
const metierDe = c => c.metier || 'Autre';
const paysDe = c => c.pays || 'Non renseigné';
const villeDe = c => c.villeCourte || 'Ville non précisée';
const FPR = { q: '', pays: '', ville: '', metier: '', source: '', etape: 'a-contacter' };
function ajouterMetier() {
  const nom = (prompt('Nom du nouveau corps de métier :') || '').trim();
  if (!nom) return;
  if (listeMetiers().some(m => m.toLowerCase() === nom.toLowerCase())) { toast('Ce métier existe déjà'); return; }
  D.metiers = [...(D.metiers || []), nom]; sauver(); toast('Métier ajouté : ' + nom); route();
}
function renommerMetier(ancien) {
  const nom = (prompt('Nouveau nom du métier :', ancien) || '').trim();
  if (!nom || nom === ancien) return;
  if (listeMetiers().some(m => m.toLowerCase() === nom.toLowerCase() && m !== ancien)) { toast('Ce métier existe déjà'); return; }
  D.metiers = (D.metiers || []).map(m => m === ancien ? nom : m);
  D.contacts.forEach(c => { if (c.metier === ancien) c.metier = nom; });
  if (FPR.metier === ancien) FPR.metier = nom;
  if (FC.metier === ancien) FC.metier = nom;
  sauver(); toast('Métier renommé : ' + nom); route();
}
function supprimerMetier(nom) {
  const n = D.contacts.filter(c => c.metier === nom).length;
  if (!confirm('Supprimer le métier « ' + nom + ' » ?' + (n ? ' Ses ' + n + ' contacts passeront dans « Autre ».' : ''))) return;
  D.metiers = (D.metiers || []).filter(m => m !== nom);
  D.contacts.forEach(c => { if (c.metier === nom) c.metier = 'Autre'; });
  if (FPR.metier === nom) FPR.metier = '';
  if (FC.metier === nom) FC.metier = '';
  sauver(); toast('Métier supprimé'); route();
}
function vProspection() {
  const q = FPR.q.toLowerCase();
  const base = D.contacts.filter(c => c.etape === FPR.etape && !c.desinscrit && !c.alcool && (!FPR.source || c.source === FPR.source)
    && (!q || [c.entreprise, c.nom, c.ville, c.notes, (c.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
  const compte = (l, f) => { const m = {}; l.forEach(c => { const k = f(c); m[k] = (m[k] || 0) + 1; }); return m; };
  const tri = m => Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const parPays = compte(base, paysDe);
  const l1 = base.filter(c => !FPR.pays || paysDe(c) === FPR.pays);
  const parVille = compte(l1, villeDe);
  const l2 = l1.filter(c => !FPR.ville || villeDe(c) === FPR.ville);
  const parMetier = compte(l2, metierDe);
  const l = l2.filter(c => !FPR.metier || metierDe(c) === FPR.metier).sort((a, b) => (b.cle - a.cle) || nomContact(a).localeCompare(nomContact(b)));
  const nb = k => D.contacts.filter(c => c.etape === k && !c.desinscrit && !c.alcool).length;
  const menu = (cle, titre, tous, entrees) => `<label class="choix"><span class="mono">${titre}</span><select class="champ" data-fpr="${cle}"><option value="">${tous}</option>${entrees.map(([v, n]) => `<option value="${esc(v)}" ${FPR[cle] === v ? 'selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select></label>`;
  const metiersMenu = [...listeMetiers().map(m => [m, parMetier[m] || 0]).filter(([m, n]) => n || (D.metiers || []).includes(m) || FPR.metier === m)];
  return `<div class="tete"><div><h1>À contacter</h1><p>Choisis un pays, puis une ville, puis un métier. Dès qu'un prospect répond, il passe dans le pipeline.</p></div><div class="actions"><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  <div class="onglets"><button class="btn ${FPR.etape === 'a-contacter' ? 'btn--lime' : ''}" aria-pressed="${FPR.etape === 'a-contacter'}" data-fpr-etape="a-contacter">À contacter · ${nb('a-contacter')}</button><button class="btn ${FPR.etape === 'contacte' ? 'btn--lime' : ''}" aria-pressed="${FPR.etape === 'contacte'}" data-fpr-etape="contacte">Contactés, sans réponse · ${nb('contacte')}</button></div>
  <div class="bloc choix-ligne">
    ${menu('pays', '1 · Pays', 'Tous les pays (' + base.length + ')', tri(parPays))}
    <span class="fleche">›</span>
    ${menu('ville', '2 · Ville', 'Toutes les villes (' + l1.length + ')', tri(parVille))}
    <span class="fleche">›</span>
    ${menu('metier', '3 · Corps de métier', 'Tous les métiers (' + l2.length + ')', metiersMenu)}
    <div class="actions" style="align-self:flex-end;gap:6px">${(D.metiers || []).includes(FPR.metier) ? `<button class="btn btn--petit" data-renommer-metier="${esc(FPR.metier)}">✎ Renommer</button><button class="btn btn--petit btn--danger" data-supprimer-metier="${esc(FPR.metier)}">Supprimer</button>` : ''}<button class="btn btn--petit" data-ajouter-metier>+ Ajouter un métier</button></div>
  </div>
  <div class="filtres" style="margin-top:12px"><input class="champ" style="flex:1;min-width:200px" placeholder="Rechercher (nom, tag…)" value="${esc(FPR.q)}" data-fpr="q">
    <select class="champ" data-fpr="source"><option value="">Toutes les sources</option>${SOURCES.map(s => `<option ${FPR.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    ${FPR.pays || FPR.ville || FPR.metier || FPR.q || FPR.source ? '<button class="btn btn--petit" data-fpr-raz>Tout effacer</button>' : ''}</div>
  <p class="mono" style="margin:6px 0 10px">${[FPR.pays, FPR.ville, FPR.metier].filter(Boolean).map(esc).join(' › ') || 'Tous'} · ${l.length} contact${l.length > 1 ? 's' : ''}</p>
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th>Contact</th><th class="cache-m">Ville</th><th class="cache-m">Métier</th><th>Joindre</th><th></th></tr></thead><tbody>
  ${l.map(c => `<tr><td><a href="#/contact/${c.id}"><b>${esc(nomContact(c))}</b></a><br><small class="mono">${esc((c.nom || '').slice(0, 60))}</small></td><td class="cache-m">${esc(villeDe(c))}<br><small class="mono">${esc(paysDe(c))}</small></td><td class="cache-m"><span class="tag">${esc(metierDe(c))}</span></td>
    <td><small>${c.telephone ? `<a href="tel:${esc(c.telephone)}">${esc(c.telephone)}</a><br>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a><br>` : ''}${c.instagram ? esc(c.instagram) : ''}</small></td>
    <td style="white-space:nowrap"><button class="btn btn--petit" data-noter-appel="${c.id}">☎ Appel</button> ${c.etape === 'a-contacter' ? `<button class="btn btn--petit" data-marquer-contacte="${c.id}">Contacté</button>` : `<button class="btn btn--petit" data-relance-demain="${c.id}">Relancer demain</button>`}</td></tr>`).join('') || '<tr><td colspan="5" class="vide">Personne pour cette sélection.</td></tr>'}
  </tbody></table></div>`;
}

/* ---------- appels ---------- */
const ISSUES = [['joint', 'Joint'], ['rdv', 'RDV obtenu'], ['rappel', 'Rappel demandé'], ['messagerie', 'Messagerie'], ['pas-reponse', 'Pas de réponse'], ['refus', 'Refus']];
const JOINTS = ['joint', 'rdv', 'rappel', 'refus'];
const nomIssue = k => (ISSUES.find(i => i[0] === k) || [k, esc(k)])[1];
const nomContact = c => c ? (c.entreprise || c.nom || 'Sans nom') : '';
function migrerAppels() {
  if (!Array.isArray(D.appels)) D.appels = [];
  if (D.appelsMigres) return;
  /* Les appels notés avant le journal (événements « appel » de l'historique) entrent une fois dans le journal. */
  const deja = a => D.appels.some(x => x.contact === a.contact && Math.abs(x.quand - a.quand) < 60e3);
  D.evenements.filter(e => e.type === 'appel' && !/^Appel (sortant|entrant) · /.test(e.texte || '')).forEach(e => {
    if (deja(e)) return;
    D.appels.push({ id: uid(), contact: e.contact, quand: e.quand, sens: 'sortant', duree: 0, note: e.texte, migre: true,
      issue: /injoignable|raccroch|pas de r[ée]ponse|messagerie|r[ée]pondeur/i.test(e.texte) ? 'pas-reponse' : /rendez-vous|rdv/i.test(e.texte) ? 'rdv' : 'joint' });
  });
  D.appelsMigres = true;
}
const dansPeriode = (t, jours) => !jours || t >= Date.now() - jours * JOUR;
const tauxJoint = l => l.length ? Math.round(100 * l.filter(a => JOINTS.includes(a.issue)).length / l.length) + ' %' : '—';
function modaleAppel(idContact) {
  const c = idContact ? contact(idContact) : null;
  $('#modale').innerHTML = `<h2>Noter un appel</h2><div class="champs">
    <label><span class="mono">Contact</span><input class="champ" list="liste-contacts" data-a="contact" value="${esc(nomContact(c))}" placeholder="Nom de l'entreprise"></label>
    <datalist id="liste-contacts">${D.contacts.filter(x => x.etape !== 'perdu').map(x => `<option value="${esc(nomContact(x))}">`).join('')}</datalist>
    <div class="duo" style="grid-template-columns:1fr 1fr"><label><span class="mono">Sens</span><select class="champ" data-a="sens"><option value="sortant">Sortant</option><option value="entrant">Entrant</option></select></label>
    <label><span class="mono">Durée (min)</span><input class="champ" type="number" min="0" data-a="duree" value="0"></label></div>
    <label><span class="mono">Résultat</span><select class="champ" data-a="issue">${ISSUES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
    <label><span class="mono">Ce qui s'est dit</span><textarea class="champ" data-a="note" style="min-height:80px"></textarea></label>
    <label><span class="mono">Prochain pas (facultatif)</span><div class="duo" style="grid-template-columns:1fr 150px"><input class="champ" data-a="suite" placeholder="Ex. rappeler jeudi"><input class="champ" type="date" data-a="suiteDate"></div></label></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-appel-ok>Enregistrer l'appel</button></div>`;
  $('#voile').hidden = false;
}
function enregistrerAppel() {
  const v = k => $(`[data-a="${k}"]`).value.trim();
  const nom = v('contact').toLowerCase(), c = D.contacts.find(x => nomContact(x).toLowerCase() === nom);
  if (!c) { toast('Contact introuvable : choisis-le dans la liste'); return; }
  const a = { id: uid(), contact: c.id, quand: Date.now(), sens: v('sens'), duree: Math.max(0, Number(v('duree')) || 0), issue: v('issue'), note: v('note') };
  D.appels.push(a);
  journal(c.id, 'appel', 'Appel ' + a.sens + ' · ' + nomIssue(a.issue) + (a.duree ? ' · ' + a.duree + ' min' : '') + (a.note ? ' : ' + a.note : ''));
  const ordre = k => ETAPES.findIndex(e => e[0] === k);
  if (a.issue === 'rdv' && ordre(c.etape) < ordre('rdv')) changerEtape(c, 'rdv');
  else if (JOINTS.includes(a.issue) && ordre(c.etape) < ordre('appel') && a.issue !== 'refus') changerEtape(c, 'appel');
  if (v('suite')) D.taches.push({ id: uid(), contact: c.id, titre: v('suite'), echeance: v('suiteDate') ? enMs(v('suiteDate')) : Date.now() + JOUR, fait: false, cree: Date.now() });
  c.maj = Date.now(); sauver(); $('#voile').hidden = true; toast('Appel enregistré'); route();
}
function vAppels() {
  const n = Date.now(), aj = debutJour(n);
  const l = [...D.appels].sort((a, b) => b.quand - a.quand);
  const l30 = l.filter(a => dansPeriode(a.quand, 30));
  const aAppeler = tachesOuvertes().filter(t => /appel|rappel|relanc|t[ée]l[ée]phon/i.test(t.titre)).sort((a, b) => a.echeance - b.echeance);
  return `<div class="tete"><div><h1>Appels</h1><p>Journal des appels et appels à passer.</p></div><div class="actions"><button class="btn btn--lime" data-noter-appel>☎ Noter un appel</button></div></div>
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">Aujourd'hui</span><b>${l.filter(a => a.quand >= aj).length}</b><small>appels notés</small></div>
    <div class="kpi"><span class="mono">7 derniers jours</span><b>${l.filter(a => dansPeriode(a.quand, 7)).length}</b><small>appels</small></div>
    <div class="kpi"><span class="mono">Joignabilité 30 j</span><b>${tauxJoint(l30)}</b><small>appels où quelqu'un a répondu</small></div>
    <div class="kpi"><span class="mono">RDV obtenus 30 j</span><b>${l30.filter(a => a.issue === 'rdv').length}</b><small>au téléphone</small></div>
  </div>
  <div class="grille2">
    <section class="bloc"><h2>Journal des appels <span class="tag">${l.length}</span></h2><div class="liste">${l.slice(0, 60).map(a => { const c = contact(a.contact);
      return `<div class="ligne"><div class="ligne__t"><b>${c ? `<a href="#/contact/${c.id}">${esc(nomContact(c))}</a>` : 'Contact supprimé'}</b><small>${fmtHeure(a.quand)}${a.duree ? ' · ' + a.duree + ' min' : ''}${a.note ? ' · ' + esc(a.note.slice(0, 110)) : ''}</small></div><span class="tag ${JOINTS.includes(a.issue) ? 'tag--lime' : ''}">${nomIssue(a.issue)}</span></div>`; }).join('') || '<p class="vide">Aucun appel noté.</p>'}</div></section>
    <section class="bloc"><h2>À appeler <span class="tag">${aAppeler.length}</span></h2><div class="liste">${aAppeler.map(t => { const c = contact(t.contact);
      return `<div class="ligne"><div class="ligne__t"><b>${esc(t.titre)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(nomContact(c))}</a>${c.telephone ? ' · <a href="tel:' + esc(c.telephone) + '">' + esc(c.telephone) + '</a>' : ''} · ` : ''}${t.echeance < aj ? '<span class="retard">en retard · </span>' : ''}${fmtDate(t.echeance)}</small></div>${c ? `<button class="btn btn--petit" data-noter-appel="${c.id}">Noter</button>` : ''}</div>`; }).join('') || '<p class="vide">Aucun appel prévu.</p>'}</div></section>
  </div>`;
}

/* ---------- suivi ---------- */
const ACTIFS = ['nouveau', 'a-revoir', 'lien', 'rdv', 'appel', 'devis', 'signe', 'production'];
function vSuivi() {
  const n = Date.now(), aj = debutJour(n), o = tachesOuvertes();
  const retard = o.filter(t => t.echeance < aj).sort((a, b) => a.echeance - b.echeance);
  const avecTache = new Set(o.map(t => t.contact));
  const oublies = D.contacts.filter(c => ACTIFS.includes(c.etape) && !avecTache.has(c.id) && (c.maj || c.cree) < n - 7 * JOUR).sort((a, b) => (a.maj || a.cree) - (b.maj || b.cree));
  const sansTache = D.contacts.filter(c => ACTIFS.includes(c.etape) && !avecTache.has(c.id) && !oublies.includes(c));
  const devis = D.contacts.filter(c => c.etape === 'devis');
  const jours = [...Array(7)].map((_, i) => aj + i * JOUR);
  const ligneC = (c, info) => `<div class="ligne"><div class="ligne__t"><b><a href="#/contact/${c.id}">${esc(nomContact(c))}</a></b><small>${nomEtape(c.etape)} · ${info}</small></div><button class="btn btn--petit" data-relance-demain="${c.id}">Relancer demain</button></div>`;
  return `<div class="tete"><div><h1>Suivi</h1><p>Personne ne doit tomber entre les mailles : chaque contact actif a une prochaine action.</p></div></div>
  <div class="kpis">
    <div class="kpi ${retard.length ? 'kpi--alerte' : ''}"><span class="mono">Relances en retard</span><b>${retard.length}</b><small>tâches dépassées</small></div>
    <div class="kpi"><span class="mono">Oubliés</span><b>${oublies.length}</b><small>actifs, rien depuis 7 jours</small></div>
    <div class="kpi"><span class="mono">Sans prochaine action</span><b>${sansTache.length + oublies.length}</b><small>contacts actifs sans tâche</small></div>
    <div class="kpi"><span class="mono">Devis en attente</span><b>${devis.length}</b><small>${totauxPipeline(c => c.etape === 'devis')}</small></div>
  </div>
  <div class="grille2">
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="bloc"><h2>En retard <span class="tag">${retard.length}</span></h2><div class="liste">${retard.map(ligneTache).join('') || '<p class="vide">Aucune relance en retard.</p>'}</div></section>
      <section class="bloc"><h2>Oubliés depuis 7 jours <span class="tag">${oublies.length}</span></h2><div class="liste">${oublies.map(c => ligneC(c, 'dernière action ' + fmtDate(c.maj || c.cree))).join('') || '<p class="vide">Personne d\'oublié.</p>'}</div></section>
      <section class="bloc"><h2>Actifs sans prochaine action <span class="tag">${sansTache.length}</span></h2><div class="liste">${sansTache.map(c => ligneC(c, 'aucune tâche prévue')).join('') || '<p class="vide">Tout le monde a une prochaine action.</p>'}</div></section>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="bloc"><h2>Les 7 prochains jours</h2>${jours.map(j => { const ts = o.filter(t => t.echeance >= j && t.echeance < j + JOUR);
        return `<p class="mono" style="margin:12px 0 2px">${new Date(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} · ${ts.length}</p><div class="liste">${ts.map(ligneTache).join('')}</div>`; }).join('')}</section>
      <section class="bloc"><h2>Devis en attente <span class="tag">${devis.length}</span></h2><div class="liste">${devis.map(c => { const p = c.projet || {};
        return `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(nomContact(c))}</b><small>${p.devisEnvoi ? 'envoyé il y a ' + Math.max(0, Math.floor((n - enMs(p.devisEnvoi)) / JOUR)) + ' j · expire le ' + fmtDate(finDevis(p)) : 'date d\'envoi non notée'}</small></div><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>`; }).join('') || '<p class="vide">Aucun devis en attente.</p>'}</div></section>
    </div>
  </div>`;
}

/* ---------- analytics ---------- */
const FA = { jours: 30 };
function barre(v, max, txt) { return `<div class="barre"><i style="width:${max ? Math.max(2, Math.round(100 * v / max)) : 0}%"></i></div><small class="mono">${txt}</small>`; }
function vAnalytics() {
  const n = Date.now(), J = FA.jours, ordre = k => ETAPES.findIndex(e => e[0] === k);
  const crees = D.contacts.filter(c => dansPeriode(c.cree, J));
  const appels = D.appels.filter(a => dansPeriode(a.quand, J));
  const devisEnv = D.contacts.filter(c => c.projet && c.projet.devisEnvoi && dansPeriode(enMs(c.projet.devisEnvoi), J));
  const somme = (l, f) => { const t = {}; l.forEach(c => { const v = f(c); if (v) t[c.devise] = (t[c.devise] || 0) + v; }); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; };
  const signes = D.contacts.filter(c => ordre(c.etape) >= ordre('signe') && c.etape !== 'perdu');
  const signesP = J ? signes.filter(c => c.signeLe && dansPeriode(c.signeLe, J)) : signes;
  const encaisse = somme(D.contacts.filter(c => c.projet), c => (c.projet.acomptePaye ? Number(c.projet.acompte) || 0 : 0) + (c.projet.soldePaye ? Number(c.projet.solde) || 0 : 0));
  const vivants = D.contacts.filter(c => c.etape !== 'perdu');
  const palier = (k, l) => ({ l, v: vivants.filter(c => ordre(c.etape) >= ordre(k)).length });
  const ent = [{ l: 'Tous les contacts', v: D.contacts.length }, palier('contacte', 'Contactés'), palier('nouveau', 'Ont répondu'), palier('rdv', 'Rendez-vous'), palier('devis', 'Devis envoyé'), palier('signe', 'Signés')];
  const sources = SOURCES.map(s => { const cs = D.contacts.filter(c => c.source === s); return { s, n: cs.length, rep: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('nouveau')).length, rdv: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('rdv')).length, devis: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('devis')).length, signes: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('signe')).length }; }).filter(x => x.n);
  const semaines = [...Array(8)].map((_, i) => { const fin = debutJour(n) + JOUR - (7 - i) * 7 * JOUR, deb = fin - 7 * JOUR;
    return { l: new Date(deb).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }), contacts: D.contacts.filter(c => c.cree >= deb && c.cree < fin).length, appels: D.appels.filter(a => a.quand >= deb && a.quand < fin).length, actions: D.evenements.filter(e => e.type !== 'creation' && e.quand >= deb && e.quand < fin).length }; });
  const maxS = Math.max(1, ...semaines.map(s => Math.max(s.appels, s.actions)));
  const perdus = D.contacts.filter(c => c.etape === 'perdu').length;
  return `<div class="tete"><div><h1>Analytics</h1><p>Mesuré à partir des données du CRM. L'entonnoir et les sources suivent l'étape actuelle de chaque contact.</p></div>
    <div class="actions"><select class="champ" data-fa>${[[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [0, 'Depuis le début']].map(([v, l]) => `<option value="${v}" ${FA.jours === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">Signé ${J ? 'sur la période' : 'depuis le début'}</span><b>${somme(signesP, c => Number(c.valeur) || 0)}</b><small>${signesP.length} client${signesP.length > 1 ? 's' : ''} · encaissé au total : ${encaisse}</small></div>
    <div class="kpi"><span class="mono">Devis envoyés</span><b>${devisEnv.length}</b><small>${somme(devisEnv, c => Number(c.valeur) || 0)}</small></div>
    <div class="kpi"><span class="mono">Appels</span><b>${appels.length}</b><small>joignabilité ${tauxJoint(appels)}</small></div>
    <div class="kpi"><span class="mono">Nouveaux contacts</span><b>${crees.length}</b><small>sur la période</small></div>
  </div>
  <div class="grille2">
    <section class="bloc"><h2>Entonnoir</h2><div class="liste">${ent.map((e, i) => `<div class="ligne"><div class="ligne__t" style="flex:1"><b>${e.l} <span class="tag">${e.v}</span></b>${barre(e.v, ent[0].v, i ? (ent[i - 1].v ? Math.round(100 * e.v / ent[i - 1].v) + ' % de l\'étape précédente' : '—') : perdus + ' perdus au total')}</div></div>`).join('')}</div></section>
    <section class="bloc"><h2>Activité par semaine</h2><div class="liste">${semaines.map(s => `<div class="ligne"><div class="ligne__t" style="flex:1"><b class="mono" style="font-size:12px">sem. du ${s.l}</b>${barre(s.actions, maxS, s.actions + ' actions · ' + s.appels + ' appels · ' + s.contacts + ' nouveaux contacts')}</div></div>`).join('')}</div></section>
  </div>
  ${(() => { const ordre = k => ETAPES.findIndex(e => e[0] === k); const ms = listeMetiers().map(m => { const cs = D.contacts.filter(c => metierDe(c) === m); return { m, n: cs.length, rep: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('nouveau')).length, rdv: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('rdv')).length, devis: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('devis')).length, signes: cs.filter(c => c.etape !== 'perdu' && ordre(c.etape) >= ordre('signe')).length }; }).filter(x => x.n);
    return `<section class="bloc" style="margin-top:16px;padding:0;overflow-x:auto"><h2 style="padding:18px 18px 0">Par corps de métier</h2><table class="table"><thead><tr><th>Métier</th><th>Contacts</th><th>Ont répondu</th><th>RDV</th><th>Devis</th><th>Signés</th><th>Taux de réponse</th></tr></thead><tbody>${ms.sort((a, b) => b.n - a.n).map(x => `<tr><td>${esc(x.m)}</td><td>${x.n}</td><td>${x.rep}</td><td>${x.rdv}</td><td>${x.devis}</td><td>${x.signes}</td><td>${Math.round(100 * x.rep / x.n)} %</td></tr>`).join('')}</tbody></table></section>`; })()}
  <section class="bloc" style="margin-top:16px;padding:0;overflow-x:auto"><h2 style="padding:18px 18px 0">Par source</h2><table class="table"><thead><tr><th>Source</th><th>Contacts</th><th>Ont répondu</th><th>RDV</th><th>Devis</th><th>Signés</th><th>Taux de réponse</th></tr></thead><tbody>
    ${sources.sort((a, b) => b.n - a.n).map(x => `<tr><td>${esc(x.s)}</td><td>${x.n}</td><td>${x.rep}</td><td>${x.rdv}</td><td>${x.devis}</td><td>${x.signes}</td><td>${x.n ? Math.round(100 * x.rep / x.n) + ' %' : '—'}</td></tr>`).join('')}</tbody></table></section>`;
}

/* ---------- fiche : actions rapides, rendez-vous, messages ---------- */
const INDICATIFS = { 'Maroc': '212', 'France': '33', 'Belgique': '32', 'Suisse': '41', 'Émirats arabes unis': '971', 'Émirats': '971', 'UAE': '971', 'Dubaï': '971', 'États-Unis': '1', 'Royaume-Uni': '44', 'UK': '44', 'Liban': '961' };
const sansAccents = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const indicatif = c => { const k = Object.keys(INDICATIFS).find(x => sansAccents(x) === sansAccents(paysDe(c))); return k ? INDICATIFS[k] : ''; };
function numeroWhatsApp(c) {
  let n = String(c.telephone || '').split(/ ou |\/|,/)[0].replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  if (!n) return '';
  if (n.startsWith('+')) return n.slice(1);
  if (n.startsWith('00')) return n.slice(2);
  if (n.startsWith('0') && indicatif(c)) return indicatif(c) + n.slice(1);
  return n;
}
function lienInstagram(c) { const h = String(c.instagram || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').split(/[/?\s]/)[0]; return /^[A-Za-z0-9._]{2,30}$/.test(h) ? 'https://www.instagram.com/' + h + '/' : ''; }
function actionsRapides(c) {
  const tel = String(c.telephone || '').split(/ ou |\/|,/)[0].trim(), wa = numeroWhatsApp(c), ig = lienInstagram(c);
  return [tel ? `<a class="btn btn--petit" href="tel:${esc(tel.replace(/\s/g, ''))}">☎ Appeler</a>` : '',
    wa ? `<a class="btn btn--petit" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : '',
    c.email ? `<a class="btn btn--petit" href="mailto:${esc(c.email)}">✉ E-mail</a>` : '',
    ig ? `<a class="btn btn--petit" href="${esc(ig)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : '',
    `<button class="btn btn--petit" data-message="${c.id}">✎ Message type</button>`,
    `<button class="btn btn--petit" data-noter-appel="${c.id}">Noter un appel</button>`].join('');
}
const LIEUX = ['En boutique', 'Visio', 'Téléphone', 'Chez le client', 'Autre'];
function blocRdv(c) {
  const r = c.rdv || {};
  const aVenir = r.quand && new Date(r.quand).getTime() >= Date.now() - 2 * 36e5;
  return `<section class="bloc"><h2>Rendez-vous ${aVenir ? `<span class="tag tag--lime">${new Date(r.quand).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>` : ''}</h2>
    <div class="champs champs--2" style="margin-top:8px"><label><span class="mono">Date et heure</span><input class="champ" type="datetime-local" value="${esc(r.quand || '')}" data-rdv="quand"></label>
    <label><span class="mono">Où</span><select class="champ" data-rdv="lieu">${LIEUX.map(l => `<option ${r.lieu === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="champs"><label><span class="mono">Objet</span><input class="champ" value="${esc(r.objet || '')}" data-rdv="objet" placeholder="Ex. présenter la maquette"></label></div>
    ${r.quand ? '<div class="actions" style="margin-top:10px"><button class="btn btn--petit" data-rdv-fait>Rendez-vous tenu</button><button class="btn btn--petit" data-rdv-annule>Annuler le rendez-vous</button></div>' : ''}</section>`;
}
function brancherRdv(c) {
  document.querySelectorAll('[data-rdv]').forEach(el => el.addEventListener('change', () => {
    c.rdv = { ...(c.rdv || { lieu: LIEUX[0] }), [el.dataset.rdv]: el.value.trim() };
    if (el.dataset.rdv === 'quand' && el.value) {
      journal(c.id, 'note', 'Rendez-vous fixé : ' + new Date(el.value).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' · ' + (c.rdv.lieu || ''));
      const o = k => ETAPES.findIndex(e => e[0] === k);
      if (o(c.etape) < o('rdv')) changerEtape(c, 'rdv', true);
    }
    c.maj = Date.now(); sauver(); route();
  }));
  const f = $('[data-rdv-fait]'); if (f) f.addEventListener('click', () => { journal(c.id, 'note', 'Rendez-vous tenu' + (c.rdv.objet ? ' : ' + c.rdv.objet : '')); const o = k => ETAPES.findIndex(e => e[0] === k); if (o(c.etape) < o('appel')) changerEtape(c, 'appel', true); delete c.rdv; c.maj = Date.now(); sauver(); route(); toast('Rendez-vous noté comme tenu'); });
  const a = $('[data-rdv-annule]'); if (a) a.addEventListener('click', () => { journal(c.id, 'note', 'Rendez-vous annulé'); delete c.rdv; c.maj = Date.now(); sauver(); route(); });
}
function remplirModele(texte, c) {
  const p = c.projet || {};
  const v = { prenom: (c.nom || '').split(' ')[0], nom: c.nom || '', entreprise: c.entreprise || '', ville: c.villeCourte || c.ville || '', pays: paysDe(c), lien_maquette: p.lienMaquette || '', numero_devis: p.devisNum || '', montant: fmtMontant(c.valeur, c.devise) };
  return String(texte).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
}
function modaleMessage(id) {
  const c = contact(id), ms = D.modeles || [];
  if (!ms.length) { $('#modale').innerHTML = `<h2>Messages types</h2><p class="vide" style="padding:0 0 12px">Aucun modèle pour l'instant. Crée tes messages types dans Réglages (relance de devis, envoi de maquette, prise de rendez-vous…). Ils se remplissent tout seuls avec le nom du client.</p><div class="actions"><button class="btn" data-fermer>Fermer</button><a class="btn btn--lime" href="#/reglages" data-fermer>Aller aux réglages</a></div>`; $('#voile').hidden = false; return; }
  $('#modale').innerHTML = `<h2>Message type · ${esc(nomContact(c))}</h2><div class="champs">
    <label><span class="mono">Modèle</span><select class="champ" data-msg-modele>${ms.map((m, i) => `<option value="${i}">${esc(m.titre)}</option>`).join('')}</select></label>
    <label><span class="mono">Message (tu peux le retoucher)</span><textarea class="champ" data-msg-texte style="min-height:170px">${esc(remplirModele(ms[0].texte, c))}</textarea></label></div>
    <p class="vide" style="padding:6px 0 10px">Rien n'est envoyé automatiquement : WhatsApp et l'e-mail s'ouvrent avec le texte, c'est toi qui envoies.</p>
    <div class="actions"><button class="btn" data-fermer>Fermer</button><button class="btn" data-msg-copier="${c.id}">Copier</button>${numeroWhatsApp(c) ? `<button class="btn" data-msg-wa="${c.id}">Ouvrir WhatsApp</button>` : ''}${c.email ? `<button class="btn btn--lime" data-msg-mail="${c.id}">Ouvrir l'e-mail</button>` : ''}</div>`;
  $('#voile').hidden = false;
  $('[data-msg-modele]').addEventListener('change', e => { $('[data-msg-texte]').value = remplirModele(ms[+e.target.value].texte, c); });
}
function noterMessage(c, canal) { const m = (D.modeles || [])[+$('[data-msg-modele]').value]; journal(c.id, 'message', 'Message « ' + (m ? m.titre : '') + ' » préparé (' + canal + ')'); c.maj = Date.now(); sauver(); }

/* ---------- recherche globale (⌘K) ---------- */
function modaleRecherche() {
  $('#modale').innerHTML = `<div class="recherche"><input class="champ" data-rech placeholder="Rechercher un contact, une entreprise, un téléphone, un tag…" autocomplete="off"><div class="liste" data-rech-res></div><p class="mono" style="margin-top:8px">↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer</p></div>`;
  $('#voile').hidden = false; const i = $('[data-rech]'); i.focus(); let pos = 0, res = [];
  const maj = () => { const q = i.value.trim().toLowerCase();
    const qd = q.replace(/\D/g, '');
    res = q ? D.contacts.filter(c => [c.entreprise, c.nom, c.email, c.telephone, c.instagram, c.ville, c.pays, c.metier, c.notes, (c.tags || []).join(' ')].join(' ').toLowerCase().includes(q) || (qd.length >= 4 && String(c.telephone || '').replace(/\D/g, '').includes(qd))).sort((a, b) => (b.cle - a.cle) || (b.maj - a.maj)).slice(0, 12) : [];
    pos = Math.min(pos, Math.max(0, res.length - 1));
    $('[data-rech-res]').innerHTML = res.map((c, k) => `<div class="ligne cliquable ${k === pos ? 'choisi' : ''}" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${c.cle ? '★ ' : ''}${esc(nomContact(c))}</b><small>${esc(c.nom || '')} · ${esc(paysDe(c))} · ${esc(metierDe(c))}</small></div><span class="tag tag--etape">${nomEtape(c.etape)}</span></div>`).join('') || (q ? '<p class="vide">Aucun résultat.</p>' : ''); };
  i.addEventListener('input', () => { pos = 0; maj(); });
  i.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { pos = Math.min(pos + 1, res.length - 1); maj(); e.preventDefault(); } else if (e.key === 'ArrowUp') { pos = Math.max(pos - 1, 0); maj(); e.preventDefault(); } else if (e.key === 'Enter' && res[pos]) { e.preventDefault(); e.stopPropagation(); $('#voile').hidden = true; location.hash = '#/contact/' + res[pos].id; } });
}

/* ---------- agenda ---------- */
const FAG = { decalage: 0 };
function vAgenda() {
  const lundi = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + FAG.decalage * 7); return d.getTime(); })();
  const jours = [...Array(7)].map((_, i) => lundi + i * JOUR);
  const rdvs = D.contacts.filter(c => c.rdv && c.rdv.quand).map(c => ({ c, t: new Date(c.rdv.quand).getTime() }));
  const auj = debutJour(Date.now());
  return `<div class="tete"><div><h1>Agenda</h1><p>Rendez-vous et tâches de la semaine du ${new Date(lundi).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.</p></div>
    <div class="actions"><button class="btn" data-sem="-1">← Semaine précédente</button><button class="btn" data-sem="0">Cette semaine</button><button class="btn" data-sem="1">Semaine suivante →</button></div></div>
  <section class="bloc" style="margin-bottom:12px"><div class="saisie" style="flex-direction:row;flex-wrap:wrap">
    <input class="champ" style="flex:2;min-width:200px" placeholder="Nouvelle tâche : que faut-il faire ?" data-nt="titre">
    <input class="champ" style="flex:1;min-width:180px" list="liste-contacts-ag" placeholder="Client (facultatif)" data-nt="contact"><datalist id="liste-contacts-ag">${D.contacts.filter(c => c.etape !== 'perdu').map(c => `<option value="${esc(nomContact(c))}">`).join('')}</datalist>
    <input class="champ" type="date" value="${versIso(Date.now())}" data-nt="date"><button class="btn btn--lime" data-nt-ok>Ajouter</button></div></section>
  ${(() => { const retard = FAG.decalage === 0 ? D.taches.filter(x => !x.fait && x.echeance < lundi).sort((a, b) => a.echeance - b.echeance) : [];
    return retard.length ? `<section class="bloc agenda-retard" style="margin-bottom:12px"><h2>En retard <span class="tag tag--alerte">${retard.length}</span></h2><div class="agenda-retard__l">${retard.map(x => { const c = contact(x.contact); return `<div class="evt-tache"><button class="coche" data-coche="${x.id}" aria-label="Terminer"></button><span>${esc(x.titre)}<small>${fmtDate(x.echeance)}${c ? ` · <a href="#/contact/${c.id}">${esc(nomContact(c))}</a>` : ''}</small></span></div>`; }).join('')}</div></section>` : ''; })()}
  <div class="agenda">${jours.map(j => { const r = rdvs.filter(x => x.t >= j && x.t < j + JOUR).sort((a, b) => a.t - b.t); const ts = D.taches.filter(x => !x.fait && x.echeance >= j && x.echeance < j + JOUR);
    return `<div class="jour ${j === auj ? 'jour--auj' : ''}"><div class="jour__t"><b>${new Date(j).toLocaleDateString('fr-FR', { weekday: 'long' })}</b><small>${new Date(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small><button class="jour__plus" data-ag-jour="${versIso(j)}" aria-label="Ajouter une tâche ce jour" title="Ajouter une tâche ce jour">+</button></div>
      ${r.map(x => `<a class="evt-rdv" href="#/contact/${x.c.id}"><b>${new Date(x.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${esc(nomContact(x.c))}</b><small>${esc(x.c.rdv.lieu || '')}${x.c.rdv.objet ? ' · ' + esc(x.c.rdv.objet) : ''}</small></a>`).join('')}
      ${ts.map(x => { const c = contact(x.contact); return `<div class="evt-tache"><button class="coche" data-coche="${x.id}" aria-label="Terminer"></button><span>${x.echeance < auj ? '<small class="retard">en retard</small>' : ''}${esc(x.titre)}${c ? `<small><a href="#/contact/${c.id}">${esc(nomContact(c))}</a></small>` : ''}</span></div>`; }).join('')}
      ${!r.length && !ts.length ? '<p class="vide" style="padding:6px 0">—</p>' : ''}</div>`; }).join('')}</div>
  <p class="vide" style="margin-top:10px">Pour fixer un rendez-vous : ouvre la fiche du client, bloc « Rendez-vous ».</p>`;
}

/* ---------- modèles et métiers (réglages) ---------- */
function modaleModele(i) {
  const m = i === '' || i == null ? { titre: '', texte: '' } : D.modeles[+i];
  $('#modale').innerHTML = `<h2>${i === '' || i == null ? 'Nouveau message type' : 'Modifier le message type'}</h2><div class="champs">
    <label><span class="mono">Titre</span><input class="champ" data-mod="titre" value="${esc(m.titre)}" placeholder="Ex. Relance du devis"></label>
    <label><span class="mono">Texte</span><textarea class="champ" data-mod="texte" style="min-height:170px" placeholder="Bonjour {prenom}, …">${esc(m.texte)}</textarea></label>
    <p class="mono" style="font-size:10.5px">Variables : {prenom} {nom} {entreprise} {ville} {pays} {lien_maquette} {numero_devis} {montant}</p></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-mod-ok="${i == null ? '' : i}">Enregistrer</button></div>`;
  $('#voile').hidden = false; $('[data-mod="titre"]').focus();
}
function enregistrerModele(i) {
  const titre = $('[data-mod="titre"]').value.trim(), texte = $('[data-mod="texte"]').value.trim();
  if (!titre || !texte) { toast('Titre et texte obligatoires'); return; }
  D.modeles = D.modeles || [];
  if (i === '') D.modeles.push({ titre, texte }); else D.modeles[+i] = { titre, texte };
  sauver(); $('#voile').hidden = true; toast('Message type enregistré'); route();
}
function restaurer(txt) {
  let n; try { n = JSON.parse(txt); } catch (e) { toast('Fichier illisible'); return; }
  if (!n || !Array.isArray(n.contacts) || !Array.isArray(n.taches)) { toast("Ce fichier n'est pas une sauvegarde du CRM"); return; }
  if (!confirm('Remplacer toutes les données de ' + (window.Compte ? 'ton CRM en ligne' : 'ce navigateur') + ' par cette sauvegarde (' + n.contacts.length + ' contacts) ?' + (window.Compte ? '\nLa version actuelle reste dans l’historique automatique.' : ''))) return;
  D = nettoyer(n); migrerAppels(); sauver(); toast(D.contacts.length + ' contacts restaurés'); route();
}
const joursDepuisSauvegarde = () => D.derniereSauvegarde ? Math.floor((Date.now() - D.derniereSauvegarde) / JOUR) : null;

/* ---------- réglages ---------- */
function vReglages() {
  const js = joursDepuisSauvegarde();
  return `<div class="tete"><div><h1>Réglages</h1><p>${window.Compte ? 'Tes données sont enregistrées en ligne dans ton compte, avec un historique automatique. Tu peux aussi télécharger une sauvegarde.' : 'Les données restent dans ce navigateur, sur cet ordinateur. Pense à télécharger une sauvegarde chaque semaine.'}</p></div></div>
  <div class="grille2">
    <section class="bloc"><h2>Messages types <button class="btn btn--petit btn--lime" data-mod-nouveau>+ Message type</button></h2>
      <p class="vide" style="padding:0 0 8px">Tes messages préparés (relance, maquette, rendez-vous…). Dans une fiche client, « ✎ Message type » les remplit avec son nom et ouvre WhatsApp ou l'e-mail.</p>
      <div class="liste">${(D.modeles || []).map((m, k) => `<div class="ligne"><div class="ligne__t"><b>${esc(m.titre)}</b><small>${esc(m.texte.slice(0, 110))}${m.texte.length > 110 ? '…' : ''}</small></div><button class="btn btn--petit" data-mod-edit="${k}">Modifier</button><button class="mini" data-mod-suppr="${k}" aria-label="Supprimer">×</button></div>`).join('') || '<p class="vide">Aucun message type.</p>'}</div></section>
    <section class="bloc"><h2>Corps de métier</h2><p class="vide" style="padding:0 0 8px">Ceux d'origine sont fixes. Ceux que tu ajoutes peuvent être renommés ou supprimés.</p>
      <div class="liste">${listeMetiers().map(m => { const n = D.contacts.filter(c => metierDe(c) === m).length, perso = (D.metiers || []).includes(m);
        return `<div class="ligne"><div class="ligne__t"><b>${esc(m)}</b><small>${n} contact${n > 1 ? 's' : ''}${perso ? ' · ajouté par toi' : ''}</small></div>${perso ? `<button class="btn btn--petit" data-renommer-metier="${esc(m)}">✎ Renommer</button><button class="mini" data-supprimer-metier="${esc(m)}" aria-label="Supprimer">×</button>` : ''}</div>`; }).join('')}</div>
      <div class="actions" style="margin-top:10px"><button class="btn btn--petit" data-ajouter-metier>+ Ajouter un métier</button></div></section>
  </div>
  <div class="grille2" style="margin-top:16px">
    <section class="bloc"><h2>Sauvegarde ${js === null ? '<span class="tag tag--alerte">jamais faite</span>' : js > 7 ? `<span class="tag tag--alerte">il y a ${js} jours</span>` : `<span class="tag tag--lime">${js === 0 ? "aujourd'hui" : 'il y a ' + js + ' j'}</span>`}</h2>
      <div class="actions" style="flex-direction:column;align-items:flex-start">
      <button class="btn btn--lime" data-sauvegarde>Télécharger une sauvegarde complète</button>
      <label class="btn">Restaurer une sauvegarde<input type="file" accept=".json,application/json" data-restaurer hidden></label>
      <button class="btn" data-export>Exporter les contacts (CSV)</button>
      ${window.Compte ? '' : '<button class="btn" data-recharger>Recharger les données Weskale compilées</button><button class="btn btn--danger" data-reinit>Remettre les données de démonstration</button>'}</div></section>
    <section class="bloc"><h2>Désinscrits</h2><p class="vide" style="padding-top:0">Un import CSV ignore toute ligne dont l'Instagram, l'e-mail ou le téléphone figure ici.</p>
      <textarea class="champ" style="width:100%;min-height:140px" data-desinscrits placeholder="un par ligne : @compte, e-mail ou téléphone">${esc(D.desinscrits.join('\n'))}</textarea>
      <div class="actions" style="margin-top:10px"><button class="btn btn--lime" data-desinscrits-ok>Enregistrer</button></div></section>
  </div>
  <section class="bloc" style="margin-top:16px"><h2>Raccourcis clavier</h2><div class="liste">
    <div class="ligne"><div class="ligne__t"><b>⌘ K ou /</b><small>Rechercher un contact depuis n'importe quelle page</small></div></div>
    <div class="ligne"><div class="ligne__t"><b>N</b><small>Nouveau contact</small></div></div>
    <div class="ligne"><div class="ligne__t"><b>Échap</b><small>Fermer une fenêtre</small></div></div></div></section>`;
}

/* ---------- modale nouveau contact ---------- */
function modaleNouveau() {
  $('#modale').innerHTML = `<h2>Nouveau contact</h2><div class="champs">
    <label><span class="mono">Nom</span><input class="champ" data-m="nom" required></label>
    <label><span class="mono">Entreprise</span><input class="champ" data-m="entreprise"></label>
    <label><span class="mono">Métier</span><select class="champ" data-m="metier">${listeMetiers().map(m => `<option>${esc(m)}</option>`).join('')}</select></label>
    <label><span class="mono">Source</span><select class="champ" data-m="source">${SOURCES.map(s => `<option>${s}</option>`).join('')}</select></label>
    <label><span class="mono">Pays</span><input class="champ" data-m="pays"></label>
    <label><span class="mono">Instagram, e-mail ou téléphone</span><input class="champ" data-m="contact"></label>
    <label><span class="mono">Valeur estimée</span><div class="duo"><input class="champ" type="number" min="0" step="100" data-m="valeur"><select class="champ" data-m="devise">${DEVISES.map(d => `<option>${d}</option>`).join('')}</select></div></label></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-creer>Créer</button></div>`;
  $('#voile').hidden = false; $('[data-m="nom"]').focus();
}
function creerDepuisModale() {
  const v = k => $(`[data-m="${k}"]`).value.trim();
  if (!v('nom')) { toast('Le nom est obligatoire'); return; }
  const brut = v('contact'), c = { id: uid(), nom: v('nom'), entreprise: v('entreprise'), metier: v('metier'), source: v('source'), pays: v('pays'), etape: 'nouveau', valeur: Number(v('valeur')) || 0, devise: v('devise'), tags: [], email: '', telephone: '', instagram: '', notes: '', cree: Date.now(), maj: Date.now(), accord: false, desinscrit: false, alcool: false };
  if (brut.includes('@') && brut.includes('.') && !brut.startsWith('@')) c.email = brut; else if (/^[+\d][\d\s.-]{6,}$/.test(brut)) c.telephone = brut; else c.instagram = brut;
  if (estDesinscrit(c)) { toast('Attention : ce contact figure dans les désinscrits'); c.desinscrit = true; }
  D.contacts.push(c); journal(c.id, 'creation', 'Contact créé · source ' + c.source); sauver();
  $('#voile').hidden = true; location.hash = '#/contact/' + c.id;
}
/* Une même personne s'écrit de plusieurs façons : @compte ou URL Instagram, e-mail en majuscules, téléphone avec ou sans indicatif. */
function normaliserCle(x, type) {
  const s = String(x || '').trim().toLowerCase(); if (!s) return '';
  if (type === 'ig' || s.startsWith('@') || /instagram\.com\//.test(s)) { const h = s.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').split(/[/?\s]/)[0]; return h ? '@' + h : ''; }
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return s;
  const d = s.replace(/\D/g, '');
  if (type === 'tel' || (d.length >= 7 && /^[+\d\s().\-/]+$/.test(s))) return d.length >= 7 ? 'tel:' + d.slice(-9) : '';
  return '@' + s;
}
const clesContact = c => [normaliserCle(c.instagram, 'ig'), normaliserCle(c.email), ...String(c.telephone || '').split(/ ou |\/|,/).map(t => normaliserCle(t, 'tel'))].filter(Boolean);
function estDesinscrit(c) { const l = new Set(D.desinscrits.map(x => normaliserCle(x))); return clesContact(c).some(k => l.has(k)); }

/* ---------- CSV ---------- */
function lireCSV(txt) {
  const lignes = []; let ligne = [], champ = '', q = false;
  const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (q) { if (ch === '"' && txt[i + 1] === '"') { champ += '"'; i++; } else if (ch === '"') q = false; else champ += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { ligne.push(champ); champ = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; ligne.push(champ); champ = ''; if (ligne.some(x => x.trim())) lignes.push(ligne); ligne = []; }
    else champ += ch; }
  ligne.push(champ); if (ligne.some(x => x.trim())) lignes.push(ligne);
  return lignes;
}
function importer(txt) {
  const l = lireCSV(txt.replace(/^﻿/, '')); if (l.length < 2) { toast('Fichier vide'); return; }
  const h = l[0].map(x => x.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const mots = x => x.split(/[^a-z0-9]+/).filter(Boolean);
  /* Noms longs : contenus dans l'en-tête ; noms courts (ig, tel, nom) : mot entier, pour qu'« Origine » ne soit pas lu comme Instagram. */
  const pris = new Set();
  const col = (...noms) => { const k = h.findIndex((x, j) => !pris.has(j) && noms.some(n => n.length >= 5 ? x.includes(n) : mots(x).includes(n))); if (k >= 0) pris.add(k); return k; };
  const i = {};
  [['mail', ['email', 'mail', 'courriel']], ['ig', ['instagram', 'ig']], ['tel', ['telephone', 'phone', 'mobile', 'whatsapp', 'tel', 'portable']], ['ent', ['entreprise', 'company', 'commerce', 'business', 'societe', 'enseigne']],
   ['pays', ['pays', 'country']], ['ville', ['ville', 'city']], ['src', ['source']], ['etape', ['etape', 'stage', 'statut']], ['valeur', ['valeur', 'value', 'montant']], ['devise', ['devise', 'currency']],
   ['tags', ['tags', 'tag']], ['metier', ['metier', 'secteur', 'categorie']], ['site', ['website', 'site', 'web']], ['notes', ['notes', 'note']], ['desinscrit', ['desinscrit', 'unsubscribed']], ['alcool', ['alcool']], ['nom', ['nom', 'name', 'contact']]]
    .forEach(([k, n]) => i[k] = col(...n));
  const vrai = x => /^(1|oui|true|vrai|yes|x)$/i.test(String(x).trim());
  const etapeDe = x => { const v = sansAccents(x); const e = ETAPES.find(([k, lib]) => k === v || sansAccents(lib) === v); return e ? e[0] : 'a-contacter'; };
  const existants = new Set(D.contacts.flatMap(clesContact)), nouveaux = []; let doublons = 0, desins = 0;
  l.slice(1).forEach(r => { const g = k => i[k] >= 0 ? (r[i[k]] || '').trim() : '';
    const ville = g('ville'), devise = g('devise').toUpperCase(), metier = g('metier');
    const c = { id: uid(), nom: g('nom') || g('ent') || 'Sans nom', entreprise: g('ent'), email: g('mail'), telephone: g('tel'), instagram: g('ig'), pays: g('pays'), ville, villeCourte: ville,
      site: g('site'), metier: metier ? (listeMetiers().find(m => sansAccents(m) === sansAccents(metier)) || metier) : '', source: SOURCES.find(s2 => sansAccents(s2) === sansAccents(g('src'))) || 'Prospection',
      etape: etapeDe(g('etape')), valeur: Math.max(0, Number(g('valeur').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0), devise: DEVISES.includes(devise) ? devise : 'USD',
      tags: [...new Set([...g('tags').split(/[,;|]/).map(x => x.trim()).filter(Boolean), 'import'])], notes: g('notes'), cree: Date.now(), maj: Date.now(), accord: false, desinscrit: vrai(g('desinscrit')), alcool: vrai(g('alcool')) };
    if (estDesinscrit(c)) { desins++; return; }
    const cles = clesContact(c);
    if (cles.some(k => existants.has(k))) { doublons++; return; }
    cles.forEach(k => existants.add(k)); nouveaux.push(c); });
  if (!nouveaux.length) { toast('Rien à importer' + (doublons ? ' · ' + doublons + ' déjà présents' : '') + (desins ? ' · ' + desins + ' désinscrits' : '')); return; }
  if (!confirm(nouveaux.length + ' nouveaux contacts à importer' + (doublons ? '\n' + doublons + ' déjà présents (ignorés)' : '') + (desins ? '\n' + desins + ' désinscrits (ignorés)' : '') + '\nÉtape de départ : À contacter (sauf si le fichier a une colonne Étape).\n\nImporter ?')) return;
  nouveaux.forEach(c => { D.contacts.push(c); journal(c.id, 'creation', 'Importé depuis un CSV'); });
  sauver(); toast(nouveaux.length + ' importés' + (doublons ? ' · ' + doublons + ' doublons ignorés' : '') + (desins ? ' · ' + desins + ' désinscrits ignorés' : '')); route();
}
function telecharger(nom, contenu, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function exporterCSV() {
  const cols = ['nom', 'entreprise', 'etape', 'source', 'metier', 'ville', 'pays', 'valeur', 'devise', 'email', 'telephone', 'instagram', 'site', 'tags', 'notes', 'accord', 'desinscrit', 'alcool'];
  const q = v => { let x = String(Array.isArray(v) ? v.join(', ') : v ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
  telecharger('crm-weskale-contacts.csv', '﻿' + [cols.join(';'), ...D.contacts.map(c => cols.map(k => q(k === 'etape' ? nomEtape(c[k]) : c[k])).join(';'))].join('\n'), 'text/csv');
}

/* ---------- événements globaux ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ag-jour],[data-sel],[data-sel-tous],[data-tri],[data-plus],[data-lot-relance],[data-lot-suppr],[data-lot-vider],[data-message],[data-msg-copier],[data-msg-wa],[data-msg-mail],[data-mod-nouveau],[data-mod-edit],[data-mod-suppr],[data-mod-ok],[data-reporter],[data-suppr-tache],[data-sem],[data-nt-ok],[data-chercher],[data-renommer-metier],[data-supprimer-metier],[data-ajouter-metier],[data-fpr-raz],[data-fpr-etape],[data-marquer-contacte],[data-noter-appel],[data-appel-ok],[data-relance-demain],[data-nouveau],[data-coche],[data-ouvrir],[data-fermer],[data-creer],[data-export],[data-sauvegarde],[data-reinit],[data-desinscrits-ok],[data-recharger],[data-voir-etape],[data-cles]');
  if (!t) { if (e.target.id === 'voile') $('#voile').hidden = true; return; }
  if (t.dataset.sel) { e.stopPropagation(); FC.sel.has(t.dataset.sel) ? FC.sel.delete(t.dataset.sel) : FC.sel.add(t.dataset.sel); route(); }
  else if (t.dataset.selTous !== undefined) { const v = contactsFiltres().slice(0, FC.limite); const tous = v.every(c => FC.sel.has(c.id)); v.forEach(c => tous ? FC.sel.delete(c.id) : FC.sel.add(c.id)); route(); }
  else if (t.dataset.tri) { FC.sens = FC.tri === t.dataset.tri ? -FC.sens : (t.dataset.tri === 'nom' || t.dataset.tri === 'pays' ? 1 : -1); FC.tri = t.dataset.tri; route(); }
  else if (t.dataset.plus !== undefined) { const y = scrollY; FC.limite += 150; route(); scrollTo(0, y); }
  else if (t.dataset.lotRelance !== undefined) { let n = 0, exclus = 0; [...FC.sel].forEach(id => { const c = contact(id); if (!c) return; if (c.desinscrit || c.alcool) { exclus++; return; } D.taches.push({ id: uid(), contact: id, titre: 'Relancer ' + nomContact(c), echeance: debutJour(Date.now()) + JOUR + 10 * 36e5, fait: false, cree: Date.now() }); n++; }); sauver(); toast(n + ' relance' + (n > 1 ? 's' : '') + ' planifiée' + (n > 1 ? 's' : '') + ' demain' + (exclus ? ' · ' + exclus + ' exclue' + (exclus > 1 ? 's' : '') + ' (désinscrit ou alcool)' : '')); route(); }
  else if (t.dataset.lotSuppr !== undefined) { const n = FC.sel.size; if (confirm('Supprimer définitivement ' + n + ' contact' + (n > 1 ? 's' : '') + ' et leur historique ?')) { const s = FC.sel; D.contacts = D.contacts.filter(c => !s.has(c.id)); D.taches = D.taches.filter(x => !s.has(x.contact)); D.evenements = D.evenements.filter(x => !s.has(x.contact)); D.appels = D.appels.filter(x => !s.has(x.contact)); FC.sel = new Set(); sauver(); toast(n + ' supprimé' + (n > 1 ? 's' : '')); route(); } }
  else if (t.dataset.lotVider !== undefined) { FC.sel = new Set(); route(); }
  else if (t.dataset.message) modaleMessage(t.dataset.message);
  else if (t.dataset.msgCopier) { navigator.clipboard.writeText($('[data-msg-texte]').value).then(() => toast('Message copié')).catch(() => toast('Copie impossible : sélectionne le texte')); noterMessage(contact(t.dataset.msgCopier), 'copié'); }
  else if (t.dataset.msgWa) { const c = contact(t.dataset.msgWa); window.open('https://wa.me/' + numeroWhatsApp(c) + '?text=' + encodeURIComponent($('[data-msg-texte]').value), '_blank', 'noopener'); noterMessage(c, 'WhatsApp'); $('#voile').hidden = true; route(); }
  else if (t.dataset.msgMail) { const c = contact(t.dataset.msgMail); location.href = 'mailto:' + encodeURIComponent(c.email) + '?body=' + encodeURIComponent($('[data-msg-texte]').value); noterMessage(c, 'e-mail'); $('#voile').hidden = true; route(); }
  else if (t.dataset.modNouveau !== undefined) modaleModele('');
  else if (t.dataset.modEdit) modaleModele(t.dataset.modEdit);
  else if (t.dataset.modSuppr) { if (confirm('Supprimer ce message type ?')) { D.modeles.splice(+t.dataset.modSuppr, 1); sauver(); route(); } }
  else if (t.dataset.modOk !== undefined) enregistrerModele(t.dataset.modOk);
  else if (t.dataset.reporter) { const x = D.taches.find(y => y.id === t.dataset.reporter); x.echeance = Math.max(debutJour(Date.now()), debutJour(x.echeance)) + JOUR + 10 * 36e5; sauver(); toast('Reportée au ' + fmtDate(x.echeance)); route(); }
  else if (t.dataset.supprTache) { const k = D.taches.findIndex(y => y.id === t.dataset.supprTache); if (k < 0) return; const x = D.taches.splice(k, 1)[0]; const c = x.auto && contact(x.contact), fam = familleAuto(x.auto);
    if (c && c.projet) c.projet.autosSupprimees = [...new Set([...(c.projet.autosSupprimees || []), fam])];
    sauver(); toastAction('Tâche supprimée', 'Annuler', () => { D.taches.push(x); if (c && c.projet) c.projet.autosSupprimees = (c.projet.autosSupprimees || []).filter(f => f !== fam); sauver(); route(); }); route(); }
  else if (t.dataset.agJour) { const d = $('[data-nt="date"]'), ti = $('[data-nt="titre"]'); if (d) d.value = t.dataset.agJour; if (ti) { ti.focus(); ti.scrollIntoView({ block: 'center', behavior: 'smooth' }); } toast('Tâche pour le ' + fmtDate(enMs(t.dataset.agJour)) + ' : écris-la puis Ajouter'); }
  else if (t.dataset.sem !== undefined) { FAG.decalage = t.dataset.sem === '0' ? 0 : FAG.decalage + Number(t.dataset.sem); route(); }
  else if (t.dataset.ntOk !== undefined) { const v = k => $(`[data-nt="${k}"]`).value.trim(); if (!v('titre')) { toast('Écris la tâche'); return; } const c = v('contact') ? D.contacts.find(x => nomContact(x).toLowerCase() === v('contact').toLowerCase()) : null; if (v('contact') && !c) { toast('Client introuvable : choisis-le dans la liste'); return; } D.taches.push({ id: uid(), contact: c ? c.id : null, titre: v('titre'), echeance: v('date') ? enMs(v('date')) : Date.now(), fait: false, cree: Date.now() }); if (c) journal(c.id, 'tache', 'Tâche ajoutée : ' + v('titre')); sauver(); toast('Tâche ajoutée'); route(); }
  else if (t.dataset.chercher !== undefined) modaleRecherche();
  else if (t.dataset.renommerMetier) renommerMetier(t.dataset.renommerMetier);
  else if (t.dataset.supprimerMetier) supprimerMetier(t.dataset.supprimerMetier);
  else if (t.dataset.ajouterMetier !== undefined) ajouterMetier();
  else if (t.dataset.fprRaz !== undefined) { Object.assign(FPR, { q: '', pays: '', ville: '', metier: '', source: '' }); route(); }
  else if (t.dataset.fprEtape) { FPR.etape = t.dataset.fprEtape; FPR.pays = ''; FPR.ville = ''; FPR.metier = ''; route(); }
  else if (t.dataset.marquerContacte) { const c = contact(t.dataset.marquerContacte); changerEtape(c, 'contacte'); route(); }
  else if (t.dataset.noterAppel !== undefined) modaleAppel(t.dataset.noterAppel);
  else if (t.dataset.appelOk !== undefined) enregistrerAppel();
  else if (t.dataset.relanceDemain) { const c = contact(t.dataset.relanceDemain); if (c.desinscrit || c.alcool) { toast(c.desinscrit ? 'Contact désinscrit : aucune relance' : 'Vend de l’alcool : exclu des relances'); return; } D.taches.push({ id: uid(), contact: c.id, titre: 'Relancer ' + nomContact(c), echeance: debutJour(Date.now()) + JOUR + 10 * 36e5, fait: false, cree: Date.now() }); journal(c.id, 'tache', 'Relance planifiée pour demain'); sauver(); toast('Relance planifiée demain'); route(); }
  else if (t.dataset.nouveau !== undefined) modaleNouveau();
  else if (t.dataset.coche) { const x = D.taches.find(y => y.id === t.dataset.coche); x.fait = !x.fait; if (x.fait) journal(x.contact, 'tache', 'Tâche terminée : ' + x.titre); sauver(); route(); }
  else if (t.dataset.ouvrir) { $('#voile').hidden = true; location.hash = '#/contact/' + t.dataset.ouvrir; }
  else if (t.dataset.fermer !== undefined) $('#voile').hidden = true;
  else if (t.dataset.creer !== undefined) creerDepuisModale();
  else if (t.dataset.export !== undefined) exporterCSV();
  else if (t.dataset.sauvegarde !== undefined) { D.derniereSauvegarde = Date.now(); sauver(); telecharger('crm-weskale-sauvegarde-' + versIso(Date.now()) + '.json', JSON.stringify(D, null, 1), 'application/json'); route(); }
  else if (t.dataset.reinit !== undefined) { if (confirm('Remplacer toutes les données par la démonstration ?')) { D = nettoyer(demo()); migrerAppels(); sauver(); route(); toast('Démonstration remise'); } }
  else if (t.dataset.recharger !== undefined) { if (confirm('Remplacer les données de ce navigateur par la dernière compilation Weskale ?')) chargerWeskale().then(w => { if (w) { D = nettoyer(w); migrerAppels(); sauver(); route(); toast(D.contacts.length + ' contacts chargés'); } else toast('Fichier introuvable'); }); }
  else if (t.dataset.voirEtape) { Object.assign(FC, { etape: t.dataset.voirEtape, q: '', source: '', metier: '', pays: '', cles: false, limite: 150 }); FC.sel = new Set(); }
  else if (t.dataset.cles !== undefined) { FC.cles = true; FC.etape = ''; }
  else if (t.dataset.desinscritsOk !== undefined) { D.desinscrits = $('[data-desinscrits]').value.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean); sauver(); toast(D.desinscrits.length + ' désinscrits'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.fpr === 'q') { FPR.q = t.value; const pos = t.selectionStart; route(); const n = $('[data-fpr="q"]'); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (t.dataset.fc === 'q') { FC.q = t.value; const pos = t.selectionStart; route(); const n = $('[data-fc="q"]'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.fcCles !== undefined) { FC.cles = t.checked; route(); }
  else if (t.dataset.fc) { FC[t.dataset.fc] = t.value; FC.limite = 150; route(); }
  else if (t.dataset.lot) { if (!t.value) return; const n = FC.sel.size; [...FC.sel].forEach(id => { const c = contact(id); if (!c) return; if (t.dataset.lot === 'etape') changerEtape(c, t.value, true, true); else { c.metier = t.value; c.maj = Date.now(); } }); sauver(); toast(n + ' contact' + (n > 1 ? 's' : '') + ' mis à jour'); route(); }
  else if (t.dataset.restaurer !== undefined && t.files[0]) { const r = new FileReader(); r.onload = () => restaurer(String(r.result)); r.readAsText(t.files[0]); }
  else if (t.dataset.fp) { FP[t.dataset.fp] = t.value; route(); }
  else if (t.dataset.fpr && t.dataset.fpr !== 'q') { FPR[t.dataset.fpr] = t.value; if (t.dataset.fpr === 'pays') { FPR.ville = ''; FPR.metier = ''; } if (t.dataset.fpr === 'ville') FPR.metier = ''; route(); }
  else if (t.dataset.fa !== undefined) { FA.jours = Number(t.value); route(); }
  else if (t.dataset.import !== undefined && t.files[0]) { const r = new FileReader(); r.onload = () => importer(String(r.result)); r.readAsText(t.files[0]); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#voile').hidden = true; return; }
  const saisie = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); modaleRecherche(); return; }
  if (!saisie && $('#voile').hidden && e.key === '/') { e.preventDefault(); modaleRecherche(); return; }
  if (!saisie && $('#voile').hidden && e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); modaleNouveau(); return; }
  if (e.key === 'Enter' && e.target.dataset.lotTag !== undefined && e.target.value.trim()) { const tag = e.target.value.trim(); FC.sel.forEach(id => { const c = contact(id); if (c) c.tags = [...new Set([...(c.tags || []), tag])]; }); sauver(); toast('Tag « ' + tag + ' » ajouté'); route(); return; }
  if (e.key === 'Enter' && e.target.dataset.nt !== undefined) { $('[data-nt-ok]').click(); return; }
  if (e.key === 'Enter' && !$('#voile').hidden && e.target.tagName === 'INPUT') { if ($('[data-appel-ok]')) enregistrerAppel(); else if ($('[data-creer]')) creerDepuisModale(); else if ($('[data-mod-ok]')) $('[data-mod-ok]').click(); }
});
window.addEventListener('hashchange', route);
/* Barre du bas (téléphone) : le panneau « Plus » se referme après un choix et avec Échap. */
document.addEventListener('click', e => { const k = document.getElementById('navPlus'); if (k && k.checked && e.target.closest('.nav__liens a, .nav__plus-cherche')) k.checked = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const k = document.getElementById('navPlus'); if (k) k.checked = false; } });

charger().then(() => { majPastille(); route(); });
