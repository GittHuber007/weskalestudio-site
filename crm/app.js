/* CRM Weskale Studio · V1 locale (données de démonstration dans le navigateur). */
'use strict';

const ETAPES_BASE = [
  ['a-contacter', 'À contacter'], ['contacte', 'Contacté, sans réponse'], ['nouveau', 'Nouveau message'], ['a-revoir', 'À revoir'], ['lien', 'Lien envoyé'], ['rdv', 'Rendez-vous'],
  ['appel', 'Appel tenu'], ['devis', 'Devis envoyé'], ['signe', 'Devis signé'], ['production', 'En production'],
  ['livre', 'Livré'], ['suivi', 'Client suivi'], ['perdu', 'Perdu']
];
let ETAPES = ETAPES_BASE.slice();
const SOURCES_BASE = ['Instagram', 'WhatsApp', 'Prospection', 'Prospection mail', 'Pub Meta', 'Site', 'Recommandation', 'Appel', "Appel d'offres"];
let SOURCES = SOURCES_BASE.slice();
const FERMES = ['perdu', 'livre', 'suivi'];
const AVANT = ['a-contacter', 'contacte'];
const MAX_COL = 40;
const DEVISES_BASE = ['USD', 'MAD', 'EUR', 'AED', 'GBP'];
let DEVISES = DEVISES_BASE.slice();
/* ---------- réglages par espace (chaque client adapte le CRM à son métier ; sans réglage = modèle Weskale, inchangé) ----------
   Les clés d'étape restent fixes (la logique en dépend) : on renomme, on masque, on ajoute des étapes à soi. */
const MODELES_METIER = {
  agence: { nom: 'Agence web et de services', noms: {}, cachees: [], sources: null, modules: { prospection: true, suiviProjet: true, appels: true }, acompte: 50 },
  autre: { nom: 'Autre activité', noms: { nouveau: 'Demande reçue', 'a-revoir': 'À rappeler', lien: 'Informations envoyées', rdv: 'Rendez-vous', appel: 'Échange fait', devis: 'Devis envoyé', signe: 'Accord du client', production: 'En cours', livre: 'Terminé', suivi: 'Client fidèle' }, cachees: ['a-contacter', 'contacte'], sources: ['Recommandation', 'Instagram', 'WhatsApp', 'Google', 'Site', 'Appel'], modules: { prospection: false, suiviProjet: false, appels: true }, acompte: 30 },
  bijouterie: { nom: 'Bijouterie, joaillerie', noms: { nouveau: 'Demande reçue', 'a-revoir': 'À rappeler', lien: 'Photos ou catalogue envoyés', rdv: 'Rendez-vous en boutique', appel: 'Visite faite', devis: 'Devis envoyé', signe: 'Commande confirmée', production: 'En fabrication', livre: 'Remis au client', suivi: 'Client fidèle' },
    cachees: ['a-contacter', 'contacte'], sources: ['Passage en boutique', 'Instagram', 'WhatsApp', 'Recommandation', 'Google', 'Site', 'Salon'], modules: { prospection: false, suiviProjet: false, appels: true }, acompte: 50,
    champs: [{ cle: 'f-occasion', nom: 'Occasion', type: 'liste', options: ['Mariage', 'Fiançailles', 'Anniversaire', 'Cadeau', 'Pour soi', 'Autre'] }, { cle: 'f-doigt', nom: 'Taille de doigt', type: 'texte' }, { cle: 'f-pierre', nom: 'Pierre ou métal préféré', type: 'texte' }, { cle: 'f-budgetmax', nom: 'Budget maximum', type: 'nombre' }, { cle: 'f-echeance', nom: 'Date souhaitée', type: 'date' }] },
  clinique: { nom: 'Clinique, cabinet de santé', noms: { nouveau: 'Demande reçue', 'a-revoir': 'À rappeler', lien: 'Informations envoyées', rdv: 'Rendez-vous fixé', appel: 'Consultation faite', devis: 'Plan de traitement envoyé', signe: 'Traitement accepté', production: 'Traitement en cours', livre: 'Traitement terminé', suivi: 'Suivi patient' },
    cachees: ['a-contacter', 'contacte'], sources: ['Appel', 'WhatsApp', 'Google', 'Site', 'Instagram', 'Recommandation', 'Doctolib ou annuaire'], modules: { prospection: false, suiviProjet: false, appels: true }, acompte: 0, lieux: ['Au cabinet', 'Téléconsultation', 'Téléphone', 'Autre'],
    champs: [{ cle: 'f-motif', nom: 'Motif de consultation', type: 'texte' }, { cle: 'f-mutuelle', nom: 'Mutuelle ou assurance', type: 'texte' }, { cle: 'f-naissance', nom: 'Date de naissance', type: 'date' }, { cle: 'f-praticien', nom: 'Praticien', type: 'texte' }, { cle: 'f-premiere', nom: 'Première visite', type: 'case' }] },
  immobilier: { nom: 'Immobilier', noms: { nouveau: 'Nouveau lead', 'a-revoir': 'À rappeler', lien: 'Biens envoyés', rdv: 'Visite fixée', appel: 'Visite faite', devis: 'Offre faite', signe: 'Compromis signé', production: 'Dossier en cours', livre: 'Vente conclue', suivi: 'Client à fidéliser' },
    cachees: ['a-contacter', 'contacte'], sources: ['Portail (Avito, Mubawab…)', 'Site', 'Instagram', 'WhatsApp', 'Appel', 'Recommandation', 'Panneau'], modules: { prospection: false, suiviProjet: false, appels: true }, acompte: 0, lieux: ['Visite sur place', "À l'agence", 'Visio', 'Téléphone', 'Autre'],
    champs: [{ cle: 'f-bien', nom: 'Type de bien', type: 'liste', options: ['Appartement', 'Villa', 'Terrain', 'Local commercial', 'Bureau', 'Riad'] }, { cle: 'f-budgetmax', nom: 'Budget maximum', type: 'nombre' }, { cle: 'f-quartiers', nom: 'Quartiers visés', type: 'texte' }, { cle: 'f-pieces', nom: 'Nombre de pièces', type: 'nombre' }, { cle: 'f-financement', nom: 'Financement', type: 'liste', options: ['Comptant', 'Crédit accordé', 'Crédit à monter', 'À déterminer'] }] },
  commerce: { nom: 'Commerce, restaurant, services', noms: { nouveau: 'Demande reçue', 'a-revoir': 'À rappeler', lien: 'Offre envoyée', rdv: 'Rendez-vous', appel: 'Échange fait', devis: 'Devis envoyé', signe: 'Commande confirmée', production: 'En préparation', livre: 'Livré', suivi: 'Client fidèle' },
    cachees: ['a-contacter', 'contacte'], sources: ['Passage', 'Instagram', 'WhatsApp', 'Google', 'Site', 'Recommandation'], modules: { prospection: false, suiviProjet: false, appels: true }, acompte: 30,
    champs: [{ cle: 'f-produit', nom: 'Produit ou prestation', type: 'texte' }, { cle: 'f-quantite', nom: 'Quantité', type: 'nombre' }, { cle: 'f-echeance', nom: 'Date souhaitée', type: 'date' }] }
};
const TYPES_CHAMP = [['texte', 'Texte'], ['zone', 'Texte long'], ['nombre', 'Nombre'], ['date', 'Date'], ['liste', 'Liste de choix'], ['case', 'Oui / non']];
const MAX_CHAMPS = 12;
const CHAMPS_IMPORT = [['nom', 'Nom'], ['prenom', 'Prénom'], ['famille', 'Nom de famille'], ['ent', 'Entreprise'], ['mail', 'E-mail'], ['tel', 'Téléphone'], ['ig', 'Instagram'], ['site', 'Site web'], ['pays', 'Pays'], ['ville', 'Ville'], ['src', 'Source'], ['etape', 'Étape'], ['metier', 'Métier'], ['valeur', 'Valeur'], ['devise', 'Devise'], ['tags', 'Tags'], ['notes', 'Notes'], ['desinscrit', 'Désinscrit'], ['alcool', 'Vend de l’alcool']];
let IMPORT_CSV = null;   /* lignes du CSV en attente de la fenêtre de correspondance */
const FJ = { q: '', limite: 60 };   /* journal de l'espace : recherche et pagination */
/* Listes longues (suivi, tâches, devis) : on n'affiche qu'un paquet, avec un bouton pour la suite.
   Sans cela, 5 000 contacts donnent des pages de plusieurs milliers de lignes à chaque rendu. */
const FL = { retard: 50, oublies: 50, sansTache: 50, devisAtt: 50, devis: 100, tRetard: 50, tJour: 50, tVenir: 50 };
const pasL = k => k === 'devis' ? 100 : 50;
const paquet = (l, k) => l.slice(0, FL[k]);
const plusL = (l, k) => l.length > FL[k] ? `<div class="actions" style="justify-content:center;margin-top:10px"><button class="btn btn--petit" data-liste-plus="${k}">Afficher ${Math.min(pasL(k), l.length - FL[k])} de plus (${l.length - FL[k]} restants)</button></div>` : '';
const razListes = r => { if (r !== 'suivi') { FL.retard = FL.oublies = FL.sansTache = FL.devisAtt = 50; } if (r !== 'devis') FL.devis = 100; if (r !== 'taches') { FL.tRetard = FL.tJour = FL.tVenir = 50; } };
const vuesEnr = () => (((typeof D !== 'undefined' && D && D.reglages) || {}).vues) || [];
const CLES_VUE = ['q', 'etape', 'metier', 'pays', 'source'];
const memeFiltre = (a, b) => CLES_VUE.every(k => ((a || {})[k] || '') === ((b || {})[k] || '')) && !!(a || {}).cles === !!(b || {}).cles;
/* Champs que le client ajoute lui-même à la fiche (taille de doigt, mutuelle, budget max…). Valeurs dans c.perso. */
const champsPerso = () => (((typeof D !== 'undefined' && D && D.reglages) || {}).champs) || [];
const valPerso = (c, cle) => ((c && c.perso) || {})[cle];
function champPersoHTML(c, f) {
  const v = valPerso(c, f.cle), id = esc(f.cle), tete = `<span class="mono">${esc(f.nom)}</span>`;
  if (f.type === 'case') return `<label>${tete}<select class="champ" data-perso="${id}"><option value="">—</option><option value="1" ${v === true ? 'selected' : ''}>Oui</option><option value="0" ${v === false ? 'selected' : ''}>Non</option></select></label>`;
  if (f.type === 'liste') { const o = [...(f.options || [])]; if (v && !o.includes(v)) o.unshift(String(v));
    return `<label>${tete}<select class="champ" data-perso="${id}"><option value="">—</option>${o.map(x => `<option ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`; }
  if (f.type === 'zone') return `<label>${tete}<textarea class="champ" style="min-height:70px;resize:vertical" data-perso="${id}">${esc(v ?? '')}</textarea></label>`;
  const t = f.type === 'nombre' ? 'number' : f.type === 'date' ? 'date' : 'text';
  return `<label>${tete}<input class="champ" type="${t}" ${f.type === 'nombre' ? 'step="any"' : ''} value="${esc(v ?? '')}" data-perso="${id}"></label>`;
}
const texteValPerso = v => v === true ? 'Oui' : v === false ? 'Non' : v == null ? '' : String(v);
const modeleActuel = () => MODELES_METIER[((typeof D !== 'undefined' && D && D.reglages) || {}).modele] || null;
const pctAcompte = () => { const r = (D && D.reglages) || {}, m = modeleActuel(); return Number.isFinite(Number(r.acompte)) && r.acompte !== '' && r.acompte != null ? Math.min(100, Math.max(0, Number(r.acompte))) : (m && m.acompte != null ? m.acompte : 50); };
/* Devise par défaut : l'euro, pas la première de la liste proposée (c'était le dollar).
   Chaque client choisit la sienne dans Réglages ; celle d'un contact déjà saisi n'est jamais modifiée. */
const deviseDefaut = () => ((D && D.reglages && D.reglages.devise) || (DEVISES.includes('EUR') ? 'EUR' : DEVISES[0]));
/* Rôle d'équipe : un commercial ne voit que les contacts qui lui sont attribués. Avant, le filtre
   n'agissait que sur l'écran : l'export CSV, l'export du journal et la sauvegarde complète
   sortaient TOUT, y compris les fiches et les notes du patron. Les exports respectent le rôle.
   À savoir et à dire au client : ce n'est pas un coffre-fort. Les données de l'espace restent dans
   la mémoire du navigateur de ce membre ; quelqu'un qui sait ouvrir les outils du navigateur les
   atteindrait. Pour une vraie séparation, il faut un espace par personne. */
const visibleEquipe = c => !c || !(window.Equipe && typeof Equipe.visible === 'function') || Equipe.visible(c);
const equipeRestreint = () => !!(window.Equipe && typeof Equipe.role === 'function' && Equipe.role() !== 'patron');
const lectureSeule = () => !!(window.Equipe && typeof Equipe.role === 'function' && Equipe.role() === 'lecture');
/* Nom des fichiers exportés : celui du client. Jamais « weskale » dans le dossier d'un autre. */
function prefixeFichier() {
  const r = (D && D.reglages) || {}, id = r.identite && typeof r.identite === 'object' ? r.identite : {}, em = r.emetteur && typeof r.emetteur === 'object' ? r.emetteur : {};
  const s = String(id.entreprise || em.nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || 'crm';
}
const modules = () => ({ prospection: true, suiviProjet: true, appels: true, ...(((typeof D !== 'undefined' && D && D.reglages) || {}).modules || {}) });
function etapesDe(r, pid) {
  const e = confEtapes(r, pid) || {}, noms = e.noms || {}, cach = new Set(e.cachees || []);
  const l = ETAPES_BASE.map(([k, n]) => [k, String(noms[k] || n)]);
  /* Une étape ajoutée se range après son repère (étape d'origine OU étape ajoutée), et après celles déjà rangées
     derrière ce même repère : « Essai A » puis « Essai B » après « Devis envoyé » sortent dans cet ordre. */
  const perso = (Array.isArray(e.perso) ? e.perso : []).filter(x => x && /^p-[\w-]{1,40}$/.test(x.cle)), cles = new Set(perso.map(x => x.cle)), parent = {};
  const derriere = (k, a) => { let p = parent[k], n = 0; while (p && n++ < 12) { if (p === a) return true; p = parent[p]; } return false; };
  let reste = perso, tour = 0;
  while (reste.length && tour++ < 12) {
    const attente = [];
    reste.forEach(x => { const i = l.findIndex(y => y[0] === x.apres);
      if (i < 0 && cles.has(x.apres) && x.apres !== x.cle) { attente.push(x); return; }
      let j = i >= 0 ? i + 1 : l.length - 1; if (i >= 0) while (j < l.length && derriere(l[j][0], x.apres)) j++;
      l.splice(j, 0, [x.cle, String(x.nom || 'Étape')]); parent[x.cle] = i >= 0 ? x.apres : ''; });
    if (attente.length === reste.length) break;
    reste = attente;
  }
  if (tour > 0) perso.filter(x => !l.some(y => y[0] === x.cle)).forEach(x => l.splice(l.length - 1, 0, [x.cle, String(x.nom || 'Étape')]));
  /* Ordre choisi dans Réglages (flèches ↑ ↓), enregistré dans la configuration du pipeline (`ordre`).
     Sans `ordre`, rien ne change. Une étape ne franchit jamais « signe » (le compte des signés en dépend)
     et « perdu » reste la dernière. Une étape absente de `ordre` (ajoutée ensuite) se range derrière sa voisine. */
  const ordre = Array.isArray(e.ordre) ? e.ordre : [];
  if (ordre.length) {
    const iS = l.findIndex(x => x[0] === 'signe'), zone = new Map(l.map((x, i) => [x[0], x[0] === 'perdu' ? 3 : i < iS ? 0 : i === iS ? 1 : 2]));
    const res = [], pris = new Set();
    ordre.forEach(k => { const x = l.find(y => y[0] === k); if (x && !pris.has(k)) { pris.add(k); res.push(x); } });
    l.forEach((x, i) => { if (pris.has(x[0])) return; let j = -1; for (let p = i - 1; p >= 0 && j < 0; p--) j = res.findIndex(y => y[0] === l[p][0]); res.splice(j + 1, 0, x); pris.add(x[0]); });
    const trie = res.map((x, i) => [x, i]).sort((a, b) => (zone.get(a[0][0]) - zone.get(b[0][0])) || (a[1] - b[1])).map(a => a[0]);
    l.splice(0, l.length, ...trie);
  }
  return { toutes: l, cach };
}
/* ---------- plusieurs pipelines ----------
   Un même espace peut suivre plusieurs parcours à la fois : Ventes, Recrutement, SAV, Partenaires.
   Les clés d'étape restent les mêmes partout (toute la logique du CRM en dépend) ; ce qui change d'un
   pipeline à l'autre, ce sont les noms des étapes, celles qui sont masquées et celles qu'on a ajoutées.
   Le pipeline d'origine reste `r.etapes`, exactement comme avant : un espace qui n'a qu'un pipeline ne
   voit absolument rien changer, et c'est la règle à ne jamais casser. */
const MAX_PIPELINES = 8;
const pipelinesEnr = r => Array.isArray((r || {}).pipelines) ? r.pipelines : [];
const nomPipelineDefaut = r => String((r || {}).pipelineNom || 'Pipeline').slice(0, 40);
/* [[id, nom], …] — l'identifiant vide est le pipeline d'origine. */
const listePipelines = r => [['', nomPipelineDefaut(r)], ...pipelinesEnr(r).map(p => [p.id, p.nom])];
const plusieursPipelines = () => pipelinesEnr((typeof D !== 'undefined' && D && D.reglages) || {}).length > 0;
const pipelineActif = () => { const r = (typeof D !== 'undefined' && D && D.reglages) || {}, a = r.pipelineActif || ''; return a && pipelinesEnr(r).some(p => p.id === a) ? a : ''; };
const confEtapes = (r, pid) => { const id = pid === undefined ? pipelineActif() : pid; if (!id) return (r || {}).etapes || {}; const p = pipelinesEnr(r).find(x => x.id === id); return (p && p.etapes) || {}; };
/* Même chose, mais pour écrire : crée la configuration si elle manque. */
function confEtapesEcrire(r, pid) {
  const id = pid === undefined ? pipelineActif() : pid, p = pipelinesEnr(r).find(x => x.id === id);
  if (!id || !p) return (r.etapes = r.etapes || { noms: {}, cachees: [], perso: [] });
  return (p.etapes = p.etapes || { noms: {}, cachees: [], perso: [] });
}
const pipelineDe = c => { const r = (typeof D !== 'undefined' && D && D.reglages) || {}, p = (c && c.pipeline) || ''; return p && pipelinesEnr(r).some(x => x.id === p) ? p : ''; };
const nomPipeline = id => (listePipelines((typeof D !== 'undefined' && D && D.reglages) || {}).find(x => x[0] === (id || '')) || ['', ''])[1];
/* Nom d'une étape dans le pipeline d'un contact : deux pipelines peuvent nommer la même étape autrement. */
const nomEtapeDans = (k, pid) => { const e = etapesDe((typeof D !== 'undefined' && D && D.reglages) || {}, pid).toutes.find(x => x[0] === k); return esc(e ? e[1] : k); };
/* Toutes les clés d'étape de tous les pipelines : sert à valider c.etape sans effacer l'étape d'un autre pipeline. */
const toutesEtapesCles = r => { const s = new Set(ETAPES_BASE.map(x => x[0])); listePipelines(r).forEach(([id]) => etapesDe(r, id).toutes.forEach(e => s.add(e[0]))); return s; };

function appliquerMarque(hex) {
  const st = document.documentElement.style;
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) { st.removeProperty('--marque'); st.removeProperty('--marque-texte'); return; }
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const L = .2126 * r + .7152 * g + .0722 * b;
  st.setProperty('--marque', hex); st.setProperty('--marque-texte', L > .179 ? '#0b0c0b' : '#ffffff');
}
const contrasteSurNoir = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return (.2126 * r + .7152 * g + .0722 * b + .05) / .05; };
/* Rang d'une étape dans l'ordre de l'espace : une étape ajoutée se place après son étape de base. */
/* `pid` : le pipeline où lire l'ordre (celui du contact). Sans `pid`, le pipeline affiché, comme avant.
   Une affaire posée sur une étape ajoutée dans SON pipeline garde son rang même quand un autre est affiché. */
const cacheRang = new Map();
function rang(k, pid) {
  const r = (typeof D !== 'undefined' && D && D.reglages) || {}, id = pid === undefined ? pipelineActif() : (pid || ''), cle = JSON.stringify(confEtapes(r, id) || null);
  let x = cacheRang.get(id); if (!x || x.cle !== cle) { x = { cle, map: new Map(etapesDe(r, id).toutes.map((e, i) => [e[0], i])) }; cacheRang.set(id, x); }
  return x.map.has(k) ? x.map.get(k) : -1;
}
const rangC = (c, k) => rang(k, pipelineDe(c));
const apresSigne = c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'signe');
const apresLivre = c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'livre');
/* Nom d'étape en texte brut (journal, messages, CSV) : l'échappement HTML se fait à l'affichage seulement. */
const nomEtapeBrut = (k, pid) => { const e = etapesDe((typeof D !== 'undefined' && D && D.reglages) || {}, pid).toutes.find(x => x[0] === k); return e ? e[1] : String(k || ''); };
/* Champ de saisie d'un nom d'étape (Réglages) : un champ n'est jamais traduit par i18n.js, il montrait donc
   « Devis envoyé » dans une interface en anglais. En anglais, un nom identique à un nom livré (modèle de base ou
   modèle de métier) s'affiche traduit, comme WKI18N.defaut ; un nom retouché par l'utilisateur reste tel quel.
   Affichage seulement : les réglages enregistrés ne changent pas. */
let NOMS_ETAPES_LIVRES = null;
function nomEtapeAffiche(n) {
  if (!(window.WKI18N && WKI18N.langue === 'en' && WKI18N.exact)) return n;
  if (!NOMS_ETAPES_LIVRES) { NOMS_ETAPES_LIVRES = new Set(ETAPES_BASE.map(x => x[1])); Object.values(MODELES_METIER).forEach(m => Object.values(m.noms || {}).forEach(v => NOMS_ETAPES_LIVRES.add(v))); }
  return NOMS_ETAPES_LIVRES.has(n) ? WKI18N.exact(n) : n;
}
/* Les étapes affichées d'un pipeline : une étape masquée reste visible si ce pipeline s'en sert encore. */
function etapesVisibles(pid) {
  const r = (typeof D !== 'undefined' && D && D.reglages) || {}, { toutes, cach } = etapesDe(r, pid);
  const utilisees = new Set((D && D.contacts || []).filter(c => pipelineDe(c) === (pid || '')).map(c => c.etape));
  return toutes.filter(([k]) => !cach.has(k) || utilisees.has(k) || k === 'perdu').map(([k, n]) => [k, esc(n)]);
}
function appliquerReglages() {
  const r = D.reglages || {};
  ETAPES = etapesVisibles(pipelineActif());
  SOURCES = Array.isArray(r.sources) && r.sources.length ? r.sources.map(x => String(x).replace(/[<>\u0000-\u001f]/g, '')) : SOURCES_BASE.slice();
  DEVISES = Array.isArray(r.devises) && r.devises.length ? r.devises.filter(d => /^[A-Z]{3}$/.test(d)) : DEVISES_BASE.slice();
  const m = modules();
  [['prospection', m.prospection], ['appels', m.appels]].forEach(([k, v]) => document.querySelectorAll('.nav__liens a[data-r="' + k + '"]').forEach(a => a.style.display = v ? '' : 'none'));
  appliquerMarque(r.identite && r.identite.couleur);
  const ent = r.identite && r.identite.entreprise, sp = document.querySelector('.nav__logo span');
  /* Nom vidé : le menu et l'onglet reprennent tout de suite le nom d'origine (relevé au premier passage). */
  const o = appliquerReglages.origine = appliquerReglages.origine || { titre: document.title, logo: sp && sp.firstChild ? sp.firstChild.textContent : '' };
  document.title = ent ? ent + ' · CRM' : o.titre; if (sp && sp.firstChild) sp.firstChild.textContent = ent || o.logo;
}
/* Les étapes d'un pipeline, validées : mêmes règles pour le pipeline d'origine et pour les autres. */
/* Ordre des étapes choisi dans Réglages : clés connues de ce pipeline, sans doublon, sans « perdu » (toujours la dernière). */
function ordreValide(e, cles) {
  const pc = new Set((Array.isArray(e.perso) ? e.perso : []).filter(x => x && /^p-[\w-]{1,40}$/.test(x.cle)).map(x => x.cle));
  const o = Array.isArray(e.ordre) ? [...new Set(e.ordre.filter(k => typeof k === 'string' && k !== 'perdu' && (cles.includes(k) || pc.has(k))))].slice(0, 40) : [];
  return o.length ? { ordre: o } : {};
}
function etapesValides(e, cles, txt) {
  e = (e && typeof e === 'object' && !Array.isArray(e)) ? e : {};
  const noms = {};
  Object.entries(e.noms || {}).forEach(([k, v]) => { if (cles.includes(k) && typeof v === 'string' && v.trim()) noms[k] = txt(v.trim(), 40); });
  return { noms,
    cachees: (Array.isArray(e.cachees) ? e.cachees : []).filter(k => cles.includes(k) && k !== 'perdu'),
    perso: (() => { const l = (Array.isArray(e.perso) ? e.perso : []).filter(x => x && /^p-[\w-]{1,40}$/.test(x.cle)).slice(0, 10), pc = new Set(l.map(x => x.cle));
      return l.map(x => ({ cle: x.cle, nom: txt(x.nom || 'Étape', 40), apres: cles.includes(x.apres) || (pc.has(x.apres) && x.apres !== x.cle) ? x.apres : 'rdv' })); })(), ...ordreValide(e, cles) };
}
function nettoyerReglages(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return undefined;
  const txt = (x, n = 60) => String(x ?? '').replace(/[<>\u0000-\u001f]/g, '').slice(0, n), liste = (l, n = 40) => Array.isArray(l) ? [...new Set(l.filter(x => typeof x === 'string' && x.trim()).map(x => txt(x.trim(), n)))].slice(0, 40) : null;
  const cles = ETAPES_BASE.map(x => x[0]);
  const out = { etapes: etapesValides(r.etapes, cles, txt) };
  const pl = Array.isArray(r.pipelines) ? r.pipelines.filter(x => x && typeof x === 'object' && /^pl-[\w-]{1,40}$/.test(x.id || '')).slice(0, MAX_PIPELINES - 1)
    .map(x => ({ id: x.id, nom: txt(x.nom, 40).trim() || 'Pipeline', etapes: etapesValides(x.etapes, cles, txt) })) : null;
  if (pl && pl.length) out.pipelines = pl;
  if (typeof r.pipelineNom === 'string' && r.pipelineNom.trim()) out.pipelineNom = txt(r.pipelineNom.trim(), 40);
  if (typeof r.pipelineActif === 'string' && pl && pl.some(p => p.id === r.pipelineActif)) out.pipelineActif = r.pipelineActif;
  const ch = Array.isArray(r.champs) ? r.champs.filter(x => x && typeof x === 'object' && /^f-[\w-]{1,40}$/.test(x.cle || '')).slice(0, MAX_CHAMPS).map(x => {
    const t = TYPES_CHAMP.some(([k]) => k === x.type) ? x.type : 'texte', o = t === 'liste' ? (liste(x.options, 40) || []).slice(0, 20) : null;
    return { cle: x.cle, nom: txt(x.nom || 'Champ', 40), type: t, ...(o && o.length ? { options: o } : {}) };
  }) : null;
  if (ch && ch.length) out.champs = ch;
  if (['tous', 'email', 'tel'].includes(r.doublonCle)) out.doublonCle = r.doublonCle;
  const vu = Array.isArray(r.vues) ? r.vues.filter(x => x && typeof x === 'object' && typeof x.nom === 'string' && x.nom.trim()).slice(0, 20)
    .map(x => ({ nom: txt(x.nom.trim(), 40), f: { q: txt((x.f || {}).q, 200), etape: txt((x.f || {}).etape, 40), metier: txt((x.f || {}).metier, 40), pays: txt((x.f || {}).pays, 40), source: txt((x.f || {}).source, 40), cles: !!(x.f || {}).cles } })) : null;
  if (vu && vu.length) out.vues = vu;
  const so = liste(r.sources); if (so && so.length) out.sources = so;
  const de = Array.isArray(r.devises) ? r.devises.filter(d => typeof d === 'string' && /^[A-Z]{3}$/.test(d)).slice(0, 10) : null; if (de && de.length) out.devises = de;
  if (r.modules && typeof r.modules === 'object') out.modules = { prospection: r.modules.prospection !== false, suiviProjet: r.modules.suiviProjet !== false, appels: r.modules.appels !== false };
  if (r.identite && typeof r.identite === 'object') out.identite = { entreprise: txt(r.identite.entreprise, 80), ...(/^#[0-9a-f]{6}$/i.test(r.identite.couleur || '') ? { couleur: r.identite.couleur.toLowerCase() } : {}) };
  if (typeof r.modele === 'string' && MODELES_METIER[r.modele]) out.modele = r.modele;
  if (/^[A-Z]{3}$/.test(r.devise || '')) out.devise = r.devise;
  if (r.acompte != null && r.acompte !== '' && Number.isFinite(Number(r.acompte))) out.acompte = Math.min(100, Math.max(0, Math.round(Number(r.acompte))));
  Object.keys(r).forEach(k => { if (!(k in out) && !['etapes', 'pipelines', 'pipelineNom', 'pipelineActif', 'sources', 'devises', 'modules', 'identite', 'modele', 'devise', 'acompte', 'champs', 'vues', 'doublonCle'].includes(k)) out[k] = r[k]; });   /* autres modules (devis, automatisations…) */
  return out;
}
function appliquerModeleMetier(cle) {
  const m = MODELES_METIER[cle]; if (!m) return;
  const r = D.reglages = nettoyerReglages(D.reglages || {}) || {};
  r.modele = cle;
  const ce = confEtapesEcrire(r); ce.noms = { ...m.noms }; ce.cachees = [...m.cachees]; ce.perso = ce.perso || [];
  if (m.sources) r.sources = [...m.sources]; else delete r.sources;
  /* Les champs du modèle s'AJOUTENT à ceux que le client a déjà créés (rien n'est retiré ni caché). */
  if (m.champs) { const ex = Array.isArray(r.champs) ? r.champs : [], noms = new Set(ex.map(f => sansAccents(f.nom))), cles = new Set(ex.map(f => f.cle));
    r.champs = [...ex, ...m.champs.filter(x => !noms.has(sansAccents(x.nom)) && !cles.has(x.cle)).map(x => ({ ...x, ...(x.options ? { options: [...x.options] } : {}) }))].slice(0, MAX_CHAMPS); }
  r.modules = { ...m.modules };
  if (m.acompte != null) r.acompte = m.acompte;
}
const CLE = 'wkcrm-v1';
/* Stockage local : localStorage d'abord (synchrone, instantané). Dès qu'il refuse (environ 5 Mo,
   soit à peu près 3 000 contacts), on bascule dans IndexedDB, qui accepte beaucoup plus, sans
   rien perdre au passage. Un marqueur dit où lire au prochain démarrage. */
const CLE_IDB = CLE + '-idb', IDB = { nom: 'wkcrm', magasin: 'etat', cle: 'D' };
let GROS = false, derniereSauve = '', minuteurIdb = 0;
const enMo = o => (Math.round(o / 1e5) / 10).toLocaleString('fr-FR') + ' Mo';
function idbOuvrir() {
  return new Promise((ok, non) => {
    if (!self.indexedDB) return non(new Error('IndexedDB indisponible'));
    const r = indexedDB.open(IDB.nom, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(IDB.magasin)) r.result.createObjectStore(IDB.magasin); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => non(r.error || new Error('ouverture refusée'));
  });
}
function idbLire() {
  return idbOuvrir().then(b => new Promise((ok, non) => {
    const d = b.transaction(IDB.magasin, 'readonly').objectStore(IDB.magasin).get(IDB.cle);
    d.onsuccess = () => ok(typeof d.result === 'string' ? d.result : null);
    d.onerror = () => non(d.error);
  })).catch(() => null);
}
function idbEcrire(j) {
  return idbOuvrir().then(b => new Promise((ok, non) => {
    const t = b.transaction(IDB.magasin, 'readwrite');
    t.objectStore(IDB.magasin).put(j, IDB.cle);
    t.oncomplete = () => ok(true);
    t.onerror = t.onabort = () => non(t.error || new Error('écriture refusée'));
  }));
}
/* La dernière frappe ne doit pas rester en l'air si l'onglet se ferme. */
/* Onglet caché (changement d'onglet, téléphone verrouillé, fermeture) : on écrit tout de suite, sans attendre les 300 ms. */
const ecrireTout = () => { if (GROS && derniereSauve && sauver.enAttente) { clearTimeout(minuteurIdb); sauver.enAttente = false; idbEcrire(derniereSauve).catch(() => {}); } };
addEventListener('pagehide', ecrireTout);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ecrireTout(); });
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
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: d || 'MAD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(v)); }
  catch (e) { return Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' ' + (d || ''); }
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
  const rg = nettoyerReglages(n.reglages); if (rg) n.reglages = rg; else delete n.reglages;
  const etapes = toutesEtapesCles(n.reglages), plIds = new Set(pipelinesEnr(n.reglages).map(p => p.id)), issues = ISSUES.map(i => i[0]), corresp = {};
  n.contacts = n.contacts.filter(c => c && typeof c === 'object').map(c => {
    if (typeof c.id !== 'string' || !ID_OK.test(c.id)) { const nid = uid(); corresp[c.id] = nid; c.id = nid; }
    if (!etapes.has(c.etape)) c.etape = 'a-contacter';
    if (c.pipeline != null && !plIds.has(c.pipeline)) delete c.pipeline;
    if (c.devise && !/^[A-Z]{3}$/.test(c.devise)) c.devise = DEVISES[0];
    if (c.valeur != null && c.valeur !== '' && !Number.isFinite(Number(c.valeur))) c.valeur = 0;
    if (!Array.isArray(c.tags)) c.tags = [];
    if (c.perso && typeof c.perso === 'object' && !Array.isArray(c.perso)) {
      const pp = {};
      Object.entries(c.perso).slice(0, 40).forEach(([k, v]) => { if (/^f-[\w-]{1,40}$/.test(k) && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') && v !== '') pp[k] = typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 5000) : v; });
      if (Object.keys(pp).length) c.perso = pp; else delete c.perso;
    } else if (c.perso != null) delete c.perso;
    return c;
  });
  const idsC = new Set(n.contacts.map(c => c.id));
  const lien = x => { if (x.contact in corresp) x.contact = corresp[x.contact]; return x; };
  ['taches', 'evenements', 'appels'].forEach(k => { n[k] = n[k].filter(x => x && typeof x === 'object').map(lien).map(x => { if (typeof x.id !== 'string' || !ID_OK.test(x.id)) x.id = uid(); if (x.contact != null && !idsC.has(x.contact) && k !== 'taches') x.contact = null; return x; }); });
  n.appels.forEach(a => { if (!issues.includes(a.issue)) a.issue = 'joint'; if (a.duree != null && !Number.isFinite(Number(a.duree))) a.duree = 0; });
  n.modeles = n.modeles.filter(m => m && typeof m === 'object').map(m => ({ titre: String(m.titre ?? ''), texte: String(m.texte ?? '') }));
  n.desinscrits = n.desinscrits.filter(x => typeof x === 'string' || typeof x === 'number').map(String);
  if (n.metiers != null) n.metiers = Array.isArray(n.metiers) ? n.metiers.filter(x => typeof x === 'string') : [];
  if (n.pasDoublons != null) n.pasDoublons = Array.isArray(n.pasDoublons) ? n.pasDoublons.filter(x => typeof x === 'string') : [];
  if (n.reglages != null && (typeof n.reglages !== 'object' || Array.isArray(n.reglages))) n.reglages = {};
  if (n.reglages && n.reglages.lienAvis && !/^https:\/\//i.test(n.reglages.lienAvis)) n.reglages.lienAvis = '';
  return n;
}
const vide = () => ({ contacts: [], taches: [], evenements: [], desinscrits: [], appels: [], version: 1, origine: 'compte' });
async function charger() {
  if (window.Compte) {
    /* Version en ligne : un compte autorisé, un espace par compte, lecture obligatoire avant toute écriture. */
    await Compte.exigerConnexion();
    Compte.surFusion = donnees => { D = nettoyer(donnees); route.garderSaisie = true; route(); toast('Modifications d’un autre appareil fusionnées'); };
    D = nettoyer((await Compte.preparer()) || vide());
  } else {
    let local = null, brut = null;
    try { if (localStorage.getItem(CLE_IDB) === '1') { GROS = true; brut = await idbLire(); } } catch (e) {}
    if (brut == null) { try { brut = localStorage.getItem(CLE); } catch (e) {} }
    try { local = JSON.parse(brut); } catch (e) {}
    D = local;
    if (!D || !Array.isArray(D.contacts)) { const w = await chargerWeskale(); D = w || demo(); }
    D = nettoyer(D);
  }
  migrerAppels();
  if (!window.Compte || Compte.role === 'proprietaire') await appliquerCorrectionsLiens();
  /* Contacts déjà passés en « Devis envoyé » sans date : la date prend le jour où la carte a été déplacée. */
  D.contacts.filter(c => c.etape === 'devis' && !(c.projet && c.projet.devisEnvoi)).forEach(c => { projetDe(c).devisEnvoi = versIso(c.maj || Date.now()); journal(c.id, 'note', 'Date d’envoi du devis mise au ' + fmtDate(enMs(c.projet.devisEnvoi)) + ' (automatique)'); });
  D.contacts.filter(c => c.projet).forEach(automatismes);
  CRM.emit('chargement');
  if (window.Compte) { Compte.finChargement(D); majPastille(); }
  else sauver();
  document.querySelector('.nav__demo').textContent = window.Compte ? '' : (D.origine === 'donnees-weskale' ? 'Données Weskale · ' + (D.compile_le || '').slice(0, 10) : 'Données de démonstration');
}
function sauver() {
  if (window.Compte) { if (Compte.user) { Compte.enregistrer(D); } majPastille(); return; }
  const j = JSON.stringify(D);
  if (!GROS) {
    try {
      localStorage.setItem(CLE, j);
      if (j.length > 3.2e6 && !sauver.alerte) { sauver.alerte = true; toastAction('Beaucoup de données (' + enMo(j.length) + ') : télécharge une sauvegarde de temps en temps', 'Sauvegarder', () => document.querySelector('[data-sauvegarde]') ? document.querySelector('[data-sauvegarde]').click() : (location.hash = '#/reglages')); }
      majPastille(); return;
    } catch (e) { GROS = true; }   /* stockage simple plein : on passe à IndexedDB sans rien perdre */
  }
  derniereSauve = j; sauver.enAttente = true;
  /* Le marqueur est posé dès la bascule : au rechargement, la base est lue (la copie simple reste le repli). */
  try { localStorage.setItem(CLE_IDB, '1'); } catch (e) {}
  clearTimeout(minuteurIdb);
  minuteurIdb = setTimeout(() => (sauver.enAttente = false, idbEcrire(derniereSauve)).then(() => {
    try { localStorage.setItem(CLE_IDB, '1'); localStorage.removeItem(CLE); } catch (e) {}   /* copie confirmée ailleurs : la place est rendue */
    if (!sauver.gros) { sauver.gros = true; toast('Données trop volumineuses pour le stockage simple (' + enMo(derniereSauve.length) + ') : elles sont maintenant gardées dans la base du navigateur.'); }
  }).catch(() => { if (!sauver.rate) { sauver.rate = true; toastAction('Sauvegarde impossible : télécharge une sauvegarde tout de suite.', 'Réglages', () => location.hash = '#/reglages'); } }), 300);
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

let indexContacts = { liste: null, n: -1, map: null };
const contact = id => { if (indexContacts.liste !== D.contacts || indexContacts.n !== D.contacts.length) indexContacts = { liste: D.contacts, n: D.contacts.length, map: new Map(D.contacts.map(x => [x.id, x])) }; const c = indexContacts.map.get(id); return c && c.id === id ? c : D.contacts.find(x => x.id === id); };
/* ---------- événements pour les modules (automatisations.js, devis.js…) ----------
   CRM.on(nom, fn) ; noms : chargement, rendu {vue, param}, etape {c, avant, apres, lot}, contact-cree {c, origine},
   tag {c, tag}, appel {c, appel}, rdv {c, type: fixe|tenu|manque}, tache-faite {t}. Un module qui plante ne casse pas l'app. */
/* Bus des modules. « chargement » n'arrive qu'une fois, et un module charge apres app.js peut
   s'abonner apres coup (le navigateur telecharge encore son fichier pendant que charger() tourne) :
   on le lui rejoue. Les autres evenements ne sont jamais rejoues, ils decrivent un instant precis. */
const CRM = window.CRM = { ecoute: {}, passe: {},
  on(n, f) { (this.ecoute[n] = this.ecoute[n] || []).push(f);
    if (n === 'chargement' && this.passe[n]) { try { f(this.passe[n]); } catch (e) { console.warn('Module CRM (' + n + ') :', e); } } },
  emit(n, x) { x = x || {}; if (n === 'chargement') this.passe[n] = x; (this.ecoute[n] || []).forEach(f => { try { f(x); } catch (e) { console.warn('Module CRM (' + n + ') :', e); } }); } };
/* `plus` ajoute des champs bruts à la ligne de journal. Sert au temps passé par étape :
   le texte ne contient que le NOM affiché d'une étape, qui peut être renommé ou ambigu entre
   deux pipelines ; la clé, elle, ne bouge jamais. Les anciennes lignes n'en ont pas : qui les lit
   doit retomber sur le texte. */
function journal(contactId, type, texte, auto, plus) { D.evenements.push({ id: uid(), contact: contactId, type, texte, quand: Date.now(), ...(auto ? { auto: true } : {}), ...(plus || {}) }); }
function changerEtape(c, etape, silencieux, sansSauver, enLot) {
  if (c.etape === etape) return;
  const avant = c.etape, majAvant = c.maj, signeAvant = c.signeLe;
  const projetAvant = c.projet ? JSON.parse(JSON.stringify(c.projet)) : undefined;
  const tachesAvant = new Set(D.taches.map(t => t.id)), evtsAvant = D.evenements.length;
  journal(c.id, 'etape', 'Étape : ' + nomEtapeBrut(c.etape, pipelineDe(c)) + ' → ' + nomEtapeBrut(etape, pipelineDe(c)), false, { de: c.etape, vers: etape, pipeline: c.pipeline || '' });
  c.etape = etape; c.maj = Date.now();
  if (etape === 'signe' && !c.signeLe) c.signeLe = Date.now();
  if (etape === 'signe') { const p = projetDe(c); if (!p.signe) p.signe = versIso(Date.now()); }
  /* Devis envoyé sans date : la date d'envoi prend le jour J (modifiable dans la fiche). */
  if (etape === 'devis') { const p = projetDe(c); if (!p.devisEnvoi) { p.devisEnvoi = versIso(Date.now()); journal(c.id, 'note', 'Date d’envoi du devis mise au ' + fmtDate(enMs(p.devisEnvoi)) + ' (automatique)', true); } }
  /* Étapes client : le suivi s'ouvre et les tâches automatiques se créent, quel que soit le chemin (glisser, fiche, lot, appel). */
  if (ETAPES_CLIENT.includes(etape)) automatismes(c);
  const rdvAvant = c.rdv, fermees = [];
  { const o = k => rangC(c, k), oe = o(etape);
    D.taches.filter(t => t.contact === c.id && !t.fait && t.auto && ((familleAuto(t.auto) === 'devis' && (oe >= o('signe') || oe < o('devis')) && etape !== 'perdu') || (familleAuto(t.auto) === 'expire' && oe !== o('devis')) || (familleAuto(t.auto) === 'acompte' && oe < o('signe'))))
      .forEach(t => { t.fait = true; fermees.push(t.id); }); }
  if (etape === 'perdu') {
    D.taches.filter(t => t.contact === c.id && !t.fait).forEach(t => { t.fait = true; fermees.push(t.id); });
    if (c.rdv) { journal(c.id, 'note', 'Rendez-vous retiré (contact perdu)'); delete c.rdv; }
    if (fermees.length) journal(c.id, 'tache', fermees.length + ' tâche' + (fermees.length > 1 ? 's' : '') + ' fermée' + (fermees.length > 1 ? 's' : '') + ' (contact perdu)', true);
  }
  CRM.emit('etape', { c, avant, apres: etape, lot: !!enLot, fermees });
  const tachesCreees = new Set(D.taches.filter(t => t.contact === c.id && !tachesAvant.has(t.id)).map(t => t.id)), evtsCrees = new Set(D.evenements.slice(evtsAvant).map(e => e.id)), projetApres = JSON.stringify(c.projet);
  if (!sansSauver) sauver();
  const annuler = () => {
    c.etape = avant; c.maj = majAvant;
    if (signeAvant === undefined) delete c.signeLe; else c.signeLe = signeAvant;
    if (JSON.stringify(c.projet) === projetApres) { if (projetAvant === undefined) delete c.projet; else c.projet = projetAvant; }
    D.taches = D.taches.filter(t => !tachesCreees.has(t.id));
    D.taches.forEach(t => { if (fermees.includes(t.id)) t.fait = false; });
    if (rdvAvant) c.rdv = rdvAvant;
    D.evenements = D.evenements.filter(e => !evtsCrees.has(e.id));
  };
  /* « Acme → Devis envoyé » : sans mot autour, le dictionnaire ne peut pas reconnaître la phrase ; le nom d'étape
     par défaut est traduit ici (i18n.js), un nom d'étape saisi reste tel quel. */
  if (!silencieux) toastAction((c.entreprise || c.nom || 'Contact') + ' → ' + (window.WKI18N && WKI18N.exact ? WKI18N.exact(nomEtapeBrut(etape, pipelineDe(c))) : nomEtapeBrut(etape, pipelineDe(c))), 'Annuler', () => { annuler(); sauver(); route(); toast('Annulé : retour à ' + nomEtapeBrut(avant, pipelineDe(c))); });
  return annuler;
}
function toastAction(m, label, fn) {
  /* Le bouton « Annuler » d'un toast défait l'action qui vient d'être faite : en anglais c'est « Undo ».
     Le dictionnaire garde « Annuler » → « Cancel » pour les boutons des fenêtres. */
  const lib = label === 'Annuler' && window.WKI18N && WKI18N.langue === 'en' ? 'Undo' : label;
  const t = $('#toast'); t.innerHTML = esc(m) + ' <button class="toast__btn"' + (lib !== label ? ' translate="no"' : '') + '>' + esc(lib) + '</button>'; t.hidden = false;
  t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 6000);
}
function tachesOuvertes() { return D.taches.filter(t => !t.fait); }
function majPastille() {
  const fin = debutJour(Date.now()) + JOUR;
  const n = tachesOuvertes().filter(t => t.echeance < fin).length;
  $('#nbTaches').textContent = n || '';
}
/* Page laissée ouverte à minuit : « Aujourd'hui », « En retard » et la pastille passent au nouveau jour d'eux-mêmes.
   Une saisie en cours ou une fenêtre ouverte n'est pas redessinée : on réessaie à la minute suivante. */
let jourAffiche = debutJour(Date.now());
setInterval(() => { if (typeof D === 'undefined' || !D) return; const j = debutJour(Date.now()); if (j === jourAffiche) return;
  const a = document.activeElement; if ((a && a.closest && a.closest('#vue') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !$('#voile').hidden) return;
  jourAffiche = j; majPastille(); const r = (location.hash.replace(/^#\/?/, '') || 'tableau').split('/')[0];
  if (['tableau', 'taches', 'suivi', 'agenda', 'appels', 'devis', 'pipeline'].includes(r)) route(); }, 30000);

/* ---------- suivi client : devis, paiements, projet, après-vente ---------- */
const ELEMENTS = [['photos', 'Photos des pièces'], ['textes', 'Textes et informations'], ['inventaire', 'Liste des pièces (inventaire)'], ['domaine', 'Accès au nom de domaine'], ['logo', 'Logo et charte']];
const JALONS = [['maquette', 'Maquette présentée'], ['retouches1', 'Retouches, série 1'], ['retouches2', 'Retouches, série 2'], ['miseEnLigne', 'Mise en ligne']];
const ETAPES_CLIENT = ['devis', 'signe', 'production', 'livre', 'suivi'];
const MOTIFS_PERTE = ['Prix', 'Pas le bon moment', 'A choisi un concurrent', 'Pas de réponse', 'Pas de besoin', 'Hors cible', 'Autre'];
const enMs = s => s ? new Date(s + 'T10:00').getTime() : 0;
const versIso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const plusMois = (s, m) => { const d = new Date(s + 'T10:00'); d.setMonth(d.getMonth() + m); return d.getTime(); };
function projetDe(c) {
  if (!c.projet) c.projet = {};
  const p = c.projet;
  if (p.devisValidite == null) p.devisValidite = 30;
  if (p.hebergementMois == null) p.hebergementMois = 12;
  if (p.acompte == null && c.valeur) p.acompte = Math.round(c.valeur * pctAcompte() / 100);
  if (p.solde == null && c.valeur) p.solde = c.valeur - (p.acompte || 0);
  p.elements = p.elements || {};
  return p;
}
const finDevis = p => p.devisEnvoi ? enMs(p.devisEnvoi) + (p.devisValidite ?? 30) * JOUR : 0;
const finHebergement = p => p.miseEnLigne ? plusMois(p.miseEnLigne, p.hebergementMois ?? 12) : 0;
const refDevis = p => p.devisNum || (p.devisEnvoi ? 'date:' + p.devisEnvoi : '');
const familleAuto = a => String(a || '').split('-')[0];
function tacheAuto(c, cle, titre, echeance, ref) {
  const sig = titre + '|' + echeance; ref = ref == null ? '' : String(ref);
  /* Une tâche auto appartient à UN devis (ou une mise en ligne) : un nouveau devis a ses propres relances. */
  /* Repérée sans n° (rien, ou « date:… ») et encore ouverte : c'est le devis en cours, celui qui reçoit son numéro ou dont la date change. */
  const sansNumero = x => x === '' || /^date:/.test(String(x));
  const siennes = D.taches.filter(t => t.contact === c.id && t.auto && familleAuto(t.auto) === cle && (t.autoRef == null || t.autoRef === ref || (!t.fait && sansNumero(t.autoRef))));
  const ouvertes = siennes.filter(t => !t.fait);
  ouvertes.slice(1).forEach(t => { t.fait = true; t.auto = cle; });   /* anciens doublons (clé qui changeait avec le n° ou la date) */
  const ex = ouvertes[0] || siennes[0];
  if (ex) {
    ex.auto = cle; ex.autoRef = ref;
    /* Mise à jour seulement si le calcul a changé : un report manuel (+1 j) n'est pas écrasé à chaque ouverture. */
    if (!ex.fait && ex.autoSig !== sig) { ex.titre = titre; if (ex.autoSig) ex.echeance = echeance; ex.autoSig = sig; }
    return false;
  }
  if (((c.projet || {}).autosSupprimees || []).includes(cle + '|' + ref)) return false;
  D.taches.push({ id: uid(), contact: c.id, titre, echeance, fait: false, cree: Date.now(), auto: cle, autoSig: sig, autoRef: ref });
  return true;
}
function automatismes(c) {
  const p = projetDe(c);
  tacheExpiration(c);
  D.taches.filter(t => t.contact === c.id && !t.fait && familleAuto(t.auto) === (devisExpire(c) ? 'devis' : 'expire')).forEach(t => t.fait = true);
  const ord = k => rangC(c, k);
  if (p.devisEnvoi && !estSigne(c) && !devisExpire(c) && !p.acomptePaye && c.etape !== 'perdu' && ord(c.etape) >= ord('devis')) {
    const fin = finDevis(p), rel = Math.max(enMs(p.devisEnvoi) + 3 * JOUR, fin - 7 * JOUR);
    if (tacheAuto(c, 'devis', 'Relancer le devis' + (p.devisNum ? ' n° ' + p.devisNum : '') + ' (expire le ' + fmtDate(fin) + ')', rel, refDevis(p))) journal(c.id, 'tache', 'Relance du devis planifiée avant son échéance', true);
  }
  if (estSigne(c) && !p.acomptePaye && Number(p.acompte) > 0 && apresSigne(c)) tacheAuto(c, 'acompte', 'Envoyer le lien de paiement de l\'acompte (' + fmtMontant(p.acompte, c.devise) + ')', debutJour(enMs(p.signe) || c.signeLe || Date.now()) + 10 * 36e5, refDevis(p));
  if (modules().suiviProjet && p.miseEnLigne && Number(p.hebergementMois ?? 12) > 0 && !p.hebergementTraite) {
    const fin = finHebergement(p);
    if (tacheAuto(c, 'hebergement', 'Hébergement offert : fin le ' + fmtDate(fin) + ' ' + new Date(fin).getFullYear() + ', proposer la suite', fin - 30 * JOUR, '')) journal(c.id, 'tache', 'Rappel de fin d\'hébergement planifié', true);
  }
}
/* Ce que le client doit maintenant : la même règle pour le Tableau et la page Devis. */
/* Le devis en cours est-il signé ? Repli pour les anciens contacts : étape « signé » ou au-delà, sans devis archivé. */
function estSigne(c) { const p = c.projet || {}; if (p.signe) return true; const o = k => rangC(c, k); return o(c.etape) >= o('signe') && c.etape !== 'perdu' && !(c.projetsPasses || []).length; }
function duClient(c) {
  const p = c.projet; if (!p || c.etape === 'perdu') return [];
  const out = [];
  (c.projetsPasses || []).forEach(x => { if (!(x.signe || x.acomptePaye || x.soldePaye)) return; const ref = x.devisNum ? ' (devis ' + x.devisNum + ')' : ' (devis précédent)';
    if (!x.acomptePaye && Number(x.acompte) > 0) out.push({ quoi: 'Acompte' + ref, montant: Number(x.acompte), devise: x.devise });
    if (!x.soldePaye && Number(x.solde) > 0) out.push({ quoi: 'Solde' + ref, montant: Number(x.solde), devise: x.devise }); });
  if (apresSigne(c) && estSigne(c) && !p.acomptePaye && Number(p.acompte) > 0) out.push({ quoi: 'Acompte', montant: Number(p.acompte) });
  if ((c.projetsPasses || []).length ? (p.livre && estSigne(c)) : (apresLivre(c) && estSigne(c))) if (!p.soldePaye && Number(p.solde) > 0) out.push({ quoi: 'Solde', montant: Number(p.solde) });
  return out;
}
function tacheExpiration(c) {
  const p = c.projet; if (!p || !devisExpire(c)) return;
  tacheAuto(c, 'expire', 'Devis' + (p.devisNum ? ' n° ' + p.devisNum : '') + ' expiré : relancer avec un nouveau devis, ou passer en Perdu', debutJour(finDevis(p)) + JOUR + 10 * 36e5, refDevis(p));
}
function etatArgent(c) {
  const p = c.projet; if (!p && !(c.projetsPasses || []).length) return [];
  const out = [], n = Date.now();
  if (!p) { duClient({ ...c, projet: {} }).forEach(d => out.push({ type: 'argent', txt: d.quoi + ' à encaisser : ' + fmtMontant(d.montant, d.devise || c.devise), urgent: true, montant: d.montant, devise: d.devise || c.devise })); return out; }
  if (p.devisEnvoi && c.etape === 'devis' && Math.ceil((finDevis(p) - n) / JOUR) >= -30) { const j = Math.ceil((finDevis(p) - n) / JOUR); out.push({ type: 'devis', txt: j >= 0 ? `Devis ${p.devisNum || ''} : expire dans ${j} j` : `Devis ${p.devisNum || ''} : expiré depuis ${-j} j`, urgent: j <= 7 }); }
  duClient(c).forEach(d => out.push({ type: 'argent', txt: d.quoi + ' à encaisser : ' + fmtMontant(d.montant, d.devise || c.devise), urgent: true, montant: d.montant, devise: d.devise || c.devise }));
  if (p.miseEnLigne && Number(p.hebergementMois ?? 12) > 0 && !p.hebergementTraite) { const j = Math.ceil((finHebergement(p) - n) / JOUR); if (j <= 45 && j >= -30) out.push({ type: 'heberg', txt: j >= 0 ? `Hébergement offert : fin dans ${j} j` : `Hébergement offert : terminé depuis ${-j} j`, urgent: true }); }
  return out;
}
function blocSuivi(c) {
  if (!ETAPES_CLIENT.includes(c.etape) && !c.projet) return `<section class="bloc"><h2>Suivi client</h2><p class="vide" style="margin-bottom:10px">S'ouvre à l'envoi du devis.</p><button class="btn btn--petit" data-ouvrir-suivi>Ouvrir le suivi client</button></section>`;
  const p = projetDe(c);
  const ch = (k, l, type = 'text', extra = '') => `<label><span class="mono">${l}</span><input class="champ" type="${type}" value="${esc(p[k] ?? '')}" data-p="${k}" ${extra}></label>`;
  const paye = (k, l) => `<label class="paye"><input type="checkbox" data-p-paye="${k}" ${p[k] ? 'checked' : ''}> ${l}</label>${p[k] ? `<input class="champ" type="date" value="${esc(p[k])}" data-p="${k}" aria-label="Date : ${l}" style="max-width:170px">` : ''}`;
  const lien = u => /^https?:\/\//i.test(String(u || '').trim()) ? ` <a class="btn btn--petit" href="${esc(String(u).trim())}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : '';
  const fournis = ELEMENTS.filter(([k]) => p.elements[k]).length;
  const etat = etatArgent(c);
  const passes = c.projetsPasses || [];
  return `<section class="bloc"><h2>Devis et paiements <button class="btn btn--petit" data-nouveau-projet title="Archive ce devis et ses paiements, puis ouvre un nouveau devis">+ Nouveau devis</button></h2>
    ${passes.length ? `<p class="mono" style="margin:0 0 8px">Devis précédents : ${passes.map(x => esc((x.devisNum ? 'n° ' + x.devisNum : 'sans n°') + ' · ' + fmtMontant(x.valeur, x.devise || c.devise) + ((x.acomptePaye || x.soldePaye) ? ' · encaissé ' + fmtMontant((x.acomptePaye ? Number(x.acompte) || 0 : 0) + (x.soldePaye ? Number(x.solde) || 0 : 0), x.devise || c.devise) : ''))).join(' · ')}</p>` : ''}
    ${etat.length ? `<div class="alertes">${etat.map(a => `<span class="tag ${a.urgent ? 'tag--alerte' : ''}">${esc(a.txt)}</span>`).join('')}</div>` : ''}
    <div class="champs champs--2">
      ${ch('devisNum', 'N° du devis')}${ch('devisEnvoi', 'Envoyé le', 'date')}
      ${ch('devisValidite', 'Validité (jours)', 'number', 'min="1"')}
      <label><span class="mono">Expire le</span><input class="champ" value="${p.devisEnvoi ? fmtDate(finDevis(p)) : ''}" disabled></label>
      ${ch('acompte', 'Acompte (' + c.devise + ')', 'number', 'min="0" step="100"')}${ch('solde', 'Solde (' + c.devise + ')', 'number', 'min="0" step="100"')}
    </div>
    <div class="drapeaux">${paye('signe', 'Devis signé')}${(c.projetsPasses || []).length ? paye('livre', 'Livré') : ''}${paye('acomptePaye', 'Acompte reçu')}${paye('soldePaye', 'Solde reçu')}</div>
    <div class="champs">${ch('devisFichier', 'Fichier du devis')}<label><span class="mono">Lien de paiement</span><div class="duo" style="grid-template-columns:1fr auto"><input class="champ" value="${esc(p.lienPaiement || '')}" data-p="lienPaiement" placeholder="https://…">${lien(p.lienPaiement)}</div></label></div>
  </section>
  ${modules().suiviProjet ? `<section class="bloc"><h2>Projet <span class="tag">${fournis}/${ELEMENTS.length} éléments reçus</span></h2>
    <div class="champs"><label><span class="mono">Maquette</span><div class="duo" style="grid-template-columns:1fr auto"><input class="champ" value="${esc(p.lienMaquette || '')}" data-p="lienMaquette" placeholder="https://…">${lien(p.lienMaquette)}</div></label></div>
    <p class="mono" style="margin:10px 0 6px">Le client doit fournir</p>
    <div class="drapeaux">${ELEMENTS.map(([k, l]) => `<label><input type="checkbox" data-p-el="${k}" ${p.elements[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <p class="mono" style="margin:12px 0 6px">Étapes (date faite)</p>
    <div class="champs champs--2">${JALONS.map(([k, l]) => ch(k, l, 'date')).join('')}</div>
  </section>
  <section class="bloc"><h2>Après-vente</h2>
    <div class="champs champs--2">${ch('hebergementMois', 'Hébergement offert (mois)', 'number', 'min="0"')}
      <label><span class="mono">Fin de l'hébergement offert</span><input class="champ" value="${p.miseEnLigne ? fmtDate(finHebergement(p)) + ' ' + new Date(finHebergement(p)).getFullYear() : 'à la mise en ligne'}" disabled></label></div>
    <div class="drapeaux" style="margin-top:8px">${paye('hebergementTraite', 'Suite de l’hébergement réglée (renouvelé ou arrêté)')}</div>
    <p class="vide" style="margin-top:8px">Un rappel se crée 30 jours avant la fin, pour proposer la suite (hébergement, maintenance).</p>
  </section>` : ''}`;
}
function brancherSuivi(c) {
  const o = $('[data-ouvrir-suivi]');
  if (o) o.addEventListener('click', () => { projetDe(c); sauver(); route(); });
  const np = $('[data-nouveau-projet]');
  if (np) np.addEventListener('click', () => {
    if (!confirm('Archiver le devis actuel (et ses paiements) et ouvrir un nouveau devis pour ' + nomContact(c) + ' ?\nL’ancien reste visible dans la fiche et compté dans l’encaissé.')) return;
    c.projetsPasses = [...(c.projetsPasses || []), { ...c.projet, valeur: c.valeur, devise: c.devise, archiveLe: versIso(Date.now()) }];
    const arch = 'archive-' + Date.now();
    D.taches.filter(t => t.contact === c.id && ['devis', 'acompte', 'expire'].includes(familleAuto(t.auto))).forEach(t => { if (!t.fait) t.fait = true; if (t.autoRef == null || t.autoRef === '' || t.autoRef === (c.projet.devisNum || '')) t.autoRef = arch; });
    c.projet.autosSupprimees = (c.projet.autosSupprimees || []).filter(f => !/^(devis|acompte|expire)\|/.test(f));
    const garde = { hebergementMois: c.projet.hebergementMois, miseEnLigne: c.projet.miseEnLigne, hebergementTraite: c.projet.hebergementTraite, autosSupprimees: c.projet.autosSupprimees };
    c.projet = { ...garde }; projetDe(c); c.projet.acompte = null; c.projet.solde = null; projetDe(c);
    journal(c.id, 'note', 'Nouveau devis ouvert (le précédent est archivé)'); c.maj = Date.now(); sauver(); route();
  });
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
    if (el.checked && k === 'hebergementTraite') { journal(c.id, 'note', 'Suite de l’hébergement réglée'); D.taches.filter(t => t.contact === c.id && !t.fait && familleAuto(t.auto) === 'hebergement').forEach(t => t.fait = true); }
    else if (el.checked) journal(c.id, 'note', k === 'signe' ? 'Devis ' + (p.devisNum || '') + ' signé' : (k === 'acomptePaye' ? 'Acompte' : 'Solde') + ' reçu : ' + fmtMontant(k === 'acomptePaye' ? p.acompte : p.solde, c.devise));
    if (k === 'signe' && !el.checked) { D.taches.filter(t => t.contact === c.id && !t.fait && familleAuto(t.auto) === 'acompte').forEach(t => t.fait = true); journal(c.id, 'note', 'Devis ' + (p.devisNum || '') + ' : signature retirée'); }
    if (k === 'signe') { if (el.checked) { const o = x => rangC(c, x); if (o(c.etape) < o('signe')) changerEtape(c, 'signe', true, true); D.taches.filter(t => t.contact === c.id && !t.fait && familleAuto(t.auto) === 'devis').forEach(t => t.fait = true); } automatismes(c); }
    if (el.checked && k === 'acomptePaye' && c.etape === 'signe') changerEtape(c, 'production');
    D.taches.filter(t => t.contact === c.id && !t.fait && k === 'acomptePaye' && ['acompte', 'devis'].includes(familleAuto(t.auto))).forEach(t => t.fait = true);
    c.maj = Date.now(); sauver(); route();
  }));
  document.querySelectorAll('[data-p-el]').forEach(el => el.addEventListener('change', () => {
    p.elements[el.dataset.pEl] = el.checked; c.maj = Date.now(); sauver(); route();
  }));
}

/* ---------- routeur ---------- */
const BROUILLONS = ['[data-note]', '[data-t-titre]', '[data-nt="titre"]'];
const VUES = { agenda: vAgenda, tableau: vTableau, pipeline: vPipeline, prospection: vProspection, devis: vDevis, contacts: vContacts, contact: vFiche, taches: vTaches, appels: vAppels, suivi: vSuivi, analytics: vAnalytics, reglages: vReglages };
function route() {
  /* Compte indisponible (bibliothèque de connexion absente) : charger() n'a pas rendu la main,
     D n'existe pas encore. Un clic dans la navigation ne doit pas lever une erreur. */
  if (!D) return;
  appliquerReglages();
  /* Mémorise l'élément qui a le focus pour le lui rendre après le nouveau rendu (même page). */
  route.focus = (() => { const a = document.activeElement; if (!a || a === document.body || !a.closest('#vue')) return null; const d = [...a.attributes].find(x => x.name.startsWith('data-')); return d ? '[' + d.name + '="' + CSS.escape(d.value) + '"]' : null; })();
  const [r, p] = (location.hash.replace(/^#\/?/, '') || 'tableau').split('/');
  if (r !== 'analytics') FJ.limite = 60;   /* le journal repart de 60 lignes quand on quitte la page */
  razListes(r);
  const f = (r === 'prospection' && !modules().prospection) || (r === 'appels' && !modules().appels) ? vTableau : (VUES[r] || vTableau);
  document.querySelectorAll('.nav__liens a').forEach(a => { const on = a.dataset.r === (r === 'contact' ? 'contacts' : r); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const meme = route.derniere === location.hash, y = window.scrollY;
  /* Brouillons (note, tâche) : un nouveau rendu de la même page (étape changée, tâche cochée, fusion venue
     d'un autre appareil) ne les efface plus. Ceux qu'on enregistre sont vidés avant le rendu.
     Fusion pendant la frappe : le champ en cours garde aussi son texte et son curseur. */
  const brouillons = meme ? BROUILLONS.map(s => [s, (document.querySelector('#vue ' + s) || {}).value]).filter(([, v]) => v) : [];
  const enCours = meme && route.garderSaisie && route.focus ? (() => { const a = document.activeElement; let d = null, f = null; try { d = a.selectionStart; f = a.selectionEnd; } catch (e) {}
    return a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !/^(checkbox|radio|file|color)$/.test(a.type) ? { v: a.value, d, f } : null; })() : null;
  route.garderSaisie = false;
  route.pos = route.pos || {}; if (route.derniere) route.pos[route.derniere] = y;
  const retour = !meme && route.retourNav && route.pos[location.hash]; route.retourNav = false;
  route.derniere = location.hash;
  $('#vue').innerHTML = f(p) || '';
  if (f.apres) f.apres(p);
  CRM.emit('rendu', { vue: r, param: p });
  brouillons.forEach(([s, v]) => { const n = document.querySelector('#vue ' + s); if (n && !n.value) n.value = v; });
  if (enCours) { const n = document.querySelector(route.focus); if (n && n.value !== enCours.v) { n.value = enCours.v; try { if (enCours.d != null) n.setSelectionRange(enCours.d, enCours.f); } catch (e) {} } }
  document.querySelectorAll('#vue [data-ouvrir]:not(a):not(button)').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'link'); });
  document.querySelectorAll('#vue th[data-tri]').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-sort', FC.tri === el.dataset.tri ? (FC.sens > 0 ? 'ascending' : 'descending') : 'none'); });
  if (meme && route.focus) { const n = document.querySelector(route.focus); if (n) n.focus({ preventScroll: true }); }
  window.scrollTo(0, meme ? y : (retour && /^#\/(contacts|prospection|taches|devis|suivi|appels)$/.test(location.hash) ? retour : 0));
}

/* Déplacer un contact d'un pipeline à l'autre. Si son étape n'existe pas dans le pipeline d'arrivée
   (une étape ajoutée ne vit que dans le sien), il repart de « Nouveau message » et le journal le dit. */
function changerPipeline(c, pid) {
  const r = D.reglages || {}, avant = pipelineDe(c), etapeAvant = c.etape, majAvant = c.maj, champAvant = c.pipeline;
  if (avant === (pid || '')) return null;
  if (pid) c.pipeline = pid; else delete c.pipeline;
  const cles = etapesDe(r, pid || '').toutes.map(e => e[0]), repart = !cles.includes(c.etape);
  if (repart) c.etape = 'nouveau';
  c.maj = Date.now();
  const n0 = D.evenements.length;
  journal(c.id, 'etape', 'Pipeline : ' + nomPipeline(avant) + ' → ' + nomPipeline(pid || '') + (repart ? ' · l’étape « ' + nomEtapeBrut(etapeAvant, avant) + ' » n’existe pas ici : retour à « ' + nomEtapeBrut('nouveau', pid || '') + ' »' : ''), false, repart ? { de: etapeAvant, vers: 'nouveau', pipeline: pid || '' } : undefined);
  const crees = new Set(D.evenements.slice(n0).map(e => e.id));
  /* Annuler (changement en lot) : pipeline, étape et ligne d'historique reviennent comme avant. */
  return () => { if (champAvant) c.pipeline = champAvant; else delete c.pipeline; c.etape = etapeAvant; c.maj = majAvant; D.evenements = D.evenements.filter(e => !crees.has(e.id)); };
}

/* ---------- tableau de bord ---------- */
const devisExpire = c => c.etape === 'devis' && c.projet && c.projet.devisEnvoi && !estSigne(c) && finDevis(c.projet) < debutJour(Date.now());
/* Total d'une colonne : la somme de ses cartes, sans autre règle. Le « Pipeline ouvert » du tableau garde la sienne. */
function sommeMontants(filtre) { const t = {}; D.contacts.filter(c => c.valeur && filtre(c)).forEach(c => t[c.devise] = (t[c.devise] || 0) + Number(c.valeur)); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; }
/* Sources réglées + sources réellement portées par les contacts (un modèle changé ne fait disparaître personne). */
const sourcesUtilisees = () => [...new Set([...SOURCES, ...D.contacts.map(c => c.source).filter(Boolean)])];
function totauxPipeline(filtre = () => true) {
  const t = {};
  /* Les prospects jamais contactés (« À contacter », « Contacté ») ne sont pas des affaires : la page Pipeline ne
     les montre pas, ils ne comptent donc pas non plus (sauf module Prospection coupé : leurs colonnes y sont). */
  D.contacts.filter(c => !FERMES.includes(c.etape) && (!modules().prospection || !AVANT.includes(c.etape)) && c.valeur && !devisExpire(c) && filtre(c))
    .forEach(c => t[c.devise] = (t[c.devise] || 0) + Number(c.valeur));
  return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0';
}
function ligneTache(t) {
  const c = contact(t.contact); const fin = debutJour(Date.now());
  const enRetard = !t.fait && t.echeance < fin;
  return `<div class="ligne ligne--tache"><button class="coche ${t.fait ? 'on' : ''}" data-coche="${t.id}" aria-label="${t.fait ? 'Rouvrir' : 'Terminer'} : ${esc(t.titre)}">${t.fait ? '✓' : ''}</button>
    <div class="ligne__t"><b>${esc(t.titre)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(c.entreprise || c.nom)}</a> · ` : (window.Compte && Compte.role !== 'proprietaire' ? '' : '<span class="tag">Weskale</span> ')}<span class="${enRetard ? 'retard' : ''}">${enRetard ? 'en retard · ' : ''}${fmtDate(t.echeance)}</span></small></div>${t.fait ? '' : `<span class="ligne__actions"><button class="mini" data-reporter="${t.id}" title="Reporter à demain" aria-label="Reporter à demain : ${esc(t.titre)}">+1 j</button><button class="mini" data-suppr-tache="${t.id}" title="Supprimer" aria-label="Supprimer : ${esc(t.titre)}">×</button></span>`}</div>`;
}
function vTableau() {
  const n = Date.now(), fin = debutJour(n) + JOUR;
  const aujourdhui = tachesOuvertes().filter(t => t.echeance < fin).sort((a, b) => a.echeance - b.echeance);
  const nouveaux = D.contacts.filter(c => c.cree > n - 7 * JOUR).length;
  const rdv = D.contacts.filter(c => c.etape === 'rdv').length;
  const gagnes = D.contacts.filter(c => apresSigne(c)).length;
  const fermes = gagnes + D.contacts.filter(c => c.etape === 'perdu').length;
  const recent = [...D.evenements].filter(e => e.type !== 'creation').sort((a, b) => b.quand - a.quand).slice(0, 8);
  return `<div class="tete"><div><h1>Bonjour${(() => { const n = window.Compte ? (Compte.nom || (Compte.email || '').split('@')[0]) : 'Mehdi'; return n ? ' <em>' + esc(n) + '</em>' : ''; })()}</h1><p>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
    <div class="actions"><button class="btn" data-chercher>⌕ Rechercher</button><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  ${window.Compte && Compte.role !== 'proprietaire' && !(D.reglages && D.reglages.modele) ? `<section class="bloc" style="margin-bottom:16px"><h2>Bienvenue : adapte ton CRM à ton métier</h2><p class="vide" style="padding:0 0 10px">Les étapes, les sources et les modules s'ajustent. Tu pourras tout changer ensuite dans Réglages.</p><div class="actions">${Object.entries(MODELES_METIER).filter(([k]) => k !== 'autre').map(([k, m]) => `<button class="btn" data-modele-metier="${k}">${esc(m.nom)}</button>`).join('')}<button class="btn" data-modele-metier="autre">Autre activité</button></div></section>` : ''}
  ${(() => { const js = joursDepuisSauvegarde(); return !window.Compte && (js === null || js > 7) ? `<div class="bandeau">Dernière sauvegarde : ${js === null ? 'jamais' : 'il y a ' + js + ' jours'}. Tes données ne sont que dans ce navigateur. <button class="btn btn--petit btn--lime" data-sauvegarde>Sauvegarder maintenant</button></div>` : ''; })()}
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">Pipeline ouvert</span><b>${totauxPipeline()}</b><small>${modules().prospection ? 'hors prospects pas encore engagés, affaires terminées et perdues' : 'hors affaires terminées et perdues'}</small></div>
    <div class="kpi"><span class="mono">À faire aujourd'hui</span><b>${aujourdhui.length}</b><small>tâches et relances</small></div>
    <div class="kpi"><span class="mono">Rendez-vous</span><b>${rdv}</b><small>contact${rdv > 1 ? 's' : ''} à l'étape rendez-vous</small></div>
    ${modules().prospection ? `<div class="kpi"><span class="mono">Prospection</span><b>${D.contacts.filter(c => c.etape === 'a-contacter' && !estExclu(c)).length}</b><small>à contacter · ${D.contacts.filter(c => c.etape === 'contacte' && !estExclu(c)).length} sans réponse</small></div>` : `<div class="kpi"><span class="mono">Nouveaux</span><b>${nouveaux}</b><small>contacts sur 7 jours</small></div>`}
  </div>
  <div class="grille2">
    <section class="bloc"><h2>Aujourd'hui <a class="btn btn--petit" href="#/taches">Toutes les tâches</a></h2>
      <div class="liste">${aujourdhui.map(ligneTache).join('') || '<p class="vide">Rien d\'urgent aujourd\'hui.</p>'}</div></section>
    <section class="bloc"><h2>Activité récente</h2><div class="liste">${recent.map(e => { const c = contact(e.contact);
      return `<div class="ligne"><div class="ligne__t"><b>${esc(e.texte)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(c.entreprise || c.nom)}</a> · ` : ''}${fmtHeure(e.quand)}</small></div></div>`; }).join('') || '<p class="vide">Aucune activité.</p>'}</div></section>
  </div>
  ${(() => { const items = D.contacts.filter(c => c.projet && c.etape !== 'perdu').flatMap(c => etatArgent(c).map(a => ({ c, ...a })));
    const du = {}; items.filter(a => a.type === 'argent').forEach(a => { const dv = a.devise || a.c.devise; du[dv] = (du[dv] || 0) + Number(a.montant || 0); });
    const total = Object.entries(du).map(([d, v]) => fmtMontant(v, d)).join(' · ');
    return `<section class="bloc" style="margin-top:16px"><h2>Argent et échéances ${total ? `<span class="tag tag--lime">À encaisser : ${total}</span>` : ''}</h2><div class="liste">${items.sort((a, b) => b.urgent - a.urgent).map(a => `<div class="ligne cliquable" data-ouvrir="${a.c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(a.c.entreprise || a.c.nom)}</b><small>${esc(a.txt)}</small></div><span class="tag ${a.urgent ? 'tag--alerte' : ''}">${a.type === 'devis' ? 'Devis' : a.type === 'argent' ? 'Paiement' : 'Hébergement'}</span></div>`).join('') || '<p class="vide">' + (modules().suiviProjet ? 'Aucun devis, paiement ou hébergement à suivre.' : 'Aucun devis ni paiement à suivre.') + '</p>'}</div></section>`; })()}
  ${(() => { const r = D.contacts.filter(c => c.rdv && c.rdv.quand && new Date(c.rdv.quand).getTime() >= Date.now() - 2 * 36e5).sort((a, b) => new Date(a.rdv.quand) - new Date(b.rdv.quand)).slice(0, 6);
    return `<section class="bloc" style="margin-top:16px"><h2>Prochains rendez-vous <a class="btn btn--petit" href="#/agenda">Agenda</a></h2><div class="liste">${r.map(c => `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(nomContact(c))}</b><small>${new Date(c.rdv.quand).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(c.rdv.lieu || '')}${c.rdv.objet ? ' · ' + esc(c.rdv.objet) : ''}</small></div></div>`).join('') || '<p class="vide">Aucun rendez-vous daté. Fixe-les dans la fiche du client, bloc « Rendez-vous ».</p>'}</div></section>`; })()}
  <section class="bloc" style="margin-top:16px"><h2>Comptes clés <a class="btn btn--petit" href="#/contacts" data-cles>Voir tout</a></h2><div class="liste">${D.contacts.filter(c => c.cle && c.etape !== 'perdu').sort((a, b) => ETAPES.findIndex(e => e[0] === b.etape) - ETAPES.findIndex(e => e[0] === a.etape)).map(c => {
    const p = D.taches.filter(t => t.contact === c.id && !t.fait).sort((a, b) => a.echeance - b.echeance)[0];
    return `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(c.entreprise)}</b><small>${p ? '→ ' + esc(p.titre) + ' · ' + fmtDate(p.echeance) : esc((c.notes || '').slice(0, 90))}</small></div><span class="tag tag--etape">${nomEtape(c.etape)}</span><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>`; }).join('') || '<p class="vide">Aucun compte clé. Coche « ★ Compte clé » dans la fiche de tes clients les plus importants pour les suivre ici.</p>'}</div></section>
  ${plusieursPipelines() ? `<section class="bloc" style="margin-top:16px"><h2>Tes pipelines</h2><div class="liste">${listePipelines(D.reglages || {}).map(([i, nm]) => {
    const dans = D.contacts.filter(c => pipelineDe(c) === i), ouv = dans.filter(c => !FERMES.includes(c.etape)).length;
    return `<div class="ligne"><div class="ligne__t"><b>${esc(nm)}</b><small>${dans.length} contact${dans.length > 1 ? 's' : ''} · ${ouv} en cours</small></div><small class="mono">${totauxPipeline(c => pipelineDe(c) === i)}</small></div>`; }).join('')}</div></section>` : ''}
  <section class="bloc" style="margin-top:16px"><h2>Pipeline par étape${plusieursPipelines() ? ' · ' + esc(nomPipeline(pipelineActif())) : ''}</h2><div class="liste">${ETAPES.map(([k, l]) => {
    const dansP = c => c.etape === k && pipelineDe(c) === pipelineActif();
    const n2 = D.contacts.filter(dansP).length; return n2 ? `<div class="ligne"><div class="ligne__t"><b>${l}</b></div><span class="tag">${n2}</span><small class="mono">${sommeMontants(dansP) === '0' ? '' : sommeMontants(dansP)}</small></div>` : ''; }).join('') || '<p class="vide">Aucun contact pour l’instant. Ajoute ton premier contact avec « + Contact » ou importe un fichier CSV depuis la page Contacts.</p>'}</div></section>`;
}

/* ---------- pipeline ---------- */
const FP = { source: '', pays: '' };
/* Cartes affichées par colonne (« Voir plus »), journal des appels, tâches terminées : combien on en montre. */
const FPC = {}, FAP = { limite: 60 }, FTF = { n: 10 };
/* Filtres du pipeline et de « À contacter » : gardés au rechargement, dans ce navigateur. */
const CLE_FILTRES = 'wkcrm-filtres';
function restaurerFiltres(cible, cle, champs) { try { const f = (JSON.parse(localStorage.getItem(CLE_FILTRES) || '{}') || {})[cle]; if (f && typeof f === 'object') champs.forEach(k => { if (typeof f[k] === 'string') cible[k] = f[k].slice(0, 200); }); } catch (e) {} }
function garderFiltres() { try { const j = JSON.stringify({ pipeline: { source: FP.source, pays: FP.pays }, prospection: { q: FPR.q, pays: FPR.pays, ville: FPR.ville, metier: FPR.metier, source: FPR.source, etape: FPR.etape } }); if (j !== garderFiltres.j) { garderFiltres.j = j; localStorage.setItem(CLE_FILTRES, j); } } catch (e) {} }
restaurerFiltres(FP, 'pipeline', ['source', 'pays']);
CRM.on('rendu', ({ vue }) => { if (vue === 'pipeline' || vue === 'prospection') garderFiltres(); if (vue !== 'appels') FAP.limite = 60; if (vue !== 'taches') FTF.n = 10; });
/* Affaire passée en « Perdu » depuis le pipeline (glisser, doigt, menu sous la carte) : le motif est demandé tout de suite. */
function demanderMotifPerte(c, avant) {
  if (!c || c.etape !== 'perdu' || avant === 'perdu' || lectureSeule()) return;
  $('#modale').innerHTML = `<h2>Affaire perdue · ${esc(nomContact(c))}</h2><div class="champs"><label><span class="mono">Motif de perte</span><select class="champ" data-motif-perte><option value="">Choisir un motif</option>${MOTIFS_PERTE.map(m => `<option ${c.motifPerte === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="btn" data-fermer>Plus tard</button><button class="btn btn--lime" data-motif-ok>Enregistrer le motif</button></div>`;
  $('#voile').hidden = false; const s = $('[data-motif-perte]'); s.focus();
  $('[data-motif-ok]').addEventListener('click', () => { if (!s.value) { toast('Choisis un motif, ou « Plus tard »'); return; }
    c.motifPerte = s.value; c.maj = Date.now(); journal(c.id, 'note', 'Motif de perte : ' + s.value); sauver(); $('#voile').hidden = true; route(); toast('Motif noté : ' + s.value); });
}
function vPipeline() {
  const pays = [...new Set(D.contacts.map(c => c.pays).filter(Boolean))].sort();
  /* Filtre gardé d'une visite précédente qui ne correspond plus à personne : il ne cache plus le pipeline. */
  if (FP.pays && !pays.includes(FP.pays)) FP.pays = ''; if (FP.source && !sourcesUtilisees().includes(FP.source)) FP.source = '';
  const pa = pipelineActif(), multi = plusieursPipelines();
  const ok = c => pipelineDe(c) === pa && (!FP.source || c.source === FP.source) && (!FP.pays || c.pays === FP.pays);
  /* Prospection coupée : « À contacter » et « Contacté » n'ont plus de page à eux ; s'ils contiennent des
     contacts (import, ancien modèle), leurs colonnes restent dans le pipeline au lieu de les cacher. */
  const avantVisibles = modules().prospection ? [] : AVANT.filter(k => D.contacts.some(c => c.etape === k && pipelineDe(c) === pa));
  return `<div class="tete"><div><h1>${multi ? esc(nomPipeline(pa)) : 'Pipeline'}</h1><p>Glisse une carte, ou choisis l'étape sous la carte.</p></div><div class="actions"><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  <div class="filtres">${multi ? `<select class="champ" data-pl-actif aria-label="Choisir le pipeline">${listePipelines(D.reglages || {}).map(([i, n]) => `<option value="${esc(i)}" ${pa === i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}<select class="champ" data-fp="source"><option value="">Toutes les sources</option>${sourcesUtilisees().map(s => `<option ${FP.source === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
  <select class="champ" data-fp="pays"><option value="">Tous les pays</option>${pays.map(s => `<option ${FP.pays === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
  ${modules().prospection ? `<p class="vide" style="padding:0 0 12px">Les affaires en cours. Les ${D.contacts.filter(c => AVANT.includes(c.etape) && pipelineDe(c) === pa).length} prospects pas encore engagés sont dans <a href="#/prospection">À contacter</a>.</p>` : '<p class="vide" style="padding:0 0 12px">Tes affaires en cours, de la première demande à la vente.</p>'}
  ${avantVisibles.length ? `<p class="vide" style="padding:0 0 12px">${D.contacts.filter(c => avantVisibles.includes(c.etape) && pipelineDe(c) === pa).length} contact(s) encore « ${esc(avantVisibles.map(k => nomEtapeBrut(k)).join(' » / « '))} » : leurs colonnes sont au début du pipeline.</p>` : ''}
  <div class="kanban">${ETAPES.filter(([k]) => !AVANT.includes(k) || avantVisibles.includes(k)).map(([k, l]) => { const cs = D.contacts.filter(c => c.etape === k && ok(c)).sort((a, b) => (b.cle - a.cle) || (b.maj - a.maj));
    return `<div class="col" data-col="${k}"><div class="col__t"><b>${l}<span>${cs.length}</span></b><small>${sommeMontants(c => c.etape === k && ok(c))}</small></div>
      <div class="col__c">${cs.slice(0, FPC[k] || MAX_COL).map(c => { const prochaine = D.taches.filter(t => t.contact === c.id && !t.fait).sort((a, b) => a.echeance - b.echeance)[0];
        return `<a class="carte" draggable="true" data-carte="${c.id}" href="#/contact/${c.id}"><b>${esc(c.entreprise || c.nom)}</b><small>${esc(c.nom)}${c.pays ? ' · ' + esc(c.pays) : ''}</small>
        <div class="carte__bas"><span class="tag">${esc(c.source)}</span><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>
        ${prochaine ? `<small style="margin-top:6px" class="${prochaine.echeance < debutJour(Date.now()) ? 'retard' : ''}">→ ${esc(prochaine.titre)} · ${fmtDate(prochaine.echeance)}</small>` : ''}</a><select class="champ carte__etape" data-carte-etape="${c.id}" aria-label="Changer l'étape de ${esc(nomContact(c))}">${ETAPES.map(([k2, l2]) => `<option value="${k2}" ${k2 === c.etape ? 'selected' : ''}>${l2}</option>`).join('')}</select>`; }).join('')}${cs.length > (FPC[k] || MAX_COL) ? `<button type="button" class="btn btn--petit" data-col-plus="${k}">Voir ${Math.min(MAX_COL, cs.length - (FPC[k] || MAX_COL))} de plus</button><a class="btn btn--petit" href="#/contacts" data-voir-etape="${k}">+ ${cs.length - (FPC[k] || MAX_COL)} autres dans Contacts</a>` : ''}</div></div>`; }).join('')}</div>`;
}
let kanbanX = 0;
vPipeline.apres = () => {
  let glisse = null, x = null, boucle = null;
  const k = $('.kanban');
  if (k) { k.scrollLeft = kanbanX; k.addEventListener('scroll', () => kanbanX = k.scrollLeft); }
  document.querySelectorAll('[data-col-plus]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); const c0 = b.dataset.colPlus; FPC[c0] = (FPC[c0] || MAX_COL) + MAX_COL; route(); }));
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
  /* Glisser au doigt : beaucoup de téléphones n'offrent pas le glisser-déposer natif. Appui long (0,4 s) sur une
     carte, puis on la promène ; un mouvement avant l'appui long reste un défilement normal de la page. */
  const survol = col => document.querySelectorAll('#vue .col.survol').forEach(c2 => { if (c2 !== col) c2.classList.remove('survol'); });
  const colSous = (px, py) => { const s = document.elementFromPoint(px, py); return s && s.closest('#vue [data-col]'); };
  document.querySelectorAll('[data-carte]').forEach(el => {
    let appui = null, depart = null, doigt = false;
    const finir = (e, annule) => { clearTimeout(appui); appui = null; if (!doigt) return; doigt = false;
      if (e.cancelable) e.preventDefault();
      const p = (e.changedTouches || [])[0], id = glisse; glisse = null; x = null; el.classList.remove('drag'); if (k) k.style.scrollSnapType = ''; survol(null);
      const col = !annule && p ? colSous(p.clientX, p.clientY) : null, c = contact(id);
      if (c && col && col.dataset.col !== c.etape) { const av = c.etape; changerEtape(c, col.dataset.col); route(); demanderMotifPerte(c, av); } };
    el.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; const p = e.touches[0]; depart = { x: p.clientX, y: p.clientY }; clearTimeout(appui);
      appui = setTimeout(() => { appui = null; doigt = true; glisse = el.dataset.carte; x = depart.x; el.classList.add('drag'); if (k) k.style.scrollSnapType = 'none'; if (!boucle) boucle = requestAnimationFrame(defiler); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {} }, 400); }, { passive: true });
    el.addEventListener('touchmove', e => { const p = e.touches[0]; if (!p) return;
      if (!doigt) { if (depart && Math.hypot(p.clientX - depart.x, p.clientY - depart.y) > 10) { clearTimeout(appui); appui = null; } return; }
      if (e.cancelable) e.preventDefault(); x = p.clientX; const col = colSous(p.clientX, p.clientY); survol(col); if (col) col.classList.add('survol'); }, { passive: false });
    el.addEventListener('touchend', e => finir(e, false));
    el.addEventListener('touchcancel', e => finir(e, true));
    el.addEventListener('contextmenu', e => { if (doigt || appui) e.preventDefault(); });
  });
  document.querySelectorAll('[data-col]').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('survol'); });
    col.addEventListener('dragleave', () => col.classList.remove('survol'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('survol'); const id = glisse || e.dataTransfer.getData('text/plain'); const c = contact(id);
      if (c) { const av = c.etape; changerEtape(c, col.dataset.col); route(); demanderMotifPerte(c, av); } glisse = null; });
  });
};

/* ---------- contacts ---------- */
const FC = { q: '', etape: '', source: '', metier: '', pays: '', pipeline: '', cles: false, tri: 'maj', sens: -1, limite: 150, sel: new Set() };
const TRIS = { nom: c => nomContact(c).toLowerCase(), etape: c => ETAPES.findIndex(e => e[0] === c.etape), valeur: c => Number(c.valeur) || 0, maj: c => c.maj || c.cree || 0, pays: c => (c.pays || '').toLowerCase() };
/* Tri des textes dans l'ordre alphabétique français : « Émirats » avant « Suisse », accents et majuscules ignorés. */
const ORDRE_FR = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
/* Tri par valeur : une devise après l'autre (la devise principale d'abord), jamais 5 000 MAD mêlés à 5 000 EUR. */
const rangDevise = c => { const d = c.devise || deviseDefaut(); return (d === deviseDefaut() ? '0' : '1') + d; };
/* Recherche : accents, majuscules, espaces et ordre des mots ignorés (« cedre » trouve « Cèdre », « bijoux cedre » trouve « Cèdre Bijoux »). */
const motsRecherche = q => sansAccents(q).split(/\s+/).filter(Boolean);
const trouveMots = (texte, mots) => { const t = sansAccents(texte); return mots.every(m => t.includes(m)); };
/* Suppression de contacts : leurs tâches, leur historique et leurs appels partent avec eux, et reviennent avec « Annuler ». */
function supprimerContacts(ids) {
  const s = new Set(ids), partis = {};
  ['contacts', 'taches', 'evenements', 'appels'].forEach(k => { if (!Array.isArray(D[k])) return; const cle = k === 'contacts' ? 'id' : 'contact', garde = [], p = [];
    D[k].forEach((x, j) => (x && s.has(x[cle]) ? p.push([j, x]) : garde.push(x))); D[k] = garde; partis[k] = p; });
  return () => Object.entries(partis).forEach(([k, p]) => { const l = D[k] = Array.isArray(D[k]) ? D[k] : [];
    p.forEach(([j, x]) => { if (k === 'contacts' && l.some(y => y.id === x.id)) return; l.splice(Math.min(j, l.length), 0, x); }); });
}
function contactsFiltres() {
  const q = motsRecherche(FC.q);
  return D.contacts.filter(c => (!FC.cles || c.cle) && (!FC.etape || c.etape === FC.etape) && (!FC.source || c.source === FC.source) && (!FC.metier || metierDe(c) === FC.metier) && (!FC.pays || paysDe(c) === FC.pays) &&
    (!FC.pipeline || pipelineDe(c) === (FC.pipeline === 'defaut' ? '' : FC.pipeline)) &&
    (!q.length || trouveMots([c.nom, c.entreprise, c.email, c.telephone, c.instagram, c.pays, c.ville, c.notes, (c.tags || []).join(' '), Object.values(c.perso || {}).map(texteValPerso).join(' ')].join(' '), q)))
    .sort((a, b) => { if (FC.tri === 'valeur') { const da = rangDevise(a), db = rangDevise(b); if (da !== db) return da < db ? -1 : 1; }
      const f = TRIS[FC.tri], x = f(a), y = f(b); return (typeof x === 'string' && typeof y === 'string' ? ORDRE_FR.compare(x, y) : (x > y ? 1 : x < y ? -1 : 0)) * FC.sens; });
}
function vContacts() {
  const cs = contactsFiltres();
  const visibles = new Set(cs.map(c => c.id));
  [...FC.sel].forEach(id => { if (!visibles.has(id)) FC.sel.delete(id); });
  const pays = [...new Set(D.contacts.map(paysDe))].sort(ORDRE_FR.compare);
  const th = (k, l, cl = '') => `<th class="${cl} triable" data-tri="${k}">${l}${FC.tri === k ? (FC.sens > 0 ? ' ↑' : ' ↓') : ''}</th>`;
  /* « Tout sélectionner » prend tout le filtre, même les lignes pas encore affichées : la barre le dit. */
  const tousCoches = cs.length && cs.every(c => FC.sel.has(c.id)), selCaches = FC.sel.size - cs.slice(0, FC.limite).filter(c => FC.sel.has(c.id)).length;
  return `<div class="tete"><div><h1>Contacts</h1><p>${D.contacts.length} contacts · ${cs.length} affichés</p></div>
    <div class="actions"><label class="btn">Importer un CSV<input type="file" accept=".csv,text/csv" data-import hidden></label><button class="btn" data-export>Exporter</button><button class="btn btn--lime" data-nouveau>+ Contact</button></div></div>
  <div class="filtres"><input class="champ" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" style="flex:1;min-width:200px" placeholder="Rechercher un nom, une entreprise, un tag…" value="${esc(FC.q)}" data-fc="q">
    <select class="champ" data-fc="etape"><option value="">Toutes les étapes</option>${ETAPES.map(([k, l]) => `<option value="${k}" ${FC.etape === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="champ" data-fc="metier"><option value="">Tous les métiers</option>${listeMetiers().map(m => `<option ${FC.metier === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
    <select class="champ" data-fc="pays"><option value="">Tous les pays</option>${pays.map(p => `<option ${FC.pays === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
    <select class="champ" data-fc="source"><option value="">Toutes les sources</option>${SOURCES.map(s => `<option ${FC.source === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
    ${plusieursPipelines() ? `<select class="champ" data-fc="pipeline"><option value="">Tous les pipelines</option>${listePipelines(D.reglages || {}).map(([i, n]) => { const v = i || 'defaut'; return `<option value="${esc(v)}" ${FC.pipeline === v ? 'selected' : ''}>${esc(n)}</option>`; }).join('')}</select>` : ''}
    <label class="btn" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-fc-cles ${FC.cles ? 'checked' : ''}> Comptes clés</label></div>
  <div class="filtres filtres--vues" style="margin-top:-6px;align-items:center">${(() => { const actif = vuesEnr().findIndex(v => memeFiltre(v.f, FC)); return vuesEnr().map((v, j) => `<span class="ligne__t" style="display:inline-flex;align-items:center;gap:2px"><button class="btn btn--petit${j === actif ? ' btn--lime' : ''}" data-vue="${j}" title="${esc(v.nom)}">${esc(v.nom)}</button><button class="mini" data-vue-suppr="${j}" aria-label="Supprimer la liste ${esc(v.nom)}">×</button></span>`).join(''); })()}
    ${memeFiltre(FC, {}) ? '' : '<button class="btn btn--petit" data-vue-ajout>Enregistrer cette liste</button><button class="btn btn--petit" data-vue-raz>Tout afficher</button>'}
    ${vuesEnr().length || !memeFiltre(FC, {}) ? '' : '<small class="mono">Filtre tes contacts, puis enregistre la liste pour la retrouver en un clic.</small>'}</div>
  ${FC.sel.size ? `<div class="barre-sel"><b>${FC.sel.size} sélectionné${FC.sel.size > 1 ? 's' : ''}</b>${selCaches > 0 ? `<small>dont ${selCaches} pas encore affiché${selCaches > 1 ? 's' : ''}</small>` : ''}
    <select class="champ" data-lot="etape"><option value="">Changer l'étape…</option>${ETAPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
    <select class="champ" data-lot="metier"><option value="">Changer le métier…</option>${listeMetiers().map(m => `<option>${esc(m)}</option>`).join('')}</select>
    ${plusieursPipelines() ? `<select class="champ" data-lot="pipeline"><option value="">Changer de pipeline…</option>${listePipelines(D.reglages || {}).map(([i, n]) => `<option value="${esc(i || 'defaut')}">${esc(n)}</option>`).join('')}</select>` : ''}
    <input class="champ" placeholder="+ tag, Entrée" data-lot-tag style="width:140px">
    <button class="btn btn--petit" data-lot-relance>Relancer demain</button>
    <button class="btn btn--petit btn--danger" data-lot-suppr>Supprimer</button>
    <button class="btn btn--petit" data-lot-vider>Désélectionner</button></div>` : ''}
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th style="width:34px"><input type="checkbox" data-sel-tous ${tousCoches ? 'checked' : ''} aria-label="Tout sélectionner" title="Sélectionner les ${cs.length} contact${cs.length > 1 ? 's' : ''} de la liste"></th>${th('nom', 'Contact')}${th('etape', 'Étape')}<th class="cache-m">Métier</th>${th('pays', 'Pays', 'cache-m')}${th('valeur', 'Valeur')}${th('maj', 'Mis à jour', 'cache-m')}</tr></thead><tbody>
  ${cs.slice(0, FC.limite).map(c => `<tr class="cliquable ${FC.sel.has(c.id) ? 'choisi' : ''}" data-ouvrir="${c.id}"><td><input type="checkbox" data-sel="${c.id}" ${FC.sel.has(c.id) ? 'checked' : ''} aria-label="Sélectionner ${esc(nomContact(c))}"></td><td><b>${c.cle ? '★ ' : ''}${esc(c.entreprise || c.nom)}</b><small>${esc(c.nom)}${c.ville ? ' · ' + esc(c.villeCourte || c.ville) : ''}${c.desinscrit ? ' · <span class="retard">désinscrit</span>' : ''}</small></td>
    <td><span class="tag tag--etape">${plusieursPipelines() ? nomEtapeDans(c.etape, pipelineDe(c)) : nomEtape(c.etape)}</span>${plusieursPipelines() ? `<small>${esc(nomPipeline(pipelineDe(c)))}</small>` : ''}</td><td class="cache-m"><small>${esc(metierDe(c))}</small></td><td class="cache-m">${esc(paysDe(c))}</td><td>${fmtMontant(c.valeur, c.devise)}</td><td class="cache-m">${fmtDate(c.maj)}</td></tr>`).join('') ||
    '<tr><td colspan="7" class="vide" style="padding:18px">Aucun contact ne correspond.</td></tr>'}</tbody></table></div>
  ${cs.length > FC.limite ? `<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn" data-plus>Afficher ${Math.min(150, cs.length - FC.limite)} de plus (${cs.length - FC.limite} restants)</button></div>` : ''}`;
}
/* Lien de retour de la fiche : la page d'où l'on vient (Tableau, Tâches, Contacts…), pas toujours le Pipeline.
   Écouteur posé avant celui du routeur : la page d'origine est connue avant le rendu. */
let retourFiche = '';
window.addEventListener('hashchange', e => { if (!/^#\/contact\//.test(location.hash)) return;
  const r = (String(e.oldURL || '').split('#')[1] || '').replace(/^\/?/, '').split('/')[0] || 'tableau'; if (r !== 'contact') retourFiche = r; });
function lienRetourFiche() { const a = retourFiche && document.querySelector('.nav__liens a[data-r="' + CSS.escape(retourFiche) + '"]'), nom = a ? (a.querySelector('span') || a).textContent.trim() : '';
  return nom ? `<a class="retour" href="#/${esc(retourFiche)}">← ${esc(nom)}</a>` : '<a class="retour" href="#/contacts">← Contacts</a>'; }
function vFiche(id) {
  const c = contact(id);
  if (!c) return `<a class="retour" href="#/contacts">← Contacts</a><p class="vide">Contact introuvable.</p>`;
  const fil = D.evenements.filter(e => e.contact === id).sort((a, b) => b.quand - a.quand);
  const ts = D.taches.filter(t => t.contact === id).sort((a, b) => a.fait - b.fait || a.echeance - b.echeance);
  const icone = { note: '✎', etape: '→', creation: '+', message: '✉', tache: '✓' };
  /* Chaque pipeline nomme ses étapes à sa façon : la fiche montre celles du pipeline de ce contact. */
  const EF = plusieursPipelines() ? etapesVisibles(pipelineDe(c)) : ETAPES;
  return `${lienRetourFiche()}
  <div class="fiche">
    <section class="bloc">
      <div class="ident">${c.cle ? '<span class="tag tag--lime">★ Compte clé</span>' : ''}<h1>${esc(c.entreprise || c.nom)}</h1><p>${esc(c.nom)}${c.priorite ? ' · priorité ' + esc(c.priorite) : ''}</p>${c.site ? `<p><a href="${esc(/^https?:/.test(c.site) ? c.site : 'https://' + c.site)}" target="_blank" rel="noopener noreferrer" style="color:var(--lime)">${esc(c.site.replace(/^https?:\/\//, '').slice(0, 48))} ↗</a></p>` : ''}</div>
      <div class="raccourcis">${actionsRapides(c)}</div>
      <div class="champs">
        <label><span class="mono">Étape</span><select class="champ" data-champ="etape">${EF.map(([k, l]) => `<option value="${k}" ${c.etape === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${plusieursPipelines() ? `<label><span class="mono">Pipeline</span><select class="champ" data-champ-pipeline>${listePipelines(D.reglages || {}).map(([i, n]) => `<option value="${esc(i || 'defaut')}" ${pipelineDe(c) === i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
        <label><span class="mono">Valeur</span><div class="duo"><input class="champ" type="number" min="0" step="100" value="${esc(c.valeur || '')}" data-champ="valeur"><select class="champ" data-champ="devise">${[...(c.devise && !DEVISES.includes(c.devise) ? [c.devise] : []), ...DEVISES].map(d => `<option ${c.devise === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div></label>
        ${c.etape === 'perdu' ? `<label><span class="mono">Motif de perte</span><select class="champ" data-champ="motifPerte"><option value="">Choisir un motif</option>${MOTIFS_PERTE.map(m => `<option ${c.motifPerte === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>` : ''}
        <label><span class="mono">Nom</span><input class="champ" value="${esc(c.nom)}" data-champ="nom"></label>
        <label><span class="mono">Entreprise</span><input class="champ" value="${esc(c.entreprise)}" data-champ="entreprise"></label>
        ${modules().prospection ? '' : '<!--'}<label><span class="mono">Métier</span><select class="champ" data-champ="metier">${listeMetiers().map(m => `<option ${metierDe(c) === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>${modules().prospection ? '' : '-->'}
        <label><span class="mono">Source</span><select class="champ" data-champ="source">${[...(c.source && !SOURCES.includes(c.source) ? [c.source] : []), ...SOURCES].map(s => `<option ${c.source === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
        <label><span class="mono">Ville · Pays</span><div class="duo" style="grid-template-columns:1fr 1fr"><input class="champ" value="${esc(c.ville)}" data-champ="ville"><input class="champ" value="${esc(c.pays)}" data-champ="pays"></div></label>
        <label><span class="mono">Site</span><input class="champ" value="${esc(c.site)}" data-champ="site"></label>
        <label><span class="mono">Ce qu'on sait</span><textarea class="champ" style="min-height:110px;resize:vertical" data-champ="notes">${esc(c.notes)}</textarea></label>
        ${modules().prospection ? '' : '<!--'}<label><span class="mono">Le point qui touche (vérifié, avec sa preuve : source et date)</span><textarea class="champ" style="min-height:60px;resize:vertical" data-champ="pointCle" placeholder="Une seule observation mesurée sur son activité">${esc(c.pointCle)}</textarea></label>${modules().prospection ? '' : '-->'}
        <label><span class="mono">E-mail</span><input class="champ" type="email" value="${esc(c.email)}" data-champ="email"${c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email) ? ' aria-invalid="true" title="E-mail incomplet : vérifie-le"' : ''}></label>
        <label><span class="mono">Téléphone</span><input class="champ" type="tel" value="${esc(c.telephone)}" data-champ="telephone"></label>
        <label><span class="mono">Instagram</span><input class="champ" value="${esc(c.instagram)}" data-champ="instagram" placeholder="@compte"></label>
        ${champsPerso().map(f => champPersoHTML(c, f)).join('')}
        <label><span class="mono">Tags</span><div style="display:flex;flex-wrap:wrap;gap:6px">${(c.tags || []).map((t, i) => `<span class="tag tag--lime">${esc(t)}<button data-suppr-tag="${i}" aria-label="Retirer">×</button></span>`).join('')}
          <input class="champ" style="flex:1;min-width:110px;padding:5px 9px" placeholder="+ tag, Entrée" data-ajout-tag></div></label>
        <div class="drapeaux">
          <label><input type="checkbox" data-champ="cle" ${c.cle ? 'checked' : ''}> ★ Compte clé</label>
          <label><input type="checkbox" data-champ="accord" ${c.accord ? 'checked' : ''}> Accord pour être recontacté</label>
          <label><input type="checkbox" data-champ="desinscrit" ${c.desinscrit ? 'checked' : ''}> Désinscrit (ne plus contacter)</label>
          ${window.Compte && Compte.role !== 'proprietaire' ? '' : `<label><input type="checkbox" data-champ="alcool" ${c.alcool ? 'checked' : ''}> Vend de l'alcool (exclu)</label>`}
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
  const pl = $('[data-champ-pipeline]');
  if (pl) pl.addEventListener('change', () => { changerPipeline(c, pl.value === 'defaut' ? '' : pl.value); sauver(); route(); toast('Contact déplacé dans « ' + nomPipeline(pipelineDe(c)) + ' »'); });
  document.querySelectorAll('[data-champ]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.champ;
    if (k === 'etape') { changerEtape(c, el.value); route(); return; }
    const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value.trim();
    if (k === 'desinscrit') {
      const cles = clesContact(c);
      if (v) { journal(c.id, 'note', 'Marqué désinscrit : ne plus contacter.'); const dej = new Set(D.desinscrits.map(normaliserCle)); cles.forEach(x => { if (!dej.has(x)) D.desinscrits.push(x); }); }
      else { if (!confirm('Retirer ' + nomContact(c) + ' de la liste des désinscrits ? Il pourra de nouveau être contacté et importé.')) { el.checked = true; return; }
        const ic = indexCles(cles); D.desinscrits = D.desinscrits.filter(x => !correspond(ic, [normaliserCle(x)].filter(Boolean))); journal(c.id, 'note', 'Retiré des désinscrits.'); }
    }
    if (k === 'alcool' && v) journal(c.id, 'note', 'Vend de l’alcool : exclu de la prospection et des relances.');
    const ancienne = Number(c.valeur) || 0;
    c[k] = k === 'pays' ? paysPropre(v) : v; c.maj = Date.now();
    /* Valeur modifiée : acompte et solde suivent (même proportion), tant que rien n'est payé. */
    if (k === 'valeur' && c.projet && !c.projet.soldePaye) { const p = c.projet;
      if (!p.acomptePaye) { const part = ancienne > 0 && Number(p.acompte) > 0 ? Number(p.acompte) / ancienne : 0.5; p.acompte = Math.round(v * part); }
      p.solde = Math.max(0, v - (Number(p.acompte) || 0)); automatismes(c); }
    /* E-mail mal formé : gardé tel quel (saisie en cours possible), mais signalé. */
    const mailDouteux = k === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (k === 'email') { if (mailDouteux) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
    sauver(); toast(mailDouteux ? 'Enregistré, mais cet e-mail semble incomplet (ex. nom@domaine.com) : vérifie-le' : 'Enregistré');
    /* Appeler, WhatsApp, E-mail suivent tout de suite le téléphone, l'e-mail, le pays ou « désinscrit ». */
    if (['telephone', 'email', 'instagram', 'pays', 'desinscrit', 'alcool'].includes(k)) { const rc = $('.raccourcis'); if (rc) rc.innerHTML = actionsRapides(c); }
    if (['nom', 'entreprise', 'valeur', 'devise', 'cle'].includes(k)) routeApresFocus();
  }));
  document.querySelectorAll('[data-perso]').forEach(el => el.addEventListener('change', () => {
    const f = champsPerso().find(x => x.cle === el.dataset.perso); if (!f) return;
    const p = c.perso = c.perso || {}, brut = el.value;
    let v = f.type === 'case' ? (brut === '' ? '' : brut === '1') : f.type === 'nombre' ? (brut.trim() === '' ? '' : Number(brut)) : brut.trim();
    if (f.type === 'nombre' && v !== '' && !Number.isFinite(v)) { toast('Valeur non numérique'); return; }
    const avant = p[f.cle];
    if (v === '') delete p[f.cle]; else p[f.cle] = v;
    if (avant === p[f.cle]) return;
    const aff = f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : texteValPerso(v);
    c.maj = Date.now(); journal(c.id, 'note', f.nom + ' : ' + (aff || '—')); sauver(); toast('Enregistré');
  }));
  const tagIn = $('[data-ajout-tag]');
  /* Un tag déjà présent (même en d'autres majuscules) n'est ni ajouté ni annoncé : aucune règle ne se redéclenche. */
  tagIn.addEventListener('keydown', e => { if (e.key === 'Enter' && tagIn.value.trim()) { const tg = tagIn.value.trim();
    if ((c.tags || []).some(x => String(x).trim().toLowerCase() === tg.toLowerCase())) { tagIn.value = ''; toast('Tag « ' + tg + ' » déjà présent'); return; }
    c.tags = [...(c.tags || []), tg]; CRM.emit('tag', { c, tag: tg }); sauver(); route(); } });
  document.querySelectorAll('[data-suppr-tag]').forEach(b => b.addEventListener('click', () => { c.tags.splice(+b.dataset.supprTag, 1); sauver(); route(); }));
  $('[data-note-ajout]').addEventListener('click', () => { const t = $('[data-note]').value.trim(); if (!t) return; $('[data-note]').value = ''; journal(c.id, 'note', t); c.maj = Date.now(); sauver(); route(); });
  $('[data-t-ajout]').addEventListener('click', () => { const t = $('[data-t-titre]').value.trim(); if (!t) return;
    const d = $('[data-t-date]').value ? new Date($('[data-t-date]').value + 'T10:00').getTime() : Date.now();
    $('[data-t-titre]').value = ''; D.taches.push({ id: uid(), contact: c.id, titre: t, echeance: d, fait: false, cree: Date.now() }); journal(c.id, 'tache', 'Tâche ajoutée : ' + t); sauver(); route(); });
  $('[data-t-titre]').addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-t-ajout]').click(); });
  $('[data-relances]').addEventListener('click', () => {
    if (estExclu(c)) { toast(raisonExclusion(c)); return; }
    [1, 2].forEach(i => D.taches.push({ id: uid(), contact: c.id, titre: 'Relance ' + i + ' (48 h)', echeance: Date.now() + i * 2 * JOUR, fait: false, cree: Date.now() }));
    journal(c.id, 'tache', '2 relances planifiées, à 48 h d\'écart'); sauver(); route();
  });
  $('[data-suppr-contact]').addEventListener('click', () => { const nom = c.entreprise || c.nom || 'Contact';
    if (!confirm('Supprimer ' + nom + ' et son historique ?')) return;
    const annuler = supprimerContacts([c.id]);
    sauver(); location.hash = '#/contacts';
    toastAction(nom + ' supprimé', 'Annuler', () => { annuler(); sauver(); location.hash = '#/contact/' + c.id; toast(nom + ' remis'); });
  });
};

/* ---------- tâches ---------- */
function vTaches() {
  const n = Date.now(), aj = debutJour(n), fin = aj + JOUR;
  const o = tachesOuvertes().sort((a, b) => a.echeance - b.echeance);
  const groupe = (titre, ts, k) => `<section class="bloc" style="margin-bottom:14px"><h2>${titre} <span class="tag">${ts.length}</span></h2><div class="liste">${(k ? paquet(ts, k) : ts).map(ligneTache).join('') || '<p class="vide">Rien ici.</p>'}</div>${k ? plusL(ts, k) : ''}</section>`;
  const toutesFaites = D.taches.filter(t => t.fait).sort((a, b) => (b.faitLe || b.echeance) - (a.faitLe || a.echeance)), faites = toutesFaites.slice(0, FTF.n), resteF = toutesFaites.length - faites.length;
  return `<div class="tete"><div><h1>Tâches</h1><p>Relances, appels, livrables.</p></div></div>
    <section class="bloc" style="margin-bottom:14px"><h2>Nouvelle tâche</h2><div class="saisie" style="flex-direction:row;flex-wrap:wrap;gap:8px">
      <input class="champ" style="flex:2;min-width:200px" placeholder="Que faut-il faire ?" data-nt="titre">
      <input class="champ" style="flex:1;min-width:180px" list="liste-contacts-t" placeholder="Client (facultatif)" data-nt="contact"><datalist id="liste-contacts-t">${optionsContacts()}</datalist>
      <input class="champ" type="date" value="${versIso(Date.now())}" data-nt="date"><button class="btn btn--lime" data-nt-ok>Ajouter</button></div></section>
    ${groupe('En retard', o.filter(t => t.echeance < aj), 'tRetard')}${groupe("Aujourd'hui", o.filter(t => t.echeance >= aj && t.echeance < fin), 'tJour')}${groupe('À venir', o.filter(t => t.echeance >= fin), 'tVenir')}<section class="bloc" style="margin-bottom:14px"><h2>Terminées récemment <span class="tag">${toutesFaites.length}</span></h2><div class="liste">${faites.map(ligneTache).join('') || '<p class="vide">Rien ici.</p>'}</div>${resteF > 0 ? `<div class="actions" style="justify-content:center;margin-top:10px"><button class="btn btn--petit" data-faites-plus>Voir ${Math.min(20, resteF)} de plus (${resteF} restante${resteF > 1 ? 's' : ''})</button></div>` : ''}</section>`;
}

vTaches.apres = () => { const b = $('[data-faites-plus]'); if (b) b.addEventListener('click', () => { FTF.n += 20; route(); }); };

/* ---------- page devis ---------- */
function statutDevis(c) {
  const p = c.projet || {};
  if (c.etape === 'perdu') return ['Perdu', ''];
  /* Payé en entier (solde reçu, ou acompte de 100 %) : jamais « En attente », même si l'étape n'a pas bougé. */
  const paye = !!p.soldePaye || (!!p.acomptePaye && !(Number(p.solde) > 0));
  if (estSigne(c)) return paye ? ['Payé', 'tag--lime'] : p.acomptePaye ? ['Acompte reçu', 'tag--lime'] : ['Signé, acompte attendu', 'tag--alerte'];
  if (paye) return ['Payé', 'tag--lime'];
  if (p.acomptePaye) return ['Acompte reçu', 'tag--lime'];
  /* Devis enregistré dans l'éditeur mais jamais envoyé : un brouillon n'attend pas de réponse. */
  const doc = p.devisNum ? (c.documents || []).find(d => d && d.type === 'devis' && String(d.numero) === String(p.devisNum)) : null;
  if (doc && doc.statut === 'brouillon') return ['Brouillon', ''];
  if (p.devisEnvoi && finDevis(p) < Date.now()) return ['Expiré', 'tag--alerte'];
  return ['En attente', ''];
}
/* « + Devis » de la page Devis : choisir le contact, puis l'éditeur de devis s'ouvre sur sa fiche. */
function modaleNouveauDevis() {
  $('#modale').innerHTML = `<h2>Nouveau devis</h2><div class="champs"><label><span class="mono">Pour quel contact ?</span><input class="champ" list="liste-contacts-dv" data-dv-contact placeholder="Nom de l'entreprise ou du client" autocomplete="off"></label><datalist id="liste-contacts-dv">${optionsContacts()}</datalist></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-dv-choisi>Créer le devis</button></div>`;
  $('#voile').hidden = false; const i = $('[data-dv-contact]'); i.focus();
  const ok = () => { const r = contactParSaisie(i.value), c = r.c; if (!c) { toast(i.value.trim() ? msgIntrouvable(r) : 'Choisis le contact du devis'); return; }
    $('#voile').hidden = true;
    const ouvrir = () => { if (window.DevisFactures && typeof DevisFactures.ouvrir === 'function') DevisFactures.ouvrir(c.id, 'devis'); else toast('Ouvre « Créer le devis » dans la fiche de ' + nomContact(c)); };
    if (location.hash === '#/contact/' + c.id) { ouvrir(); return; }
    window.addEventListener('hashchange', () => setTimeout(ouvrir, 0), { once: true }); location.hash = '#/contact/' + c.id; };
  $('[data-dv-choisi]').addEventListener('click', ok);
  i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } });
}
function vDevis() {
  const l = D.contacts.filter(c => c.projet && c.projet.devisEnvoi).sort((a, b) => enMs(b.projet.devisEnvoi) - enMs(a.projet.devisEnvoi));
  const somme = f => { const t = {}; l.forEach(c => { const v = f(c); if (v) t[c.devise] = (t[c.devise] || 0) + v; }); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; };
  const attente = l.filter(c => statutDevis(c)[0] === 'En attente' || statutDevis(c)[0] === 'Expiré');
  const signes = l.filter(c => !['En attente', 'Expiré', 'Perdu', 'Brouillon'].includes(statutDevis(c)[0]));
  const decides = l.filter(c => !['En attente', 'Brouillon'].includes(statutDevis(c)[0]));
  const brouillons = l.filter(c => statutDevis(c)[0] === 'Brouillon').length;
  const aEncaisser = (() => { const t = {}; D.contacts.forEach(c => duClient(c).forEach(d => { const dv = d.devise || c.devise; t[dv] = (t[dv] || 0) + d.montant; })); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; })();
  return `<div class="tete"><div><h1>Devis</h1><p>Tes devis, leur échéance et ce qui a été payé.${brouillons ? ' ' + brouillons + ' brouillon' + (brouillons > 1 ? 's' : '') + ' pas encore envoyé' + (brouillons > 1 ? 's' : '') + '.' : ''}</p></div>${lectureSeule() ? '' : '<div class="actions"><button class="btn btn--lime" data-devis-nouveau>+ Devis</button></div>'}</div>
  <div class="kpis">
    <div class="kpi kpi--lime"><span class="mono">En attente de réponse</span><b>${attente.filter(c => statutDevis(c)[0] === 'En attente').length}</b><small>${somme(c => attente.includes(c) && statutDevis(c)[0] === 'En attente' ? Number(c.valeur) || 0 : 0)}${attente.some(c => statutDevis(c)[0] === 'Expiré') ? ' · ' + attente.filter(c => statutDevis(c)[0] === 'Expiré').length + ' expiré(s)' : ''}</small></div>
    <div class="kpi"><span class="mono">Devis signés</span><b>${signes.length}</b><small>${somme(c => signes.includes(c) ? Number(c.valeur) || 0 : 0)}</small></div>
    <div class="kpi"><span class="mono">Taux de signature</span><b>${decides.length ? Math.round(100 * signes.length / decides.length) + ' %' : 'Pas encore'}</b><small>sur les devis tranchés</small></div>
    <div class="kpi"><span class="mono">À encaisser</span><b style="font-size:20px">${aEncaisser}</b><small>acomptes et soldes dus</small></div>
  </div>
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th>Client</th><th>N°</th><th>Montant</th><th>Envoyé</th><th>Expire</th><th>Statut</th><th>Acompte</th><th>Solde</th></tr></thead><tbody>
  ${paquet(l, 'devis').map(c => { const p = c.projet, [s, cl] = statutDevis(c), j = Math.ceil((finDevis(p) - Date.now()) / JOUR);
    return `<tr class="cliquable" data-ouvrir="${c.id}"><td><b>${esc(nomContact(c))}</b></td><td class="mono">${esc(p.devisNum || '')}</td><td>${fmtMontant(c.valeur, c.devise)}</td><td>${fmtDate(enMs(p.devisEnvoi))}</td><td>${fmtDate(finDevis(p))}${s === 'En attente' ? ` <small class="${j <= 7 ? 'retard' : 'mono'}">· ${j} j</small>` : ''}</td><td><span class="tag ${cl}">${s}</span></td><td>${p.acomptePaye ? '✓ ' + fmtDate(enMs(p.acomptePaye)) : fmtMontant(p.acompte, c.devise)}</td><td>${p.soldePaye ? '✓ ' + fmtDate(enMs(p.soldePaye)) : fmtMontant(p.solde, c.devise)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="vide">Aucun devis envoyé. Un devis apparaît ici dès que sa date d\'envoi est remplie dans la fiche client.</td></tr>'}
  </tbody></table></div>${plusL(l, 'devis')}`;
}

vDevis.apres = () => { const b = $('[data-devis-nouveau]'); if (b) b.addEventListener('click', modaleNouveauDevis); };

/* ---------- page à contacter ---------- */
/* Tous les corps de métier proposés au choix, par ordre alphabétique ; « Autre » toujours en dernier. */
const METIERS_BASE = ["Agence de communication", "Agence de voyage", "Agence web et marketing", "Agriculture", "Ambulance et transport médical", "Ameublement et décoration", "Animalerie", "Appel d'offres", "Architecte", "Architecte d'intérieur", "Artisan d'art", "Association", "Assurance", "Audioprothèse", "Auto-école", "Avocat", "Banque et finance", "Barbier", "Bâtiment et gros œuvre", "Bijouterie", "Boucherie", "Boulangerie et pâtisserie", "Bricolage et quincaillerie", "Bureau d'études", "Café et salon de thé", "Carrelage", "Centre d'appels", "Centre médical", "Charpente et couverture", "Chauffage et climatisation", "Chirurgie esthétique", "Clinique dentaire", "Clinique vétérinaire", "Coach sportif", "Coaching et développement personnel", "Coiffure", "Commerce de gros", "Comptabilité et expertise comptable", "Concession automobile", "Conseil et consulting", "Construction de piscines", "Cordonnerie", "Courtage (crédit, assurance)", "Créateur de contenu", "Crèche et garde d'enfants", "Cuisiniste", "Déménagement", "Dermatologie", "Développement logiciel et SaaS", "Diagnostic immobilier", "Diététique et nutrition", "Domotique et alarme", "E-commerce et boutique", "École", "École de langues", "Électricité", "Électroménager", "Énergie solaire", "Espaces verts et paysagisme", "Esthétique et institut de beauté", "Événementiel", "Fleuriste", "Formation professionnelle", "Fromagerie et épicerie fine", "Garage et mécanique", "Géomètre", "Hôtel", "Immobilier", "Import-export", "Imprimerie", "Industrie et fabrication", "Infirmier", "Informatique et dépannage", "Isolation", "Jardinerie", "Jouets", "Kinésithérapie", "Laboratoire d'analyses", "Laser et épilation", "Librairie et papeterie", "Location de matériel", "Location de voitures", "Maçonnerie", "Maison d'hôtes et riad", "Maison de retraite", "Manucure et onglerie", "Maroquinerie", "Médecin généraliste", "Menuiserie", "Mode et prêt-à-porter", "Moto et scooter", "Musique et production", "Nettoyage et propreté", "Notaire", "Ophtalmologie", "Optique et lunetterie", "Organisation de mariages", "Orthodontie", "Orthophonie", "Ostéopathie", "Parfumerie et cosmétiques", "Peinture en bâtiment", "Pharmacie", "Photographie et vidéo", "Pièces auto", "Plomberie", "Podologie", "Pressing et blanchisserie", "Promotion immobilière", "Psychologie", "Radiologie", "Recrutement et intérim", "Restaurant", "Restauration rapide", "Sage-femme", "Salle de sport", "Santé et médical", "Sécurité et gardiennage", "Serrurerie", "Spa et hammam", "Sport et loisirs", "Station de lavage", "Syndic de copropriété", "Tatouage", "Taxi et VTC", "Téléphonie et électronique", "Textile et couture", "Toilettage", "Tourisme et excursions", "Traduction", "Traiteur", "Transport et logistique", "Travaux publics", "Vente de matériaux", "Vitrerie et miroiterie", "Yoga et pilates", 'Autre'];
const listeMetiers = () => [...METIERS_BASE.filter(m => m !== 'Autre'), ...((D && D.metiers) || []), 'Autre'];
const metierDe = c => c.metier || 'Autre';
const paysDe = c => c.pays || 'Non renseigné';
const villeDe = c => c.villeCourte || 'Ville non précisée';
const FPR = { q: '', pays: '', ville: '', metier: '', source: '', etape: 'a-contacter', limite: 100 };
restaurerFiltres(FPR, 'prospection', ['q', 'pays', 'ville', 'metier', 'source', 'etape']); if (!AVANT.includes(FPR.etape)) FPR.etape = 'a-contacter';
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
  const base = D.contacts.filter(c => c.etape === FPR.etape && !estExclu(c) && (!FPR.source || c.source === FPR.source)
    && (!q || [c.entreprise, c.nom, c.ville, c.notes, (c.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
  const compte = (l, f) => { const m = {}; l.forEach(c => { const k = f(c); m[k] = (m[k] || 0) + 1; }); return m; };
  const tri = m => Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const parPays = compte(base, paysDe);
  const l1 = base.filter(c => !FPR.pays || paysDe(c) === FPR.pays);
  const parVille = compte(l1, villeDe);
  const l2 = l1.filter(c => !FPR.ville || villeDe(c) === FPR.ville);
  const parMetier = compte(l2, metierDe);
  const l = l2.filter(c => !FPR.metier || metierDe(c) === FPR.metier).sort((a, b) => (b.cle - a.cle) || nomContact(a).localeCompare(nomContact(b)));
  /* Score (module automatisations) : le tri porte sur TOUTE la liste avant la coupe à 100, sinon les mieux notés
     attendent derrière « Afficher 100 de plus ». Même ordre que celui que le module applique aux lignes affichées. */
  if (window.CRM && CRM.auto && typeof CRM.auto.score === 'function') { try { const sc = new Map(l.map(c => [c.id, Number(CRM.auto.score(c).n) || 0])); l.sort((a, b) => (sc.get(b.id) - sc.get(a.id)) || nomContact(a).localeCompare(nomContact(b))); } catch (e) {} }
  /* « Appelables maintenant » (module automatisations) : ce filtre aussi porte sur TOUTE la liste avant la coupe à 100. */
  const filtreAp = !!(window.CRM && CRM.auto && typeof CRM.auto.filtreAppelables === 'function' && typeof CRM.auto.appelable === 'function' && CRM.auto.filtreAppelables());
  const tous = l.length;
  if (filtreAp) { const a = l.filter(c => { try { return CRM.auto.appelable(c); } catch (e) { return false; } }); l.length = 0; a.forEach(c => l.push(c)); }
  const nb = k => D.contacts.filter(c => c.etape === k && !estExclu(c)).length;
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
  <div class="filtres" style="margin-top:12px"><input class="champ" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" style="flex:1;min-width:200px" placeholder="Rechercher (nom, tag…)" value="${esc(FPR.q)}" data-fpr="q">
    <select class="champ" data-fpr="source"><option value="">Toutes les sources</option>${SOURCES.map(s => `<option ${FPR.source === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
    ${FPR.pays || FPR.ville || FPR.metier || FPR.q || FPR.source ? '<button class="btn btn--petit" data-fpr-raz>Tout effacer</button>' : ''}</div>
  <p class="mono" style="margin:6px 0 10px" data-fpr-nb="${l.length}" data-fpr-appelables="${filtreAp ? 1 : 0}">${[FPR.pays, FPR.ville, FPR.metier].filter(Boolean).map(esc).join(' › ') || 'Tous'} · ${l.length} contact${l.length > 1 ? 's' : ''}${filtreAp ? ' appelable' + (l.length > 1 ? 's' : '') + ' maintenant (sur ' + tous + ')' : ''}</p>
  <div class="bloc" style="padding:0;overflow-x:auto"><table class="table"><thead><tr><th>Contact</th><th class="cache-m">Ville</th><th class="cache-m">Métier</th><th>Joindre</th><th></th></tr></thead><tbody>
  ${l.slice(0, FPR.limite).map(c => `<tr class="cliquable" data-ouvrir="${c.id}"><td><a href="#/contact/${c.id}"><b>${esc(nomContact(c))}</b></a><br><small class="mono">${esc((c.nom || '').slice(0, 60))}</small></td><td class="cache-m">${esc(villeDe(c))}<br><small class="mono">${esc(paysDe(c))}</small></td><td class="cache-m"><span class="tag">${esc(metierDe(c))}</span></td>
    <td><small>${c.telephone ? `<a href="tel:${esc(premierTel(c).replace(/[^\d+]/g, ''))}">${esc(c.telephone)}</a><br>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a><br>` : ''}${c.instagram ? esc(c.instagram) : ''}</small></td>
    <td style="white-space:nowrap"><button class="btn btn--petit" data-noter-appel="${c.id}">☎ Appel</button> ${c.etape === 'a-contacter' ? `<button class="btn btn--petit" data-marquer-contacte="${c.id}">Contacté</button>` : `<button class="btn btn--petit" data-relance-demain="${c.id}">Relancer demain</button>`}</td></tr>`).join('') || (filtreAp && tous ? '<tr><td colspan="5" class="vide">Personne n’est appelable maintenant dans cette sélection (heure locale du contact, de 9 h à 17 h). Décoche « Appelables maintenant » pour voir les ' + tous + ' contact' + (tous > 1 ? 's' : '') + '.</td></tr>' : '<tr><td colspan="5" class="vide">Personne pour cette sélection.</td></tr>')}
  </tbody></table></div>
  ${l.length > FPR.limite ? `<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn" data-fpr-plus>Afficher ${Math.min(100, l.length - FPR.limite)} de plus (${l.length - FPR.limite} restants)</button></div>` : ''}`;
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
const tauxJoint = l => l.length ? Math.round(100 * l.filter(a => JOINTS.includes(a.issue)).length / l.length) + ' %' : 'Aucun appel';
/* Choisir un contact par son nom : deux fiches peuvent porter le même nom (deux « Riad Bennis »).
   Chaque homonyme reçoit un libellé distinct (personne, ville, e-mail ou téléphone) ; un identifiant
   déjà connu (fenêtre ouverte depuis la fiche) gagne toujours sur la recherche par nom. */
function libellesContacts(l) {
  const n = new Map(); l.forEach(x => { const k = nomContact(x).toLowerCase(); n.set(k, (n.get(k) || 0) + 1); });
  return l.map(x => { const b = nomContact(x); if (n.get(b.toLowerCase()) < 2) return [x, b];
    const p = [x.nom && x.nom !== b ? x.nom : '', x.villeCourte || x.ville || '', x.email || premierTel(x) || ''].filter(Boolean);
    return [x, b + ' · ' + (p.join(' · ') || String(x.id).slice(0, 6))]; });
}
const optionsContacts = () => libellesContacts(D.contacts).filter(([x]) => x.etape !== 'perdu').map(([, lb]) => `<option value="${esc(lb)}">`).join('');
function contactParSaisie(saisie, idConnu) {
  const s = String(saisie || '').trim().toLowerCase(); if (!s) return { c: null };
  const l = libellesContacts(D.contacts);
  const sur = idConnu ? l.find(([x]) => x.id === idConnu) : null;
  if (sur && (sur[1].toLowerCase() === s || nomContact(sur[0]).toLowerCase() === s)) return { c: sur[0] };
  const exact = l.filter(([, lb]) => lb.toLowerCase() === s); if (exact.length === 1) return { c: exact[0][0] };
  const parNom = D.contacts.filter(x => nomContact(x).toLowerCase() === s); if (parNom.length === 1) return { c: parNom[0] };
  if (parNom.length > 1) return { c: null, ambigu: true };
  const parPersonne = D.contacts.filter(x => String(x.nom || '').trim().toLowerCase() === s); if (parPersonne.length === 1) return { c: parPersonne[0] };
  return { c: null, ambigu: parPersonne.length > 1 };
}
const msgIntrouvable = r => r.ambigu ? 'Plusieurs contacts portent ce nom : choisis-le dans la liste' : 'Contact introuvable : choisis-le dans la liste';
function modaleAppel(idContact) {
  const c = idContact ? contact(idContact) : null;
  const libC = c ? (libellesContacts(D.contacts).find(([x]) => x === c) || [c, nomContact(c)])[1] : '';
  $('#modale').innerHTML = `<h2>Noter un appel</h2><div class="champs">
    <label><span class="mono">Contact</span><input class="champ" list="liste-contacts" data-a="contact" value="${esc(libC)}"${c ? ` data-contact-id="${esc(c.id)}"` : ''} placeholder="Nom de l'entreprise"></label>
    <datalist id="liste-contacts">${optionsContacts()}</datalist>
    <div class="duo" style="grid-template-columns:1fr 1fr"><label><span class="mono">Sens</span><select class="champ" data-a="sens"><option value="sortant">Sortant</option><option value="entrant">Entrant</option></select></label>
    <label><span class="mono">Durée (min)</span><input class="champ" type="number" min="0" data-a="duree" value="0"></label></div>
    <label><span class="mono">Résultat</span><select class="champ" data-a="issue">${ISSUES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
    <label data-a-rdv-bloc style="display:none"><span class="mono">Date et heure du rendez-vous</span><input class="champ" type="datetime-local" data-a="rdvQuand"></label>
    <label><span class="mono">Ce qui s'est dit</span><textarea class="champ" data-a="note" style="min-height:80px"></textarea></label>
    <label><span class="mono">Prochain pas (facultatif)</span><div class="duo" style="grid-template-columns:1fr 150px"><input class="champ" data-a="suite" placeholder="Ex. rappeler jeudi"><input class="champ" type="date" data-a="suiteDate"></div></label></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-appel-ok>Enregistrer l'appel</button></div>`;
  $('#voile').hidden = false; const fa = $(c ? '[data-a="issue"]' : '[data-a="contact"]'); if (fa) fa.focus();
  /* « RDV obtenu » : la date du rendez-vous est demandée dans la même fenêtre. */
  const is = $('[data-a="issue"]'), bl = $('[data-a-rdv-bloc]'); if (is && bl) is.addEventListener('change', () => { bl.style.display = is.value === 'rdv' ? '' : 'none'; });
}
function enregistrerAppel() {
  const v = k => $(`[data-a="${k}"]`).value.trim();
  const trouve = contactParSaisie(v('contact'), $('[data-a="contact"]').dataset.contactId), c = trouve.c;
  if (!c) { toast(msgIntrouvable(trouve)); return; }
  const a = { id: uid(), contact: c.id, quand: Date.now(), sens: v('sens'), duree: Math.max(0, Number(v('duree')) || 0), issue: v('issue'), note: v('note') };
  const rdvQ = a.issue === 'rdv' ? String(($('[data-a="rdvQuand"]') || {}).value || '').trim() : '';
  if (rdvQ && !/^20\d\d-/.test(rdvQ)) { toast('Date du rendez-vous invalide : vérifie l’année'); return; }
  const etapeAvantAppel = c.etape;
  D.appels.push(a);
  CRM.emit('appel', { c, appel: a });
  journal(c.id, 'appel', 'Appel ' + a.sens + ' · ' + nomIssue(a.issue) + (a.duree ? ' · ' + a.duree + ' min' : '') + (a.note ? ' : ' + a.note : ''));
  const ordre = k => rangC(c, k);
  if (a.issue === 'rdv' && ordre(c.etape) < ordre('rdv')) changerEtape(c, 'rdv');
  else if (modules().prospection && JOINTS.includes(a.issue) && ordre(c.etape) < ordre('appel') && a.issue !== 'refus') changerEtape(c, 'appel');
  /* Prochain pas : un texte OU une date suffit (une date seule donne « Rappeler … » à cette date).
     Sans date : demain 10 h. La même tâche déjà ouverte (« Pas de réponse » noté trois fois) est
     déplacée au lieu d'être recréée. */
  /* RDV obtenu avec sa date : elle va dans le bloc Rendez-vous de la fiche, comme si on l'y avait tapée. */
  let rdvNote = '';
  if (a.issue === 'rdv' && rdvQ) { const deja = !!(c.rdv && c.rdv.quand); c.rdv = { ...(c.rdv || { lieu: lieux()[0] }), quand: rdvQ };
    if (deja) { delete c.rdv.rappelsFaits; if (c.rdv.presence !== undefined) c.rdv.presence = ''; }
    journal(c.id, 'note', 'Rendez-vous ' + (deja ? 'déplacé' : 'fixé') + ' : ' + new Date(rdvQ).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' · ' + (c.rdv.lieu || ''));
    if (!deja) CRM.emit('rdv', { c, type: 'fixe' }); rdvNote = ' · rendez-vous le ' + fmtHeure(new Date(rdvQ).getTime()); }
  else if (a.issue === 'rdv' && !(c.rdv && c.rdv.quand)) rdvNote = ' · date du rendez-vous à fixer dans la fiche';
  /* Client joint : ses tâches « Rappeler … » / « Réessayer d’appeler … » sont faites, elles quittent « À appeler ». */
  const fermeesAppel = [];
  if (['joint', 'rdv', 'refus'].includes(a.issue)) D.taches.filter(t => t.contact === c.id && !t.fait && /^(rappeler|reessayer d.appeler)\b/.test(sansAccents(t.titre))).forEach(t => { t.fait = true; t.faitLe = Date.now(); fermeesAppel.push(t.titre); });
  if (fermeesAppel.length) journal(c.id, 'tache', 'Tâche terminée (client joint) : ' + fermeesAppel.join(' · '));
  let suite = null;
  if (v('suite') || v('suiteDate') || ['rappel', 'messagerie', 'pas-reponse'].includes(a.issue)) {
    const titre = v('suite') || (a.issue === 'messagerie' || a.issue === 'pas-reponse' ? 'Réessayer d’appeler ' : 'Rappeler ') + nomContact(c);
    const ech = v('suiteDate') ? enMs(v('suiteDate')) : debutJour(Date.now()) + JOUR + 10 * 36e5;
    const dej = D.taches.find(t => t.contact === c.id && !t.fait && sansAccents(t.titre) === sansAccents(titre));
    if (dej) dej.echeance = ech; else D.taches.push({ id: uid(), contact: c.id, titre, echeance: ech, fait: false, cree: Date.now() });
    suite = { titre, ech };
  }
  c.maj = Date.now(); sauver(); $('#voile').hidden = true; if (c.etape === etapeAvantAppel) toast('Appel enregistré' + (suite ? ' · tâche « ' + suite.titre + ' » le ' + fmtDate(suite.ech) : '') + (fermeesAppel.length ? ' · « ' + fermeesAppel[0] + ' » terminée' : '') + rdvNote); route();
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
    <section class="bloc"><h2>Journal des appels <span class="tag">${l.length}</span></h2><div class="liste">${l.slice(0, FAP.limite).map(a => { const c = contact(a.contact);
      return `<div class="ligne${c ? ' cliquable' : ''}"${c ? ` data-ouvrir="${c.id}"` : ''}><div class="ligne__t"><b>${c ? `<a href="#/contact/${c.id}">${esc(nomContact(c))}</a>` : 'Contact supprimé'}</b><small>${fmtHeure(a.quand)}${a.duree ? ' · ' + a.duree + ' min' : ''}${a.note ? ' · ' + esc(a.note.slice(0, 110)) : ''}</small></div><span class="tag ${JOINTS.includes(a.issue) ? 'tag--lime' : ''}">${nomIssue(a.issue)}</span>${lectureSeule() ? '' : `<span class="ligne__actions"><button class="mini" data-appel-modif="${esc(a.id)}" title="Corriger" aria-label="Corriger l’appel du ${fmtHeure(a.quand)}">✎</button><button class="mini" data-appel-suppr="${esc(a.id)}" title="Effacer" aria-label="Effacer l’appel du ${fmtHeure(a.quand)}">×</button></span>`}</div>`; }).join('') || '<p class="vide">Aucun appel noté.</p>'}</div>${l.length > FAP.limite ? `<div class="actions" style="justify-content:center;margin-top:10px"><button class="btn btn--petit" data-appels-plus>Voir ${Math.min(60, l.length - FAP.limite)} de plus (${l.length - FAP.limite} restants)</button></div>` : ''}</section>
    <section class="bloc"><h2>À appeler <span class="tag">${aAppeler.length}</span></h2><div class="liste">${aAppeler.map(t => { const c = contact(t.contact);
      return `<div class="ligne"><div class="ligne__t"><b>${esc(t.titre)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(nomContact(c))}</a>${c.telephone ? ' · <a href="tel:' + esc(premierTel(c).replace(/[^\d+]/g, '')) + '">' + esc(c.telephone) + '</a>' : ''} · ` : ''}${t.echeance < aj ? '<span class="retard">en retard · </span>' : ''}${fmtDate(t.echeance)}</small></div>${c ? `<button class="btn btn--petit" data-noter-appel="${c.id}">Noter</button>` : ''}</div>`; }).join('') || '<p class="vide">Aucun appel prévu.</p>'}</div></section>
  </div>`;
}

vAppels.apres = () => {
  const plus = $('[data-appels-plus]'); if (plus) plus.addEventListener('click', () => { FAP.limite += 60; route(); });
  document.querySelectorAll('[data-appel-modif]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); modaleCorrigerAppel(b.dataset.appelModif); }));
  document.querySelectorAll('[data-appel-suppr]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); effacerAppel(b.dataset.appelSuppr); }));
};
/* Un appel mal noté se corrige (sens, durée, résultat, note) ; l'historique du contact garde une ligne de la correction. */
function modaleCorrigerAppel(id) {
  const a = D.appels.find(x => x.id === id); if (!a) return; const c = contact(a.contact);
  $('#modale').innerHTML = `<h2>Corriger l’appel</h2><p class="vide" style="padding:0 0 10px">${esc(c ? nomContact(c) : 'Contact supprimé')} · ${fmtHeure(a.quand)}</p><div class="champs">
    <div class="duo" style="grid-template-columns:1fr 1fr"><label><span class="mono">Sens</span><select class="champ" data-ac="sens">${[['sortant', 'Sortant'], ['entrant', 'Entrant']].map(([k, l]) => `<option value="${k}" ${a.sens === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label><span class="mono">Durée (min)</span><input class="champ" type="number" min="0" data-ac="duree" value="${Number(a.duree) || 0}"></label></div>
    <label><span class="mono">Résultat</span><select class="champ" data-ac="issue">${ISSUES.map(([k, l]) => `<option value="${k}" ${a.issue === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label><span class="mono">Ce qui s'est dit</span><textarea class="champ" data-ac="note" style="min-height:80px">${esc(a.note || '')}</textarea></label></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-ac-ok>Enregistrer</button></div>`;
  $('#voile').hidden = false; $('[data-ac="issue"]').focus();
  $('[data-ac-ok]').addEventListener('click', () => { const v = k => $(`[data-ac="${k}"]`).value.trim();
    const n = { sens: v('sens'), duree: Math.max(0, Number(v('duree')) || 0), issue: v('issue'), note: v('note') };
    if (['sens', 'duree', 'issue', 'note'].every(k => String(a[k] ?? '') === String(n[k]))) { $('#voile').hidden = true; return; }
    Object.assign(a, n, { corrige: Date.now() });
    if (c) { journal(c.id, 'note', 'Appel du ' + fmtHeure(a.quand) + ' corrigé : ' + a.sens + ' · ' + nomIssue(a.issue) + (a.duree ? ' · ' + a.duree + ' min' : '') + (a.note ? ' · ' + a.note : '')); c.maj = Date.now(); }
    sauver(); $('#voile').hidden = true; route(); toast('Appel corrigé'); });
}
/* Effacer un appel noté par erreur : « Annuler » le remet. */
function effacerAppel(id) {
  const k = D.appels.findIndex(x => x.id === id); if (k < 0) return;
  const a = D.appels.splice(k, 1)[0], c = contact(a.contact), n0 = D.evenements.length;
  if (c) journal(c.id, 'note', 'Appel du ' + fmtHeure(a.quand) + ' effacé du journal des appels');
  const crees = new Set(D.evenements.slice(n0).map(e => e.id));
  sauver(); route();
  toastAction('Appel effacé', 'Annuler', () => { if (!D.appels.some(x => x.id === a.id)) D.appels.push(a); D.evenements = D.evenements.filter(e => !crees.has(e.id)); sauver(); route(); toast('Appel remis'); });
}

/* ---------- suivi ---------- */
const ACTIFS = ['nouveau', 'a-revoir', 'lien', 'rdv', 'appel', 'devis', 'signe', 'production'];
function vSuivi() {
  const n = Date.now(), aj = debutJour(n), o = tachesOuvertes();
  const retard = o.filter(t => t.echeance < aj).sort((a, b) => a.echeance - b.echeance);
  const avecTache = new Set(o.map(t => t.contact));
  const oublies = D.contacts.filter(c => ACTIFS.includes(c.etape) && !avecTache.has(c.id) && (c.maj || c.cree) < n - 7 * JOUR).sort((a, b) => (a.maj || a.cree) - (b.maj || b.cree));
  const idsOublies = new Set(oublies.map(c => c.id));   /* un Set, pas un includes dans un filtre : sinon 5 000 contacts = des millions de comparaisons */
  const sansTache = D.contacts.filter(c => ACTIFS.includes(c.etape) && !avecTache.has(c.id) && !idsOublies.has(c.id));
  const devis = D.contacts.filter(c => c.etape === 'devis' && !(c.projet && c.projet.devisEnvoi && finDevis(c.projet) < aj));
  const jours = [...Array(7)].map((_, i) => aj + i * JOUR);
  /* Ligne entière cliquable : sur téléphone, le nom seul est une cible trop petite. */
  const ligneC = (c, info) => `<div class="ligne cliquable" data-ouvrir="${c.id}"><div class="ligne__t"><b><a href="#/contact/${c.id}">${esc(nomContact(c))}</a></b><small>${nomEtape(c.etape)} · ${info}</small></div><button class="btn btn--petit" data-relance-demain="${c.id}">Relancer demain</button></div>`;
  return `<div class="tete"><div><h1>Suivi</h1><p>Personne ne doit tomber entre les mailles : chaque contact actif a une prochaine action.</p></div></div>
  <div class="kpis">
    <div class="kpi ${retard.length ? 'kpi--alerte' : ''}"><span class="mono">Relances en retard</span><b>${retard.length}</b><small>tâche${retard.length > 1 ? 's' : ''} dépassée${retard.length > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span class="mono">Oubliés</span><b>${oublies.length}</b><small>actifs, rien depuis 7 jours</small></div>
    <div class="kpi"><span class="mono">Sans prochaine action</span><b>${sansTache.length}</b><small>actifs sans tâche, hors oubliés</small></div>
    <div class="kpi"><span class="mono">Devis en attente</span><b>${devis.length}</b><small>${totauxPipeline(c => c.etape === 'devis')}</small></div>
  </div>
  <div class="grille2">
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="bloc"><h2>En retard <span class="tag">${retard.length}</span></h2><div class="liste">${paquet(retard, 'retard').map(ligneTache).join('') || '<p class="vide">Aucune relance en retard.</p>'}</div>${plusL(retard, 'retard')}</section>
      <section class="bloc"><h2>Oubliés depuis 7 jours <span class="tag">${oublies.length}</span></h2><div class="liste">${paquet(oublies, 'oublies').map(c => ligneC(c, 'dernière action ' + fmtDate(c.maj || c.cree))).join('') || '<p class="vide">Personne d\'oublié.</p>'}</div>${plusL(oublies, 'oublies')}</section>
      <section class="bloc"><h2>Actifs sans prochaine action <span class="tag">${sansTache.length}</span></h2><div class="liste">${paquet(sansTache, 'sansTache').map(c => ligneC(c, 'aucune tâche prévue')).join('') || '<p class="vide">Tout le monde a une prochaine action.</p>'}</div>${plusL(sansTache, 'sansTache')}</section>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="bloc"><h2>Les 7 prochains jours</h2>${jours.map(j => { const ts = o.filter(t => t.echeance >= j && t.echeance < j + JOUR);
        /* 15 par jour au plus : sinon une semaine chargée fait des centaines de lignes dans la colonne. */
        return `<p class="mono" style="margin:12px 0 2px">${new Date(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} · ${ts.length}</p><div class="liste">${ts.slice(0, 15).map(ligneTache).join('')}</div>${ts.length > 15 ? `<a class="btn btn--petit" href="#/taches" style="margin-top:6px">+ ${ts.length - 15} autres dans Tâches</a>` : ''}`; }).join('')}</section>
      <section class="bloc"><h2>Devis en attente <span class="tag">${devis.length}</span></h2><div class="liste">${paquet(devis, 'devisAtt').map(c => { const p = c.projet || {};
        return `<div class="ligne cliquable" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${esc(nomContact(c))}</b><small>${p.devisEnvoi ? 'envoyé il y a ' + Math.max(0, Math.floor((n - enMs(p.devisEnvoi)) / JOUR)) + ' j · expire le ' + fmtDate(finDevis(p)) : 'date d\'envoi non notée'}</small></div><span class="carte__v">${fmtMontant(c.valeur, c.devise)}</span></div>`; }).join('') || '<p class="vide">Aucun devis en attente.</p>'}</div>${plusL(devis, 'devisAtt')}</section>
    </div>
  </div>`;
}

/* ---------- analytics ---------- */
const FA = { jours: 30 };
function barre(v, max, txt) { return `<div class="barre"><i style="width:${max ? Math.max(2, Math.round(100 * v / max)) : 0}%"></i></div><small class="mono">${txt}</small>`; }
function vAnalytics() {
  const n = Date.now(), J = FA.jours, ordre = rang;
  const crees = D.contacts.filter(c => dansPeriode(c.cree, J));
  const appels = D.appels.filter(a => dansPeriode(a.quand, J));
  const devisEnv = D.contacts.filter(c => c.projet && c.projet.devisEnvoi && dansPeriode(enMs(c.projet.devisEnvoi), J));
  const somme = (l, f) => { const t = {}; l.forEach(c => { const v = f(c); if (v) t[c.devise] = (t[c.devise] || 0) + v; }); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; };
  const signes = D.contacts.filter(c => rangC(c, c.etape) >= rangC(c, 'signe') && c.etape !== 'perdu');
  const signesP = J ? signes.filter(c => c.signeLe && dansPeriode(c.signeLe, J)) : signes;
  const paye = x => (x.acomptePaye ? Number(x.acompte) || 0 : 0) + (x.soldePaye ? Number(x.solde) || 0 : 0);
  const encaisse = (() => { const t = {}; D.contacts.forEach(c => [c.projet, ...(c.projetsPasses || [])].filter(Boolean).forEach(x => { const v = paye(x), d = x.devise || c.devise; if (v) t[d] = (t[d] || 0) + v; })); return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0'; })();
  const vivants = D.contacts.filter(c => c.etape !== 'perdu');
  const palier = (k, l) => ({ l, v: vivants.filter(c => rangC(c, c.etape) >= rangC(c, k)).length });
  const ent = [{ l: 'Tous les contacts', v: D.contacts.length }, ...(modules().prospection ? [palier('contacte', 'Contactés'), palier('nouveau', 'Ont répondu')] : [palier('nouveau', 'Demandes reçues')]), palier('rdv', nomEtape('rdv')), palier('devis', nomEtape('devis')), palier('signe', modules().prospection ? 'Clients signés' : nomEtape('signe'))];
  const sources = sourcesUtilisees().map(s => { const cs = D.contacts.filter(c => c.source === s); return { s, n: cs.length, rep: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'nouveau')).length, rdv: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'rdv')).length, devis: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'devis')).length, signes: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'signe')).length }; }).filter(x => x.n);
  const semaines = [...Array(8)].map((_, i) => { const fin = debutJour(n) + JOUR - (7 - i) * 7 * JOUR, deb = fin - 7 * JOUR;
    return { l: new Date(deb).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }), contacts: D.contacts.filter(c => c.cree >= deb && c.cree < fin).length, appels: D.appels.filter(a => a.quand >= deb && a.quand < fin).length, actions: D.evenements.filter(e => e.type !== 'creation' && !e.auto && !/\(automatique\)$/.test(e.texte || '') && e.quand >= deb && e.quand < fin).length }; });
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
    <section class="bloc"><h2>Entonnoir</h2><div class="liste">${ent.map((e, i) => `<div class="ligne"><div class="ligne__t" style="flex:1"><b>${e.l} <span class="tag">${e.v}</span></b>${barre(e.v, ent[0].v, i ? (ent[i - 1].v ? Math.round(100 * e.v / ent[i - 1].v) + ' % de l\'étape précédente' : 'étape précédente vide') : perdus + ' perdus au total')}</div></div>`).join('')}</div></section>
    <section class="bloc"><h2>Activité par semaine</h2><div class="liste">${semaines.map(s => `<div class="ligne"><div class="ligne__t" style="flex:1"><b class="mono" style="font-size:12px">sem. du ${s.l}</b>${barre(s.actions, maxS, s.actions + ' actions · ' + s.appels + ' appels · ' + s.contacts + ' nouveaux contacts')}</div></div>`).join('')}</div></section>
  </div>
  ${(() => { const ordre = rang; const ms = listeMetiers().map(m => { const cs = D.contacts.filter(c => metierDe(c) === m); return { m, n: cs.length, rep: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'nouveau')).length, rdv: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'rdv')).length, devis: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'devis')).length, signes: cs.filter(c => c.etape !== 'perdu' && rangC(c, c.etape) >= rangC(c, 'signe')).length }; }).filter(x => x.n);
    return `<section class="bloc" style="margin-top:16px;padding:0;overflow-x:auto"><h2 style="padding:18px 18px 0">Par corps de métier</h2><table class="table"><thead><tr><th>Métier</th><th>Contacts</th><th>Ont répondu</th><th>RDV</th><th>Devis</th><th>Signés</th><th>Taux de réponse</th></tr></thead><tbody>${ms.sort((a, b) => b.n - a.n).map(x => `<tr><td>${esc(x.m)}</td><td>${x.n}</td><td>${x.rep}</td><td>${x.rdv}</td><td>${x.devis}</td><td>${x.signes}</td><td>${Math.round(100 * x.rep / x.n)} %</td></tr>`).join('')}</tbody></table></section>`; })()}
  <section class="bloc" style="margin-top:16px;padding:0;overflow-x:auto"><h2 style="padding:18px 18px 0">Par source</h2><table class="table"><thead><tr><th>Source</th><th>Contacts</th><th>Ont répondu</th><th>RDV</th><th>Devis</th><th>Signés</th><th>Taux de réponse</th></tr></thead><tbody>
    ${sources.sort((a, b) => b.n - a.n).map(x => `<tr><td>${esc(x.s)}</td><td>${x.n}</td><td>${x.rep}</td><td>${x.rdv}</td><td>${x.devis}</td><td>${x.signes}</td><td>${x.n ? Math.round(100 * x.rep / x.n) + ' %' : '—'}</td></tr>`).join('')}</tbody></table></section>
  ${blocJournal()}`;
}
/* Journal de l'espace : tout ce qui a été fait, cherchable et exportable. */
function journalFiltre() {
  const q = sansAccents(FJ.q);
  return D.evenements.filter(e => { const c = contact(e.contact); if (!visibleEquipe(c)) return false; if (!q) return true; return sansAccents([e.texte, e.type, c ? nomContact(c) : ''].join(' ')).includes(q); })
    .sort((a, b) => b.quand - a.quand);
}
function blocJournal() {
  const l = journalFiltre(), vus = l.slice(0, FJ.limite);
  return `<section class="bloc" style="margin-top:16px"><h2>Journal de l'espace <button class="btn btn--petit" data-export-journal>Exporter le journal</button></h2>
    <p class="mono" style="font-size:11px;margin:0 0 10px">Tout ce qui a été fait, du plus récent au plus ancien. ${D.evenements.length} ligne${D.evenements.length > 1 ? 's' : ''} au total${FJ.q ? ' · ' + l.length + ' trouvée' + (l.length > 1 ? 's' : '') : ''}.</p>
    <input class="champ" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" style="width:100%;margin-bottom:10px" placeholder="Chercher dans le journal (nom, action…)" value="${esc(FJ.q)}" data-fj="q">
    <div class="liste">${vus.map(e => { const c = contact(e.contact);
      return `<div class="ligne"><div class="ligne__t" style="flex:1"><b>${esc(e.texte || e.type)}</b><small>${c ? `<a href="#/contact/${c.id}">${esc(nomContact(c))}</a> · ` : e.contact ? 'contact supprimé · ' : ''}${fmtHeure(e.quand)}</small></div>${e.auto ? '<span class="tag">auto</span>' : ''}</div>`; }).join('') || '<p class="vide">Aucune ligne ne correspond.</p>'}</div>
    ${l.length > FJ.limite ? `<div class="actions" style="justify-content:center;margin-top:10px"><button class="btn btn--petit" data-journal-plus>Afficher ${Math.min(60, l.length - FJ.limite)} de plus (${l.length - FJ.limite} restantes)</button></div>` : ''}</section>`;
}
function exporterJournal() {
  /* Même garde qu'exporterCSV : une cellule qui commence par = + - @ est désamorcée, sinon Excel l'exécute. */
  const q = x => { let v = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const liste = journalFiltre();   /* on exporte ce que la recherche affiche, pas tout le journal */
  const lignes = liste.map(e => { const c = contact(e.contact);
    return [new Date(e.quand).toISOString(), c ? nomContact(c) : '', e.type || '', e.texte || '', e.auto ? 'automatique' : 'manuel'].map(q).join(';'); });
  telecharger(prefixeFichier() + '-journal.csv', '\ufeff' + [['Date', 'Contact', 'Type', 'Action', 'Origine'].map(q).join(';'), ...lignes].join('\n'), 'text/csv');
  toast(liste.length + ' ligne' + (liste.length > 1 ? 's' : '') + ' exportée' + (liste.length > 1 ? 's' : '') + (FJ.q ? ' (recherche en cours)' : ''));
}

/* ---------- fiche : actions rapides, rendez-vous, messages ---------- */
const INDICATIFS = { 'Maroc': '212', 'France': '33', 'Belgique': '32', 'Suisse': '41', 'Émirats arabes unis': '971', 'Émirats': '971', 'UAE': '971', 'Dubaï': '971', 'États-Unis': '1', 'Royaume-Uni': '44', 'UK': '44', 'Liban': '961',
  'Espagne': '34', 'Portugal': '351', 'Allemagne': '49', 'Pays-Bas': '31', 'Canada': '1', 'Algérie': '213', 'Tunisie': '216', 'Arabie saoudite': '966', 'Qatar': '974' };
/* Pays où le 0 national tombe une fois l'indicatif écrit (+33 06 … s'écrit 33 6 … pour WhatsApp). */
const ZERO_NATIONAL = ['212', '33', '32', '41', '971', '44', '961', '49', '31', '213', '216', '966'];
const sansAccents = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const paysPropre = p => { const k = Object.keys(INDICATIFS).find(x => sansAccents(x) === sansAccents(p)); return k && !['UAE', 'UK', 'Dubaï', 'Émirats'].includes(k) ? k : String(p || '').trim(); };
const indicatif = c => { const k = Object.keys(INDICATIFS).find(x => sansAccents(x) === sansAccents(paysDe(c))); return k ? INDICATIFS[k] : ''; };
function numeroWhatsApp(c) {
  const n = String(c.telephone || '').split(SEP_TEL)[0].replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  if (!n) return '';
  const ind = indicatif(c);
  let intl;
  if (n.startsWith('+')) intl = n.slice(1).replace(/\+/g, '');
  else if (n.startsWith('00')) intl = n.slice(2);
  else if (n.startsWith('0')) { if (!ind) return ''; intl = ind + n.replace(/^0+/, ''); }   /* numéro local sans pays connu : pas de lien WhatsApp faux */
  /* Ni 0 ni indicatif (« 6 00 00 00 32 », « (305) 555-0132 ») : on ajoute l'indicatif du pays, sauf si le
     numéro le porte déjà (« 33 6 12 34 56 78 »). Pays inconnu : pas de lien plutôt qu'un lien vers un inconnu. */
  else if (ind && !(n.startsWith(ind) && n.length >= ind.length + 8)) intl = ind + n;
  else if (ind || n.length >= 11) intl = n;
  else return '';
  const z = ZERO_NATIONAL.find(k => intl.startsWith(k + '0'));
  if (z) intl = z + intl.slice(z.length + 1);
  return intl.length >= 8 && intl.length <= 15 ? intl : '';
}
function lienInstagram(c) { const h = String(c.instagram || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').split(/[/?\s]/)[0]; return /^[A-Za-z0-9._]{2,30}$/.test(h) ? 'https://www.instagram.com/' + h + '/' : ''; }
function actionsRapides(c) {
  if (estExclu(c)) return `<span class="tag tag--alerte">${esc(raisonExclusion(c))}</span> <button class="btn btn--petit" data-noter-appel="${c.id}">Noter un appel</button>`;
  const tel = String(c.telephone || '').split(SEP_TEL)[0].trim(), wa = numeroWhatsApp(c), ig = lienInstagram(c);
  return [tel ? `<a class="btn btn--petit" href="tel:${esc(tel.replace(/\s/g, ''))}">☎ Appeler</a>` : '',
    wa ? `<a class="btn btn--petit" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : '',
    c.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email) ? `<a class="btn btn--petit" href="mailto:${esc(c.email)}">✉ E-mail</a>` : '',
    ig ? `<a class="btn btn--petit" href="${esc(ig)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : '',
    `<button class="btn btn--petit" data-message="${c.id}">✎ Message type</button>`,
    `<button class="btn btn--petit" data-noter-appel="${c.id}">Noter un appel</button>`].join('');
}
const lieux = () => { const m = modeleActuel(); return (m && m.lieux) || ['En boutique', 'Visio', 'Téléphone', 'Chez le client', 'Autre']; };
function blocRdv(c) {
  const r = c.rdv || {};
  const aVenir = r.quand && new Date(r.quand).getTime() >= Date.now() - 2 * 36e5;
  return `<section class="bloc"><h2>Rendez-vous ${aVenir ? `<span class="tag tag--lime">${new Date(r.quand).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>` : ''}</h2>
    <div class="champs champs--2" style="margin-top:8px"><label><span class="mono">Date et heure</span><input class="champ" type="datetime-local" value="${esc(r.quand || '')}" data-rdv="quand"></label>
    <label><span class="mono">Où</span><select class="champ" data-rdv="lieu">${lieux().map(l => `<option ${r.lieu === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="champs"><label><span class="mono">Objet</span><input class="champ" value="${esc(r.objet || '')}" data-rdv="objet" placeholder="Ex. présenter la maquette"></label></div>
    ${r.quand ? '<div class="actions" style="margin-top:10px"><button class="btn btn--petit" data-rdv-fait>Rendez-vous tenu</button><button class="btn btn--petit" data-rdv-absent>Pas venu</button><button class="btn btn--petit" data-rdv-annule>Annuler le rendez-vous</button></div>' : ''}</section>`;
}
function brancherRdv(c) {
  /* La date se valide à la sortie du champ (ou Entrée), pas à chaque frappe : Chrome déclenche « change »
     dès que la saisie au clavier forme une date valide (« 01/12 14:03 » en tapant « 15/12 14:30 »). */
  const valider = el => {
    if (el.dataset.rdv === 'quand' && el.value.trim() === String((c.rdv || {}).quand || '')) return;
    if (el.dataset.rdv === 'quand' && el.value && !/^20\d\d-/.test(el.value)) { toast('Date du rendez-vous invalide : vérifie l’année'); return; }
    /* Date effacée à la main : pas de rendez-vous sans date en mémoire. Il est retiré, le journal le dit, « Annuler » le rend. */
    if (el.dataset.rdv === 'quand' && !el.value.trim()) {
      const ancien = c.rdv, t0 = new Date(ancien.quand), quand0 = isNaN(t0) ? String(ancien.quand) : t0.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      journal(c.id, 'note', 'Rendez-vous retiré (date effacée) : ' + quand0 + (ancien.lieu ? ' · ' + ancien.lieu : '') + (ancien.objet ? ' · ' + ancien.objet : ''));
      delete c.rdv; c.maj = Date.now(); sauver(); route();
      toastAction('Date effacée : rendez-vous retiré', 'Annuler', () => { if (c.rdv && c.rdv.quand) return; c.rdv = ancien; journal(c.id, 'note', 'Rendez-vous remis : ' + quand0); c.maj = Date.now(); sauver(); route(); });
      return;
    }
    const dejaDate = String((c.rdv || {}).quand || '');
    c.rdv = { ...(c.rdv || { lieu: lieux()[0] }), [el.dataset.rdv]: el.value.trim() };
    if (el.dataset.rdv === 'quand' && el.value) {
      const quandTxt = new Date(el.value).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' · ' + (c.rdv.lieu || '');
      /* Rendez-vous déjà daté puis corrigé (14 h → 15 h) : c'est le même rendez-vous, déplacé.
         Les rappels déjà marqués repartent de zéro, mais aucune règle « rendez-vous fixé » ne se redéclenche. */
      if (dejaDate) { journal(c.id, 'note', 'Rendez-vous déplacé : ' + quandTxt); delete c.rdv.rappelsFaits; if (c.rdv.presence !== undefined) c.rdv.presence = ''; }
      else {
        journal(c.id, 'note', 'Rendez-vous fixé : ' + quandTxt);
        const o = k => rangC(c, k);
        if (o(c.etape) < o('rdv')) changerEtape(c, 'rdv', true);
        CRM.emit('rdv', { c, type: 'fixe' });
      }
    }
    c.maj = Date.now(); sauver(); route();
    /* Rendez-vous dans le passé, ou à la même minute qu'un autre : enregistré, mais on prévient. */
    if (el.dataset.rdv === 'quand' && el.value) { const t = new Date(el.value).getTime(), autre = D.contacts.find(x => x !== c && x.rdv && String(x.rdv.quand || '').slice(0, 16) === el.value.slice(0, 16));
      const av = [t < Date.now() ? 'ce rendez-vous est dans le passé' : '', autre ? nomContact(autre) + ' a déjà un rendez-vous à la même heure' : ''].filter(Boolean);
      if (av.length) toast('Attention : ' + av.join(' · ')); }
  };
  document.querySelectorAll('[data-rdv]').forEach(el => {
    if (el.dataset.rdv !== 'quand') { el.addEventListener('change', () => valider(el)); return; }
    /* Choix au calendrier : « change » arrive une fois, on enregistre après 700 ms sans autre changement.
       Saisie au clavier : chaque chiffre relance l'attente, seule la date finale compte. */
    /* Tant que le champ a le focus, on n'enregistre pas (une date intermédiaire, « 01/12 14:03 », serait
       enregistrée et le champ redessiné sous les doigts) : sortie du champ ou Entrée. Une pause dans la frappe
       n'enregistre rien et ne redessine rien. */
    let attente = null;
    const plusTard = ms => { clearTimeout(attente); attente = setTimeout(() => { attente = null; valider(el); }, ms); };
    el.addEventListener('change', () => { if (document.activeElement === el) { clearTimeout(attente); attente = null; return; } plusTard(700); });
    el.addEventListener('blur', () => { clearTimeout(attente); attente = null; valider(el); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } else { clearTimeout(attente); attente = null; } });
  });
  const f = $('[data-rdv-fait]'); if (f) f.addEventListener('click', () => { journal(c.id, 'note', 'Rendez-vous tenu' + (c.rdv.objet ? ' : ' + c.rdv.objet : '')); const o = k => rangC(c, k); if (o(c.etape) < o('appel')) changerEtape(c, 'appel', true); delete c.rdv; c.maj = Date.now();
    /* Les règles passent AVANT le rendu : la fiche montre tout de suite leurs tâches et leurs tags. */
    CRM.emit('rdv', { c, type: 'tenu' }); sauver(); route(); toast('Rendez-vous noté comme tenu'); });
  const ab = $('[data-rdv-absent]'); if (ab) ab.addEventListener('click', () => { journal(c.id, 'note', 'Rendez-vous manqué : le client n’est pas venu'); const quandRdv = String((c.rdv || {}).quand || ''); delete c.rdv; if (!estExclu(c)) tacheAuto(c, 'absent', 'Relancer ' + nomContact(c) + ' : rendez-vous manqué', debutJour(Date.now()) + JOUR + 10 * 36e5, quandRdv); c.maj = Date.now();
    /* Une règle « pas venu » peut remplacer la relance fixe : elle passe avant le rendu, sinon la fiche
       montrerait comme ouverte une tâche déjà fermée (et la cocher la rouvrirait). */
    CRM.emit('rdv', { c, type: 'manque' }); sauver(); route(); toast('Rendez-vous manqué noté · relance demain'); });
  const a = $('[data-rdv-annule]'); if (a) a.addEventListener('click', () => { if (!confirm('Annuler ce rendez-vous ? La date, le lieu et l’objet seront effacés.')) return;
    const ancien = c.rdv, t0 = ancien && ancien.quand ? new Date(ancien.quand) : null;
    journal(c.id, 'note', 'Rendez-vous annulé' + (t0 && !isNaN(t0) ? ' : ' + t0.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + (ancien.lieu ? ' · ' + ancien.lieu : '') : '') + (ancien && ancien.objet ? ' · ' + ancien.objet : ''));
    delete c.rdv; c.maj = Date.now(); sauver(); route();
    toastAction('Rendez-vous annulé', 'Annuler', () => { if (c.rdv) return; c.rdv = ancien; journal(c.id, 'note', 'Annulation du rendez-vous défaite'); c.maj = Date.now(); sauver(); route(); }); });
}
function remplirModele(texte, c) {
  const p = c.projet || {};
  const personne = c.nom && sansAccents(c.nom) !== sansAccents(c.entreprise) ? c.nom : '';
  const longue = (t, en) => t ? new Date(t).toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const v = { prenom: personne.split(' ')[0], nom: personne, entreprise: c.entreprise || '', ville: c.villeCourte || c.ville || '', pays: paysDe(c), lien_maquette: p.lienMaquette || '', numero_devis: p.devisNum || '', montant: fmtMontant(c.valeur, c.devise),
    point: c.pointCle || '', expire_le: longue(p.devisEnvoi && finDevis(p)), expire_le_en: longue(p.devisEnvoi && finDevis(p), true), mise_en_ligne: longue(p.miseEnLigne && enMs(p.miseEnLigne)),
    lien_avis: (D.reglages && D.reglages.lienAvis) || '', etape: (x => window.WKI18N && WKI18N.exact ? WKI18N.exact(x) : x)(((etapesDe(D.reglages || {}).toutes || []).find(e => e[0] === c.etape) || [c.etape, ''])[1]), creneau_matin: '', creneau_apres_midi: '', prochaine_etape: '', date_suite: '' };
  /* {prénom}, { entreprise }, {Lien maquette} : accents, majuscules, espaces autour ou dedans ne comptent pas.
     Une accolade qui n'est pas une variable connue (texte libre avec espaces) reste telle quelle. */
  return String(texte).replace(/\{\s*([^{}\n]{1,40}?)\s*\}/g, (m, brut) => { const k = sansAccents(brut).replace(/[\s-]+/g, '_');
    /* Marqueur dans la langue de l'interface : « [à compléter : x] » ou « [to fill in: x] ». Les deux bloquent l'envoi. */
    const trou = x => (window.WKI18N && WKI18N.langue === 'en' ? '[to fill in: ' : '[à compléter : ') + x + ']';
    if (!Object.prototype.hasOwnProperty.call(v, k)) return /^\w+$/.test(brut) ? trou(brut) : m;
    return String(v[k]).trim() ? v[k] : trou(k); });
}
function modaleMessage(id) {
  const c = contact(id), ms = D.modeles || [];
  if (estExclu(c)) { toast(raisonExclusion(c) + ' : aucun message'); return; }
  if (!ms.length) { $('#modale').innerHTML = `<h2>Messages types</h2><p class="vide" style="padding:0 0 12px">Aucun modèle pour l'instant. Crée tes messages types dans Réglages (relance de devis, confirmation de commande, prise de rendez-vous…). Ils se remplissent tout seuls avec le nom du client.</p><div class="actions"><button class="btn" data-fermer>Fermer</button><a class="btn btn--lime" href="#/reglages" data-fermer>Aller aux réglages</a></div>`; $('#voile').hidden = false; $('#modale [data-fermer]').focus(); return; }
  $('#modale').innerHTML = `<h2>Message type · ${esc(nomContact(c))}</h2><div class="champs">
    <label><span class="mono">Modèle</span><select class="champ" data-msg-modele>${ms.map((m, i) => `<option value="${i}">${esc(m.titre)}</option>`).join('')}</select></label>
    <label><span class="mono">Message (tu peux le retoucher)</span><textarea class="champ" data-msg-texte style="min-height:170px">${esc(remplirModele(ms[0].texte, c))}</textarea></label></div>
    <p class="vide" style="padding:6px 0 10px">Rien ne part sans ton clic : relis le message, puis choisis comment l'envoyer.</p>
    <div class="actions"><button class="btn" data-fermer>Fermer</button><button class="btn" data-msg-copier="${c.id}">Copier</button>${numeroWhatsApp(c) ? `<button class="btn" data-msg-wa="${c.id}">Ouvrir WhatsApp</button>` : ''}${c.email ? `<button class="btn btn--lime" data-msg-mail="${c.id}">Ouvrir l'e-mail</button>` : ''}</div>`;
  $('#voile').hidden = false; $('[data-msg-modele]').focus();
  $('[data-msg-modele]').addEventListener('change', e => { $('[data-msg-texte]').value = remplirModele(ms[+e.target.value].texte, c); });
}
function noterMessage(c, canal) { const m = (D.modeles || [])[+$('[data-msg-modele]').value]; journal(c.id, 'message', 'Message « ' + (m ? m.titre : '') + ' » préparé (' + canal + ')'); CRM.emit('message', { c, canal, modele: m ? m.titre : '' }); c.maj = Date.now(); sauver(); }

/* ---------- recherche globale (⌘K) ---------- */
function modaleRecherche() {
  $('#modale').innerHTML = `<div class="recherche"><input class="champ" data-rech type="text" inputmode="search" enterkeyhint="search" placeholder="Rechercher un contact, une entreprise, un téléphone, un tag…" autocomplete="off"><div class="liste" data-rech-res></div><p class="mono" style="margin-top:8px">↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer</p></div>`;
  $('#voile').hidden = false; const i = $('[data-rech]'); i.focus(); let pos = 0, res = [];
  const maj = () => { const q = i.value.trim().toLowerCase(), mots = motsRecherche(q);
    const qd = q.replace(/\D/g, '');
    res = q ? D.contacts.filter(c => trouveMots([c.entreprise, c.nom, c.email, c.telephone, c.instagram, c.ville, c.pays, c.metier, c.notes, (c.tags || []).join(' '), Object.values(c.perso || {}).map(texteValPerso).join(' ')].join(' '), mots) || (qd.length >= 4 && String(c.telephone || '').replace(/\D/g, '').includes(qd))).sort((a, b) => (b.cle - a.cle) || (b.maj - a.maj)).slice(0, 12) : [];
    pos = Math.min(pos, Math.max(0, res.length - 1));
    $('[data-rech-res]').innerHTML = res.map((c, k) => `<div class="ligne cliquable ${k === pos ? 'choisi' : ''}" data-ouvrir="${c.id}" style="cursor:pointer"><div class="ligne__t"><b>${c.cle ? '★ ' : ''}${esc(nomContact(c))}</b><small>${esc(c.nom || '')} · ${esc(paysDe(c))} · ${esc(metierDe(c))}</small></div><span class="tag tag--etape">${nomEtape(c.etape)}</span></div>`).join('') || (q ? '<p class="vide">Aucun résultat.</p>' : ''); };
  i.addEventListener('input', () => { pos = 0; maj(); });
  i.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { pos = Math.min(pos + 1, res.length - 1); maj(); e.preventDefault(); } else if (e.key === 'ArrowUp') { pos = Math.max(pos - 1, 0); maj(); e.preventDefault(); } else if (e.key === 'Enter' && res[pos]) { e.preventDefault(); e.stopPropagation(); $('#voile').hidden = true; location.hash = '#/contact/' + res[pos].id; } });
}

/* ---------- agenda ---------- */
const FAG = { decalage: 0 };
function vAgenda() {
  const lundi = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + FAG.decalage * 7); return d.getTime(); })();
  /* Jours de calendrier, pas des tranches de 24 h : la semaine du changement d'heure a un jour de 23 ou 25 h. */
  const jourSuivant = j => { const d = new Date(j); d.setDate(d.getDate() + 1); return d.getTime(); };
  const jours = [...Array(7)].map((_, i) => { const d = new Date(lundi); d.setDate(d.getDate() + i); return d.getTime(); });
  const rdvs = D.contacts.filter(c => c.rdv && c.rdv.quand).map(c => ({ c, t: new Date(c.rdv.quand).getTime() }));
  const auj = debutJour(Date.now());
  return `<div class="tete"><div><h1>Agenda</h1><p>Rendez-vous et tâches de la semaine du ${new Date(lundi).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.</p></div>
    <div class="actions"><button class="btn" data-sem="-1">← Semaine précédente</button><button class="btn" data-sem="0">Cette semaine</button><button class="btn" data-sem="1">Semaine suivante →</button></div></div>
  <section class="bloc" style="margin-bottom:12px"><div class="saisie" style="flex-direction:row;flex-wrap:wrap">
    <input class="champ" style="flex:2;min-width:200px" placeholder="Nouvelle tâche : que faut-il faire ?" data-nt="titre">
    <input class="champ" style="flex:1;min-width:180px" list="liste-contacts-ag" placeholder="Client (facultatif)" data-nt="contact"><datalist id="liste-contacts-ag">${optionsContacts()}</datalist>
    <input class="champ" type="date" value="${versIso(Date.now())}" data-nt="date"><button class="btn btn--lime" data-nt-ok>Ajouter</button></div></section>
  ${(() => { const retard = FAG.decalage === 0 ? D.taches.filter(x => !x.fait && x.echeance < lundi).sort((a, b) => a.echeance - b.echeance) : [];
    return retard.length ? `<section class="bloc agenda-retard" style="margin-bottom:12px"><h2>En retard <span class="tag tag--alerte">${retard.length}</span></h2><div class="agenda-retard__l">${retard.map(x => { const c = contact(x.contact); return `<div class="evt-tache"><button class="coche" data-coche="${x.id}" aria-label="Terminer"></button><span>${esc(x.titre)}<small>${fmtDate(x.echeance)}${c ? ` · <a href="#/contact/${c.id}">${esc(nomContact(c))}</a>` : ''}</small></span></div>`; }).join('')}</div></section>` : ''; })()}
  <div class="agenda">${jours.map(j => { const r = rdvs.filter(x => x.t >= j && x.t < jourSuivant(j)).sort((a, b) => a.t - b.t); const ts = D.taches.filter(x => !x.fait && x.echeance >= j && x.echeance < jourSuivant(j));
    return `<div class="jour ${j === auj ? 'jour--auj' : ''}"><div class="jour__t"><b>${new Date(j).toLocaleDateString('fr-FR', { weekday: 'long' })}</b><small>${new Date(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small><button class="jour__plus" data-ag-jour="${versIso(j)}" aria-label="Ajouter une tâche ce jour" title="Ajouter une tâche ce jour">+</button></div>
      ${r.map(x => `<a class="evt-rdv" href="#/contact/${x.c.id}"><b>${new Date(x.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${esc(nomContact(x.c))}</b><small>${esc(x.c.rdv.lieu || '')}${x.c.rdv.objet ? ' · ' + esc(x.c.rdv.objet) : ''}</small></a>`).join('')}
      ${ts.map(x => { const c = contact(x.contact); return `<div class="evt-tache"><button class="coche" data-coche="${x.id}" aria-label="Terminer : ${esc(x.titre)}"></button><span>${x.echeance < auj ? '<small class="retard">en retard</small>' : ''}${esc(x.titre)}${c ? `<small><a href="#/contact/${c.id}">${esc(nomContact(c))}</a></small>` : ''}</span></div>`; }).join('')}
      ${!r.length && !ts.length ? '<p class="vide">Rien de prévu</p>' : ''}</div>`; }).join('')}</div>
  <p class="vide" style="margin-top:10px">Pour fixer un rendez-vous : ouvre la fiche du client, bloc « Rendez-vous ».</p>`;
}

/* ---------- modèles et métiers (réglages) ---------- */
function modaleModele(i) {
  const m = i === '' || i == null ? { titre: '', texte: '' } : D.modeles[+i];
  $('#modale').innerHTML = `<h2>${i === '' || i == null ? 'Nouveau message type' : 'Modifier le message type'}</h2><div class="champs">
    <label><span class="mono">Titre</span><input class="champ" data-mod="titre" value="${esc(m.titre)}" placeholder="Ex. Relance du devis"></label>
    <label><span class="mono">Texte</span><textarea class="champ" data-mod="texte" style="min-height:170px" placeholder="Bonjour {prenom}, …">${esc(m.texte)}</textarea></label>
    <p class="mono" style="font-size:10.5px;text-transform:none">Variables : {prenom} {nom} {entreprise} {ville} {pays} {lien_maquette} {numero_devis} {montant} {point} {expire_le} {expire_le_en} {mise_en_ligne} {lien_avis}. À taper dans le message : {creneau_matin} {creneau_apres_midi} {prochaine_etape} {date_suite}. Accents et majuscules acceptés : {Prénom} vaut {prenom}.</p></div>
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
  const diff = (k, l) => { const a = (D[k] || []).length, b = Array.isArray(n[k]) ? n[k].length : 0; return l + ' : ' + a + ' → ' + b + (b < a ? ' (−' + (a - b) + ')' : ''); };
  const date = n.derniereSauvegarde ? new Date(n.derniereSauvegarde).toLocaleString('fr-FR') : 'inconnue';
  if (!confirm('Restaurer la sauvegarde du ' + date + ' ?\n\n' + [diff('contacts', 'Contacts'), diff('taches', 'Tâches'), diff('appels', 'Appels'), diff('evenements', 'Historique')].join('\n') + '\n\nTout ce qui a été fait depuis cette sauvegarde sera remplacé.' + (window.Compte ? '\nLa version actuelle reste dans l’historique automatique.' : ''))) return;
  D = nettoyer(n); D.derniereSauvegarde = Date.now(); migrerAppels(); sauver(); toast(D.contacts.length + ' contacts restaurés'); route();
}
const joursDepuisSauvegarde = () => D.derniereSauvegarde ? Math.floor((Date.now() - D.derniereSauvegarde) / JOUR) : null;

/* ---------- réglages ---------- */
/* Flèches ↑ ↓ des Réglages : une étape monte ou descend d'un cran dans le pipeline actif.
   « Devis signé » reste le repère fixe (rien ne le franchit, sinon des affaires deviendraient « signées ») et « Perdu » la dernière. */
const zoneEtape = (toutes, i) => { const iS = toutes.findIndex(x => x[0] === 'signe'), k = toutes[i][0]; return k === 'perdu' ? 3 : k === 'signe' ? 1 : i < iS ? 0 : 2; };
function flechesEtape(toutes, i) {
  const [k, n] = toutes[i];
  if (k === 'signe') return '<small class="mono" style="white-space:nowrap">place fixe</small>';
  if (k === 'perdu') return '';
  const z = zoneEtape(toutes, i), haut = i > 0 && zoneEtape(toutes, i - 1) === z, bas = i < toutes.length - 1 && zoneEtape(toutes, i + 1) === z;
  const off = ' disabled style="opacity:.35;cursor:default"';
  return `<span style="display:inline-flex;gap:4px"><button type="button" class="mini" data-rg-monter="${esc(k)}" aria-label="Monter l’étape « ${esc(n)} »"${haut ? '' : off}>↑</button><button type="button" class="mini" data-rg-descendre="${esc(k)}" aria-label="Descendre l’étape « ${esc(n)} »"${bas ? '' : off}>↓</button></span>`;
}
function blocPersonnalisation() {
  const r = D.reglages || {}, { toutes, cach } = etapesDe(r), m = modules(), perso = (confEtapes(r).perso || []), occupees = new Set(D.contacts.filter(c => pipelineDe(c) === pipelineActif()).map(c => c.etape));
  return `<section class="bloc" style="grid-column:1/-1"><h2>Personnalisation de ton CRM</h2>
    <div class="champs champs--2">
      <label><span class="mono">Nom de ton entreprise</span><input class="champ" data-rg="entreprise" value="${esc((r.identite || {}).entreprise || '')}" placeholder="Affiché dans le menu et l'onglet"></label>
      <label><span class="mono">Couleur de ta marque</span><div class="duo" style="grid-template-columns:auto 1fr"><input type="color" class="champ" data-rg-couleur value="${esc((r.identite || {}).couleur || '#c6f432')}" style="min-width:60px"><button class="btn btn--petit" data-rg-couleur-raz>Couleur d’origine</button></div></label>
      <label><span class="mono">Devise principale</span><select class="champ" data-rg-devise-defaut>${DEVISES.map(d => `<option ${d === deviseDefaut() ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label><span class="mono">Acompte par défaut (% du devis)</span><input class="champ" type="number" min="0" max="100" step="5" data-rg-acompte value="${pctAcompte()}"></label>
      <label><span class="mono">Reconnaître un doublon par</span><select class="champ" data-rg-doublon>${[['tous', 'E-mail, téléphone ou Instagram'], ['email', 'E-mail seulement'], ['tel', 'Téléphone seulement']].map(([k, l]) => `<option value="${k}" ${(r.doublonCle || 'tous') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label><span class="mono">Modèle de métier</span><div class="duo" style="grid-template-columns:1fr auto"><select class="champ" data-rg-modele>${Object.entries(MODELES_METIER).map(([k, x]) => `<option value="${k}" ${r.modele === k ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select><button class="btn btn--petit" data-rg-appliquer>Appliquer</button></div></label>
    </div>
    <p class="mono" style="margin:14px 0 6px">Pipelines — plusieurs parcours dans le même CRM (Ventes, Recrutement, SAV…). Chacun a ses propres étapes.</p>
    <div class="liste">${listePipelines(r).map(([i, nm]) => `<div class="ligne"><div class="ligne__t" style="flex:1"><input class="champ" data-pl-nom="${esc(i || 'defaut')}" value="${esc(nm)}" aria-label="Nom du pipeline"></div><small class="mono">${D.contacts.filter(c => pipelineDe(c) === i).length} contact${D.contacts.filter(c => pipelineDe(c) === i).length > 1 ? 's' : ''}</small>${i ? `<button class="mini" data-pl-suppr="${esc(i)}" aria-label="Supprimer le pipeline ${esc(nm)}">×</button>` : '<small class="mono">pipeline d’origine</small>'}</div>`).join('')}</div>
    <div class="saisie" style="flex-direction:row;flex-wrap:wrap;margin-top:8px"><input class="champ" style="flex:1;min-width:160px" placeholder="Nouveau pipeline (ex. Recrutement)" data-pl-nouveau><button class="btn btn--petit btn--lime" data-pl-ajout ${pipelinesEnr(r).length >= MAX_PIPELINES - 1 ? 'disabled' : ''}>Ajouter</button></div>
    <p class="mono" style="margin:14px 0 6px">Étapes ${plusieursPipelines() ? 'de « ' + esc(nomPipeline(pipelineActif())) + ' »' : 'du pipeline'} (renomme, masque, ajoute)${plusieursPipelines() ? ' — choisis le pipeline à régler :' : ''}</p>
    ${plusieursPipelines() ? `<div class="filtres" style="margin-bottom:8px"><select class="champ" data-pl-actif aria-label="Pipeline à régler">${listePipelines(r).map(([i, nm]) => `<option value="${esc(i)}" ${pipelineActif() === i ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select></div>` : ''}
    <div class="liste">${toutes.map(([k, n], i) => `<div class="ligne"><div class="ligne__t" style="flex:1"><input class="champ" data-rg-etape="${esc(k)}" value="${esc(nomEtapeAffiche(n))}" aria-label="Nom de l'étape"></div>${flechesEtape(toutes, i)}${k === 'perdu' ? '<small class="mono">toujours visible</small>' : k.startsWith('p-') ? `<button class="mini" data-rg-suppr-etape="${esc(k)}" aria-label="Supprimer l'étape">×</button>` : `<label class="mono" style="white-space:nowrap"><input type="checkbox" data-rg-cacher="${esc(k)}" ${cach.has(k) ? 'checked' : ''}> masquer</label>${cach.has(k) && occupees.has(k) ? '<small class="mono" style="white-space:nowrap">encore affichée : des contacts y sont</small>' : ''}`}</div>`).join('')}</div>
    <div class="saisie" style="flex-direction:row;flex-wrap:wrap;margin-top:8px"><input class="champ" style="flex:1;min-width:160px" placeholder="Nouvelle étape" data-rg-nouvelle><select class="champ" data-rg-apres>${toutes.filter(([k]) => k !== 'perdu').map(([k, n]) => `<option value="${esc(k)}">après « ${esc(n)} »</option>`).join('')}</select><button class="btn btn--petit btn--lime" data-rg-ajout-etape ${perso.length >= 10 ? 'disabled' : ''}>Ajouter</button></div>
    <p class="mono" style="margin:14px 0 6px">Champs de la fiche (ajoute ce que ton métier demande : taille de doigt, mutuelle, budget maximum…)</p>
    <div class="liste">${(r.champs || []).map(f => `<div class="ligne"><div class="ligne__t" style="flex:1;display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      <input class="champ" style="flex:1;min-width:130px" data-rg-champ-nom="${esc(f.cle)}" value="${esc(f.nom)}" aria-label="Nom du champ">
      <select class="champ" style="width:130px" data-rg-champ-type="${esc(f.cle)}" aria-label="Type du champ">${TYPES_CHAMP.map(([k, l]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${f.type === 'liste' ? `<input class="champ" style="flex:1;min-width:150px" data-rg-champ-options="${esc(f.cle)}" value="${esc((f.options || []).join(', '))}" placeholder="choix séparés par des virgules" aria-label="Choix de la liste">` : ''}
      </div><button class="mini" data-rg-champ-suppr="${esc(f.cle)}" aria-label="Supprimer le champ">×</button></div>`).join('') || '<p class="vide">Aucun champ ajouté. La fiche garde les champs d’origine.</p>'}</div>
    <div class="saisie" style="flex-direction:row;flex-wrap:wrap;margin-top:8px"><input class="champ" style="flex:1;min-width:160px" placeholder="Nouveau champ (ex. Budget maximum)" data-rg-champ-nouveau><select class="champ" style="width:130px" data-rg-champ-nouveau-type aria-label="Type du nouveau champ">${TYPES_CHAMP.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="btn btn--petit btn--lime" data-rg-champ-ajout ${(r.champs || []).length >= MAX_CHAMPS ? 'disabled' : ''}>Ajouter</button></div>
    <div class="grille2" style="margin-top:14px">
      <label><span class="mono">Sources (une par ligne)</span><textarea class="champ" style="min-height:120px" data-rg-sources>${esc(SOURCES.join('\n'))}</textarea></label>
      <div><p class="mono" style="margin:0 0 6px">Devises proposées</p><div class="drapeaux">${['MAD', 'EUR', 'USD', 'AED', 'GBP', 'SAR', 'QAR', 'CHF', 'CAD', 'XOF', 'TND', 'DZD'].map(d => `<label><input type="checkbox" data-rg-devise="${d}" ${DEVISES.includes(d) ? 'checked' : ''}> ${d}</label>`).join('')}</div>
        <p class="mono" style="margin:12px 0 6px">Modules</p><div class="drapeaux"><label><input type="checkbox" data-rg-module="prospection" ${m.prospection ? 'checked' : ''}> Prospection (page À contacter)</label><label><input type="checkbox" data-rg-module="appels" ${m.appels ? 'checked' : ''}> Journal des appels</label><label><input type="checkbox" data-rg-module="suiviProjet" ${m.suiviProjet ? 'checked' : ''}> Suivi de projet (maquette, retouches, hébergement)</label></div></div>
    </div></section>`;
}
function majReglages(f) { D.reglages = nettoyerReglages(D.reglages || {}) || {}; f(D.reglages); D.reglages = nettoyerReglages(D.reglages); sauver(); routeApresFocus(); toast('Réglage enregistré'); }
/* Rendu après une modification de champ : on attend que le focus ait rejoint le champ suivant (Tab),
   sinon le nouveau rendu le jette sur la page et la frappe suivante déclenche les raccourcis (« n »). */
function routeApresFocus() { clearTimeout(routeApresFocus.t); routeApresFocus.t = setTimeout(route, 0); }
vReglages.apres = () => {
  const etp = r => confEtapesEcrire(r);
  document.querySelectorAll('[data-rg-etape]').forEach(el => el.addEventListener('change', () => { const k = el.dataset.rgEtape, v = el.value.trim(), { toutes } = etapesDe(D.reglages || {}), ici = toutes.find(x => x[0] === k), base = ETAPES_BASE.find(x => x[0] === k);
    /* Nom vidé : une étape ajoutée garde le sien (on le dit), une étape d'origine reprend son nom d'origine. Nom déjà pris : refusé. */
    if (!v && k.startsWith('p-')) { el.value = ici ? nomEtapeAffiche(ici[1]) : ''; toast('Une étape a besoin d’un nom : rien n’a changé'); return; }
    /* En anglais, le champ montre le nom livré traduit : le laisser tel quel ne renomme rien, et taper le nom
       d'origine traduit revient au nom d'origine (rien d'anglais n'est enregistré à sa place). */
    if (ici && v === nomEtapeAffiche(ici[1])) { el.value = v; return; }
    const vBase = base && v && v !== base[1] && v === nomEtapeAffiche(base[1]) ? '' : v;
    const nomFinal = vBase || (base ? base[1] : '');
    if (toutes.some(x => x[0] !== k && (sansAccents(x[1]) === sansAccents(nomFinal) || sansAccents(nomEtapeAffiche(x[1])) === sansAccents(nomEtapeAffiche(nomFinal))))) { el.value = ici ? nomEtapeAffiche(ici[1]) : ''; toast('« ' + nomEtapeAffiche(nomFinal) + ' » est déjà le nom d’une autre étape : choisis-en un autre'); return; }
    if (ici && ici[1] === nomFinal) { el.value = nomEtapeAffiche(nomFinal); return; }
    majReglages(r => { if (k.startsWith('p-')) { const x = etp(r).perso.find(y => y.cle === k); if (x) x.nom = vBase; } else if (vBase) etp(r).noms[k] = vBase; else delete etp(r).noms[k]; });
    toast(vBase ? 'Étape renommée : ' + nomFinal : 'Nom d’origine remis : ' + nomEtapeAffiche(nomFinal)); }));
  document.querySelectorAll('[data-rg-cacher]').forEach(el => el.addEventListener('change', () => { const k0 = el.dataset.rgCacher, n0 = D.contacts.filter(c => c.etape === k0 && pipelineDe(c) === pipelineActif()).length;
    majReglages(r => { const k = el.dataset.rgCacher, e = etp(r), c = new Set(e.cachees || []); el.checked ? c.add(k) : c.delete(k); e.cachees = [...c]; });
    /* Étape occupée : masquée, mais affichée tant que des contacts y sont (sinon ils deviendraient invisibles). */
    toast(el.checked && n0 ? 'Étape masquée, mais encore affichée : ' + n0 + ' contact' + (n0 > 1 ? 's y sont' : ' y est') + '. Elle disparaîtra quand elle sera vide.' : el.checked ? 'Étape masquée' : 'Étape de nouveau affichée'); }));
  document.querySelectorAll('[data-rg-suppr-etape]').forEach(el => el.addEventListener('click', () => { const k = el.dataset.rgSupprEtape, pa = pipelineActif(), n = D.contacts.filter(c => c.etape === k && pipelineDe(c) === pa).length;
    const { toutes } = etapesDe(D.reglages), i = toutes.findIndex(x => x[0] === k), prec = i > 0 ? toutes[i - 1][0] : 'nouveau';
    /* Règles d'automatisation actives qui visent cette étape : automatisations.js les éteint (« à revoir ») dès qu'elle disparaît. */
    const regles = (D.automatisations || []).filter(x => x && x.active && (['vers', 'depuis', 'etape'].some(p => (x.declencheur || {})[p] === k) || (x.conditions || []).some(y => y && y.champ === 'etape' && y.valeur === k) || (x.actions || []).some(y => y && y.type === 'etape' && y.etape === k)));
    const txtR = regles.length ? (regles.length > 1 ? regles.length + ' règles d’automatisation visent' : 'La règle d’automatisation « ' + (regles[0].nom || 'sans nom') + ' » vise') + ' cette étape : ' + (regles.length > 1 ? 'elles seront éteintes' : 'elle sera éteinte') + ', à revoir dans Automatisations.\n' : '';
    if ((n || regles.length) && !confirm((n ? n + ' contact' + (n > 1 ? 's sont' : ' est') + ' à cette étape. ' + (n > 1 ? 'Ils passeront' : 'Il passera') + ' à l’étape précédente (« ' + nomEtapeBrut(prec) + ' »).\n' : '') + txtR + 'Supprimer l’étape « ' + nomEtapeBrut(k) + ' » ?')) return;
    /* Vers la vraie étape précédente (ajoutée ou non), avec sa ligne d'historique et ses automatismes. */
    D.contacts.filter(c => c.etape === k && pipelineDe(c) === pa).forEach(c => changerEtape(c, prec, true, true));
    majReglages(r => { const e = etp(r), sup = (e.perso || []).find(x => x.cle === k); e.perso = (e.perso || []).filter(x => x.cle !== k).map(x => x.apres === k ? { ...x, apres: (sup && sup.apres) || 'rdv' } : x); });
    toast('Étape supprimée' + (regles.length ? ' · ' + regles.length + ' règle' + (regles.length > 1 ? 's' : '') + ' d’automatisation éteinte' + (regles.length > 1 ? 's' : '') : '')); }));
  /* Réordonner : l'ordre complet du pipeline actif est enregistré dans SA configuration (`ordre`). */
  document.querySelectorAll('[data-rg-monter],[data-rg-descendre]').forEach(el => el.addEventListener('click', () => {
    const k = el.dataset.rgMonter || el.dataset.rgDescendre, sens = el.dataset.rgMonter ? -1 : 1;
    const { toutes } = etapesDe(D.reglages || {}), i = toutes.findIndex(x => x[0] === k), j = i + sens;
    if (i < 0 || j < 0 || j >= toutes.length || zoneEtape(toutes, i) !== zoneEtape(toutes, j)) return;
    const cles = toutes.map(x => x[0]); [cles[i], cles[j]] = [cles[j], cles[i]];
    majReglages(r => { etp(r).ordre = cles.filter(x => x !== 'perdu'); });
    toast('« ' + toutes[i][1] + ' » ' + (sens < 0 ? 'monte' : 'descend') + ' d’un cran');
    /* Après le nouveau rendu : le focus reste sur la flèche, ou passe sur l'autre si celle-ci est désormais désactivée. */
    setTimeout(() => { const q = s => document.querySelector('[data-rg-' + s + '="' + CSS.escape(k) + '"]'), b = q(sens < 0 ? 'monter' : 'descendre'), o = q(sens < 0 ? 'descendre' : 'monter');
      const cible = b && !b.disabled ? b : o; if (cible) cible.focus({ preventScroll: true }); }, 0);
  }));
  const aj = $('[data-rg-ajout-etape]'); if (aj) aj.addEventListener('click', () => { const nom = $('[data-rg-nouvelle]').value.trim(); if (!nom) { toast('Écris le nom de l’étape'); return; }
    if ((confEtapes(D.reglages || {}).perso || []).length >= 10) { toast('10 étapes ajoutées au plus dans ce pipeline'); return; }
    if (etapesDe(D.reglages || {}).toutes.some(x => sansAccents(x[1]) === sansAccents(nom))) { toast('« ' + nom + ' » est déjà le nom d’une autre étape : choisis-en un autre'); return; }
    majReglages(r => { const e = etp(r); e.perso = [...(e.perso || []), { cle: 'p-' + uid().slice(0, 8), nom, apres: $('[data-rg-apres]').value }]; }); toast('Étape ajoutée : ' + nom); });
  document.querySelectorAll('[data-pl-nom]').forEach(el => el.addEventListener('change', () => { const id = el.dataset.plNom, v = el.value.trim().slice(0, 40);
    if (!v) { toast('Le pipeline a besoin d’un nom'); el.value = nomPipeline(id === 'defaut' ? '' : id); return; }
    majReglages(r => { if (id === 'defaut') r.pipelineNom = v; else { const p = (r.pipelines || []).find(x => x.id === id); if (p) p.nom = v; } }); }));
  const pla = $('[data-pl-ajout]'); if (pla) pla.addEventListener('click', () => { const nom = $('[data-pl-nouveau]').value.trim();
    if (!nom) { toast('Écris le nom du pipeline'); return; }
    const neuf = 'pl-' + uid().slice(0, 8);
    majReglages(r => { if (!r.pipelineNom) r.pipelineNom = 'Ventes'; r.pipelines = [...(r.pipelines || []), { id: neuf, nom, etapes: { noms: {}, cachees: [], perso: [] } }]; r.pipelineActif = neuf; }); });
  document.querySelectorAll('[data-pl-suppr]').forEach(el => el.addEventListener('click', () => { const id = el.dataset.plSuppr, dans = D.contacts.filter(c => pipelineDe(c) === id);
    if (!confirm('Supprimer le pipeline « ' + nomPipeline(id) + ' » ?' + (dans.length ? '\nSes ' + dans.length + ' contact' + (dans.length > 1 ? 's repassent' : ' repasse') + ' dans « ' + nomPipeline('') + ' ». Aucun contact n’est supprimé.' : ''))) return;
    dans.forEach(c => changerPipeline(c, ''));
    majReglages(r => { r.pipelines = (r.pipelines || []).filter(x => x.id !== id); if (r.pipelineActif === id) delete r.pipelineActif; }); }));
  /* Deux champs du même nom (accents et majuscules ignorés) se confondraient dans la fiche, l'import et l'export : refusé. */
  const nomChampPris = (nom, sauf) => champsPerso().some(x => x.cle !== sauf && sansAccents(x.nom) === sansAccents(nom));
  document.querySelectorAll('[data-rg-champ-nom]').forEach(el => el.addEventListener('change', () => { const k = el.dataset.rgChampNom, f0 = champsPerso().find(x => x.cle === k), v = el.value.trim().slice(0, 40);
    if (!f0) return;
    if (!v) { toast('Le champ a besoin d’un nom'); el.value = f0.nom; return; }
    if (nomChampPris(v, k)) { toast('Un champ « ' + v + ' » existe déjà : choisis un autre nom'); el.value = f0.nom; return; }
    majReglages(r => { const f = (r.champs || []).find(x => x.cle === k); if (f) f.nom = v; }); }));
  document.querySelectorAll('[data-rg-champ-type]').forEach(el => el.addEventListener('change', () => { const k = el.dataset.rgChampType, f0 = champsPerso().find(x => x.cle === k), o = (f0 && f0.options) || [];
    if (f0 && f0.type === 'liste' && el.value !== 'liste' && o.length && !confirm('Passer « ' + f0.nom + ' » en « ' + ((TYPES_CHAMP.find(([t]) => t === el.value) || [])[1] || el.value) + ' » efface ses ' + o.length + ' choix (' + o.slice(0, 5).join(', ') + (o.length > 5 ? '…' : '') + ').\nLes valeurs déjà saisies dans les fiches sont gardées. Continuer ?')) { el.value = 'liste'; return; }
    majReglages(r => { const f = (r.champs || []).find(x => x.cle === k); if (f) { f.type = el.value; if (f.type !== 'liste') delete f.options; } }); }));
  document.querySelectorAll('[data-rg-champ-options]').forEach(el => el.addEventListener('change', () => majReglages(r => { const f = (r.champs || []).find(x => x.cle === el.dataset.rgChampOptions); if (f) f.options = el.value.split(',').map(x => x.trim()).filter(Boolean); })));
  document.querySelectorAll('[data-rg-champ-suppr]').forEach(el => el.addEventListener('click', () => { const k = el.dataset.rgChampSuppr, nb = D.contacts.filter(c => valPerso(c, k) !== undefined).length;
    if (!confirm('Retirer ce champ de la fiche ?' + (nb ? '\n' + nb + ' contact' + (nb > 1 ? 's ont' : ' a') + ' une valeur : elle est gardée dans les données mais ne sera plus affichée.' : ''))) return;
    majReglages(r => { r.champs = (r.champs || []).filter(x => x.cle !== k); }); }));
  const ajc = $('[data-rg-champ-ajout]'); if (ajc) ajc.addEventListener('click', () => { const nom = $('[data-rg-champ-nouveau]').value.trim(); if (!nom) { toast('Écris le nom du champ'); return; }
    if (nomChampPris(nom)) { toast('Un champ « ' + nom + ' » existe déjà'); return; }
    majReglages(r => { r.champs = [...(r.champs || []), { cle: 'f-' + uid().slice(0, 8), nom, type: $('[data-rg-champ-nouveau-type]').value }]; }); });
  const so = $('[data-rg-sources]'); if (so) so.addEventListener('change', () => majReglages(r => { r.sources = so.value.split('\n').map(x => x.trim()).filter(Boolean); if (!r.sources.length) delete r.sources; }));
  document.querySelectorAll('[data-rg-devise]').forEach(el => el.addEventListener('change', () => !el.checked && el.dataset.rgDevise === deviseDefaut() ? (el.checked = true, toast(el.dataset.rgDevise + ' est ta devise principale : choisis-en une autre dans « Devise principale » avant de la retirer')) : majReglages(r => { const l = new Set(DEVISES); el.checked ? l.add(el.dataset.rgDevise) : l.delete(el.dataset.rgDevise); if (!l.size) { toast('Garde au moins une devise'); l.add(el.dataset.rgDevise); } r.devises = [...l]; })));
  document.querySelectorAll('[data-rg-module]').forEach(el => el.addEventListener('change', () => majReglages(r => { r.modules = { ...modules(), [el.dataset.rgModule]: el.checked }; })));
  const co = $('[data-rg-couleur]'); if (co) co.addEventListener('change', () => { const v = co.value; if (contrasteSurNoir(v) < 4.5) { co.value = ((D.reglages || {}).identite || {}).couleur || '#c6f432'; toast('Couleur trop sombre pour être lisible sur le fond noir : choisis-en une plus claire'); return; } majReglages(r => { r.identite = { ...(r.identite || {}), couleur: v }; }); });
  const cr = $('[data-rg-couleur-raz]'); if (cr) cr.addEventListener('click', () => majReglages(r => { if (r.identite) delete r.identite.couleur; }));
  const dd = $('[data-rg-devise-defaut]'); if (dd) dd.addEventListener('change', () => majReglages(r => { r.devise = dd.value; }));
  const db = $('[data-rg-doublon]'); if (db) db.addEventListener('change', () => majReglages(r => { if (db.value === 'tous') delete r.doublonCle; else r.doublonCle = db.value; }));
  const ac = $('[data-rg-acompte]'); if (ac) ac.addEventListener('change', () => majReglages(r => { r.acompte = Math.min(100, Math.max(0, Number(ac.value) || 0)); }));
  const en = $('[data-rg="entreprise"]'); if (en) en.addEventListener('change', () => majReglages(r => { r.identite = { ...(r.identite || {}), entreprise: en.value.trim() }; }));
  const ap = $('[data-rg-appliquer]'); if (ap) ap.addEventListener('click', () => { const k = $('[data-rg-modele]').value; if (!confirm('Appliquer le modèle « ' + MODELES_METIER[k].nom + ' » ? Les noms d’étapes, les sources et les modules seront remplacés' + (MODELES_METIER[k].acompte != null ? ', l’acompte par défaut passera à ' + MODELES_METIER[k].acompte + ' %' : '') + ', tes champs sur mesure sont gardés (tes contacts ne changent pas).')) return; appliquerModeleMetier(k); D.reglages = nettoyerReglages(D.reglages); sauver(); route(); toast('Modèle appliqué'); });
};
function vReglages() {
  const js = joursDepuisSauvegarde();
  return `<div class="tete"><div><h1>Réglages</h1><p>${window.Compte ? 'Tes données sont enregistrées en ligne dans ton compte, avec un historique automatique. Tu peux aussi télécharger une sauvegarde.' : 'Les données restent dans ce navigateur, sur cet ordinateur. Pense à télécharger une sauvegarde chaque semaine.'}</p></div></div>
  <div class="grille2">
${blocPersonnalisation()}
    <section class="bloc"><h2>Messages types <button class="btn btn--petit btn--lime" data-mod-nouveau>+ Message type</button></h2>
      <p class="vide" style="padding:0 0 8px">Tes messages préparés (relance, confirmation, rendez-vous…). Dans une fiche client, « ✎ Message type » les remplit avec son nom et ouvre WhatsApp ou l'e-mail.</p>
      <div class="liste">${(D.modeles || []).map((m, k) => `<div class="ligne"><div class="ligne__t"><b>${esc(m.titre)}</b><small>${esc(m.texte.slice(0, 110))}${m.texte.length > 110 ? '…' : ''}</small></div><button class="btn btn--petit" data-mod-edit="${k}">Modifier</button><button class="mini" data-mod-suppr="${k}" aria-label="Supprimer">×</button></div>`).join('') || '<p class="vide">Aucun message type.</p>'}</div></section>
    <section class="bloc"><h2>Corps de métier</h2><p class="vide" style="padding:0 0 8px">Ceux d'origine sont fixes. Ceux que tu ajoutes peuvent être renommés ou supprimés.</p>
      <p class="vide" style="padding:0 0 8px">${METIERS_BASE.length - 1} corps de métier sont proposés au choix sur chaque fiche. Ici : ceux qui ont des contacts et ceux que tu as ajoutés.</p><div class="liste">${listeMetiers().filter(m => (D.metiers || []).includes(m) || D.contacts.some(c => metierDe(c) === m)).map(m => { const n = D.contacts.filter(c => metierDe(c) === m).length, perso = (D.metiers || []).includes(m);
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
    ${modules().prospection ? `<label><span class="mono">Métier</span><select class="champ" data-m="metier">${listeMetiers().map(m => `<option>${esc(m)}</option>`).join('')}</select></label>` : ''}
    <label><span class="mono">Source</span><select class="champ" data-m="source">${SOURCES.map(s => `<option>${esc(s)}</option>`).join('')}</select></label>
    <div class="duo" style="grid-template-columns:1fr 1fr"><label><span class="mono">Ville</span><input class="champ" data-m="ville"></label><label><span class="mono">Pays</span><input class="champ" data-m="pays"></label></div>
    <label><span class="mono">Étape de départ</span><select class="champ" data-m="etape">${ETAPES.filter(([k]) => k !== 'perdu').map(([k, l]) => `<option value="${k}" ${k === 'nouveau' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label><span class="mono">Instagram, e-mail ou téléphone</span><input class="champ" data-m="contact"></label>
    <label><span class="mono">Valeur estimée</span><div class="duo"><input class="champ" type="number" min="0" step="100" data-m="valeur"><select class="champ" data-m="devise">${DEVISES.map(d => `<option ${d === deviseDefaut() ? 'selected' : ''}>${d}</option>`).join('')}</select></div></label>
    ${champsPerso().map(f => champPersoHTML(null, f).replace(/data-perso=/g, 'data-m-perso=')).join('')}
    <label><span class="mono">Note (facultatif)</span><textarea class="champ" data-m="notes" style="min-height:60px"></textarea></label></div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-creer>Créer</button></div>`;
  $('#voile').hidden = false; $('[data-m="nom"]').focus();
}
function creerDepuisModale() {
  if (lectureSeule()) { $('#voile').hidden = true; toast('Rôle lecture seule : création désactivée'); return; }
  const v = k => $(`[data-m="${k}"]`).value.trim();
  if (!v('nom')) { toast('Le nom est obligatoire'); return; }
  const brut = v('contact'), c = { id: uid(), nom: v('nom'), entreprise: v('entreprise'), metier: modules().prospection ? v('metier') : '', source: v('source'), pays: paysPropre(v('pays')), ville: v('ville'), villeCourte: v('ville'), etape: v('etape') || 'nouveau', valeur: Math.max(0, Number(v('valeur')) || 0), devise: v('devise'), tags: [], email: '', telephone: '', instagram: '', notes: v('notes'), cree: Date.now(), maj: Date.now(), accord: false, desinscrit: false, alcool: false };
  /* Rangement : e-mail, téléphone (« (0522) 12-34-56 » compris), site, sinon Instagram ; ce qui ne ressemble à rien va dans la note. */
  if (brut.includes('@') && brut.includes('.') && !brut.startsWith('@') && !/instagram\.com/i.test(brut)) c.email = brut;
  else if (/^[+(\d][\d\s().\/-]{6,}$/.test(brut) && brut.replace(/\D/g, '').length >= 7) c.telephone = brut;
  else if (brut.startsWith('@') || /instagram\.com\//i.test(brut) || (/^[A-Za-z0-9._]{2,30}$/.test(brut) && !/\.[a-z]{2,}$/i.test(brut))) c.instagram = brut;
  else if (/^(https?:\/\/|www\.)|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(brut)) c.site = brut;
  else if (brut) c.notes = (c.notes ? c.notes + '\n' : '') + 'Contact : ' + brut;
  /* Champs sur mesure remplis dans la fenêtre : mêmes règles que dans la fiche. */
  const pp = {}; for (const el of document.querySelectorAll('#modale [data-m-perso]')) { const f = champsPerso().find(x => x.cle === el.dataset.mPerso); if (!f) continue;
    const brut = el.value, v = f.type === 'case' ? (brut === '' ? '' : brut === '1') : f.type === 'nombre' ? (brut.trim() === '' ? '' : Number(brut)) : brut.trim();
    if (f.type === 'nombre' && v !== '' && !Number.isFinite(v)) { toast(f.nom + ' : valeur non numérique'); el.focus(); return; }
    if (v !== '') pp[f.cle] = v; }
  if (Object.keys(pp).length) c.perso = pp;
  if (estDesinscrit(c)) { toast('Attention : ce contact figure dans les désinscrits'); c.desinscrit = true; }
  const kc = clesDoublon(c), dbl = kc.length && D.contacts.find(x => correspond(indexCles(clesDoublon(x)), kc));
  if (dbl && !confirm('Ce contact existe peut-être déjà : ' + nomContact(dbl) + '. Le créer quand même ?')) { $('#voile').hidden = true; location.hash = '#/contact/' + dbl.id; return; }
  D.contacts.push(c); journal(c.id, 'creation', 'Contact créé · source ' + c.source); if (c.etape !== 'nouveau') journal(c.id, 'etape', 'Étape de départ : ' + nomEtapeBrut(c.etape, pipelineDe(c))); CRM.emit('contact-cree', { c, origine: 'manuel' }); sauver();
  $('#voile').hidden = true; location.hash = '#/contact/' + c.id;
}
/* Une même personne s'écrit de plusieurs façons : @compte ou URL Instagram, e-mail en majuscules, téléphone avec ou sans indicatif.
   Téléphone : « tel:<numéro international> » quand l'indicatif est connu (+, 00, ou 0 + pays connu), sinon « tel9:<9 derniers chiffres> ».
   Un numéro sans pays reconnu est rapproché par ses 9 derniers chiffres (prudent) ; deux numéros internationaux différents ne se confondent jamais. */
const SEP_TEL = /;| ou |\/|,|:::/;
function normaliserCle(x, type, pays) {
  const s = String(x || '').trim().toLowerCase(); if (!s) return '';
  if (/^tel9?:\d{7,15}$/.test(s)) return s.startsWith('tel:') && s.length - 4 <= 9 ? 'tel9:' + s.slice(4) : s;   /* anciennes clés « tel: » à 9 chiffres */
  if (type === 'ig' || s.startsWith('@') || /instagram\.com\//.test(s)) { const h = s.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').split(/[/?\s]/)[0]; return h ? '@' + h : ''; }
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return s;
  const d = s.replace(/\(0\)/g, '').replace(/\D/g, '');
  if (type === 'tel' || (d.length >= 7 && /^[+\d\s().\-/]+$/.test(s))) {
    if (d.length < 7) return '';
    const plus = s.replace(/\(0\)/g, '').trim().startsWith('+');
    const full = plus ? d : d.startsWith('00') ? d.slice(2) : (d.startsWith('0') && pays && indicatif({ pays })) ? indicatif({ pays }) + d.slice(1) : '';
    return full && full.length >= 8 ? 'tel:' + full : 'tel9:' + d.slice(-9);
  }
  return '@' + s;
}
const clesContact = c => [normaliserCle(c.instagram, 'ig'), normaliserCle(c.email), ...String(c.telephone || '').split(SEP_TEL).map(t => normaliserCle(t, 'tel', c.pays))].filter(Boolean);
/* Doublons : clé choisie dans les réglages. Les désinscrits restent testés sur toutes les clés. */
const clesDoublon = c => { const m = (((typeof D !== 'undefined' && D && D.reglages) || {}).doublonCle) || 'tous';
  if (m === 'email') return [normaliserCle(c.email)].filter(Boolean);
  if (m === 'tel') return String(c.telephone || '').split(SEP_TEL).map(t => normaliserCle(t, 'tel', c.pays)).filter(Boolean);
  return clesContact(c); };
/* Index de clés : exact + 9 derniers chiffres (tous, et seulement ceux dont le pays est inconnu). */
function indexCles(cles, idx) {
  idx = idx || { exact: new Set(), neufTous: new Set(), neufInconnus: new Set() };
  cles.forEach(k => { idx.exact.add(k); const m = /^tel(9?):(\d+)$/.exec(k); if (m) { const n = m[2].slice(-9); idx.neufTous.add(n); if (m[1]) idx.neufInconnus.add(n); } });
  return idx;
}
function correspond(idx, cles) {
  return cles.some(k => { if (idx.exact.has(k)) return true; const m = /^tel(9?):(\d+)$/.exec(k); if (!m) return false; const n = m[2].slice(-9); return m[1] ? idx.neufTous.has(n) : idx.neufInconnus.has(n); });
}
let indexDesinscrits = { cle: null, idx: null };
function idxDesinscrits() { const cle = D.desinscrits.join('\n'); if (indexDesinscrits.cle !== cle) indexDesinscrits = { cle, idx: indexCles(D.desinscrits.map(x => normaliserCle(x)).filter(Boolean)) }; return indexDesinscrits.idx; }
/* Exclu = ne plus jamais contacter : désinscrit (case ou liste) ou alcool. Relançable = pas exclu et pas perdu. */
function raisonExclusion(c) { if (!c) return 'Contact introuvable'; if (c.desinscrit || estDesinscrit(c)) return 'Contact désinscrit : ne plus contacter'; if (c.alcool) return 'Vend de l’alcool : exclu'; return ''; }
const estExclu = c => !!raisonExclusion(c);
const peutContacter = c => !!c && !estExclu(c) && c.etape !== 'perdu';
const premierTel = c => String(c.telephone || '').split(SEP_TEL)[0].trim();
function estDesinscrit(c) { return correspond(idxDesinscrits(), clesContact(c)); }

/* ---------- CSV ---------- */
function lireCSV(txt) {
  const lignes = []; let ligne = [], champ = '', q = false;
  const l1 = txt.split('\n')[0], nb = ch => (l1.match(new RegExp(ch === '\t' ? '\t' : '\\' + ch, 'g')) || []).length;
  const sep = [';', ',', '\t'].sort((a, b) => nb(b) - nb(a))[0];
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (q) { if (ch === '"' && txt[i + 1] === '"') { champ += '"'; i++; } else if (ch === '"') q = false; else if (ch === '\r' && txt[i + 1] === '\n') {} else champ += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { ligne.push(champ); champ = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; ligne.push(champ); champ = ''; if (ligne.some(x => x.trim())) lignes.push(ligne); ligne = []; }
    else champ += ch; }
  ligne.push(champ); if (ligne.some(x => x.trim())) lignes.push(ligne);
  return lignes;
}
function lireMontant(x) {
  let s = String(x || '').replace(/[^\d.,-]/g, ''); if (!s) return 0;
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (v >= 0 && p >= 0) s = v > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (v >= 0) s = /,\d{3}$/.test(s) && s.indexOf(',') === v ? s.replace(',', '') : /,\d{3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (p >= 0 && (/\.\d{3}(\.\d{3})+$/.test(s) || (/\.\d{3}$/.test(s) && s.indexOf('.') === p && s.length > 4))) s = s.replace(/\./g, '');
  const n = Number(s); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
function importer(txt, rendre) {   /* rendre : import-fichiers.js reçoit la correspondance devinée au lieu de la fenêtre */
  const l = Array.isArray(txt) ? txt : lireCSV(txt.replace(/^﻿/, '').replace(/\u0000/g, '')); if (!l.length || (l.length < 2 && typeof rendre === 'function')) { toast('Fichier vide'); return; }
  const h = l[0].map(x => x.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const mots = x => x.split(/[^a-z0-9]+/).filter(Boolean);
  /* Noms longs : contenus dans l'en-tête ; noms courts (ig, tel, nom) : mot entier, pour qu'« Origine » ne soit pas lu comme Instagram. */
  const pris = new Set();
  const col = (...noms) => { const k = h.findIndex((x, j) => !pris.has(j) && !/\b(label|type|phonetic|yomi|prefix|suffix)\b/.test(x) && noms.some(n => n.length >= 5 ? x.includes(n) : mots(x).includes(n))); if (k >= 0) pris.add(k); return k; };
  const i = {};
  [['mail', ['email', 'mail', 'courriel']], ['ig', ['instagram', 'ig']], ['tel', ['telephone', 'phone', 'mobile', 'whatsapp', 'tel', 'portable']], ['ent', ['entreprise', 'company', 'commerce', 'business', 'societe', 'enseigne', 'organization', 'organisation', 'account name', 'raison sociale']],
   ['pays', ['pays', 'country']], ['ville', ['ville', 'city']], ['src', ['source']], ['etape', ['etape', 'stage', 'statut']], ['devise', ['devise', 'currency']],
   ['tags', ['tags', 'tag']], ['metier', ['metier', 'secteur', 'categorie']], ['site', ['website', 'site', 'web']], ['notes', ['notes', 'note', 'description', 'commentaire', 'remarque']], ['desinscrit', ['desinscrit', 'unsubscribed']], ['alcool', ['alcool']], ['prenom', ['prenom', 'first name', 'given name', 'firstname']], ['famille', ['nom de famille', 'last name', 'family name', 'surname', 'lastname']], ['nom', ['nom', 'name']]]
    .forEach(([k, n]) => i[k] = col(...n));
  /* « Contact » seul désigne le nom ; « Date de contact » ou « Contact pris le » n'en sont pas. */
  if (!(i.nom >= 0)) { const k = h.findIndex((x, j) => !pris.has(j) && /^(contact|nom du contact|contact name|full name)$/.test(x.trim())); if (k >= 0) { pris.add(k); i.nom = k; } }
  i.valeur = h.findIndex((x, j) => !pris.has(j) && /^(valeur|value|montant|amount|valeur estimee|deal value)$/.test(x.trim()));
  if (i.valeur >= 0) pris.add(i.valeur);
  /* Colonnes des champs que le client a ajoutés lui-même : reconnues par leur nom exact, accents et casse ignorés. */
  const persoCols = champsPerso().map(f => { const k = h.findIndex((x, j) => !pris.has(j) && sansAccents(x) === sansAccents(f.nom)); if (k >= 0) pris.add(k); return { f, k }; }).filter(x => x.k >= 0);
  if (typeof rendre === 'function') { rendre(l, i, persoCols); return; }
  /* Fichier sans ligne de titres : la 1re ligne est déjà une personne. On demande, pour ne pas la perdre. */
  const estMail = x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x), estTel = x => /^\+?[\d\s().\/-]{8,}$/.test(x) && x.replace(/\D/g, '').length >= 8,
    estIg = x => /^@[\w.]{2,30}$/.test(x) || /instagram\.com\//i.test(x), estSite = x => /^(https?:\/\/|www\.)/i.test(x);
  const t0 = l[0].map(x => String(x || '').trim());
  if (t0.some(x => estMail(x) || estTel(x) || estIg(x) || estSite(x)) && confirm('La première ligne du fichier ressemble à un contact (« ' + t0.filter(Boolean).slice(0, 3).join(' · ').slice(0, 80) + ' »), pas à des titres de colonnes.\n\nOK : l’importer comme un contact, puis choisir où va chaque colonne.\nAnnuler : la garder comme ligne de titres.')) {
    const n = Math.max(...l.map(r => r.length)), ech = l.slice(0, 200), pris2 = new Set(), j0 = {};
    const part = (j, f) => { const v = ech.map(r => String(r[j] || '').trim()).filter(Boolean); return v.length > 0 && v.filter(f).length / v.length >= 0.6; };
    [['mail', estMail], ['tel', estTel], ['ig', estIg], ['site', estSite], ['nom', x => /\p{L}/u.test(x) && !/\d{3}/.test(x)]]
      .forEach(([k, f]) => { for (let j = 0; j < n; j++) if (!pris2.has(j) && part(j, f)) { j0[k] = j; pris2.add(j); break; } });
    modaleImport([[...Array(n)].map((_, j) => 'Colonne ' + (j + 1)), ...l], j0, []);
    return;
  }
  if (l.length < 2) { toast('Fichier vide'); return; }
  modaleImport(l, i, persoCols);
}
/* Correspondance des colonnes : le client vérifie où va chaque colonne avant d'importer. */
function modaleImport(l, i, persoCols) {
  IMPORT_CSV = l;
  const ent = l[0].map(x => String(x || '').trim());
  const cible = j => { const k = Object.keys(i).find(x => i[x] === j); if (k) return k; const p = persoCols.find(x => x.k === j); return p ? 'perso:' + p.f.cle : ''; };
  const exemple = j => { const r = l.slice(1).find(r => String((r || [])[j] || '').trim()); return r ? esc(String(r[j]).trim().slice(0, 40)) : '—'; };
  const opts = [['', '— ne pas importer —'], ...CHAMPS_IMPORT, ...champsPerso().map(f => ['perso:' + f.cle, f.nom + ' (champ ajouté)'])];
  const nb = l.length - 1, reconnues = ent.filter((x, j) => cible(j)).length;
  $('#modale').innerHTML = `<h2>Importer un CSV</h2><p class="mono" style="font-size:11px">${nb} ligne${nb > 1 ? 's' : ''} lue${nb > 1 ? 's' : ''} · ${reconnues} colonne${reconnues > 1 ? 's' : ''} sur ${ent.length} reconnue${reconnues > 1 ? 's' : ''}. Corrige ce qui ne va pas, puis importe.</p>
    <div class="liste" style="max-height:min(60vh,520px);overflow:auto">${ent.map((n, j) => `<div class="ligne imp-ligne"><div class="ligne__t" style="flex:1;min-width:0"><b title="${esc(n)}">${esc(n) || 'Colonne ' + (j + 1)}</b><small title="${exemple(j)}">${exemple(j)}</small></div>
      <select class="champ" style="width:200px;flex:none" data-imp-col="${j}" aria-label="Correspondance de la colonne ${esc(n) || (j + 1)}">${opts.map(([k, lib]) => `<option value="${esc(k)}" ${cible(j) === k ? 'selected' : ''}>${esc(lib)}</option>`).join('')}</select></div>`).join('')}</div>
    <div class="actions"><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-imp-ok>Importer</button></div>`;
  $('#voile').hidden = false;
}
function importerConfirme() {
  const l = IMPORT_CSV; if (!l) return;
  const i = {}, persoCols = [];
  document.querySelectorAll('[data-imp-col]').forEach(sel => { const j = +sel.dataset.impCol, v = sel.value; if (!v) return;
    if (v.startsWith('perso:')) { const f = champsPerso().find(x => x.cle === v.slice(6)); if (f && !persoCols.some(x => x.f.cle === f.cle)) persoCols.push({ f, k: j }); }
    else if (!(i[v] >= 0)) i[v] = j; });
  if (!Object.keys(i).length && !persoCols.length) { toast('Choisis au moins une colonne à importer'); return; }
  $('#voile').hidden = true; IMPORT_CSV = null;
  importerLignes(l, i, persoCols);
}
/* opts (import-fichiers.js) : analyse = compter sans rien écrire ; source = source par défaut ; existants = index partagé par un lot. */
function importerLignes(l, i, persoCols, opts) {
  const vrai = x => /^(1|oui|true|vrai|yes|x)$/i.test(String(x).trim());
  const etapeDe = x => { const v = sansAccents(x); const e = ETAPES.find(([k, lib]) => k === v || sansAccents(lib) === v); return e ? e[0] : 'a-contacter'; };
  const cleNom = c => 'nom:' + sansAccents(c.entreprise || c.nom || '');
  /* Le nom et l'entreprise de chaque fiche sont indexés à part (« seul: ») : une ligne qui n'a QUE ce nom, sans e-mail, téléphone
     ni Instagram, ne recrée pas une fiche déjà là avec un e-mail. Une ligne qui a un moyen de contact garde la règle de la clé choisie. */
  const cleNomOk = c => [...new Set([c.entreprise, c.nom].map(x => sansAccents(x)).filter(Boolean))].map(x => 'seul:' + x);
  const existants = (opts && opts.existants) || indexCles(D.contacts.flatMap(c => { const k = clesDoublon(c); return [...(k.length ? k : [cleNom(c)]), ...cleNomOk(c)]; })), nouveaux = []; let doublons = 0, desins = 0, vides = 0;
  /* Notre propre export protège « + - = @ » d'une apostrophe (anti-formule) : on la retire en le relisant. */
  const sansProtection = x => /^'[=+\-@\t]/.test(x) ? x.slice(1) : x;
  /* Date française (12/06/2027) → 2027-06-12, le format du champ Date. */
  const dateIso = x => { const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(x); return m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : x; };
  const SOURCES_EN = { website: 'Site', web: 'Site', referral: 'Recommandation', recommandation: 'Recommandation', facebook: 'Pub Meta', meta: 'Pub Meta', ads: 'Pub Meta', phone: 'Appel', call: 'Appel', email: 'Prospection mail', instagram: 'Instagram', whatsapp: 'WhatsApp' };
  l.slice(1).forEach(r => { const g = k => i[k] >= 0 ? sansProtection((r[i[k]] || '').trim()) : '';
    const ville = g('ville'), devise = g('devise').toUpperCase(), metier = g('metier');
    const pf = [g('prenom'), g('famille')].filter(Boolean).join(' '), nomCol = g('nom');
    const c = { id: uid(), nom: (pf && nomCol && sansAccents(nomCol).includes(sansAccents(pf)) ? nomCol : pf) || nomCol || g('ent') || 'Sans nom', entreprise: g('ent'), email: g('mail'), telephone: g('tel'), instagram: g('ig'), pays: paysPropre(g('pays')), ville, villeCourte: ville,
      site: g('site'), metier: metier ? (listeMetiers().find(m => sansAccents(m) === sansAccents(metier)) || metier) : '', source: SOURCES.find(s2 => sansAccents(s2) === sansAccents(g('src'))) || SOURCES_EN[sansAccents(g('src'))] || g('src').replace(/[<>\u0000-\u001f]/g, '').slice(0, 40) || (opts && opts.source) || 'Prospection',
      etape: etapeDe(g('etape')), valeur: Math.max(0, lireMontant(g('valeur'))), devise: /^[A-Z]{3}$/.test(devise) ? devise : deviseDefaut(),
      tags: [...new Set([...g('tags').split(/[,;|]/).map(x => x.trim()).filter(Boolean), 'import'])], notes: g('notes'), cree: Date.now(), maj: Date.now(), accord: false, desinscrit: vrai(g('desinscrit')), alcool: vrai(g('alcool')) };
    if (persoCols.length) { const pp = {};
      persoCols.forEach(({ f, k }) => { const brut = sansProtection((r[k] || '').trim()); if (!brut) return;
        pp[f.cle] = f.type === 'nombre' ? lireMontant(brut) : f.type === 'case' ? vrai(brut) : f.type === 'date' ? dateIso(brut) : brut.slice(0, f.type === 'zone' ? 5000 : 300); });
      if (Object.keys(pp).length) c.perso = pp; }
    if (!g('nom') && !g('prenom') && !g('famille') && !c.entreprise && !c.email && !c.telephone && !c.instagram) { vides++; return; }
    if (estDesinscrit(c)) { desins++; return; }
    const k0 = clesDoublon(c), cles = k0.length ? k0 : [cleNom(c)];
    if (correspond(existants, !c.email && !c.telephone && !c.instagram ? [...cles, ...cleNomOk(c)] : cles)) { doublons++; return; }
    indexCles([...new Set([...cles, ...cleNomOk(c)])], existants); nouveaux.push(c); });
  if (opts && opts.analyse) return { nouveaux, doublons, desins, vides, existants };
  const sansRien = vides ? vides + ' ligne' + (vides > 1 ? 's' : '') + ' sans nom ni moyen de contact' : '';
  if (!nouveaux.length) { toast('Rien à importer' + (doublons ? ' · ' + doublons + ' déjà présents' : '') + (desins ? ' · ' + desins + ' désinscrits' : '') + (sansRien ? ' · ' + sansRien : '')); return; }
  if (!confirm(nouveaux.length + ' nouveaux contacts à importer' + (doublons ? '\n' + doublons + ' déjà présents (ignorés)' : '') + (desins ? '\n' + desins + ' désinscrits (ignorés)' : '') + (sansRien ? '\n' + sansRien + ' (ignorée' + (vides > 1 ? 's' : '') + ')' : '') + '\nÉtape de départ : À contacter (sauf si le fichier a une colonne Étape).\n\nImporter ?')) return;
  nouveaux.forEach(c => { D.contacts.push(c); journal(c.id, 'creation', 'Importé depuis un CSV');
    if (c.desinscrit) { const dej = idxDesinscrits(); clesContact(c).forEach(k => { if (!correspond(dej, [k])) D.desinscrits.push(k); }); }
    if (ETAPES_CLIENT.includes(c.etape)) automatismes(c);
    CRM.emit('contact-cree', { c, origine: 'import' }); });
  sauver(); toast(nouveaux.length + ' importés' + (doublons ? ' · ' + doublons + ' doublons ignorés' : '') + (desins ? ' · ' + desins + ' désinscrits ignorés' : '') + (sansRien ? ' · ' + sansRien + ' ignorée' + (vides > 1 ? 's' : '') : '')); route();
}
function telecharger(nom, contenu, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function exporterCSV(depuisListe) {
  /* « alcool » n'est exporté que pour le propriétaire : la case est cachée aux clients, la colonne aussi. */
  const cols = ['nom', 'entreprise', 'etape', 'source', 'metier', 'ville', 'pays', 'valeur', 'devise', 'email', 'telephone', 'instagram', 'site', 'tags', 'notes', 'accord', 'desinscrit',
    ...(window.Compte && Compte.role !== 'proprietaire' ? [] : ['alcool'])];
  const perso = champsPerso();
  /* Anti-formule (Excel) : « = + - @ » en tête reçoit une apostrophe, sauf un numéro de téléphone (+33 6…) ou un @compte Instagram. */
  const q = v => { let x = String(Array.isArray(v) ? v.join(', ') : v ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x;   /* « +33 6… » et « @compte » aussi : sans l'apostrophe, Excel les lit comme des formules (+ perdu, #NOM?) */ return '"' + x.replace(/"/g, '""') + '"'; };
  /* Depuis la page Contacts filtrée, on exporte la liste filtrée (en entier), et on le dit. */
  const filtre = !!depuisListe && (!memeFiltre(FC, {}) || !!FC.pipeline), liste = (filtre ? contactsFiltres() : D.contacts).filter(visibleEquipe);
  telecharger(prefixeFichier() + '-contacts.csv', '﻿' + [[...cols, ...perso.map(f => f.nom)].map(q).join(';'), ...liste.map(c => [...cols.map(k => q(k === 'etape' ? nomEtapeBrut(c[k], pipelineDe(c)) : c[k])), ...perso.map(f => q(texteValPerso(valPerso(c, f.cle))))].join(';'))].join('\n'), 'text/csv');
  toast(liste.length + ' contact' + (liste.length > 1 ? 's exportés' : ' exporté') + (filtre ? ' : la liste filtrée, pas tout le fichier' : ''));
}

/* ---------- événements globaux ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ag-jour],[data-modele-metier],[data-fpr-plus],[data-sel],[data-sel-tous],[data-tri],[data-plus],[data-lot-relance],[data-lot-suppr],[data-lot-vider],[data-message],[data-msg-copier],[data-msg-wa],[data-msg-mail],[data-mod-nouveau],[data-mod-edit],[data-mod-suppr],[data-mod-ok],[data-reporter],[data-suppr-tache],[data-sem],[data-nt-ok],[data-chercher],[data-renommer-metier],[data-supprimer-metier],[data-ajouter-metier],[data-fpr-raz],[data-fpr-etape],[data-marquer-contacte],[data-noter-appel],[data-appel-ok],[data-relance-demain],[data-nouveau],[data-coche],[data-ouvrir],[data-fermer],[data-creer],[data-export],[data-sauvegarde],[data-reinit],[data-desinscrits-ok],[data-recharger],[data-voir-etape],[data-cles],[data-vue],[data-vue-suppr],[data-vue-ajout],[data-vue-raz],[data-imp-ok],[data-export-journal],[data-journal-plus],[data-liste-plus]');
  if (!t) { if (e.target.id === 'voile') {
    /* Un clic à côté de « Nouveau contact » ou « Noter un appel » ne jette pas la saisie sans demander. */
    const saisi = [...$('#modale').querySelectorAll('[data-m]:not(select), [data-m-perso]:not(select), [data-a="note"], [data-a="suite"]')].some(x => x.value.trim());
    if (saisi && ($('[data-creer]') || $('[data-appel-ok]')) && !confirm('Fermer sans enregistrer ? Ta saisie sera perdue.')) return;
    $('#voile').hidden = true; } return; }
  if (t.dataset.sel) { e.stopPropagation(); FC.sel.has(t.dataset.sel) ? FC.sel.delete(t.dataset.sel) : FC.sel.add(t.dataset.sel); route(); }
  else if (t.dataset.selTous !== undefined) { const v = contactsFiltres(), tous = v.length && v.every(c => FC.sel.has(c.id)); v.forEach(c => tous ? FC.sel.delete(c.id) : FC.sel.add(c.id)); route();
    if (!tous && v.length > FC.limite) toast(v.length + ' contacts sélectionnés : tous ceux de la liste, même ceux pas encore affichés'); }
  else if (t.dataset.tri) { FC.sens = FC.tri === t.dataset.tri ? -FC.sens : (t.dataset.tri === 'nom' || t.dataset.tri === 'pays' ? 1 : -1); FC.tri = t.dataset.tri; route(); }
  else if (t.dataset.plus !== undefined) { const y = scrollY; FC.limite += 150; route(); scrollTo(0, y); }
  else if (t.dataset.lotRelance !== undefined) { let n = 0, exclus = 0; [...FC.sel].forEach(id => { const c = contact(id); if (!c) return; if (estExclu(c)) { exclus++; return; } const dem = debutJour(Date.now()) + JOUR + 10 * 36e5, prevue = D.taches.find(x => x.contact === id && !x.fait && (['relance1', 'relance2', 'absent'].includes(familleAuto(x.auto)) || sansAccents(x.titre) === sansAccents('Relancer ' + nomContact(c))));
      if (prevue) prevue.echeance = dem; else D.taches.push({ id: uid(), contact: id, titre: 'Relancer ' + nomContact(c), echeance: dem, fait: false, cree: Date.now() }); n++; }); sauver(); toast(n + ' relance' + (n > 1 ? 's' : '') + ' planifiée' + (n > 1 ? 's' : '') + ' demain' + (exclus ? ' · ' + exclus + ' exclue' + (exclus > 1 ? 's' : '') + ' (désinscrit ou alcool)' : '')); route(); }
  else if (t.dataset.lotSuppr !== undefined) { const n = FC.sel.size; if (confirm('Supprimer ' + n + ' contact' + (n > 1 ? 's' : '') + ' et leur historique ?')) { const annuler = supprimerContacts([...FC.sel]); FC.sel = new Set(); sauver(); route();
    toastAction(n + ' contact' + (n > 1 ? 's supprimés' : ' supprimé'), 'Annuler', () => { annuler(); sauver(); route(); toast('Suppression annulée : ' + n + ' contact' + (n > 1 ? 's' : '') + ' remis'); }); } }
  else if (t.dataset.lotVider !== undefined) { FC.sel = new Set(); route(); }
  else if (t.dataset.message) modaleMessage(t.dataset.message);
  else if (t.dataset.msgCopier && !/\[à compléter : |\[to fill in: |\{\w+\}/.test(($('[data-msg-texte]') || {}).value || '')) { navigator.clipboard.writeText($('[data-msg-texte]').value).then(() => toast('Message copié')).catch(() => toast('Copie impossible : sélectionne le texte')); noterMessage(contact(t.dataset.msgCopier), 'copié'); }
  else if ((t.dataset.msgWa || t.dataset.msgMail || t.dataset.msgCopier) && /\[à compléter : |\[to fill in: |\{\w+\}/.test(($('[data-msg-texte]') || {}).value || '')) { toast('Complète d’abord les passages [à compléter] du message'); }
  else if (t.dataset.msgWa) { const c = contact(t.dataset.msgWa), wa = numeroWhatsApp(c), txt = $('[data-msg-texte]').value.trim();
    if (!wa) { toast('Numéro WhatsApp introuvable : vérifie le téléphone et le pays de la fiche'); return; }
    if (!txt) { toast('Le message est vide'); return; }
    window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(txt), '_blank', 'noopener'); noterMessage(c, 'WhatsApp'); $('#voile').hidden = true; route(); }
  else if (t.dataset.msgMail) { const c = contact(t.dataset.msgMail); location.href = 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent((D.modeles[+$('[data-msg-modele]').value] || {}).titre || '') + '&body=' + encodeURIComponent($('[data-msg-texte]').value); noterMessage(c, 'e-mail'); $('#voile').hidden = true; route(); }
  else if (t.dataset.modNouveau !== undefined) modaleModele('');
  else if (t.dataset.impOk !== undefined) importerConfirme();
  else if (t.dataset.exportJournal !== undefined) exporterJournal();
  else if (t.dataset.journalPlus !== undefined) { const y = scrollY; FJ.limite += 60; route(); scrollTo(0, y); }
  else if (t.dataset.listePlus) { const k = t.dataset.listePlus; if (FL[k] === undefined) return; const y = scrollY; FL[k] += pasL(k); route(); scrollTo(0, y); }
  else if (t.dataset.vueSuppr !== undefined) { const j = +t.dataset.vueSuppr, v = vuesEnr()[j]; if (v && confirm('Supprimer la liste « ' + v.nom + ' » ? Les contacts ne sont pas touchés.')) majReglages(r => { r.vues = vuesEnr().filter((x, k) => k !== j); if (!r.vues.length) delete r.vues; }); }
  else if (t.dataset.vueAjout !== undefined) { if (vuesEnr().length >= 20) { toast('20 listes au maximum'); return; }
    const nom = (prompt('Nom de cette liste ? (ex. Clients Casablanca)', '') || '').trim().slice(0, 40); if (!nom) return;
    const meme = v2 => sansAccents(v2.nom) === sansAccents(nom);
    if (vuesEnr().some(meme) && !confirm('Une liste « ' + nom + ' » existe déjà. La remplacer par ce filtre ?')) return;
    const f = { q: FC.q, etape: FC.etape, metier: FC.metier, pays: FC.pays, source: FC.source, cles: FC.cles };
    majReglages(r => { r.vues = [...vuesEnr().filter(v2 => !meme(v2)), { nom, f }]; }); }
  else if (t.dataset.vueRaz !== undefined) { Object.assign(FC, { q: '', etape: '', metier: '', pays: '', source: '', cles: false, limite: 150 }); route(); }
  else if (t.dataset.vue !== undefined) { const v = vuesEnr()[+t.dataset.vue]; if (!v) return;
    const f = v.f || {}; Object.assign(FC, { q: f.q || '', etape: f.etape || '', metier: f.metier || '', pays: f.pays || '', source: f.source || '', cles: !!f.cles, limite: 150 }); route(); }
  else if (t.dataset.modEdit) modaleModele(t.dataset.modEdit);
  else if (t.dataset.modSuppr) { if (confirm('Supprimer ce message type ?')) { D.modeles.splice(+t.dataset.modSuppr, 1); sauver(); route(); } }
  else if (t.dataset.modOk !== undefined) enregistrerModele(t.dataset.modOk);
  else if (t.dataset.reporter) { const x = D.taches.find(y => y.id === t.dataset.reporter); x.echeance = Math.max(debutJour(Date.now()), debutJour(x.echeance)) + JOUR + 10 * 36e5; sauver(); toast('Reportée au ' + fmtDate(x.echeance)); route(); }
  else if (t.dataset.supprTache) { const k = D.taches.findIndex(y => y.id === t.dataset.supprTache); if (k < 0) return; const x = D.taches.splice(k, 1)[0]; const c = x.auto && contact(x.contact), fam = familleAuto(x.auto);
    const famRef = fam + '|' + (x.autoRef == null ? '' : x.autoRef);
    if (c && c.projet) c.projet.autosSupprimees = [...new Set([...(c.projet.autosSupprimees || []), famRef])];
    sauver(); toastAction('Tâche supprimée', 'Annuler', () => { D.taches.push(x); if (c && c.projet) c.projet.autosSupprimees = (c.projet.autosSupprimees || []).filter(f => f !== famRef); sauver(); route(); }); route(); }
  else if (t.dataset.agJour) { const d = $('[data-nt="date"]'), ti = $('[data-nt="titre"]'); if (d) d.value = t.dataset.agJour; if (ti) { ti.focus(); ti.scrollIntoView({ block: 'center', behavior: 'smooth' }); } toast('Tâche pour le ' + fmtDate(enMs(t.dataset.agJour)) + ' : écris-la puis Ajouter'); }
  else if (t.dataset.sem !== undefined) { FAG.decalage = t.dataset.sem === '0' ? 0 : FAG.decalage + Number(t.dataset.sem); route(); }
  else if (t.dataset.ntOk !== undefined) { const v = k => $(`[data-nt="${k}"]`).value.trim(); if (!v('titre')) { toast('Écris la tâche'); return; } const trouve = contactParSaisie(v('contact')), c = trouve.c; if (v('contact') && !c) { toast(trouve.ambigu ? 'Plusieurs clients portent ce nom : choisis-le dans la liste' : 'Client introuvable : choisis-le dans la liste'); return; } const titreNt = v('titre'); $('[data-nt="titre"]').value = ''; D.taches.push({ id: uid(), contact: c ? c.id : null, titre: titreNt, echeance: v('date') ? enMs(v('date')) : Date.now(), fait: false, cree: Date.now() }); if (c) journal(c.id, 'tache', 'Tâche ajoutée : ' + titreNt); sauver(); toast('Tâche ajoutée'); route(); }
  else if (t.dataset.fprPlus !== undefined) { const y = scrollY; FPR.limite += 100; route(); scrollTo(0, y); }
  else if (t.dataset.chercher !== undefined) modaleRecherche();
  else if (t.dataset.modeleMetier) { appliquerModeleMetier(t.dataset.modeleMetier); D.reglages = nettoyerReglages(D.reglages); sauver(); route(); toast('CRM adapté : ' + MODELES_METIER[t.dataset.modeleMetier].nom); }
  else if (t.dataset.renommerMetier) renommerMetier(t.dataset.renommerMetier);
  else if (t.dataset.supprimerMetier) supprimerMetier(t.dataset.supprimerMetier);
  else if (t.dataset.ajouterMetier !== undefined) ajouterMetier();
  else if (t.dataset.fprRaz !== undefined) { Object.assign(FPR, { q: '', pays: '', ville: '', metier: '', source: '' }); route(); }
  else if (t.dataset.fprEtape) { FPR.limite = 100; FPR.etape = t.dataset.fprEtape; FPR.pays = ''; FPR.ville = ''; FPR.metier = ''; route(); }
  else if (t.dataset.marquerContacte) { const c = contact(t.dataset.marquerContacte); changerEtape(c, 'contacte'); route(); }
  else if (t.dataset.noterAppel !== undefined) modaleAppel(t.dataset.noterAppel);
  else if (t.dataset.appelOk !== undefined) enregistrerAppel();
  else if (t.dataset.relanceDemain) { const c = contact(t.dataset.relanceDemain); if (estExclu(c)) { toast(raisonExclusion(c)); return; } const dem = debutJour(Date.now()) + JOUR + 10 * 36e5, prevue = D.taches.find(x => x.contact === c.id && !x.fait && (['relance1', 'relance2', 'absent'].includes(familleAuto(x.auto)) || sansAccents(x.titre) === sansAccents('Relancer ' + nomContact(c))));
    if (prevue) { prevue.echeance = dem; journal(c.id, 'tache', 'Relance déjà prévue mise à demain : ' + prevue.titre); }
    else { D.taches.push({ id: uid(), contact: c.id, titre: 'Relancer ' + nomContact(c), echeance: dem, fait: false, cree: Date.now() }); journal(c.id, 'tache', 'Relance planifiée pour demain'); } sauver(); toast('Relance planifiée demain'); route(); }
  else if (t.dataset.nouveau !== undefined) modaleNouveau();
  else if (t.dataset.coche) { const x = D.taches.find(y => y.id === t.dataset.coche); if (!x) return; x.fait = !x.fait; if (x.fait) x.faitLe = Date.now(); else delete x.faitLe;
    if (x.fait) { const tAv = new Set(D.taches.map(y => y.id)), eAv = D.evenements.length, emiseAv = !!x.suiteEmise;
      journal(x.contact, 'tache', 'Tâche terminée : ' + x.titre); if (!x.suiteEmise) { x.suiteEmise = true; CRM.emit('tache-faite', { t: x }); }
      /* Cochée par erreur : « Annuler » la rouvre et retire ce que la coche vient de créer (ligne d'historique, tâche de suite). */
      const tNouv = new Set(D.taches.filter(y => !tAv.has(y.id)).map(y => y.id)), eNouv = new Set(D.evenements.slice(eAv).map(y => y.id));
      sauver(); route(); toastAction('Tâche terminée', 'Annuler', () => { x.fait = false; delete x.faitLe; if (!emiseAv) delete x.suiteEmise; D.taches = D.taches.filter(y => !tNouv.has(y.id)); D.evenements = D.evenements.filter(y => !eNouv.has(y.id)); sauver(); route(); toast('Tâche rouverte'); }); return; }
    sauver(); route(); }
  /* Ligne entière cliquable : un toucher sur un lien tel:, mailto: ou externe déclencherait
     à la fois l'appel et la navigation vers la fiche. Le lien gagne, la ligne se tait. */
  else if (t.dataset.ouvrir) { if (e.target.closest('a[href^="tel:"],a[href^="mailto:"],a[href^="http"]')) return; $('#voile').hidden = true; location.hash = '#/contact/' + t.dataset.ouvrir; }
  else if (t.dataset.fermer !== undefined) $('#voile').hidden = true;
  else if (t.dataset.creer !== undefined) creerDepuisModale();
  else if (t.dataset.export !== undefined) exporterCSV(/^#\/contacts/.test(location.hash));
  /* La sauvegarde complète sort TOUT l'espace : réservée au patron. Un commercial exporte ses contacts en CSV. */
  else if (t.dataset.sauvegarde !== undefined) {
    if (equipeRestreint()) { toast('La sauvegarde complète de l’espace est réservée au patron. Tu peux exporter tes contacts en CSV depuis la page Contacts.'); return; }
    D.derniereSauvegarde = Date.now(); sauver(); telecharger(prefixeFichier() + '-sauvegarde-' + versIso(Date.now()) + '.json', JSON.stringify(D, null, 1), 'application/json'); route();
  }
  else if (t.dataset.reinit !== undefined) { if (confirm('Remplacer toutes les données par la démonstration ?')) { D = nettoyer(demo()); migrerAppels(); sauver(); route(); toast('Démonstration remise'); } }
  else if (t.dataset.recharger !== undefined) { if (confirm('Remplacer les données de ce navigateur par la dernière compilation Weskale ?')) chargerWeskale().then(w => { if (w) { D = nettoyer(w); migrerAppels(); sauver(); route(); toast(D.contacts.length + ' contacts chargés'); } else toast('Fichier introuvable'); }); }
  else if (t.dataset.voirEtape) { Object.assign(FC, { etape: t.dataset.voirEtape, q: '', source: '', metier: '', pays: '', cles: false, limite: 150 }); FC.sel = new Set(); }
  else if (t.dataset.cles !== undefined) { FC.cles = true; FC.etape = ''; }
  else if (t.dataset.desinscritsOk !== undefined) { D.desinscrits = $('[data-desinscrits]').value.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean);
    D.contacts.forEach(c => { if (c.desinscrit || !estDesinscrit(c)) return; c.desinscrit = true; c.maj = Date.now(); journal(c.id, 'note', 'Marqué désinscrit (liste des désinscrits)', true);
      D.taches.forEach(t => { if (t.contact === c.id && !t.fait && ['relance1', 'relance2', 'cloture'].includes(familleAuto(t.auto))) t.fait = true; }); });
    sauver(); toast(D.desinscrits.length + ' désinscrits'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  const differer = (cle, sel) => { clearTimeout(differer.t); differer.t = setTimeout(() => { const n0 = $(sel); const pos = n0 ? n0.selectionStart : 0; route(); const n = $(sel); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 150); };
  if (t.dataset.fpr === 'q') { FPR.q = t.value; FPR.limite = 100; differer('fpr', '[data-fpr="q"]'); return; }
  if (t.dataset.fc === 'q') { FC.q = t.value; FC.limite = 150; differer('fc', '[data-fc="q"]'); return; }
  if (t.dataset.fj === 'q') { FJ.q = t.value; FJ.limite = 60; differer('fj', '[data-fj="q"]'); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.fcCles !== undefined) { FC.cles = t.checked; route(); }
  else if (t.dataset.fc) { FC[t.dataset.fc] = t.value; FC.limite = 150; route(); }
  else if (t.dataset.lot) { if (!t.value) return; const n = FC.sel.size, annuls = []; [...FC.sel].forEach(id => { const c = contact(id); if (!c) return; if (t.dataset.lot === 'etape') { const u = changerEtape(c, t.value, true, true, true); if (u) annuls.push(u); } else if (t.dataset.lot === 'pipeline') { const u = changerPipeline(c, t.value === 'defaut' ? '' : t.value); if (u) annuls.push(u); } else { const av = c.metier, majAv = c.maj; c.metier = t.value; c.maj = Date.now(); annuls.push(() => { c.metier = av; c.maj = majAv; }); } }); sauver(); route(); toastAction(n + ' contact' + (n > 1 ? 's' : '') + ' mis à jour', 'Annuler', () => { annuls.reverse().forEach(u => u()); sauver(); route(); toast('Changement groupé annulé'); }); }
  else if (t.dataset.restaurer !== undefined && t.files[0]) { const r = new FileReader(); r.onload = () => restaurer(String(r.result)); r.readAsText(t.files[0]); t.value = ''; }
  else if (t.dataset.plActif !== undefined) { majReglages(r => { if (t.value) r.pipelineActif = t.value; else delete r.pipelineActif; }); toast((location.hash.indexOf('#/reglages') === 0 ? 'Étapes de « ' : 'Pipeline affiché : « ') + nomPipeline(pipelineActif()) + ' »'); }
  else if (t.dataset.fp) { FP[t.dataset.fp] = t.value; route(); }
  else if (t.dataset.carteEtape) { const c = contact(t.dataset.carteEtape); if (c && t.value !== c.etape) { const av = c.etape; changerEtape(c, t.value); route(); const n = document.querySelector('[data-carte-etape="' + c.id + '"]'); if (n) n.focus(); demanderMotifPerte(c, av); } }
  else if (t.dataset.fpr && t.dataset.fpr !== 'q') { FPR.limite = 100; FPR[t.dataset.fpr] = t.value; if (t.dataset.fpr === 'pays') { FPR.ville = ''; FPR.metier = ''; } if (t.dataset.fpr === 'ville') FPR.metier = ''; route(); }
  else if (t.dataset.fa !== undefined) { FA.jours = Number(t.value); route(); }
  else if (t.dataset.import !== undefined && t.files[0]) { const fi = t.files[0], r = new FileReader(); r.onload = () => { let txt; const u = new Uint8Array(r.result);
    /* Un classeur (.xlsx, .xls, .numbers) choisi avec le bouton CSV : lu par l'import de fichiers s'il est chargé, sinon un message clair. */
    if ((u[0] === 0x50 && u[1] === 0x4B) || (u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11 && u[3] === 0xE0)) { t.value = '';
      if (/\.xlsx$|\.xlsm$/i.test(fi.name) && window.ImportFichiers && typeof ImportFichiers.preparer === 'function') ImportFichiers.preparer([{ chemin: fi.name, f: fi }]);
      else toast('Ce fichier est un classeur (Excel ou Numbers), pas un CSV : enregistre-le au format CSV, puis importe-le.');
      return; }
    try { txt = u[0] === 0xFF && u[1] === 0xFE ? new TextDecoder('utf-16le').decode(u) : u[0] === 0xFE && u[1] === 0xFF ? new TextDecoder('utf-16be').decode(u) : new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { txt = new TextDecoder('windows-1252').decode(r.result); } importer(txt); t.value = ''; }; r.readAsArrayBuffer(t.files[0]); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#voile').hidden = true; return; }
  /* Fenêtres : le focus reste à l'intérieur (Tab et Maj+Tab bouclent). */
  if (e.key === 'Tab' && !$('#voile').hidden) { const f = [...$('#modale').querySelectorAll('input,select,textarea,button,a[href],[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent !== null); if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); } } return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#vue [data-ouvrir]:not(a):not(button), #vue th[data-tri]')) { e.preventDefault(); e.target.click(); return; }
  const saisie = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); modaleRecherche(); return; }
  if (!saisie && $('#voile').hidden && e.key === '/') { e.preventDefault(); modaleRecherche(); return; }
  if (!saisie && $('#voile').hidden && e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (lectureSeule()) { toast('Rôle lecture seule : création désactivée'); return; } modaleNouveau(); return; }
  if (e.key === 'Enter' && e.target.dataset.lotTag !== undefined && e.target.value.trim()) { const tag = e.target.value.trim(); FC.sel.forEach(id => { const c = contact(id); if (c && !(c.tags || []).some(x => String(x).trim().toLowerCase() === tag.toLowerCase())) { c.tags = [...(c.tags || []), tag]; CRM.emit('tag', { c, tag }); } }); sauver(); toast('Tag « ' + tag + ' » ajouté'); route(); return; }
  if (e.key === 'Enter' && e.target.dataset.nt !== undefined) { $('[data-nt-ok]').click(); return; }
  if (e.key === 'Enter' && !$('#voile').hidden && e.target.tagName === 'INPUT') { if ($('[data-appel-ok]')) enregistrerAppel(); else if ($('[data-creer]')) creerDepuisModale(); else if ($('[data-mod-ok]')) $('[data-mod-ok]').click(); }
});
if (window.navigation && navigation.addEventListener) navigation.addEventListener('navigate', e => { route.retourNav = e.navigationType === 'traverse'; });
else window.addEventListener('popstate', () => { route.retourNav = /^#\/contact\//.test(route.derniere || ''); });
/* Bouton retour du téléphone : la fenêtre ouverte et le panneau « Plus » se referment avec la page quittée. */
window.addEventListener('hashchange', () => { const v = $('#voile'); if (v) v.hidden = true; const k = document.getElementById('navPlus'); if (k) k.checked = false; });
window.addEventListener('hashchange', route);
/* Barre du bas (téléphone) : le panneau « Plus » se referme après un choix et avec Échap. */
document.addEventListener('click', e => { const k = document.getElementById('navPlus'); if (k && k.checked && e.target.closest('.nav__liens a, .nav__plus-cherche')) k.checked = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const k = document.getElementById('navPlus'); if (k) k.checked = false; } });
/* Fenêtres (« Noter un appel », « Message type »…) : à la fermeture, le focus revient à l'élément qui l'a ouverte,
   ou à son équivalent si la page a été redessinée, au lieu de tomber sur la page. Rien ne bouge si on a changé
   de page ou si le focus est déjà ailleurs. */
(() => { const v = $('#voile'); if (!v || !window.MutationObserver) return;
  let dernier = null, ouvreur = null;
  const hors = el => !!el && el.nodeType === 1 && el !== document.body && !v.contains(el);
  document.addEventListener('focusin', e => { if (hors(e.target)) dernier = e.target; }, true);
  document.addEventListener('pointerdown', e => { if (hors(e.target)) dernier = e.target.closest('button, a[href], input, select, textarea, [tabindex]'); }, true);
  const repere = el => { const a = [...el.attributes].find(x => x.name.startsWith('data-')); return a ? '[' + a.name + '="' + CSS.escape(a.value) + '"]' : ''; };
  new MutationObserver(() => {
    if (!v.hidden) { if (!ouvreur && dernier && dernier.isConnected) ouvreur = { el: dernier, sel: repere(dernier), page: location.hash }; return; }
    const o = ouvreur; ouvreur = null; if (!o) return;
    setTimeout(() => { if (!v.hidden || location.hash !== o.page) return; const a = document.activeElement; if (a && a !== document.body && !v.contains(a)) return;
      const cible = o.el.isConnected ? o.el : (o.sel && document.querySelector(o.sel)); if (cible && cible.focus) cible.focus({ preventScroll: true }); }, 0);
  }).observe(v, { attributes: true, attributeFilter: ['hidden'] });
})();

/* Les modules (devis, contrats, catalogue…) sont chargés APRÈS ce fichier et s'abonnent au bus dans
   leur propre script. Si on rendait la première vue tout de suite, ils s'abonneraient trop tard et
   n'injecteraient rien. On attend donc que toute la page soit exécutée. */
charger().then(() => { majPastille();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route, { once: true });
  else route(); });
/* App installable (écran d'accueil du téléphone). `isSecureContext` plutôt que « https: » :
   127.0.0.1 est une origine sûre, c'est ce qui permet de tester ce mécanisme en local —
   sans quoi il ne l'était jamais. */
if ('serviceWorker' in navigator && window.isSecureContext) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
