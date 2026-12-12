/* CRM Weskale · module « Contrats et signature » (contrats.js, chargé après app.js).
   Utilise les globales d'app.js : D, esc, uid, sauver, journal, route, toast, contact, fmtMontant, fmtDate, CRM.
   Données du module, et elles seules :
     D.reglages.contrats = { modeles: [{ id, nom, corps }], mentions, lieu }
     c.contrats = [{ id, num, titre, corps, statut, cree, envoye, signe, signataire, signatureImg, empreinte }]
     D.compteurs.contrat = dernier numéro attribué (AAAA-NNNN)
   Ne touche ni c.documents, ni D.compteurs.devis, ni D.compteurs.facture (à devis.js).
   Aucun envoi : « Marquer envoyé » ne change que le statut. Après signature, le contrat est en lecture seule. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const STATUTS = ['brouillon', 'envoye', 'signe', 'refuse'];
  const NOM_STATUT = { brouillon: 'Brouillon', envoye: 'Envoyé', signe: 'Signé', refuse: 'Refusé' };
  const NUM = /^(\d{4})-(\d{4,6})$/;
  /* Message d'interface composé : traduit en entier par son gabarit (i18n.js), jamais morceau par morceau. */
  const I18 = window.WKI18N || null;
  const tr = (fr, ...v) => I18 && I18.f ? I18.f(fr, v) : fr.replace(/\{(\d+)\}/g, (x, k) => v[k] ?? '');
  const lbl = s => I18 && I18.exact ? I18.exact(s) : s;
  const PNG_DATA = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
  const LOGO_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
  const LOGO_DEFAUT = 'assets/logo-doc.png';
  const RUBAN = 'assets/ruban-doc.jpg';
  const MAX_MODELES = 10;
  const MAX_CORPS = 20000;
  const MAX_SIG = 300 * 1024;
  const MAX_CONTRATS = 100;          /* par contact */
  const VARS = ['client', 'entreprise', 'email', 'telephone', 'ville', 'pays', 'valeur', 'date', 'prestataire', 'lieu'];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- modèles livrés : textes de départ, sans conseil juridique ---------- */
  const PARTIES = 'Entre {{prestataire}}, désigné « le prestataire »,\net {{entreprise}}, représentée par {{client}}, désignée « le client ».';
  const FAIT_A = 'Fait à {{lieu}}, le {{date}}.';
  const MODELES_FR = [
    { id: 'm-prestation', nom: 'Prestation de service', corps: [PARTIES,
      '1. Objet\nLe prestataire réalise pour le client la prestation décrite dans le devis accepté par le client. Toute demande en dehors de ce périmètre fait l’objet d’un devis distinct.',
      '2. Montant\nLe montant convenu est de {{valeur}}, remises déjà appliquées. Il ne comprend ni les abonnements ni les licences souscrits au nom du client.',
      '3. Délais\nLe calendrier est arrêté ensemble au démarrage, une fois reçus l’acompte et les éléments nécessaires au travail : textes, images, accès. Un retard dans la remise de ces éléments décale le calendrier d’autant.',
      '4. Validation\nLe prestataire présente le travail avant sa mise en service. Deux séries de retouches sont comprises. Sans retour du client sous dix jours ouvrés, l’étape présentée est considérée comme validée.',
      '5. Propriété\nLes livrables deviennent la propriété du client au paiement complet. Le prestataire peut citer la prestation et en montrer des images à titre de référence, sauf refus écrit du client.',
      '6. Confidentialité\nChaque partie garde confidentiels les documents et informations de l’autre dont elle a connaissance à l’occasion du contrat.',
      '7. Fin du contrat\nChaque partie peut mettre fin au contrat par écrit. Les prestations déjà réalisées restent dues. L’acompte reste acquis au prorata du travail effectué.',
      '8. Désaccord\nLes parties cherchent d’abord un accord amiable. À défaut, elles conviennent du droit applicable et de la juridiction compétente : à compléter.',
      FAIT_A].join('\n\n') },
    { id: 'm-acompte', nom: 'Acompte et échéancier', corps: [PARTIES,
      '1. Objet\nLe présent accord fixe les modalités de paiement de la prestation décrite dans le devis accepté par le client.',
      '2. Montant\nLe montant total convenu est de {{valeur}}.',
      '3. Acompte\nUn acompte est versé à la signature. Les travaux démarrent à sa réception.',
      '4. Échéancier\nLe solde est réglé aux échéances suivantes :\n— à la validation de la maquette : à compléter\n— à la mise en service : à compléter\n— à la livraison finale : à compléter',
      '5. Moyen de paiement\nChaque paiement se fait par le lien de paiement sécurisé envoyé par le prestataire. La facture correspondante est émise à chaque échéance.',
      '6. Retard de paiement\nUn paiement non reçu à l’échéance suspend les travaux jusqu’à sa réception. Le calendrier est décalé du même nombre de jours.',
      '7. Annulation\nEn cas d’annulation par le client, les prestations déjà réalisées restent dues et l’acompte reste acquis au prorata du travail effectué.',
      '8. Coordonnées du client\n{{client}} — {{email}} — {{telephone}}\n{{ville}}, {{pays}}',
      FAIT_A].join('\n\n') },
    { id: 'm-confidentialite', nom: 'Confidentialité', corps: [PARTIES,
      '1. Objet\nLes parties échangent, en vue d’un projet commun, des informations qu’elles souhaitent garder confidentielles.',
      '2. Informations concernées\nSont confidentielles les informations transmises par écrit, à l’oral ou par accès à un outil : données commerciales, chiffres, fichiers clients, codes d’accès, documents de travail, méthodes et prix.',
      '3. Engagement\nChaque partie garde ces informations pour elle, ne les communique qu’aux personnes de son équipe qui en ont besoin, et les protège comme ses propres informations sensibles.',
      '4. Exceptions\nNe sont pas concernées les informations déjà publiques, celles déjà connues de la partie qui les reçoit avant leur transmission, et celles qu’une autorité compétente exige.',
      '5. Durée\nL’engagement court à compter de la signature, pour la durée du projet, puis deux ans après sa fin.',
      '6. Restitution\nÀ la fin du projet, chaque partie restitue ou supprime, sur demande écrite de l’autre, les documents et accès reçus.',
      '7. Désaccord\nLes parties cherchent d’abord un accord amiable. À défaut, elles conviennent du droit applicable et de la juridiction compétente : à compléter.',
      FAIT_A].join('\n\n') }
  ];
  /* Version anglaise des trois modèles : même sens, mêmes clauses, mêmes variables {{…}}. */
  const PARTIES_EN = 'Between {{prestataire}}, referred to as “the service provider”,\nand {{entreprise}}, represented by {{client}}, referred to as “the client”.';
  const FAIT_A_EN = 'Signed in {{lieu}}, on {{date}}.';
  const MODELES_EN = [
    { id: 'm-prestation', nom: 'Service agreement', corps: [PARTIES_EN,
      '1. Purpose\nThe service provider performs for the client the service described in the quote accepted by the client. Any request outside this scope is subject to a separate quote.',
      '2. Amount\nThe agreed amount is {{valeur}}, discounts already applied. It does not include subscriptions or licenses taken out in the client’s name.',
      '3. Timeline\nThe schedule is set together at the start, once the deposit and the materials needed for the work have been received: texts, images, access. Any delay in providing these materials pushes the schedule back by the same amount of time.',
      '4. Approval\nThe service provider presents the work before go-live. Two rounds of revisions are included. If the client gives no feedback within ten business days, the stage presented is considered approved.',
      '5. Ownership\nThe deliverables become the client’s property upon full payment. The service provider may mention the service and show images of it as a reference, unless the client refuses in writing.',
      '6. Confidentiality\nEach party keeps confidential the other party’s documents and information that it learns of in connection with the contract.',
      '7. Termination\nEither party may terminate the contract in writing. Services already performed remain payable. The deposit is retained pro rata to the work completed.',
      '8. Disputes\nThe parties first seek an amicable agreement. Failing that, the governing law and jurisdiction below apply.\nGoverning law and jurisdiction: [to fill in: …]',
      FAIT_A_EN].join('\n\n') },
    { id: 'm-acompte', nom: 'Deposit and payment schedule', corps: [PARTIES_EN,
      '1. Purpose\nThis agreement sets out the payment terms for the service described in the quote accepted by the client.',
      '2. Amount\nThe total agreed amount is {{valeur}}.',
      '3. Deposit\nA deposit is paid at signing. Work starts once it is received.',
      '4. Payment schedule\nThe balance is paid on the following due dates:\n• on approval of the mockup: to be completed\n• at go-live: to be completed\n• on final delivery: to be completed',
      '5. Payment method\nEach payment is made through the secure payment link sent by the service provider. The corresponding invoice is issued at each due date.',
      '6. Late payment\nA payment not received by its due date suspends the work until it is received. The schedule is pushed back by the same number of days.',
      '7. Cancellation\nIf the client cancels, services already performed remain payable and the deposit is retained pro rata to the work completed.',
      '8. Client details\n{{client}} · {{email}} · {{telephone}}\n{{ville}}, {{pays}}',
      FAIT_A_EN].join('\n\n') },
    { id: 'm-confidentialite', nom: 'Confidentiality agreement', corps: [PARTIES_EN,
      '1. Purpose\nWith a view to a joint project, the parties exchange information that they wish to keep confidential.',
      '2. Information covered\nConfidential information means information shared in writing, orally or through access to a tool: business data, figures, client files, access codes, working documents, methods and prices.',
      '3. Commitment\nEach party keeps this information to itself, shares it only with the members of its team who need it, and protects it as it would its own sensitive information.',
      '4. Exceptions\nThis does not cover information that is already public, information already known to the receiving party before it was shared, or information required by a competent authority.',
      '5. Duration\nThe commitment runs from signing, for the duration of the project, then for two years after it ends.',
      '6. Return of materials\nAt the end of the project, each party returns or deletes, at the other party’s written request, the documents and access it received.',
      '7. Disputes\nThe parties first seek an amicable agreement. Failing that, the governing law and jurisdiction below apply.\nGoverning law and jurisdiction: [to fill in: …]',
      FAIT_A_EN].join('\n\n') }
  ];
  /* Langue de l'interface (i18n.js) : un contrat créé en anglais naît en anglais. Les contrats existants gardent
     la leur (champ « langue » absent = français). Un modèle enregistré identique au modèle livré (français ou
     anglais) suit la langue de l'interface ; un modèle retouché reste tel quel. */
  const LANGUE_UI = I18 && I18.langue === 'en' ? 'en' : 'fr';
  const MODELES_DEFAUT = LANGUE_UI === 'en' ? MODELES_EN : MODELES_FR;
  const NOMS_LIVRES = MODELES_FR.map((m, i) => ({ fr: m.nom, en: MODELES_EN[i].nom }));
  const CORPS_LIVRES = MODELES_FR.map((m, i) => ({ fr: m.corps, en: MODELES_EN[i].corps }));
  const dft = (v, p) => (I18 && I18.defaut ? I18.defaut(v, p, false) : v);
  const langueDe = x => (x && x.langue === 'en' ? 'en' : 'fr');
  /* Textes du document (aperçu, impression, PDF) : dans la langue du CONTRAT, jamais traduits à l'affichage
     (.ct-pages est exclu de i18n.js). */
  const DOC = {
    fr: { contrat: 'Contrat', no: 'N° ', pour: 'pour ', suite: 'suite', statuts: { brouillon: 'Brouillon', envoye: 'Envoyé', signe: 'Signé', refuse: 'Refusé' },
      prestataire: 'Le prestataire', client: 'Le client', signe: 'Contrat signé', signatures: 'Signatures', dateSig: 'date et signature', sepLieu: ' — ',
      lieuDate: 'Lieu et date', le: 'le ', nom: 'Nom, ', sigAlt: 'Signature du client', emp: 'Empreinte SHA-256 du texte signé', empCourt: 'Empreinte SHA-256',
      calc: 'calculée à la signature', page: (i, n) => 'Page ' + i + ' sur ' + n, locale: 'fr-FR', nouveau: 'Nouveau modèle', objetVide: '1. Objet\nÀ compléter.', modele: 'Modèle ' },
    en: { contrat: 'Contract', no: 'No. ', pour: 'for ', suite: 'continued', statuts: { brouillon: 'Draft', envoye: 'Sent', signe: 'Signed', refuse: 'Declined' },
      prestataire: 'The service provider', client: 'The client', signe: 'Contract signed', signatures: 'Signatures', dateSig: 'date and signature', sepLieu: ', ',
      lieuDate: 'Place and date', le: '', nom: 'Name, ', sigAlt: 'Client signature', emp: 'SHA-256 fingerprint of the signed text', empCourt: 'SHA-256 fingerprint',
      calc: 'calculated at signing', page: (i, n) => 'Page ' + i + ' of ' + n, locale: 'en-US', nouveau: 'New template', objetVide: '1. Purpose\nTo be completed.', modele: 'Template ' }
  };

  /* ---------- lecture défensive : rien de ce qui est stocké n'est cru sur parole ---------- */
  const txt = (v, max = 4000) => typeof v === 'string' ? v.slice(0, max) : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const quand = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n < 4e12 ? n : 0; };
  const idOk = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : '';
  const estProprio = () => !window.Compte || window.Compte.role === 'proprietaire';
  /* Équipe : un rôle « lecture seule » voit les contrats sans rien créer, modifier ni signer. */
  const lectureSeule = () => !!(window.Equipe && typeof Equipe.role === 'function' && typeof equipeRestreint === 'function' && equipeRestreint() && Equipe.role() === 'lecture');
  const restreint = () => typeof equipeRestreint === 'function' && equipeRestreint();
  const MOTIF_RO = 'Rôle lecture seule : modification désactivée';
  /* Ce qui entoure le texte signé (lieu, mentions, parties) est figé à la signature : modifier ensuite les Réglages
     ou la fiche ne change plus le document d'un contrat signé. Relu défensivement comme le reste. */
  function normFige(f) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
    const s = (v, n) => txt(v, n).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const p = f.prestataire && typeof f.prestataire === 'object' ? f.prestataire : {}, k = f.client && typeof f.client === 'object' ? f.client : {};
    return { lieu: s(f.lieu, 120), mentions: s(f.mentions, 1500),
      prestataire: { nom: s(p.nom, 120), societe: s(p.societe, 160), adresse: s(p.adresse, 400), email: s(p.email, 160), telephone: s(p.telephone, 40), site: s(p.site, 120) },
      client: { entreprise: s(k.entreprise, 160), nom: s(k.nom, 160), ville: s(k.ville, 80), pays: s(k.pays, 80), email: s(k.email, 160) } };
  }
  function figer(c) {
    const e = emet(), r = reglages();
    return normFige({ lieu: r.lieu, mentions: r.mentions,
      prestataire: { nom: e.nom, societe: e.societe, adresse: e.adresse, email: e.email, telephone: e.telephone, site: e.site },
      client: { entreprise: c.entreprise, nom: c.nom, ville: c.ville, pays: c.pays, email: c.email } });
  }
  /* Valeurs à afficher pour un contrat : figées s'il est signé avec son instantané, sinon celles du moment. */
  function vu(ct, c) {
    const f = ct && ct.statut === 'signe' ? normFige(ct.fige) : null;
    if (!f) return { c, e: emet(), r: reglages() };
    return { c: { ...c, ...f.client }, e: { ...emet(), ...f.prestataire }, r: { ...reglages(), lieu: f.lieu, mentions: f.mentions } };
  }

  function normModele(m, i) {
    const nom = txt(m && m.nom, 80).replace(/[\u0000-\u001f]/g, '').trim();
    return { id: idOk(m && m.id) || 'm-' + uid(), nom: nom || DOC[LANGUE_UI].modele + (i + 1), corps: txt(m && m.corps, MAX_CORPS) };
  }
  /* Réglages du module, toujours valides, jamais plantants. Sans réglage : les trois modèles livrés. */
  function reglages() {
    const r = (D && D.reglages && typeof D.reglages === 'object') ? D.reglages.contrats : null;
    if (!r || typeof r !== 'object' || Array.isArray(r)) return { modeles: MODELES_DEFAUT.map((m, i) => normModele(m, i)), mentions: '', lieu: '', defaut: true };
    const mod = (Array.isArray(r.modeles) ? r.modeles : []).filter(m => m && typeof m === 'object').slice(0, MAX_MODELES).map(normModele);
    const vus = new Set();
    mod.forEach(m => { while (vus.has(m.id)) m.id = 'm-' + uid(); vus.add(m.id); });
    mod.forEach(m => { m.nom = dft(m.nom, NOMS_LIVRES); m.corps = dft(m.corps, CORPS_LIVRES); });
    return { modeles: mod.length ? mod : MODELES_DEFAUT.map((m, i) => normModele(m, i)), mentions: txt(r.mentions, 1500), lieu: txt(r.lieu, 120).replace(/[\u0000-\u001f]/g, ''), defaut: !mod.length };
  }
  function ecrireReglages(o) {
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    D.reglages.contrats = { modeles: o.modeles.slice(0, MAX_MODELES).map(normModele), mentions: txt(o.mentions, 1500), lieu: txt(o.lieu, 120) };
  }
  /* Émetteur (devis.js) lu seulement, jamais écrit : même en-tête et même pied sur tous les documents. */
  function emet() {
    const r = (D && D.reglages && typeof D.reglages === 'object') ? D.reglages : {};
    const e = (r.emetteur && typeof r.emetteur === 'object') ? r.emetteur : {};
    const id = (r.identite && typeof r.identite === 'object') ? r.identite : {};
    const logo = e.logo === LOGO_DEFAUT || LOGO_DATA.test(typeof e.logo === 'string' ? e.logo : '') ? e.logo : '';
    return { nom: txt(e.nom, 120) || txt(id.entreprise, 120) || (estProprio() ? 'Agence Exemple' : ''), societe: txt(e.societe, 160), adresse: txt(e.adresse, 400),
      email: txt(e.email, 160), telephone: txt(e.telephone, 40), site: txt(e.site, 120), logo, ruban: e.ruban !== false };
  }

  function normContrat(x) {
    const o = x;
    o.id = idOk(x.id) || uid();
    o.num = NUM.test(txt(x.num, 40)) ? x.num : '';
    o.titre = txt(x.titre, 200).replace(/[\u0000-\u001f]/g, '') || 'Contrat';
    o.corps = txt(x.corps, MAX_CORPS);
    o.statut = STATUTS.includes(x.statut) ? x.statut : 'brouillon';
    o.cree = quand(x.cree) || Date.now();
    o.envoye = quand(x.envoye);
    o.signe = quand(x.signe);
    o.signataire = txt(x.signataire, 160).replace(/[\u0000-\u001f]/g, '');
    o.signatureImg = typeof x.signatureImg === 'string' && x.signatureImg.length <= MAX_SIG * 1.4 && PNG_DATA.test(x.signatureImg) ? x.signatureImg : '';
    o.empreinte = /^[0-9a-f]{64}$/.test(typeof x.empreinte === 'string' ? x.empreinte : '') ? x.empreinte : '';
    if (x.langue === 'en') o.langue = 'en'; else delete o.langue;
    /* Un contrat marqué signé sans signataire ni empreinte redevient un brouillon : jamais de faux signé. */
    if (o.statut === 'signe' && (!o.signataire || !o.empreinte || !o.signe)) { o.statut = 'brouillon'; o.signe = 0; o.signataire = ''; o.signatureImg = ''; o.empreinte = ''; }
    const f = o.statut === 'signe' ? normFige(x.fige) : null;
    if (f) o.fige = f; else delete o.fige;
    return o;
  }
  function contratsDe(c) {
    if (!c) return [];
    if (!Array.isArray(c.contrats)) { if (c.contrats != null) c.contrats = []; return []; }
    c.contrats = c.contrats.filter(x => x && typeof x === 'object').slice(0, MAX_CONTRATS).map(normContrat);
    return c.contrats;
  }
  const tousContrats = () => (Array.isArray(D.contacts) ? D.contacts : []).flatMap(c => Array.isArray(c.contrats) ? c.contrats.filter(x => x && typeof x === 'object') : []);

  /* Au chargement : tout est relu, et un numéro manquant ou en double est réattribué. */
  function validerTout() {
    try {
      const vus = new Set();
      (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => contratsDe(c).forEach(ct => {
        if (!ct.num || vus.has(ct.num)) ct.num = prochainNumero(new Date(ct.cree).getFullYear());
        vus.add(ct.num);
      }));
      const m = NUM.exec((D.compteurs && typeof D.compteurs === 'object' && D.compteurs.contrat) || '');
      if (!m && D.compteurs && typeof D.compteurs === 'object' && D.compteurs.contrat != null) delete D.compteurs.contrat;
    } catch (e) { console.warn('Contrats : données illisibles,', e); }
  }

  /* ---------- numérotation AAAA-NNNN, jamais réutilisée ---------- */
  function prochainNumero(annee) {
    const an = Number.isFinite(Number(annee)) && Number(annee) > 1999 ? Math.round(Number(annee)) : new Date().getFullYear();
    let n = 0;
    const m = NUM.exec((D.compteurs && typeof D.compteurs === 'object' && D.compteurs.contrat) || '');
    if (m && +m[1] === an) n = +m[2];
    const pris = new Set();
    tousContrats().forEach(ct => { const num = typeof ct.num === 'string' ? ct.num : ''; pris.add(num); const x = NUM.exec(num); if (x && +x[1] === an) n = Math.max(n, +x[2]); });
    let num;
    do { n++; num = an + '-' + String(n).padStart(4, '0'); } while (pris.has(num));
    return num;
  }

  /* ---------- variables ---------- */
  function valeursVar(c, L) {
    const e = emet(), r = reglages(), en = L === 'en';
    return {
      client: txt(c.nom, 160) || txt(c.entreprise, 160), entreprise: txt(c.entreprise, 160) || txt(c.nom, 160),
      email: txt(c.email, 160), telephone: txt(c.telephone, 40), ville: txt(c.ville, 80), pays: txt(c.pays, 80),
      /* Montant exact au centime dans un contrat (fmtMontant arrondit à l'unité pour l'affichage des listes). */
      valeur: (() => { const v = Number(c.valeur); if (!v) return '';
        if (en) { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: c.devise || 'MAD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: Number.isInteger(v) ? 0 : 2 }).format(v); }
          catch (e) { return v.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + (c.devise || ''); } }
        if (Number.isInteger(v)) return (typeof fmtMontant === 'function' ? fmtMontant(v, c.devise) : '') || '';
        try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: c.devise || 'MAD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); }
        catch (e) { return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (c.devise || ''); } })(),
      date: new Date().toLocaleDateString(en ? 'en-US' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      prestataire: e.nom, lieu: r.lieu
    };
  }
  /* {{cle}} connue et renseignée → la valeur. Inconnue ou vide → le marqueur reste visible, rien ne casse. */
  function remplir(s, v) {
    return String(s == null ? '' : s).replace(/\{\{\s*([A-Za-z_][\w]{0,29})\s*\}\}/g, (m, k) => (v && typeof v[k] === 'string' && v[k] !== '') ? v[k] : m);
  }

  /* ---------- empreinte SHA-256 du texte signé ---------- */
  /* Avec l'instantané figé (contrats signés depuis le 09/12/2026), l'empreinte couvre aussi lieu, mentions et parties.
     Sans instantané (contrats plus anciens), le calcul est exactement celui d'avant. */
  const texteSigne = ct => {
    const l = ['CONTRAT ' + txt(ct && ct.num, 40), txt(ct && ct.titre, 200), txt(ct && ct.corps, MAX_CORPS).replace(/\r\n/g, '\n').trim()];
    const f = ct && ct.fige ? normFige(ct.fige) : null;
    if (f) {
      const p = f.prestataire, k = f.client;
      l.push('LIEU ' + f.lieu, 'MENTIONS ' + f.mentions.replace(/\r\n/g, '\n'),
        'PRESTATAIRE ' + [p.nom, p.societe, p.adresse, p.email, p.telephone, p.site].join(' | '),
        'CLIENT ' + [k.entreprise, k.nom, k.ville, k.pays, k.email].join(' | '));
    }
    return l.join('\n');
  };
  async function empreinte(texte) {
    if (!window.crypto || !crypto.subtle || !crypto.subtle.digest) return '';
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(texte == null ? '' : texte)));
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- texte du contrat → blocs du document ---------- */
  const TITRE_NUM = /^(\d{1,2}[.)]\s|article\s|§)/i;
  function blocsTexte(corps) {
    return String(corps == null ? '' : corps).split(/\r?\n[ \t]*\r?\n/).map(b => b.replace(/\s+$/, '')).filter(b => b.trim()).map(b => {
      const l = b.split(/\r?\n/).filter(x => x.trim());
      if (l.length === 1 && l[0].trim().length <= 70 && !/[.!?:,;]$/.test(l[0].trim())) return { titre: l[0].trim(), texte: '' };
      if (l.length > 1 && l[0].trim().length <= 70 && TITRE_NUM.test(l[0].trim())) return { titre: l[0].trim(), texte: l.slice(1).join('\n') };
      return { titre: '', texte: l.join('\n') };
    });
  }
  /* Un paragraphe est découpé en morceaux (lignes, puis phrases) pour pouvoir changer de page au milieu. */
  function morceaux(bloc) {
    const out = [];
    String(bloc).split(/\r?\n/).forEach(ligne => {
      const s = ligne.trim(); if (!s) return;
      const parts = s.length > 220 ? (s.match(/[^.!?;]+[.!?;]*\s*/g) || [s]) : [s];
      parts.map(x => x.trim()).filter(Boolean).forEach((p, j) => out.push({ t: p, nl: j === 0 && out.length > 0 }));
    });
    return out;
  }
  const rendreMorceaux = m => m.map((x, i) => (i ? (x.nl ? '<br>' : ' ') : '') + esc(x.t)).join('');
  const lignesTexte = s => esc(s).replace(/\r?\n/g, '<br>');
  const jour = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const jourDoc = (t, L) => t ? new Date(t).toLocaleDateString(DOC[L].locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  /* ---------- document A4 ---------- */
  function frag(html) { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; }
  function tete(ct, c0, premiere) {
    const V = vu(ct, c0), e = V.e, c = V.c, L = langueDe(ct), T = DOC[L];
    const ref = ['<b>' + esc(T.no + (ct.num || '…')) + '</b>', esc(jourDoc(ct.cree, L) || jourDoc(Date.now(), L)), esc(T.statuts[ct.statut])].join('<br>');
    const titre = premiere
      ? esc(ct.titre || T.contrat) + '<br><em>' + esc(T.pour + (c.entreprise || c.nom || '…')) + '</em>'
      : esc(ct.titre || T.contrat) + ' <em>' + esc(T.suite) + '</em>';
    const n = String((ct.titre || '') + (premiere ? ' ' + T.pour + (c.entreprise || c.nom || '') : '')).length;
    const cls = n <= 20 ? '' : n <= 34 ? 'ctd-long' : 'ctd-tres-long';
    return '<header class="ctd-tete' + (premiere ? '' : ' ctd-tete--suite') + '">' + (e.ruban ? '<img class="ctd-ruban" src="' + RUBAN + '" alt="">' : '') +
      '<div class="ctd-haut"><div class="ctd-marque">' + (e.logo ? '<img src="' + esc(e.logo) + '" alt="">' : '') + '<span>' + esc(e.nom) + '</span></div><div class="ctd-ref">' + ref + '</div></div>' +
      '<div><h1 class="' + (premiere ? cls : '') + '">' + titre + '</h1></div></header>';
  }
  function pied(e) {
    return '<footer class="ctd-pied"><span>' + esc(e.nom) + '</span>' + (e.site ? '<span>' + esc(e.site) + '</span>' : '') +
      (e.telephone ? '<span>' + esc(e.telephone) + '</span>' : '') + (e.email ? '<span>' + esc(e.email) + '</span>' : '') + '<span class="ctd-num"></span></footer>';
  }
  function blocsDoc(ct, c0) {
    const V = vu(ct, c0), e = V.e, r = V.r, c = V.c, B = [], L = langueDe(ct), T = DOC[L];
    const de = '<p><strong>' + esc(e.nom) + '</strong>' + [e.societe, ...e.adresse.split(/\r?\n/)].filter(x => x && x.trim()).map(x => '<br>' + esc(x)).join('') + '</p>';
    const pour = '<p><strong>' + esc(c.entreprise || c.nom || '') + '</strong>' +
      [c.entreprise && c.nom && c.nom !== c.entreprise ? c.nom : '', c.ville || '', c.pays || '', c.email || ''].filter(Boolean).map(x => '<br>' + esc(x)).join('') + '</p>';
    B.push({ html: '<section class="ctd-parties"><div><p class="ctd-lab">' + esc(T.prestataire) + '</p>' + de + '</div><div><p class="ctd-lab">' + esc(T.client) + '</p>' + pour + '</div></section>' });
    blocsTexte(remplir(ct.corps, valeursVar(c, L))).forEach(b => {
      if (b.titre) B.push({ html: '<h2 class="ctd-h2">' + esc(b.titre) + '</h2>' });
      if (b.texte) B.push({ para: morceaux(b.texte) });
    });
    if (r.mentions) B.push({ html: '<p class="ctd-mentions">' + lignesTexte(r.mentions) + '</p>' });
    B.push({ html: blocSignature(ct, c, r, e), bas: true });
    return B;
  }
  function blocSignature(ct, c, r, e) {
    const sig = ct.statut === 'signe', L = langueDe(ct), T = DOC[L];
    const lieuDate = t => [r.lieu, t ? T.le + jourDoc(t, L) : ''].filter(Boolean).join(', ') || T.lieuDate;
    const aRemplir = (r.lieu ? r.lieu + T.sepLieu : '') + T.dateSig;
    const marque = ct.signatureImg && PNG_DATA.test(ct.signatureImg)
      ? '<img class="ctd-sig-img" src="' + esc(ct.signatureImg) + '" alt="' + esc(T.sigAlt) + '">'
      : (sig ? '<p class="ctd-sig-nom">' + esc(ct.signataire) + '</p>' : '<p class="ctd-sig-vide"></p>');
    return '<section class="ctd-sign' + (sig ? ' ctd-sign--ok' : '') + '">' +
      '<div class="ctd-sign__t">' + esc(sig ? T.signe : T.signatures) + '</div>' +
      '<div class="ctd-sign__c"><p class="ctd-lab">' + esc(T.prestataire) + '</p><p class="ctd-sig-vide"></p><p class="ctd-sig-n">' + esc(e.nom) + '</p><p class="ctd-sig-d">' + esc(aRemplir) + '</p></div>' +
      '<div class="ctd-sign__c">' + '<p class="ctd-lab">' + esc(T.client) + '</p>' + marque +
        '<p class="ctd-sig-n">' + esc(sig ? ct.signataire : (c.nom || c.entreprise || '')) + '</p>' +
        '<p class="ctd-sig-d">' + esc(sig ? lieuDate(ct.signe) : (T.nom + aRemplir)) + '</p></div>' +
      (ct.empreinte ? '<p class="ctd-emp"><span class="ctd-lab">' + esc(T.emp) + '</span><code data-ct-emp>' + esc(ct.empreinte) + '</code></p>'
        : '<p class="ctd-emp"><span class="ctd-lab">' + esc(T.empCourt) + '</span><code>' + esc(T.calc) + '</code></p>') +
      '</section>';
  }
  /* Mise en pages : les blocs remplissent la page, ce qui déborde passe à la suivante. */
  function paginer(cible, ct, c) {
    if (!cible) return 0;
    cible.textContent = '';
    const e = vu(ct, c).e, pages = [];
    let corps;
    const nouvelle = () => {
      const cadre = frag('<div class="ct-cadre"><article class="ctd-feuille" lang="' + langueDe(ct) + '">' + tete(ct, c, !pages.length) + '<div class="ctd-corps"></div>' + pied(e) + '</article></div>');
      cible.appendChild(cadre); pages.push(cadre); corps = cadre.querySelector('.ctd-corps'); return corps;
    };
    const deborde = () => corps.scrollHeight > corps.clientHeight + 1;
    nouvelle();
    const para = m => {
      let reste = m, garde = 0;
      while (reste.length && garde++ < 500) {
        const p = document.createElement('p'); p.className = 'ctd-p';
        corps.appendChild(p);
        let n = reste.length;
        p.innerHTML = rendreMorceaux(reste.slice(0, n));
        if (deborde()) {
          if (corps.children.length > 1) { p.remove(); nouvelle(); corps.appendChild(p); p.innerHTML = rendreMorceaux(reste.slice(0, n)); }
          while (n > 1 && deborde()) { n--; p.innerHTML = rendreMorceaux(reste.slice(0, n)); }
        }
        reste = reste.slice(n);
      }
    };
    blocsDoc(ct, c).forEach(b => {
      if (b.para) { para(b.para); return; }
      const el = frag(b.html);
      corps.appendChild(el);
      if (deborde() && corps.children.length > 1) { el.remove(); nouvelle(); corps.appendChild(el); }
    });
    if (pages.length > 1) pages.forEach((p, i) => { const n = p.querySelector('.ctd-num'); if (n) n.textContent = DOC[langueDe(ct)].page(i + 1, pages.length); });
    return pages.length;
  }

  /* ---------- éditeur deux volets ---------- */
  const CT = { ouvert: false, contactId: null, F: null, sale: false, lecture: false, minuteur: 0, k: 1, onglet: 'form', retour: null, polices: null, ro: null, dessine: false };

  const champ = (label, html, cls = '') => '<label class="ct-champ ' + cls + '"><span class="mono">' + label + '</span>' + html + '</label>';
  const inp = (f, v, extra = '') => '<input class="champ" data-f="' + f + '" value="' + esc(v) + '" ' + extra + '>';
  const sel = (f, opts, v) => '<select class="champ" data-f="' + f + '">' + opts.map(([a, b]) => '<option value="' + esc(a) + '"' + (a === v ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '</select>';

  function formDepuis(ct, c) {
    /* Contrat pas encore signé : le nom du signataire est prérempli depuis la fiche, comme à la création. */
    const sig = ct.signataire || (ct.statut !== 'signe' && c ? (c.nom || c.entreprise || '') : '');
    return { id: ct.id, num: ct.num, titre: ct.titre, corps: ct.corps, statut: ct.statut, cree: ct.cree, envoye: ct.envoye,
      signe: ct.signe, signataire: sig, signatureImg: ct.signatureImg, empreinte: ct.empreinte, modele: '', mode: 'tape',
      ...(ct.langue === 'en' ? { langue: 'en' } : {}), ...(ct.fige ? { fige: ct.fige } : {}) };
  }
  function nouveauForm(c, modele) {
    /* Un nouveau contrat naît dans la langue de l'interface. */
    const L = LANGUE_UI, T = DOC[L];
    const m = modele || reglages().modeles[0] || { id: '', nom: T.contrat, corps: '' };
    return { id: '', num: '', titre: m.nom || T.contrat, corps: remplir(m.corps, valeursVar(c, L)), statut: 'brouillon', cree: Date.now(),
      envoye: 0, signe: 0, signataire: c.nom || c.entreprise || '', signatureImg: '', empreinte: '', modele: m.id, mode: 'tape', ...(L === 'en' ? { langue: 'en' } : {}) };
  }

  function htmlForm(c) {
    const F = CT.F, r = reglages(), e = emet();
    const sig = F.statut === 'signe';
    return '<fieldset class="ct-fs"' + (CT.lecture ? ' disabled' : '') + '>' +
      (e.nom ? '' : '<p class="ct-alerte">Renseigne ton entreprise dans Réglages : son nom figure en haut du contrat et remplace {{prestataire}}. <a href="#/reglages">Aller aux réglages</a></p>') +
      (sig ? '<p class="ct-info ct-info--ok">Contrat signé le ' + esc(jour(F.signe)) + ' par ' + esc(F.signataire) + ' : lecture seule. Duplique-le pour en préparer un nouveau.</p>' : '') +
      (F.statut === 'envoye' && !CT.lecture ? '<p class="ct-info">Contrat déjà envoyé au client. Si tu modifies le texte, il repasse en brouillon : il faudra renvoyer la nouvelle version.</p>' : '') +
      '<section class="ct-section"><h3>Contrat</h3><div class="ct-grille">' +
        champ('Numéro', '<input class="champ" value="' + esc(F.num || 'Attribué à l’enregistrement') + '" disabled data-ct-numero>') +
        champ('Titre', inp('titre', F.titre, 'maxlength="200"')) +
        champ('Modèle', sel('modele', [['', F.id ? 'Texte de ce contrat' : 'Choisir un modèle…'], ...r.modeles.map(m => [m.id, m.nom])], F.modele)) +
        champ('Lieu de signature', '<input class="champ" value="' + esc((sig && F.fige ? (normFige(F.fige) || {}).lieu : r.lieu) || 'Non renseigné (Réglages)') + '" disabled>') +
      '</div></section>' +
      '<section class="ct-section"><h3>Texte du contrat</h3>' +
        '<div class="ct-vars"><span class="mono">Variables</span>' + VARS.map(v => '<button type="button" class="mini ct-var" data-ct-var="' + v + '">{{' + v + '}}</button>').join('') + '</div>' +
        champ('Une ligne vide sépare deux blocs. Une ligne courte seule, ou « 1. Titre », devient un titre.', '<textarea class="champ ct-texte" data-f="corps" rows="22" maxlength="' + MAX_CORPS + '">' + esc(F.corps) + '</textarea>') +
      '</section>' +
      (sig ? '' : '<section class="ct-section"><h3>Signature</h3>' +
        '<div class="ct-modes" role="radiogroup" aria-label="Façon de signer">' +
          '<label><input type="radio" name="ct-mode" value="tape" data-ct-mode="tape"' + (F.mode === 'tape' ? ' checked' : '') + '> Nom tapé</label>' +
          '<label><input type="radio" name="ct-mode" value="dessin" data-ct-mode="dessin"' + (F.mode === 'dessin' ? ' checked' : '') + '> Signature dessinée</label>' +
        '</div>' +
        champ('Nom du signataire', inp('signataire', F.signataire, 'maxlength="160" autocomplete="off"')) +
        '<div class="ct-dessin"' + (F.mode === 'dessin' ? '' : ' hidden') + '><canvas class="ct-canvas" data-ct-canvas width="640" height="200" aria-label="Zone de signature"></canvas>' +
          '<div class="ct-dessin__a"><button type="button" class="btn btn--petit" data-ct-effacer>Effacer</button><span class="vide">Signe au doigt ou à la souris.</span></div></div>' +
        '<div class="ct-apercu-sig"' + (F.mode === 'tape' ? '' : ' hidden') + '><span class="mono">Aperçu</span><p class="ct-manuscrit" data-ct-manuscrit>' + esc(F.signataire) + '</p></div>' +
        '<p class="vide ct-note">La signature verrouille le contrat : le texte ne sera plus modifiable et une empreinte SHA-256 du texte signé est enregistrée.</p>' +
        '<div class="actions"><button type="button" class="btn btn--lime" data-ct-signer>Signer le contrat</button></div>' +
      '</section>') +
      '</fieldset><div class="ct-resume" data-ct-resume aria-live="polite"></div>';
  }

  function ouvrir(c, F, lecture) {
    if (CT.ouvert) fermer(true);
    if (lectureSeule()) lecture = true;
    CT.ouvert = true; CT.contactId = c.id; CT.F = F; CT.sale = false; CT.lecture = !!lecture; CT.onglet = 'form'; CT.dessine = false;
    CT.retour = document.activeElement;
    const el = frag('<div class="ct" role="dialog" aria-modal="true" aria-labelledby="ct-titre" data-onglet="form">' +
      '<header class="ct-barre"><div class="ct-barre__t"><p class="mono" data-ct-etat></p><h2 id="ct-titre">' + esc((F.titre || 'Contrat') + ' · ' + (c.entreprise || c.nom || '')) + '</h2></div>' +
      '<div class="ct-onglets" role="tablist"><button type="button" class="btn btn--petit" role="tab" data-ct-onglet="form" aria-selected="true">Modifier</button><button type="button" class="btn btn--petit" role="tab" data-ct-onglet="apercu" aria-selected="false">Aperçu</button></div>' +
      '<div class="ct-barre__actions"><button type="button" class="btn" data-ct-fermer>Fermer</button>' +
      (F.id ? '<button type="button" class="btn" data-ct-dupliquer>Dupliquer</button>' : '') +
      '<button type="button" class="btn" data-ct-imprimer>Imprimer / PDF</button>' +
      (CT.lecture ? '' : '<button type="button" class="btn btn--lime" data-ct-enregistrer>Enregistrer</button>') + '</div></header>' +
      '<div class="ct-corps"><form class="ct-form" novalidate autocomplete="off"></form><div class="ct-apercu" aria-label="Aperçu du contrat"><div class="ct-pages"></div></div></div></div>');
    document.body.appendChild(el);
    document.body.classList.add('ct-ouvert');
    const app = $('.app'); if (app) app.inert = true;
    const form = $('.ct-form', el);
    form.innerHTML = htmlForm(c);
    brancher(el, form);
    majEtat();
    if (window.ResizeObserver) { CT.ro = new ResizeObserver(echelle); CT.ro.observe($('.ct-apercu', el)); }
    apercu(true);
    const premier = $('input:not([disabled]):not([type=radio]),textarea', form);
    if (premier && !CT.lecture) premier.focus({ preventScroll: true }); else $('[data-ct-fermer]', el).focus();
  }
  function fermer(force) {
    if (!CT.ouvert) return true;
    if (!force && CT.sale && !CT.lecture && !confirm('Fermer sans enregistrer les modifications ?')) return false;
    const el = $('.ct'); if (el) el.remove();
    if (CT.ro) { CT.ro.disconnect(); CT.ro = null; }
    document.body.classList.remove('ct-ouvert');
    const app = $('.app'); if (app) app.inert = false;
    CT.ouvert = false; CT.F = null; CT.sale = false; CT.dessine = false;
    if (CT.retour && document.contains(CT.retour)) CT.retour.focus({ preventScroll: true });
    return true;
  }
  function majEtat() {
    const e = $('[data-ct-etat]'); if (!e || !CT.F) return;
    e.textContent = (CT.F.num ? 'N° ' + CT.F.num + ' · ' : 'Nouveau · ') + NOM_STATUT[CT.F.statut] + (CT.sale ? ' · modifications non enregistrées' : '');
  }
  const sali = () => { if (!CT.lecture) { CT.sale = true; majEtat(); } };
  /* Le formulaire est redessiné avec un cadre de signature neuf, donc vide : l'ancien trait ne compte plus. */
  function reForm(c) { const f = $('.ct-form'); if (f) { const y = f.scrollTop; f.innerHTML = htmlForm(c); f.scrollTop = y; CT.dessine = false; brancherCanvas(); } }

  function brancher(el, form) {
    form.addEventListener('submit', ev => ev.preventDefault());
    form.addEventListener('input', ev => {
      const x = ev.target, F = CT.F, f = x.dataset.f;
      if (!f || f === 'modele') return;
      F[f] = x.value;
      if (f === 'signataire') { const m = $('[data-ct-manuscrit]'); if (m) m.textContent = x.value; }
      if (f === 'corps' || f === 'titre') { sali(); apercu(); } else sali();
    });
    form.addEventListener('change', ev => {
      const x = ev.target, c = contact(CT.contactId), F = CT.F;
      if (x.dataset.ctMode) { F.mode = x.dataset.ctMode === 'dessin' ? 'dessin' : 'tape'; basculerMode(); return; }
      if (x.dataset.f === 'modele') {
        const m = reglages().modeles.find(y => y.id === x.value);
        if (!m) { F.modele = ''; return; }
        if (F.corps.trim() && !confirm('Remplacer le texte actuel par le modèle « ' + m.nom + ' » ?')) { x.value = F.modele; return; }
        F.modele = m.id; F.corps = remplir(m.corps, valeursVar(c, langueDe(F))); if (!F.id) F.titre = m.nom;
        reForm(c); sali(); apercu();
      }
    });
    form.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.ctVar) { insererVar(b.dataset.ctVar); return; }
      if (b.hasAttribute('data-ct-effacer')) { effacerCanvas(); return; }
      if (b.hasAttribute('data-ct-signer')) { signer(); return; }
    });
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-ct-fermer')) fermer();
      else if (b.hasAttribute('data-ct-enregistrer')) enregistrer();
      else if (b.hasAttribute('data-ct-imprimer')) imprimer();
      else if (b.hasAttribute('data-ct-dupliquer')) { const c = contact(CT.contactId), ct = c && contratsDe(c).find(x => x.id === CT.F.id); if (ct && fermer()) dupliquer(c, ct); }
      else if (b.dataset.ctOnglet) {
        CT.onglet = b.dataset.ctOnglet; el.dataset.onglet = CT.onglet;
        $$('[data-ct-onglet]', el).forEach(o => o.setAttribute('aria-selected', String(o === b)));
        echelle();
      }
    });
    const lien = $('.ct-alerte a', form);
    if (lien) lien.addEventListener('click', e2 => { if (!fermer()) e2.preventDefault(); });
    brancherCanvas();
  }
  function basculerMode() {
    const d = $('.ct-dessin'), a = $('.ct-apercu-sig');
    if (d) d.hidden = CT.F.mode !== 'dessin';
    if (a) a.hidden = CT.F.mode !== 'tape';
  }
  function insererVar(v) {
    const z = $('[data-f="corps"]'); if (!z || CT.lecture) return;
    const m = '{{' + v + '}}', i = z.selectionStart == null ? z.value.length : z.selectionStart, j = z.selectionEnd == null ? i : z.selectionEnd;
    z.value = z.value.slice(0, i) + m + z.value.slice(j);
    CT.F.corps = z.value;
    z.focus(); z.setSelectionRange(i + m.length, i + m.length);
    sali(); apercu();
  }

  /* ---------- signature dessinée ---------- */
  function brancherCanvas() {
    const cv = $('[data-ct-canvas]'); if (!cv || cv.dataset.pret) return;
    cv.dataset.pret = '1';
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const r = Math.min(3, window.devicePixelRatio || 1), b = cv.getBoundingClientRect();
    cv.width = Math.max(200, Math.round((b.width || 640) * r)); cv.height = Math.max(80, Math.round((b.height || 200) * r));
    ctx.lineWidth = 2.4 * r; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14160f';
    let trace = false, px = 0, py = 0;
    const pos = ev => { const k = cv.getBoundingClientRect(); return [(ev.clientX - k.left) * (cv.width / Math.max(1, k.width)), (ev.clientY - k.top) * (cv.height / Math.max(1, k.height))]; };
    cv.addEventListener('pointerdown', ev => {
      if (CT.lecture) return;
      trace = true; CT.dessine = true;
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
      const p = pos(ev); px = p[0]; py = p[1];
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 0.1, py + 0.1); ctx.stroke();
      ev.preventDefault(); sali();
    });
    cv.addEventListener('pointermove', ev => {
      if (!trace) return;
      const p = pos(ev);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(p[0], p[1]); ctx.stroke();
      px = p[0]; py = p[1]; ev.preventDefault();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => cv.addEventListener(n, () => { trace = false; }));
  }
  function effacerCanvas() {
    const cv = $('[data-ct-canvas]'); if (!cv) return;
    const ctx = cv.getContext('2d'); if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
    CT.dessine = false;
  }
  /* Encre réelle du cadre : un simple toucher (un point) ne vaut pas signature. Le tracé doit couvrir au moins
     40 px (à l'écran) en largeur ou en hauteur, avec assez de pixels encrés. */
  function encreSuffisante(cv) {
    try {
      const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, px = ctx.getImageData(0, 0, w, h).data;
      const r = cv.width / Math.max(1, cv.getBoundingClientRect().width || cv.width);
      let n = 0, x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] > 40) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      return n >= 60 * r * r && Math.max(x1 - x0, y1 - y0) >= 40 * r;
    } catch (e) { return true; }
  }
  function imageSignature() {
    if (CT.F.mode !== 'dessin' || !CT.dessine) return '';
    const cv = $('[data-ct-canvas]'); if (!cv) return '';
    let u = '';
    try { u = cv.toDataURL('image/png'); } catch (e) { return ''; }
    return u.length <= MAX_SIG && PNG_DATA.test(u) ? u : '';
  }

  /* ---------- aperçu ---------- */
  function apercu(tout) {
    clearTimeout(CT.minuteur);
    const go = () => {
      if (!CT.ouvert) return;
      const c = contact(CT.contactId); if (!c) return;
      const ct = normContrat({ ...CT.F });
      ct.titre = String(CT.F.titre || '').trim() || DOC[langueDe(CT.F)].contrat;
      ct.corps = String(CT.F.corps || '');
      ct.statut = STATUTS.includes(CT.F.statut) ? CT.F.statut : 'brouillon';
      ct.num = CT.F.num || '';
      const n = paginer($('.ct-pages'), ct, c);
      echelle();
      const r = $('[data-ct-resume]');
      if (r) {
        const err = [];
        if (!String(CT.F.titre || '').trim()) err.push('Donne un titre au contrat.');
        if (String(CT.F.corps || '').trim().length < 20) err.push('Le texte du contrat est trop court.');
        r.innerHTML = '<span class="mono">' + n + ' page' + (n > 1 ? 's' : '') + ' A4</span><span class="mono">' + esc(NOM_STATUT[ct.statut]) + '</span>' +
          (err.length ? '<span class="ct-err">' + esc(err.join(' ')) + '</span>' : '');
      }
    };
    if (tout) polices().then(go, go); else CT.minuteur = setTimeout(go, 90);
  }
  function polices() {
    if (!CT.polices) CT.polices = Promise.all(['600 12px "Inter Tight"', '400 12px "Inter Tight"', 'italic 400 12px "Contrat Signature"', '500 12px "JetBrains Mono"']
      .map(f => document.fonts ? document.fonts.load(f).catch(() => null) : null)).then(() => document.fonts ? document.fonts.ready : null).catch(() => null);
    return CT.polices;
  }
  function echelle() {
    const a = $('.ct-apercu'), p = $('.ct-pages'); if (!a || !p) return;
    const mm = 96 / 25.4, larg = a.clientWidth - (window.innerWidth <= 600 ? 24 : 48);
    CT.k = Math.max(0.2, Math.min(1, larg / (210 * mm)));
    p.style.setProperty('--k', CT.k.toFixed(4));
  }

  /* ---------- enregistrement, signature, statuts ---------- */
  function enregistrer(sansRoute) {
    if (!CT.ouvert || CT.lecture) return false;
    if (lectureSeule()) { toast(MOTIF_RO); return false; }
    const c = contact(CT.contactId); if (!c) { toast('Contact introuvable'); return false; }
    const F = CT.F;
    const titre = String(F.titre || '').trim(), corps = String(F.corps || '');
    if (!titre) { toast('Donne un titre au contrat'); return false; }
    if (corps.trim().length < 20) { toast('Écris le texte du contrat'); return false; }
    const liste = contratsDe(c); if (!Array.isArray(c.contrats)) c.contrats = liste;
    const ex = F.id ? c.contrats.find(x => x.id === F.id) : null;
    if (ex && ex.statut === 'signe') { toast('Contrat signé : duplique-le pour le modifier'); return false; }
    if (!ex && c.contrats.length >= MAX_CONTRATS) { toast('Trop de contrats sur cette fiche (' + MAX_CONTRATS + ' au plus)'); return false; }
    let ct, note = '';
    if (ex && ex.statut === 'envoye' && (ex.titre !== titre || ex.corps !== corps)) {
      if (!confirm('Le contrat n° ' + ex.num + ' a déjà été envoyé au client. Le texte modifié n’est plus celui qu’il a reçu.\n\nOK : enregistrer et le repasser en brouillon (à renvoyer) · Annuler : ne rien enregistrer')) return false;
      ex.statut = 'brouillon'; ex.envoye = 0; note = ', repassé en brouillon';
    }
    if (ex) { ct = ex; ct.titre = titre; ct.corps = corps; }
    else {
      const num = prochainNumero(new Date().getFullYear());
      if (!NUM.test(num) || tousContrats().some(x => x.num === num)) { toast('Numéro ' + num + ' déjà pris : enregistrement refusé'); return false; }
      ct = normContrat({ id: uid(), num, titre, corps, statut: 'brouillon', cree: Date.now(), envoye: 0, signe: 0, signataire: '', signatureImg: '', empreinte: '', ...(F.langue === 'en' ? { langue: 'en' } : {}) });
      c.contrats.push(ct);
      if (!D.compteurs || typeof D.compteurs !== 'object') D.compteurs = {};
      D.compteurs.contrat = num;
    }
    c.maj = Date.now();
    journal(c.id, 'note', 'Contrat n° ' + ct.num + ' · ' + ct.titre + (ex ? ' modifié' : ' créé') + note);
    sauver();
    F.id = ct.id; F.num = ct.num; F.statut = ct.statut; F.cree = ct.cree; CT.sale = false;
    const n = $('[data-ct-numero]'); if (n) n.value = ct.num;
    const barre = $('.ct-barre__actions');
    if (barre && !$('[data-ct-dupliquer]', barre)) $('[data-ct-imprimer]', barre).insertAdjacentHTML('beforebegin', '<button type="button" class="btn" data-ct-dupliquer>Dupliquer</button>');
    if (note) reForm(c);
    majEtat(); apercu(); if (!sansRoute) route();
    toast('Contrat n° ' + ct.num + ' enregistré' + note);
    return true;
  }

  /* Variables restées telles quelles dans un texte (« {{email}} », « {{ ref }} »…), sans doublon, dans l'ordre. */
  function variablesManquantes(s) {
    const l = [];
    String(s == null ? '' : s).replace(/\{\{([^{}\n]{0,60})\}\}/g, (m, k) => { const n = k.trim() || '(vide)'; if (!l.includes(n)) l.push(n); return m; });
    return l;
  }
  /* Où remplir chaque variable connue ; une variable inconnue se corrige dans le texte. */
  const OU_VAR = { client: 'fiche du contact (nom)', entreprise: 'fiche du contact (entreprise)', email: 'fiche du contact (e-mail)',
    telephone: 'fiche du contact (téléphone)', ville: 'fiche du contact (ville)', pays: 'fiche du contact (pays)', valeur: 'fiche du contact (valeur)',
    prestataire: 'Réglages › Devis et factures (nom de ton entreprise)', lieu: 'Réglages › Contrats (lieu de signature)', date: 'texte du contrat' };
  function texteManquantes(l) {
    const ou = k => OU_VAR[k] || 'variable inconnue, à corriger ou retirer dans le texte du contrat';
    return tr('Signature impossible : {0}. {1}.', l.length > 1 ? tr('{0} variables ne sont pas remplies', l.length) : tr('une variable n’est pas remplie'),
      l.map(k => '{{' + k + '}} → ' + lbl(ou(k))).join(' · '));
  }
  /* Le message reste affiché au-dessus du bouton « Signer » (le toast disparaît vite). */
  function montrerManque(m) {
    const b = $('[data-ct-signer]'); let p = $('[data-ct-manque]');
    if (!m) { if (p) p.remove(); return; }
    if (!p && b) { (b.closest('.actions') || b).insertAdjacentHTML('beforebegin', '<p class="ct-alerte" data-ct-manque role="alert"></p>'); p = $('[data-ct-manque]'); }
    if (p) p.textContent = m;
  }

  async function signer() {
    if (!CT.ouvert || CT.lecture) return false;
    if (lectureSeule()) { toast(MOTIF_RO); return false; }
    const F = CT.F;
    const nom = String(F.signataire || '').trim();
    if (!nom) { toast('Indique le nom du signataire'); return false; }
    const cv0 = $('[data-ct-canvas]');
    if (F.mode === 'dessin' && CT.dessine && cv0 && !encreSuffisante(cv0)) { toast('Signature trop petite : signe en entier dans le cadre'); return false; }
    const img = imageSignature();
    if (F.mode === 'dessin' && !img) { toast('Dessine la signature dans le cadre'); return false; }
    if (!window.crypto || !crypto.subtle || !crypto.subtle.digest) { toast('Signature impossible : l’empreinte SHA-256 demande une page servie en https ou en local'); return false; }
    if (CT.sale || !F.id) { if (!enregistrer()) return false; }
    const c = contact(CT.contactId); if (!c) { toast('Contact introuvable'); return false; }
    const ct = contratsDe(c).find(x => x.id === F.id); if (!ct) { toast('Contrat introuvable'); return false; }
    if (ct.statut === 'signe') { toast('Contrat déjà signé'); return false; }
    /* Le texte est figé avec ses variables remplies : c'est lui, et lui seul, qui est signé.
       Aucune variable {{…}} ne part signée telle quelle (« Fait à {{lieu}} », « {{email}} » vide, variable inconnue) :
       le contrôle se fait AVANT la question « Signer ? », et le message dit où remplir chaque variable. */
    const fige = remplir(ct.corps, valeursVar(c, langueDe(ct)));
    const manque = variablesManquantes(fige);
    if (manque.length) { const m = texteManquantes(manque); montrerManque(m); toast(m); return false; }
    montrerManque('');
    if (!confirm('Signer le contrat n° ' + ct.num + ' au nom de ' + nom + ' ?\nLe texte ne sera plus modifiable.')) return false;
    /* Lieu, mentions et parties tels qu'au moment de la signature : le document ne bougera plus. */
    const instant = figer(c);
    let emp = '';
    try { emp = await empreinte(texteSigne({ num: ct.num, titre: ct.titre, corps: fige, fige: instant })); } catch (e) { emp = ''; }
    if (!/^[0-9a-f]{64}$/.test(emp)) { toast('Empreinte impossible à calculer : signature annulée'); return false; }
    ct.corps = fige; ct.signataire = nom; ct.signatureImg = img; ct.empreinte = emp; ct.fige = instant;
    ct.signe = Date.now(); ct.statut = 'signe';
    c.maj = Date.now();
    journal(c.id, 'note', 'Contrat n° ' + ct.num + ' signé par ' + nom + ' · empreinte SHA-256 ' + emp.slice(0, 16) + '…');
    sauver();
    CT.F = formDepuis(ct, c); CT.lecture = true; CT.sale = false;
    const b = $('[data-ct-enregistrer]'); if (b) b.remove();
    reForm(c); majEtat(); apercu(true); route();
    toast('Contrat n° ' + ct.num + ' signé et verrouillé');
    return true;
  }

  function dupliquer(c, ct) {
    const F = formDepuis(ct);
    delete F.fige;
    F.id = ''; F.num = ''; F.statut = 'brouillon'; F.cree = Date.now(); F.envoye = 0;
    F.signe = 0; F.signataire = c.nom || c.entreprise || ''; F.signatureImg = ''; F.empreinte = ''; F.mode = 'tape';
    F.titre = ct.titre;
    ouvrir(c, F, false); CT.sale = true; majEtat();
  }
  function changerStatut(c, ct, statut) {
    if (!STATUTS.includes(statut) || statut === 'signe') return;
    if (lectureSeule()) { toast(MOTIF_RO); return; }
    if (ct.statut === 'signe') { toast('Contrat signé : son statut ne change plus'); return; }
    if (statut === 'refuse' && !confirm('Marquer le contrat n° ' + ct.num + ' comme refusé ? Il reste dans la liste.')) return;
    if (statut === 'brouillon' && (ct.statut !== 'refuse' || !confirm('Remettre le contrat n° ' + ct.num + ' en brouillon pour le modifier ?'))) return;
    ct.statut = statut;
    if (statut === 'envoye') ct.envoye = Date.now();
    if (statut === 'brouillon') ct.envoye = 0;
    c.maj = Date.now();
    journal(c.id, 'note', 'Contrat n° ' + ct.num + ' : ' + NOM_STATUT[statut].toLowerCase());
    sauver(); route();
    toast('Contrat n° ' + ct.num + ' : ' + NOM_STATUT[statut].toLowerCase());
  }
  /* Suppression d'un contrat non signé, après confirmation. Un contrat signé est une preuve : il reste. */
  function supprimer(c, ct) {
    if (lectureSeule()) { toast(MOTIF_RO); return; }
    if (ct.statut === 'signe') { toast('Contrat signé : il ne se supprime pas'); return; }
    if (!confirm('Supprimer le contrat n° ' + ct.num + ' (' + ct.titre + ') ?\nIl disparaît de la fiche. Son numéro ne sera pas redonné.')) return;
    if (CT.ouvert && CT.F && CT.F.id === ct.id) fermer(true);
    c.contrats = contratsDe(c).filter(x => x.id !== ct.id);
    c.maj = Date.now();
    journal(c.id, 'note', 'Contrat n° ' + ct.num + ' · ' + ct.titre + ' supprimé');
    sauver(); route();
    toast('Contrat n° ' + ct.num + ' supprimé');
  }
  /* Aucun envoi : on ouvre seulement le brouillon d'un message dans l'application du téléphone. */
  /* Le message accompagne le document : il est écrit dans la langue du contrat. */
  function lienMessage(c, ct) {
    const en = langueDe(ct) === 'en';
    const corps = en
      ? 'Hello ' + (c.nom || '') + ',\n\nPlease find attached contract no. ' + ct.num + ' (' + ct.titre + ').\nLet me know if everything works for you.\n\n' + (emet().nom || '')
      : 'Bonjour ' + (c.nom || '') + ',\n\nVoici le contrat n° ' + ct.num + ' (' + ct.titre + '), en pièce jointe.\nDis-moi si tout te convient.\n\n' + (emet().nom || '');
    const objet = (en ? 'Contract no. ' : 'Contrat n° ') + ct.num + ' · ' + ct.titre;
    return 'mailto:' + encodeURIComponent(c.email || '') + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(corps);
  }
  function preparerMessage(c, ct) {
    /* Le brouillon ne peut pas joindre de fichier : on le rappelle avant de l'ouvrir. */
    if (!confirm('Le brouillon du message va s’ouvrir dans ta messagerie, sans pièce jointe.\n\nPense à y joindre le PDF du contrat n° ' + ct.num + ' : « Imprimer » sur la ligne du contrat, puis « Enregistrer en PDF ».')) return;
    const a = document.createElement('a'); a.href = lienMessage(c, ct); a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Brouillon ouvert : joins le PDF du contrat avant d’envoyer. Rien n’a été envoyé.');
  }

  async function imprimer() {
    if (!CT.ouvert) return;
    if (!CT.lecture && (CT.sale || !CT.F.id)) { if (!enregistrer()) return; }
    await polices();
    await new Promise(r => { clearTimeout(CT.minuteur); apercu(); setTimeout(r, 120); });
    await Promise.all($$('.ct-pages img').map(i => i.decode ? i.decode().catch(() => null) : null));
    const avant = document.title, F = CT.F;
    document.title = (DOC[langueDe(F)].contrat + ' ' + (F.num || '') + ' ' + (F.titre || '')).replace(/[\\/:*?"<>|]+/g, ' ').trim();
    const remettre = () => { document.title = avant; window.removeEventListener('afterprint', remettre); };
    window.addEventListener('afterprint', remettre);
    window.print();
  }

  /* ---------- fiche contact ---------- */
  function blocContrats(c) {
    const liste = contratsDe(c).slice().sort((a, b) => (b.cree || 0) - (a.cree || 0));
    const r = reglages(), ro = lectureSeule();
    const off = ' disabled aria-disabled="true" title="' + MOTIF_RO + '"';
    const ligne = ct => {
      const modif = { 'data-ct-dup': 1, 'data-ct-envoye': 1, 'data-ct-refuse': 1, 'data-ct-brouillon': 1, 'data-ct-suppr': 1 };
      const b = (attr, t, cls = '') => '<button type="button" class="btn btn--petit ' + cls + '" ' + attr + '="' + esc(ct.id) + '"' + (ro && modif[attr] ? off : '') + '>' + t + '</button>';
      const actions = [b('data-ct-ouvrir', ct.statut === 'signe' ? 'Voir' : 'Ouvrir'), b('data-ct-dup', 'Dupliquer'), b('data-ct-print', 'Imprimer')];
      if (ct.statut === 'brouillon') actions.push(b('data-ct-envoye', 'Marquer envoyé'));
      if (ct.statut !== 'signe' && ct.statut !== 'refuse') actions.push(b('data-ct-refuse', 'Marquer refusé', 'btn--danger'));
      if (ct.statut === 'refuse') actions.push(b('data-ct-brouillon', 'Remettre en brouillon'));
      if (c.email) actions.push(b('data-ct-msg', 'Préparer un message'));
      if (ct.statut !== 'signe') actions.push(b('data-ct-suppr', 'Supprimer', 'btn--danger'));
      const tag = ct.statut === 'signe' ? 'tag--lime' : ct.statut === 'envoye' ? 'tag--etape' : ct.statut === 'refuse' ? 'ct-tag-refuse' : '';
      const info = [jour(ct.cree), ct.statut === 'signe' ? 'signé par ' + ct.signataire + ' le ' + jour(ct.signe) : ''].filter(Boolean).join(' · ');
      return '<div class="ligne ct-ligne" data-ct="' + esc(ct.id) + '"><div class="ligne__t"><b>' + esc(ct.titre) + ' · n° ' + esc(ct.num) + '</b>' +
        '<small>' + esc(info) + ' <span class="tag ' + tag + '">' + esc(NOM_STATUT[ct.statut]) + '</span>' +
        (ct.empreinte ? '<code class="ct-emp-court" title="Empreinte SHA-256 du texte signé">' + esc(ct.empreinte.slice(0, 12)) + '…</code>' : '') +
        '</small></div><div class="ct-ligne__actions">' + actions.join('') + '</div></div>';
    };
    return '<section class="bloc ct-bloc" aria-label="Contrats"><h2 class="ct-h2">Contrats <span class="tag">' + liste.length + '</span>' +
      '<span class="ct-h2-actions"><select class="champ ct-choix" data-ct-choix aria-label="Modèle de contrat"' + (ro ? off : '') + '>' +
      r.modeles.map(m => '<option value="' + esc(m.id) + '">' + esc(m.nom) + '</option>').join('') +
      '</select><button type="button" class="btn btn--petit btn--lime" data-ct-creer' + (ro ? off : '') + '>Créer le contrat</button><button type="button" class="btn btn--petit" data-ct-vierge' + (ro ? off : '') + ' title="Contrat sans modèle : texte à écrire">Contrat vierge</button></span></h2>' +
      (r.defaut ? '<p class="vide ct-reg__intro">Modèles livrés par défaut : adapte-les dans Réglages avant de les envoyer à un client.</p>' : '') +
      '<div class="liste">' + (liste.map(ligne).join('') || '<p class="vide">Aucun contrat. Choisis un modèle et utilise « Créer le contrat ».</p>') + '</div></section>';
  }
  function injecterFiche(id) {
    const c = contact(id), vue = $('#vue'); if (!c || !vue || $('.ct-bloc', vue)) return;
    let ancre = $('.dv-docs', vue);
    if (!ancre) {
      const h = $$('section.bloc > h2', vue).find(x => /^\s*(Devis et paiements|Suivi client)/.test(x.firstChild ? x.firstChild.textContent : ''));
      ancre = h ? h.closest('section') : null;
    }
    if (ancre) ancre.insertAdjacentHTML('afterend', blocContrats(c));
    else vue.insertAdjacentHTML('beforeend', blocContrats(c));
    const s = $('.ct-bloc', vue); if (!s) return;
    s.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (lectureSeule() && (b.hasAttribute('data-ct-creer') || b.hasAttribute('data-ct-vierge') || b.dataset.ctDup || b.dataset.ctEnvoye || b.dataset.ctRefuse || b.dataset.ctBrouillon || b.dataset.ctSuppr)) { toast(MOTIF_RO); return; }
      if (b.hasAttribute('data-ct-creer')) {
        const choix = $('[data-ct-choix]', s);
        const m = reglages().modeles.find(x => x.id === (choix ? choix.value : '')) || reglages().modeles[0];
        ouvrir(c, nouveauForm(c, m), false);
        return;
      }
      /* Contrat vierge : titre seul, texte à écrire (ou à coller) dans l'éditeur. */
      if (b.hasAttribute('data-ct-vierge')) { ouvrir(c, nouveauForm(c, { id: '', nom: DOC[LANGUE_UI].contrat, corps: '' }), false); return; }
      const cle = b.dataset.ctOuvrir || b.dataset.ctDup || b.dataset.ctPrint || b.dataset.ctEnvoye || b.dataset.ctRefuse || b.dataset.ctMsg || b.dataset.ctBrouillon || b.dataset.ctSuppr;
      const ct = cle ? contratsDe(c).find(x => x.id === cle) : null; if (!ct) return;
      if (b.dataset.ctOuvrir) ouvrir(c, formDepuis(ct, c), ct.statut === 'signe');
      else if (b.dataset.ctDup) dupliquer(c, ct);
      else if (b.dataset.ctPrint) { ouvrir(c, formDepuis(ct, c), ct.statut === 'signe'); imprimer(); }
      else if (b.dataset.ctEnvoye) changerStatut(c, ct, 'envoye');
      else if (b.dataset.ctRefuse) changerStatut(c, ct, 'refuse');
      else if (b.dataset.ctMsg) preparerMessage(c, ct);
      else if (b.dataset.ctBrouillon) changerStatut(c, ct, 'brouillon');
      else if (b.dataset.ctSuppr) supprimer(c, ct);
    });
  }

  /* ---------- réglages : modèles, mentions, lieu ---------- */
  /* Saisie en cours du bloc : gardée si la page des Réglages est redessinée (Enregistrer d'un autre bloc),
     et proposée à l'enregistrement quand on quitte les Réglages (avant : perdue sans un mot). */
  let REG = null;
  function enregistrerModeles(st) {
    if (restreint()) { toast('Réservé au patron'); return false; }
    if (st.mod.some(m => !String(m.nom || '').trim())) { toast('Donne un nom à chaque modèle avant d’enregistrer (ou supprime-le)'); return false; }
    const propres = st.mod.filter(m => String(m.nom || '').trim()).slice(0, MAX_MODELES);
    if (!propres.length) { toast('Garde au moins un modèle'); return false; }
    ecrireReglages({ modeles: propres, mentions: String(st.mentions || '').trim(), lieu: String(st.lieu || '').trim() });
    sauver(); st.sale = false; toast('Contrats : modèles et signature enregistrés');
    return true;
  }
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.ct-reg', vue)) return;
    const repris = !!(REG && REG.sale);
    if (!repris) { const r0 = reglages(); REG = { sale: false, mod: r0.modeles.map(m => ({ ...m })), lieu: r0.lieu, mentions: r0.mentions }; }
    const r = { ...reglages(), lieu: REG.lieu, mentions: REG.mentions };
    let mod = REG.mod;
    const sale = () => { REG.sale = true; };
    const html = '<section class="bloc ct-reg" id="contrats"><h2>Contrats : modèles et signature</h2>' +
      (repris ? '<p class="ct-alerte">Modifications des contrats pas encore enregistrées : elles sont gardées ci-dessous. Utilise « Enregistrer » pour les garder.</p>' : '') +
      '<p class="vide ct-reg__intro">Textes de départ, à relire et à adapter avant usage. Ce module n’apporte aucun conseil juridique.' +
      ' Variables remplies depuis la fiche : ' + VARS.map(v => '{{' + v + '}}').join(', ') + '. Une variable inconnue reste affichée telle quelle.</p>' +
      '<div class="ct-reg__modeles" data-ct-modeles></div>' +
      '<div class="actions ct-reg__ajout"><button type="button" class="btn btn--petit" data-ct-ajout>+ Ajouter un modèle</button>' +
      '<button type="button" class="btn btn--petit" data-ct-defaut>Remettre les trois modèles livrés</button></div>' +
      '<div class="ct-reg__grille">' +
        champ('Lieu de signature', '<input class="champ" data-ct-lieu value="' + esc(r.lieu) + '" maxlength="120" placeholder="Ex. Casablanca">') +
        champ('Mentions de bas de page du contrat', '<textarea class="champ" data-ct-mentions rows="3" maxlength="1500">' + esc(r.mentions) + '</textarea>') +
      '</div><div class="actions ct-reg__actions"><button type="button" class="btn btn--lime" data-ct-reg-ok>Enregistrer</button></div></section>';
    const ancre = $('#devis-factures', vue) || $('.grille2', vue);
    if (ancre) ancre.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
    const s = $('.ct-reg', vue); if (!s) return;
    const z = $('[data-ct-modeles]', s);
    const dessiner = () => {
      z.innerHTML = mod.map((m, i) => '<div class="ct-mod" data-i="' + i + '">' +
        '<div class="ct-mod__t"><input class="champ" data-ct-nom value="' + esc(m.nom) + '" maxlength="80" aria-label="Nom du modèle ' + (i + 1) + '">' +
        '<button type="button" class="btn btn--petit" data-ct-plier>Éditer le corps</button>' +
        '<button type="button" class="mini" data-ct-suppr aria-label="Supprimer le modèle ' + esc(m.nom) + '">×</button></div>' +
        '<textarea class="champ ct-mod__corps" data-ct-corps rows="14" maxlength="' + MAX_CORPS + '" hidden aria-label="Corps du modèle ' + esc(m.nom) + '">' + esc(m.corps) + '</textarea>' +
        '<p class="vide ct-mod__n">' + esc(String(m.corps.length) + ' caractères') + '</p></div>').join('') || '<p class="vide">Aucun modèle.</p>';
    };
    dessiner();
    z.addEventListener('input', ev => {
      const d = ev.target.closest('[data-i]'); if (!d) return;
      const i = +d.dataset.i; if (!mod[i]) return;
      if (ev.target.hasAttribute('data-ct-nom')) { mod[i].nom = ev.target.value; sale(); }
      else if (ev.target.hasAttribute('data-ct-corps')) { mod[i].corps = ev.target.value.slice(0, MAX_CORPS); sale(); const n = $('.ct-mod__n', d); if (n) n.textContent = mod[i].corps.length + ' caractères'; }
    });
    z.addEventListener('click', ev => {
      const b = ev.target.closest('button'), d = ev.target.closest('[data-i]'); if (!b || !d) return;
      const i = +d.dataset.i;
      if (b.hasAttribute('data-ct-plier')) { const t = $('[data-ct-corps]', d); if (t) { t.hidden = !t.hidden; b.textContent = t.hidden ? 'Éditer le corps' : 'Replier'; if (!t.hidden) t.focus(); } }
      else if (b.hasAttribute('data-ct-suppr')) { if (!confirm('Supprimer le modèle « ' + (mod[i] || {}).nom + ' » ?')) return; mod.splice(i, 1); sale(); dessiner(); }
    });
    $('[data-ct-ajout]', s).addEventListener('click', () => {
      if (mod.length >= MAX_MODELES) { toast(MAX_MODELES + ' modèles au plus'); return; }
      const T = DOC[LANGUE_UI];
      mod.push({ id: 'm-' + uid(), nom: T.nouveau, corps: (LANGUE_UI === 'en' ? PARTIES_EN : PARTIES) + '\n\n' + T.objetVide + '\n\n' + (LANGUE_UI === 'en' ? FAIT_A_EN : FAIT_A) });
      sale(); dessiner();
    });
    $('[data-ct-defaut]', s).addEventListener('click', () => {
      if (!confirm('Remplacer la liste par les trois modèles livrés ? Tes modèles modifiés seront perdus.')) return;
      mod = REG.mod = MODELES_DEFAUT.map(m => ({ ...m })); sale(); dessiner(); toast('Trois modèles livrés remis : enregistre pour les garder');
    });
    $('[data-ct-lieu]', s).addEventListener('input', ev => { REG.lieu = ev.target.value; sale(); });
    $('[data-ct-mentions]', s).addEventListener('input', ev => { REG.mentions = ev.target.value; sale(); });
    $('[data-ct-reg-ok]', s).addEventListener('click', () => {
      REG.lieu = $('[data-ct-lieu]', s).value; REG.mentions = $('[data-ct-mentions]', s).value;
      if (enregistrerModeles(REG)) route();
    });
  }

  /* ---------- branchements ---------- */
  CRM.on('chargement', validerTout);
  CRM.on('rendu', ({ vue, param }) => {
    if (CT.ouvert && (vue !== 'contact' || param !== CT.contactId)) {
      /* Retour arrière du navigateur, éditeur ouvert : on propose d'enregistrer au lieu de tout jeter en silence. */
      if (CT.sale && !CT.lecture && confirm('Le contrat ouvert a des modifications non enregistrées.\n\nOK : les enregistrer · Annuler : les abandonner')) enregistrer(true);
      fermer(true);
    }
    if (vue !== 'reglages' && REG) {
      if (REG.sale && !restreint() && confirm('Les modèles de contrat ont des modifications non enregistrées.\n\nOK : les enregistrer · Annuler : les abandonner')) enregistrerModeles(REG);
      REG = null;
    }
    if (vue === 'contact') injecterFiche(param);
    else if (vue === 'reglages') injecterReglages();
  });
  /* Rattrapage : selon l'ordre d'arrivée des fichiers, l'app peut rendre sa première vue avant que ce
     script ne soit exécuté ; l'événement « rendu » est alors déjà passé. On injecte donc aussi tout de
     suite, puis au chargement complet de la page. Les deux injections sont idempotentes. */
  function rattraper() {
    try {
      const vue = $('#vue'); if (!vue || !vue.firstChild || CT.ouvert) return;
      const p = (location.hash.replace(/^#\/?/, '') || 'tableau').split('/');
      if (p[0] === 'contact') injecterFiche(p[1]);
      else if (p[0] === 'reglages') injecterReglages();
    } catch (e) { console.warn('Contrats : injection impossible,', e); }
  }
  rattraper();
  window.addEventListener('load', rattraper);

  /* Pendant l'édition : Échap ferme, les raccourcis de l'application sont neutralisés. */
  window.addEventListener('keydown', e => {
    if (!CT.ouvert) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); fermer(); return; }
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) { pieger(e, $('.ct')); return; }
    const saisie = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (!saisie && (e.key === '/' || e.key.toLowerCase() === 'n'))) e.stopImmediatePropagation();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopImmediatePropagation(); enregistrer(); }
  }, true);
  window.addEventListener('beforeunload', e => { if ((CT.ouvert && CT.sale && !CT.lecture) || (REG && REG.sale)) { e.preventDefault(); e.returnValue = ''; } });
  /* Focus clavier gardé dans l'éditeur : Tab sur le dernier élément revient au premier, Maj+Tab l'inverse. */
  function pieger(e, boite) {
    if (!boite) return;
    const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const els = $$(sel, boite).filter(x => !x.closest('[inert],fieldset[disabled],[hidden]') && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    if (!els.length) { e.preventDefault(); return; }
    const premier = els[0], dernier = els[els.length - 1], ici = document.activeElement;
    if (!boite.contains(ici)) { e.preventDefault(); (e.shiftKey ? dernier : premier).focus(); return; }
    if (e.shiftKey && ici === premier) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && ici === dernier) { e.preventDefault(); premier.focus(); }
  }

  /* Accès pour les tests et d'autres modules (lecture, calcul, ouverture). */
  window.Contrats = {
    empreinte, texteSigne, remplir, variables: VARS.slice(), prochainNumero, statuts: STATUTS.slice(),
    modeles: () => reglages().modeles.map(m => ({ ...m })),
    reglages, blocsTexte, valider: validerTout,
    liste: id => { const c = contact(id); return c ? contratsDe(c).map(x => ({ ...x })) : []; },
    /* Lien du brouillon de message : aucun envoi, c'est l'application du téléphone qui l'ouvre. */
    lienMessage: (id, contratId) => { const c = contact(id); if (!c) return ''; const ct = contratsDe(c).find(x => x.id === contratId); return ct ? lienMessage(c, ct) : ''; },
    creer: (id, modeleId) => { const c = contact(id); if (!c || lectureSeule()) return false; const m = reglages().modeles.find(x => x.id === modeleId) || reglages().modeles[0]; ouvrir(c, nouveauForm(c, m), false); return true; },
    ouvrir: (id, contratId) => { const c = contact(id); if (!c) return false; const ct = contratsDe(c).find(x => x.id === contratId); if (!ct) return false; ouvrir(c, formDepuis(ct, c), ct.statut === 'signe'); return true; },
    fermer
  };
})();
