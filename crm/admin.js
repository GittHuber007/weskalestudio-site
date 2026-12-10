/* Tableau de bord administrateur du CRM Weskale (demande de Mehdi du 10/12/2026).
   Lecture seule. Les droits sont vérifiés côté base (crm_est_admin) : cette page n'affiche rien
   à un compte qui n'est pas propriétaire. Toute ouverture du contenu d'un espace est notée
   dans crm_admin_journal. Aucun innerHTML avec des données : tout passe par textContent. */
(function () {
  'use strict';
  var SB_URL = 'https://qlwubgdhimtvtelkxgzc.supabase.co';
  var SB_CLE = 'sb_publishable_sDyyhsyX6_mDB63UExJtrQ_g5vjWWyl';
  var main = document.getElementById('ad-main');
  var JOUR = 864e5;

  function h(tag, attrs) {
    var el = document.createElement(tag), i, k;
    if (attrs) for (k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k === 'on') { for (var ev in attrs.on) el.addEventListener(ev, attrs.on[ev]); }
      else if (k === 'text') el.textContent = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) ajouter(el, arguments[i]);
    return el;
  }
  function ajouter(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { ajouter(el, x); }); return; }
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function message(txt) { vider(main); main.appendChild(h('p', { class: 'ad-sourd', text: txt })); }

  function dateCourte(v) {
    if (v == null || v === '') return '—';
    var d = typeof v === 'number' ? new Date(v) : new Date(String(v));
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' ' +
      d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function ilYa(v) {
    if (!v) return null;
    var t = new Date(v).getTime();
    return isNaN(t) ? null : Math.floor((Date.now() - t) / JOUR);
  }
  function ko(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' Mo' : Math.round(n / 1024) + ' Ko'; }
  function nb(n) { return Number(n || 0).toLocaleString('fr-FR'); }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') { message('Connexion à la base impossible (bibliothèque non chargée).'); return; }
  var sb = window.supabase.createClient(SB_URL, SB_CLE, { auth: { persistSession: true, storageKey: 'wkcrm-auth', detectSessionInUrl: false } });

  /* v2 : la base fait la recherche, le tri et le découpage en pages (50 comptes) : rapide même avec 10 000 comptes. */
  var PAR_PAGE = 50;
  var etat = { comptes: [], totaux: null, total: 0, page: 0, tri: 'derniere_connexion', sens: -1, filtre: '', sel: null, espace: null, onglet: 'contacts', recherche: '' };
  var TRIABLES = { email: 1, entreprise: 1, formule: 1, inscrit: 1, derniere_connexion: 1, derniere_modif: 1, activite: 1, contacts: 1, taches: 1, appels: 1, documents: 1, contrats: 1, automatisations_actives: 1, octets: 1 };

  function rpc(nom, args) {
    return sb.rpc(nom, args || {}).then(function (r) { if (r.error) throw r.error; return r.data; });
  }

  /* ---------- alertes par compte ---------- */
  function alertes(c) {
    var a = [];
    if (!c.id) a.push(['Compte jamais créé', 'ad-danger']);
    else if (!c.confirme) a.push(['E-mail non confirmé', 'ad-danger']);
    var dc = ilYa(c.derniere_connexion);
    if (c.id && dc == null) a.push(['Jamais connecté', 'ad-danger']);
    else if (dc != null && dc >= 14) a.push(['Absent depuis ' + dc + ' j', 'ad-danger']);
    else if (dc != null && dc >= 7) a.push(['Absent depuis ' + dc + ' j', 'ad-alerte']);
    if (c.id && c.contacts === 0) a.push(['Aucun contact', 'ad-alerte']);
    if (c.contacts > 0 && c.taches === 0) a.push(['Aucune tâche', 'ad-alerte']);
    if (c.invitations > 0 && c.membres === 0) a.push(['Équipe payée, personne invitée', 'ad-alerte']);
    if (!a.length) a.push(['Actif', 'ad-ok']);
    return a;
  }
  function spark(act) {
    var parJour = {}, i, d, el = h('span', { class: 'ad-spark', 'aria-label': 'Activité des 30 derniers jours' }), max = 1;
    (act || []).forEach(function (x) { parJour[x.jour] = x.n; if (x.n > max) max = x.n; });
    for (i = 29; i >= 0; i--) {
      d = new Date(Date.now() - i * JOUR).toISOString().slice(0, 10);
      var n = parJour[d] || 0;
      el.appendChild(h('i', { class: n ? '' : 'z', style: 'height:' + (n ? Math.max(3, Math.round(22 * n / max)) : 1) + 'px', title: d + ' : ' + n + ' enregistrement(s)' }));
    }
    return el;
  }

  /* ---------- vue générale ---------- */
  var COLS = [
    ['email', 'Compte'], ['entreprise', 'Entreprise'], ['formule', 'Formule'], ['inscrit', 'Inscrit le'],
    ['derniere_connexion', 'Dernière connexion'], ['derniere_modif', 'Dernière modif.'], ['activite', 'Activité 30 j'],
    ['contacts', 'Contacts'], ['taches', 'Tâches'], ['appels', 'Appels'], ['documents', 'Devis/factures'], ['contrats', 'Contrats'],
    ['automatisations_actives', 'Autom. actives'], ['membres', 'Équipe'], ['entrees', 'Entrées pub.'], ['octets', 'Taille'], ['alertes', 'État']
  ];
  function formule(c) { return c.role === 'proprietaire' ? 'Propriétaire' : c.invitations >= 10 ? '219,99 €' : c.invitations >= 5 ? '149,99 €' : '79,99 €'; }


  function vueGenerale() {
    vider(main);
    var L = etat.comptes, T = etat.totaux || {};
    main.appendChild(h('div', { class: 'ad-kpis' },
      kpi(nb(T.comptes), 'comptes'), kpi(nb(T.clients), 'clients (hors toi)'), kpi(nb(T.confirmes), 'e-mails confirmés'),
      kpi(nb(T.actifs7), 'actifs sur 7 jours'), kpi(nb(T.actifs30), 'actifs sur 30 jours'), kpi(nb(T.jamais), 'jamais connectés'),
      kpi(nb(T.contacts), 'contacts au total'), kpi(nb(T.documents), 'devis et factures')));

    var champ = h('input', { class: 'ad-champ', type: 'search', placeholder: 'Chercher un compte, une entreprise…', 'aria-label': 'Chercher un compte', value: etat.filtre });
    var corps = h('tbody');
    var tete = h('tr');
    COLS.forEach(function (c) {
      if (!TRIABLES[c[0]]) { tete.appendChild(h('th', { scope: 'col', class: 'ad-fixe' }, c[1])); return; }
      tete.appendChild(h('th', { scope: 'col', 'aria-sort': etat.tri === c[0] ? (etat.sens > 0 ? 'ascending' : 'descending') : 'none', tabindex: '0',
        on: { click: function () { trier(c[0]); }, keydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trier(c[0]); } } } }, c[1]));
    });
    function trier(k) { if (etat.tri === k) etat.sens = -etat.sens; else { etat.tri = k; etat.sens = -1; } etat.page = 0; chargerPage(); }
    var nbPages = Math.max(1, Math.ceil(etat.total / PAR_PAGE));
    var pagin = h('div', { class: 'ad-barre ad-pagin' },
      h('button', { class: 'ad-btn', type: 'button', disabled: etat.page <= 0 ? 'disabled' : null, on: { click: function () { etat.page--; chargerPage(); } } }, '← Précédents'),
      h('span', { class: 'ad-sourd', text: 'Page ' + (etat.page + 1) + ' sur ' + nbPages + ' · ' + nb(etat.total) + ' compte(s)' + (etat.filtre.trim() ? ' trouvé(s)' : '') }),
      h('button', { class: 'ad-btn', type: 'button', disabled: etat.page >= nbPages - 1 ? 'disabled' : null, on: { click: function () { etat.page++; chargerPage(); } } }, 'Suivants →'));
    function remplir() {
      vider(corps);
      if (!L.length) corps.appendChild(h('tr', null, h('td', { colspan: String(COLS.length), class: 'ad-sourd', text: 'Aucun compte ne correspond.' })));
      L.forEach(function (c) {
          var tr = h('tr', { class: 'ad-clic' + (etat.sel === c.email ? ' ad-sel' : ''), tabindex: '0',
            on: { click: function () { ouvrir(c); }, keydown: function (e) { if (e.key === 'Enter') ouvrir(c); } } },
            h('td', null, h('div', { text: c.email }), c.nom ? h('div', { class: 'ad-sourd', text: c.nom }) : null),
            h('td', null, c.entreprise || '—', c.metier ? h('div', { class: 'ad-sourd', text: c.metier }) : null),
            h('td', { text: formule(c) }), h('td', { text: dateCourte(c.inscrit) }),
            h('td', { text: dateCourte(c.derniere_connexion) }), h('td', { text: dateCourte(c.derniere_modif) }),
            h('td', null, spark(c.activite)),
            h('td', { class: 'ad-num', text: nb(c.contacts) }), h('td', { class: 'ad-num', text: nb(c.taches_faites) + ' / ' + nb(c.taches) }),
            h('td', { class: 'ad-num', text: nb(c.appels) }), h('td', { class: 'ad-num', text: nb(c.documents) }), h('td', { class: 'ad-num', text: nb(c.contrats) }),
            h('td', { class: 'ad-num', text: nb(c.automatisations_actives) + ' / ' + nb(c.automatisations) }),
            h('td', { class: 'ad-num', text: nb(c.membres) + (c.invitations ? ' / ' + c.invitations : '') }),
            h('td', { class: 'ad-num', text: nb(c.entrees) }), h('td', { class: 'ad-num', text: ko(c.octets || 0) }),
            h('td', null, alertes(c).map(function (a) { return h('span', { class: 'ad-pastille ' + a[1], text: a[0] }); })));
          corps.appendChild(tr);
        });
    }
    var minuterie = null;
    champ.addEventListener('input', function () {
      etat.filtre = champ.value; clearTimeout(minuterie);
      minuterie = setTimeout(function () { etat.page = 0; chargerPage(true); }, 300);
    });
    remplir();
    main.appendChild(h('section', { class: 'ad-bloc' }, h('h2', { text: 'Comptes' }),
      h('div', { class: 'ad-barre' }, champ, h('span', { class: 'ad-sourd', text: 'Clique sur un compte pour voir son détail.' })),
      h('div', { class: 'ad-defil' }, h('table', { class: 'ad-t' }, h('thead', null, tete), corps)), pagin));
    var zoneDetail = h('section', { class: 'ad-bloc', id: 'ad-detail', hidden: true });
    main.appendChild(zoneDetail);
    var zoneJournal = h('section', { class: 'ad-bloc' }, h('h2', { text: 'Journal des consultations' }), h('p', { class: 'ad-sourd', text: 'Chargement…' }));
    main.appendChild(zoneJournal);
    rpc('crm_admin_journal_lire').then(function (j) { afficherJournal(zoneJournal, j || []); }).catch(function () { afficherJournal(zoneJournal, null); });
    if (etat.sel) { var c = L.filter(function (x) { return x.email === etat.sel; })[0]; if (c) ouvrir(c, true); }
  }
  function kpi(v, l) { return h('div', { class: 'ad-kpi' }, h('b', { text: v }), h('span', { text: l })); }

  function afficherJournal(zone, j) {
    while (zone.childNodes.length > 1) zone.removeChild(zone.lastChild);
    if (!j) { zone.appendChild(h('p', { class: 'ad-sourd', text: 'Journal illisible pour le moment.' })); return; }
    if (!j.length) { zone.appendChild(h('p', { class: 'ad-sourd', text: 'Aucun espace consulté pour l’instant.' })); return; }
    var tb = h('tbody');
    j.forEach(function (x) { tb.appendChild(h('tr', null, h('td', { text: dateCourte(x.quand) }), h('td', { text: x.admin }), h('td', { text: x.cible || '—' }), h('td', { text: x.action === 'lecture_espace' ? 'Contenu de l’espace ouvert' : x.action }))); });
    zone.appendChild(h('div', { class: 'ad-defil' }, h('table', { class: 'ad-t' }, h('thead', null, h('tr', null, h('th', { text: 'Quand' }), h('th', { text: 'Par' }), h('th', { text: 'Compte' }), h('th', { text: 'Action' }))), tb)));
  }

  /* ---------- détail d'un compte ---------- */
  function ouvrir(c, sansDefil) {
    etat.sel = c.email;
    Array.prototype.forEach.call(main.querySelectorAll('tr.ad-clic'), function (tr) { tr.classList.toggle('ad-sel', tr.firstChild && tr.firstChild.firstChild && tr.firstChild.firstChild.textContent === c.email); });
    var z = document.getElementById('ad-detail');
    z.hidden = false; vider(z);
    z.appendChild(h('h2', { text: c.email + (c.entreprise ? ' · ' + c.entreprise : '') }));
    var g = h('div', { class: 'ad-grille' });
    [['Formule', formule(c)], ['Invitations prévues', c.invitations], ['Compte créé', dateCourte(c.compte_cree)], ['Accès ouvert', dateCourte(c.inscrit)],
     ['E-mail confirmé', c.confirme ? 'Oui' : 'Non'], ['Dernière connexion', dateCourte(c.derniere_connexion)], ['Dernière modification', dateCourte(c.derniere_modif)],
     ['Enregistrements', nb(c.enregistrements)], ['Taille des données', ko(c.octets || 0)], ['Contacts', nb(c.contacts)], ['Tâches faites / total', nb(c.taches_faites) + ' / ' + nb(c.taches)],
     ['Appels', nb(c.appels)], ['Devis et factures', nb(c.documents)], ['Contrats', nb(c.contrats)], ['Automatisations actives / total', nb(c.automatisations_actives) + ' / ' + nb(c.automatisations)],
     ['Envois préparés', nb(c.envois)], ['Membres invités', nb(c.membres)], ['Membre d’un autre espace', nb(c.membre_de)], ['Sauvegardes', nb(c.sauvegardes)], ['Entrées publiques', nb(c.entrees)], ['Métier', c.metier || '—']
    ].forEach(function (x) { g.appendChild(h('div', null, h('b', { text: x[1] }), h('span', { text: x[0] }))); });
    z.appendChild(g);
    var et = c.etapes || {}, cles = Object.keys(et).sort(function (a, b) { return et[b] - et[a]; });
    if (cles.length) z.appendChild(h('p', { class: 'ad-note', text: 'Contacts par étape : ' + cles.map(function (k) { return k + ' ' + et[k]; }).join(' · ') }));
    var zoneContenu = h('div');
    if (c.id) z.appendChild(h('div', { class: 'ad-barre', style: 'margin-top:12px' },
      h('button', { class: 'ad-btn ad-btn--lime', type: 'button', on: { click: function () { chargerEspace(c, zoneContenu); } } }, 'Ouvrir le contenu de l’espace'),
      h('span', { class: 'ad-sourd', text: 'Lecture seule. Chaque ouverture est notée dans le journal.' })));
    z.appendChild(zoneContenu);
    if (!sansDefil) z.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function chargerEspace(c, zone) {
    vider(zone); zone.appendChild(h('p', { class: 'ad-sourd', text: 'Chargement du contenu…' }));
    rpc('crm_admin_espace', { p_user: c.id }).then(function (r) {
      etat.espace = { compte: c, donnees: (r && r.donnees) || {}, maj: r && r.maj };
      etat.onglet = 'contacts'; etat.recherche = '';
      afficherEspace(zone);
      rpc('crm_admin_journal_lire').then(function (j) { var zj = main.lastChild; afficherJournal(zj, j || []); }).catch(function () {});
    }).catch(function (e) { vider(zone); zone.appendChild(h('p', { class: 'ad-sourd', text: 'Ouverture impossible : ' + (e && e.message || e) })); });
  }

  /* ---------- contenu d'un espace, en clair ---------- */
  var ETAPES = { 'a-contacter': 'À contacter', contacte: 'Contacté, sans réponse', nouveau: 'Nouveau message', 'a-revoir': 'À revoir', lien: 'Lien envoyé',
    rdv: 'Rendez-vous', appel: 'Appel tenu', devis: 'Devis envoyé', signe: 'Devis signé', production: 'En production', livre: 'Livré', suivi: 'Client suivi', perdu: 'Perdu' };
  var CHAMPS = { nom: 'Nom', entreprise: 'Entreprise', email: 'E-mail', telephone: 'Téléphone', instagram: 'Instagram', site: 'Site web', ville: 'Ville',
    villeCourte: 'Ville (courte)', pays: 'Pays', metier: 'Métier', etape: 'Étape', valeur: 'Valeur', devise: 'Devise', source: 'Source', tags: 'Tags',
    priorite: 'Priorité', projet: 'Projet', accord: 'Accepte les messages', desinscrit: 'Désinscrit', alcool: 'Vend de l’alcool', cree: 'Créé le',
    maj: 'Modifié le', signeLe: 'Signé le', perduMotif: 'Motif de perte', cle: 'Clé', id: 'Identifiant' };
  var TYPES_EVT = { appel: 'Appel', creation: 'Fiche créée', etape: 'Changement d’étape', message: 'Message', note: 'Note', tache: 'Tâche' };
  var STATUTS = { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé', paye: 'Payé', impaye: 'Impayé', renvoye: 'Renvoyé', annule: 'Annulé', signe: 'Signé' };
  function etapeLib(e, D) {
    var perso = D && D.reglages && D.reglages.etapes;
    if (perso && typeof perso === 'object' && !Array.isArray(perso) && perso[e] && typeof perso[e] === 'object' && perso[e].nom) return String(perso[e].nom);
    return ETAPES[e] || (e ? String(e) : '—');
  }
  function oui(v) { return v === true || v === 'true' ? 'Oui' : v === false || v === 'false' ? 'Non' : (v == null || v === '' ? '—' : String(v)); }
  function argent(centimes, devise) { var n = Number(centimes); if (!isFinite(n)) return '—'; return (n / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (devise || '€'); }
  function txt(v) {
    if (v == null || v === '') return '—';
    if (Array.isArray(v)) return v.map(function (x) { return typeof x === 'object' ? JSON.stringify(x) : String(x); }).join(', ') || '—';
    if (typeof v === 'object') return Object.keys(v).map(function (k) { return k + ' : ' + (typeof v[k] === 'object' ? JSON.stringify(v[k]) : v[k]); }).join(' · ') || '—';
    return String(v);
  }
  function quand(v) { return typeof v === 'number' || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) ? dateCourte(v) : txt(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }

  function afficherEspace(zone) {
    vider(zone);
    var D = etat.espace.donnees || {}, contacts = arr(D.contacts), parId = {};
    contacts.forEach(function (c) { if (c && c.id) parId[c.id] = c; });
    function qui(id) { var c = parId[id]; return c ? (c.nom || c.entreprise || '(sans nom)') + (c.nom && c.entreprise ? ' · ' + c.entreprise : '') : (id ? '(fiche supprimée)' : '—'); }
    var docs = [], contrats = [], rdvs = [];
    contacts.forEach(function (c) {
      arr(c.documents).forEach(function (d) { docs.push({ d: d, c: c }); });
      arr(c.contrats).forEach(function (k) { contrats.push({ k: k, c: c }); });
      if (c.rdv && typeof c.rdv === 'object' && (c.rdv.quand || c.rdv.lieu)) rdvs.push({ r: c.rdv, c: c });
    });
    var ONGLETS = [
      ['contacts', 'Contacts', contacts.length], ['taches', 'Tâches', arr(D.taches).length], ['appels', 'Appels', arr(D.appels).length],
      ['rdv', 'Rendez-vous', rdvs.length], ['docs', 'Devis et factures', docs.length], ['contrats', 'Contrats', contrats.length],
      ['historique', 'Historique', arr(D.evenements).length], ['autos', 'Automatisations', arr(D.automatisations).length],
      ['reglages', 'Réglages', null], ['brut', 'Données techniques', null]];
    if (!ONGLETS.some(function (o) { return o[0] === etat.onglet; })) etat.onglet = 'contacts';
    var ong = h('div', { class: 'ad-onglets', role: 'tablist' });
    ONGLETS.forEach(function (o) {
      ong.appendChild(h('button', { type: 'button', role: 'tab', 'aria-selected': etat.onglet === o[0] ? 'true' : 'false', class: etat.onglet === o[0] ? 'on' : '',
        on: { click: function () { etat.onglet = o[0]; etat.recherche = ''; etat.fiche = null; afficherEspace(zone); } } }, o[1] + (o[2] != null ? ' (' + o[2] + ')' : '')));
    });
    var tele = h('button', { class: 'ad-btn', type: 'button', on: { click: function () {
      telecharger('espace-' + etat.espace.compte.email.replace(/[^a-z0-9]+/gi, '-') + '.json', JSON.stringify(D, null, 2), 'application/json');
    } } }, 'Télécharger tout (JSON)');
    zone.appendChild(h('div', { class: 'ad-barre' }, h('strong', { text: 'Contenu de l’espace' }), h('span', { class: 'ad-sourd', text: 'mis à jour ' + dateCourte(etat.espace.maj) }), tele));
    zone.appendChild(ong);
    var o = etat.onglet, corps = h('div');
    zone.appendChild(corps);

    if (o === 'contacts') {
      corps.appendChild(lisible(contacts, [
        ['Nom', function (c) { return c.nom || '—'; }], ['Entreprise', function (c) { return c.entreprise || '—'; }],
        ['Téléphone', function (c) { return c.telephone || '—'; }], ['E-mail', function (c) { return c.email || '—'; }],
        ['Instagram', function (c) { return c.instagram || '—'; }], ['Ville', function (c) { return [c.ville, c.pays].filter(Boolean).join(', ') || '—'; }],
        ['Étape', function (c) { return etapeLib(c.etape, D); }], ['Valeur', function (c) { return c.valeur ? Number(c.valeur).toLocaleString('fr-FR') + ' ' + (c.devise || '€') : '—'; }],
        ['Source', function (c) { return c.source || '—'; }], ['Créé le', function (c) { return quand(c.cree); }],
        ['Notes', function (c) { var n = String(c.notes || ''); return n ? (n.length > 120 ? n.slice(0, 120) + '…' : n) : '—'; }]
      ], 'contacts', function (c) { fiche(c); }));
      var zf = h('div', { id: 'ad-fiche' }); corps.appendChild(zf);
      var fiche = function (c) {
        vider(zf);
        var b = h('div', { class: 'ad-bloc ad-fiche' }, h('div', { class: 'ad-barre' }, h('h2', { text: (c.nom || c.entreprise || '(sans nom)') + (c.nom && c.entreprise ? ' · ' + c.entreprise : '') }),
          h('button', { class: 'ad-btn', type: 'button', on: { click: function () { vider(zf); } } }, 'Fermer la fiche')));
        var g = h('div', { class: 'ad-grille' });
        Object.keys(c).filter(function (k) { return ['documents', 'contrats', 'notes', 'rdv', 'champs'].indexOf(k) < 0; }).forEach(function (k) {
          var v = c[k];
          var aff = k === 'etape' ? etapeLib(v, D) : /^(cree|maj|signeLe)$/.test(k) ? quand(v) : typeof v === 'boolean' ? oui(v) : txt(v);
          g.appendChild(h('div', null, h('b', { text: aff }), h('span', { text: CHAMPS[k] || k })));
        });
        if (c.champs && typeof c.champs === 'object') Object.keys(c.champs).forEach(function (k) { g.appendChild(h('div', null, h('b', { text: txt(c.champs[k]) }), h('span', { text: 'Champ sur mesure : ' + k }))); });
        b.appendChild(g);
        b.appendChild(h('h3', { text: 'Notes' })); b.appendChild(h('p', { class: 'ad-texte', text: c.notes ? String(c.notes) : 'Aucune note.' }));
        if (c.rdv && typeof c.rdv === 'object') { b.appendChild(h('h3', { text: 'Rendez-vous' })); b.appendChild(h('p', { text: Object.keys(c.rdv).map(function (k) { return k + ' : ' + quand(c.rdv[k]); }).join(' · ') })); }
        var mesDocs = arr(c.documents); b.appendChild(h('h3', { text: 'Devis et factures (' + mesDocs.length + ')' }));
        mesDocs.forEach(function (d) { b.appendChild(h('p', { text: (d.type === 'facture' ? 'Facture ' : 'Devis ') + (d.numero || '') + ' · ' + argent(d.total, d.devise) + ' · ' + (STATUTS[d.statut] || d.statut || '—') + ' · ' + quand(d.date || d.cree) + (d.objet ? ' · ' + d.objet : '') })); });
        var mesContrats = arr(c.contrats); b.appendChild(h('h3', { text: 'Contrats (' + mesContrats.length + ')' }));
        mesContrats.forEach(function (k) { b.appendChild(h('p', { text: (k.titre || 'Contrat') + ' ' + (k.num || '') + ' · ' + (STATUTS[k.statut] || k.statut || '—') + ' · ' + quand(k.signe || k.cree) })); });
        var t = arr(D.taches).filter(function (x) { return x && x.contact === c.id; }); b.appendChild(h('h3', { text: 'Tâches (' + t.length + ')' }));
        t.forEach(function (x) { b.appendChild(h('p', { text: (x.fait ? '✓ ' : '○ ') + (x.titre || '') + ' · échéance ' + quand(x.echeance) })); });
        var ap = arr(D.appels).filter(function (x) { return x && x.contact === c.id; }); b.appendChild(h('h3', { text: 'Appels (' + ap.length + ')' }));
        ap.forEach(function (x) { b.appendChild(h('p', { text: quand(x.quand) + ' · ' + (x.sens || '') + ' · ' + (x.issue || '') + (x.note ? ' · ' + x.note : '') })); });
        var ev = arr(D.evenements).filter(function (x) { return x && x.contact === c.id; }).sort(function (a, z) { return (z.quand || 0) - (a.quand || 0); });
        b.appendChild(h('h3', { text: 'Historique (' + ev.length + ')' }));
        ev.slice(0, 200).forEach(function (x) { b.appendChild(h('p', { text: quand(x.quand) + ' · ' + (TYPES_EVT[x.type] || x.type || '') + (x.type === 'etape' ? ' : ' + etapeLib(x.de, D) + ' → ' + etapeLib(x.vers, D) : '') + (x.texte ? ' · ' + x.texte : '') })); });
        zf.appendChild(b); b.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    } else if (o === 'taches') {
      corps.appendChild(lisible(arr(D.taches), [
        ['Tâche', function (x) { return x.titre || '—'; }], ['Contact', function (x) { return qui(x.contact); }], ['Échéance', function (x) { return quand(x.echeance); }],
        ['Faite', function (x) { return x.fait ? 'Oui' + (x.faitLe ? ' · ' + quand(x.faitLe) : '') : 'Non'; }], ['Créée le', function (x) { return quand(x.cree); }],
        ['Origine', function (x) { return x.auto ? 'Automatisation' : 'À la main'; }]], 'taches'));
    } else if (o === 'appels') {
      corps.appendChild(lisible(arr(D.appels), [
        ['Quand', function (x) { return quand(x.quand); }], ['Contact', function (x) { return qui(x.contact); }], ['Sens', function (x) { return x.sens || '—'; }],
        ['Résultat', function (x) { return x.issue || '—'; }], ['Durée', function (x) { return x.duree != null ? String(x.duree) : '—'; }], ['Note', function (x) { return x.note || '—'; }]], 'appels'));
    } else if (o === 'rdv') {
      corps.appendChild(lisible(rdvs, [
        ['Quand', function (x) { return quand(x.r.quand); }], ['Contact', function (x) { return qui(x.c.id); }], ['Lieu', function (x) { return x.r.lieu || '—'; }],
        ['Détails', function (x) { return Object.keys(x.r).filter(function (k) { return k !== 'quand' && k !== 'lieu'; }).map(function (k) { return k + ' : ' + quand(x.r[k]); }).join(' · ') || '—'; }]], 'rendez-vous'));
    } else if (o === 'docs') {
      corps.appendChild(lisible(docs, [
        ['Type', function (x) { return x.d.type === 'facture' ? 'Facture' : x.d.type === 'avoir' ? 'Avoir' : 'Devis'; }], ['Numéro', function (x) { return x.d.numero || '—'; }],
        ['Client', function (x) { return qui(x.c.id); }], ['Objet', function (x) { return x.d.objet || '—'; }], ['Total', function (x) { return argent(x.d.total, x.d.devise); }],
        ['Statut', function (x) { return STATUTS[x.d.statut] || x.d.statut || '—'; }], ['Date', function (x) { return quand(x.d.date || x.d.cree); }],
        ['Lignes', function (x) { return arr(x.d.lignes).map(function (l) { return (l.designation || l.nom || l.libelle || '') + (l.quantite != null ? ' × ' + l.quantite : ''); }).join(' | ') || '—'; }]], 'devis-factures'));
    } else if (o === 'contrats') {
      corps.appendChild(lisible(contrats, [
        ['Titre', function (x) { return x.k.titre || 'Contrat'; }], ['Numéro', function (x) { return x.k.num || '—'; }], ['Client', function (x) { return qui(x.c.id); }],
        ['Statut', function (x) { return STATUTS[x.k.statut] || x.k.statut || '—'; }], ['Créé le', function (x) { return quand(x.k.cree); }],
        ['Signé le', function (x) { return x.k.signe ? quand(x.k.signe) : '—'; }], ['Signataire', function (x) { return x.k.signataire || '—'; }]], 'contrats'));
    } else if (o === 'historique') {
      var evs = arr(D.evenements).slice().sort(function (a, z) { return (z && z.quand || 0) - (a && a.quand || 0); });
      corps.appendChild(lisible(evs, [
        ['Quand', function (x) { return quand(x.quand); }], ['Quoi', function (x) { return TYPES_EVT[x.type] || x.type || '—'; }], ['Contact', function (x) { return qui(x.contact); }],
        ['Détail', function (x) { return (x.type === 'etape' ? etapeLib(x.de, D) + ' → ' + etapeLib(x.vers, D) + (x.texte ? ' · ' : '') : '') + (x.texte || ''); }]], 'historique'));
    } else if (o === 'autos') {
      corps.appendChild(h('p', { class: 'ad-note', text: 'Les automatisations sont des règles du type « quand il se passe ceci, le CRM fait cela ». Chaque compte reçoit 8 modèles, désactivés au départ : seules celles marquées « Active » tournent.' }));
      var declenche = function (d) {
        if (!d || typeof d !== 'object') return '—';
        if (d.type === 'etape') return 'Quand un contact passe ' + (d.depuis ? 'de « ' + etapeLib(d.depuis, D) + ' » ' : '') + 'à « ' + etapeLib(d.vers, D) + ' »';
        if (d.type === 'rdv') return 'Rendez-vous ' + (d.quoi === 'manque' ? 'manqué' : d.quoi === 'tenu' ? 'tenu' : 'fixé');
        if (d.type === 'inactif') return 'Contact inactif depuis ' + (d.jours || '?') + ' jours';
        if (d.type === 'devis-expire') return 'Devis expiré depuis ' + (d.jours || '?') + ' jours';
        return txt(d);
      };
      var action = function (a) {
        if (!a || typeof a !== 'object') return '';
        var quandA = a.delai != null ? ' à J+' + a.delai + (a.heure ? ' ' + a.heure : '') : '';
        if (a.type === 'tache') return 'Crée la tâche « ' + (a.titre || '') + ' »' + quandA;
        if (a.type === 'message') return 'Prépare un message « ' + (a.titre || '') + ' »' + quandA;
        if (a.type === 'note') return 'Ajoute la note « ' + (a.texte || '') + ' »';
        if (a.type === 'relances') return 'Planifie les relances (2 au plus)';
        return txt(a);
      };
      corps.appendChild(lisible(arr(D.automatisations), [
        ['Règle', function (x) { return x.nom || '—'; }], ['État', function (x) { return x.active ? 'Active' : 'Désactivée'; }],
        ['Se déclenche', function (x) { return declenche(x.declencheur); }], ['Fait', function (x) { return arr(x.actions).map(action).join(' ; ') || '—'; }],
        ['Conditions', function (x) { return arr(x.conditions).length ? arr(x.conditions).map(txt).join(' ; ') : 'Aucune'; }]], 'automatisations'));
    } else if (o === 'reglages') {
      var R = D.reglages && typeof D.reglages === 'object' ? D.reglages : {};
      var gr = h('div', { class: 'ad-grille' });
      Object.keys(R).forEach(function (k) {
        var v = R[k];
        gr.appendChild(h('div', null, typeof v === 'object' && v ? cellule(v, k) : h('b', { text: txt(v) }), h('span', { text: k })));
      });
      corps.appendChild(Object.keys(R).length ? gr : h('p', { class: 'ad-sourd', text: 'Aucun réglage.' }));
    } else {
      corps.appendChild(h('p', { class: 'ad-note', text: 'Toutes les données telles qu’elles sont enregistrées, sans mise en forme. Choisis une partie :' }));
      var cles = Object.keys(D).sort();
      var sel = h('select', { class: 'ad-champ', 'aria-label': 'Partie des données' });
      cles.forEach(function (k) { sel.appendChild(h('option', { value: k, text: k + (Array.isArray(D[k]) ? ' (' + D[k].length + ')' : '') })); });
      var vue = h('div');
      var montrer = function () { vider(vue); etat.recherche = ''; var v = D[sel.value]; etat.ongletBrut = sel.value;
        vue.appendChild(Array.isArray(v) ? tableau(v, sel.value) : h('code', { class: 'ad-json', style: 'max-height:60vh', text: JSON.stringify(v, null, 2) })); };
      if (etat.ongletBrut && cles.indexOf(etat.ongletBrut) >= 0) sel.value = etat.ongletBrut;
      sel.addEventListener('change', montrer);
      corps.appendChild(h('div', { class: 'ad-barre' }, sel)); corps.appendChild(vue); montrer();
    }
  }

  /* Tableau lisible : colonnes choisies, recherche, export de ce qui est affiché, clic sur une ligne (facultatif). */
  function lisible(liste, cols, nom, auClic) {
    var bloc = h('div');
    var champ = h('input', { class: 'ad-champ', type: 'search', placeholder: 'Chercher…', 'aria-label': 'Chercher dans ' + nom });
    var info = h('span', { class: 'ad-sourd' }), tbl = h('div'), LIMITE = 300;
    var rendues = liste.map(function (x) { return { x: x, v: cols.map(function (c) { try { return String(c[1](x || {})); } catch (e) { return '—'; } }) }; });
    function rendre() {
      vider(tbl);
      var f = champ.value.trim().toLowerCase();
      var l = f ? rendues.filter(function (r) { return r.v.join(' ').toLowerCase().indexOf(f) >= 0; }) : rendues;
      info.textContent = nb(l.length) + ' élément(s)' + (l.length > LIMITE ? ' · ' + LIMITE + ' affichés, affine la recherche' : '') + (auClic ? ' · clique sur une ligne pour la fiche complète' : '');
      var tb = h('tbody');
      if (!l.length) tb.appendChild(h('tr', null, h('td', { colspan: String(cols.length), class: 'ad-sourd', text: 'Rien ici.' })));
      l.slice(0, LIMITE).forEach(function (r) {
        var tr = h('tr', auClic ? { class: 'ad-clic', tabindex: '0', on: { click: function () { auClic(r.x); }, keydown: function (e) { if (e.key === 'Enter') auClic(r.x); } } } : null);
        r.v.forEach(function (v) { tr.appendChild(h('td', { text: v })); });
        tb.appendChild(tr);
      });
      var tete = h('tr'); cols.forEach(function (c) { tete.appendChild(h('th', { scope: 'col', class: 'ad-fixe', text: c[0] })); });
      tbl.appendChild(h('div', { class: 'ad-defil' }, h('table', { class: 'ad-t' }, h('thead', null, tete), tb)));
    }
    champ.addEventListener('input', rendre);
    bloc.appendChild(h('div', { class: 'ad-barre' }, champ, info, h('button', { class: 'ad-btn', type: 'button', on: { click: function () {
      var q = function (v) { var t = String(v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
      var lignes = [cols.map(function (c) { return q(c[0]); }).join(';')].concat(rendues.map(function (r) { return r.v.map(q).join(';'); }));
      telecharger(nom + '-' + etat.espace.compte.email.replace(/[^a-z0-9]+/gi, '-') + '.csv', '﻿' + lignes.join('\r\n'), 'text/csv');
    } } }, 'Exporter en CSV')));
    bloc.appendChild(tbl); rendre();
    return bloc;
  }

  /* Tableau générique : toutes les clés de tous les éléments, rien n'est masqué. */
  function tableau(liste, nomPartie) {
    var bloc = h('div');
    var champ = h('input', { class: 'ad-champ', type: 'search', placeholder: 'Chercher dans ' + nomPartie + '…', 'aria-label': 'Chercher', value: etat.recherche });
    var info = h('span', { class: 'ad-sourd' });
    var tbl = h('div');
    var colonnes = [], vu = {};
    liste.forEach(function (x) {
      if (x && typeof x === 'object' && !Array.isArray(x)) Object.keys(x).forEach(function (k) { if (!vu[k]) { vu[k] = 1; colonnes.push(k); } });
    });
    var ordre = ['nom', 'entreprise', 'email', 'telephone', 'etape', 'valeur', 'titre', 'echeance', 'fait', 'ville', 'pays', 'source', 'notes'];
    colonnes.sort(function (a, b) { var x = ordre.indexOf(a), y = ordre.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    var LIMITE = 300;
    function rendre() {
      vider(tbl);
      var f = etat.recherche.trim().toLowerCase();
      var lignes = f ? liste.filter(function (x) { return JSON.stringify(x).toLowerCase().indexOf(f) >= 0; }) : liste;
      info.textContent = nb(lignes.length) + ' élément(s)' + (lignes.length > LIMITE ? ' · ' + LIMITE + ' affichés, affine la recherche ou télécharge le JSON' : '');
      var tb = h('tbody');
      lignes.slice(0, LIMITE).forEach(function (x) {
        var tr = h('tr');
        if (!colonnes.length) tr.appendChild(h('td', null, cellule(x)));
        else colonnes.forEach(function (k) { tr.appendChild(h('td', null, cellule(x ? x[k] : undefined, k))); });
        tb.appendChild(tr);
      });
      var tete = h('tr'); (colonnes.length ? colonnes : ['valeur']).forEach(function (k) { tete.appendChild(h('th', { scope: 'col', text: k })); });
      tbl.appendChild(h('div', { class: 'ad-defil' }, h('table', { class: 'ad-t' }, h('thead', null, tete), tb)));
    }
    champ.addEventListener('input', function () { etat.recherche = champ.value; rendre(); });
    bloc.appendChild(h('div', { class: 'ad-barre' }, champ, info,
      h('button', { class: 'ad-btn', type: 'button', on: { click: function () { telecharger(nomPartie + '-' + etat.espace.compte.email.replace(/[^a-z0-9]+/gi, '-') + '.csv', csv(liste, colonnes), 'text/csv'); } } }, 'Exporter cet onglet (CSV)')));
    bloc.appendChild(tbl);
    rendre();
    return bloc;
  }
  function cellule(v, k) {
    if (v == null || v === '') return h('span', { class: 'ad-sourd', text: '—' });
    if (typeof v === 'object') {
      var txt = JSON.stringify(v, null, 2), court = Array.isArray(v) ? '[' + v.length + ' élément(s)]' : '{' + Object.keys(v).length + ' champ(s)}';
      var code = h('code', { class: 'ad-json', hidden: true, text: txt });
      var b = h('button', { type: 'button', class: 'ad-plie', 'aria-expanded': 'false', on: { click: function () { code.hidden = !code.hidden; b.setAttribute('aria-expanded', String(!code.hidden)); } } }, court);
      return h('div', null, b, code);
    }
    if (typeof v === 'number' && /^(cree|maj|echeance|quand|date|le|signeLe|debut|fin|at)$|Le$|_le$/.test(k || '') && v > 1e12) return document.createTextNode(dateCourte(v));
    var s = String(v);
    return document.createTextNode(s.length > 400 ? s.slice(0, 400) + '…' : s);
  }
  function csv(liste, cols) {
    function q(v) { if (v == null) return ''; var s = typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }
    cols = cols.length ? cols : ['valeur'];
    return '﻿' + [cols.join(';')].concat(liste.map(function (x) { return cols.map(function (k) { return q(cols[0] === 'valeur' && cols.length === 1 ? x : x && x[k]); }).join(';'); })).join('\r\n');
  }
  function telecharger(nom, contenu, type) {
    var url = URL.createObjectURL(new Blob([contenu], { type: type + ';charset=utf-8' }));
    var a = h('a', { href: url, download: nom }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ---------- démarrage ---------- */
  var numeroDemande = 0;
  function chargerPage(garderFocus) {
    var n = ++numeroDemande;
    var t = main.querySelector('.ad-t tbody'); if (t) t.style.opacity = '.5';
    return rpc('crm_admin_page', { p_recherche: etat.filtre.trim(), p_tri: etat.tri, p_sens: etat.sens > 0 ? 'asc' : 'desc', p_page: etat.page, p_par_page: PAR_PAGE })
      .then(function (r) {
        if (n !== numeroDemande) return;              // une demande plus récente est partie entre-temps
        etat.comptes = (r && r.lignes) || []; etat.total = (r && r.total) || 0;
        var fin = garderFocus && document.activeElement && document.activeElement.type === 'search' ? document.activeElement.selectionStart : null;
        vueGenerale();
        if (fin != null) { var c = main.querySelector('input[type=search]'); if (c) { c.focus(); try { c.setSelectionRange(fin, fin); } catch (e) {} } }
      })
      .catch(function (e) { if (n === numeroDemande) message('Lecture impossible : ' + (e && e.message || e)); });
  }
  function charger() {
    message('Chargement des comptes…');
    return Promise.all([rpc('crm_admin_totaux'), rpc('crm_admin_page', { p_recherche: etat.filtre.trim(), p_tri: etat.tri, p_sens: etat.sens > 0 ? 'asc' : 'desc', p_page: etat.page, p_par_page: PAR_PAGE })])
      .then(function (r) { etat.totaux = r[0] || {}; etat.comptes = (r[1] && r[1].lignes) || []; etat.total = (r[1] && r[1].total) || 0; vueGenerale(); })
      .catch(function (e) { message('Lecture impossible : ' + (e && e.message || e)); });
  }
  document.getElementById('ad-maj').addEventListener('click', charger);
  document.getElementById('ad-csv').addEventListener('click', function () {
    var bouton = this; bouton.disabled = true; bouton.textContent = 'Export en cours…';
    rpc('crm_admin_comptes').then(function (tous) { exporterComptes(tous || []); })
      .catch(function (e) { alert('Export impossible : ' + (e && e.message || e)); })
      .then(function () { bouton.disabled = false; bouton.textContent = 'Exporter les comptes (CSV)'; });
  });
  function exporterComptes(liste) {
    var cols = ['email', 'nom', 'entreprise', 'metier', 'role', 'invitations', 'inscrit', 'compte_cree', 'confirme', 'derniere_connexion', 'derniere_modif', 'enregistrements', 'octets', 'contacts', 'taches', 'taches_faites', 'appels', 'documents', 'contrats', 'automatisations', 'automatisations_actives', 'envois', 'membres', 'membre_de', 'sauvegardes', 'entrees'];
    telecharger('comptes-crm-' + new Date().toISOString().slice(0, 10) + '.csv', csv(liste, cols), 'text/csv');
  }

  /* Connexion propre à la page : la page admin ne charge pas le CRM, elle ne lit que des données. */
  function formConnexion() {
    vider(main);
    var em = h('input', { class: 'ad-champ', type: 'email', autocomplete: 'username', placeholder: 'E-mail', 'aria-label': 'E-mail', required: true });
    var mdp = h('input', { class: 'ad-champ', type: 'password', autocomplete: 'current-password', placeholder: 'Mot de passe', 'aria-label': 'Mot de passe', required: true });
    var info = h('p', { class: 'ad-sourd', role: 'status' });
    var btn = h('button', { class: 'ad-btn ad-btn--lime', type: 'submit' }, 'Se connecter');
    var f = h('form', { class: 'ad-bloc', style: 'max-width:420px;display:flex;flex-direction:column;gap:10px', novalidate: true },
      h('h2', { text: 'Connexion administrateur' }), em, mdp, btn, info, h('a', { class: 'ad-sourd', href: './' }, 'Retour au CRM'));
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!em.value.trim() || !mdp.value) { info.textContent = 'E-mail et mot de passe requis.'; return; }
      btn.disabled = true; info.textContent = 'Connexion…';
      sb.auth.signInWithPassword({ email: em.value.trim(), password: mdp.value }).then(function (r) {
        mdp.value = '';
        if (r.error) { btn.disabled = false; info.textContent = 'Connexion refusée : e-mail ou mot de passe incorrect.'; return; }
        demarrer();
      }).catch(function () { btn.disabled = false; info.textContent = 'Connexion impossible pour le moment.'; });
    });
    main.appendChild(f); em.focus();
  }
  function demarrer() { return sb.auth.getSession().then(function (r) {
    var s = r && r.data && r.data.session;
    if (!s) { formConnexion(); return; }
    document.getElementById('ad-qui').textContent = s.user && s.user.email || '';
    return rpc('crm_est_admin').then(function (ok) {
      if (ok !== true) { message('Accès réservé à l’administrateur.'); return; }
      return charger();
    });
  }).catch(function (e) { message('Erreur : ' + (e && e.message || e)); }); }
  demarrer();
})();
