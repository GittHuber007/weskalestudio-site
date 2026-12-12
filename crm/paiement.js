/* CRM Weskale · module « Paiement en ligne » (paiement.js, chargé APRÈS app.js, devis.js et catalogue.js).
   Globales d'app.js : D, esc, uid, sauver, toast, journal, contact, CRM, DEVISES. Lecture seule de window.DevisFactures (argent).
   devis.js n'est pas modifié : on lit c.documents, on injecte nos boutons dans la liste qu'il pose, et pour marquer
   une facture payée on clique SON bouton « Marquer payé » (c'est lui qui écrit, comme catalogue.js remplit son éditeur).

   Ce que fait le module :
     1. Réglages → « Encaissement en ligne » : ÉTEINT par défaut. Prestataire, pages de retour.
     2. Fiche client : « Lien de paiement » sur chaque facture, et sur l'acompte d'un devis ; état du paiement
        (en attente, payé le …, échoué, à vérifier) ; bouton pour copier le lien.
     3. Le lien est créé par la fonction Edge crm-paiement, qui relit le montant DANS l'espace : le navigateur
        ne choisit jamais le montant. Rien n'est marqué payé ici : c'est le prestataire qui confirme, signature
        vérifiée côté serveur, et le CRM ne fait que recopier ce que la base dit.

   Données écrites par ce module, et nulle part ailleurs :
     D.reglages.paiementEnLigne = { actif, fournisseur, retourOk, retourAnnule }
     c.paiements = [{ ref, docType, numero, part, cts, devise, lien, statut, cree, payeLe, payeCts, payeDevise }]
                   (copie locale de ce que la base dit ; la base reste la référence)
   Jamais touché : c.documents, D.compteurs (devis.js), D.reglages.catalogue et D.reglages.encaissement (catalogue.js).

   Sans le service de paiement (Compte.rpc ET Compte.fonction, fonction Edge crm-paiement), RIEN ne s'affiche :
   ni bloc dans les Réglages, ni bouton ni bloc sur la fiche. L'encaissement en ligne n'est pas dans l'offre
   (conditions.html) : aucun texte ne doit le promettre tant qu'il n'est pas livré. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const MAX_PAIEMENTS = 200, MAX_URL = 300, MAX_REF = 200;
  const MAX_CTS = 1e12;
  const FOURNISSEURS = [['stripe', 'Stripe'], ['cmi', 'CMI (Maroc), non disponible']];
  const URL_INSCRIPTION = /^https:\/\/connect\.stripe\.com\/[^\s"'<>]{4,600}$/;
  const STATUTS = ['en_attente', 'paye', 'echoue', 'annule', 'a_verifier'];
  const NOM_STATUT = { en_attente: 'En attente', paye: 'Payé', echoue: 'Échoué', annule: 'Annulé', a_verifier: 'À vérifier' };
  const URL_OK = /^https:\/\/[^\s"'<>]{4,300}$/;
  const NUMERO = /^[0-9]{4}-[0-9]{4,6}$/;
  const DELAI_RAFRAICHIR = 20000;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* État de l'interface seulement : rien de persistant ici. */
  const PE = { enCours: false, dernier: 0, marques: new Set(), dernierCopie: '' };
  /* Compte Stripe relié (Stripe Connect) : état relu par la fonction Edge, jamais stocké dans D. */
  const ST = { etat: null, lu: 0, enCours: false };

  /* ---------- montants : centimes entiers, jamais de flottant ---------- */
  /* Entier de centimes, ou null. Refuse 0, le négatif, un flottant, une chaîne non numérique. */
  function centimes(v) {
    let n;
    if (typeof v === 'number') { if (!Number.isSafeInteger(v)) return null; n = BigInt(v); }
    else if (typeof v === 'string' && /^[0-9]{1,15}$/.test(v)) n = BigInt(v);
    else return null;
    if (n <= 0n || n > BigInt(MAX_CTS)) return null;
    return Number(n);
  }
  const memeMontant = (a, b) => { const x = centimes(a), y = centimes(b); return x !== null && y !== null && BigInt(x) === BigInt(y); };
  const DF = () => (window.DevisFactures && typeof window.DevisFactures.argent === 'function') ? window.DevisFactures : null;
  function montantTexte(cts, devise) {
    const d = DF();
    if (d) return d.argent(cts, devise, 'fr');
    const n = Math.abs(Math.round(Number(cts) || 0));
    return Math.floor(n / 100) + ',' + String(n % 100).padStart(2, '0') + ' ' + String(devise || '');
  }
  /* Montant à payer d'un document, au centime. Même règle que la base (crm_paiement_contexte) :
     une facture se paie en entier ; sur un devis, l'acompte est l'acompte, le solde est total − acompte. */
  function montantDe(doc, part) {
    if (!doc || typeof doc !== 'object') return null;
    const tot = centimes(doc.total);
    if (tot === null) return null;
    if (doc.type === 'facture' || part === 'total' || !part) return tot;
    const aco = centimes(doc.acompte);
    if (aco === null || aco > tot) return null;
    return part === 'acompte' ? aco : centimes(tot - aco);
  }
  /* Référence : LA MÊME formule que serveur/crm-paiement/encaisseurs.js. Elle lie une ligne de la base à un document. */
  function reference(x) {
    return [String(x.docType) + '-' + String(x.numero), String(x.part || 'total'), String(x.devise), String(x.cts)].join('|');
  }

  /* ---------- données : validées au chargement et à chaque lecture, sans jamais planter ---------- */
  const txt = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '';
  function reglages() {
    if (!D || typeof D !== 'object') return null;
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    return D.reglages;
  }
  const VIDE = { actif: false, fournisseur: 'stripe', retourOk: '', retourAnnule: '' };
  function normConf(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { ...VIDE };
    const f = FOURNISSEURS.some(x => x[0] === o.fournisseur) ? o.fournisseur : 'stripe';
    const u = k => { const v = txt(o[k], MAX_URL); return URL_OK.test(v) ? v : ''; };
    return { actif: o.actif === true, fournisseur: f, retourOk: u('retourOk'), retourAnnule: u('retourAnnule') };
  }
  /* Éteint par défaut : tant que Mehdi n'a pas cliché la case, actif est faux. */
  function conf() { const r = D && D.reglages; return normConf(r && r.paiementEnLigne); }
  function ecrireConf(o) {
    const r = reglages(); if (!r) return false;
    r.paiementEnLigne = normConf(o);
    sauver();
    return true;
  }
  function normPaiement(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const numero = txt(p.numero, 40), ref = txt(p.ref, MAX_REF);
    const cts = centimes(p.cts), devise = txt(p.devise, 3);
    if (!NUMERO.test(numero) || !ref || cts === null || !/^[A-Z]{3}$/.test(devise)) return null;
    const lien = txt(p.lien, 2000);
    return {
      ref, docType: p.docType === 'devis' ? 'devis' : 'facture', numero,
      part: ['total', 'acompte', 'solde'].includes(p.part) ? p.part : 'total',
      cts, devise, lien: /^https:\/\//.test(lien) ? lien : '',
      statut: STATUTS.includes(p.statut) ? p.statut : 'en_attente',
      cree: Number.isFinite(Number(p.cree)) ? Number(p.cree) : Date.now(),
      payeLe: txt(p.payeLe, 40), payeCts: centimes(p.payeCts), payeDevise: /^[A-Z]{3}$/.test(txt(p.payeDevise, 3)) ? txt(p.payeDevise, 3) : ''
    };
  }
  function paiementsDe(c) {
    if (!c || !Array.isArray(c.paiements)) return [];
    const vus = new Set();
    return c.paiements.map(normPaiement).filter(p => p && !vus.has(p.ref) && vus.add(p.ref)).slice(0, MAX_PAIEMENTS);
  }
  function ecrirePaiements(c, liste) {
    if (!c) return;
    const vus = new Set();
    c.paiements = liste.map(normPaiement).filter(p => p && !vus.has(p.ref) && vus.add(p.ref)).slice(0, MAX_PAIEMENTS);
    sauver();
  }
  /* Remet les données du module en état au chargement. Une donnée abîmée est écartée, l'app ne plante pas. */
  function valider() {
    const r = reglages(); if (!r) return { perdus: 0 };
    let perdus = 0;
    if (r.paiementEnLigne !== undefined) {
      const avant = JSON.stringify(r.paiementEnLigne);
      r.paiementEnLigne = normConf(r.paiementEnLigne);
      if (JSON.stringify(r.paiementEnLigne) !== avant) perdus++;
    }
    (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => {
      if (!c || c.paiements === undefined) return;
      if (!Array.isArray(c.paiements)) { delete c.paiements; perdus++; return; }
      const n = c.paiements.length, l = paiementsDe(c);
      if (l.length !== n) perdus++;
      c.paiements = l;
    });
    if (perdus > 0 && typeof sauver === 'function') sauver();
    return { perdus };
  }

  /* ---------- liaison au compte : rien n'est appelé si le CRM n'est pas connecté ---------- */
  const rpcDispo = () => !!(window.Compte && window.Compte.user && typeof window.Compte.rpc === 'function');
  const fnDispo = () => !!(window.Compte && window.Compte.user && typeof window.Compte.fonction === 'function');
  /* Le service existe seulement si la base (lecture des paiements) ET la fonction Edge (création des liens) répondent.
     Avec la seule migration d'équipe, Compte.rpc existe mais aucun lien ne peut être créé : on n'affiche rien. */
  const serviceDispo = () => rpcDispo() && fnDispo();
  const docsDe = c => (c && Array.isArray(c.documents)) ? c.documents.filter(d => d && typeof d === 'object') : [];

  /* ---------- presse-papiers (même méthode que catalogue.js) ---------- */
  function copier(texte) {
    PE.dernierCopie = String(texte == null ? '' : texte);
    let ok = false;
    try {
      const z = document.createElement('textarea');
      z.value = PE.dernierCopie; z.setAttribute('aria-hidden', 'true');
      z.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(z); z.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      z.remove();
    } catch (e) { ok = false; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(PE.dernierCopie).then(() => { ok = true; }, () => {}); } catch (e) { /* refusé par le navigateur */ }
    }
    return ok;
  }

  /* ---------- création d'un lien ---------- */
  const paiementDuDoc = (c, docType, numero) => paiementsDe(c).filter(p => p.docType === docType && p.numero === numero)
    .sort((a, b) => (b.statut === 'paye') - (a.statut === 'paye') || b.cree - a.cree)[0] || null;
  /* Un document est payé si devis.js le dit payé, OU si la base dit qu'un paiement en ligne est payé. */
  function dejaPaye(c, doc) {
    if (doc.statut === 'paye') return true;
    const p = paiementDuDoc(c, doc.type, doc.numero);
    return !!(p && p.statut === 'paye');
  }
  /* Un devis dont la facture d'acompte existe déjà : on encaisse la facture, pas le devis (sinon deux fois). */
  const aFactureAcompte = (c, dv) => docsDe(c).some(d => d.type === 'facture' && d.devisId === dv.id && d.part === 'acompte' && d.statut !== 'annule');

  async function creerLien(c, doc, part) {
    if (!c || !doc) return { ok: false, erreur: 'document' };
    const k = conf();
    /* Module éteint : AUCUN lien n'est créé, et rien n'est appelé. */
    if (!k.actif) { toast('Encaissement en ligne éteint : active-le dans Réglages → Encaissement en ligne.'); return { ok: false, erreur: 'eteint' }; }
    if (k.fournisseur !== 'stripe') { toast('Ce prestataire n’est pas encore disponible.'); return { ok: false, erreur: 'fournisseur' }; }
    if (!NUMERO.test(String(doc.numero || ''))) { toast('Enregistre le document : il lui faut un numéro.'); return { ok: false, erreur: 'numero' }; }
    if (doc.statut === 'annule') { toast('Document annulé : aucun lien de paiement.'); return { ok: false, erreur: 'annule' }; }
    if (dejaPaye(c, doc)) { toast('Déjà payé : aucun nouveau lien.'); return { ok: false, erreur: 'deja_paye' }; }
    const cts = montantDe(doc, part);
    if (cts === null) { toast('Montant illisible sur ce document.'); return { ok: false, erreur: 'montant' }; }
    if (!fnDispo()) { toast('Encaissement en ligne indisponible : le service de paiement n’est pas branché sur ce compte.'); return { ok: false, erreur: 'hors_ligne' }; }

    const r = await window.Compte.fonction('crm-paiement/lien', {
      doc_type: doc.type, numero: doc.numero, part, cts, devise: doc.devise
    }).catch(() => ({ data: null, error: { message: 'reseau' } }));
    const d = r && r.data && typeof r.data === 'object' ? r.data : null;
    if (!d || d.ok !== true || !URL_OK.test(String(d.lien || ''))) {
      toast(messageErreur(d && d.erreur, d));
      return { ok: false, erreur: (d && d.erreur) || 'indisponible' };
    }
    /* Dernier contrôle côté CRM : le montant du lien est exactement celui du document, au centime. */
    if (!memeMontant(d.cts, cts) || d.devise !== doc.devise) {
      toast('Montant du lien différent de la facture : lien ignoré. Vérifie le document.');
      return { ok: false, erreur: 'montant_different' };
    }
    const liste = paiementsDe(c).filter(p => p.ref !== d.reference);
    liste.unshift({ ref: txt(d.reference, MAX_REF) || reference({ docType: doc.type, numero: doc.numero, part, devise: doc.devise, cts }),
      docType: doc.type, numero: doc.numero, part, cts, devise: doc.devise, lien: d.lien, statut: d.statut || 'en_attente', cree: Date.now() });
    ecrirePaiements(c, liste);
    journal(c.id, 'note', 'Lien de paiement créé · ' + (doc.type === 'facture' ? 'facture' : 'devis') + ' n° ' + doc.numero +
      (part !== 'total' ? ' (' + part + ')' : '') + ' · ' + montantTexte(cts, doc.devise));
    c.maj = Date.now(); sauver();
    copier(d.lien);
    toast('Lien de paiement créé et copié · ' + montantTexte(cts, doc.devise));
    return { ok: true, lien: d.lien, cts, devise: doc.devise };
  }

  function messageErreur(e, d) {
    switch (e) {
      case 'eteint': return 'Encaissement en ligne éteint côté serveur : active-le dans Réglages.';
      case 'deja_paye': return 'Déjà payé : aucun nouveau lien.';
      case 'montant_different': return 'Le montant envoyé ne correspond pas à la facture enregistrée : rien n’a été créé.';
      case 'devise_non_geree': return 'Devise non gérée par le prestataire (' + esc(String((d && d.devise) || '')) + ').';
      case 'devise_differente': return 'La devise envoyée ne correspond pas à la facture enregistrée.';
      case 'document_inconnu': return 'Document introuvable en ligne : enregistre-le, puis réessaie.';
      case 'retour_invalide': return 'Renseigne les deux pages de retour (https) dans Réglages.';
      case 'cle_absente': return 'Les clés du prestataire ne sont pas encore posées côté serveur.';
      case 'stripe_non_relie': return 'Aucun compte Stripe relié : Réglages, Encaissement en ligne, « Relier mon Stripe ».';
      case 'stripe_non_finalise': return 'Ton inscription Stripe n’est pas terminée : le compte ne peut pas encore encaisser.';
      case 'stripe_autre_mode': return 'Le compte Stripe relié est d’un autre mode (test ou réel) : relie-le à nouveau.';
      case 'stripe_compte_perdu': return 'Le compte Stripe relié n’est plus accessible : relie-le à nouveau.';
      case 'retour_absent': return 'La page de retour Stripe n’est pas encore réglée côté serveur.';
      case 'prestataire_refuse': return 'Le prestataire a refusé : ' + esc(String((d && d.detail) || 'voir son tableau de bord'));
      case 'prestataire_injoignable': return 'Prestataire injoignable : réessaie dans un moment.';
      case 'non_connecte': return 'Session expirée : reconnecte-toi.';
      case 'acces_refuse': return 'Accès refusé.';
      default: return 'Lien de paiement impossible pour le moment.';
    }
  }

  /* ---------- état lu en base : la base est la référence, jamais le navigateur ---------- */
  async function rafraichir(force) {
    if (PE.enCours || !rpcDispo()) return { ok: false, erreur: 'hors_ligne' };
    if (!force && Date.now() - PE.dernier < DELAI_RAFRAICHIR) return { ok: false, erreur: 'trop_tot' };
    PE.enCours = true;
    try {
      const r = await window.Compte.rpc('crm_paiements_lister', {});
      if (!r || r.error || !Array.isArray(r.data)) return { ok: false, erreur: 'indisponible' };
      PE.dernier = Date.now();
      const lignes = r.data.map(x => normPaiement({
        ref: x.reference, docType: x.doc_type, numero: x.doc_numero, part: x.part, cts: x.montant_cts,
        devise: x.devise, lien: x.lien, statut: x.statut, cree: new Date(x.cree_le).getTime(),
        payeLe: x.paye_le ? String(x.paye_le).slice(0, 10) : '', payeCts: x.paye_cts, payeDevise: x.paye_devise
      })).filter(Boolean);
      return { ok: true, lignes, appliques: appliquer(lignes) };
    } catch (e) { console.warn('Paiement en ligne :', e); return { ok: false, erreur: 'erreur' }; }
    finally { PE.enCours = false; }
  }

  /* Recopie les lignes de la base sur les fiches, et marque payées les factures que la base dit payées. */
  function appliquer(lignes) {
    const parContact = new Map();
    (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => {
      docsDe(c).forEach(d => { if (d.numero) parContact.set(d.type + '|' + d.numero, c); });
    });
    let n = 0, payes = [];
    lignes.forEach(p => {
      const c = parContact.get(p.docType + '|' + p.numero);
      if (!c) return;
      const liste = paiementsDe(c).filter(x => x.ref !== p.ref);
      liste.unshift(p);
      c.paiements = liste.slice(0, MAX_PAIEMENTS);
      n++;
      if (p.statut === 'paye') payes.push({ c, p });
    });
    if (n) sauver();
    payes.forEach(({ c, p }) => marquerPaye(c, p));
    return n;
  }

  /* Facture payée en ligne → on clique le bouton « Marquer payé » de devis.js : c'est LUI qui écrit le document.
     Appelée seulement quand la base dit « payé », avec le montant confirmé par le prestataire. */
  function marquerPaye(c, p) {
    if (!c || !p || p.statut !== 'paye' || p.docType !== 'facture') return false;
    const cle = c.id + '|' + p.ref;
    if (PE.marques.has(cle)) return false;
    const doc = docsDe(c).find(d => d.type === 'facture' && d.numero === p.numero);
    if (!doc || doc.statut === 'paye' || doc.statut === 'annule') { PE.marques.add(cle); return false; }
    /* Le montant payé doit être exactement celui de la facture : sinon on ne marque rien, on le signale. */
    if (!memeMontant(p.payeCts === null ? p.cts : p.payeCts, doc.total) || (p.payeDevise && p.payeDevise !== doc.devise)) {
      PE.marques.add(cle);
      journal(c.id, 'note', 'Paiement en ligne à vérifier · facture n° ' + p.numero + ' : montant reçu différent du montant de la facture.');
      sauver();
      return false;
    }
    const b = $('[data-dv-paye="' + (window.CSS && CSS.escape ? CSS.escape(doc.id) : doc.id) + '"]');
    if (!b) return false;   /* la fiche n'est pas affichée : ce sera fait au prochain affichage */
    PE.marques.add(cle);
    journal(c.id, 'note', 'Paiement reçu en ligne · facture n° ' + p.numero + ' · ' + montantTexte(p.payeCts || p.cts, p.payeDevise || p.devise));
    b.click();   /* devis.js écrit d.statut = 'paye' et d.payeLe */
    toast('Facture n° ' + p.numero + ' payée en ligne : marquée payée.');
    return true;
  }

  /* ---------- fiche client : boutons et état ---------- */
  function htmlEtat(p) {
    if (!p) return '';
    const cls = 'pay-etat pay-etat--' + p.statut;
    const t = p.statut === 'paye' ? 'Payé' + (p.payeLe ? ' le ' + p.payeLe : '') + ' · ' + montantTexte(p.payeCts || p.cts, p.payeDevise || p.devise)
      : p.statut === 'echoue' ? 'Paiement échoué'
      : p.statut === 'a_verifier' ? 'À vérifier : montant reçu différent'
      : p.statut === 'annule' ? 'Lien annulé'
      : 'En attente · ' + montantTexte(p.cts, p.devise);
    return '<span class="' + cls + '">' + esc(t) + '</span>';
  }
  function htmlLigne(c, p) {
    const doc = docsDe(c).find(d => d.type === p.docType && d.numero === p.numero);
    return '<div class="ligne pay-ligne" data-pay-ref="' + esc(p.ref) + '">' +
      '<div class="ligne__t"><b>' + esc((p.docType === 'facture' ? 'Facture n° ' : 'Devis n° ') + p.numero + (p.part !== 'total' ? ' · ' + p.part : '')) + '</b>' +
      '<small>' + esc(montantTexte(p.cts, p.devise)) + ' · ' + esc(NOM_STATUT[p.statut]) + (doc ? '' : ' · document retiré') + '</small></div>' +
      '<span class="pay-actions">' + htmlEtat(p) +
      (p.lien ? '<button type="button" class="btn btn--petit" data-pay-copier="' + esc(p.ref) + '">Copier le lien</button>' +
        '<a class="btn btn--petit" href="' + esc(p.lien) + '" target="_blank" rel="noopener noreferrer">Ouvrir</a>' : '') +
      '</span></div>';
  }
  function blocFiche(c) {
    const k = conf(), ps = paiementsDe(c);
    const n = ps.filter(p => p.statut === 'paye').length;
    return '<section class="bloc pay-fiche" aria-label="Paiement en ligne"><h2>Paiement en ligne ' +
      '<span class="tag' + (k.actif ? '' : ' pay-tag-off') + '">' + (k.actif ? esc(FOURNISSEURS.find(x => x[0] === k.fournisseur)[1].split(' ')[0]) : 'éteint') + '</span>' +
      (n ? '<span class="tag tag--lime">' + n + ' payé' + (n > 1 ? 's' : '') + '</span>' : '') + '</h2>' +
      '<p class="vide pay-intro">' + (k.actif
        ? 'Le bouton « Lien de paiement » d’une facture demande le lien au prestataire, au montant exact de la facture. Le CRM ne marque « payé » que sur sa confirmation.'
        : 'Éteint. Pour créer des liens de paiement, va dans Réglages → Encaissement en ligne. Le bloc « Encaissement » reste disponible pour tes liens collés à la main.') +
      (rpcDispo() ? '' : ' CRM non connecté : cette copie n’appelle rien.') + '</p>' +
      '<div class="liste pay-liste">' + (ps.length ? ps.map(p => htmlLigne(c, p)).join('') : '<p class="vide">Aucun paiement en ligne pour ce client.</p>') + '</div></section>';
  }

  function injecterFiche(id) {
    const c = typeof contact === 'function' ? contact(id) : null;
    const vue = $('#vue'); if (!c || !vue) return;
    const k = conf();
    /* Un bouton par document, dans la liste posée par devis.js. On n'y touche à rien d'autre.
       Module éteint : aucun bouton. Seuls les états des paiements déjà reçus restent visibles. */
    $$('.dv-doc', vue).forEach(row => {
      if ($('[data-pay-doc]', row) || $('[data-pay-acompte]', row) || $('.pay-etat', row)) return;
      const doc = docsDe(c).find(x => x.id === row.dataset.doc);
      const zone = $('.dv-doc__actions', row);
      if (!doc || !zone || !NUMERO.test(String(doc.numero || '')) || doc.statut === 'annule' || doc.statut === 'refuse') return;
      const p = paiementDuDoc(c, doc.type, doc.numero);
      let html = '';
      if (k.actif) {
        if (doc.type === 'facture') {
          if (doc.statut !== 'paye' && !(p && p.statut === 'paye')) {
            html += '<button type="button" class="btn btn--petit pay-btn" data-pay-doc="' + esc(doc.id) + '">Lien de paiement</button>';
          }
        } else if (centimes(doc.acompte) !== null && !aFactureAcompte(c, doc) && !(p && p.statut === 'paye')) {
          html += '<button type="button" class="btn btn--petit pay-btn" data-pay-acompte="' + esc(doc.id) + '">Lien de paiement (acompte)</button>';
        }
      }
      if (p) html += htmlEtat(p);
      if (html) zone.insertAdjacentHTML('beforeend', html);
    });
    /* Le bloc récapitulatif, après celui de catalogue.js s'il est là, sinon après la liste des documents. */
    if ($('.pay-fiche', vue)) return;
    const ancre = $('.cat-fiche', vue) || $('.dv-docs', vue) ||
      $$('section.bloc', vue).find(s => { const h = $('h2', s); return h && /^\s*(Devis et paiements|Suivi client)/.test(h.textContent || ''); });
    if (!ancre) return;
    if (!k.actif && !paiementsDe(c).length) return;   /* éteint et aucun paiement : la fiche ne change pas */
    ancre.insertAdjacentHTML('afterend', blocFiche(c));
  }

  /* ---------- Réglages : bloc « Encaissement en ligne », éteint par défaut ---------- */
  function htmlReglages() {
    const k = conf(), connecte = fnDispo();
    return '<h2>Encaissement en ligne <span class="tag' + (k.actif ? ' tag--lime' : ' pay-tag-off') + '">' + (k.actif ? 'actif' : 'éteint') + '</span></h2>' +
      '<p class="vide pay-intro">Ici, le CRM <b>demande lui-même</b> le lien de paiement au prestataire, au montant exact de la facture, et marque la facture payée quand le prestataire confirme. ' +
      'Le bloc « Encaissement » plus haut est l’autre façon de faire : tes propres liens, collés à la main, sans prestataire branché. Les deux cohabitent : tu peux n’utiliser que l’un des deux.</p>' +
      '<p class="pay-alerte pay-maroc">Stripe n’accepte pas les entreprises établies au Maroc. Si ton entreprise est au Maroc, laisse ce module éteint et utilise le bloc « Encaissement » plus haut.</p>' +
      (connecte ? '' : '<p class="pay-alerte">Service de paiement non branché sur ce compte : ce bloc n’appelle rien et ne crée aucun lien.</p>') +
      (connecte ? '<div class="pay-stripe" data-pay-stripe>' + htmlStripe() + '</div>' : '') +
      '<div class="pay-grille">' +
      '<label class="pay-champ pay-case"><input type="checkbox" data-pay-actif ' + (k.actif ? 'checked' : '') + '> Activer l’encaissement en ligne</label>' +
      '<label class="pay-champ"><span class="mono">Prestataire</span><select class="champ" data-pay-fournisseur>' +
        FOURNISSEURS.map(([v, n]) => '<option value="' + v + '"' + (k.fournisseur === v ? ' selected' : '') + (v === 'cmi' ? ' disabled' : '') + '>' + esc(n) + '</option>').join('') +
      '</select></label>' +
      '<label class="pay-champ"><span class="mono">Page après paiement réussi (https)</span><input class="champ" data-pay-retour-ok value="' + esc(k.retourOk) + '" maxlength="300" placeholder="https://…" inputmode="url"></label>' +
      '<label class="pay-champ"><span class="mono">Page après abandon (https)</span><input class="champ" data-pay-retour-annule value="' + esc(k.retourAnnule) + '" maxlength="300" placeholder="https://…" inputmode="url"></label>' +
      '</div>' +
      '<p class="vide pay-note">Aucune clé ne se saisit dans le CRM : les clés du prestataire sont posées côté serveur, dans les secrets, et ne passent jamais par le navigateur. ' +
      'Tant qu’elles ne sont pas posées, l’activation ne crée aucun lien et le CRM le dit.</p>' +
      '<div class="actions pay-reg__actions">' +
      '<button type="button" class="btn btn--lime" data-pay-ok>Enregistrer</button>' +
      (connecte ? '<button type="button" class="btn" data-pay-rafraichir>Relire les paiements</button>' : '') + '</div>';
  }
  /* ---------- Stripe Connect : le compte Stripe de l'espace ---------- */
  function htmlStripe() {
    const e = ST.etat;
    const titre = '<h3 class="pay-stripe__t">Ton compte Stripe' + (e && e.ok && e.mode === 'test' ? ' <span class="tag">mode test</span>' : '') + '</h3>';
    if (!e) return titre + '<p class="vide">Lecture de l’état Stripe…</p>';
    if (!e.ok) return titre + '<p class="pay-alerte">' + esc(messageErreur(e.erreur, e)) + '</p>' +
      '<div class="actions"><button type="button" class="btn" data-pay-stripe-relire>Relire l’état</button></div>';
    const note = '<p class="vide pay-note">L’argent des paiements arrive directement sur ton compte Stripe. Stripe prélève ses propres frais ; TopMove ne prend aucune commission et ne touche pas à l’argent.</p>';
    if (!e.relie) return titre + '<p>Aucun compte Stripe relié.</p>' + note +
      '<div class="actions"><button type="button" class="btn btn--lime" data-pay-stripe-relier>Relier mon Stripe</button></div>';
    if (!e.charges) return titre + '<p class="pay-alerte">Inscription Stripe à terminer : le compte ne peut pas encore encaisser.</p>' + note +
      '<div class="actions"><button type="button" class="btn btn--lime" data-pay-stripe-relier>Terminer l’inscription Stripe</button>' +
      '<button type="button" class="btn" data-pay-stripe-relire>Relire l’état</button></div>';
    return titre + '<p><span class="tag tag--lime">relié</span> Les paiements arrivent sur ton compte Stripe.' +
      (e.virements ? '' : ' Les virements vers ta banque ne sont pas encore activés chez Stripe.') + '</p>' + note +
      '<div class="actions"><button type="button" class="btn" data-pay-stripe-relire>Relire l’état</button>' +
      '<button type="button" class="btn" data-pay-stripe-delier>Délier</button></div>';
  }
  function majStripe() { const z = $('[data-pay-stripe]'); if (z) z.innerHTML = htmlStripe(); }
  async function appelStripe(action) {
    const r = await window.Compte.fonction('crm-paiement/stripe/' + action, {}).catch(() => null);
    const d = r && r.data && typeof r.data === 'object' ? r.data : null;
    return d && d.ok === true ? d : { ok: false, erreur: (d && d.erreur) || 'indisponible' };
  }
  async function lireStripe(force) {
    if (!fnDispo() || ST.enCours) return;
    if (!force && ST.etat && Date.now() - ST.lu < 30000) return;
    ST.enCours = true;
    try { ST.etat = await appelStripe('etat'); } finally { ST.enCours = false; ST.lu = Date.now(); }
    majStripe();
  }
  async function relierStripe() {
    if (!fnDispo() || ST.enCours) return;
    ST.enCours = true;
    let d;
    try { d = await appelStripe('relier'); } finally { ST.enCours = false; }
    if (!d.ok) { toast(messageErreur(d.erreur, d)); return; }
    if (d.deja) { ST.etat = d; ST.lu = Date.now(); majStripe(); toast('Ton compte Stripe est déjà prêt'); return; }
    if (!URL_INSCRIPTION.test(String(d.lien || ''))) { toast('Lien Stripe inattendu : rien n’a été ouvert.'); return; }
    toast('Ouverture de l’inscription Stripe…');
    location.assign(d.lien);
  }
  async function delierStripe() {
    if (!fnDispo() || ST.enCours) return;
    if (!confirm('Délier ton compte Stripe ? Le CRM ne créera plus de lien de paiement. Ton compte reste à toi chez Stripe.')) return;
    ST.enCours = true;
    let d;
    try { d = await appelStripe('delier'); } finally { ST.enCours = false; }
    if (!d.ok) { toast(messageErreur(d.erreur, d)); return; }
    ST.etat = d; ST.lu = Date.now(); majStripe(); toast('Compte Stripe délié');
  }

  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.pay-reg', vue)) return;
    const html = '<section class="bloc pay-reg" id="encaissement-en-ligne">' + htmlReglages() + '</section>';
    /* Après le bloc « Encaissement » de catalogue.js : les deux se suivent et ne se confondent pas. */
    const apres = $('.cat-enc', vue) || $('.cat-reg', vue) || $('.dv-reg', vue) || $('.grille2', vue);
    if (apres) apres.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
    lireStripe(false);
  }
  function majReglages() {
    const s = $('.pay-reg'); if (!s) return;
    s.innerHTML = htmlReglages();
  }
  function enregistrerReglages() {
    const s = $('.pay-reg'); if (!s) return;
    const lu = sel => { const x = $(sel, s); return x ? x.value.trim() : ''; };
    const actif = !!($('[data-pay-actif]', s) || {}).checked;
    const ok = lu('[data-pay-retour-ok]'), annule = lu('[data-pay-retour-annule]');
    if (ok && !URL_OK.test(ok)) { toast('La page de retour doit commencer par https://'); return; }
    if (annule && !URL_OK.test(annule)) { toast('La page d’abandon doit commencer par https://'); return; }
    if (actif && (!ok || !annule)) { toast('Renseigne les deux pages de retour avant d’activer.'); return; }
    const f = lu('[data-pay-fournisseur]') || 'stripe';
    if (f !== 'stripe') { toast('Seul Stripe est disponible pour l’instant.'); return; }
    /* Activer sans compte Stripe prêt ne servirait à rien : le serveur refuserait chaque lien. */
    if (actif && !conf().actif && ST.etat && ST.etat.ok && !(ST.etat.relie && ST.etat.charges)) { toast('Relie ton compte Stripe et termine l’inscription avant d’activer.'); return; }
    ecrireConf({ actif, fournisseur: f, retourOk: ok, retourAnnule: annule });
    majReglages();
    toast(actif ? 'Encaissement en ligne activé' : 'Encaissement en ligne éteint');
  }

  /* ---------- un seul écouteur délégué, au niveau document ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('button'); if (!t) return;   /* « Ouvrir » est un vrai <a> : rien à intercepter */
    const d = t.dataset || {};
    if (t.hasAttribute('data-pay-ok')) { enregistrerReglages(); return; }
    if (t.hasAttribute('data-pay-stripe-relier')) { relierStripe(); return; }
    if (t.hasAttribute('data-pay-stripe-relire')) { lireStripe(true); return; }
    if (t.hasAttribute('data-pay-stripe-delier')) { delierStripe(); return; }
    if (t.hasAttribute('data-pay-rafraichir')) {
      if (!rpcDispo()) { toast('CRM non connecté : rien à relire.'); return; }
      rafraichir(true).then(r => toast(r && r.ok ? (r.lignes.length + ' paiement(s) relu(s)') : 'Paiements indisponibles pour le moment'));
      return;
    }
    if (d.payCopier) {
      const c = contactCourant();
      const p = c && paiementsDe(c).find(x => x.ref === d.payCopier);
      if (!p || !p.lien) { toast('Aucun lien à copier'); return; }
      copier(p.lien); toast('Lien de paiement copié'); return;
    }
    if (d.payDoc || d.payAcompte) {
      const c = contactCourant();
      const doc = c && docsDe(c).find(x => x.id === (d.payDoc || d.payAcompte));
      if (!c || !doc) { toast('Document introuvable'); return; }
      t.disabled = true;
      creerLien(c, doc, d.payAcompte ? 'acompte' : 'total')
        .then(() => { if (typeof route === 'function') route(); })
        .catch(() => { t.disabled = false; toast('Lien de paiement impossible'); });
      return;
    }
  });

  function contactCourant() {
    const id = (location.hash.split('/')[2] || '');
    return typeof contact === 'function' ? contact(id) : null;
  }

  /* ---------- branchements ---------- */
  CRM.on('chargement', () => { try { valider(); } catch (e) { console.warn('Paiement en ligne : données ignorées', e); } });
  CRM.on('rendu', ({ vue, param }) => {
    try {
      /* L'encaissement en ligne n'est pas dans l'offre et n'est pas déployé : sans le service en base,
         rien ne s'affiche, pour ne pas promettre un paiement en ligne qui n'existe pas. */
      if (!serviceDispo()) return;
      if (vue === 'reglages') injecterReglages();
      if (vue === 'contact') {
        injecterFiche(param);
        /* Relecture de l'état en base, au plus une fois toutes les 20 s, et seulement si le CRM est connecté. */
        if (rpcDispo()) rafraichir(false).then(r => { if (r && r.ok && r.appliques) { const c = contact(param); if (c) rendreListe(c); } }).catch(() => {});
      }
    } catch (e) { console.warn('Paiement en ligne : rendu', e); }
  });
  function rendreListe(c) {
    const z = $('.pay-liste'); if (!z) return;
    const ps = paiementsDe(c);
    z.innerHTML = ps.length ? ps.map(p => htmlLigne(c, p)).join('') : '<p class="vide">Aucun paiement en ligne pour ce client.</p>';
  }

  /* Accès pour les tests et d'autres modules (lecture, calcul, et les deux actions). */
  window.PaiementEnLigne = {
    centimes, memeMontant, montantDe, reference, conf, ecrireConf, valider,
    paiementsDe, paiementDuDoc, creerLien, rafraichir, appliquer, marquerPaye, normPaiement, lireStripe, etatStripe: () => ST.etat,
    dernierCopie: () => PE.dernierCopie
  };
})();
