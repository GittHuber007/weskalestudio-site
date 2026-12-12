/* CRM Weskale · moteur d'automatisations « Quand… Si… Alors… » (v1). Chargé après app.js.
   Règle d'or : aucune action n'envoie quoi que ce soit vers l'extérieur. Les règles créent des tâches,
   des notes, des tags, changent une étape ; un « message type » devient une tâche qui ouvre la fenêtre
   Message type, et c'est Mehdi qui relit et envoie.
   Données (synchronisées en ligne, fusion par id) :
     D.automatisations      [{ id, nom, active, declencheur, conditions, actions, lot, arret, creeLe, modele? }]
     D.automatisationsLog   [{ id, q, r, n, c, e, s, d }]  300 dernières entrées
     D.automatisationsFaites [{ id: 'regle|contact|periode', q }]  mémoire des déclencheurs de délai */
'use strict';
(() => {
  const MAX_LOG = 300, MAX_FAITES = 1500, PROFONDEUR_MAX = 3, MAX_PAR_PASSE = 50, MAX_LOT = 200;
  const MAX_RELANCES = 2, ECART_RELANCES = 2 * JOUR, INTERVALLE = 10 * 60e3;

  /* Point d'extension « action IA » : DÉSACTIVÉ, et il doit le rester tant que :
     - Mehdi n'a pas décidé d'envoyer des données de prospects à un fournisseur d'IA ;
     - le coût par appel n'est pas chiffré et accepté ;
     - une fonction serveur ne garde pas la clé (jamais de clé dans le navigateur).
     Usage prévu : un brouillon de message écrit avec les seuls champs vérifiés de la fiche, toujours relu
     et envoyé par Mehdi, et aucun prix hors de closer.md. Aujourd'hui : aucune IA, aucune API payante. */
  const IA_ACTIVE = false;

  /* ---------- catalogues ---------- */
  const DECLS = [['etape', "L'étape change"], ['contact-cree', 'Un contact est créé'], ['tag', 'Un tag est ajouté'], ['appel', 'Un appel est noté'],
    ['rdv', 'Un rendez-vous est fixé, tenu ou manqué'], ['tache-faite', 'Une tâche est terminée'], ['inactif', 'Aucune activité depuis N jours'],
    ['devis-expire', 'Un devis expire dans N jours'], ['hebergement', "L'hébergement offert finit dans N jours"], ['anniversaire', 'Anniversaire de signature']];
  const DELAIS = ['inactif', 'devis-expire', 'hebergement', 'anniversaire'];
  const CHAMPS = [['source', 'Source'], ['metier', 'Métier'], ['pays', 'Pays'], ['ville', 'Ville'], ['tag', 'Tag'], ['valeur', 'Valeur au moins'], ['cle', 'Compte clé'], ['etape', 'Étape']];
  const ACTS = [['tache', 'Créer une tâche'], ['message', 'Préparer un message type'], ['relances', 'Lancer la série de relances (J+2 puis J+4)'], ['etape', "Changer d'étape"], ['tag-ajout', 'Ajouter un tag'],
    ['tag-retrait', 'Retirer un tag'], ['note', "Noter dans l'historique"], ['cle', 'Marquer compte clé'], ['ia', 'Action IA (désactivée)']];
  const ORIGINES = [['manuel', 'Créé à la main'], ['import', 'Importé (CSV)'], ['', 'Les deux']];
  const RDVS = [['', 'Fixé, tenu ou manqué'], ['fixe', 'Fixé'], ['tenu', 'Tenu'], ['manque', 'Manqué (pas venu)']];
  const VARIABLES = '{prenom} {nom} {entreprise} {ville} {pays} {etape} {numero_devis} {montant} {lien_maquette} {point} {expire_le} {expire_le_en} {mise_en_ligne} {lien_avis}';

  const S = (v, n) => String(v ?? '').trim().slice(0, n);
  const N = (v, min, max, def) => { const x = Math.round(Number(v)); return v !== '' && v != null && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def; };
  const lib = (liste, k) => (liste.find(x => x[0] === k) || [k, k])[1];
  /* Langue de l'interface (i18n.js) : une phrase composée est traduite EN ENTIER par son gabarit ({0}, {1}…),
     jamais morceau par morceau. Les valeurs saisies (titres, tags, notes, noms) passent telles quelles ;
     lbl() ne traduit qu'un libellé par défaut du CRM connu en entier (étape, titre de modèle). Sans i18n.js : français. */
  const I18 = window.WKI18N || null;
  const tr = (fr, ...v) => I18 && I18.f ? I18.f(fr, v) : fr.replace(/\{(\d+)\}/g, (x, k) => v[k] ?? '');
  const lbl = s => I18 && I18.exact ? I18.exact(s) : s;
  const ui = s => I18 && I18.langue === 'en' && I18.t ? I18.t(s) : s;
  /* Étapes réglables par espace : noms bruts (ETAPES contient des noms déjà échappés pour l'affichage). */
  const toutesEtapes = () => etapesDe((typeof D !== 'undefined' && D && D.reglages) || {}).toutes;
  const etapesVisibles = () => { const v = new Set(ETAPES.map(e => e[0])); return toutesEtapes().filter(e => v.has(e[0])); };
  const libEtape = k => lib(toutesEtapes(), k);
  /* Une étape existe si elle existe dans N'IMPORTE QUEL pipeline (pas seulement le pipeline affiché) :
     sinon changer de pipeline actif puis recharger effaçait la cible des règles des autres pipelines. */
  const etapeOk = k => toutesEtapes().some(e => e[0] === k) || (typeof toutesEtapesCles === 'function' && toutesEtapesCles((typeof D !== 'undefined' && D && D.reglages) || {}).has(k));
  const egal = (a, b) => sansAccents(a) === sansAccents(b);
  const court = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  function defDecl(t) {
    return ({ etape: { type: t, vers: '', depuis: '' }, 'contact-cree': { type: t, origine: 'manuel' }, tag: { type: t, tag: '' }, appel: { type: t, issue: '' },
      rdv: { type: t, quoi: '' }, 'tache-faite': { type: t, contient: '' }, inactif: { type: t, jours: 14, etape: '' }, 'devis-expire': { type: t, jours: 7 },
      hebergement: { type: t, jours: 30 }, anniversaire: { type: t, jours: 0 } })[t] || { type: 'etape', vers: '', depuis: '' };
  }
  function defAct(t) {
    return ({ tache: { type: t, titre: '', delai: 1, unite: 'jours', heure: '10:00', relance: false },
      message: { type: t, modele: '', titre: '', delai: 0, unite: 'jours', heure: '10:00', relance: false },
      etape: { type: t, etape: 'a-revoir' }, 'tag-ajout': { type: t, tag: '' }, 'tag-retrait': { type: t, tag: '' }, note: { type: t, texte: '' },
      cle: { type: t }, relances: { type: t }, ia: { type: t } })[t] || { type: 'note', texte: '' };
  }
  const opsDe = ch => ch === 'valeur' ? [['min', '≥']] : ch === 'tag' ? [['est', 'présent'], ['pas', 'absent']] : ch === 'cle' ? [['est', 'oui'], ['pas', 'non']] : [['est', 'est'], ['pas', "n'est pas"]];

  /* Nettoyage défensif : seule une règle bien formée entre dans D (protège contre une sauvegarde piégée). */
  function propre(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id)) return null;
    const d0 = r.declencheur || {};
    if (!DECLS.some(x => x[0] === d0.type)) return null;
    const d = defDecl(d0.type);
    Object.keys(d).forEach(k => { if (k !== 'type') d[k] = typeof d[k] === 'number' ? N(d0[k], 0, d0.type === 'anniversaire' ? 60 : 365, d[k]) : S(d0[k], 60); });
    let invalide = '';
    /* Étape supprimée : la valeur est GARDÉE (rien n'est vidé ni retiré) et la règle passe « à revoir ». */
    ['vers', 'depuis', 'etape'].forEach(k => { if (d[k] && !etapeOk(d[k])) invalide = 'étape supprimée'; });
    if ('origine' in d && !ORIGINES.some(o => o[0] === d.origine)) d.origine = 'manuel';
    if ('issue' in d && d.issue && !ISSUES.some(i => i[0] === d.issue)) d.issue = '';
    if ('quoi' in d && !RDVS.some(o => o[0] === d.quoi)) d.quoi = '';
    const conditions = (Array.isArray(r.conditions) ? r.conditions : []).slice(0, 10).filter(k => k && CHAMPS.some(x => x[0] === k.champ)).map(k => {
      const ops = opsDe(k.champ); return { champ: k.champ, op: ops.some(o => o[0] === k.op) ? k.op : ops[0][0], valeur: S(k.valeur, 80) };
    }).filter(k => { if (k.champ === 'etape' && !etapeOk(k.valeur)) { invalide = 'étape supprimée'; return !!k.valeur; } return true; });
    const actions = (Array.isArray(r.actions) ? r.actions : []).slice(0, 10).filter(a => a && ACTS.some(x => x[0] === a.type)).map(a => {
      const o = defAct(a.type);
      if ('titre' in o) o.titre = S(a.titre, 140);
      if ('texte' in o) o.texte = S(a.texte, 500);
      if ('tag' in o) o.tag = S(a.tag, 40);
      if ('modele' in o) o.modele = S(a.modele, 80);
      if ('delai' in o) { o.unite = a.unite === 'heures' ? 'heures' : 'jours'; o.delai = N(a.delai, 0, o.unite === 'heures' ? 720 : 365, o.delai); o.heure = /^\d{2}:\d{2}$/.test(a.heure || '') ? a.heure : '10:00'; o.relance = a.relance === true; }
      if ('etape' in o) o.etape = S(a.etape, 60);
      return o;
    }).filter(a => { if (a.type === 'etape' && !etapeOk(a.etape)) { invalide = 'étape supprimée'; return !!a.etape; } return true; });
    if (r.invalide && !invalide) invalide = S(r.invalide, 60);
    return { id: r.id, nom: S(r.nom, 80) || 'Règle sans nom', active: r.active === true && !invalide, ...(invalide ? { invalide } : {}), declencheur: d, conditions, actions,
      lot: r.lot === true, arret: r.arret !== false, creeLe: N(r.creeLe, 0, 1e14, Date.now()), ...(typeof r.modele === 'string' ? { modele: S(r.modele, 40) } : {}) };
  }

  /* ---------- les 8 modèles, désactivés par défaut. Aucun texte destiné à un prospect : les messages restent les modèles de Mehdi. ---------- */
  const MODELES = [
    { id: 'm-relance-devis', nom: 'Relance devis J+3 et J+7', declencheur: { type: 'etape', vers: 'devis', depuis: '' }, conditions: [],
      actions: [{ type: 'tache', titre: 'Relance devis 1 : {entreprise}', delai: 3, unite: 'jours', heure: '10:00', relance: true }, { type: 'tache', titre: 'Relance devis 2 : {entreprise}', delai: 7, unite: 'jours', heure: '10:00', relance: true }] },
    { id: 'm-relance-contacte', module: 'prospection', nom: 'Relance prospect contacté J+2 et J+4 (2 au plus)', declencheur: { type: 'etape', vers: 'contacte', depuis: '' }, conditions: [],
      actions: [{ type: 'relances' }] },
    { id: 'm-rdv-manque', nom: 'Rendez-vous manqué : relance le lendemain', declencheur: { type: 'rdv', quoi: 'manque' }, conditions: [],
      actions: [{ type: 'message', modele: '', titre: 'Relancer {entreprise} après le rendez-vous manqué', delai: 1, unite: 'jours', heure: '10:00', relance: true }] },
    { id: 'm-accueil-client', module: 'suiviProjet', nom: "Signé : tâches d'accueil client", declencheur: { type: 'etape', vers: 'signe', depuis: '' }, conditions: [],
      actions: [{ type: 'tache', titre: 'Accueil {entreprise} : demander les 5 éléments (photos, textes, inventaire, domaine, logo)', delai: 0, unite: 'jours', heure: '10:00' },
        { type: 'tache', titre: 'Accueil {entreprise} : planifier l’appel de lancement', delai: 1, unite: 'jours', heure: '10:00' }, { type: 'note', texte: 'Accueil client lancé (tâches créées par la règle)' }] },
    { id: 'm-avis-livre', nom: "Livré : demande d'avis à J+7", declencheur: { type: 'etape', vers: 'livre', depuis: '' }, conditions: [],
      actions: [{ type: 'message', modele: '', titre: 'Demander un avis à {entreprise}', delai: 7, unite: 'jours', heure: '10:00' }] },
    { id: 'm-reveiller', nom: 'Inactif 14 jours : tâche « Réveiller »', declencheur: { type: 'inactif', jours: 14, etape: '' }, conditions: [],
      actions: [{ type: 'tache', titre: 'Réveiller {entreprise} : aucune activité depuis 14 jours', delai: 0, unite: 'jours', heure: '10:00' }] },
    { id: 'm-nouveau-lead', nom: 'Nouveau lead : répondre sous 1 h', declencheur: { type: 'contact-cree', origine: 'manuel' }, conditions: [{ champ: 'etape', op: 'est', valeur: 'nouveau' }],
      actions: [{ type: 'tache', titre: 'Répondre à {entreprise} sous 1 h', delai: 1, unite: 'heures' }] },
    { id: 'm-renouvellement', module: 'suiviProjet', nom: "Fin d'hébergement : proposer le renouvellement", declencheur: { type: 'hebergement', jours: 30 }, conditions: [],
      actions: [{ type: 'message', modele: '', titre: "Proposer le renouvellement de l'hébergement à {entreprise}", delai: 0, unite: 'jours', heure: '10:00' }] }
  ].map(m => ({ ...m, modele: m.id.slice(2), active: false }));
  const pourCetEspace = m => !m.module || (typeof modules !== 'function') || modules()[m.module] !== false;

  /* ---------- état ---------- */
  function etat() {
    if (!D) return false;
    if (!Array.isArray(D.automatisations)) D.automatisations = [];
    if (!Array.isArray(D.automatisationsLog)) D.automatisationsLog = [];
    if (!Array.isArray(D.automatisationsFaites)) D.automatisationsFaites = [];
    return true;
  }
  function preparer() {
    if (!etat()) return;
    const vus = new Set();
    D.automatisations = D.automatisations.map(propre).filter(r => r && !vus.has(r.id) && vus.add(r.id));
    if (!D.automatisationsModeles) { MODELES.filter(pourCetEspace).forEach(m => { if (!vus.has(m.id)) D.automatisations.push(propre({ ...m, creeLe: Date.now() })); }); D.automatisationsModeles = 1; }
    D.automatisationsLog = D.automatisationsLog.filter(l => l && typeof l === 'object' && typeof l.id === 'string' && Number.isFinite(l.q)).slice(-MAX_LOG);
    const ids = new Set(D.contacts.map(c => c.id));
    D.automatisationsFaites = D.automatisationsFaites.filter(f => f && typeof f.id === 'string' && Number.isFinite(f.q) && vus.has(f.id.split('|')[0]) && ids.has(f.id.split('|')[1])).slice(-MAX_FAITES);
  }
  const regle = id => (D.automatisations || []).find(r => r.id === id);
  /* Étape supprimée PENDANT la session, sans recharger : une règle qui la vise s'éteint tout de suite et passe
     « à revoir » (avant : elle restait active et envoyait des contacts dans une étape fantôme). Les valeurs ne sont
     pas effacées ici ; au rechargement, propre() fait le reste comme avant. */
  function refsCassees(r) {
    const d = r.declencheur || {};
    if (['vers', 'depuis', 'etape'].some(k => d[k] && !etapeOk(d[k]))) return true;
    if ((r.conditions || []).some(k => k && k.champ === 'etape' && k.valeur && !etapeOk(k.valeur))) return true;
    return (r.actions || []).some(a => a && a.type === 'etape' && !etapeOk(a.etape));
  }
  function revalider() {
    if (!etat()) return 0;
    let n = 0;
    D.automatisations.forEach(r => {
      if (!r || !refsCassees(r) || (!r.active && r.invalide === 'étape supprimée')) return;
      const etait = r.active;
      r.active = false; r.invalide = 'étape supprimée'; n++;
      journaliser(r, null, 'Réglage', 'bloque', 'Règle ' + (etait ? 'désactivée' : 'marquée à revoir') + ' : elle vise une étape supprimée');
    });
    return n;
  }
  /* Un même fait ne relance pas une règle : tâche recochée (même tâche), tag retapé (même tag, casse comprise).
     Clé gardée dans D.automatisationsFaites : règle|contact|fait. Une clé de tag tombe dès que le tag est retiré. */
  const cleTag = t => sansAccents(String(t || '')).toLowerCase().replace(/\|/g, ' ').trim();
  function faitDe(type, x, c) {
    if (type === 'tache-faite') return x.t && typeof x.t.id === 'string' ? 'tache:' + x.t.id : '';
    if (type === 'tag') return x.tag ? 'tag:' + cleTag(x.tag) : '';
    return '';
  }
  function purgerTags() {
    if (!etat() || !D.automatisationsFaites.length) return;
    const av = D.automatisationsFaites.length;
    D.automatisationsFaites = D.automatisationsFaites.filter(f => {
      const p = f.id.split('|'); if (!p[2] || p[2].indexOf('tag:') !== 0) return true;
      const c = contact(p[1]); return !!c && (c.tags || []).some(t => 'tag:' + cleTag(t) === p.slice(2).join('|'));
    });
    return av !== D.automatisationsFaites.length;
  }
  const nouvelId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- journal d'exécution ---------- */
  let lotStats = null;
  function journaliser(r, c, evt, s, d) {
    if (lotStats && r) { const x = lotStats[r.id] = lotStats[r.id] || { r, n: 0, ok: 0, bloque: 0, erreur: 0, evt }; x.n++; x[s]++; return; }
    D.automatisationsLog.push({ id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q: Date.now(), r: r ? r.id : '', n: r ? court(r.nom, 50) : '',
      c: c ? c.id : '', e: court(evt, 70), s, d: court(d, 220) });
    if (D.automatisationsLog.length > MAX_LOG) D.automatisationsLog.splice(0, D.automatisationsLog.length - MAX_LOG);
  }

  /* ---------- textes ---------- */
  const libEtapeAff = k => lbl(libEtape(k));
  function declTexte(d) {
    switch (d.type) {
      case 'etape': return d.vers && d.depuis ? tr("l'étape passe à « {0} » depuis « {1} »", libEtapeAff(d.vers), libEtapeAff(d.depuis))
        : d.vers ? tr("l'étape passe à « {0} »", libEtapeAff(d.vers)) : d.depuis ? tr("l'étape passe (vers toute étape) depuis « {0} »", libEtapeAff(d.depuis)) : tr("l'étape passe (vers toute étape)");
      case 'contact-cree': return tr(d.origine === 'import' ? 'un contact est importé' : d.origine === 'manuel' ? 'un contact est créé à la main' : 'un contact est créé ou importé');
      case 'tag': return d.tag ? tr('le tag « {0} » est ajouté', d.tag) : tr('un tag est ajouté');
      case 'appel': return d.issue ? tr('un appel est noté avec le résultat « {0} »', lbl(lib(ISSUES, d.issue))) : tr('un appel est noté');
      case 'rdv': return tr(d.quoi ? 'un rendez-vous est ' + { fixe: 'fixé', tenu: 'tenu', manque: 'manqué' }[d.quoi] : 'un rendez-vous est fixé, tenu ou manqué');
      case 'tache-faite': return d.contient ? tr('une tâche contenant « {0} » est terminée', d.contient) : tr('une tâche est terminée');
      case 'inactif': return d.etape ? tr('aucune activité depuis {0} jours à l’étape « {1} »', d.jours, libEtapeAff(d.etape)) : tr('aucune activité depuis {0} jours (étapes actives)', d.jours);
      case 'devis-expire': return tr('un devis expire dans {0} jours ou moins', d.jours);
      case 'hebergement': return tr("l'hébergement offert finit dans {0} jours ou moins", d.jours);
      case 'anniversaire': return d.jours ? tr('{0} jours avant l’anniversaire de signature', d.jours) : tr('le jour de l’anniversaire de signature');
    }
    return '';
  }
  function condTexte(k) {
    const v = k.champ === 'etape' ? libEtapeAff(k.valeur) : k.valeur;
    if (k.champ === 'cle') return tr(k.op === 'pas' ? "n'est pas un compte clé" : 'est un compte clé');
    if (k.champ === 'valeur') return tr('valeur ≥ {0}', Number(k.valeur) || 0);
    if (k.champ === 'tag') return tr(k.op === 'pas' ? 'tag « {0} » absent' : 'tag « {0} » présent', v);
    return tr(k.op === 'pas' ? "{0} n'est pas « {1} »" : '{0} est « {1} »', lbl(lib(CHAMPS, k.champ)).toLowerCase(), v);
  }
  const delaiTexte = a => a.unite === 'heures' ? tr('dans {0} h', a.delai) : a.delai ? tr('J+{0} à {1}', a.delai, a.heure) : tr('le jour même à {0}', a.heure);
  function actTexte(a) {
    switch (a.type) {
      case 'tache': return tr(a.relance ? 'tâche « {0} » {1} (relance)' : 'tâche « {0} » {1}', lbl(a.titre || '…'), delaiTexte(a));
      case 'message': return tr(a.relance ? 'tâche « {0} » {1} (relance)' : 'tâche « {0} » {1}', titreMessageAff(a), delaiTexte(a));
      case 'etape': return tr('étape → « {0} »', libEtapeAff(a.etape));
      case 'tag-ajout': return tr('ajouter le tag « {0} »', a.tag);
      case 'tag-retrait': return tr('retirer le tag « {0} »', a.tag);
      case 'note': return tr('noter « {0} »', court(lbl(a.texte), 50));
      case 'cle': return tr('marquer compte clé');
      case 'relances': return tr('série de relances (J+2, puis J+2 après la première, puis « Perdu ? »)');
      case 'ia': return tr('action IA (désactivée)');
    }
    return '';
  }
  /* Titre de la tâche créée (donnée : toujours le texte de la règle) et son affichage dans l'interface. */
  const titreMessage = a => a.titre || (a.modele ? 'Préparer le message « ' + a.modele + ' »' : 'Choisir et préparer un message type');
  const titreMessageAff = a => a.titre ? lbl(a.titre) : a.modele ? tr('Préparer le message « {0} »', a.modele) : tr('Choisir et préparer un message type');
  const et = l => l.reduce((x, y) => tr('{0} et {1}', x, y));
  const resume = r => r.conditions.length ? tr('Quand {0} · si {1} · alors {2}', declTexte(r.declencheur), et(r.conditions.map(condTexte)), r.actions.map(actTexte).join(', ') || tr('rien'))
    : tr('Quand {0} · alors {1}', declTexte(r.declencheur), r.actions.map(actTexte).join(', ') || tr('rien'));
  function evtTexte(type, x) {
    switch (type) {
      case 'etape': return 'Étape : ' + libEtape(x.avant) + ' → ' + libEtape(x.apres);
      case 'contact-cree': return 'Contact ' + (x.origine === 'import' ? 'importé' : 'créé');
      case 'tag': return 'Tag ajouté : ' + x.tag;
      case 'appel': return 'Appel noté : ' + lib(ISSUES, (x.appel || {}).issue);
      case 'rdv': return 'Rendez-vous ' + ({ fixe: 'fixé', tenu: 'tenu', manque: 'manqué' }[x.type] || '');
      case 'tache-faite': return 'Tâche terminée : ' + ((x.t || {}).titre || '');
    }
    return type;
  }

  /* ---------- conditions ---------- */
  function testCondition(k, c) {
    const v = k.valeur, non = k.op === 'pas';
    let ok;
    switch (k.champ) {
      case 'source': ok = egal(c.source, v); break;
      case 'metier': ok = egal(metierDe(c), v); break;
      case 'pays': ok = egal(paysDe(c), v) || egal(c.pays, v); break;
      case 'ville': ok = egal(c.villeCourte, v) || egal(c.ville, v); break;
      case 'tag': ok = (c.tags || []).some(t => egal(t, v)); break;
      case 'valeur': return (Number(c.valeur) || 0) >= (Number(v) || 0);
      case 'cle': ok = !!c.cle; break;
      case 'etape': ok = c.etape === v; break;
      default: return false;
    }
    return non ? !ok : ok;
  }
  const conditionsOk = (r, c) => r.conditions.every(k => testCondition(k, c));

  /* ---------- gardes ---------- */
  function bloque(c) {
    if (c.desinscrit || estDesinscrit(c)) return 'contact désinscrit';
    if (c.alcool) return "vend de l'alcool";
    return '';
  }
  function relanceBloquee(r, c, echeance, virtuels) {
    const deja = D.taches.filter(t => t.contact === c.id && t.regle === r.id && t.relance).map(t => t.echeance).concat(virtuels);
    if (deja.length >= MAX_RELANCES) return deja.length + ' relances déjà faites par cette règle pour ce contact (2 au plus)';
    if (deja.some(e => Math.abs(e - echeance) < ECART_RELANCES)) return 'moins de 48 h après une autre relance de cette règle';
    return '';
  }
  function echeanceDe(a) {
    if (a.unite === 'heures') return Date.now() + a.delai * 36e5;
    const [h, m] = String(a.heure || '10:00').split(':').map(Number), d = new Date();
    d.setHours(h || 0, m || 0, 0, 0); d.setDate(d.getDate() + a.delai);
    return Math.max(d.getTime(), a.delai ? 0 : Date.now());
  }
  const remplir = (s, c) => remplirModele(String(s || '').replace(/\{etape\}/g, libEtape(c.etape)), c);

  /* ---------- exécution ---------- */
  let profondeur = 0, chaine = null, interne = 0;
  function dansChaine(fn) {
    const racine = !chaine;
    if (racine) chaine = { faits: new Set() };
    profondeur++;
    try { return fn(); } finally { profondeur--; if (racine) chaine = null; }
  }
  /* Une règle sur un contact. sim = true : rien n'est écrit, on décrit seulement ce qui serait fait. */
  /* Règle active = Mehdi l'a choisie : elle remplace l'automatisme fixe équivalent d'app.js pour ce contact.
     La tâche fixe est fermée (journalisé) et tacheAuto ne la recrée pas pour le même devis ou la même mise en ligne. */
  function remplacerFixe(r, c) {
    const d = r.declencheur;
    const familles = d.type === 'hebergement' ? ['hebergement'] : d.type === 'rdv' && d.quoi === 'manque' ? ['absent'] : d.type === 'etape' && d.vers === 'devis' && r.actions.some(a => a.relance) ? ['devis'] : [];
    D.taches.forEach(t => { if (t.contact === c.id && !t.fait && familles.includes(familleAuto(t.auto))) { t.fait = true; journal(c.id, 'tache', 'Tâche « ' + t.titre + ' » remplacée par la règle « ' + r.nom + ' »', true); } });
  }
  function executer(r, c, evt, sim) {
    const conds = r.conditions.map(k => ({ txt: condTexte(k), ok: testCondition(k, c) }));
    if (conds.some(x => !x.ok)) return { conds, actions: [], conditions: false };
    const virtuels = [], res = [];
    r.actions.forEach(a => {
      let out;
      try { out = action(a, r, c, sim, virtuels); } catch (e) { out = { txt: actTexte(a), ok: false, raison: 'erreur : ' + e.message }; console.warn('Automatisation', r.nom, e); }
      res.push(out);
    });
    if (!sim && r.actions.some((a, i) => (a.type === 'tache' || a.type === 'message') && res[i] && res[i].ok)) remplacerFixe(r, c);
    if (!sim) {
      const ko = res.filter(x => !x.ok);
      journaliser(r, c, evt, ko.some(x => /^erreur/.test(x.raison)) ? 'erreur' : ko.length ? 'bloque' : 'ok', res.map(x => (x.ok ? '✓ ' : '✗ ') + x.txt + (x.ok ? '' : ' (' + x.raison + ')')).join(' · '));
    }
    return { conds, actions: res, conditions: true };
  }
  function action(a, r, c, sim, virtuels) {
    const nom = 'Automatisation « ' + r.nom + ' » : ';
    switch (a.type) {
      case 'tache': case 'message': {
        const titre = court(remplir(a.type === 'message' ? titreMessage(a) : a.titre, c), 140), ech = echeanceDe(a);
        const txt = 'tâche « ' + titre + ' » le ' + fmtHeure(ech) + (a.relance ? ' (relance)' : '');
        /* aff : la même ligne pour l'écran (simulation), dans la langue de l'interface ; txt reste celui du journal. */
        const aff = tr(a.relance ? 'tâche « {0} » le {1} (relance)' : 'tâche « {0} » le {1}', court(remplir(a.type === 'message' ? titreMessageAff(a) : lbl(a.titre), c), 140), fmtHeure(ech));
        const g = (a.relance || a.type === 'message') && bloque(c);
        if (g) return { txt, aff, ok: false, raison: g };
        if (!titre) return { txt, aff, ok: false, raison: 'titre vide' };
        /* La règle repart pour le même fait (heure du rendez-vous corrigée, tag retapé…) : pas de 2e tâche identique ouverte. */
        if (D.taches.some(t => t.regle === r.id && t.contact === c.id && !t.fait && t.titre === titre)) return { txt, aff, ok: false, raison: 'la même tâche de cette règle est déjà ouverte' };
        if (a.relance) { const rb = relanceBloquee(r, c, ech, virtuels); if (rb) return { txt, aff, ok: false, raison: rb }; virtuels.push(ech); }
        if (!sim) {
          const t = { id: uid(), contact: c.id, titre, echeance: ech, fait: false, cree: Date.now(), regle: r.id };
          if (a.relance) { t.relance = true; t.etapeRelance = c.etape; }
          if (a.type === 'message') t.message = a.modele || '';
          D.taches.push(t); if (a.relance) virtuels.pop();
          journal(c.id, 'tache', nom + titre + ' (' + fmtDate(ech) + ')', true);
        }
        return { txt, aff, ok: true };
      }
      case 'etape': {
        const txt = 'étape → « ' + libEtape(a.etape) + ' »';
        if (!etapeOk(a.etape)) return { txt, ok: false, raison: 'étape supprimée' };
        if (c.etape === a.etape) return { txt, ok: false, raison: 'déjà à cette étape' };
        if (!sim) { interne++; try { changerEtape(c, a.etape, true, true); } finally { interne--; } }
        return { txt, ok: true };
      }
      case 'tag-ajout': case 'tag-retrait': {
        const tag = court(remplir(a.tag, c), 40), ajout = a.type === 'tag-ajout', a1 = (c.tags || []).some(t => egal(t, tag));
        const txt = (ajout ? 'tag ajouté : « ' : 'tag retiré : « ') + tag + ' »';
        if (!tag) return { txt, ok: false, raison: 'tag vide' };
        if (ajout === a1) return { txt, ok: false, raison: ajout ? 'déjà présent' : 'absent' };
        if (!sim) {
          c.tags = ajout ? [...(c.tags || []), tag] : (c.tags || []).filter(t => !egal(t, tag));
          journal(c.id, 'note', nom + txt, true);
          if (ajout) { interne++; try { CRM.emit('tag', { c, tag }); } finally { interne--; } }
        }
        return { txt, ok: true };
      }
      case 'note': {
        const texte = court(remplir(a.texte, c), 500), txt = 'note : « ' + court(texte, 60) + ' »';
        if (!texte) return { txt, ok: false, raison: 'texte vide' };
        if (!sim) journal(c.id, 'note', nom + texte, true);
        return { txt, ok: true };
      }
      case 'cle': {
        const txt = 'marqué compte clé';
        if (c.cle) return { txt, ok: false, raison: 'déjà compte clé' };
        if (!sim) { c.cle = true; journal(c.id, 'note', nom + txt, true); }
        return { txt, ok: true };
      }
      case 'relances': {
        const txt = 'série de relances : relance 1 le ' + fmtDate(a10h(2)) + ', relance 2 deux jours après la première';
        if (!peutContacter(c)) return { txt, ok: false, raison: raisonExclusion(c) || 'contact perdu' };
        if (serieExiste(c)) return { txt, ok: false, raison: 'série déjà faite ou en cours (2 relances au plus)' };
        if (!sim) demarrerRelances(c, false);
        return { txt, ok: true };
      }
      case 'ia':
        /* Point d'extension désactivé : voir IA_ACTIVE en tête de fichier. */
        return { txt: 'action IA', ok: false, raison: IA_ACTIVE ? 'non branchée' : 'désactivée : aucune IA ni API payante' };
    }
    return { txt: a.type, ok: false, raison: 'action inconnue' };
  }
  function correspond(r, type, x) {
    const d = r.declencheur;
    switch (type) {
      case 'etape': return (!d.vers || d.vers === x.apres) && (!d.depuis || d.depuis === x.avant);
      case 'contact-cree': return !d.origine || d.origine === x.origine;
      case 'tag': return !d.tag || egal(d.tag, x.tag);
      case 'appel': return !d.issue || d.issue === (x.appel || {}).issue;
      case 'rdv': return !d.quoi || d.quoi === x.type;
      case 'tache-faite': return !d.contient || sansAccents((x.t || {}).titre).includes(sansAccents(d.contient));
    }
    return false;
  }
  function traiter(type, x, c, regles) {
    let n = 0;
    dansChaine(() => {
      const ok = regles.filter(r => correspond(r, type, x));
      if (!ok.length) return;
      if (profondeur > PROFONDEUR_MAX) { ok.forEach(r => journaliser(r, c, evtTexte(type, x), 'bloque', 'Anti-boucle : chaîne arrêtée à la profondeur ' + PROFONDEUR_MAX)); return; }
      ok.forEach(r => {
        const k = r.id + '|' + c.id;
        if (chaine.faits.has(k)) { journaliser(r, c, evtTexte(type, x), 'bloque', 'Anti-boucle : déjà exécutée pour cet événement'); return; }
        chaine.faits.add(k); executer(r, c, evtTexte(type, x), false); n++;
      });
    });
    return n;
  }
  /* Le contact a répondu (appel où quelqu'un a décroché) ou a quitté l'étape de la relance : les relances de la règle s'arrêtent. */
  function arreterRelances(type, x, c) {
    const fin = D.taches.filter(t => t.contact === c.id && t.regle && t.relance && !t.fait && (regle(t.regle) || {}).arret !== false &&
      (type === 'appel' ? JOINTS.includes((x.appel || {}).issue) : t.etapeRelance && t.etapeRelance !== x.apres));
    fin.forEach(t => { t.fait = true; journaliser(regle(t.regle), c, evtTexte(type, x), 'ok', 'Relance arrêtée : « ' + t.titre + ' »'); });
    const serie = type === 'appel' ? (JOINTS.includes((x.appel || {}).issue) ? fermerRelances(c, 'joint au téléphone (' + nomIssue(x.appel.issue) + ')') : []) : fermerRelances(c, 'étape passée à « ' + libEtape(x.apres) + ' »');
    if (type === 'etape' && Array.isArray(x.fermees)) x.fermees.push(...fin.map(t => t.id), ...serie);   /* « Annuler » les rouvre */
    if (fin.length) journal(c.id, 'tache', fin.length + ' relance' + (fin.length > 1 ? 's' : '') + ' automatique' + (fin.length > 1 ? 's' : '') + ' fermée' + (fin.length > 1 ? 's' : '') + ' (' + (type === 'appel' ? 'contact joint' : 'étape changée') + ')', true);
  }

  /* ---------- événements de l'app ---------- */
  const file = []; let fileProgrammee = false;
  function surEvenement(type, x) {
    if (!etat()) return;
    const c = type === 'tache-faite' ? (x.t && x.t.contact ? contact(x.t.contact) : null) : x.c;
    if (!c || !D.contacts.includes(c)) return;   /* tâche sans client, contact supprimé : rien */
    if (type === 'etape' || type === 'appel') arreterRelances(type, x, c);
    revalider();
    if (!D.automatisations.some(r => r.active && r.declencheur.type === type)) return;
    const enLot = (type === 'etape' && x.lot && !interne) || (type === 'contact-cree' && x.origine === 'import');
    if (enLot) { file.push({ type, x: { ...x }, c }); if (!fileProgrammee) { fileProgrammee = true; queueMicrotask(viderFile); } return; }
    /* Tag déjà présent sous une autre casse (« VIP » alors que « vip » y est) : ce n'est pas un nouveau tag. */
    if (type === 'tag' && (c.tags || []).filter(t => cleTag(t) === cleTag(x.tag)).length > 1) return;
    let regles = D.automatisations.filter(r => r.active && r.declencheur.type === type);
    const fait = faitDe(type, x, c);
    if (fait) {
      const faites = new Set(D.automatisationsFaites.map(f => f.id));
      regles = regles.filter(r => {
        if (!faites.has(r.id + '|' + c.id + '|' + fait)) return true;
        if (correspond(r, type, x)) journaliser(r, c, evtTexte(type, x), 'bloque', 'Déjà exécutée pour ce fait : rien de refait');
        return false;
      });
    }
    traiter(type, x, c, regles);
    if (fait) regles.filter(r => correspond(r, type, x)).forEach(r => D.automatisationsFaites.push({ id: r.id + '|' + c.id + '|' + fait, q: Date.now() }));
    if (D.automatisationsFaites.length > MAX_FAITES) D.automatisationsFaites.splice(0, D.automatisationsFaites.length - MAX_FAITES);
  }
  /* Changement en lot ou import : traité d'un seul passage après la boucle de l'app, un seul enregistrement, une ligne de journal par règle.
     Un « lot » d'un seul contact (ex. date d'envoi du devis saisie dans la fiche) est traité comme un changement simple. */
  function viderFile() {
    fileProgrammee = false;
    const lots = file.splice(0); if (!lots.length || !etat()) return;
    const groupe = lots.length > 1, compte = {}, limites = new Set();
    let n = 0;
    lotStats = groupe ? {} : null;
    try {
      lots.forEach(({ type, x, c }) => {
        if (!D.contacts.includes(c)) return;
        const regles = D.automatisations.filter(r => r.active && r.declencheur.type === type && (!groupe || type !== 'etape' || r.lot)).filter(r => {
          if ((compte[r.id] || 0) >= MAX_LOT) { limites.add(r); return false; } compte[r.id] = (compte[r.id] || 0) + 1; return true; });
        if (regles.length) n += traiter(type, x, c, regles);
      });
    } finally {
      const st = lotStats; lotStats = null;
      if (st) Object.values(st).forEach(s => journaliser(s.r, null, 'En lot (' + lots.length + ' contacts)', s.erreur ? 'erreur' : s.bloque ? 'bloque' : 'ok',
        s.n + ' contact' + (s.n > 1 ? 's' : '') + ' traité' + (s.n > 1 ? 's' : '') + ' · ' + s.ok + ' sans blocage · ' + s.bloque + ' avec une action bloquée' + (s.erreur ? ' · ' + s.erreur + ' en erreur' : '')));
      limites.forEach(r => journaliser(r, null, 'En lot', 'bloque', 'Limite de ' + MAX_LOT + ' contacts par lot atteinte : le reste n’a pas été traité'));
    }
    if (n || limites.size) { sauver(); route(); }
  }
  ['etape', 'contact-cree', 'tag', 'appel', 'rdv', 'tache-faite'].forEach(nom => CRM.on(nom, x => surEvenement(nom, x)));

  /* ---------- déclencheurs de délai : au chargement et toutes les 10 minutes ---------- */
  function derniereActivite() {
    const m = new Map();
    D.contacts.forEach(c => m.set(c.id, Math.max(Number(c.maj) || 0, Number(c.cree) || 0)));
    D.evenements.forEach(e => { if (!e.auto && m.has(e.contact) && e.quand > m.get(e.contact)) m.set(e.contact, e.quand); });
    return m;
  }
  /* Renvoie la clé de période si le délai est dû pour ce contact, sinon une raison (pour la simulation). */
  function periode(r, c, act) {
    const d = r.declencheur, n = Date.now(), p = c.projet || {};
    switch (d.type) {
      case 'inactif': {
        const etapes = d.etape ? [d.etape] : ACTIFS;
        if (!etapes.includes(c.etape)) return { non: 'étape « ' + libEtape(c.etape) + ' » non concernée' };
        if (D.taches.some(t => t.contact === c.id && !t.fait)) return { non: 'une tâche est déjà prévue' };
        const a = act.get(c.id) || 0, j = Math.floor((n - a) / JOUR);
        return j >= d.jours ? { cle: 'act' + a, txt: 'inactif depuis ' + j + ' j' } : { non: 'activité il y a ' + j + ' j' };
      }
      case 'devis-expire': {
        if (c.etape !== 'devis' || !p.devisEnvoi || p.acomptePaye) return { non: 'pas de devis en attente' };
        const j = Math.ceil((finDevis(p) - n) / JOUR);
        return j >= 0 && j <= d.jours ? { cle: 'devis' + (p.devisNum || '') + ':' + p.devisEnvoi + ':' + (p.devisValidite ?? 30), txt: 'devis qui expire dans ' + j + ' j' } : { non: j < 0 ? 'devis déjà expiré' : 'devis qui expire dans ' + j + ' j' };
      }
      case 'hebergement': {
        if (!p.miseEnLigne || !(Number(p.hebergementMois ?? 12) > 0) || p.hebergementTraite || c.etape === 'perdu') return { non: 'pas d’hébergement offert en cours' };
        const j = Math.ceil((finHebergement(p) - n) / JOUR);
        return j >= -30 && j <= d.jours ? { cle: 'heb' + p.miseEnLigne + ':' + p.hebergementMois, txt: 'hébergement qui finit dans ' + j + ' j' } : { non: 'hébergement qui finit dans ' + j + ' j' };
      }
      case 'anniversaire': {
        if (!c.signeLe || c.etape === 'perdu') return { non: 'pas de date de signature' };
        const s = new Date(c.signeLe), auj = debutJour(n);
        for (const an of [new Date(n).getFullYear(), new Date(n).getFullYear() + 1]) {
          if (an <= s.getFullYear()) continue;
          const t = new Date(s); t.setFullYear(an); const j = Math.round((debutJour(t) - auj) / JOUR);
          if (j >= 0 && j <= d.jours) return { cle: 'an' + an, txt: (an - s.getFullYear()) + ' an' + (an - s.getFullYear() > 1 ? 's' : '') + ' de signature' + (j ? ' dans ' + j + ' j' : " aujourd'hui") };
        }
        return { non: 'anniversaire pas encore dans la fenêtre' };
      }
    }
    return { non: 'déclencheur sans délai' };
  }
  function scanDelais() {
    if (!etat()) return 0;
    revalider();
    const regles = D.automatisations.filter(r => r.active && DELAIS.includes(r.declencheur.type));
    if (!regles.length) return 0;
    const faites = new Set(D.automatisationsFaites.map(f => f.id)), act = derniereActivite();
    let n = 0;
    regles.forEach(r => {
      let k = 0, limite = false;
      D.contacts.forEach(c => {
        if (!D.contacts.includes(c)) return;
        const p = periode(r, c, act); if (!p.cle) return;
        const id = r.id + '|' + c.id + '|' + p.cle;
        if (faites.has(id) || !conditionsOk(r, c)) return;
        if (k >= MAX_PAR_PASSE) { limite = true; return; }
        k++; n++;
        dansChaine(() => { chaine.faits.add(r.id + '|' + c.id); executer(r, c, court(p.txt, 70), false); });
        faites.add(id); D.automatisationsFaites.push({ id, q: Date.now() });
      });
      if (limite) journaliser(r, null, 'Passage des délais', 'bloque', 'Limite de ' + MAX_PAR_PASSE + ' contacts par passage : la suite au prochain passage (10 min)');
    });
    if (D.automatisationsFaites.length > MAX_FAITES) D.automatisationsFaites.splice(0, D.automatisationsFaites.length - MAX_FAITES);
    return n;
  }
  function compterDus(r) {
    const act = derniereActivite(), faites = new Set(D.automatisationsFaites.map(f => f.id));
    return D.contacts.filter(c => { const p = periode(r, c, act); return p.cle && !faites.has(r.id + '|' + c.id + '|' + p.cle) && conditionsOk(r, c); }).length;
  }
  let minuteur = null;
  function demarrer() {
    if (minuteur) return;
    minuteur = setInterval(() => { if (document.visibilityState === 'visible' && scanDelais()) sauver(); }, INTERVALLE);
  }
  CRM.on('chargement', () => { preparer(); scanDelais(); demarrer(); });

  /* ---------- simulation ---------- */
  function simuler(r, c) {
    const d = r.declencheur;
    let decl;
    if (DELAIS.includes(d.type)) {
      const p = periode(r, c, derniereActivite());
      decl = p.cle ? (D.automatisationsFaites.some(f => f.id === r.id + '|' + c.id + '|' + p.cle) ? { ok: false, txt: 'Déjà exécutée pour cette période (' + p.txt + ')' } : { ok: true, txt: 'Dû maintenant : ' + p.txt }) : { ok: false, txt: 'Pas dû maintenant : ' + p.non };
    } else decl = { ok: true, txt: "Simulation : on suppose que l'événement vient d'avoir lieu pour ce contact." };
    const res = executer(r, c, 'Simulation', true);
    return { decl, ...res, active: r.active };
  }

  /* ---------- série de relances J+2 / J+4, score, doublons : repris de la proposition du testeur 7 (vague 3, annexe V3-B) ----------
     La série démarre par l'action « Lancer la série de relances » (modèle « Relance prospect contacté ») ou par le bouton de la fiche. */
  const SERIE = ['relance1', 'relance2', 'cloture'];
  const a10h = j => debutJour(Date.now() + j * JOUR) + 10 * 36e5;
  const serieExiste = c => D.taches.some(t => t.contact === c.id && SERIE.includes(familleAuto(t.auto)));
  function fermerRelances(c, pourquoi) {
    const fermees = [];
    D.taches.forEach(t => { if (t.contact === c.id && !t.fait && SERIE.includes(familleAuto(t.auto))) { t.fait = true; fermees.push(t.id); } });
    if (fermees.length) journal(c.id, 'tache', fermees.length + ' relance' + (fermees.length > 1 ? 's' : '') + ' arrêtée' + (fermees.length > 1 ? 's' : '') + ' : ' + pourquoi, true);
    return fermees;
  }
  function demarrerRelances(c, manuel) {
    if (!peutContacter(c)) { if (manuel) toast(raisonExclusion(c) || 'Contact perdu : aucune relance'); return false; }
    if (serieExiste(c)) { if (manuel) toast('Série déjà faite ou en cours : 2 relances au plus'); return false; }
    tacheAuto(c, 'relance1', 'Relance 1 sur 2 : ' + nomContact(c), a10h(2));
    journal(c.id, 'tache', 'Relance 1 planifiée dans 2 jours (la relance 2 suivra 2 jours après)', true);
    return true;
  }
  /* Une relance est faite (tâche cochée, ou message préparé à la date prévue) : la suivante est planifiée. */
  function relanceFaite(c, t) {
    const f = familleAuto(t && t.auto);
    if (!c || !['relance1', 'relance2'].includes(f) || !peutContacter(c)) return;
    if (f === 'relance1') tacheAuto(c, 'relance2', 'Relance 2 sur 2, la dernière : ' + nomContact(c), a10h(2));
    else tacheAuto(c, 'cloture', 'Sans réponse après 2 relances : passer en Perdu ?', a10h(2));
    journal(c.id, 'tache', f === 'relance1' ? 'Relance 1 faite : relance 2 dans 2 jours' : 'Relance 2 faite : fin de la série', true);
  }
  /* Rattrapage : contactés, relançables, sans aucune tâche ouverte et sans série déjà faite. */
  const contactesSansRelance = () => D.contacts.filter(c => c.etape === 'contacte' && peutContacter(c) && !serieExiste(c) && !D.taches.some(t => t.contact === c.id && !t.fait));
  function planifierRelancesManquantes() {
    let n = 0;
    contactesSansRelance().forEach(c => {
      const jours = Math.floor((Date.now() - (c.maj || c.cree || Date.now())) / JOUR);
      if (jours > 6) { tacheAuto(c, 'cloture', 'Contacté il y a ' + jours + ' j, sans réponse : dernière relance ou Perdu ?', a10h(0)); journal(c.id, 'tache', 'Décision demandée : dernière relance ou Perdu', true); }
      else { tacheAuto(c, 'relance1', 'Relance 1 sur 2 : ' + nomContact(c), Math.max(a10h(0), debutJour((c.maj || Date.now()) + 2 * JOUR) + 10 * 36e5)); journal(c.id, 'tache', 'Relance 1 planifiée', true); }
      n++;
    });
    sauver(); route(); toast(n + ' contact' + (n > 1 ? 's' : '') + ' planifié' + (n > 1 ? 's' : ''));
  }
  CRM.on('tache-faite', ({ t }) => { if (t && t.contact) relanceFaite(contact(t.contact), t); });
  /* Message type préparé (copié, WhatsApp ou e-mail ouvert) : la relance due de la série et la tâche « message » due d'une règle sont faites. */
  CRM.on('message', ({ c }) => {
    if (!c || !etat()) return;
    const fin = debutJour(Date.now()) + JOUR;
    const due = D.taches.find(t => t.contact === c.id && !t.fait && ['relance1', 'relance2'].includes(familleAuto(t.auto)) && t.echeance < fin);
    if (due) { due.fait = true; journal(c.id, 'tache', 'Tâche terminée : ' + due.titre, true); relanceFaite(c, due); }
    const m = D.taches.find(t => t.contact === c.id && !t.fait && t.regle && t.message !== undefined && t.echeance < fin);
    if (m) { m.fait = true; journal(c.id, 'tache', 'Tâche terminée : ' + m.titre + ' (message préparé)', true); }
  });

  const FUSEAUX = { 'maroc': 'Africa/Casablanca', 'france': 'Europe/Paris', 'belgique': 'Europe/Brussels', 'suisse': 'Europe/Zurich', 'emirats arabes unis': 'Asia/Dubai', 'emirats': 'Asia/Dubai', 'uae': 'Asia/Dubai', 'dubai': 'Asia/Dubai', 'royaume-uni': 'Europe/London', 'uk': 'Europe/London', 'liban': 'Asia/Beirut' };
  const US_FLORIDE = ['239', '305', '321', '352', '386', '407', '448', '561', '656', '689', '727', '754', '772', '786', '813', '850', '863', '904', '941', '954'];
  const US_ZONES = { 'America/New_York': ['201', '202', '212', '215', '267', '332', '347', '404', '470', '516', '617', '646', '678', '718', '770', '843', '857', '914', '917', '929', '973'],
    'America/Chicago': ['214', '281', '312', '469', '512', '615', '630', '708', '713', '773', '832', '847', '872', '972'],
    'America/Los_Angeles': ['206', '213', '310', '323', '408', '415', '424', '626', '628', '650', '702', '818'] };
  const formats = new Map();
  function heureLocale(c) {
    const pays = sansAccents(paysDe(c));
    let tz = FUSEAUX[pays];
    if (!tz && /etats-unis|usa|united states/.test(pays)) {
      const d = premierTel(c).replace(/\D/g, ''), ind = d.startsWith('1') ? d.slice(1, 4) : d.slice(0, 3);
      if (US_FLORIDE.includes(ind)) return { exclu: true, appelable: false, raison: 'Floride : aucun appel' };
      tz = Object.keys(US_ZONES).find(z => US_ZONES[z].includes(ind));
    }
    if (!tz) return null;
    if (!formats.has(tz)) formats.set(tz, new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }));
    const h = Number(formats.get(tz).format(new Date())) % 24;
    return { tz, h, appelable: h >= 9 && h < 17 };
  }
  /* Score de priorité par règles, sans IA : il ne lit que des champs remplis. */
  function score(c) {
    if (!peutContacter(c)) return { n: 0, pourquoi: [raisonExclusion(c) || 'Contact perdu'] };
    let n = 0; const pourquoi = [];
    const ajoute = (v, t) => { n += v; pourquoi.push((v > 0 ? '+' : '') + v + ' ' + t); };
    if (c.cle) ajoute(25, 'compte clé');
    const pr = String(c.priorite || '').trim(), num = Number(pr);
    if (/^a/i.test(pr) || (num >= 1 && num <= 5)) ajoute(20, 'priorité A');
    else if (/^b/i.test(pr) || (num >= 6 && num <= 10)) ajoute(10, 'priorité B');
    else if (/hors cible/i.test(pr)) ajoute(-30, 'hors cible');
    if (c.telephone || c.email || c.instagram) ajoute(15, 'joignable'); else ajoute(-20, 'aucun moyen de contact');
    if ((c.tags || []).some(t => /whatsapp/i.test(t))) ajoute(5, 'WhatsApp confirmé');
    const h = heureLocale(c);
    if (h && h.exclu) ajoute(-15, h.raison); else if (h && h.appelable && c.telephone) ajoute(10, 'appelable maintenant (' + h.h + ' h chez lui)');
    if (D.taches.some(t => t.contact === c.id && !t.fait && t.echeance < debutJour(Date.now()) + JOUR)) ajoute(20, 'action due aujourd’hui');
    if (Number(c.valeur) > 0) ajoute(10, 'valeur estimée');
    if (Date.now() - (c.maj || c.cree || 0) > 14 * JOUR) ajoute(-10, 'rien depuis 14 jours');
    return { n: Math.max(0, Math.min(100, n)), pourquoi };
  }
  const appelable = c => !!(heureLocale(c) || {}).appelable;
  const CLE_APPELABLES = 'wkcrm-appelables';
  let seulementAppelables = (() => { try { return localStorage.getItem(CLE_APPELABLES) === '1'; } catch (e) { return false; } })();

  function cleSite(c) {
    if (!c.site) return '';
    try { const u = new URL(/^https?:/i.test(c.site) ? c.site : 'https://' + c.site); return 'site:' + u.hostname.replace(/^www\./, '').toLowerCase() + u.pathname.replace(/\/+$/, '').toLowerCase(); } catch (e) { return ''; }
  }
  function groupesDoublons() {
    const ignores = new Set(D.pasDoublons || []), par = new Map(), parent = new Map(), raisons = new Map();
    const racine = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const nature = k => k.startsWith('tel:') ? 'téléphone' : k.startsWith('site:') ? 'site' : k.startsWith('@') ? 'Instagram' : 'e-mail';
    D.contacts.forEach(c => { parent.set(c.id, c.id); [...new Set([...clesContact(c), cleSite(c)].filter(Boolean))].forEach(k => { if (!par.has(k)) par.set(k, []); par.get(k).push(c.id); }); });
    par.forEach((ids, k) => {
      if (ids.length < 2) return;
      ids.slice(1).forEach(id => { const a = racine(ids[0]), b = racine(id); if (a !== b) parent.set(b, a); });
      ids.forEach(id => { if (!raisons.has(id)) raisons.set(id, new Set()); raisons.get(id).add(nature(k)); });
    });
    const g = new Map();
    D.contacts.forEach(c => { const r = racine(c.id); if (!g.has(r)) g.set(r, []); g.get(r).push(c); });
    return [...g.values()].filter(l => l.length > 1)
      .map(l => l.sort((a, b) => (a.cree || 0) - (b.cree || 0)))
      .map(l => ({ contacts: l, cle: l.map(c => c.id).sort().join('|'), raisons: [...new Set(l.flatMap(c => [...(raisons.get(c.id) || [])]))] }))
      .filter(g2 => !ignores.has(g2.cle));
  }
  /* Garde g, absorbe a : complète sans écraser, rattache tout l'historique, puis supprime a. Jamais sans le clic de Mehdi. */
  function fusionner(g, a) {
    ['nom', 'entreprise', 'email', 'telephone', 'instagram', 'site', 'ville', 'villeCourte', 'pays', 'metier', 'priorite', 'pointCle'].forEach(k => { if (!g[k] && a[k]) g[k] = a[k]; });
    g.tags = [...new Set([...(g.tags || []), ...(a.tags || [])])];
    if (a.perso && typeof a.perso === 'object') { g.perso = g.perso && typeof g.perso === 'object' ? g.perso : {};
      Object.entries(a.perso).forEach(([k, v]) => { if (g.perso[k] == null || g.perso[k] === '') g.perso[k] = v; }); }
    if (a.notes && !String(g.notes || '').includes(a.notes)) g.notes = (String(g.notes || '') + '\n' + a.notes).trim();
    ['cle', 'accord', 'desinscrit', 'alcool'].forEach(k => { g[k] = !!(g[k] || a[k]); });
    if (!(Number(g.valeur) > 0) && Number(a.valeur) > 0) { g.valeur = a.valeur; g.devise = a.devise; }
    const o = k => toutesEtapes().findIndex(e => e[0] === k);
    if (g.etape === 'perdu' && a.etape !== 'perdu') g.etape = a.etape;
    else if (a.etape !== 'perdu' && o(a.etape) > o(g.etape)) g.etape = a.etape;
    const passes = [...(g.projetsPasses || []), ...(a.projetsPasses || [])];
    if (!g.projet && a.projet) g.projet = a.projet;
    else if (g.projet && a.projet) passes.push({ ...a.projet, valeur: a.valeur, devise: a.devise, archiveLe: versIso(Date.now()) });
    if (passes.length) g.projetsPasses = passes;
    if (!g.rdv && a.rdv) g.rdv = a.rdv;
    ['taches', 'evenements', 'appels'].forEach(k => D[k].forEach(x => { if (x.contact === a.id) x.contact = g.id; }));
    g.cree = Math.min(g.cree || Date.now(), a.cree || Date.now()); g.maj = Date.now();
    D.contacts = D.contacts.filter(x => x.id !== a.id);
    if (g.desinscrit) { const dej = new Set(D.desinscrits.map(x => normaliserCle(x))); clesContact(g).forEach(k => { if (!dej.has(k)) D.desinscrits.push(k); }); }
    FC.sel.delete(a.id);
    journal(g.id, 'note', 'Fiche fusionnée avec un doublon : ' + nomContact(a));
  }
  function modaleDoublons() {
    const gs = groupesDoublons();
    $('#modale').innerHTML = `<h2 data-doublons-modale>Doublons probables · ${gs.length}</h2>
      <p class="vide" style="padding:0 0 10px">Rien n'est fusionné sans ton clic. La fiche la plus ancienne est gardée ; ses champs vides sont complétés, rien n'est écrasé ; tâches, notes et appels passent sur elle.</p>
      <div class="liste">${gs.map(g => `<div class="ligne" style="flex-wrap:wrap"><div class="ligne__t"><b>${g.contacts.map(c => esc(nomContact(c)) + ' <small>(' + esc(libEtape(c.etape)) + ')</small>').join(' + ')}</b><small>En commun : ${esc(g.raisons.join(', '))}</small></div>
        <button class="btn btn--petit btn--lime" data-fusion="${esc(g.cle)}">Fusionner</button><button class="btn btn--petit" data-pas-doublon="${esc(g.cle)}">Pas un doublon</button></div>`).join('') || '<p class="vide">Aucun doublon probable.</p>'}</div>
      <div class="actions" style="margin-top:10px"><button class="btn" data-fermer>Fermer</button></div>`;
    $('#voile').hidden = false;
  }
  function fusionnerGroupe(cle) {
    const l = cle.split('|').map(contact).filter(Boolean).sort((a, b) => (a.cree || 0) - (b.cree || 0));
    if (l.length < 2) return;
    if (!confirm('Fusionner ' + l.length + ' fiches dans « ' + nomContact(l[0]) + ' » ?\nLes autres fiches seront supprimées ; leurs tâches, notes et appels passent sur la fiche gardée.')) return;
    const avant = JSON.stringify(D);
    l.slice(1).forEach(a => fusionner(l[0], a));
    if (l[0].projet) automatismes(l[0]);
    sauver(); route(); modaleDoublons();
    toastAction('Fiches fusionnées', 'Annuler', () => { D = nettoyer(JSON.parse(avant)); migrerAppels(); sauver(); route();
      /* La fenêtre Doublons encore ouverte montre de nouveau les fiches rétablies. */
      if (!$('#voile').hidden && $('#modale [data-doublons-modale]')) modaleDoublons(); });
  }

  /* Ajouts aux pages de l'app, après chaque rendu. */
  CRM.on('rendu', ({ vue, param }) => {
    const v = $('#vue'); if (!v || !D) return;
    if (vue === 'prospection') {
      const tb = v.querySelector('table tbody'); if (!tb) return;
      const lignes = [...tb.querySelectorAll('tr')].map(tr => { const a = tr.querySelector('a[href^="#/contact/"]'), c = a && contact(a.getAttribute('href').split('/')[2]); return { tr, c, s: c ? score(c) : null }; }).filter(x => x.c);
      lignes.sort((x, y) => (y.s.n - x.s.n) || nomContact(x.c).localeCompare(nomContact(y.c)));
      let vus = 0;
      lignes.forEach(({ tr, c, s }) => {
        tr.querySelector('td').insertAdjacentHTML('afterbegin', `<span class="tag" data-score title="${esc(s.pourquoi.join(' · '))}">${s.n}</span> `);
        tr.hidden = seulementAppelables && !appelable(c); if (!tr.hidden) vus++;
        tb.appendChild(tr);
      });
      /* app.js filtre déjà TOUTE la liste avant la coupe à 100 (CRM.auto.filtreAppelables) et donne le compte
         dans data-fpr-nb. Avec un app.js plus ancien, on retombe sur les lignes affichées. */
      const nbEl = v.querySelector('[data-fpr-nb]'), total = nbEl && nbEl.dataset.fprAppelables === '1' ? Number(nbEl.dataset.fprNb) || 0 : vus;
      if (seulementAppelables && lignes.length && !vus) tb.insertAdjacentHTML('beforeend', '<tr><td colspan="5" class="vide">Personne n’est appelable maintenant parmi ces lignes (heure locale du contact).</td></tr>');
      const f = v.querySelector('.filtres');
      if (f) f.insertAdjacentHTML('beforeend', `<label class="btn" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-appelables ${seulementAppelables ? 'checked' : ''}> Appelables maintenant${seulementAppelables ? ' (' + total + ')' : ''}</label>`);
    }
    if (vue === 'suivi') {
      const k = contactesSansRelance().length, tete = v.querySelector('.tete');
      if (k && tete) tete.insertAdjacentHTML('afterend', `<div class="bandeau">${k} contacté${k > 1 ? 's' : ''} sans aucune relance prévue. <button class="btn btn--petit btn--lime" data-relances-manquantes>Planifier</button></div>`);
    }
    if (vue === 'contacts') {
      const act = v.querySelector('.tete .actions'), n = groupesDoublons().length;
      if (act) act.insertAdjacentHTML('afterbegin', `<button class="btn" data-doublons>Doublons (${n})</button>`);
    }
    if (vue === 'reglages') {
      const h = [...v.querySelectorAll('section.bloc h2')].find(x => /^Désinscrits/.test(x.textContent));
      const r = D.reglages || {};
      if (h) h.parentElement.insertAdjacentHTML('beforebegin', `<section class="bloc"><h2>Automatisations <a class="btn btn--petit" href="#/automatisations">Ouvrir</a></h2><p class="vide" style="padding-top:0">Les règles (relances, accueil client, avis…) se règlent dans la page Automatisations. Rien n'est envoyé : elles créent des tâches.</p>
        <label style="display:block;margin-top:4px"><span class="mono">Lien de la fiche d'avis (variable {lien_avis})</span><input class="champ" data-reglage-auto="lienAvis" value="${esc(r.lienAvis || '')}" placeholder="https://…"></label>
        <p class="vide" style="padding:4px 0 0">Le même lien sert aux messages types et aux demandes d'avis (bloc « Notifications et avis »).</p></section>`);
    }
    if (vue === 'contact') {
      const c = contact(param), b = v.querySelector('[data-relances]');
      if (c && b) { const n = document.createElement('button'); n.className = b.className; /* Une seule tâche est créée : la relance 2 n'est posée qu'une fois la relance 1 cochée.
           Le bouton ne promet plus les deux d'un coup. */
        n.textContent = 'Démarrer les relances (la 1re à J+2)'; n.dataset.relancesSerie = c.id; b.replaceWith(n); }
    }
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-relances-manquantes],[data-doublons],[data-fusion],[data-pas-doublon],[data-relances-serie]'); if (!t || !D) return;
    if (t.dataset.relancesManquantes !== undefined) planifierRelancesManquantes();
    else if (t.dataset.doublons !== undefined) modaleDoublons();
    else if (t.dataset.fusion) fusionnerGroupe(t.dataset.fusion);
    else if (t.dataset.pasDoublon) { D.pasDoublons = [...new Set([...(D.pasDoublons || []), t.dataset.pasDoublon])]; sauver(); modaleDoublons(); }
    else if (t.dataset.relancesSerie) { const c = contact(t.dataset.relancesSerie); if (demarrerRelances(c, true)) { sauver(); route();
      toast('Relance 1 planifiée le ' + fmtDate(a10h(2)) + ' à 10 h. La relance 2 sera planifiée 2 jours après, une fois la relance 1 faite.'); } }
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!D) return;
    if (t.matches('[data-appelables]')) { seulementAppelables = t.checked; try { localStorage.setItem(CLE_APPELABLES, t.checked ? '1' : '0'); } catch (e) {} route(); }
    else if (t.matches('[data-reglage-auto]')) {
      const k = t.dataset.reglageAuto, val = t.value.trim();
      if (k === 'lienAvis' && val && !/^https:\/\//i.test(val)) { toast('Le lien doit commencer par https://'); return; }
      D.reglages = { ...(D.reglages || {}), [k]: val };
      if (k === 'lienAvis') {
        /* Une seule clé : le bloc « Notifications et avis » lit et écrit ce même lien. */
        const av = D.reglages.avis; if (av && typeof av === 'object' && !Array.isArray(av)) D.reglages.avis = { ...av, lien: val };
        const autre = document.querySelector('[data-nf-a="lien"]'); if (autre) autre.value = val;
      }
      sauver(); toast('Réglage enregistré');
    }
  });

  /* ---------- page #/automatisations ---------- */
  let B = null, Bid = null, TEST = null;
  const sel = (path, options, val, extra = '') => `<select class="champ" data-au-path="${path}" ${extra}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const inp = (path, val, extra = '') => `<input class="champ" data-au-path="${path}" value="${esc(val)}" ${extra}>`;
  const lab = (t, html) => `<label><span class="mono">${esc(t)}</span>${html}</label>`;
  /* Une valeur absente de la liste (étape supprimée ou d'un autre pipeline) reste affichée telle quelle, jamais remplacée en silence. */
  const horsListe = v => v && !etapesVisibles().some(e => e[0] === v) ? [[v, etapeOk(v) ? libEtape(v) : 'Étape supprimée : à remplacer']] : [];
  const optsEtapes = (tous, v) => [['', tous], ...etapesVisibles(), ...horsListe(v)];

  function vAutomatisations(param) {
    if (!etat()) return '';
    if (revalider()) sauver();
    if (param) {
      if (Bid !== param) {
        const r = param === 'nouvelle' ? null : regle(param);
        if (param !== 'nouvelle' && !r) return `<a class="retour" href="#/automatisations">← Automatisations</a><p class="vide">Règle introuvable.</p>`;
        B = r ? JSON.parse(JSON.stringify(r)) : { id: '', nom: '', active: false, declencheur: defDecl('etape'), conditions: [], actions: [defAct('tache')], lot: false, arret: true };
        Bid = param;
      }
      return vueEditeur();
    }
    B = null; Bid = null;
    const rs = D.automatisations, log = D.automatisationsLog, sem = Date.now() - 7 * JOUR;
    const l7 = log.filter(l => l.q >= sem && l.r);
    const ouvertes = D.taches.filter(t => t.regle && !t.fait).length;
    const absents = MODELES.filter(pourCetEspace).filter(m => !rs.some(r => r.id === m.id));
    const titresMT = new Set((D.modeles || []).map(m => m.titre));
    const mtPerdus = r => [...new Set(r.actions.filter(a => a.type === 'message' && a.modele && !titresMT.has(a.modele)).map(a => a.modele))];
    const tagMT = r => mtPerdus(r).map(m => ' <span class="tag tag--alerte" data-au-mt-perdu>message type introuvable : ' + esc(court(m, 40)) + '</span>').join('');
    return `<div class="tete"><div><h1>Automatisations</h1><p>Quand… Si… Alors… Les règles créent des tâches, des notes et des tags. Elles n'envoient jamais rien : c'est toi qui envoies.</p></div>
      <div class="actions"><button class="btn" data-au-tester="">Tester sur un contact</button><a class="btn btn--lime" href="#/automatisations/nouvelle">+ Nouvelle règle</a></div></div>
    <div class="kpis">
      <div class="kpi kpi--lime"><span class="mono">Règles actives</span><b>${rs.filter(r => r.active).length} / ${rs.length}</b><small>désactivées par défaut</small></div>
      <div class="kpi"><span class="mono">Exécutions 7 j</span><b>${l7.filter(l => l.s === 'ok').length}</b><small>sans blocage</small></div>
      <div class="kpi ${l7.some(l => l.s === 'erreur') ? 'kpi--alerte' : ''}"><span class="mono">Bloquées 7 j</span><b>${l7.filter(l => l.s !== 'ok').length}</b><small>par une garde ou une erreur</small></div>
      <div class="kpi"><span class="mono">Tâches ouvertes</span><b>${ouvertes}</b><small>créées par les règles</small></div>
    </div>
    <section class="bloc auto-bloc"><h2>Règles <span class="tag">${rs.length}</span></h2><div class="liste">${rs.map(r => `<div class="ligne auto-regle">
      <label class="interrupteur" title="${r.active ? 'Désactiver' : 'Activer'}"><input type="checkbox" data-au-actif="${esc(r.id)}" ${r.active ? 'checked' : ''} aria-label="Règle active : ${esc(r.nom)}"><i></i></label>
      <div class="ligne__t"><b>${esc(r.nom)}${r.invalide ? ' <span class="tag tag--alerte">à revoir : ' + esc(r.invalide) + '</span>' : r.active ? '' : ' <span class="tag">désactivée</span>'}${tagMT(r)}</b><small>${esc(resume(r))}</small></div>
      <span class="auto-boutons"><button class="btn btn--petit" data-au-tester="${esc(r.id)}">Tester</button><a class="btn btn--petit" href="#/automatisations/${esc(r.id)}">Modifier</a><button class="btn btn--petit" data-au-dupliquer="${esc(r.id)}">Dupliquer</button><button class="mini" data-au-suppr="${esc(r.id)}" aria-label="Supprimer la règle ${esc(r.nom)}" title="Supprimer">×</button></span>
    </div>`).join('') || '<p class="vide">Aucune règle. Crée-en une ou ajoute un modèle.</p>'}</div></section>
    ${absents.length ? `<section class="bloc auto-bloc"><h2>Modèles à ajouter</h2><div class="liste">${absents.map(m => `<div class="ligne"><div class="ligne__t"><b>${esc(m.nom)}</b><small>${esc(resume(propre(m)))}</small></div><button class="btn btn--petit" data-au-modele="${esc(m.id)}">Ajouter</button></div>`).join('')}</div></section>` : ''}
    <section class="bloc auto-bloc"><h2>Journal d'exécution <span class="tag">${log.length} / ${MAX_LOG}</span></h2><div class="liste">${log.slice(-80).reverse().map(l => { const c = l.c ? contact(l.c) : null, r = l.r ? regle(l.r) : null;
      return `<div class="ligne auto-log"><span class="tag ${l.s === 'ok' ? 'tag--lime' : 'tag--alerte'}">${l.s === 'ok' ? 'fait' : l.s === 'bloque' ? 'bloqué' : 'erreur'}</span><div class="ligne__t"><b>${esc(r ? r.nom : l.n || 'Règle supprimée')}</b><small>${c ? `<a href="#/contact/${esc(c.id)}">${esc(nomContact(c))}</a> · ` : ''}${esc(l.e)} · ${fmtHeure(l.q)}</small><small class="auto-detail">${esc(l.d)}</small></div></div>`; }).join('') || '<p class="vide">Rien d’exécuté pour l’instant.</p>'}</div></section>
    <section class="bloc auto-bloc"><h2>Sécurités intégrées</h2>${garanties()}</section>`;
  }
  const garanties = () => `<ul class="auto-garanties">
      <li>Aucun envoi automatique : un message type devient une tâche qui ouvre la fenêtre Message type.</li>
      <li>Aucune relance ni message pour un contact désinscrit${(!window.Compte || Compte.role === 'proprietaire') ? " ou qui vend de l'alcool" : ''}.</li>
      <li>${MAX_RELANCES} relances au plus par contact et par règle, à 48 h d'écart au moins ; elles s'arrêtent quand le contact répond.</li>
      <li>Anti-boucle : une seule exécution par règle, contact et événement ; chaîne arrêtée à ${PROFONDEUR_MAX} niveaux.</li>
      <li>Délais vérifiés au chargement et toutes les 10 minutes, une seule fois par période ; ${MAX_PAR_PASSE} contacts au plus par passage.</li>
      <li>Changements en lot : ignorés, sauf règle qui l'autorise, et alors traités en un seul passage (${MAX_LOT} contacts au plus).</li></ul>`;

  function vueEditeur() {
    const d = B.declencheur, t = d.type;
    const p = [];
    if (t === 'etape') p.push(lab('Vers', sel('d.vers', optsEtapes("N'importe quelle étape", d.vers), d.vers)), lab('Depuis', sel('d.depuis', optsEtapes("N'importe quelle étape", d.depuis), d.depuis)));
    if (t === 'contact-cree') p.push(lab('Origine', sel('d.origine', ORIGINES, d.origine)));
    if (t === 'tag') p.push(lab('Tag (vide : n’importe lequel)', inp('d.tag', d.tag, 'maxlength="40"')));
    if (t === 'appel') p.push(lab('Résultat', sel('d.issue', [['', 'Tous les résultats'], ...ISSUES], d.issue)));
    if (t === 'rdv') p.push(lab('Quand le rendez-vous est', sel('d.quoi', RDVS, d.quoi)));
    if (t === 'tache-faite') p.push(lab('Titre contenant (facultatif)', inp('d.contient', d.contient, 'maxlength="60"')));
    if (['inactif', 'devis-expire', 'hebergement', 'anniversaire'].includes(t)) p.push(lab(t === 'anniversaire' ? 'Jours avant (0 = le jour même, 60 au plus)' : 'N jours (365 au plus)', inp('d.jours', d.jours, 'type="number" min="0" max="' + maxJours(t) + '" data-au-num')));
    if (t === 'inactif') p.push(lab('À l’étape', sel('d.etape', optsEtapes('Toute étape active', d.etape), d.etape)));
    const champVal = (k, i) => {
      const path = 'c.' + i + '.valeur';
      if (k.champ === 'source') return sel(path, [['', '—'], ...SOURCES.map(s => [s, s])], k.valeur);
      if (k.champ === 'metier') return sel(path, [['', '—'], ...listeMetiers().map(m => [m, m])], k.valeur);
      if (k.champ === 'etape') return sel(path, [['', '—'], ...etapesVisibles(), ...horsListe(k.valeur)], k.valeur);
      if (k.champ === 'cle') return '<span></span>';
      if (k.champ === 'valeur') return inp(path, k.valeur, 'type="number" min="0" step="100" aria-label="Valeur minimale"');
      if (k.champ === 'pays') return inp(path, k.valeur, 'list="au-pays" maxlength="80" aria-label="Pays"') + `<datalist id="au-pays">${[...new Set(D.contacts.map(paysDe))].sort().map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
      return inp(path, k.valeur, `maxlength="80" aria-label="${esc(lib(CHAMPS, k.champ))}"`);
    };
    const conds = B.conditions.map((k, i) => `<div class="auto-rangee">${sel('c.' + i + '.champ', CHAMPS, k.champ, 'aria-label="Champ"')}${sel('c.' + i + '.op', opsDe(k.champ), k.op, 'aria-label="Opérateur"')}${champVal(k, i)}<button class="mini" data-au-suppr-cond="${i}" aria-label="Retirer la condition">×</button></div>`).join('');
    const modeles = D.modeles || [];
    const acts = B.actions.map((a, i) => {
      const q = 'a.' + i + '.', f = [];
      if (a.type === 'tache') f.push(lab('Titre de la tâche', inp(q + 'titre', a.titre, 'maxlength="140" placeholder="Ex. Relancer {entreprise}"')));
      if (a.type === 'message') {
        f.push(lab('Message type', sel(q + 'modele', [['', 'À choisir au moment d’envoyer'], ...modeles.map(m => [m.titre, m.titre]), ...(a.modele && !modeles.some(m => m.titre === a.modele) ? [[a.modele, a.modele + ' (introuvable)']] : [])], a.modele)));
        f.push(lab('Titre de la tâche (facultatif)', inp(q + 'titre', a.titre, 'maxlength="140" placeholder="' + esc(titreMessage({ modele: a.modele })) + '"')));
        if (!modeles.length) f.push('<p class="vide" style="padding:0">Aucun message type pour l’instant : crée-les dans <a href="#/reglages" style="color:var(--lime)">Réglages</a>.</p>');
      }
      if (a.type === 'tache' || a.type === 'message') {
        f.push(`<div class="auto-grille">${lab('Délai', inp(q + 'delai', a.delai, 'type="number" min="0" max="' + maxDelai(a) + '" data-au-num'))}${lab('Unité', sel(q + 'unite', [['jours', 'jours (J+N)'], ['heures', 'heures']], a.unite))}${a.unite === 'heures' ? '' : lab('Heure', inp(q + 'heure', a.heure, 'type="time"'))}</div>`);
        f.push(`<label class="auto-case"><input type="checkbox" data-au-path="${q}relance" ${a.relance ? 'checked' : ''}> C'est une relance (2 au plus, 48 h d'écart, bloquée si désinscrit ou alcool)</label>`);
      }
      if (a.type === 'etape') f.push(lab('Nouvelle étape', sel(q + 'etape', [...etapesVisibles(), ...horsListe(a.etape)], a.etape)));
      if (a.type === 'tag-ajout' || a.type === 'tag-retrait') f.push(lab('Tag', inp(q + 'tag', a.tag, 'maxlength="40"')));
      if (a.type === 'note') f.push(lab('Texte de la note', `<textarea class="champ" data-au-path="${q}texte" maxlength="500" style="min-height:70px">${esc(a.texte)}</textarea>`));
      if (a.type === 'relances') f.push('<p class="vide" style="padding:0">Relance 1 à J+2 ; la relance 2 est planifiée deux jours après que la relance 1 est faite (tâche cochée ou message type préparé) ; puis une tâche « Passer en Perdu ? ». Tout s’arrête dès que le contact répond (appel où il décroche, changement d’étape). 2 relances au plus, jamais pour un contact désinscrit, qui vend de l’alcool ou perdu.</p>');
      if (a.type === 'ia') f.push('<p class="vide" style="padding:0">Point d’extension prévu, désactivé : aucune IA ni API payante. Cette action ne fait rien.</p>');
      return `<div class="auto-action"><div class="auto-action__t"><span class="mono">${i + 1}</span><select class="champ" data-au-path="${q}type" aria-label="Type d'action">${ACTS.map(([v, l]) => `<option value="${v}" ${a.type === v ? 'selected' : ''} ${v === 'ia' && !IA_ACTIVE && a.type !== 'ia' ? 'disabled' : ''}>${esc(l)}</option>`).join('')}</select><button class="mini" data-au-suppr-act="${i}" aria-label="Retirer l'action">×</button></div>${f.join('')}</div>`;
    }).join('');
    const relances = B.actions.some(a => a.relance);
    return `<a class="retour" href="#/automatisations">← Automatisations</a>
    <div class="tete"><div><h1>${Bid === 'nouvelle' ? 'Nouvelle règle' : 'Modifier la règle'}</h1><p>${B.active ? 'Règle active : les changements s’appliquent dès l’enregistrement.' : 'Règle désactivée : active-la dans la liste quand elle est prête.'}</p></div>
      <div class="actions"><button class="btn" data-au-tester-brouillon>Tester sur un contact</button><button class="btn btn--lime" data-au-enregistrer>Enregistrer</button></div></div>
    ${refsCassees(B) ? '<div class="bandeau" data-au-a-revoir>À revoir : cette règle vise une étape supprimée (marquée « Étape supprimée : à remplacer »). Choisis une autre étape, puis enregistre.</div>' : ''}
    <section class="bloc auto-bloc"><div class="champs" style="margin-top:0">${lab('Nom de la règle', inp('nom', B.nom, 'maxlength="80" placeholder="Ex. Relance après le devis"'))}</div></section>
    <section class="bloc auto-bloc"><h2><span class="auto-mot">Quand…</span></h2><div class="champs" style="margin-top:0">${lab('Déclencheur', sel('d.type', DECLS, t))}${p.length ? `<div class="champs--2">${p.join('')}</div>` : ''}
      ${t === 'etape' ? `<label class="auto-case"><input type="checkbox" data-au-path="lot" ${B.lot ? 'checked' : ''}> Aussi lors d'un changement d'étape en lot (traité en un seul passage, ${MAX_LOT} contacts au plus)</label>` : ''}
      ${t === 'contact-cree' && B.declencheur.origine !== 'manuel' ? `<p class="vide" style="padding:0">Les imports sont traités en un seul passage, ${MAX_LOT} contacts au plus par règle.</p>` : ''}
      ${DELAIS.includes(t) ? '<p class="vide" style="padding:0">Vérifié à l’ouverture du CRM et toutes les 10 minutes, une seule fois par contact et par période.</p>' : ''}</div></section>
    <section class="bloc auto-bloc"><h2><span class="auto-mot">Si…</span><button class="btn btn--petit" data-au-ajout-cond>+ Condition</button></h2>${conds ? `<div class="champs" style="margin-top:0">${conds}</div>` : '<p class="vide" style="padding:0">Aucune condition : la règle s’applique à tous les contacts.</p>'}</section>
    <section class="bloc auto-bloc"><h2><span class="auto-mot">Alors…</span><button class="btn btn--petit" data-au-ajout-act>+ Action</button></h2><div class="champs" style="margin-top:0">${acts || '<p class="vide" style="padding:0">Ajoute au moins une action.</p>'}</div>
      <p class="mono auto-variables">Variables : ${esc(VARIABLES)}</p>
      ${relances ? `<label class="auto-case" style="margin-top:10px"><input type="checkbox" data-au-path="arret" ${B.arret ? 'checked' : ''}> Arrêter les relances de cette règle quand le contact répond (appel où il décroche, ou changement d'étape)</label>` : ''}</section>
    <section class="bloc auto-bloc"><h2>Sécurités intégrées</h2>${garanties()}</section>
    <div class="actions" style="justify-content:flex-end"><a class="btn" href="#/automatisations">Annuler</a><button class="btn btn--lime" data-au-enregistrer>Enregistrer</button></div>`;
  }
  VUES.automatisations = vAutomatisations;
  vAutomatisations.apres = () => {};

  /* ---------- brouillon : modifications ---------- */
  function poser(path, v) {
    const [z, i, k] = path.split('.');
    if (z === 'nom') B.nom = v;
    else if (z === 'lot' || z === 'arret') B[z] = !!v;
    else if (z === 'd') { if (i === 'type') B.declencheur = defDecl(v); else B.declencheur[i] = v; }
    else if (z === 'c' && B.conditions[+i]) { const x = B.conditions[+i]; if (k === 'champ') { B.conditions[+i] = { champ: v, op: opsDe(v)[0][0], valeur: '' }; } else x[k] = v; }
    else if (z === 'a' && B.actions[+i]) { if (k === 'type') B.actions[+i] = defAct(v); else B.actions[+i][k] = v; }
  }
  /* Nombre : gardé tel que tapé (vide compris) ; l'enregistrement refuse le vide et annonce un plafond. */
  const valeurDe = el => el.type === 'checkbox' ? el.checked : el.dataset.auNum !== undefined ? (String(el.value).trim() === '' ? '' : Number(el.value)) : el.value;
  const maxJours = t => t === 'anniversaire' ? 60 : 365;
  const maxDelai = a => a.unite === 'heures' ? 720 : 365;
  const vide = v => v === '' || v == null || (typeof v === 'number' && !Number.isFinite(v));
  /* Ce que l'enregistrement a ramené dans les bornes, dit en clair. */
  function bornes(r) {
    const out = [], d0 = B.declencheur || {};
    if (DELAIS.includes(r.declencheur.type) && Number(d0.jours) !== r.declencheur.jours)
      out.push('nombre de jours ramené à ' + r.declencheur.jours + (Number(d0.jours) > r.declencheur.jours ? ' (le plafond)' : ''));
    r.actions.forEach((a, i) => { const b = B.actions[i]; if (!('delai' in a) || !b || Number(b.delai) === a.delai) return;
      out.push('délai de l’action ' + (i + 1) + ' ramené à ' + a.delai + (a.unite === 'heures' ? ' h' : ' jours') + (Number(b.delai) > a.delai ? ' (le plafond)' : '')); });
    return out;
  }
  function erreurs(r) {
    const e = [];
    if (!S(B.nom, 80)) e.push('Donne un nom à la règle.');
    if (!r) { e.push('Règle illisible.'); return e; }
    if (DELAIS.includes(B.declencheur.type) && vide(B.declencheur.jours)) e.push('Écris le nombre de jours (0 ou plus).');
    B.actions.forEach((a, i) => { if ((a.type === 'tache' || a.type === 'message') && vide(a.delai)) e.push('Action ' + (i + 1) + ' : écris le délai (0 ou plus).'); });
    if (!r.actions.length) e.push('Ajoute au moins une action.');
    if (B.actions.length !== r.actions.length) e.push('Une action est incomplète (étape à choisir).');
    r.actions.forEach((a, i) => {
      if (a.type === 'tache' && !a.titre) e.push('Action ' + (i + 1) + ' : écris le titre de la tâche.');
      if ((a.type === 'tag-ajout' || a.type === 'tag-retrait') && !a.tag) e.push('Action ' + (i + 1) + ' : écris le tag.');
      if (a.type === 'note' && !a.texte) e.push('Action ' + (i + 1) + ' : écris la note.');
      if (a.type === 'ia') e.push('Action ' + (i + 1) + " : l'action IA est désactivée.");
    });
    if (B.conditions.length !== r.conditions.length) e.push('Une condition est incomplète (étape à choisir).');
    r.conditions.forEach((k, i) => { if (!['cle', 'valeur'].includes(k.champ) && !k.valeur) e.push('Condition ' + (i + 1) + ' : choisis une valeur.'); });
    if (refsCassees(r)) e.push('Une étape choisie a été supprimée : remplace-la avant d’enregistrer.');
    return e;
  }
  function enregistrer() {
    const r = propre({ ...B, invalide: undefined, id: B.id || nouvelId(), creeLe: B.creeLe || Date.now() });
    const e = erreurs(r);
    if (e.length) { toast(e[0]); return; }
    const k = D.automatisations.findIndex(x => x.id === r.id), bo = bornes(r), plus = bo.length ? ' · ' + bo.join(' · ') : '';
    if (k >= 0) D.automatisations[k] = r; else D.automatisations.push(r);
    journaliser(r, null, 'Réglage', 'ok', (k >= 0 ? 'Règle modifiée' : 'Règle créée (désactivée)') + plus);
    sauver(); B = null; Bid = null; location.hash = '#/automatisations'; toast((k >= 0 ? 'Règle enregistrée' : 'Règle créée, désactivée : active-la quand elle est prête') + plus);
  }

  /* ---------- fenêtre « Tester sur un contact » ---------- */
  function modaleTest(source) {
    TEST = source;
    const rs = D.automatisations;
    $('#modale').innerHTML = `<h2>Tester sur un contact</h2><p class="vide" style="padding:0 0 4px">Simulation : rien n’est écrit, aucune tâche n’est créée.</p><div class="champs" style="margin-top:6px">
      ${source === 'brouillon' ? `<p><b>${esc(B.nom || 'Règle sans nom')}</b> <span class="tag">brouillon</span></p>` : lab('Règle', `<select class="champ" data-au-sim-regle>${rs.map(r => `<option value="${esc(r.id)}" ${r.id === source ? 'selected' : ''}>${esc(r.active ? r.nom : tr('{0} (désactivée)', lbl(r.nom)))}</option>`).join('')}</select>`)}
      ${lab('Contact', `<input class="champ" list="au-contacts" data-au-sim-contact placeholder="Nom de l'entreprise" autocomplete="off"><datalist id="au-contacts">${D.contacts.slice(0, 2000).map(c => `<option value="${esc(nomContact(c))}">`).join('')}</datalist>`)}</div>
      <div data-au-resultat class="auto-sim"></div>
      <div class="actions"><button class="btn" data-fermer>Fermer</button><button class="btn btn--lime" data-au-simuler>Simuler</button></div>`;
    $('#voile').hidden = false; const i = $('[data-au-sim-contact]'); if (i) i.focus();
  }
  function lancerSimulation() {
    const zone = $('[data-au-resultat]'); if (!zone) return;
    const nom = ($('[data-au-sim-contact]').value || '').trim().toLowerCase(), c = D.contacts.find(x => nomContact(x).toLowerCase() === nom);
    if (!c) { zone.innerHTML = '<p class="retard">Contact introuvable : choisis-le dans la liste.</p>'; return; }
    const r = TEST === 'brouillon' ? propre({ ...B, id: B.id || 'brouillon' }) : regle(($('[data-au-sim-regle]') || {}).value);
    if (!r) { zone.innerHTML = '<p class="retard">Règle incomplète ou introuvable.</p>'; return; }
    const s = simuler(r, c), li = (ok, txt) => `<li class="${ok ? 'auto-oui' : 'auto-non'}">${ok ? '✓' : '✗'} ${esc(txt)}</li>`;
    zone.innerHTML = `<p class="mono">Quand</p><ul>${li(s.decl.ok, declTexte(r.declencheur))}<li class="auto-info">${esc(s.decl.txt)}</li></ul>
      <p class="mono">Si</p><ul>${s.conds.map(x => li(x.ok, x.txt)).join('') || '<li class="auto-info">Aucune condition</li>'}</ul>
      <p class="mono">Alors</p><ul>${!s.conditions ? '<li class="auto-non">✗ Aucune action : conditions non remplies</li>' : s.actions.map(x => li(x.ok, x.ok ? (x.aff || ui(x.txt)) : tr('{0} — bloquée : {1}', x.aff || ui(x.txt), ui(x.raison)))).join('')}</ul>
      ${r.actions.some(a => a.type === 'etape' || a.type === 'tag-ajout') ? '<p class="vide" style="padding:4px 0 0">Les règles qui se déclencheraient en chaîne ne sont pas simulées.</p>' : ''}
      ${s.active || TEST === 'brouillon' ? '' : '<p class="vide" style="padding:4px 0 0">Cette règle est désactivée : rien ne se passera tant qu’elle n’est pas activée.</p>'}`;
  }

  /* ---------- tâches « Préparer le message » : bouton qui ouvre la fenêtre Message type ---------- */
  function ouvrirMessage(t) {
    const c = contact(t.contact); if (!c) { toast('Contact introuvable'); return; }
    const g = bloque(c); if (g) { toast('Message bloqué : ' + g); return; }
    modaleMessage(c.id);
    const s = $('[data-msg-modele]');
    if (s && t.message) { const i = (D.modeles || []).findIndex(m => m.titre === t.message);
      if (i >= 0) { s.value = String(i); s.dispatchEvent(new Event('change')); } else toast('Message type « ' + t.message + ' » introuvable : choisis-en un'); }
  }
  /* Après chaque rendu (une étape a pu être supprimée, un tag retiré) : règles revalidées, clés de tag purgées. */
  CRM.on('rendu', () => { if (!D || !etat()) return; const a = revalider(), b = purgerTags(); if (a || b) sauver(); });
  CRM.on('rendu', () => {
    if (!D || !Array.isArray(D.taches)) return;
    const m = new Map(D.taches.filter(t => t.message !== undefined && !t.fait).map(t => [t.id, t]));
    if (!m.size) return;
    document.querySelectorAll('.ligne--tache [data-coche], .evt-tache [data-coche]').forEach(b => {
      const t = m.get(b.dataset.coche), l = b.parentElement; if (!t || l.querySelector('[data-au-msg]')) return;
      const x = document.createElement('button'); x.className = 'btn btn--petit auto-msg'; x.dataset.auMsg = t.id; x.textContent = '✎ Message';
      const a = l.querySelector('.ligne__actions'); if (a) l.insertBefore(x, a); else l.appendChild(x);
    });
  });

  /* ---------- gestes ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-au-tester],[data-au-tester-brouillon],[data-au-dupliquer],[data-au-suppr],[data-au-modele],[data-au-ajout-cond],[data-au-suppr-cond],[data-au-ajout-act],[data-au-suppr-act],[data-au-enregistrer],[data-au-simuler],[data-au-msg]');
    if (!t || !etat()) return;
    const ds = t.dataset;
    if (ds.auMsg) { const x = D.taches.find(y => y.id === ds.auMsg); if (x) ouvrirMessage(x); }
    else if (ds.auTesterBrouillon !== undefined) modaleTest('brouillon');
    else if (ds.auTester !== undefined) { if (!D.automatisations.length) { toast('Aucune règle à tester'); return; } modaleTest(ds.auTester || D.automatisations[0].id); }
    else if (ds.auSimuler !== undefined) lancerSimulation();
    else if (ds.auDupliquer) { const r = regle(ds.auDupliquer); if (!r) return; const c = propre({ ...JSON.parse(JSON.stringify(r)), id: nouvelId(), nom: court(tr('{0} (copie)', lbl(r.nom)), 80), active: false, creeLe: Date.now() }); delete c.modele;
      D.automatisations.splice(D.automatisations.indexOf(r) + 1, 0, c); journaliser(c, null, 'Réglage', 'ok', 'Règle dupliquée (désactivée)'); sauver(); toast('Copie créée, désactivée'); route(); }
    else if (ds.auSuppr) { const r = regle(ds.auSuppr); if (!r || !confirm('Supprimer la règle « ' + r.nom + ' » ?\nLes tâches déjà créées restent. Cette suppression ne s’annule pas.')) return;
      D.automatisations = D.automatisations.filter(x => x.id !== r.id); D.automatisationsFaites = D.automatisationsFaites.filter(f => f.id.split('|')[0] !== r.id);
      journaliser(null, null, 'Réglage', 'ok', 'Règle supprimée : ' + r.nom); sauver(); toast('Règle supprimée'); route(); }
    else if (ds.auModele) { const m = MODELES.find(x => x.id === ds.auModele); if (!m || regle(m.id)) return; D.automatisations.push(propre({ ...m, creeLe: Date.now() })); sauver(); toast('Modèle ajouté, désactivé'); route(); }
    else if (!B) return;
    else if (ds.auAjoutCond !== undefined) { if (B.conditions.length >= 10) { toast('10 conditions au plus'); return; } B.conditions.push({ champ: 'source', op: 'est', valeur: '' }); route(); }
    else if (ds.auSupprCond !== undefined) { B.conditions.splice(+ds.auSupprCond, 1); route(); }
    else if (ds.auAjoutAct !== undefined) { if (B.actions.length >= 10) { toast('10 actions au plus'); return; } B.actions.push(defAct('tache')); route(); }
    else if (ds.auSupprAct !== undefined) { B.actions.splice(+ds.auSupprAct, 1); route(); }
    else if (ds.auEnregistrer !== undefined) enregistrer();
  });
  document.addEventListener('input', e => {
    const el = e.target; if (!B || !el.dataset || el.dataset.auPath === undefined || el.tagName === 'SELECT' || el.type === 'checkbox') return;
    poser(el.dataset.auPath, valeurDe(el));
  });
  document.addEventListener('change', e => {
    const el = e.target; if (!el.dataset || !etat()) return;
    if (el.dataset.auActif) {
      const r = regle(el.dataset.auActif); if (!r) return;
      if (el.checked) {
        /* Une règle « à revoir » ne se rallume pas telle quelle : sans son étape, elle partirait sur n'importe quel changement. */
        if (r.invalide || refsCassees(r)) { el.checked = false; toast('Règle à revoir (' + (r.invalide || 'étape supprimée') + ') : ouvre-la, corrige-la et enregistre avant de l’activer'); return; }
        const delai = DELAIS.includes(r.declencheur.type), n = delai ? compterDus(r) : 0;
        if (!confirm('Activer « ' + r.nom + ' » ?\n\n' + resume(r) + '\n\n' + (delai ? n + ' contact' + (n > 1 ? 's' : '') + ' concerné' + (n > 1 ? 's' : '') + ' dès maintenant' + (n > MAX_PAR_PASSE ? ' (' + MAX_PAR_PASSE + ' par passage de 10 min)' : '') + '.\n' : 'Elle s’appliquera aux prochains événements.\n') + 'Rien n’est envoyé : la règle crée des tâches et des notes.')) { el.checked = false; return; }
        r.active = true; journaliser(r, null, 'Réglage', 'ok', 'Règle activée');
        if (delai) scanDelais();
      } else { r.active = false; journaliser(r, null, 'Réglage', 'ok', 'Règle désactivée'); }
      sauver(); route(); return;
    }
    if (el.dataset.auPath !== undefined && B) { poser(el.dataset.auPath, valeurDe(el)); if (el.tagName === 'SELECT' || el.type === 'checkbox') route(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.auSimContact !== undefined) { e.preventDefault(); lancerSimulation(); } });

  /* Accès pour les tests et la console (lecture et passage des délais ; aucune action d'envoi). */
  window.Automatisations = { scanDelais, simuler: (id, cid) => { const r = regle(id), c = contact(cid); return r && c ? simuler(r, c) : null; }, modeles: MODELES.map(m => m.id), preparer, INTERVALLE };
  window.CRM.auto = { score, heureLocale, appelable, filtreAppelables: () => seulementAppelables, groupesDoublons, fusionner, fusionnerGroupe, demarrerRelances, fermerRelances, relanceFaite, contactesSansRelance, planifierRelancesManquantes };
  /* Le module peut arriver après le premier affichage : on réaffiche une fois. */
  if (typeof D !== 'undefined' && D && Array.isArray(D.contacts)) route();
})();
