/* CRM Weskale · module « Devis et factures » (devis.js, chargé après app.js).
   Utilise les globales d'app.js : D, esc, uid, sauver, journal, route, toast, projetDe, versIso, enMs, contact, CRM,
   et si elles existent : automatismes, familleAuto, estExclu, raisonExclusion, DEVISES, deviseDefaut, changerEtape, rang, nomEtape.
   L'étape du contact ne change qu'à « Marquer envoyé » d'un devis : passage à « Devis envoyé » par changerEtape (règles comprises).
   Montants en centimes entiers ; quantités, remises et taux en centièmes ; produits calculés en BigInt.
   Données : c.documents = [{ id, type, numero, date, lignes, total (centimes), devise, statut, … }],
   D.compteurs = { devis, facture } (dernier numéro attribué, AAAA-NNNN), D.reglages.emetteur. */
(function () {
  'use strict';
  if (!window.CRM) return;

  /* Devises de l'espace (D.reglages.devises via app.js), lues à chaque appel. */
  const DEV = { includes: x => devises().includes(x), map: f => devises().map(f) };
  /* Pourcentage d'acompte de l'espace (Reglages, ou modele de metier) : 30 % en commerce, 0 % en clinique. */
  function pctDefaut() { const v = typeof pctAcompte === 'function' ? Number(pctAcompte()) : 50; return Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : 50; }
  function devises() { return (typeof DEVISES !== 'undefined' && Array.isArray(DEVISES) && DEVISES.length) ? DEVISES : ['USD', 'MAD', 'EUR', 'AED', 'GBP']; }
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const NUM = /^(\d{4})-(\d{4,6})$/;
  const TYPES = ['devis', 'facture'];
  const STATUTS = ['brouillon', 'envoye', 'accepte', 'refuse', 'paye', 'annule'];
  const NOM_STATUT = { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé', paye: 'Payé', annule: 'Annulé' };
  /* Montant d'une ligne : 10 milliards au plus (en centimes). Au-delà, les calculs intermédiaires
     approchaient la limite des nombres exacts de JavaScript et les cartes du PDF débordaient. */
  const MAX_LIGNE = 1e12;
  const MAX_VALIDITE = 365;
  const PARTS = ['total', 'acompte', 'solde'];
  const LOGO_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
  const LOGO_DEFAUT = 'assets/logo-doc.png';
  const RUBAN = 'assets/ruban-doc.jpg';
  const MAX_LOGO = 400 * 1024;
  /* Designs du document (devis et factures, même moteur). « classique » = le document d'origine, sans classe
     ajoutée : un document sans champ design (tous ceux d'avant) reste identique au pixel près.
     Les autres ne changent que la feuille (.dvd-feuille.dvd-d-<id>, voir devis.css) : même contenu, même pagination. */
  const DESIGNS = [
    ['classique', 'Classique (bandeau noir, d’origine)'], ['suisse', 'Suisse minimal (blanc, accent rouge)'], ['editorial', 'Éditorial (grand titre serif)'],
    ['corporate', 'Corporate (bleu marine)'], ['luxe', 'Luxe (noir et or, centré)'], ['clinique', 'Clinique (blanc et bleu clair)'],
    ['chantier', 'Bâtiment (jaune et noir)'], ['creatif', 'Créatif (blocs de couleur arrondis)'], ['tech', 'Tech (monochrome, total en avant)'],
    ['chaleureux', 'Chaleureux (terracotta et sauge)']
  ];
  const IDS_DESIGN = DESIGNS.map(x => x[0]);
  const designValide = v => IDS_DESIGN.includes(v) ? v : 'classique';
  const designDefaut = () => designValide(D && D.reglages && D.reglages.devisDesign);
  const JOUR_MS = 864e5;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- textes du document (français ou anglais) ---------- */
  const T = {
    fr: {
      devis: 'Devis', facture: 'Facture', pour: 'pour', suite: 'suite', de: 'De', client: 'Pour', projet: 'Le projet', reference: 'Référence', no: 'N°',
      valable: n => 'Valable ' + n + ' jours', emiseLe: 'Émise le', echeance: 'Échéance', devisNo: 'Devis n°', factureNo: 'Facture n°',
      prestation: 'Prestation', detail: 'Détail', qte: 'Qté', pu: 'Prix unitaire', puHT: 'Prix unitaire HT', montant: 'Montant', montantHT: 'Montant HT',
      sousTotal: 'Sous-total', remise: 'Remise', totalHT: 'Total HT', tva: t => 'TVA ' + t, tvaFacturee: 'TVA facturée', total: 'Total', totalPayer: 'Total à payer',
      carteTotal: 'Montant total', dFinal: 'Montant final à payer', dTTC: t => 'TVA de ' + t + ' comprise',
      carteAcompte: 'À la commande', dAcompte: p => 'Acompte de ' + p + ' à la signature', carteValidite: 'Validité', dValidite: 'Date limite pour accepter ce devis',
      carteEcheance: 'Échéance', dEcheance: 'Date limite de paiement', final: d => 'Montants définitifs à payer, en ' + d + '.',
      paiementPct: p => 'Paiement · ' + p + ' à la commande, le reste à la livraison', paiementLab: 'Vos paiements', aCommande: 'à la commande, à la signature du devis', aLivraison: 'à la livraison',
      cetteFacture: 'Cette facture', reglement: 'Règlement', paiement: 'Paiement', notes: 'Notes', mentions: 'Mentions',
      accord: 'Bon pour accord : merci de nous renvoyer ce devis signé', date: 'Date', nom: 'Nom', signature: 'Signature', page: (i, n) => 'Page ' + i + ' sur ' + n,
      acompteLigne: 'Acompte à la commande', soldeLigne: 'Solde à la livraison', surDevis: (n, p) => 'Devis n° ' + n + (p ? ', ' + p : ''), aSaisir: 'Prestation à saisir', prixASaisir: 'Prix à saisir',
      payee: d => 'Payée' + (d ? ' le ' + d : ''),
      devises: { USD: 'dollars américains', EUR: 'euros', MAD: 'dirhams', AED: 'dirhams des Émirats', GBP: 'livres sterling' }
    },
    en: {
      devis: 'Quote', facture: 'Invoice', pour: 'for', suite: 'continued', de: 'From', client: 'For', projet: 'The project', reference: 'Reference', no: 'No.',
      valable: n => 'Valid for ' + n + ' days', emiseLe: 'Issued on', echeance: 'Due date', devisNo: 'Quote No.', factureNo: 'Invoice No.',
      prestation: 'Item', detail: 'Details', qte: 'Qty', pu: 'Unit price', puHT: 'Unit price excl. tax', montant: 'Amount', montantHT: 'Amount excl. tax',
      sousTotal: 'Subtotal', remise: 'Discount', totalHT: 'Total excl. tax', tva: t => 'VAT ' + t, tvaFacturee: 'VAT charged', total: 'Total', totalPayer: 'Total due',
      carteTotal: 'Total amount', dFinal: 'Final amount to pay', dTTC: t => 'Including ' + t + ' VAT',
      carteAcompte: 'To start', dAcompte: p => p + ' deposit when the quote is signed', carteValidite: 'Validity', dValidite: 'Last day to accept this quote',
      carteEcheance: 'Due date', dEcheance: 'Payment due by', final: d => 'These are the final amounts to pay, in ' + d + '.',
      paiementPct: p => 'Payment · ' + p + ' on order, the rest on delivery', paiementLab: 'Your payments', aCommande: 'on order, when this quote is signed', aLivraison: 'on delivery',
      cetteFacture: 'This invoice', reglement: 'Payment method', paiement: 'Payment', notes: 'Notes', mentions: 'Legal notice',
      accord: 'Accepted: please send this quote back to us, signed', date: 'Date', nom: 'Name', signature: 'Signature', page: (i, n) => 'Page ' + i + ' of ' + n,
      acompteLigne: 'Deposit on order', soldeLigne: 'Balance on delivery', surDevis: (n, p) => 'Quote No. ' + n + (p ? ', ' + p : ''), aSaisir: 'Item to enter', prixASaisir: 'Price to enter',
      payee: d => 'Paid' + (d ? ' on ' + d : ''),
      devises: { USD: 'US dollars', EUR: 'euros', MAD: 'Moroccan dirhams', AED: 'UAE dirhams', GBP: 'pounds sterling' }
    }
  };

  /* ---------- émetteur ---------- */
  const COND_FR = [
    'Délai : La date de livraison est fixée ensemble au démarrage du projet, une fois l’acompte et vos éléments reçus.',
    'Validation : Nous vous présentons le travail avant sa mise en ligne. Deux séries de retouches sont comprises. Toute demande hors de ce devis fait l’objet d’un devis séparé.',
    'Mise en ligne : Le site est mis en ligne sur votre nom de domaine une fois le solde payé.',
    'Annulation : En cas d’annulation après la commande, l’acompte est remboursé ou conservé selon l’avancement du travail, après en avoir parlé ensemble.'
  ].join('\n');
  const COND_EN = [
    'Timeline: The delivery date is set together when the project starts, once the deposit and your materials are received.',
    'Review: We present the work to you before it goes live. Two rounds of revisions are included. Any request beyond the scope of this quote is quoted separately.',
    'Launch: The website goes live on your domain once the balance is paid.',
    'Cancellation: If you cancel after placing the order, the deposit is refunded or kept depending on the progress of the work, after we discuss it together.'
  ].join('\n');
  /* Valeurs d'exemple d'une agence fictive (aucune entreprise réelle), à remplacer par le client dans Réglages. */
  const DEFAUT_EXEMPLE = {
    nom: 'Agence Exemple', societe: 'Agence Exemple SARL', adresse: '14 rue des Lilas\n69003 Lyon, France',
    email: 'contact@votre-agence.exemple', telephone: '', site: 'votre-agence.exemple', logo: '', ruban: true,
    paiement: 'Chaque paiement se fait par un lien de paiement sécurisé que nous vous envoyons.',
    paiementEn: 'Each payment is made through a secure payment link that we send you.',
    mentions: '', conditions: COND_FR, conditionsEn: COND_EN
  };
  const VIDE_EMETTEUR = { nom: '', societe: '', adresse: '', email: '', telephone: '', site: '', logo: '', ruban: true, paiement: '', paiementEn: '', mentions: '', conditions: '', conditionsEn: '' };
  const CHAMPS_E = ['nom', 'societe', 'adresse', 'email', 'telephone', 'site', 'paiement', 'paiementEn', 'mentions', 'conditions', 'conditionsEn'];
  const estProprio = () => !window.Compte || window.Compte.role === 'proprietaire';
  const logoValide = l => l === LOGO_DEFAUT || (typeof l === 'string' && l.length < MAX_LOGO * 1.4 && LOGO_DATA.test(l));
  function normEmetteur(e) {
    const o = { ...VIDE_EMETTEUR };
    CHAMPS_E.forEach(k => { o[k] = typeof e[k] === 'string' ? e[k].slice(0, 4000) : ''; });
    o.logo = logoValide(e.logo) ? e.logo : '';
    o.ruban = e.ruban !== false;
    return o;
  }
  function emetteur() {
    const r = D.reglages && typeof D.reglages === 'object' ? D.reglages.emetteur : null;
    if (r && typeof r === 'object') return normEmetteur(r);
    return estProprio() ? { ...DEFAUT_EXEMPLE } : { ...VIDE_EMETTEUR };
  }
  /* EIN américain (deux chiffres, tiret, sept chiffres) ou le mot « EIN » : jamais sur un document du propriétaire
     (règle de Mehdi). Le format reste bloqué partout, SAUF quand c'est visiblement un numéro de téléphone :
     champ téléphone, mot « Tél », « Téléphone », « Phone », « Mobile »… juste avant, ou numéro qui suit
     un indicatif « + ». Un numéro qui commence par 0 hors de ces cas reste bloqué : de vrais EIN commencent par 0. Chaque valeur est lue seule : le contexte d'un
     champ ne déborde jamais sur le champ voisin. */
  const EIN_MOT = /\bEIN\b/;
  const EIN_NUM = /(^|\D)(\d{2})\s?-\s?\d{7}(?!\d)/g;
  const AVANT_TEL = /(t[ée]l[ée]phone|telephone|\bt[ée]l\b|\btel\.|phone|mobile|portable|\bgsm\b|whats\s?app|\bfax\b)[^\d\n]{0,24}$/i;
  function ressembleEin(v, champTel) {
    const s = String(v == null ? '' : v);
    if (EIN_MOT.test(s)) return true;
    EIN_NUM.lastIndex = 0;
    let m;
    while ((m = EIN_NUM.exec(s))) {
      const debut = m.index + m[1].length, avant = s.slice(Math.max(0, debut - 40), debut).split(/\r?\n/).pop();
      if (/\+[\d\s().]*$/.test(avant) || champTel || AVANT_TEL.test(avant)) continue;
      return true;
    }
    return false;
  }
  function contientEin(o) {
    if (!estProprio()) return false;
    let trouve = false;
    const tour = (v, cle) => {
      if (trouve) return;
      if (typeof v === 'string') { if (ressembleEin(v, cle === 'telephone')) trouve = true; }
      else if (v && typeof v === 'object') Object.keys(v).forEach(k => tour(v[k], k));
    };
    tour(o, '');
    return trouve;
  }

  /* ---------- nombres : centimes et centièmes ---------- */
  /* Un seul séparateur suivi d'exactement trois chiffres : « 0,125 », « 12.345 ». */
  const AMBIGU = /^\d+[.,]\d{3}$/;
  const ambigu = v => AMBIGU.test(String(v ?? '').trim().replace(/[\s\u00a0\u202f']/g, ''));
  /* Lit « 1 500,50 », « 1500.5 », « 1,500.50 » → 150050 (centièmes). NaN si invalide. */
  function lire(v) {
    let s = String(v ?? '').trim().replace(/[\s  ']/g, '');
    if (!s) return 0;
    if (!/^\d[\d.,]*$/.test(s)) return NaN;
    /* « 0,125 », « 2,500 », « 0.125 » ou « 12.345 » : un seul séparateur (virgule OU point) suivi de trois
       chiffres est ambigu (décimales ou milliers). On refuse plutôt que de multiplier le montant par mille.
       « 1.234.567 » (plusieurs groupes) et « 1.234,50 » (décimales derrière) ne le sont pas : acceptés. */
    if (AMBIGU.test(s)) return NaN;
    const i = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    let ent = s, dec = '';
    if (i >= 0 && s.length - i - 1 <= 2 && s.length - i - 1 > 0) { ent = s.slice(0, i); dec = s.slice(i + 1); }
    else if (i === s.length - 1) { ent = s.slice(0, i); }
    /* Separateurs de milliers : soit aucun, soit des groupes de trois chiffres. « 1.2.3 » est refuse. */
    if (/[.,]/.test(ent) && !/^\d{1,3}([.,]\d{3})+$/.test(ent)) return NaN;
    ent = ent.replace(/[.,]/g, '');
    if (!/^\d*$/.test(ent) || !/^\d{0,2}$/.test(dec) || ent.length > 12) return NaN;
    return Number(ent || 0) * 100 + Number(dec.padEnd(2, '0'));
  }
  /* a × b ÷ d arrondi au plus proche (moitié vers le haut), sans erreur de flottant. */
  function mulDiv(a, b, d) {
    const n = BigInt(a) * BigInt(b), q = n / BigInt(d), r = n % BigInt(d);
    return Number(r * 2n >= BigInt(d) ? q + 1n : q);
  }
  const groupe = (n, sep) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  /* Centièmes → texte. dec : 'toujours' (2 décimales), 'auto' (seulement si non nulles). */
  function nombre(v, langue, dec) {
    const neg = v < 0; v = Math.abs(Math.round(v));
    const e = Math.floor(v / 100), c = v % 100;
    const s = groupe(e, langue === 'en' ? ',' : ' ');
    const d = dec === 'toujours' || (dec === 'auto' && c) ? (langue === 'en' ? '.' : ',') + String(c).padStart(2, '0') : '';
    return (neg ? '-' : '') + s + d;
  }
  /* Saisie : centièmes → « 1500,5 » sans séparateur de milliers. */
  function brut(v) {
    if (!Number.isFinite(v) || v === 0) return v === 0 ? '0' : '';
    const e = Math.floor(v / 100), c = v % 100;
    return String(e) + (c ? ',' + String(c).padStart(2, '0').replace(/0$/, '') : '');
  }
  const SYMB = { USD: '$', EUR: '€', GBP: '£' };
  function argent(cts, devise, langue, dec = 'toujours') {
    const n = nombre(cts, langue, dec), s = SYMB[devise];
    if (!s) return n + ' ' + devise;
    return langue === 'en' ? (cts < 0 ? '-' + s + n.slice(1) : s + n) : n + ' ' + s;
  }
  /* Grand montant des cartes : code (MAD, AED) en petit italique, comme le modèle. */
  function argentGrand(cts, devise, langue) {
    const n = nombre(cts, langue, 'auto'), s = SYMB[devise];
    if (!s) return esc(n) + '<small>' + esc(devise) + '</small>';
    return esc(langue === 'en' ? s + n : n + ' ' + s);
  }
  const pct = (p100, langue) => nombre(p100, langue, 'auto') + (langue === 'en' ? '%' : ' %');
  function jour(iso, langue) {
    if (!ISO.test(iso || '')) return '';
    return new Date(iso + 'T12:00').toLocaleDateString(langue === 'en' ? 'en-US' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const aujourdhui = () => versIso(Date.now());
  const plusJours = (iso, n) => versIso(new Date((ISO.test(iso) ? iso : aujourdhui()) + 'T12:00').getTime() + n * JOUR_MS);
  const lignesTexte = s => esc(s).replace(/\r?\n/g, '<br>');
  /* « Titre : texte » par ligne → [{titre, texte}] */
  function conditions(s) {
    return String(s || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
      const m = /^([^:]{1,60}?)\s*:\s*(.+)$/.exec(l);
      return m ? { titre: m[1], texte: m[2] } : { titre: '', texte: l };
    });
  }

  /* ---------- documents stockés : lecture défensive ---------- */
  const entier = (v, min = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= min ? n : 0; };
  const texte = (v, max = 4000) => typeof v === 'string' ? v.slice(0, max) : (typeof v === 'number' ? String(v) : '');
  function normDoc(d) {
    const o = d;
    o.type = TYPES.includes(d.type) ? d.type : 'devis';
    o.statut = STATUTS.includes(d.statut) ? d.statut : 'brouillon';
    if (o.type === 'facture' && (o.statut === 'accepte' || o.statut === 'refuse')) o.statut = 'envoye';
    o.id = typeof d.id === 'string' && /^[\w-]{1,64}$/.test(d.id) ? d.id : uid();
    o.numero = texte(d.numero, 40);
    o.date = ISO.test(d.date || '') ? d.date : aujourdhui();
    o.langue = d.langue === 'en' ? 'en' : 'fr';
    o.devise = typeof d.devise === 'string' && /^[A-Z]{3}$/.test(d.devise) ? d.devise : 'USD';
    o.lignes = (Array.isArray(d.lignes) ? d.lignes : []).filter(l => l && typeof l === 'object').map(l => ({ libelle: texte(l.libelle, 300), detail: texte(l.detail, 600), qte: entier(l.qte), pu: entier(l.pu) }));
    o.remise = d.remise && typeof d.remise === 'object' ? { mode: d.remise.mode === 'montant' ? 'montant' : 'pct', valeur: entier(d.remise.valeur) } : { mode: 'pct', valeur: 0 };
    o.tva = Math.min(entier(d.tva), 10000);
    /* TVA d'une facture d'acompte ou de solde, au prorata de celle du devis (voir remplirDepuisDevis). */
    if (d.tvaFixe && typeof d.tvaFixe === 'object') o.tvaFixe = { ht: entier(d.tvaFixe.ht), tva: entier(d.tvaFixe.tva), taux: entier(d.tvaFixe.taux) };
    else delete o.tvaFixe;
    o.acompte = entier(d.acompte);
    o.validite = Math.max(1, entier(d.validite) || 30);
    o.echeance = ISO.test(d.echeance || '') ? d.echeance : '';
    o.part = PARTS.includes(d.part) ? d.part : 'total';
    o.client = d.client && typeof d.client === 'object' ? { titre: texte(d.client.titre, 200), details: texte(d.client.details, 800) } : { titre: '', details: '' };
    ['objet', 'paiement', 'conditions', 'notes', 'devisId', 'devisNumero', 'envoyeLe', 'payeLe', 'accepteLe', 'refuseLe'].forEach(k => { o[k] = texte(d[k]); });
    o.emetteur = normEmetteur(d.emetteur && typeof d.emetteur === 'object' ? d.emetteur : {});
    if (designValide(d.design) !== 'classique') o.design = d.design; else delete o.design;
    o.total = calculer(o).total;
    return o;
  }
  function docsDe(c) {
    if (!c) return [];
    if (!Array.isArray(c.documents)) { if (c.documents != null) c.documents = []; return []; }
    c.documents = c.documents.filter(d => d && typeof d === 'object').map(normDoc);
    return c.documents;
  }
  const tousDocs = () => D.contacts.flatMap(c => Array.isArray(c.documents) ? c.documents.filter(d => d && typeof d === 'object') : []);

  /* ---------- calculs ---------- */
  function calculer(d) {
    const montants = d.lignes.map(l => mulDiv(l.qte, l.pu, 100));
    const sousTotal = montants.reduce((a, b) => a + b, 0);
    const remise = d.remise.valeur ? Math.min(sousTotal, d.remise.mode === 'pct' ? mulDiv(sousTotal, Math.min(d.remise.valeur, 10000), 10000) : d.remise.valeur) : 0;
    const ht = sousTotal - remise;
    let tva = d.tva ? mulDiv(ht, d.tva, 10000) : 0;
    /* Facture d'acompte ou de solde : la TVA est la part de celle du devis (au centime près du calcul direct),
       tant que le HT et le taux n'ont pas été modifiés. Ainsi acompte + solde = total du devis, toujours. */
    const f = d.tvaFixe;
    if (d.tva && f && typeof f === 'object' && f.ht === ht && f.taux === d.tva && Number.isInteger(f.tva) && f.tva >= 0 && Math.abs(f.tva - tva) <= 2) tva = f.tva;
    return { montants, sousTotal, remise, ht, tva, total: ht + tva };
  }
  /* Part HT qui, avec la TVA, donne exactement le montant TTC voulu (à un centime près si impossible). */
  function horsTaxe(ttc, t100) {
    if (!t100) return ttc;
    const h = mulDiv(ttc, 10000, 10000 + t100);
    let meilleur = null;
    for (const x of [h, h - 1, h + 1]) {
      if (x < 0) continue;
      const r = x + mulDiv(x, t100, 10000);
      if (r === ttc) return x;
      const ecart = Math.abs(r - ttc);
      /* À écart égal, on garde le montant qui reste SOUS le TTC voulu : jamais un centime de trop au client. */
      if (!meilleur || ecart < meilleur.ecart || (ecart === meilleur.ecart && r < ttc)) meilleur = { x, ecart, r };
    }
    return meilleur ? meilleur.x : h;
  }

  /* ---------- numérotation : AAAA-NNNN par type ---------- */
  function prochainNumero(type, annee) {
    let n = 0;
    const m = NUM.exec((D.compteurs && D.compteurs[type]) || '');
    if (m && +m[1] === annee) n = +m[2];
    /* Le compteur ne garde que le dernier numéro : après un document daté d'une autre année, le plus haut
       numéro de l'année aurait été oublié, et redonné si son contact avait été supprimé. */
    const pa = D.compteurs && D.compteurs.parAnnee && typeof D.compteurs.parAnnee === 'object' ? D.compteurs.parAnnee[type] : null;
    if (pa && typeof pa === 'object') n = Math.max(n, entier(pa[annee]));
    const pris = new Set();
    tousDocs().forEach(d => { if (d.type === type) { pris.add(d.numero); const x = NUM.exec(d.numero || ''); if (x && +x[1] === annee) n = Math.max(n, +x[2]); } });
    if (type === 'devis') D.contacts.forEach(c => { if (c.projet && c.projet.devisNum) pris.add(String(c.projet.devisNum)); (c.projetsPasses || []).forEach(p => p && p.devisNum && pris.add(String(p.devisNum))); });
    let num;
    do { n++; num = annee + '-' + String(n).padStart(4, '0'); } while (pris.has(num));
    return num;
  }

  function noterNumero(type, numero) {
    const x = NUM.exec(numero || ''); if (!x) return;
    if (!D.compteurs.parAnnee || typeof D.compteurs.parAnnee !== 'object' || Array.isArray(D.compteurs.parAnnee)) D.compteurs.parAnnee = {};
    const pa = D.compteurs.parAnnee;
    if (!pa[type] || typeof pa[type] !== 'object' || Array.isArray(pa[type])) pa[type] = {};
    pa[type][x[1]] = Math.max(entier(pa[type][x[1]]), +x[2]);
  }

  /* ---------- état de l'éditeur ---------- */
  const DV = { ouvert: false, contactId: null, F: null, sale: false, lecture: false, minuteur: 0, k: 1, onglet: 'form', retour: null, polices: null };

  function formDepuisDoc(d) {
    return {
      id: d.id || '', numero: d.numero || '', type: d.type, statut: d.statut || 'brouillon', date: d.date, langue: d.langue, devise: d.devise,
      clientTitre: d.client.titre, clientDetails: d.client.details, objet: d.objet,
      lignes: d.lignes.map(l => ({ libelle: l.libelle, detail: l.detail, qte: brut(l.qte), pu: brut(l.pu) })),
      remiseMode: d.remise.mode, remise: d.remise.valeur ? brut(d.remise.valeur) : '', tva: brut(d.tva),
      acompte: d.type === 'devis' ? brut(d.acompte) : '', validite: String(d.validite), echeance: d.echeance || plusJours(d.date, 15),
      /* Acompte égal au pourcentage de l'espace : il suit le total si le brouillon change (avant, il gardait
         l'ancien montant). Un acompte saisi à la main est gardé, avec un avertissement si le total change. */
      acompteAuto: d.type === 'devis' && d.acompte > 0 && d.acompte === mulDiv(calculer(d).total, pctDefaut(), 100), total0: d.type === 'devis' ? calculer(d).total : null,
      devisId: d.devisId || '', devisNumero: d.devisNumero || '', part: d.part, paiement: d.paiement, conditions: d.conditions, notes: d.notes,
      tvaFixe: d.tvaFixe || null, payeLe: d.payeLe || '', design: designValide(d.design)
    };
  }
  function langueDefaut(c) {
    return /(usa|états[- ]unis|etats[- ]unis|united|royaume[- ]uni|\buk\b|england|angleterre|ireland|irlande|australi|canada)/i.test(String(c.pays || '')) ? 'en' : 'fr';
  }
  function clientDe(c) {
    const titre = c.entreprise || c.nom || '';
    const det = [c.entreprise && c.nom && c.nom !== c.entreprise ? c.nom : '', c.ville || '', c.pays || '', c.email || ''].filter(Boolean).join('\n');
    return { titre, details: det };
  }
  function nouveauForm(c, type) {
    const e = emetteur(), p = c.projet || {}, langue = langueDefaut(c);
    const cl = clientDe(c);
    /* Acompte du suivi repris s'il est cohérent (acompte + solde = valeur) et pas déjà payé ; sinon 50 % du total. */
    const cts = x => Math.round((Number(x) || 0) * 100);
    const acompte = !p.acomptePaye && cts(p.acompte) > 0 && cts(p.acompte) + cts(p.solde) === cts(c.valeur) ? cts(p.acompte) : 0;
    return {
      /* Devise de la fiche si c'est un code ISO (CHF, CAD… compris), sinon la devise par défaut de l'espace. */
      id: '', numero: '', type, statut: 'brouillon', date: aujourdhui(), langue,
      devise: /^[A-Z]{3}$/.test(c.devise || '') ? c.devise : (typeof deviseDefaut === 'function' ? deviseDefaut() : 'EUR'),
      clientTitre: cl.titre, clientDetails: cl.details, objet: '',
      lignes: [{ libelle: '', detail: '', qte: '1', pu: '' }],
      remiseMode: 'pct', remise: '', tva: '0',
      acompte: '', acompteAuto: true,   /* l'acompte suit le total du nouveau document, pas celui du precedent */ validite: String(Number(p.devisValidite) > 0 ? Number(p.devisValidite) : 30),
      echeance: plusJours(aujourdhui(), 15), devisId: '', devisNumero: '', part: 'total', tvaFixe: null,
      paiement: langue === 'en' ? e.paiementEn : e.paiement, conditions: type === 'devis' ? (langue === 'en' ? e.conditionsEn : e.conditions) : '', notes: '',
      design: designDefaut()
    };
  }
  /* Facture préparée depuis un devis : total, acompte ou solde. */
  function remplirDepuisDevis(F, dv, part) {
    const t = T[dv.langue], kd = calculer(dv), tot = kd.total, solde = tot - dv.acompte;
    F.devisId = dv.id; F.devisNumero = dv.numero; F.part = part; F.langue = dv.langue; F.devise = dv.devise;
    F.clientTitre = dv.client.titre; F.clientDetails = dv.client.details; F.paiement = dv.paiement; F.tva = brut(dv.tva);
    if (part === 'total') {
      F.lignes = dv.lignes.map(l => ({ libelle: l.libelle, detail: l.detail, qte: brut(l.qte), pu: brut(l.pu) }));
      F.remiseMode = dv.remise.mode; F.remise = dv.remise.valeur ? brut(dv.remise.valeur) : '';
      F.tvaFixe = null;
    } else {
      /* HT et TVA au prorata du devis ; le solde prend le reste exact. Recalculer la TVA sur un HT arrondi
         perdait un centime (TVA 7 % : 2 592,59 + 5 729,61 pour un devis de 8 322,21). */
      const ttc = part === 'acompte' ? dv.acompte : solde;
      const tvaAc = tot > 0 && dv.tva ? mulDiv(kd.tva, Math.min(dv.acompte, tot), tot) : 0;
      const tvaPart = dv.tva ? (part === 'acompte' ? tvaAc : kd.tva - tvaAc) : 0;
      const ht = dv.tva ? ttc - tvaPart : ttc;
      const p = tot > 0 ? Math.round(ttc * 10000 / tot) : 0;
      F.lignes = [{ libelle: part === 'acompte' ? t.acompteLigne : t.soldeLigne, detail: t.surDevis(dv.numero, p ? pct(p, dv.langue) : ''), qte: '1', pu: brut(ht) }];
      F.remiseMode = 'pct'; F.remise = '';
      F.tvaFixe = dv.tva && ht >= 0 ? { ht, tva: tvaPart, taux: dv.tva } : null;
    }
  }
  /* Part à facturer ensuite ; '' quand le devis est déjà entièrement facturé (total, ou acompte et solde). */
  function partSuggeree(c, dv) {
    const fs = docsDe(c).filter(d => d.type === 'facture' && d.devisId === dv.id && d.statut !== 'annule');
    if (fs.some(f => f.part === 'total')) return '';
    if (!dv.acompte || dv.acompte >= calculer(dv).total) return fs.length ? '' : 'total';
    if (!fs.some(f => f.part === 'acompte')) return 'acompte';
    if (!fs.some(f => f.part === 'solde')) return 'solde';
    return '';
  }
  /* Une autre facture (non annulée) couvre déjà cette part du devis : risque de facturer deux fois. */
  function dejaFacture(c, devisId, part, saufId) {
    if (!c || !devisId) return false;
    return docsDe(c).some(d => d.type === 'facture' && d.devisId === devisId && d.statut !== 'annule' && d.id !== saufId &&
      (d.part === 'total' || part === 'total' || d.part === part));
  }

  /* Formulaire → document chiffré + erreurs. */
  function compiler(F) {
    const err = [];
    const num = (v, champ, max) => { const n = lire(v); if (!Number.isFinite(n)) { err.push(champ); return 0; } if (max != null && n > max) { err.push(champ); return max; } return n; };
    /* puVide : ligne nommée dont le prix n'a pas été saisi. Le document montre « Prix à saisir », jamais 0 ;
       enregistrer() refuse un tel document (donc ce drapeau n'est jamais stocké). */
    const lignes = F.lignes.map((l, i) => ({ libelle: String(l.libelle || '').trim(), detail: String(l.detail || '').trim(), qte: num(l.qte, 'l' + i + 'qte', 1e9), pu: num(l.pu, 'l' + i + 'pu'),
      ...(String(l.libelle || '').trim() && !String(l.pu == null ? '' : l.pu).trim() ? { puVide: true } : {}) }));
    const d = {
      id: F.id, numero: F.numero, type: F.type, statut: F.statut, date: ISO.test(F.date) ? F.date : aujourdhui(), langue: F.langue === 'en' ? 'en' : 'fr', devise: /^[A-Z]{3}$/.test(F.devise || '') ? F.devise : 'USD',
      client: { titre: String(F.clientTitre || '').trim(), details: String(F.clientDetails || '').trim() }, objet: String(F.objet || '').trim(),
      lignes, remise: { mode: F.remiseMode === 'montant' ? 'montant' : 'pct', valeur: num(F.remise, 'remise', F.remiseMode === 'montant' ? undefined : 10000) },
      tva: num(F.tva, 'tva', 10000), acompte: 0, validite: Math.max(1, Math.min(365, parseInt(F.validite, 10) || 30)),
      echeance: F.type === 'facture' && ISO.test(F.echeance) ? F.echeance : '', part: PARTS.includes(F.part) ? F.part : 'total',
      devisId: F.devisId || '', devisNumero: F.devisNumero || '', paiement: String(F.paiement || '').trim(), conditions: F.type === 'devis' ? String(F.conditions || '').trim() : '', notes: String(F.notes || '').trim()
    };
    if (designValide(F.design) !== 'classique') d.design = F.design;
    if (F.type === 'facture' && F.devisId && F.part !== 'total' && F.tvaFixe && typeof F.tvaFixe === 'object') d.tvaFixe = { ...F.tvaFixe };
    d.statut = STATUTS.includes(d.statut) ? d.statut : 'brouillon'; d.payeLe = d.type === 'facture' && d.statut === 'paye' && ISO.test(F.payeLe || '') ? F.payeLe : '';
    let ligneTrop = false, remiseTrop = false;
    lignes.forEach((l, i) => { if (mulDiv(l.qte, l.pu, 100) > MAX_LIGNE) { ligneTrop = true; err.push('l' + i + 'pu'); l.pu = 0; } });
    const k = calculer(d);
    if (d.remise.mode === 'montant' && d.remise.valeur > k.sousTotal) { remiseTrop = true; err.push('remise'); }
    if (d.type === 'devis') {
      d.acompte = F.acompteAuto ? mulDiv(k.total, pctDefaut(), 100) : num(F.acompte, 'acompte');
      if (d.acompte > k.total) err.push('acompte');
    }
    d.total = k.total;
    return { d, k, err, ligneTrop, remiseTrop };
  }

  /* ---------- rendu du document ---------- */
  function classeTitre(s) { const n = String(s).length; return n <= 16 ? '' : n <= 26 ? 'dvd-long' : 'dvd-tres-long'; }
  function logoSrc(l) { return logoValide(l) ? l : ''; }
  function tete(d, t, premiere) {
    const e = d.emetteur, logo = logoSrc(e.logo);
    const num = d.numero || '';
    const ref = [num ? '<b>' + esc(t.no + ' ' + num) + '</b>' : '<b class="dvd-provisoire">' + esc(t.no) + ' …</b>', esc(jour(d.date, d.langue)),
      d.type === 'devis' ? esc(t.valable(d.validite)) : (d.devisNumero ? esc(t.devisNo + ' ' + d.devisNumero) : (d.echeance ? esc(t.echeance + ' ' + jour(d.echeance, d.langue)) : '')),
      d.type === 'facture' && d.statut === 'paye' ? '<b class="dvd-payee">' + esc(t.payee(jour(d.payeLe, d.langue))) + '</b>' : ''].filter(Boolean).join('<br>');
    const titre = premiere
      ? esc(t[d.type]) + '<br><em>' + esc(t.pour + ' ' + (d.client.titre || '…')) + '</em>'
      : esc(t[d.type]) + ' <em>' + esc(t.suite) + '</em>';
    return '<header class="dvd-tete' + (premiere ? '' : ' dvd-tete--suite') + '">' + (e.ruban ? '<img class="dvd-ruban" src="' + RUBAN + '" alt="">' : '') +
      '<div class="dvd-haut"><div class="dvd-marque">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : '') + '<span>' + esc(e.nom) + '</span></div><div class="dvd-ref">' + ref + '</div></div>' +
      '<div><h1 class="' + (premiere ? classeTitre(t.pour + ' ' + d.client.titre) : '') + '">' + titre + '</h1></div></header>';
  }
  function pied(d) {
    const e = d.emetteur;
    return '<footer class="dvd-pied"><span>' + esc(e.nom) + '</span>' + (e.site ? '<span>' + esc(e.site) + '</span>' : '') + (e.telephone ? '<span>' + esc(e.telephone) + '</span>' : '') + (e.email ? '<span>' + esc(e.email) + '</span>' : '') + '<span class="dvd-num"></span></footer>';
  }
  function blocs(d, k, t) {
    const e = d.emetteur, L = d.langue, dev = d.devise, B = [];
    const de = '<p><strong>' + esc(e.nom) + '</strong>' + [e.societe, ...e.adresse.split(/\r?\n/)].filter(x => x && x.trim()).map(x => '<br>' + esc(x)).join('') + '</p>';
    const pour = '<p><strong>' + esc(d.client.titre) + '</strong>' + d.client.details.split(/\r?\n/).filter(x => x.trim()).map(x => '<br>' + esc(x)).join('') + '</p>';
    const tiers = d.type === 'devis'
      ? (d.objet ? '<p class="dvd-lab">' + esc(t.projet) + '</p><p>' + lignesTexte(d.objet) + '</p>' : '')
      : '<p class="dvd-lab">' + esc(t.reference) + '</p><p>' + esc(t.factureNo) + ' ' + esc(d.numero || '…') + '<br>' + esc(t.emiseLe) + ' ' + esc(jour(d.date, L)) +
        (d.echeance ? '<br>' + esc(t.echeance) + ' : ' + esc(jour(d.echeance, L)) : '') + (d.devisNumero ? '<br>' + esc(t.devisNo) + ' ' + esc(d.devisNumero) : '') + '</p>';
    B.push({ html: '<section class="dvd-parties"><div><p class="dvd-lab">' + esc(t.de) + '</p>' + de + '</div><div><p class="dvd-lab">' + esc(t.client) + '</p>' + pour + '</div><div>' + tiers + '</div></section>' });

    const avecDetail = d.lignes.some(l => l.detail), ht = d.tva > 0;
    const entete = '<thead><tr><th class="dvd-lab">' + esc(t.prestation) + '</th>' + (avecDetail ? '<th class="dvd-lab">' + esc(t.detail) + '</th>' : '') +
      '<th class="dvd-lab dvd-c">' + esc(t.qte) + '</th><th class="dvd-lab dvd-c">' + esc(ht ? t.puHT : t.pu) + '</th><th class="dvd-lab">' + esc(ht ? t.montantHT : t.montant) + '</th></tr></thead>';
    const lignes = d.lignes.length ? d.lignes.map((l, i) => '<tr><td>' + (l.libelle ? esc(l.libelle) : '<span class="dvd-vide">' + esc(t.aSaisir) + '</span>') + '</td>' + (avecDetail ? '<td class="dvd-s">' + lignesTexte(l.detail) + '</td>' : '') +
      '<td class="dvd-c">' + esc(nombre(l.qte, L, 'auto')) + '</td>' + (l.puVide ? '<td class="dvd-c"><span class="dvd-vide">' + esc(t.prixASaisir) + '</span></td><td><span class="dvd-vide">…</span></td></tr>'
        : '<td class="dvd-c">' + esc(argent(l.pu, dev, L)) + '</td><td>' + esc(argent(k.montants[i], dev, L)) + '</td></tr>'))
      : ['<tr><td><span class="dvd-vide">' + esc(t.aSaisir) + '</span></td>' + (avecDetail ? '<td></td>' : '') + '<td class="dvd-c"></td><td class="dvd-c"></td><td></td></tr>'];
    B.push({ table: entete, lignes });

    const tot = [];
    if (k.remise) tot.push([t.sousTotal, argent(k.sousTotal, dev, L)], [t.remise + (d.remise.mode === 'pct' ? ' ' + pct(d.remise.valeur, L) : ''), argent(-k.remise, dev, L)]);
    if (ht || d.type === 'facture') {
      if (k.remise || ht) tot.push([t.totalHT, argent(k.ht, dev, L)]);
      tot.push([ht ? t.tva(pct(d.tva, L)) : t.tvaFacturee, argent(k.tva, dev, L)]);
    }
    /* Devis sans remise ni TVA : le total est déjà la grande carte noire, comme dans le modèle. */
    if (tot.length || d.type === 'facture') B.push({ html: '<dl class="dvd-totaux">' + tot.map(([a, b]) => '<div><dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd></div>').join('') +
      '<div class="dvd-t"><dt>' + esc(d.type === 'facture' ? t.totalPayer : t.total) + '</dt><dd>' + esc(argent(k.total, dev, L)) + '</dd></div></dl>' });

    const dTotal = ht ? t.dTTC(pct(d.tva, L)) : t.dFinal;
    let carteV;
    if (d.type === 'devis' && d.acompte > 0 && d.acompte <= k.total) carteV = '<p class="dvd-lab">' + esc(t.carteAcompte) + '</p><div><p class="dvd-mt">' + argentGrand(d.acompte, dev, L) + '</p><p class="dvd-d">' + esc(t.dAcompte(pct(Math.round(d.acompte * 10000 / Math.max(1, k.total)), L))) + '</p></div>';
    else if (d.type === 'devis') carteV = '<p class="dvd-lab">' + esc(t.carteValidite) + '</p><div><p class="dvd-mt dvd-moyen">' + esc(jour(plusJours(d.date, d.validite), L)) + '</p><p class="dvd-d">' + esc(t.dValidite) + '</p></div>';
    else carteV = '<p class="dvd-lab">' + esc(t.carteEcheance) + '</p><div><p class="dvd-mt dvd-moyen">' + esc(jour(d.echeance || d.date, L)) + '</p><p class="dvd-d">' + esc(t.dEcheance) + '</p></div>';
    B.push({ html: '<section class="dvd-prix"><div class="dvd-carte dvd-n"><p class="dvd-lab">' + esc(d.type === 'facture' ? t.totalPayer : t.carteTotal) + '</p><div><p class="dvd-mt">' + argentGrand(k.total, dev, L) + '</p><p class="dvd-d">' + esc(dTotal) + '</p></div></div><div class="dvd-carte dvd-v">' + carteV + '</div></section>' });
    B.push({ html: '<p class="dvd-final">' + esc(t.final(t.devises[dev] || dev)) + '</p>' });

    /* Frise des paiements : devis avec acompte, ou facture d'acompte / de solde. */
    let ac = 0, so = 0, on = '';
    if (d.type === 'devis') { ac = d.acompte; so = k.total - d.acompte; }
    else if (d.devisId && d.part !== 'total') {
      const dv = docParId(d.devisId);
      if (dv) { const tt = calculer(dv).total; ac = dv.acompte; so = tt - dv.acompte; on = d.part; }
    }
    const fr = ac > 0 && so > 0;
    if (fr) {
      const p = Math.round(ac * 10000 / (ac + so));
      const ici = '<em>' + esc(t.cetteFacture) + '</em>';
      B.push({ html: '<section><p class="dvd-lab dvd-lab--frise">' + esc(d.type === 'devis' ? t.paiementPct(pct(p, L)) : t.paiementLab) + '</p><div class="dvd-frise">' +
        '<div class="dvd-et' + (on === 'acompte' ? ' dvd-on' : '') + '"><b>' + esc(argent(ac, dev, L, 'auto')) + '</b><span>' + esc(t.aCommande) + '</span>' + (on === 'acompte' ? ici : '') + '</div>' +
        '<div class="dvd-et' + (on === 'solde' ? ' dvd-on' : '') + '"><b>' + esc(argent(so, dev, L, 'auto')) + '</b><span>' + esc(t.aLivraison) + '</span>' + (on === 'solde' ? ici : '') + '</div>' +
        '<div class="dvd-et"><b>' + esc(t.reglement) + '</b><span>' + lignesTexte(d.paiement || '') + '</span></div></div></section>' });
    }
    if (d.type === 'devis') {
      /* Une clause très longue (CGV collées d'un bloc) est coupée en morceaux de phrases entières :
         sinon elle dépassait la page et la fin disparaissait à l'impression. */
      const cs = conditions(d.conditions).flatMap(x => morceaux(x.texte).map((m, i) => ({ titre: i ? '' : x.titre, texte: m })));
      if (!fr && d.paiement) cs.unshift({ titre: t.paiement, texte: d.paiement });
      /* Comme le modèle : 3 colonnes équilibrées, l'ordre est gardé ; par paquets de 6 pour pouvoir changer de page. */
      for (let i = 0; i < cs.length; i += 6) {
        const cols = colonnes(cs.slice(i, i + 6));
        B.push({ html: '<section class="dvd-clauses' + (i ? ' dvd-clauses--suite' : '') + '">' + cols.map(col => '<div class="dvd-col">' + col.map(x => '<div>' + (x.titre ? '<h2>' + esc(x.titre) + '</h2>' : '') + '<p>' + esc(x.texte) + '</p></div>').join('') + '</div>').join('') + '</section>' });
      }
      d.notes.split(/\n\s*\n/).filter(x => x.trim()).forEach((x, i) => B.push({ html: '<section class="dvd-notes">' + (i ? '' : '<h2>' + esc(t.notes) + '</h2>') + '<p>' + lignesTexte(x.trim()) + '</p></section>' }));
      if (e.mentions) B.push({ html: '<p class="dvd-mentions">' + lignesTexte(e.mentions) + '</p>' });
      B.push({ html: '<section class="dvd-accord"><div class="dvd-t">' + esc(t.accord) + '</div><div><p class="dvd-lab">' + esc(t.date) + '</p></div><div><p class="dvd-lab">' + esc(t.nom) + '</p></div><div><p class="dvd-lab">' + esc(t.signature) + '</p></div></section>', bas: true });
    } else {
      d.notes.split(/\n\s*\n/).filter(x => x.trim()).forEach((x, i) => B.push({ html: '<section class="dvd-notes">' + (i ? '' : '<h2>' + esc(t.notes) + '</h2>') + '<p>' + lignesTexte(x.trim()) + '</p></section>' }));
      const infos = [];
      if (d.paiement && !fr) infos.push([t.paiement, d.paiement]);
      if (e.mentions) infos.push([t.mentions, e.mentions]);
      if (infos.length) B.push({ html: '<section class="dvd-infos dvd-infos--' + infos.length + '">' + infos.map(([a, b]) => '<div><h2>' + esc(a) + '</h2><p>' + lignesTexte(b) + '</p></div>').join('') + '</section>', bas: true });
    }
    return B;
  }
  /* Texte → morceaux de max caractères au plus, coupés après une phrase (sinon après un mot). */
  function morceaux(s, max = 600) {
    s = String(s || '');
    if (s.length <= max) return [s];
    const out = []; let cur = '';
    (s.match(/[^.!?;]+[.!?;]*\s*/g) || [s]).forEach(ph => {
      if (cur && (cur + ph).length > max) { out.push(cur.trim()); cur = ''; }
      while (ph.length > max) { const i = ph.lastIndexOf(' ', max); const n = i > max / 2 ? i : max; out.push(ph.slice(0, n).trim()); ph = ph.slice(n); }
      cur += ph;
    });
    if (cur.trim()) out.push(cur.trim());
    return out.filter(Boolean);
  }
  /* Coupe une suite de conditions en 3 colonnes contiguës dont la plus haute est la plus basse possible. */
  function colonnes(cs) {
    const h = cs.map(x => x.texte.length + (x.titre ? 70 : 0) + 40), som = (a, b) => h.slice(a, b).reduce((x, y) => x + y, 0);
    let mieux = null;
    for (let i = 0; i <= cs.length; i++) for (let j = i; j <= cs.length; j++) {
      const m = Math.max(som(0, i), som(i, j), som(j, cs.length));
      if (!mieux || m < mieux.m) mieux = { m, i, j };
    }
    return [cs.slice(0, mieux.i), cs.slice(mieux.i, mieux.j), cs.slice(mieux.j)];
  }
  function docParId(id) { for (const c of D.contacts) { const x = Array.isArray(c.documents) ? c.documents.find(d => d && d.id === id) : null; if (x) return x; } return null; }

  /* Mise en pages A4 : les blocs remplissent la page ; ce qui déborde passe à la page suivante. */
  function frag(html) { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; }
  function paginer(cible, d, k) {
    const t = T[d.langue];
    cible.textContent = '';
    const pages = [];
    const nouvelle = () => {
      const ds = designValide(d.design);
      const cadre = frag('<div class="dv-cadre"><article class="dvd-feuille' + (ds === 'classique' ? '' : ' dvd-d-' + ds) + '">' + tete(d, t, !pages.length) + '<div class="dvd-corps"></div>' + pied(d) + '</article></div>');
      /* Place du « Page i sur n » réservée PENDANT la mise en pages : posé après coup dans un pied vide
         (émetteur sans nom ni site), il rehaussait le pied et la page débordait de 2 à 3 px. */
      cadre.querySelector('.dvd-num').textContent = t.page(88, 88);
      cible.appendChild(cadre); pages.push(cadre); return cadre.querySelector('.dvd-corps');
    };
    const deborde = corps => corps.scrollHeight > corps.clientHeight + 1;
    let trop = false;
    let corps = nouvelle();
    blocs(d, k, t).forEach(b => {
      if (b.table) {
        let tb = null;
        b.lignes.forEach(tr => {
          if (!tb) { const tab = frag('<table class="dvd-lignes">' + b.table + '<tbody></tbody></table>'); corps.appendChild(tab); tb = tab.tBodies[0]; }
          const row = frag('<table><tbody>' + tr + '</tbody></table>').tBodies[0].rows[0];
          tb.appendChild(row);
          /* Sur une page neuve le corps n'a qu'un enfant (le tableau) : sans tb.rows.length > 1, plus aucune
             coupe au-dela de la page 1, et les lignes en trop disparaissaient de l'impression. */
          if (deborde(corps) && (corps.children.length > 1 || tb.rows.length > 1)) {
            row.remove();
            if (!tb.rows.length) tb.parentNode.remove();
            corps = nouvelle();
            const tab = frag('<table class="dvd-lignes">' + b.table + '<tbody></tbody></table>'); corps.appendChild(tab); tb = tab.tBodies[0];
            tb.appendChild(row);
          }
        });
        return;
      }
      const el = frag(b.html);
      corps.appendChild(el);
      if (deborde(corps) && corps.children.length > 1) { el.remove(); corps = nouvelle(); corps.appendChild(el); }
      if (deborde(corps) && corps.children.length === 1) trop = true;   /* bloc plus haut qu'une page, même seul */
    });
    pages.forEach((p, i) => { p.querySelector('.dvd-num').textContent = pages.length > 1 ? t.page(i + 1, pages.length) : ''; });
    paginer.trop = trop;
    return pages.length;
  }

  /* ---------- éditeur plein écran ---------- */
  function champ(label, html, cls = '') { return '<label class="dv-champ ' + cls + '"><span class="mono">' + label + '</span>' + html + '</label>'; }
  const inp = (f, v, extra = '') => '<input class="champ" data-f="' + f + '" value="' + esc(v) + '" ' + extra + '>';
  const zone = (f, v, extra = '') => '<textarea class="champ" data-f="' + f + '" ' + extra + '>' + esc(v) + '</textarea>';
  const sel = (f, opts, v) => '<select class="champ" data-f="' + f + '">' + opts.map(([a, b]) => '<option value="' + esc(a) + '"' + (a === v ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '</select>';
  /* Lignes types proposées : celles du modèle choisi, dans la langue du document. */
  const lignesTypes = F => { const m = F.modele && (Array.isArray(window.MODELES_DEVIS) ? window.MODELES_DEVIS : []).find(y => y.id === F.modele); const t = m && (m[F.langue] || m.fr); return t ? t.lignes.map(l => l[0]) : []; };

  /* Repère de prix d'une ligne de modèle : un EXEMPLE grisé dans le champ (placeholder), jamais une valeur.
     Il n'existe que dans le formulaire (F.lignes[i].repere) : compiler() ne le lit pas, rien n'est enregistré.
     Repères écrits en euros dans modeles-devis.js, convertis en ordre de grandeur arrondi pour les autres devises
     (taux ronds, volontairement approximatifs : c'est un exemple, pas un tarif). Devise inconnue : aucun repère. */
  const FACTEUR_REPERE = { EUR: 1, USD: 1, GBP: 1, CHF: 1, CAD: 1.5, MAD: 10, AED: 4, SAR: 4, QAR: 4, TND: 3, DZD: 150, XOF: 650 };
  function arrondiRepere(v) { if (!(v > 0)) return 0; const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / p) * p; }
  function texteRepere(eur, devise) {
    const f = FACTEUR_REPERE[devise]; if (!f || !(eur > 0)) return '';
    const en = !!(window.WKI18N && WKI18N.langue === 'en');
    return (en ? 'e.g. ' : 'ex. ') + argent(arrondiRepere(eur * f) * 100, devise, en ? 'en' : 'fr', 'auto');
  }
  const repereDe = (m, i) => { const r = m && Array.isArray(m.reperes) ? Number(m.reperes[i]) : 0; return r > 0 ? r : 0; };
  /* Modèles de devis par métier (modeles-devis.js) : description, lignes, validité et conditions, prix vides. */
  const MODELES = () => (Array.isArray(window.MODELES_DEVIS) ? window.MODELES_DEVIS : []);
  const texteModele = (m, l) => (m && (m[l] || m.fr)) || null;
  function appliquerModele(F, m) {
    const t = texteModele(m, F.langue); if (!t) return;
    F.modele = m.id; F.objet = t.objet || '';
    F.lignes = t.lignes.map(([libelle, detail, qte], i) => ({ libelle, detail: detail || '', qte: qte || '1', pu: '', repere: repereDe(m, i) }));
    if (t.conditions) F.conditions = t.conditions;
    if (Number(m.validite) > 0) F.validite = String(m.validite);
  }
  /* Le document change de langue : si le contenu du modèle n'a pas été retouché, il passe dans l'autre langue. */
  function modeleIntact(F, m, l) {
    const t = texteModele(m, l); if (!t) return false;
    const lignesOk = F.lignes.length === t.lignes.length && F.lignes.every((x, i) => x.libelle === t.lignes[i][0] && x.detail === (t.lignes[i][1] || ''));
    return lignesOk && (F.objet || '') === (t.objet || '');
  }
  function htmlForm(c) {
    const F = DV.F, e = emetteur(), devis = F.type === 'devis';
    const devisDuContact = docsDe(c).filter(d => d.type === 'devis' && d.statut !== 'annule' && d.id !== F.id);
    return '<fieldset class="dv-fs"' + (DV.lecture ? ' disabled' : '') + '>' +
      (e.nom ? '' : '<p class="dv-alerte" data-dv-alerte-emetteur>Renseigne ton entreprise dans Réglages : elle apparaît en haut de chaque document. <a href="#/reglages">Aller aux réglages</a></p>') +
      (DV.lecture ? '<p class="dv-info">Document ' + esc(NOM_STATUT[F.statut].toLowerCase()) + ' : lecture seule. Duplique-le pour en faire une nouvelle version.</p>' : '') +
      (devis && !DV.lecture && MODELES().length ? '<section class="dv-section"><h3>Modèle de devis</h3>' + champ('Partir d’un modèle de ton métier (remplit la description, les lignes et les conditions)', '<select class="champ" data-dv-modele><option value="">Vierge (aucun modèle)</option>' + MODELES().map(m => '<option value="' + esc(m.id) + '"' + (F.modele === m.id ? ' selected' : '') + '>' + esc(m.nom) + '</option>').join('') + '</select>') + '</section>' : '') +
      '<section class="dv-section"><h3>Document</h3><div class="dv-grille">' +
        champ('Numéro', '<input class="champ" value="' + esc(F.numero || 'Attribué à l’enregistrement') + '" disabled data-dv-numero>') +
        champ('Date', inp('date', F.date, 'type="date"')) +
        champ('Langue du document', sel('langue', [['fr', 'Français'], ['en', 'English']], F.langue)) +
        champ('Devise', sel('devise', [...new Set([...devises(), F.devise])].map(x => [x, x]), F.devise)) +
        champ('Design du document', sel('design', DESIGNS, designValide(F.design)), 'dv-champ--large') +
        (devis ? champ('Validité (jours)', inp('validite', F.validite, 'type="number" min="1" max="365" inputmode="numeric"'))
               : champ('Échéance', inp('echeance', F.echeance, 'type="date"'))) +
        (devis ? '' : champ('Devis lié', sel('devisId', [['', 'Aucun'], ...devisDuContact.map(d => [d.id, 'n° ' + d.numero + ' · ' + argent(calculer(d).total, d.devise, 'fr')])], F.devisId))) +
        (!devis && F.devisId ? champ('Facturer', sel('part', [['total', 'Le total du devis'], ['acompte', 'L’acompte'], ['solde', 'Le solde']], F.part)) : '') +
      '</div></section>' +
      '<section class="dv-section"><h3>Client</h3>' +
        champ('Nom sur le document', inp('clientTitre', F.clientTitre, 'maxlength="200"')) +
        champ('Détails (une information par ligne)', zone('clientDetails', F.clientDetails, 'rows="4" maxlength="800"')) +
      '</section>' +
      (devis ? '<section class="dv-section"><h3>Le projet</h3>' + champ('Description courte (facultatif)', zone('objet', F.objet, 'rows="3" maxlength="900"')) + '</section>' : '') +
      '<section class="dv-section"><h3>Lignes</h3><div class="dv-lignes" data-dv-lignes>' + htmlLignes() + '</div>' +
        '<div class="dv-ajouts"><button type="button" class="btn btn--petit" data-dv-ligne>+ Ajouter une ligne</button>' +
        (lignesTypes(F).length ? '<select class="champ dv-types" data-dv-type aria-label="Ajouter une ligne type"><option value="">+ Ligne type…</option>' + lignesTypes(F).map(x => '<option>' + esc(x) + '</option>').join('') + '</select>' : '') + '</div>' +
      '</section>' +
      '<section class="dv-section"><h3>Remise et TVA</h3><div class="dv-grille">' +
        champ('Remise', '<div class="duo">' + inp('remise', F.remise, 'inputmode="decimal" placeholder="0"') + sel('remiseMode', [['pct', '%'], ['montant', F.devise]], F.remiseMode) + '</div>') +
        champ('TVA (%)', inp('tva', F.tva, 'inputmode="decimal" placeholder="0"')) +
      '</div></section>' +
      '<section class="dv-section"><h3>Paiement</h3>' +
        (devis ? '<div class="dv-grille">' + champ('Acompte (' + esc(F.devise) + ')', '<div class="duo dv-duo-btn">' + inp('acompte', F.acompte, 'inputmode="decimal" placeholder="0"') + '<button type="button" class="btn btn--petit" data-dv-50>' + pctDefaut() + ' %</button></div>') +
          champ('Solde à la livraison', '<input class="champ" disabled data-dv-solde>') + '</div>' : '') +
        champ('Règlement (moyen ou coordonnées de paiement)', zone('paiement', F.paiement, 'rows="3" maxlength="1200"')) +
      '</section>' +
      (devis ? '<section class="dv-section"><h3>Conditions</h3>' + champ('Une condition par ligne, sous la forme « Titre : texte »', zone('conditions', F.conditions, 'rows="7" maxlength="4000"')) + '</section>' : '') +
      '<section class="dv-section"><h3>Notes</h3>' + champ('Visible sur le document (facultatif)', zone('notes', F.notes, 'rows="3" maxlength="2000"')) + '</section>' +
      '</fieldset><div class="dv-resume" data-dv-resume aria-live="polite"></div>';
  }
  function htmlLignes() {
    const F = DV.F;
    return F.lignes.map((l, i) => '<div class="dv-ligne" data-i="' + i + '">' +
      '<input class="champ dv-l-lib" data-l="libelle" value="' + esc(l.libelle) + '" placeholder="Prestation" aria-label="Prestation, ligne ' + (i + 1) + '" maxlength="300">' +
      '<input class="champ dv-l-det" data-l="detail" value="' + esc(l.detail) + '" placeholder="Détail (facultatif)" aria-label="Détail, ligne ' + (i + 1) + '" maxlength="600">' +
      '<label class="dv-l-q"><span class="mono">Qté</span><input class="champ" data-l="qte" value="' + esc(l.qte) + '" inputmode="decimal"></label>' +
      '<label class="dv-l-pu"><span class="mono">Prix unitaire</span><input class="champ" data-l="pu" value="' + esc(l.pu) + '" inputmode="decimal" placeholder="' + esc(texteRepere(l.repere, F.devise) || '0') + '"' + (l.repere ? ' translate="no"' : '') + '></label>' +
      '<p class="dv-l-mt" data-l-mt></p>' +
      '<span class="dv-l-ordre"><button type="button" class="mini" data-dv-monter="' + i + '" aria-label="Monter la ligne ' + (i + 1) + '" title="Monter"' + (i ? '' : ' disabled') + '>↑</button>' +
      '<button type="button" class="mini" data-dv-descendre="' + i + '" aria-label="Descendre la ligne ' + (i + 1) + '" title="Descendre"' + (i < F.lignes.length - 1 ? '' : ' disabled') + '>↓</button></span>' +
      '<button type="button" class="mini dv-l-suppr" data-dv-suppr="' + i + '" aria-label="Supprimer la ligne ' + (i + 1) + '">×</button></div>').join('') ||
      '<p class="vide">Aucune ligne.</p>';
  }

  function ouvrir(c, F, lecture) {
    if (DV.ouvert) fermer(true);
    DV.ouvert = true; DV.contactId = c.id; DV.F = F; DV.sale = false; DV.lecture = !!lecture; DV.onglet = 'form';
    DV.retour = document.activeElement;
    const titre = (F.type === 'devis' ? 'Devis' : 'Facture') + ' pour ' + (F.clientTitre || c.entreprise || c.nom || '');
    const el = frag('<div class="dv" role="dialog" aria-modal="true" aria-labelledby="dv-titre" data-onglet="form">' +
      '<header class="dv-barre"><div class="dv-barre__t"><p class="mono" data-dv-etat></p><h2 id="dv-titre">' + esc(titre) + '</h2></div>' +
      '<div class="dv-onglets" role="tablist"><button type="button" class="btn btn--petit" role="tab" data-dv-onglet="form" aria-selected="true">Modifier</button><button type="button" class="btn btn--petit" role="tab" data-dv-onglet="apercu" aria-selected="false">Aperçu</button></div>' +
      '<div class="dv-barre__actions"><button type="button" class="btn" data-dv-fermer aria-label="Fermer l\u2019éditeur" title="Fermer l\u2019éditeur">\u2715</button>' +
      (F.id ? '<button type="button" class="btn" data-dv-dupliquer>Dupliquer</button>' : '') +
      '<button type="button" class="btn" data-dv-imprimer title="Imprimer ou enregistrer en PDF">PDF</button>' +
      (DV.lecture ? '' : '<button type="button" class="btn btn--lime" data-dv-enregistrer>Enregistrer</button>') + '</div></header>' +
      '<div class="dv-corps"><form class="dv-form" novalidate autocomplete="off"></form><div class="dv-apercu" aria-label="Aperçu du document"><div class="dv-pages"></div></div></div></div>');
    document.body.appendChild(el);
    document.body.classList.add('dv-ouvert');
    const app = $('.app'); if (app) app.inert = true;
    const form = $('.dv-form', el);
    form.innerHTML = htmlForm(c);
    brancherEditeur(el, form);
    majEtat();
    DV.ro = new ResizeObserver(echelle); DV.ro.observe($('.dv-apercu', el));
    apercu(true);
    const premier = $('input:not([disabled]),select,textarea', form); if (premier && !DV.lecture) premier.focus({ preventScroll: true });
    else $('[data-dv-fermer]', el).focus();
  }
  function fermer(force) {
    if (!DV.ouvert) return true;
    if (!force && DV.sale && !DV.lecture && !confirm('Fermer sans enregistrer les modifications ?')) return false;
    const el = $('.dv'); if (el) el.remove();
    if (DV.ro) DV.ro.disconnect();
    document.body.classList.remove('dv-ouvert');
    const app = $('.app'); if (app) app.inert = false;
    DV.ouvert = false; DV.F = null; DV.sale = false;
    if (DV.retour && document.contains(DV.retour)) DV.retour.focus({ preventScroll: true });
    return true;
  }
  function majEtat() {
    const e = $('[data-dv-etat]'); if (!e) return;
    const F = DV.F;
    e.textContent = (F.numero ? 'N° ' + F.numero + ' · ' : 'Nouveau · ') + NOM_STATUT[F.statut] + (DV.sale ? ' · modifications non enregistrées' : '');
  }
  function brancherEditeur(el, form) {
    form.addEventListener('submit', ev => ev.preventDefault());
    form.addEventListener('input', ev => {
      const x = ev.target, F = DV.F;
      if (x.dataset.f) {
        const f = x.dataset.f;
        if (['langue', 'devisId', 'part', 'devise'].includes(f)) return;   /* traités au « change » */
        F[f] = x.value;
        if (f === 'acompte') F.acompteAuto = false;
      } else if (x.dataset.l) {
        const i = +x.closest('[data-i]').dataset.i; F.lignes[i][x.dataset.l] = x.value;
      } else return;
      sali(); apercu();
    });
    form.addEventListener('change', ev => {
      const x = ev.target, F = DV.F, c = contact(DV.contactId);
      if (x.matches('[data-dv-modele]')) {
        const m = MODELES().find(y => y.id === x.value);
        if (!m) { F.modele = ''; return; }
        const rempli = F.lignes.some(l => String(l.libelle || '').trim() || String(l.pu || '').trim()) || String(F.objet || '').trim();
        if (rempli && !confirm('Remplacer la description, les lignes et les conditions par celles du modèle « ' + m.nom + ' » ?')) { x.value = F.modele || ''; return; }
        appliquerModele(F, m); reForm(c); sali(); apercu(); return;
      }
      if (x.matches('[data-dv-type]')) { if (x.value) { const m = MODELES().find(y => y.id === F.modele), t = texteModele(m, F.langue), l0 = t && t.lignes.find(l => l[0] === x.value); F.lignes.push({ libelle: x.value, detail: l0 ? l0[1] || '' : '', qte: l0 ? l0[2] || '1' : '1', pu: '', repere: l0 ? repereDe(m, t.lignes.indexOf(l0)) : 0 }); x.value = ''; reLignes(); sali(); apercu(); focusDerniere(); } return; }
      const f = x.dataset.f; if (!f) return;
      if (f === 'langue') {
        const e = emetteur(), avant = F.langue; F.langue = x.value === 'en' ? 'en' : 'fr';
        const mod = F.modele && MODELES().find(y => y.id === F.modele);
        if (mod && avant !== F.langue && modeleIntact(F, mod, avant)) {
          const tAvant = texteModele(mod, avant), prix = F.lignes.map(l => l.pu), condAvant = (F.conditions || '').trim() === (tAvant.conditions || '').trim();
          const garde = F.conditions, val = F.validite; appliquerModele(F, mod); F.validite = val; F.lignes.forEach((l, i) => { l.pu = prix[i] || ''; });
          if (!condAvant) F.conditions = garde;
        }
        const P = { fr: e.paiement, en: e.paiementEn }, C = { fr: e.conditions, en: e.conditionsEn };
        if (F.paiement.trim() === (P[avant] || '').trim()) F.paiement = P[F.langue] || '';
        if (F.type === 'devis' && F.conditions.trim() === (C[avant] || '').trim()) F.conditions = C[F.langue] || '';
        reForm(c);
      } else if (f === 'devise') { F.devise = x.value; reForm(c); }
      else if (f === 'validite') { borneValidite(true); }
      else if (f === 'devisId' || f === 'part') {
        F[f] = x.value;
        const dv = F.devisId ? docsDe(c).find(d => d.id === F.devisId) : null;
        if (dv) remplirDepuisDevis(F, dv, f === 'devisId' ? (partSuggeree(c, dv) || 'total') : F.part);
        else { F.devisNumero = ''; F.part = 'total'; }
        reForm(c);
      }
      sali(); apercu();
    });
    form.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const F = DV.F;
      if (b.hasAttribute('data-dv-ligne')) { F.lignes.push({ libelle: '', detail: '', qte: '1', pu: '' }); reLignes(); focusDerniere(); }
      else if (b.dataset.dvSuppr != null) { F.lignes.splice(+b.dataset.dvSuppr, 1); reLignes(); }
      else if (b.dataset.dvMonter != null || b.dataset.dvDescendre != null) {
        const i = +(b.dataset.dvMonter != null ? b.dataset.dvMonter : b.dataset.dvDescendre), j = b.dataset.dvMonter != null ? i - 1 : i + 1;
        if (!F.lignes[i] || !F.lignes[j]) return;
        [F.lignes[i], F.lignes[j]] = [F.lignes[j], F.lignes[i]];
        reLignes();
        /* Le focus suit la ligne déplacée (ou reste sur le bouton s'il est encore actif). */
        const n = $('.dv-ligne[data-i="' + j + '"] [data-dv-' + (b.dataset.dvMonter != null ? 'monter' : 'descendre') + ']');
        const m = n && !n.disabled ? n : $('.dv-ligne[data-i="' + j + '"] [data-dv-' + (b.dataset.dvMonter != null ? 'descendre' : 'monter') + ']');
        if (m) m.focus();
      }
      else if (b.hasAttribute('data-dv-50')) { F.acompteAuto = true; }
      else return;
      sali(); apercu();
    });
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-dv-fermer')) fermer();
      else if (b.hasAttribute('data-dv-enregistrer')) enregistrer();
      else if (b.hasAttribute('data-dv-imprimer')) imprimer();
      else if (b.hasAttribute('data-dv-dupliquer')) { const c = contact(DV.contactId), d = c && docsDe(c).find(x => x.id === DV.F.id); if (d && fermer()) dupliquer(c, d); }
      else if (b.dataset.dvOnglet) {
        DV.onglet = b.dataset.dvOnglet; el.dataset.onglet = DV.onglet;
        $$('[data-dv-onglet]', el).forEach(o => o.setAttribute('aria-selected', String(o === b)));
        echelle();
      }
    });
    const lien = $('[data-dv-alerte-emetteur] a', form);
    if (lien) lien.addEventListener('click', ev => { if (!fermer()) ev.preventDefault(); });
  }
  /* Validité d'un devis : 1 à 365 jours. Le champ montre la valeur retenue, et un message le dit. */
  function borneValidite(dire) {
    const F = DV.F; if (!F || F.type !== 'devis') return;
    const brutV = String(F.validite == null ? '' : F.validite).trim(), n = parseInt(brutV, 10);
    let v = n, msg = '';
    if (!Number.isFinite(n) || n < 1) { v = 30; msg = brutV ? 'Validité invalide : 30 jours retenus.' : ''; }
    else if (n > MAX_VALIDITE) { v = MAX_VALIDITE; msg = 'Validité ramenée à ' + MAX_VALIDITE + ' jours, le maximum.'; }
    if (String(v) === brutV) return;
    F.validite = String(v);
    const x = $('.dv-form [data-f="validite"]'); if (x) x.value = F.validite;
    if (dire && msg) toast(msg);
  }
  function sali() { if (!DV.lecture) { DV.sale = true; majEtat(); } }
  function reLignes() { const z = $('[data-dv-lignes]'); if (z) z.innerHTML = htmlLignes(); }
  function reForm(c) { const f = $('.dv-form'); if (f) { const y = f.scrollTop; f.innerHTML = htmlForm(c); f.scrollTop = y; } }
  function focusDerniere() { const l = $$('.dv-ligne .dv-l-lib'); if (l.length) l[l.length - 1].focus(); }

  function apercu(tout) {
    clearTimeout(DV.minuteur);
    const go = () => {
      if (!DV.ouvert) return;
      const { d, k, err, ligneTrop, remiseTrop } = compiler(DV.F);
      d.emetteur = emetteur();
      if (DV.F.id) { const c = contact(DV.contactId), ex = c && docsDe(c).find(x => x.id === DV.F.id); if (ex && DV.lecture) d.emetteur = { ...ex.emetteur, logo: emetteur().logo }; }
      if (!d.numero) d.numero = '';
      const n = paginer($('.dv-pages'), d, k);
      echelle();
      /* Montants de chaque ligne, solde, résumé et erreurs dans le formulaire. */
      $$('.dv-ligne').forEach((row, i) => { const m = $('[data-l-mt]', row); if (m) m.textContent = k.montants[i] != null ? argent(k.montants[i], d.devise, 'fr') : ''; });
      const s = $('[data-dv-solde]'); if (s) s.value = argent(Math.max(0, k.total - d.acompte), d.devise, 'fr');
      const a = $('[data-f="acompte"]'); if (a && DV.F.acompteAuto && document.activeElement !== a) a.value = brut(d.acompte);
      $$('.dv-form [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      err.forEach(e => { const m = /^l(\d+)(qte|pu)$/.exec(e); const x = m ? $('.dv-ligne[data-i="' + m[1] + '"] [data-l="' + m[2] + '"]') : $('.dv-form [data-f="' + e + '"]'); if (x) x.setAttribute('aria-invalid', 'true'); });
      const r = $('[data-dv-resume]');
      const F = DV.F, autres = err.filter(x => x !== 'acompte' && !(remiseTrop && x === 'remise') && !(ligneTrop && /^l\d+pu$/.test(x)));
      const avis = [];
      if (d.type === 'devis' && !DV.lecture) {
        const v = parseInt(F.validite, 10);
        if (Number.isFinite(v) && v > MAX_VALIDITE) avis.push('Validité ramenée à ' + MAX_VALIDITE + ' jours, le maximum.');
        if (!F.acompteAuto && d.acompte > 0 && F.total0 != null && k.total !== F.total0 && k.total > 0 && d.acompte <= k.total)
          avis.push('Le total a changé : l’acompte reste à ' + argent(d.acompte, d.devise, 'fr') + ' (' + pct(Math.round(d.acompte * 10000 / k.total), 'fr') + ' du total). « ' + pctDefaut() + ' % » le recalcule.');
      }
      const nVides = d.lignes.filter(l => l.puVide).length;
      if (nVides && !DV.lecture) avis.push(nVides > 1 ? nVides + ' lignes n’ont pas encore de prix : le total est incomplet.' : 'Une ligne n’a pas encore de prix : le total est incomplet.');
      if (d.type === 'facture' && !DV.lecture && F.devisId && dejaFacture(contact(DV.contactId), F.devisId, F.part, F.id))
        avis.push('Attention : ce devis a déjà une facture pour ' + (F.part === 'acompte' ? 'l’acompte' : F.part === 'solde' ? 'le solde' : 'tout ou partie du montant') + '. Vérifie avant d’en faire une deuxième.');
      if (r) r.innerHTML = '<span>Total <b>' + esc(argent(k.total, d.devise, 'fr')) + '</b></span><span class="mono">' + n + ' page' + (n > 1 ? 's' : '') + ' A4</span>' +
        (err.length ? '<span class="dv-err">' + (err.includes('acompte') ? 'L’acompte dépasse le total. ' : '') +
          (remiseTrop ? 'La remise (' + esc(argent(d.remise.valeur, d.devise, 'fr')) + ') dépasse le sous-total (' + esc(argent(k.sousTotal, d.devise, 'fr')) + '). ' : '') +
          (ligneTrop ? 'Le montant d’une ligne dépasse ' + esc(argent(MAX_LIGNE, d.devise, 'fr')) + ', le maximum. ' : '') +
          (autres.length ? (() => {
            /* Valeur saisie derrière chaque champ en erreur : « 12.345 » mérite un message à part. */
            const brut = ch => { const m = /^l(\d+)(qte|pu)$/.exec(ch); return m ? ((F.lignes || [])[m[1]] || {})[m[2]] : F[ch]; };
            const amb = autres.map(brut).filter(ambigu);
            return amb.length ? 'Montant ambigu : « ' + esc(String(amb[0]).trim()) + ' » peut se lire en milliers ou en décimales. Écris 12345 pour des milliers, ou 12,35 (deux chiffres au plus après la virgule) pour des centimes.' +
              (amb.length < autres.length ? ' Un autre montant est mal saisi.' : '') : 'Un montant est mal saisi (chiffres seulement, virgule pour les centimes).';
          })() : '') + '</span>' : '') +
        avis.map(a => '<span class="dv-err dv-avis">' + esc(a) + '</span>').join('') +
        (paginer.trop ? '<span class="dv-err" data-dv-trop>Un texte est plus haut qu’une page A4 : sa fin serait coupée à l’impression. Raccourcis-le ou coupe-le en plusieurs paragraphes.</span>' : '');
    };
    if (tout) { polices().then(go); } else DV.minuteur = setTimeout(go, 90);
  }
  function polices() {
    if (!DV.polices) DV.polices = Promise.all(['600 12px "Inter Tight"', '400 12px "Inter Tight"', 'italic 400 12px "Instrument Serif"', '500 12px "JetBrains Mono"']
      .map(f => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready);
    return DV.polices;
  }
  function echelle() {
    const a = $('.dv-apercu'), p = $('.dv-pages'); if (!a || !p) return;
    const mm = 96 / 25.4, larg = a.clientWidth - (window.innerWidth <= 600 ? 24 : 48);
    DV.k = Math.max(0.2, Math.min(1, larg / (210 * mm)));
    p.style.setProperty('--k', DV.k.toFixed(4));
  }

  /* ---------- enregistrement ---------- */
  function enregistrer() {
    if (!DV.ouvert || DV.lecture) return false;
    const c = contact(DV.contactId); if (!c) { toast('Contact introuvable'); return false; }
    borneValidite(false);
    const { d, err, ligneTrop, remiseTrop } = compiler(DV.F);
    /* Un prix vide ne part jamais comme un montant (0 ou repère) : il faut le saisir, 0 compris pour une ligne offerte. */
    const iVide = d.lignes.findIndex(l => l.puVide);
    if (iVide >= 0) {
      const x = $('.dv-ligne[data-i="' + iVide + '"] [data-l="pu"]'); if (x) { x.setAttribute('aria-invalid', 'true'); x.focus(); }
      toast('Indique le prix de la ligne « ' + d.lignes[iVide].libelle + ' » (0 si elle est offerte)'); return false;
    }
    d.lignes = d.lignes.filter(l => l.libelle || l.pu);
    if (contientEin({ d, e: emetteur() })) { toast('Sécurité : un numéro EIN apparaît dans le document. Enregistrement bloqué.'); return false; }
    if (remiseTrop) { toast('La remise dépasse le sous-total : corrige-la'); apercu(); return false; }
    if (ligneTrop) { toast('Le montant d’une ligne dépasse ' + argent(MAX_LIGNE, d.devise, 'fr') + ' : corrige la ligne en rouge'); apercu(); return false; }
    if (err.some(x => x !== 'acompte')) { toast('Corrige les montants signalés en rouge'); apercu(); return false; }
    if (!d.lignes.length || d.lignes.some(l => !l.libelle)) { toast(d.lignes.length ? 'Chaque ligne a besoin d’un libellé' : 'Ajoute au moins une ligne'); return false; }
    if (!d.client.titre) { toast('Indique le nom du client sur le document'); return false; }
    const k = calculer(d); d.total = k.total;
    if (!(d.total > 0)) { toast('Le total vaut 0 : saisis au moins un prix'); return false; }
    if (d.type === 'devis' && d.acompte > d.total) { toast('L’acompte dépasse le total'); apercu(); return false; }
    const docs = docsDe(c); if (!Array.isArray(c.documents)) c.documents = docs;
    const ex = d.id ? c.documents.find(x => x.id === d.id) : null;
    if (ex && ex.statut !== 'brouillon') { toast('Document ' + NOM_STATUT[ex.statut].toLowerCase() + ' : duplique-le pour le modifier'); return false; }
    const e = emetteur();
    d.emetteur = { ...e, logo: '' };   /* instantané de l'émetteur, sans le logo (lu dans les réglages) */
    if (ex) { d.numero = ex.numero; d.statut = ex.statut; d.cree = ex.cree; d.envoyeLe = ex.envoyeLe || ''; d.payeLe = ex.payeLe || ''; }
    else {
      d.id = uid(); d.numero = prochainNumero(d.type, +d.date.slice(0, 4)); d.statut = 'brouillon'; d.cree = Date.now(); d.envoyeLe = ''; d.payeLe = '';
      if (!NUM.test(d.numero) || tousDocs().some(x => x.type === d.type && x.numero === d.numero)) { toast('Numéro ' + d.numero + ' déjà pris : enregistrement refusé'); return false; }
      if (!D.compteurs || typeof D.compteurs !== 'object') D.compteurs = {};
      D.compteurs[d.type] = d.numero;
      noterNumero(d.type, d.numero);
    }
    d.maj = Date.now();
    const nom = (d.type === 'devis' ? 'Devis' : 'Facture') + ' n° ' + d.numero;
    let note = '';
    if (d.type === 'devis') note = majSuivi(c, d);
    const propre = JSON.parse(JSON.stringify(d));
    if (ex) c.documents[c.documents.indexOf(ex)] = propre; else c.documents.push(propre);
    journal(c.id, 'note', nom + (ex ? ' modifié' : ' créé') + ' · ' + argent(d.total, d.devise, 'fr') + (note ? ' · ' + note : ''));
    c.maj = Date.now();
    sauver();
    DV.F.id = d.id; DV.F.numero = d.numero; DV.F.statut = d.statut; DV.sale = false; if (d.type === 'devis') DV.F.total0 = d.total;
    const n = $('[data-dv-numero]'); if (n) n.value = d.numero;
    const barre = $('.dv-barre__actions');
    if (barre && !$('[data-dv-dupliquer]', barre)) $('[data-dv-imprimer]', barre).insertAdjacentHTML('beforebegin', '<button type="button" class="btn" data-dv-dupliquer>Dupliquer</button>');
    majEtat(); apercu();
    route();
    toast(nom + ' enregistré' + (d.type === 'facture' ? 'e' : '') + (note ? ' · ' + note : ''));
    return true;
  }
  /* Devis → fiche : n° et date du devis, valeur, acompte et solde (si rien n'est encore payé sur un autre devis). */
  function majSuivi(c, d) {
    const p = projetDe(c);
    if ((p.acomptePaye || p.soldePaye) && p.devisNum && String(p.devisNum) !== d.numero) {
      return 'suivi non modifié, un paiement est noté sur le devis n° ' + p.devisNum + ' (utilise « + Nouveau devis » pour l’archiver)';
    }
    const avant = Number(c.valeur) || 0, apres = d.total / 100;
    const garde = { valeur: c.valeur, devise: c.devise, acompte: p.acompte, solde: p.solde, devisNum: p.devisNum, devisEnvoi: p.devisEnvoi, devisValidite: p.devisValidite };
    let valeurOk = true;
    if (avant !== apres || (c.devise || '') !== d.devise) {
      if (avant > 0) valeurOk = confirm('Mettre à jour la valeur du contact ?\n' + argent(Math.round(avant * 100), DEV.includes(c.devise) ? c.devise : d.devise, 'fr') + '  →  ' + argent(d.total, d.devise, 'fr'));
      if (valeurOk) { c.valeur = apres; c.devise = d.devise; }
    }
    p.devisNum = d.numero; p.devisEnvoi = d.date; p.devisValidite = d.validite;
    if (valeurOk && c.devise === d.devise) {
      if (!p.acomptePaye) p.acompte = d.acompte / 100;
      if (!p.soldePaye) p.solde = (d.total - (p.acomptePaye ? Math.round(Number(p.acompte) * 100) : d.acompte)) / 100;
    }
    /* Garde : acompte + solde doivent tomber juste sur la valeur (au centime). Sinon on remet tout comme avant. */
    const cts = x => Math.round((Number(x) || 0) * 100);
    if (valeurOk && c.devise === d.devise && cts(p.acompte) + cts(p.solde) !== cts(c.valeur)) {
      Object.assign(c, { valeur: garde.valeur, devise: garde.devise }); Object.assign(p, { acompte: garde.acompte, solde: garde.solde, devisNum: garde.devisNum, devisEnvoi: garde.devisEnvoi, devisValidite: garde.devisValidite });
      return 'suivi non modifié : acompte + solde ne tombent pas juste';
    }
    if (typeof automatismes === 'function') automatismes(c);   /* relance du devis ; l'étape ne change pas */
    return valeurOk ? '' : 'valeur du contact inchangée';
  }

  async function imprimer() {
    if (!DV.ouvert) return;
    if (!DV.lecture && (DV.sale || !DV.F.id)) { if (!enregistrer()) return; }
    if (contientEin({ f: DV.F, e: emetteur() })) { toast('Sécurité : un numéro EIN apparaît dans le document. Impression bloquée.'); return; }
    await polices();
    await new Promise(r => { clearTimeout(DV.minuteur); apercu(); setTimeout(r, 120); });
    await Promise.all($$('.dv-pages img').map(i => i.decode ? i.decode().catch(() => null) : null));
    const avant = document.title, F = DV.F;
    document.title = ((F.type === 'devis' ? (F.langue === 'en' ? 'Quote' : 'Devis') : (F.langue === 'en' ? 'Invoice' : 'Facture')) + ' ' + (F.numero || '') + ' ' + (F.clientTitre || '')).replace(/[\\/:*?"<>|]+/g, ' ').trim();
    const remettre = () => { document.title = avant; window.removeEventListener('afterprint', remettre); };
    window.addEventListener('afterprint', remettre);
    window.print();
  }

  /* ---------- actions sur un document ---------- */
  function dupliquer(c, d) {
    const F = formDepuisDoc(d);
    F.id = ''; F.numero = ''; F.statut = 'brouillon'; F.date = aujourdhui(); F.echeance = plusJours(F.date, 15); F.payeLe = '';
    ouvrir(c, F, false); DV.sale = true; majEtat();
  }
  function factureDepuis(c, dv) {
    const part = partSuggeree(c, dv);
    if (!part) {
      if (!confirm('Le devis n° ' + dv.numero + ' est déjà entièrement facturé.\nCréer une facture libre, sans lien avec ce devis ?')) return;
      ouvrir(c, nouveauForm(c, 'facture'), false); return;
    }
    const F = nouveauForm(c, 'facture');
    remplirDepuisDevis(F, dv, part);
    F.design = designValide(dv.design);   /* la facture d'un devis garde son design */
    ouvrir(c, F, false); DV.sale = true; majEtat();
  }
  function changerStatut(c, d, statut) {
    const nom = (d.type === 'devis' ? 'Devis' : 'Facture') + ' n° ' + d.numero;
    if (statut === 'impaye') { remettreImpayee(c, d, nom); return; }
    if (statut === 'accepte' || statut === 'refuse' || statut === 'renvoye') { reponseDevis(c, d, statut, nom); return; }
    if (statut === 'annule' && !confirm('Annuler ' + nom + ' ? Il reste dans la liste, marqué annulé.')) return;
    /* Un clic de trop sur « Marquer payé » figeait la facture : on demande, et « Remettre impayée » existe. */
    if (statut === 'paye' && !confirm('Marquer ' + nom + ' comme payée (' + argent(d.total, d.devise, 'fr') + ') ?\nElle passe en lecture seule ; « Remettre impayée » reste possible.')) return;
    d.statut = statut; d.maj = Date.now();
    let p = c.projet, plus = '';
    /* Un devis annule ne doit plus etre attendu dans l'argent du client. Si un paiement est deja note,
       on ne touche a rien et on le dit : c'est a l'humain de trancher. */
    if (statut === 'annule' && d.type === 'devis' && p && String(p.devisNum) === d.numero) {
      if (p.acomptePaye || p.soldePaye) toast('Devis annulé. Un paiement est noté dans le suivi : vérifie « Devis et paiements ».');
      else {
        p.devisNum = ''; p.devisEnvoi = ''; p.acompte = 0; p.solde = 0; c.valeur = 0;
        /* La version précédente encore valable (v1 envoyée, v2 annulée) reprend le suivi du client. */
        const prec = docsDe(c).filter(x => x.type === 'devis' && x.statut !== 'annule' && x.statut !== 'refuse' && x.id !== d.id).sort((a, z) => (z.cree || 0) - (a.cree || 0))[0];
        if (prec) {
          const note = majSuivi(c, prec);
          if (!/non modifié/.test(note)) {
            p.devisEnvoi = prec.envoyeLe || prec.date;
            plus = ' · suivi repris du devis n° ' + prec.numero;
          }
        }
      }
    }
    if (statut === 'envoye') {
      d.envoyeLe = aujourdhui();
      if (d.type === 'devis' && p && String(p.devisNum) === d.numero) p.devisEnvoi = d.envoyeLe;
      /* Un devis envoyé fait passer l'affaire à « Devis envoyé » si elle est avant : changerEtape déclenche
         les règles d'automatisation et les relances, comme un passage à la main. Jamais de retour en arrière. */
      if (d.type === 'devis' && c.etape !== 'perdu' && typeof changerEtape === 'function' && typeof rang === 'function' &&
          rang(c.etape) >= 0 && rang('devis') >= 0 && rang(c.etape) < rang('devis')) {
        changerEtape(c, 'devis', true, true);
        p = c.projet;
        plus = ' · affaire passée à « ' + (typeof nomEtape === 'function' ? nomEtape('devis') : 'Devis envoyé') + ' »';
      }
      if (d.type === 'devis' && p && String(p.devisNum) === d.numero && typeof automatismes === 'function') automatismes(c);
    }
    if (statut === 'paye') {
      d.payeLe = aujourdhui();
      const dv = d.devisId ? docParId(d.devisId) : null;
      /* Facture du total : l'acompte ET le solde sont réglés (sinon la fiche réclamait encore l'acompte). */
      const ks = d.part === 'acompte' ? ['acomptePaye'] : d.part === 'solde' ? ['soldePaye'] : ['acomptePaye', 'soldePaye'];
      const aNoter = dv && p && String(p.devisNum) === dv.numero ? ks.filter(k => !p[k]) : [];
      const quoi = aNoter.length === 2 ? 'l’acompte et le solde' : aNoter[0] === 'acomptePaye' ? 'l’acompte' : 'le solde';
      if (aNoter.length && confirm('Noter aussi ' + quoi + ' comme reçu' + (aNoter.length === 2 ? 's' : '') + ' dans le suivi du client ?')) {
        aNoter.forEach(k => { p[k] = versIso(Date.now()); });
        journal(c.id, 'note', (aNoter.length === 2 ? 'Acompte et solde reçus' : aNoter[0] === 'acomptePaye' ? 'Acompte reçu' : 'Solde reçu') + ' : ' + argent(d.total, d.devise, 'fr'));
        if (aNoter.includes('acomptePaye')) {   /* l'étape du contact ne change pas toute seule */
          if (typeof familleAuto === 'function') D.taches.filter(t => t.contact === c.id && !t.fait && ['acompte', 'devis'].includes(familleAuto(t.auto))).forEach(t => { t.fait = true; });
        }
      }
    }
    journal(c.id, 'note', nom + ' : ' + NOM_STATUT[statut].toLowerCase() + plus);
    c.maj = Date.now(); sauver(); route();
    toast(nom + ' : ' + NOM_STATUT[statut].toLowerCase() + plus);
  }
  /* Réponse du client à un devis envoyé : accepté ou refusé. Un refus peut être retiré (« Remettre envoyé »).
     Accepté : si c'est le devis suivi sur la fiche, il est noté signé, comme la case « Devis signé ».
     Refusé : la personne choisit si l'affaire passe à « Perdu ». */
  function reponseDevis(c, d, statut, nom) {
    if (d.type !== 'devis') return;
    if (statut === 'renvoye') {
      if (d.statut !== 'refuse' || !confirm('Remettre ' + nom + ' en « Envoyé » (réponse du client retirée) ?')) return;
      d.statut = 'envoye'; d.maj = Date.now();
      journal(c.id, 'note', nom + ' : réponse retirée, de nouveau envoyé');
      c.maj = Date.now(); sauver(); route(); toast(nom + ' : de nouveau envoyé'); return;
    }
    if (d.statut !== 'envoye' && d.statut !== 'brouillon') return;
    const p = c.projet, suivi = !!(p && String(p.devisNum) === d.numero);
    let plus = '';
    if (statut === 'accepte') {
      if (!confirm('Noter ' + nom + ' comme accepté par le client ?' + (suivi ? '\nLa fiche le note aussi « Devis signé ».' : ''))) return;
      d.statut = 'accepte'; d.accepteLe = aujourdhui();
      if (suivi) {
        if (!p.signe) p.signe = versIso(Date.now());
        if (typeof changerEtape === 'function' && typeof rang === 'function' && c.etape !== 'perdu' && rang(c.etape) >= 0 && rang('signe') >= 0 && rang(c.etape) < rang('signe')) {
          changerEtape(c, 'signe', true, true);
          plus = ' · affaire passée à « ' + (typeof nomEtape === 'function' ? nomEtape('signe') : 'Devis signé') + ' »';
        }
        if (typeof familleAuto === 'function') D.taches.filter(t => t.contact === c.id && !t.fait && familleAuto(t.auto) === 'devis').forEach(t => { t.fait = true; });
        if (typeof automatismes === 'function') automatismes(c);
      }
    } else {
      if (!confirm('Noter ' + nom + ' comme refusé par le client ? Il reste dans la liste.')) return;
      d.statut = 'refuse'; d.refuseLe = aujourdhui();
      if (suivi && c.etape !== 'perdu' && typeof changerEtape === 'function' && confirm('Passer aussi l’affaire à « Perdu » ?')) {
        changerEtape(c, 'perdu', true, true);
        plus = ' · affaire passée à « Perdu »';
      }
    }
    d.maj = Date.now();
    journal(c.id, 'note', nom + ' : ' + NOM_STATUT[d.statut].toLowerCase() + ' par le client' + plus);
    c.maj = Date.now(); sauver(); route();
    toast(nom + ' : ' + NOM_STATUT[d.statut].toLowerCase() + plus);
  }
  /* « Marquer payé » par erreur : la facture redevient envoyée (ou brouillon si elle n'a jamais été envoyée). */
  function remettreImpayee(c, d, nom) {
    if (d.type !== 'facture' || d.statut !== 'paye') return;
    if (!confirm('Remettre ' + nom + ' impayée ?')) return;
    d.statut = d.envoyeLe ? 'envoye' : 'brouillon'; d.payeLe = ''; d.maj = Date.now();
    const dv = d.devisId ? docParId(d.devisId) : null, p = c.projet;
    const ks = (d.part === 'acompte' ? ['acomptePaye'] : d.part === 'solde' ? ['soldePaye'] : ['acomptePaye', 'soldePaye']).filter(k => dv && p && String(p.devisNum) === dv.numero && p[k]);
    if (ks.length && confirm('Retirer aussi ' + (ks.length === 2 ? 'l’acompte et le solde' : ks[0] === 'acomptePaye' ? 'l’acompte' : 'le solde') + ' du suivi du client (noté reçu) ?')) {
      ks.forEach(k => { p[k] = ''; });
      if (typeof automatismes === 'function') automatismes(c);
    }
    journal(c.id, 'note', nom + ' : remise impayée');
    c.maj = Date.now(); sauver(); route();
    toast(nom + ' : remise impayée');
  }

  /* ---------- fiche contact : boutons et liste « Documents » ---------- */
  function blocDocuments(c) {
    const docs = docsDe(c).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.cree || 0) - (a.cree || 0));
    const ligne = d => {
      const nom = (d.type === 'devis' ? 'Devis' : 'Facture') + ' n° ' + d.numero;
      const b = (attr, txt, cls = '') => '<button type="button" class="btn btn--petit ' + cls + '" ' + attr + '="' + esc(d.id) + '">' + txt + '</button>';
      const actions = [b('data-dv-ouvrir', d.statut === 'brouillon' ? 'Ouvrir' : 'Voir'), b('data-dv-dup', 'Dupliquer')];
      if (d.statut === 'brouillon') actions.push(b('data-dv-envoye', 'Marquer envoyé'));
      if (d.type === 'devis' && d.statut === 'envoye') actions.push(b('data-dv-accepte', 'Accepté'), b('data-dv-refuse', 'Refusé'));
      if (d.type === 'devis' && d.statut === 'refuse') actions.push(b('data-dv-renvoye', 'Remettre envoyé'));
      if (d.type === 'facture' && (d.statut === 'brouillon' || d.statut === 'envoye')) actions.push(b('data-dv-paye', 'Marquer payé'));
      if (d.type === 'facture' && d.statut === 'paye') actions.push(b('data-dv-impaye', 'Remettre impayée'));
      /* « → Facture » ne recopiait pas le devis : il ouvre la facture SUIVANTE (acompte, puis solde).
         Le bouton le dit maintenant, pour qu'on sache ce qui va s'ouvrir avant de cliquer. */
      if (d.type === 'devis' && d.statut !== 'annule' && d.statut !== 'refuse') {
        const part = partSuggeree(c, d);
        if (part) actions.push(b('data-dv-facture', part === 'acompte' ? '→ Facturer l’acompte' : part === 'solde' ? '→ Facturer le solde' : '→ Facturer le total', 'btn--lime'));
      }
      if (d.statut !== 'annule' && d.statut !== 'paye') actions.push(b('data-dv-annule', 'Annuler', 'btn--danger'));
      const tag = d.statut === 'paye' || d.statut === 'accepte' ? 'tag--lime' : d.statut === 'envoye' ? 'tag--etape' : d.statut === 'annule' ? 'dv-tag-annule' : d.statut === 'refuse' ? 'dv-tag-refuse' : '';
      return '<div class="ligne dv-doc" data-doc="' + esc(d.id) + '"><div class="ligne__t"><b>' + esc(nom) + '</b><small>' + esc(jour(d.date, 'fr')) + ' · ' + esc(argent(d.total, d.devise, 'fr')) +
        (d.type === 'facture' && d.part !== 'total' ? ' · ' + (d.part === 'acompte' ? 'acompte' : 'solde') : '') + (d.devisNumero ? ' · devis n° ' + esc(d.devisNumero) : '') +
        ' <span class="tag ' + tag + '">' + esc(NOM_STATUT[d.statut]) + '</span></small></div><div class="dv-doc__actions">' + actions.join('') + '</div></div>';
    };
    return '<section class="bloc dv-docs" aria-label="Documents"><h2>Documents <span class="tag">' + docs.length + '</span></h2>' +
      (emetteur().nom ? '' : '<p class="dv-alerte">Renseigne ton entreprise dans Réglages pour qu’elle apparaisse sur tes devis et factures. <a href="#/reglages">Aller aux réglages</a></p>') +
      '<div class="liste">' + (docs.map(ligne).join('') || '<p class="vide">Aucun devis ni facture. Utilise « Créer le devis » ou « Créer la facture ».</p>') + '</div></section>';
  }
  function injecterFiche(id) {
    const c = contact(id), vue = $('#vue'); if (!c || !vue || $('.dv-docs', vue)) return;
    const h = $$('section.bloc > h2', vue).find(x => /^\s*(Devis et paiements|Suivi client)/.test(x.firstChild ? x.firstChild.textContent : ''));
    if (!h) return;
    const box = document.createElement('span'); box.className = 'dv-h2-actions';
    box.insertAdjacentHTML('beforeend', '<button type="button" class="btn btn--petit btn--lime" data-dv-creer="devis">Créer le devis</button><button type="button" class="btn btn--petit" data-dv-creer="facture">Créer la facture</button>');
    $$(':scope > button', h).forEach(b => box.appendChild(b));
    h.appendChild(box); h.classList.add('dv-h2');
    h.closest('section').insertAdjacentHTML('afterend', blocDocuments(c));
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-dv-creer]'); if (!b) return;
      const type = b.dataset.dvCreer;
      if (typeof estExclu === 'function' && estExclu(c) && !confirm((typeof raisonExclusion === 'function' ? raisonExclusion(c) : 'Contact exclu') + '. Créer quand même un document ?')) return;
      if (type === 'facture') {
        const dv = docsDe(c).filter(d => d.type === 'devis' && d.statut !== 'annule' && d.statut !== 'refuse').sort((a, z) => (z.cree || 0) - (a.cree || 0))[0];
        if (dv) { factureDepuis(c, dv); return; }
      }
      ouvrir(c, nouveauForm(c, type), false);
    });
    $('.dv-docs', vue).addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const d = docsDe(c).find(x => x.id === (b.dataset.dvOuvrir || b.dataset.dvDup || b.dataset.dvEnvoye || b.dataset.dvPaye || b.dataset.dvImpaye || b.dataset.dvFacture || b.dataset.dvAnnule || b.dataset.dvAccepte || b.dataset.dvRefuse || b.dataset.dvRenvoye)); if (!d) return;
      if (b.dataset.dvOuvrir) ouvrir(c, formDepuisDoc(d), d.statut !== 'brouillon');
      else if (b.dataset.dvDup) dupliquer(c, d);
      else if (b.dataset.dvEnvoye) changerStatut(c, d, 'envoye');
      else if (b.dataset.dvPaye) changerStatut(c, d, 'paye');
      else if (b.dataset.dvImpaye) changerStatut(c, d, 'impaye');
      else if (b.dataset.dvFacture) factureDepuis(c, d);
      else if (b.dataset.dvAnnule) changerStatut(c, d, 'annule');
      else if (b.dataset.dvAccepte) changerStatut(c, d, 'accepte');
      else if (b.dataset.dvRefuse) changerStatut(c, d, 'refuse');
      else if (b.dataset.dvRenvoye) changerStatut(c, d, 'renvoye');
    });
  }

  /* ---------- réglages : émetteur ---------- */
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.dv-reg', vue)) return;
    const e = emetteur(), defaut = !(D.reglages && D.reglages.emetteur);
    const ch = (k, l, type = 'input', extra = '') => champ(l, type === 'zone' ? '<textarea class="champ" data-e="' + k + '" ' + extra + '>' + esc(e[k]) + '</textarea>' : '<input class="champ" data-e="' + k + '" value="' + esc(e[k]) + '" ' + extra + '>');
    const html = '<section class="bloc dv-reg" id="devis-factures"><h2>Devis et factures : ton entreprise</h2>' +
      (e.nom ? '' : '<p class="dv-alerte">Renseigne ton entreprise ici : ces informations apparaissent sur chaque devis et chaque facture.</p>') +
      '<p class="vide dv-reg__intro">Elles s’impriment en haut, dans le bloc « De » et en bas de chaque document.' + (defaut && e.nom ? ' Valeurs d’exemple d’une agence fictive : remplace-les par les tiennes avant ton premier devis.' : '') + '</p>' +
      champ('Design par défaut des nouveaux devis et factures (chaque document peut en changer)', '<select class="champ" data-e-design>' + DESIGNS.map(([k, l]) => '<option value="' + k + '"' + (k === designDefaut() ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>', 'dv-reg__design') +
      '<div class="dv-reg__grille">' +
        ch('nom', 'Nom commercial', 'input', 'maxlength="120"') + ch('societe', 'Raison sociale (facultatif)', 'input', 'maxlength="160"') +
        ch('adresse', 'Adresse', 'zone', 'rows="3" maxlength="400"') +
        '<div class="dv-champ"><span class="mono">Logo</span><div class="dv-logo"><span class="dv-logo__apercu" data-e-logo>' + (logoSrc(e.logo) ? '<img src="' + esc(e.logo) + '" alt="Logo actuel">' : '<i>Aucun logo</i>') + '</span>' +
          '<label class="btn btn--petit">Choisir une image<input type="file" accept="image/png,image/jpeg,image/webp" data-e-fichier hidden></label><button type="button" class="btn btn--petit" data-e-retirer>Retirer</button></div></div>' +
        ch('email', 'E-mail', 'input', 'type="email" maxlength="160"') + ch('telephone', 'Téléphone', 'input', 'type="tel" maxlength="40"') +
        ch('site', 'Site web', 'input', 'maxlength="120"') +
        '<label class="dv-champ dv-case"><input type="checkbox" data-e-ruban ' + (e.ruban ? 'checked' : '') + '> Bandeau lumineux en haut des documents</label>' +
        ch('paiement', 'Règlement, document en français', 'zone', 'rows="3" maxlength="1200" placeholder="Ex. virement sur le compte indiqué, lien de paiement…"') +
        ch('paiementEn', 'Règlement, document en anglais', 'zone', 'rows="3" maxlength="1200"') +
        ch('mentions', 'Mentions légales (identifiants, TVA, pénalités…)', 'zone', 'rows="3" maxlength="1500"') +
        ch('conditions', 'Conditions des devis en français (« Titre : texte » par ligne)', 'zone', 'rows="6" maxlength="4000"') +
        ch('conditionsEn', 'Conditions des devis en anglais', 'zone', 'rows="6" maxlength="4000"') +
      '</div><div class="actions dv-reg__actions"><button type="button" class="btn btn--lime" data-e-ok>Enregistrer</button></div></section>';
    const g = $('.grille2', vue);
    if (g) g.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
    const s = $('.dv-reg', vue);
    let logo = e.logo;
    const montrer = () => { $('[data-e-logo]', s).innerHTML = logoSrc(logo) ? '<img src="' + esc(logo) + '" alt="Logo choisi">' : '<i>Aucun logo</i>'; };
    $('[data-e-retirer]', s).addEventListener('click', () => { logo = ''; montrer(); });
    /* Design par défaut : enregistré tout de suite, sans toucher aux documents déjà faits. */
    $('[data-e-design]', s).addEventListener('change', ev => {
      if (!D.reglages || typeof D.reglages !== 'object') D.reglages = {};
      const v = designValide(ev.target.value);
      if (v === 'classique') delete D.reglages.devisDesign; else D.reglages.devisDesign = v;
      sauver(); toast('Design par défaut enregistré : ' + DESIGNS.find(x => x[0] === v)[1]);
    });
    $('[data-e-fichier]', s).addEventListener('change', ev => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 8 * 1024 * 1024) { toast('Image PNG, JPEG ou WebP de moins de 8 Mo'); return; }
      reduireLogo(f).then(u => { if (!u) { toast('Image illisible ou trop lourde'); return; } logo = u; montrer(); }).catch(() => toast('Image illisible'));
    });
    $('[data-e-ok]', s).addEventListener('click', () => {
      const o = {};
      CHAMPS_E.forEach(k => { const x = $('[data-e="' + k + '"]', s); o[k] = x ? x.value.trim() : ''; });
      o.logo = logoValide(logo) ? logo : ''; o.ruban = $('[data-e-ruban]', s).checked;
      if (estProprio() && CHAMPS_E.some(k => ressembleEin(o[k], k === 'telephone'))) { toast('Un champ ressemble à un numéro EIN : il ne doit pas figurer sur les documents.'); return; }
      if (!D.reglages || typeof D.reglages !== 'object') D.reglages = {};
      D.reglages.emetteur = o; sauver(); toast('Entreprise enregistrée pour les devis et factures'); route();
    });
  }
  /* Logo réduit à 600 × 240 px au plus, en PNG (ou JPEG si trop lourd), stocké en data URL. */
  function reduireLogo(f) {
    return new Promise((ok, ko) => {
      const r = new FileReader();
      r.onerror = ko;
      r.onload = () => {
        const img = new Image();
        img.onerror = ko;
        img.onload = () => {
          const k = Math.min(1, 600 / img.naturalWidth, 240 / img.naturalHeight);
          const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          let u = cv.toDataURL('image/png');
          if (u.length > MAX_LOGO) u = cv.toDataURL('image/jpeg', 0.85);
          ok(u.length <= MAX_LOGO && LOGO_DATA.test(u) ? u : '');
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
  }

  /* ---------- branchements ---------- */
  CRM.on('rendu', ({ vue, param }) => {
    /* Retour du navigateur ou geste retour du téléphone pendant une saisie : on demande, comme Échap.
       Si la personne garde son devis, on revient sur sa fiche et l'éditeur reste ouvert dessus. */
    /* Retour (ou avancer) du navigateur, éditeur ouvert : le geste ferme l'éditeur, comme Échap, sans quitter
       la fiche. Une autre navigation (adresse tapée, lien) ferme l'éditeur et va où elle allait. Si la personne
       garde une saisie non enregistrée, on revient sur sa fiche et l'éditeur reste ouvert. */
    const traverse = DV.traverse; DV.traverse = null;
    if (DV.ouvert && (vue !== 'contact' || param !== DV.contactId)) {
      const id = DV.contactId;
      if (!fermer() || traverse !== false) { setTimeout(() => { location.hash = '#/contact/' + id; }, 0); return; }
    }
    if (vue === 'contact') injecterFiche(param);
    else if (vue === 'reglages') injecterReglages();
  });
  /* Type de la dernière navigation : true = retour ou avancer, false = autre ; null si le navigateur ne le dit pas
     (sans API Navigation, un changement d'adresse éditeur ouvert est alors traité comme un retour). */
  if (window.navigation && navigation.addEventListener) navigation.addEventListener('navigate', e => { DV.traverse = e.navigationType === 'traverse'; });
  /* Pendant l'édition : Échap ferme l'éditeur, les raccourcis de l'application sont neutralisés. */
  window.addEventListener('keydown', e => {
    if (!DV.ouvert) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation(); e.preventDefault();
      /* Une fenêtre posée sur l'éditeur (liste des articles du catalogue) se ferme d'abord. */
      const sous = $('.dv [data-cat-sel-fermer]');
      if (sous) { sous.click(); const o = $('.dv [data-cat-ouvrir]'); if (o) o.focus(); return; }
      fermer(); return;
    }
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) { pieger(e, $('.dv [data-cat-sel]') || $('.dv')); return; }
    const saisie = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (!saisie && (e.key === '/' || e.key.toLowerCase() === 'n'))) e.stopImmediatePropagation();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopImmediatePropagation(); enregistrer(); }
  }, true);
  window.addEventListener('beforeunload', e => { if (DV.ouvert && DV.sale && !DV.lecture) { e.preventDefault(); e.returnValue = ''; } });
  /* Focus clavier gardé dans la fenêtre : Tab sur le dernier élément revient au premier, Maj+Tab l'inverse. */
  function pieger(e, boite) {
    if (!boite) return;
    const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const els = $$(sel, boite).filter(x => !x.closest('[inert],fieldset[disabled]') && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    if (!els.length) { e.preventDefault(); return; }
    const premier = els[0], dernier = els[els.length - 1], ici = document.activeElement;
    if (!boite.contains(ici)) { e.preventDefault(); (e.shiftKey ? dernier : premier).focus(); return; }
    if (e.shiftKey && ici === premier) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && ici === dernier) { e.preventDefault(); premier.focus(); }
  }

  /* Accès pour les tests et d'autres modules (lecture et calcul seulement). */
  window.DevisFactures = { lire, calculer, argent, prochainNumero, emetteur, ouvrir: (id, type) => { const c = contact(id); if (c) ouvrir(c, nouveauForm(c, type === 'facture' ? 'facture' : 'devis'), false); }, fermer };
})();
