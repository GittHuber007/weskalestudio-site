/* CRM Weskale · module « Boîte » (boite.js, chargé après app.js).
   Une page : qui attend une réponse, et pour chaque contact un fil unique qui rassemble tout
   ce que le CRM sait déjà de lui (messages notés, appels, rendez-vous, changements d'étape,
   devis et factures, tâches faites, lignes de journal). Rien n'est reçu ni envoyé ici : on
   rassemble, on marque, et on prépare un brouillon que Mehdi envoie lui-même.

   Globales d'app.js utilisées : D, esc, uid, sauver, journal, route, toast, contact, fmtDate,
   nomContact, nomEtape, nomIssue, numeroWhatsApp, remplirModele, estDesinscrit, enMs, CRM.

   Écrit seulement : D.reglages.boite = { tri, filtreDefaut, reponsesRapides: [{id, nom, texte}] },
   c.boiteLu (horodatage de lecture), c.aRepondre (booléen), et une ligne de journal par
   brouillon préparé (via journal(), comme les messages types d'app.js).
   Tout le reste (D.evenements, D.appels, D.taches, c.rdv, c.documents, c.contrats) est lu seulement. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const JOUR = 864e5;
  const PAS = 40;                       /* lignes affichées par palier */
  const SEUIL = 3 * JOUR;               /* « sans réponse depuis plus de 3 jours » */
  const MAX_REPONSES = 30;
  const MAX_NOM = 60;
  const MAX_TEXTE = 1200;

  const FILTRES = [['tout', 'Tout'], ['repondre', 'À répondre'], ['non-lus', 'Non lus'], ['sans-reponse', 'Sans réponse +3 j']];
  const TRIS = [['recent', 'Dernier échange en premier'], ['ancien', 'Le plus ancien en premier']];
  const GENRES = { message: 'Message', appel: 'Appel', rdv: 'Rendez-vous', etape: 'Étape', document: 'Document', tache: 'Tâche faite', journal: 'Journal' };

  /* Réponses rapides livrées par défaut : mêmes variables que la fiche, aucun prix, aucun envoi. */
  const REPONSES_DEFAUT = [
    { nom: 'Accusé de réception', texte: 'Bonjour {{client}}, merci pour votre message. Je regarde cela et je reviens vers vous aujourd’hui.\n\n{{prestataire}}' },
    { nom: 'Proposer un rendez-vous', texte: 'Bonjour {{client}}, pour en parler tranquillement, un appel de 15 minutes cette semaine vous irait-il ? Dites-moi vos créneaux, je m’adapte.\n\n{{prestataire}}' },
    { nom: 'Relancer le devis', texte: 'Bonjour {{client}}, je reviens vers vous au sujet du devis envoyé. Avez-vous eu le temps de le regarder ? Je reste disponible pour toute question.\n\n{{prestataire}}' },
    { nom: 'Demander une précision', texte: 'Bonjour {{client}}, pour vous répondre précisément il me manque une information :\n— \n\nMerci d’avance.\n\n{{prestataire}}' }
  ];

  /* État d'affichage (jamais enregistré). */
  const B = { filtre: null, ouvert: null, limite: PAS, brouillon: '', reponse: '', panneau: false };

  /* ---------- réglages du module, validés à chaque lecture ---------- */
  const propre = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
  function reg() {
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    let b = D.reglages.boite;
    if (!b || typeof b !== 'object' || Array.isArray(b)) b = D.reglages.boite = {};
    if (!TRIS.some(t => t[0] === b.tri)) b.tri = 'recent';
    if (!FILTRES.some(f => f[0] === b.filtreDefaut)) b.filtreDefaut = 'tout';
    if (b.reponsesRapides === undefined) b.reponsesRapides = REPONSES_DEFAUT.map(r => ({ id: uid(), nom: r.nom, texte: r.texte }));
    b.reponsesRapides = Array.isArray(b.reponsesRapides)
      ? b.reponsesRapides.filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, MAX_REPONSES)
        .map(r => ({ id: /^[\w-]{1,64}$/.test(String(r.id || '')) ? String(r.id) : uid(), nom: propre(r.nom, MAX_NOM).trim() || 'Réponse', texte: propre(r.texte, MAX_TEXTE) }))
        .filter(r => r.texte.trim())
      : [];
    return b;
  }
  const reponses = () => reg().reponsesRapides;

  /* ---------- index : les événements rangés par contact, une seule fois ---------- */
  let IDX = { sig: null, parContact: null, dernier: null, total: 0, ms: 0 };
  /* Signature exacte et bon marché : un changement de taille ou de rendez-vous reconstruit l'index. */
  function signature() {
    let nd = 0, nc = 0, nr = 0;
    const cs = D.contacts || [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (Array.isArray(c.documents)) nd += c.documents.length;
      if (Array.isArray(c.contrats)) nc += c.contrats.length;
      if (c.rdv && c.rdv.quand) nr++;
    }
    return cs.length + '|' + (D.evenements || []).length + '|' + (D.appels || []).length + '|' + (D.taches || []).length + '|' + nd + '|' + nc + '|' + nr + '|' + (D.desinscrits || []).length;
  }
  const CANAUX = [[/whatsapp/i, 'WhatsApp'], [/instagram/i, 'Instagram'], [/e-?mail|courriel|mailto/i, 'E-mail'], [/\bsms\b/i, 'SMS'], [/linkedin/i, 'LinkedIn'], [/t[ée]l[ée]phone|appel/i, 'Téléphone']];
  function canalTexte(t) { for (let i = 0; i < CANAUX.length; i++) if (CANAUX[i][0].test(t)) return CANAUX[i][1]; return 'Message'; }
  /* Un message « préparé » a été écrit par nous ; tout autre message noté vient du contact. */
  const SORTANT = /»\s*pr[ée]par[ée]e?\s*\(|^Message pr[ée]par[ée]/i;
  const nb = x => (typeof x === 'number' && Number.isFinite(x)) ? x : 0;

  function construire() {
    const t0 = performance.now();
    const parContact = new Map(), dernier = new Map();
    const vus = new Set();                                 /* appels déjà posés, pour ne pas les compter deux fois */
    let total = 0;
    const pousser = (id, e) => {
      if (!id) return;
      let l = parContact.get(id);
      if (!l) parContact.set(id, l = []);
      l.push(e); total++;
      const d = dernier.get(id);
      if (!d || e.q > d.q) dernier.set(id, e);
    };
    const cs = D.contacts || [];
    const ids = new Set();
    for (let i = 0; i < cs.length; i++) ids.add(cs[i].id);

    const ap = Array.isArray(D.appels) ? D.appels : [];
    for (let i = 0; i < ap.length; i++) {
      const a = ap[i]; if (!a || !ids.has(a.contact)) continue;
      const q = nb(a.quand); if (!q) continue;
      vus.add(a.contact + '|' + Math.round(q / 6e4));
      const issue = typeof nomIssue === 'function' ? nomIssue(a.issue) : String(a.issue || '');
      pousser(a.contact, { q, genre: 'appel', canal: 'Téléphone', sens: a.sens === 'entrant' ? 'entrant' : 'sortant',
        titre: 'Appel ' + (a.sens === 'entrant' ? 'entrant' : 'sortant') + ' · ' + issue + (nb(a.duree) ? ' · ' + nb(a.duree) + ' min' : ''), texte: String(a.note || '') });
    }

    const ev = Array.isArray(D.evenements) ? D.evenements : [];
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i]; if (!e || !ids.has(e.contact)) continue;
      const q = nb(e.quand); if (!q) continue;
      const txt = String(e.texte || '');
      if (e.type === 'appel') {
        if (vus.has(e.contact + '|' + Math.round(q / 6e4))) continue;      /* déjà dans D.appels */
        pousser(e.contact, { q, genre: 'appel', canal: 'Téléphone', sens: '', titre: 'Appel noté', texte: txt });
      } else if (e.type === 'message') {
        const sortant = SORTANT.test(txt);
        pousser(e.contact, { q, genre: 'message', canal: canalTexte(txt), sens: sortant ? 'sortant' : 'entrant',
          titre: sortant ? 'Message préparé' : 'Message reçu', texte: txt });
      } else if (e.type === 'etape') {
        pousser(e.contact, { q, genre: 'etape', canal: 'CRM', sens: '', titre: 'Changement d’étape', texte: txt });
      } else {
        pousser(e.contact, { q, genre: 'journal', canal: 'CRM', sens: '', titre: e.auto ? 'Journal (automatique)' : 'Journal', texte: txt });
      }
    }

    const ta = Array.isArray(D.taches) ? D.taches : [];
    for (let i = 0; i < ta.length; i++) {
      const t = ta[i]; if (!t || t.fait !== true || !ids.has(t.contact)) continue;
      const q = nb(t.faitLe) || nb(t.echeance) || nb(t.cree); if (!q) continue;
      pousser(t.contact, { q, genre: 'tache', canal: 'CRM', sens: '', titre: 'Tâche faite', texte: String(t.titre || '') });
    }

    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (Array.isArray(c.documents)) for (let k = 0; k < c.documents.length; k++) {
        const d = c.documents[k]; if (!d || typeof d !== 'object') continue;
        const q = (typeof enMs === 'function' && d.date ? nb(enMs(d.date)) : 0) || nb(d.cree); if (!q) continue;
        pousser(c.id, { q, genre: 'document', canal: 'Document', sens: 'sortant',
          titre: (d.type === 'facture' ? 'Facture' : 'Devis') + (d.numero ? ' n° ' + d.numero : ''), texte: String(d.statut || '') });
      }
      if (Array.isArray(c.contrats)) for (let k = 0; k < c.contrats.length; k++) {
        const x = c.contrats[k]; if (!x || typeof x !== 'object') continue;
        /* Les contrats d'un autre module : numéro sous « numero » ou « num », date sous « date », « cree », « signe » ou « envoye ». */
        const q = (typeof enMs === 'function' && x.date ? nb(enMs(x.date)) : 0) || nb(x.cree) || nb(x.signe) || nb(x.envoye); if (!q) continue;
        const num = x.numero || x.num;
        pousser(c.id, { q, genre: 'document', canal: 'Document', sens: 'sortant', titre: 'Contrat' + (num ? ' n° ' + num : ''), texte: [x.titre, x.statut].filter(Boolean).join(' · ') });
      }
      if (c.rdv && c.rdv.quand) {
        const q = new Date(c.rdv.quand).getTime();
        if (Number.isFinite(q)) pousser(c.id, { q, genre: 'rdv', canal: 'Rendez-vous', sens: '',
          titre: 'Rendez-vous ' + (q > Date.now() ? 'à venir' : 'passé'), texte: [c.rdv.lieu, c.rdv.objet].filter(Boolean).join(' · ') });
      }
    }
    /* Exclusion calculée une seule fois : estDesinscrit() normalise les clés du contact, trop cher à chaque rendu. */
    const exclus = new Set();
    for (let i = 0; i < cs.length; i++) { const c = cs[i]; if (c.desinscrit === true || (typeof estDesinscrit === 'function' && estDesinscrit(c))) exclus.add(c.id); }
    IDX = { sig: signature(), parContact, dernier, exclus, total, ms: performance.now() - t0 };
    return IDX;
  }
  function index() { return IDX.sig === signature() ? IDX : construire(); }

  /* ---------- liste ---------- */
  const desinscrit = c => index().exclus.has(c.id);
  const nonLu = (c, q) => nb(c.boiteLu) < q;
  const COLL = new Intl.Collator('fr');
  /* Un seul parcours des contacts ; le tri n'a lieu que pour la liste affichée. */
  function selection(filtre, trier) {
    const ix = index(), n = Date.now(), out = [];
    const cs = D.contacts || [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      const d = ix.dernier.get(c.id); if (!d) continue;
      if (ix.exclus.has(c.id)) continue;
      if (filtre === 'repondre' && c.aRepondre !== true) continue;
      if (filtre === 'non-lus' && !nonLu(c, d.q)) continue;
      if (filtre === 'sans-reponse' && !(n - d.q > SEUIL)) continue;
      out.push({ c, d, q: d.q });
    }
    if (trier) {
      const sens = reg().tri === 'ancien' ? -1 : 1;
      out.forEach(x => { x.nom = String(nomContact(x.c)); });
      out.sort((a, b) => sens * (b.q - a.q) || COLL.compare(a.nom, b.nom));
    }
    return out;
  }
  const lignes = f => selection(f, true);
  const compte = f => selection(f, false).length;
  function entrees(id) { return (index().parContact.get(id) || []).slice().sort((a, b) => b.q - a.q); }

  /* ---------- dates ---------- */
  const minuit = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function quandCourt(t) {
    if (!Number.isFinite(t)) return '';
    const d = new Date(t), j = minuit(Date.now());
    if (t >= j + JOUR) return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    if (t >= j) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (t >= j - JOUR) return 'hier';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  }
  function jourLong(t) {
    const j = minuit(Date.now()), m = minuit(t);
    if (m === j) return 'Aujourd’hui';
    if (m === j - JOUR) return 'Hier';
    if (m === j + JOUR) return 'Demain';
    return new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  }
  const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  /* ---------- brouillons ---------- */
  function nomPrestataire() {
    const r = D.reglages || {};
    const e = (r.emetteur && typeof r.emetteur === 'object' && r.emetteur.nom) || '';
    const i = (r.identite && typeof r.identite === 'object' && r.identite.entreprise) || '';
    /* Aucun nom par défaut : le CRM d'un client ne signe JAMAIS du nom d'un autre.
       Tant que le client n'a pas rempli son nom dans Réglages, le brouillon le lui dit en clair. */
    return String(e || i).trim();
  }
  function nomClient(c) {
    const p = String(c.nom || '').trim().split(/\s+/)[0];
    return p || String(c.entreprise || '').trim() || nomContact(c);
  }
  const LIBELLES = { client: 'nom du client', prestataire: 'ton nom ou ton entreprise, dans Réglages' };
  function remplir(t, c) {
    const v = { client: nomClient(c), prestataire: nomPrestataire() };
    return String(t).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v && String(v[k]).trim()) ? v[k] : '[à compléter : ' + (LIBELLES[k] || k) + ']');
  }

  /* ---------- vue ---------- */
  const resume = d => {
    const t = (d.titre || '') + (d.texte ? ' — ' + d.texte : '');
    return t.length > 150 ? t.slice(0, 150) + '…' : t;
  };
  function htmlListe(l) {
    const vus = l.slice(0, B.limite);
    const html = vus.map(x => {
      const c = x.c, d = x.d, nl = nonLu(c, d.q);
      return '<button type="button" class="bo-ligne' + (B.ouvert === c.id ? ' bo-ligne--on' : '') + (nl ? ' bo-ligne--nonlu' : '') + '" data-bo-ouvrir="' + esc(c.id) + '">'
        + '<span class="bo-ligne__h"><b>' + esc(nomContact(c)) + '</b><span class="bo-ligne__q mono">' + esc(quandCourt(d.q)) + '</span></span>'
        + '<span class="bo-ligne__d">' + esc(resume(d)) + '</span>'
        + '<span class="bo-ligne__t">' + (c.aRepondre === true ? '<span class="tag bo-tag--rep">À répondre</span>' : '')
        + (nl ? '<span class="tag tag--lime">Non lu</span>' : '')
        + '<span class="tag">' + esc(d.canal) + '</span><span class="tag tag--etape">' + nomEtape(c.etape) + '</span></span></button>';
    }).join('');
    const reste = l.length - vus.length;
    return '<div class="bo-liste">' + (html || '<p class="vide">Aucun contact dans ce filtre.</p>')
      + (reste > 0 ? '<button type="button" class="btn btn--petit bo-plus" data-bo-plus>Afficher ' + Math.min(reste, PAS) + ' de plus (' + reste + ' restants)</button>' : '') + '</div>';
  }
  function htmlFil(c) {
    if (!c) return '<div class="bo-fil bo-fil--vide"><p class="vide">Choisis un contact dans la liste pour voir tout son historique au même endroit.</p></div>';
    const l = entrees(c.id), nl = l.length && nonLu(c, l[0].q);
    const wa = typeof numeroWhatsApp === 'function' ? numeroWhatsApp(c) : '';
    let jour = '', corps = '';
    for (let i = 0; i < l.length; i++) {
      const e = l[i], j = jourLong(e.q);
      if (j !== jour) { jour = j; corps += '<div class="bo-jour mono">' + esc(j) + '</div>'; }
      corps += '<div class="bo-entree bo-entree--' + e.genre + (e.sens ? ' bo-entree--' + e.sens : '') + '">'
        + '<span class="bo-entree__q mono">' + esc(heure(e.q)) + '</span>'
        + '<span class="bo-entree__c"><span class="tag bo-genre">' + esc(GENRES[e.genre] || e.genre) + '</span>'
        + '<b>' + esc(e.titre) + '</b>' + (e.sens ? '<span class="mono bo-sens">' + (e.sens === 'entrant' ? '↙ reçu' : '↗ envoyé') + '</span>' : '')
        + '<span class="mono bo-canal">' + esc(e.canal) + '</span>'
        + (e.texte ? '<span class="bo-entree__t">' + esc(e.texte) + '</span>' : '') + '</span></div>';
    }
    const rr = reponses();
    return '<div class="bo-fil">'
      + '<div class="bo-fil__tete"><div><h2>' + esc(nomContact(c)) + '</h2>'
      + '<p class="mono">' + l.length + ' entrée' + (l.length > 1 ? 's' : '') + ' · ' + (l.length ? 'dernier échange ' + esc(quandCourt(l[0].q)) : 'aucun échange') + ' · ' + nomEtape(c.etape) + '</p></div>'
      + '<div class="actions"><a class="btn btn--petit" href="#/contact/' + esc(c.id) + '">Ouvrir la fiche</a>'
      + '<button type="button" class="btn btn--petit' + (nl ? ' btn--lime' : '') + '" data-bo-lu="' + esc(c.id) + '"' + (nl ? '' : ' disabled') + '>' + (nl ? 'Marquer lu' : 'Lu') + '</button>'
      + '<button type="button" class="btn btn--petit' + (c.aRepondre === true ? ' bo-actif' : '') + '" data-bo-repondre="' + esc(c.id) + '">' + (c.aRepondre === true ? 'Retirer « à répondre »' : 'À répondre') + '</button>'
      + '<button type="button" class="btn btn--petit" data-bo-panneau>' + (B.panneau ? 'Fermer la réponse' : 'Réponse rapide') + '</button></div></div>'
      + (B.panneau ? '<div class="bo-rep">'
        + '<div class="bo-rep__chips">' + (rr.length ? rr.map(r => '<button type="button" class="btn btn--petit' + (B.reponse === r.id ? ' btn--lime' : '') + '" data-bo-rr="' + esc(r.id) + '">' + esc(r.nom) + '</button>').join('') : '<span class="vide">Aucune réponse rapide enregistrée.</span>')
        + '<a class="btn btn--petit" href="#/reglages">Gérer</a></div>'
        + '<textarea class="champ bo-rep__texte" data-bo-brouillon rows="6" maxlength="' + MAX_TEXTE + '" placeholder="Choisis une réponse rapide, ou écris ici.">' + esc(B.brouillon) + '</textarea>'
        + '<div class="actions bo-rep__actions"><button type="button" class="btn btn--petit" data-bo-copier="' + esc(c.id) + '">Copier le texte</button>'
        + (wa ? '<a class="btn btn--petit" data-bo-wa="' + esc(c.id) + '" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener noreferrer">Brouillon WhatsApp</a>' : '')
        + (c.email ? '<a class="btn btn--petit btn--lime" data-bo-mail="' + esc(c.id) + '" href="mailto:' + esc(c.email) + '">Brouillon e-mail</a>' : '') + '</div>'
        + '<p class="vide bo-rep__note">Rien n’est envoyé automatiquement : WhatsApp et l’e-mail s’ouvrent avec le texte, c’est toi qui envoies. Chaque brouillon préparé laisse une ligne dans le journal.</p>'
        + '</div>' : '')
      + '<div class="bo-entrees">' + (corps || '<p class="vide">Aucun échange enregistré pour ce contact.</p>') + '</div></div>';
  }
  function htmlPage() {
    const b = reg();
    if (B.filtre === null) B.filtre = b.filtreDefaut;
    if (index().total === 0) {
      return '<div class="bo-page"><div class="tete"><div><h1>Boîte</h1><p>Qui attend une réponse, et tout l’historique d’un contact au même endroit.</p></div></div>'
        + '<section class="bloc bo-vide"><h2>Rien à afficher pour l’instant</h2>'
        + '<p class="vide">Cet espace n’a encore aucun échange : ni message noté, ni appel, ni rendez-vous, ni devis, ni tâche faite. La Boîte se remplit toute seule dès que tu notes un appel, prépares un message ou déplaces un contact dans le pipeline.</p>'
        + '<div class="actions"><a class="btn btn--lime" href="#/contacts">Voir les contacts</a><a class="btn" href="#/appels">Noter un appel</a></div></section></div>';
    }
    const l = lignes(B.filtre);
    const c = B.ouvert ? contact(B.ouvert) : null;
    return '<div class="bo-page"><div class="tete"><div><h1>Boîte</h1><p>Qui attend une réponse, et tout l’historique d’un contact au même endroit. Les contacts désinscrits sont exclus.</p></div>'
      + '<div class="actions"><label class="bo-tri"><span class="mono">Tri</span><select class="champ" data-bo-tri>'
      + TRIS.map(([k, n]) => '<option value="' + k + '"' + (b.tri === k ? ' selected' : '') + '>' + n + '</option>').join('')
      + '</select></label></div></div>'
      + '<div class="bo-filtres">' + FILTRES.map(([k, n]) => '<button type="button" class="bo-filtre' + (B.filtre === k ? ' bo-filtre--on' : '') + '" data-bo-filtre="' + k + '"><span class="mono">' + n + '</span><b>' + compte(k) + '</b></button>').join('') + '</div>'
      + '<div class="bo-grille">' + htmlListe(l) + htmlFil(c && !desinscrit(c) ? c : null) + '</div></div>';
  }

  /* ---------- rendu ---------- */
  const monHash = () => /^#\/?boite(\/|$)/.test(location.hash);
  const idHash = () => { const m = /^#\/?boite\/([\w-]{1,64})/.exec(location.hash); return m ? m[1] : null; };
  let mesureRendu = 0, marque = null;
  function rendre() {
    const vue = $('#vue'); if (!vue) return;
    const t0 = performance.now();
    vue.innerHTML = htmlPage();
    mesureRendu = performance.now() - t0;
    marque = location.hash;
    /* app.js a retiré la classe active de tous les liens (la vue « boite » lui est inconnue) : on la remet. */
    document.querySelectorAll('.nav__liens a').forEach(a => {
      const on = a.dataset.r === 'boite';
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    majPastilleBoite();
  }
  function rafraichir() { if (monHash()) rendre(); }
  function majPastilleBoite() {
    const p = $('.bo-pastille'); if (!p) return;
    const n = index().total ? compte('repondre') : 0;
    p.textContent = n || '';
  }

  /* ---------- navigation ---------- */
  function navigation() {
    if ($('.nav__liens a[data-r="boite"]')) return;
    const panneau = $('.nav__plus-panneau'), avant = panneau && panneau.querySelector('a[data-r="prospection"]');
    const html = '<a href="#boite" data-r="boite"><i aria-hidden="true"><svg class="ico" viewBox="0 0 24 24" focusable="false">'
      + '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
      + '</svg></i><span>Boîte</span><b class="pastille bo-pastille"></b></a>';
    if (avant) avant.insertAdjacentHTML('beforebegin', html);
    else if (panneau) panneau.insertAdjacentHTML('afterbegin', html);
  }

  /* ---------- actions ---------- */
  function ouvrir(id) {
    const c = contact(id); if (!c) return;
    B.ouvert = id; B.panneau = false; B.reponse = ''; B.brouillon = '';
    if (location.hash !== '#boite/' + id) { location.hash = '#boite/' + id; return; }   /* le hashchange rendra */
    rendre();
  }
  function marquerLu(id) {
    const c = contact(id); if (!c) return;
    const l = entrees(id);
    c.boiteLu = Math.max(Date.now(), l.length ? l[0].q : 0);
    sauver(); rendre(); toast('Marqué lu');
  }
  function basculerRepondre(id) {
    const c = contact(id); if (!c) return;
    c.aRepondre = c.aRepondre === true ? false : true;
    sauver(); rendre(); toast(c.aRepondre ? 'Marqué « à répondre »' : '« À répondre » retiré');
  }
  function choisirReponse(id, rid) {
    const c = contact(id), r = reponses().find(x => x.id === rid); if (!c || !r) return;
    B.reponse = rid; B.brouillon = remplir(r.texte, c);
    const t = $('[data-bo-brouillon]');
    if (t) { t.value = B.brouillon; majLiens(c); $$('[data-bo-rr]').forEach(b => b.classList.toggle('btn--lime', b.dataset.boRr === rid)); }
    else rendre();
  }
  function majLiens(c) {
    const txt = B.brouillon;
    const wa = $('[data-bo-wa]');
    if (wa && typeof numeroWhatsApp === 'function') wa.href = 'https://wa.me/' + numeroWhatsApp(c) + (txt ? '?text=' + encodeURIComponent(txt) : '');
    const ml = $('[data-bo-mail]');
    if (ml && c.email) {
      const r = reponses().find(x => x.id === B.reponse);
      ml.href = 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(r ? r.nom : 'Votre message') + '&body=' + encodeURIComponent(txt);
    }
  }
  /* Un brouillon préparé laisse une ligne de journal, comme les messages types d'app.js. Aucun envoi. */
  function noter(id, canal) {
    const c = contact(id); if (!c) return;
    const r = reponses().find(x => x.id === B.reponse);
    journal(c.id, 'message', 'Réponse rapide « ' + (r ? r.nom : 'texte libre') + ' » préparée (' + canal + ')');
    sauver();
    toast('Brouillon ' + canal + ' préparé · rien n’a été envoyé');
    rendre();
  }

  /* ---------- réglages : réponses rapides ---------- */
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.bo-reg', vue)) return;
    const b = reg();
    const bloc = (r, i) => '<div class="bo-reg__item" data-bo-item="' + i + '">'
      + '<div class="bo-reg__ligne"><input class="champ" data-bo-nom="' + i + '" maxlength="' + MAX_NOM + '" value="' + esc(r.nom) + '" placeholder="Nom de la réponse">'
      + '<button type="button" class="btn btn--petit btn--danger" data-bo-suppr="' + i + '">Retirer</button></div>'
      + '<textarea class="champ" data-bo-texte="' + i + '" rows="4" maxlength="' + MAX_TEXTE + '" placeholder="Texte de la réponse">' + esc(r.texte) + '</textarea></div>';
    const html = '<section class="bloc bo-reg" id="boite-reponses"><h2>Boîte : réponses rapides</h2>'
      + '<p class="vide bo-reg__intro">Textes courts proposés dans le fil d’un contact. Variables : <code>{{client}}</code> et <code>{{prestataire}}</code>. Rien n’est envoyé automatiquement : un clic ouvre le brouillon WhatsApp ou e-mail, c’est toi qui envoies.</p>'
      + '<div class="bo-reg__grille"><label class="bo-reg__champ"><span class="mono">Tri par défaut</span><select class="champ" data-bo-reg-tri>'
      + TRIS.map(([k, n]) => '<option value="' + k + '"' + (b.tri === k ? ' selected' : '') + '>' + n + '</option>').join('')
      + '</select></label><label class="bo-reg__champ"><span class="mono">Filtre à l’ouverture</span><select class="champ" data-bo-reg-filtre>'
      + FILTRES.map(([k, n]) => '<option value="' + k + '"' + (b.filtreDefaut === k ? ' selected' : '') + '>' + n + '</option>').join('')
      + '</select></label></div>'
      + '<div class="bo-reg__liste">' + (b.reponsesRapides.map(bloc).join('') || '<p class="vide">Aucune réponse rapide.</p>') + '</div>'
      + '<div class="actions bo-reg__actions"><button type="button" class="btn btn--petit" data-bo-ajout>Ajouter une réponse</button>'
      + '<button type="button" class="btn btn--lime" data-bo-reg-ok>Enregistrer</button></div></section>';
    const g = $('.grille2', vue);
    if (g) g.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
  }
  function lireReglages() {
    const s = $('.bo-reg'); if (!s) return null;
    const out = [];
    $$('[data-bo-item]', s).forEach(d => {
      const i = d.dataset.boItem, n = $('[data-bo-nom="' + i + '"]', d), t = $('[data-bo-texte="' + i + '"]', d);
      if (!t || !t.value.trim()) return;
      out.push({ id: uid(), nom: (n ? n.value : '').trim().slice(0, MAX_NOM) || 'Réponse', texte: t.value.slice(0, MAX_TEXTE) });
    });
    return { tri: ($('[data-bo-reg-tri]', s) || {}).value, filtreDefaut: ($('[data-bo-reg-filtre]', s) || {}).value, reponsesRapides: out.slice(0, MAX_REPONSES) };
  }

  /* ---------- écouteurs (un seul délégué, aucun onclick dans le HTML) ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-bo-ouvrir],[data-bo-filtre],[data-bo-plus],[data-bo-lu],[data-bo-repondre],[data-bo-panneau],[data-bo-rr],[data-bo-copier],[data-bo-wa],[data-bo-mail],[data-bo-suppr],[data-bo-ajout],[data-bo-reg-ok]');
    if (!t) return;
    const d = t.dataset;
    if (d.boOuvrir) { e.preventDefault(); ouvrir(d.boOuvrir); }
    else if (d.boFiltre) { B.filtre = d.boFiltre; B.limite = PAS; rendre(); }
    else if (d.boPlus !== undefined) { B.limite += PAS; rendre(); }
    else if (d.boLu) marquerLu(d.boLu);
    else if (d.boRepondre) basculerRepondre(d.boRepondre);
    else if (d.boPanneau !== undefined) { B.panneau = !B.panneau; rendre(); }
    else if (d.boRr) choisirReponse(B.ouvert, d.boRr);
    else if (d.boCopier) {
      const txt = B.brouillon;
      if (!txt.trim()) { toast('Le brouillon est vide'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(() => {});
      noter(d.boCopier, 'copie');
    } else if (d.boWa) noter(d.boWa, 'WhatsApp');
    else if (d.boMail) noter(d.boMail, 'e-mail');
    else if (d.boSuppr !== undefined) { const it = t.closest('[data-bo-item]'); if (it) it.remove(); }
    else if (d.boAjout !== undefined) {
      const l = $('.bo-reg__liste'); if (!l) return;
      const i = 'n' + uid().slice(0, 8);
      if ($('p.vide', l)) l.innerHTML = '';
      l.insertAdjacentHTML('beforeend', '<div class="bo-reg__item" data-bo-item="' + i + '">'
        + '<div class="bo-reg__ligne"><input class="champ" data-bo-nom="' + i + '" maxlength="' + MAX_NOM + '" value="" placeholder="Nom de la réponse">'
        + '<button type="button" class="btn btn--petit btn--danger" data-bo-suppr="' + i + '">Retirer</button></div>'
        + '<textarea class="champ" data-bo-texte="' + i + '" rows="4" maxlength="' + MAX_TEXTE + '" placeholder="Texte de la réponse"></textarea></div>');
      const n = $('[data-bo-nom="' + i + '"]'); if (n) n.focus();
    } else if (d.boRegOk !== undefined) {
      const v = lireReglages(); if (!v) return;
      const b = reg();
      if (TRIS.some(x => x[0] === v.tri)) b.tri = v.tri;
      if (FILTRES.some(x => x[0] === v.filtreDefaut)) b.filtreDefaut = v.filtreDefaut;
      b.reponsesRapides = v.reponsesRapides;
      reg(); sauver(); toast(b.reponsesRapides.length + ' réponse' + (b.reponsesRapides.length > 1 ? 's' : '') + ' rapide' + (b.reponsesRapides.length > 1 ? 's' : '') + ' enregistrée' + (b.reponsesRapides.length > 1 ? 's' : '')); route();
    }
  });
  document.addEventListener('input', e => {
    if (e.target.dataset && e.target.dataset.boBrouillon !== undefined) {
      B.brouillon = e.target.value;
      const c = B.ouvert ? contact(B.ouvert) : null; if (c) majLiens(c);
    }
  });
  document.addEventListener('change', e => {
    if (e.target.dataset && e.target.dataset.boTri !== undefined) { reg().tri = e.target.value; reg(); sauver(); rendre(); }
  });

  /* ---------- branchements ---------- */
  navigation();
  CRM.on('chargement', () => { reg(); IDX.sig = null; });
  /* Rendu après app.js : notre vue remplace la sienne dans #vue, jamais en plus. */
  CRM.on('rendu', ({ vue }) => {
    if (monHash()) { const i = idHash(); if (i && i !== B.ouvert) { B.ouvert = i; B.panneau = false; B.brouillon = ''; B.reponse = ''; } rendre(); }
    else { marque = null; if (vue === 'reglages') injecterReglages(); majPastilleBoite(); }
  });
  /* Filet : si route() n'a pas rendu (vue inconnue de l'app), on rend nous-mêmes au changement de hash. */
  window.addEventListener('hashchange', () => {
    if (!monHash() || marque === location.hash) return;
    const i = idHash();
    if (i !== B.ouvert) { B.ouvert = i; B.panneau = false; B.brouillon = ''; B.reponse = ''; }
    rendre();
  });
  /* Ouverture directe sur #boite : si les données sont déjà là, on rend sans attendre route(). */
  if (monHash() && typeof D !== 'undefined' && D && Array.isArray(D.contacts)) { B.ouvert = idHash(); rendre(); }

  /* Accès pour les tests : lecture, index et mesure. */
  window.Boite = {
    index, entrees, lignes, compte, reglages: reg, remplir, rendre: rafraichir,
    etat: () => ({ filtre: B.filtre, ouvert: B.ouvert, limite: B.limite, panneau: B.panneau, brouillon: B.brouillon }),
    mesurer() {
      IDX.sig = null;
      const t0 = performance.now(); const ix = construire(); const msIndex = performance.now() - t0;
      const t1 = performance.now(); rendre(); const msRendu = performance.now() - t1;
      return { msIndex: Math.round(msIndex * 100) / 100, msRendu: Math.round(msRendu * 100) / 100,
        msTotal: Math.round((msIndex + msRendu) * 100) / 100, msRenduInterne: Math.round(mesureRendu * 100) / 100,
        contacts: (D.contacts || []).length, evenements: (D.evenements || []).length, entrees: ix.total, lignes: lignes(B.filtre).length };
    }
  };
})();
