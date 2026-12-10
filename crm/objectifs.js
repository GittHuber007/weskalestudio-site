/* CRM Weskale · module « Objectifs et rapports » (objectifs.js, chargé après app.js).
   Ce qu'il ajoute, et rien d'autre :
     1. des objectifs mensuels (chiffre signé par devise, nombre de nouveaux clients) réglés dans
        Réglages, suivis sur le tableau de bord et dans Analytics ;
     2. la durée du cycle : création → signature (moyenne et médiane) et temps passé par étape,
        reconstitué à partir des lignes « Étape : A → B » du journal de l'espace ;
     3. les résultats par membre d'équipe, quand equipe.js est utilisé et actif ;
     4. un rapport mensuel imprimable (une feuille A4) et exportable en CSV.

   Règle de vérité tenue ici : tout chiffre affiché est calculé sur les données de l'espace.
   Le « rythme nécessaire » est annoncé comme un calcul, pas comme une prévision. Quand une donnée
   manque, l'écran dit « non mesurable » et explique quoi saisir : aucune estimation n'est inventée.

   Données écrites, et elles seules :
     D.reglages.objectifs = { ca: { '<DEVISE>': <nombre> }, clients: <nombre> }
   nettoyerReglages() d'app.js laisse passer cette clé sans la contrôler : elle est donc validée ici,
   à chaque lecture (type, bornes, devise connue), et une donnée corrompue est ignorée ou effacée. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const JOUR = 864e5;
  const MAX_CA = 1e12;          /* borne haute d'un objectif de chiffre */
  const MAX_CLIENTS = 100000;   /* borne haute d'un objectif de nouveaux clients */
  const MAX_DEV = 12;           /* au plus douze devises gardées dans les objectifs */
  const MOIS_LISTE = 24;        /* profondeur du choix de mois du rapport */
  const DEV_BASE = ['USD', 'MAD', 'EUR', 'AED', 'GBP'];

  /* Affichage seulement, jamais enregistré. */
  const OB = { mois: '', retour: null };

  /* ---------- écriture HTML sûre et emprunts défensifs à app.js ---------- */
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reg = () => { const r = D && D.reglages; return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; };
  /* Début du nom des fichiers : le nom d'entreprise du client, nettoyé (prefixeFichier d'app.js, même règle
     en secours). Avant, le rapport s'appelait « crm-weskale-rapport-… » chez tous les clients. */
  const prefixe = () => {
    try { if (typeof prefixeFichier === 'function') return prefixeFichier(); } catch (e) {}
    const r = reg(), id = r.identite && typeof r.identite === 'object' ? r.identite : {}, em = r.emetteur && typeof r.emetteur === 'object' ? r.emetteur : {};
    const s = String(id.entreprise || em.nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return s || 'crm';
  };
  const contacts = () => (D && Array.isArray(D.contacts)) ? D.contacts : [];
  const evenements = () => (D && Array.isArray(D.evenements)) ? D.evenements : [];
  const dansP = (t, j) => !j || t >= Date.now() - j * JOUR;
  const periode = () => { try { return (typeof FA !== 'undefined' && FA && Number.isFinite(Number(FA.jours))) ? Number(FA.jours) : 0; } catch (e) { return 0; } };
  /* Même écriture que fmtMontant() d'app.js, mais un montant nul s'affiche « 0 » au lieu de rien :
     un objectif atteint à zéro doit se lire, pas disparaître. */
  const montant = (v, d) => {
    const n = Number(v) || 0, dv = String(d || '');
    if (!/^[A-Z]{3}$/.test(dv)) return n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + (dv ? ' ' + dv : '');
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: dv, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n); }
    catch (e) { return n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' ' + dv; }
  };
  const dis = m => { try { if (typeof toast === 'function') toast(m); } catch (e) {} };
  const refaire = () => { try { if (typeof route === 'function') route(); } catch (e) {} };
  const enregistrer = () => { try { if (typeof sauver === 'function') sauver(); } catch (e) {} };
  const rg = k => { try { return typeof rang === 'function' ? rang(k) : 0; } catch (e) { return 0; } };
  /* Rang dans le pipeline DU CONTACT (rangC d'app.js), même règle qu'Analytics : le nombre de signés du mois
     ne change plus selon le pipeline affiché. Sans rangC (app.js ancien) : le rang du pipeline affiché, comme avant. */
  const rgC = (c, k) => { try { if (typeof rangC === 'function') return rangC(c, k); } catch (e) {} return rg(k); };
  const signe = c => { try { return !!c && c.etape !== 'perdu' && rgC(c, c.etape) >= rgC(c, 'signe'); } catch (e) { return false; } };
  const etapesToutes = () => { try { return etapesDe(reg()).toutes; } catch (e) { return []; } };
  /* Étapes affichées du pipeline actif, avec leur nom brut (ETAPES porte déjà des noms échappés). */
  const etapesVues = () => {
    let vis = null;
    try { if (typeof etapesVisibles === 'function') vis = new Set(etapesVisibles(typeof pipelineActif === 'function' ? pipelineActif() : '').map(x => x[0])); } catch (e) {}
    return etapesToutes().filter(([k]) => !vis || vis.has(k));
  };
  const ctc = id => { try { return typeof contact === 'function' ? contact(id) : contacts().find(c => c.id === id) || null; } catch (e) { return null; } };
  const jourIso = s => { const t = new Date(String(s) + 'T10:00').getTime(); return Number.isFinite(t) ? t : 0; };
  /* Devises proposées aujourd'hui ; la validation accepte en plus les devises d'origine, pour qu'un
     objectif ne disparaisse pas parce qu'une devise a été décochée un instant. */
  const devisesVues = () => { try { return (typeof DEVISES !== 'undefined' && Array.isArray(DEVISES) ? DEVISES : DEV_BASE).filter(d => /^[A-Z]{3}$/.test(d)); } catch (e) { return DEV_BASE; } };
  const devisesConnues = () => { let b = DEV_BASE; try { if (typeof DEVISES_BASE !== 'undefined' && Array.isArray(DEVISES_BASE)) b = DEVISES_BASE; } catch (e) {} return [...new Set([...devisesVues(), ...b])]; };
  function tele(nom, contenu, type) {
    try { if (typeof telecharger === 'function') { telecharger(nom, contenu, type); return; } } catch (e) {}
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenu], { type }));
    a.download = nom; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- validation des objectifs ----------
     Un nombre seulement : pas de texte, pas de NaN, pas d'Infinity, pas de négatif, pas hors bornes. */
  function nombre(v, max) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean' || Array.isArray(v) || (typeof v === 'object')) return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > max) return null;
    return Math.round(n);
  }
  function valider(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    const connues = devisesConnues(), ca = {};
    if (o.ca && typeof o.ca === 'object' && !Array.isArray(o.ca)) {
      Object.keys(o.ca).filter(d => /^[A-Z]{3}$/.test(d) && connues.includes(d)).sort().slice(0, MAX_DEV)
        .forEach(d => { const n = nombre(o.ca[d], MAX_CA); if (n) ca[d] = n; });   /* 0 = pas d'objectif */
    }
    const cl = nombre(o.clients, MAX_CLIENTS) || 0;
    if (!Object.keys(ca).length && !cl) return null;
    return { ca, clients: cl };
  }
  const lire = () => valider(reg().objectifs) || { ca: {}, clients: 0 };

  /* Au chargement : la version validée remplace la version enregistrée. Rien n'est créé si la clé
     est absente ; une clé entièrement corrompue est retirée plutôt que gardée. */
  let charges = 0;
  function reparer() {
    if (!D || typeof D !== 'object' || !Array.isArray(D.contacts)) return;
    charges++;
    const r = D.reglages;
    if (!r || typeof r !== 'object' || Array.isArray(r) || r.objectifs === undefined) return;
    const propre = valider(r.objectifs);
    if (JSON.stringify(r.objectifs) === JSON.stringify(propre)) return;
    if (propre) r.objectifs = propre; else delete r.objectifs;
    enregistrer();
  }
  function ecrire(f) {
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    const o = valider(D.reglages.objectifs) || { ca: {}, clients: 0 };
    f(o);
    D.reglages.objectifs = o;
    const propre = valider(o);
    if (propre) D.reglages.objectifs = propre; else delete D.reglages.objectifs;
    enregistrer(); refaire();
  }

  /* ---------- mois ---------- */
  const cleMois = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  function bornes(cle) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(cle || ''));
    const mo = m ? Math.min(12, Math.max(1, +m[2])) : 0;
    const d = m ? new Date(+m[1], mo - 1, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const f = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return { deb: d.getTime(), fin: f.getTime(), cle: cleMois(d.getTime()), jours: Math.round((f - d) / JOUR), nom: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) };
  }
  const moisChoisi = () => bornes(OB.mois || cleMois(Date.now()));
  function listeMois() {
    const out = [], n = new Date();
    for (let i = 0; i < MOIS_LISTE; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); out.push(bornes(cleMois(d.getTime()))); }
    return out;
  }
  /* Jours qui restent dans le mois, aujourd'hui compris. Jamais zéro : pas de division par zéro. */
  function restant(b) {
    const n = Date.now();
    if (n >= b.fin) return { fini: true, jours: 0 };
    if (n < b.deb) return { futur: true, jours: b.jours };
    return { jours: Math.max(1, Math.ceil((b.fin - n) / JOUR)) };
  }

  /* ---------- équipe : rôles tels que equipe.js les définit ----------
     On lit les rôles par window.Equipe, mais on fait l'appartenance avec un instantané des
     identifiants : sinon chaque contact relancerait la validation de l'équipe (5 000 contacts). */
  function equipe() {
    const Eq = window.Equipe;
    if (!Eq) return null;
    try {
      if (!Eq.actif()) return null;
      const ms = (Eq.membres() || []).map(m => ({ id: m.id, nom: m.nom, couleur: m.couleur, role: m.role }));
      if (!ms.length) return null;
      const ids = new Set(ms.map(m => m.id));
      return { ms, ids, moi: Eq.monId(), role: Eq.role(), assigne: c => (c && typeof c.assigne === 'string' && ids.has(c.assigne)) ? c.assigne : '' };
    } catch (e) { return null; }
  }
  /* Périmètre des chiffres : un commercial ne voit que ses contacts et ceux que personne ne suit,
     exactement comme le filtrage de equipe.js. Patron et lecture seule voient tout. */
  function perimetre() {
    const eq = equipe();
    if (!eq || eq.role !== 'commercial') return { cs: contacts(), comm: false, eq };
    return { cs: contacts().filter(c => { const a = eq.assigne(c); return !a || a === eq.moi; }), comm: true, eq };
  }

  /* ---------- calculs ---------- */
  const moy = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  const med = l => { if (!l.length) return null; const x = l.slice().sort((a, b) => a - b), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2; };
  const jr = v => v == null ? '' : (Math.round(v * 10) / 10).toLocaleString('fr-FR') + ' j';
  function parDevise(l) {
    const t = {};
    l.forEach(c => { const v = Number(c.valeur); if (Number.isFinite(v) && v) t[c.devise || '—'] = (t[c.devise || '—'] || 0) + v; });
    return t;
  }
  const texteDevises = t => Object.keys(t).sort().map(d => montant(t[d], d)).join(' · ');

  /* Clients signés rattachés à un mois : il faut une date de signature (c.signeLe). */
  function signesDuMois(cs, b) {
    return cs.filter(c => signe(c) && Number.isFinite(c.signeLe) && c.signeLe >= b.deb && c.signeLe < b.fin);
  }
  const signesSansDate = cs => cs.filter(c => signe(c) && !Number.isFinite(c.signeLe)).length;

  function etat(cle) {
    const b = bornes(cle), o = lire(), p = perimetre();
    const sig = signesDuMois(p.cs, b), ca = parDevise(sig), r = restant(b);
    const lignes = Object.keys(o.ca).sort().map(d => {
      const cible = o.ca[d], fait = ca[d] || 0;
      return { devise: d, cible, fait, pct: Math.round(100 * fait / cible), reste: Math.max(0, cible - fait) };
    });
    const clients = o.clients ? { cible: o.clients, fait: sig.length, pct: Math.round(100 * sig.length / o.clients), reste: Math.max(0, o.clients - sig.length) } : null;
    const hors = Object.keys(ca).filter(d => !o.ca[d]).sort().map(d => montant(ca[d], d) + ' (' + d + ')');
    return { b, o, lignes, clients, sig, ca, hors, r, sansDate: signesSansDate(p.cs), comm: p.comm, defini: !!(lignes.length || clients) };
  }

  /* Rythme nécessaire : un simple reste divisé par les jours qui restent. Ce n'est pas une prévision,
     et le libellé le dit à chaque fois qu'il s'affiche. */
  function texteRythme(l, r, devise) {
    const q = v => devise ? montant(v, devise) : (Math.round(v * 10) / 10).toLocaleString('fr-FR') + ' client' + (v > 1 ? 's' : '');
    if (!l.reste) return 'Objectif atteint';
    if (r.fini) return 'Mois terminé · il manquait ' + q(l.reste);
    if (r.futur) return 'Mois à venir · ' + q(l.reste / r.jours) + ' par jour sur ' + r.jours + ' jours (calcul, pas une prévision)';
    return 'Reste ' + q(l.reste) + ' · ' + q(l.reste / r.jours) + ' par jour sur les ' + r.jours + ' jours restants (calcul, pas une prévision)';
  }
  const barre = pct => '<div class="barre ob-barre"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%"></i></div>';

  /* ---------- durée du cycle ---------- */
  function cycle(cs, dans) {
    const d = [];
    let sansDate = 0, incoherents = 0;
    cs.forEach(c => {
      if (!signe(c)) return;
      if (!Number.isFinite(c.signeLe) || !Number.isFinite(c.cree)) { sansDate++; return; }
      if (c.signeLe < c.cree) { incoherents++; return; }
      if (!dans(c.signeLe)) return;
      d.push((c.signeLe - c.cree) / JOUR);
    });
    return { n: d.length, moyenne: moy(d), mediane: med(d), sansDate, incoherents };
  }

  /* Deux générations de lignes de journal cohabitent dans un même espace, et le module lit les deux.

     DEPUIS LE 08/12 — app.js écrit la CLÉ de l'étape sur la ligne :
       journal(c.id, 'etape', texte, false, { de: c.etape, vers: etape, pipeline: c.pipeline || '' })
     `e.de` et `e.vers` sont alors exacts : un renommage d'étape plus tard n'y change rien, et il n'y
     a plus d'ambiguïté possible entre deux pipelines. C'est ce chemin qui est pris en priorité.

     AVANT — la ligne ne portait que le NOM AFFICHÉ ('Étape : A → B'). On refait alors le chemin
     inverse nom → clé. `e.pipeline`, quand il est là, restreint la lecture au pipeline concerné et
     tranche le cas de deux pipelines qui nomment deux étapes différentes pareil. Sans lui, un nom
     ambigu reste écarté, et un nom qui ne correspond plus à rien (étape renommée ou supprimée
     depuis) est compté comme non rattaché : il n'est jamais deviné.

     Les deux comptes sont affichés séparément — mesuré par la clé, relu par le nom. */
  const RE_TRANS = /^Étape\s*:\s*(.+?)\s*→\s*(.+?)\s*$/;
  const RE_DEPART = /^Étape de départ\s*:\s*(.+?)\s*$/;
  const CLE_ETAPE = /^[\w-]{1,40}$/;
  /* pid non défini : tous les pipelines (un nom ambigu est écarté). pid donné et connu : ce
     pipeline seul, ce qui lève l'ambiguïté. */
  function carteNoms(pid) {
    const m = new Map(), amb = new Set();
    const ajout = (nom, cle) => {
      const k = String(nom == null ? '' : nom).trim();
      if (!k) return;
      if (m.has(k)) { if (m.get(k) !== cle) amb.add(k); return; }
      m.set(k, cle);
    };
    const paire = (nom, cle) => { ajout(nom, cle); ajout(E(nom), cle); };   /* le journal garde le nom échappé */
    /* Noms d'origine d'abord : une ligne écrite avant un renommage les porte encore. */
    try { if (typeof ETAPES_BASE !== 'undefined' && Array.isArray(ETAPES_BASE)) ETAPES_BASE.forEach(([k, n]) => { paire(n, k); paire(k, k); }); } catch (e) {}
    try {
      const r = reg();
      if (typeof listePipelines === 'function' && typeof etapesDe === 'function') {
        const tous = listePipelines(r).map(([id]) => id);
        const vise = pid !== undefined && tous.includes(pid) ? [pid] : tous;
        vise.forEach(id => etapesDe(r, id).toutes.forEach(([k, n]) => { paire(n, k); paire(k, k); }));
      }
    } catch (e) {}
    amb.forEach(k => m.delete(k));
    return m;
  }
  function dureesEtapes(ids, dans) {
    const cartes = new Map();   /* une carte nom → clé par pipeline, construite à la demande */
    const carte = pid => { const k = pid === undefined ? '*' : String(pid); if (!cartes.has(k)) cartes.set(k, carteNoms(pid)); return cartes.get(k); };
    const parC = new Map();
    let inconnus = 0;
    const pousser = (cid, x) => { const l = parC.get(cid); if (l) l.push(x); else parC.set(cid, [x]); };
    evenements().forEach(e => {
      if (!e || e.type !== 'etape' || !Number.isFinite(e.quand)) return;
      if (ids && !ids.has(e.contact)) return;
      const de = typeof e.de === 'string' && CLE_ETAPE.test(e.de) ? e.de : null;
      const vers = typeof e.vers === 'string' && CLE_ETAPE.test(e.vers) ? e.vers : null;
      /* Chemin exact : la ligne porte les deux clés, rien à relire dans le texte. */
      if (de && vers) { pousser(e.contact, { q: e.quand, de, vers, src: 'cle' }); return; }
      if (typeof e.texte !== 'string') return;
      if (/^Pipeline\s*:/.test(e.texte)) return;   /* changement de pipeline, pas d'étape */
      const m = carte(typeof e.pipeline === 'string' ? e.pipeline : undefined);
      const t = RE_TRANS.exec(e.texte);
      if (t) {
        const a = de || m.get(t[1].trim()), b = vers || m.get(t[2].trim());
        if (a === undefined || b === undefined) inconnus++;
        pousser(e.contact, { q: e.quand, de: a, vers: b, src: 'nom' });
        return;
      }
      const dp = RE_DEPART.exec(e.texte);
      if (dp) {
        const a = vers || de || m.get(dp[1].trim());
        if (a === undefined) inconnus++;
        pousser(e.contact, { q: e.quand, depart: a || '', src: (vers || de) ? 'cle' : 'nom' });
      }
    });
    const segs = [];
    let discordants = 0;
    parC.forEach((l, cid) => {
      l.sort((a, b) => a.q - b.q);
      const c = ctc(cid), cree = c && Number.isFinite(c.cree) ? c.cree : NaN;
      let cle = '', depuis = NaN, src = 'nom';
      l.forEach((ev, i) => {
        if ('depart' in ev) { if (i === 0) { cle = ev.depart || ''; depuis = cree; src = ev.src; } return; }
        if (i === 0) { cle = ev.de || ''; depuis = cree; src = ev.src; }
        /* Un passage ne compte que s'il est terminé ET que la ligne de sortie part bien de l'étape
           où l'on croyait être : un changement de pipeline remet l'étape à zéro sans ligne d'étape.
           Dans le doute, on ne compte rien. Un passage n'est « mesuré par la clé » que si ses DEUX
           bornes viennent d'une ligne qui porte la clé ; sinon il reste « relu par le nom ». */
        if (cle && ev.de === cle && Number.isFinite(depuis) && ev.q >= depuis)
          segs.push({ cle, duree: ev.q - depuis, fin: ev.q, src: (src === 'cle' && ev.src === 'cle') ? 'cle' : 'nom' });
        else if (cle && ev.de !== cle) discordants++;
        cle = ev.vers || ''; depuis = ev.q; src = ev.src;
      });
    });
    const par = new Map();
    let retenus = 0, parCle = 0, parNom = 0;
    segs.forEach(s => {
      if (!dans(s.fin)) return;
      retenus++; if (s.src === 'cle') parCle++; else parNom++;
      if (!par.has(s.cle)) par.set(s.cle, []);
      par.get(s.cle).push(s.duree / JOUR);
    });
    return { par, inconnus, discordants, segments: segs.length, retenus, parCle, parNom };
  }
  /* La phrase qui sépare ce qui est mesuré de ce qui est relu : Mehdi doit la lire d'un coup d'œil. */
  function texteMesure(du) {
    if (!du.retenus) return '';
    return du.retenus + ' passage' + (du.retenus > 1 ? 's' : '') + ' compté' + (du.retenus > 1 ? 's' : '') + ' : '
      + du.parCle + ' par la clé d’étape enregistrée dans le journal (exact, quel que soit le nom donné depuis) · '
      + du.parNom + ' relu' + (du.parNom > 1 ? 's' : '') + ' dans le texte de lignes anciennes, qui n’avaient pas encore la clé.';
  }

  /* ---------- résultats par membre ---------- */
  function parMembre(b) {
    const eq = equipe();
    if (!eq) return null;
    const comm = eq.role === 'commercial';
    const vus = comm ? eq.ms.filter(m => m.id === eq.moi) : eq.ms;
    const rdvFixes = (ids) => evenements().filter(e => e && e.type === 'note' && typeof e.texte === 'string' && /^Rendez-vous fixé/.test(e.texte)
      && Number.isFinite(e.quand) && e.quand >= b.deb && e.quand < b.fin && ids.has(e.contact)).length;
    const ligne = (id, nom, couleur, role) => {
      const cs = contacts().filter(c => eq.assigne(c) === id);
      const ids = new Set(cs.map(c => c.id));
      const sig = signesDuMois(cs, b);
      const devis = cs.filter(c => c.projet && c.projet.devisEnvoi && (() => { const t = jourIso(c.projet.devisEnvoi); return t >= b.deb && t < b.fin; })()).length;
      return { id, nom, couleur, role, contacts: cs.length, rdv: rdvFixes(ids), devis, signes: sig.length, ca: texteDevises(parDevise(sig)) || '—' };
    };
    const lignes = vus.map(m => ligne(m.id, m.nom, m.couleur, m.role));
    if (!comm) { const na = contacts().filter(c => !eq.assigne(c)); if (na.length) lignes.push(ligne('', 'Non attribués', '#9aa396', '')); }
    return { lignes, comm };
  }

  /* ---------- bloc « Objectifs du mois » (tableau de bord et Analytics) ---------- */
  function htmlObjectifs(compact) {
    const s = etat(cleMois(Date.now()));
    if (!s.defini) {
      return '<section class="bloc ob-obj"><h2>Objectifs du mois</h2>' +
        '<p class="vide ob-p">Aucun objectif fixé : rien n’est affiché plutôt qu’une barre vide. ' +
        'Fixe un objectif de chiffre signé et de nouveaux clients par mois dans <a class="ob-lien" href="#/reglages">Réglages</a>.</p></section>';
    }
    const l = [];
    s.lignes.forEach(x => l.push('<div class="ligne ob-l"><div class="ligne__t ob-l__t"><b>' + E(x.devise) + ' · ' + montant(x.fait, x.devise) + ' sur ' + montant(x.cible, x.devise) +
      ' <span class="tag' + (x.pct >= 100 ? ' tag--lime' : '') + '">' + x.pct + ' %</span></b>' + barre(x.pct) +
      '<small class="mono ob-mono">' + E(texteRythme(x, s.r, x.devise)) + '</small></div></div>'));
    if (s.clients) l.push('<div class="ligne ob-l"><div class="ligne__t ob-l__t"><b>Nouveaux clients · ' + s.clients.fait + ' sur ' + s.clients.cible +
      ' <span class="tag' + (s.clients.pct >= 100 ? ' tag--lime' : '') + '">' + s.clients.pct + ' %</span></b>' + barre(s.clients.pct) +
      '<small class="mono ob-mono">' + E(texteRythme(s.clients, s.r, '')) + '</small></div></div>');
    const notes = [];
    if (s.comm) notes.push('Rôle commercial : les chiffres ne portent que sur tes contacts et ceux que personne ne suit ; l’objectif affiché est celui de l’espace.');
    if (s.hors.length) notes.push('Signé sans objectif fixé dans cette devise : ' + s.hors.join(' · ') + '.');
    if (s.sansDate) notes.push(s.sansDate + ' client' + (s.sansDate > 1 ? 's' : '') + ' signé' + (s.sansDate > 1 ? 's' : '') + ' sans date de signature : non rattaché' + (s.sansDate > 1 ? 's' : '') + ' à un mois. Repasse la fiche à l’étape « ' + E(nomEtapeSimple('signe')) + ' » pour dater la signature.');
    return '<section class="bloc ob-obj"><h2>Objectifs · ' + E(s.b.nom) + (s.comm ? ' <span class="tag">mes chiffres</span>' : '') + '</h2>' +
      (compact ? '' : '<p class="vide ob-p">Mesuré sur les contacts signés du mois (date de signature). Le rythme nécessaire est un calcul, jamais une prévision.</p>') +
      '<div class="liste">' + l.join('') + '</div>' +
      (notes.length ? '<p class="mono ob-notes">' + notes.map(x => E(x)).join('<br>') + '</p>' : '') + '</section>';
  }
  const nomEtapeSimple = k => { const e = etapesToutes().find(x => x[0] === k); return e ? e[1] : k; };

  /* ---------- bloc « Durée du cycle » (Analytics) ---------- */
  function htmlCycle() {
    const j = periode(), p = perimetre(), dans = t => dansP(t, j);
    const cy = cycle(p.cs, dans);
    const ids = p.comm ? new Set(p.cs.map(c => c.id)) : null;
    const du = dureesEtapes(ids, dans);
    const lib = j ? 'sur ' + j + ' jours' : 'depuis le début';
    const haut = cy.n
      ? '<div class="kpi ob-kpi"><span class="mono">Création → signature, moyenne</span><b>' + jr(cy.moyenne) + '</b><small>' + cy.n + ' client' + (cy.n > 1 ? 's' : '') + ' signé' + (cy.n > 1 ? 's' : '') + ' ' + lib + '</small></div>' +
        '<div class="kpi ob-kpi"><span class="mono">Création → signature, médiane</span><b>' + jr(cy.mediane) + '</b><small>mesuré, moitié au-dessus moitié en dessous</small></div>'
      : '<div class="kpi ob-kpi ob-kpi--non"><span class="mono">Création → signature</span><b>non mesurable</b><small>aucun client signé avec une date de signature ' + lib + ' : passe une fiche à l’étape « ' + E(nomEtapeSimple('signe')) + ' » pour que la date soit enregistrée</small></div>';
    const lignes = etapesVues().filter(([k]) => k !== 'perdu').map(([k, n]) => {
      const l = du.par.get(k) || [];
      return '<tr><td>' + E(n) + '</td>' + (l.length
        ? '<td class="ob-num">' + E(jr(moy(l))) + '</td><td class="ob-num">' + E(jr(med(l))) + '</td><td class="ob-num">' + l.length + '</td>'
        : '<td class="ob-non" colspan="3">non mesurable · aucun passage terminé par cette étape n’est enregistré ' + lib + '</td>') + '</tr>';
    }).join('');
    const notes = ['Temps par étape : reconstitué à partir des lignes d’étape du journal. Depuis le 08/12 chaque ligne porte la clé de l’étape, et la mesure est exacte même si l’étape est renommée ensuite ; les lignes plus anciennes n’ont que le nom affiché et sont relues. Seuls les passages terminés sont comptés (une étape en cours ne l’est pas), et les contacts d’avant la mise en place du journal n’en ont aucun.'];
    if (du.inconnus) notes.push(du.inconnus + ' ancienne ligne' + (du.inconnus > 1 ? 's' : '') + ' d’étape porte' + (du.inconnus > 1 ? 'nt' : '') + ' un nom qui ne correspond plus à aucune étape (renommée ou supprimée depuis) et n’a' + (du.inconnus > 1 ? 'ient' : 'it') + ' pas encore la clé : non rattachée' + (du.inconnus > 1 ? 's' : '') + ', aucun chiffre n’est deviné à sa place.');
    if (du.discordants) notes.push(du.discordants + ' passage' + (du.discordants > 1 ? 's' : '') + ' ne s’enchaîne' + (du.discordants > 1 ? 'nt' : '') + ' pas avec la ligne précédente du journal (changement de pipeline, étape forcée) : écarté' + (du.discordants > 1 ? 's' : '') + ' plutôt que compté à moitié.');
    if (cy.sansDate) notes.push(cy.sansDate + ' client' + (cy.sansDate > 1 ? 's' : '') + ' signé' + (cy.sansDate > 1 ? 's' : '') + ' sans date de création ou de signature : hors du calcul.');
    if (cy.incoherents) notes.push(cy.incoherents + ' fiche' + (cy.incoherents > 1 ? 's' : '') + ' avec une signature antérieure à la création : écartée' + (cy.incoherents > 1 ? 's' : '') + '.');
    if (p.comm) notes.push('Rôle commercial : calculé sur tes seuls contacts.');
    return '<section class="bloc ob-cy"><h2>Durée du cycle' + (p.comm ? ' <span class="tag">mes chiffres</span>' : '') + '</h2>' +
      '<div class="kpis ob-kpis">' + haut + '</div>' +
      '<div class="ob-tableau"><table class="table"><thead><tr><th>Étape</th><th>Temps moyen</th><th>Médiane</th><th>Passages</th></tr></thead><tbody>' + lignes + '</tbody></table></div>' +
      (du.retenus ? '<p class="ob-mesure" data-ob-mesure><b>' + du.parCle + '</b> mesuré' + (du.parCle > 1 ? 's' : '') + ' par la clé d’étape du journal, <b>' + du.parNom + '</b> relu' + (du.parNom > 1 ? 's' : '') + ' dans le texte d’anciennes lignes.</p>' : '') +
      '<p class="mono ob-notes">' + notes.map(x => E(x)).join('<br>') + '</p></section>';
  }

  /* ---------- bloc « Résultats par membre » (Analytics) ---------- */
  function htmlMembres() {
    const b = moisChoisi(), m = parMembre(b);
    if (!m) return '';
    const l = m.lignes.map(x => '<tr><td><span class="ob-point" style="--ob-c:' + E(x.couleur) + '"></span>' + E(x.nom) + '</td><td class="ob-num">' + x.contacts + '</td><td class="ob-num">' + x.rdv + '</td><td class="ob-num">' + x.devis + '</td><td class="ob-num">' + x.signes + '</td><td class="ob-num">' + E(x.ca) + '</td></tr>').join('');
    return '<section class="bloc ob-eq"><h2>Résultats par membre · ' + E(b.nom) + (m.comm ? ' <span class="tag">mes chiffres</span>' : '') + '</h2>' +
      '<p class="vide ob-p">Contacts attribués (compte actuel), rendez-vous fixés, devis envoyés, clients signés et chiffre signé sur le mois choisi.' +
      (m.comm ? ' En rôle commercial, seule ta ligne s’affiche.' : '') + '</p>' +
      '<div class="ob-tableau"><table class="table"><thead><tr><th>Membre</th><th>Contacts</th><th>RDV fixés</th><th>Devis</th><th>Signés</th><th>Chiffre signé</th></tr></thead><tbody>' + l + '</tbody></table></div></section>';
  }

  /* ---------- barre du rapport mensuel (Analytics) ---------- */
  function htmlBarreRapport() {
    const b = moisChoisi();
    return '<section class="bloc ob-bar"><h2>Rapport mensuel</h2>' +
      '<p class="vide ob-p">Le bilan d’un mois : objectifs tenus ou non, chiffre, entonnoir, cycle et résultats par membre. Imprimable sur une feuille A4 et exportable en CSV.</p>' +
      '<div class="actions ob-bar__a"><select class="champ" data-ob-mois aria-label="Mois du rapport">' +
      listeMois().map(x => '<option value="' + E(x.cle) + '"' + (x.cle === b.cle ? ' selected' : '') + '>' + E(x.nom) + '</option>').join('') +
      '</select><button type="button" class="btn btn--lime" data-ob-rapport>Ouvrir le rapport</button>' +
      '<button type="button" class="btn" data-ob-csv>Exporter en CSV</button></div></section>';
  }

  /* ---------- le rapport mensuel ---------- */
  function donneesRapport(cle) {
    const b = bornes(cle), s = etat(cle), p = perimetre();
    const dans = t => t >= b.deb && t < b.fin;
    const crees = p.cs.filter(c => Number.isFinite(c.cree) && dans(c.cree));
    const vivants = crees.filter(c => c.etape !== 'perdu');
    const palier = k => vivants.filter(c => rgC(c, c.etape) >= rgC(c, k)).length;
    let pros = true; try { pros = typeof modules === 'function' ? modules().prospection !== false : true; } catch (e) {}
    const ent = [{ l: 'Contacts créés dans le mois', v: crees.length }]
      .concat(pros ? [{ l: 'Contactés', v: palier('contacte') }, { l: 'Ont répondu', v: palier('nouveau') }] : [{ l: 'Demandes reçues', v: palier('nouveau') }])
      .concat([{ l: nomEtapeSimple('rdv'), v: palier('rdv') }, { l: nomEtapeSimple('devis'), v: palier('devis') }, { l: 'Signés', v: palier('signe') }]);
    const cy = cycle(p.cs, dans);
    const du = dureesEtapes(p.comm ? new Set(p.cs.map(c => c.id)) : null, dans);
    return { b, s, ent, perdus: crees.filter(c => c.etape === 'perdu').length, cy, du, membres: parMembre(b), comm: p.comm, caMois: texteDevises(s.ca) || '0', devisMois: p.cs.filter(c => c.projet && c.projet.devisEnvoi && dans(jourIso(c.projet.devisEnvoi))).length };
  }
  function htmlFeuille(R) {
    const ent = R.s.o;
    const objLignes = [];
    R.s.lignes.forEach(x => objLignes.push('<tr><td>Chiffre signé ' + E(x.devise) + '</td><td class="ob-num">' + E(montant(x.cible, x.devise)) + '</td><td class="ob-num">' + E(montant(x.fait, x.devise)) + '</td><td class="ob-num">' + x.pct + ' %</td><td class="ob-num">' + (x.reste ? 'non tenu' : 'tenu') + '</td></tr>'));
    if (R.s.clients) objLignes.push('<tr><td>Nouveaux clients</td><td class="ob-num">' + R.s.clients.cible + '</td><td class="ob-num">' + R.s.clients.fait + '</td><td class="ob-num">' + R.s.clients.pct + ' %</td><td class="ob-num">' + (R.s.clients.reste ? 'non tenu' : 'tenu') + '</td></tr>');
    const etapesAvecDonnees = etapesVues().filter(([k]) => k !== 'perdu' && (R.du.par.get(k) || []).length).slice(0, 8);
    const nomEspace = (() => { try { return ((reg().identite || {}).entreprise || '').trim(); } catch (e) { return ''; } })();
    return '<article class="ob-feuille" aria-label="Rapport mensuel">' +
      '<header class="obf-tete"><p class="obf-sur">Rapport mensuel' + (nomEspace ? ' · ' + E(nomEspace) : '') + '</p><h1>' + E(R.b.nom) + '</h1>' +
      '<p class="obf-note">Tous les chiffres sont calculés sur les données de cet espace. Aucune projection.' + (R.comm ? ' Rôle commercial : périmètre limité à tes contacts.' : '') + '</p></header>' +
      '<section class="obf-s"><h2>Objectifs</h2>' + (objLignes.length
        ? '<table class="obf-t"><thead><tr><th>Objectif</th><th>Cible</th><th>Réalisé</th><th>%</th><th>Tenu ?</th></tr></thead><tbody>' + objLignes.join('') + '</tbody></table>'
        : '<p class="obf-vide">Aucun objectif fixé pour ce mois : rien à comparer.</p>') + '</section>' +
      '<section class="obf-s"><h2>Chiffre du mois</h2><ul class="obf-ul">' +
      '<li>Chiffre signé : <b>' + E(R.caMois) + '</b> · ' + R.s.sig.length + ' client' + (R.s.sig.length > 1 ? 's' : '') + '</li>' +
      '<li>Devis envoyés dans le mois : <b>' + R.devisMois + '</b></li>' +
      (R.s.hors.length ? '<li>Signé dans une devise sans objectif : ' + E(R.s.hors.join(' · ')) + '</li>' : '') +
      (R.s.sansDate ? '<li>' + R.s.sansDate + ' client(s) signé(s) sans date de signature : hors du mois</li>' : '') +
      '</ul></section>' +
      '<section class="obf-s"><h2>Entonnoir des contacts créés en ' + E(R.b.nom) + '</h2>' +
      '<p class="obf-note">Compté sur l’étape actuelle de chaque contact, comme la page Analytics. ' + R.perdus + ' perdu(s).</p>' +
      '<table class="obf-t"><thead><tr><th>Étape atteinte</th><th>Contacts</th><th>De l’étape précédente</th></tr></thead><tbody>' +
      R.ent.map((e, i) => '<tr><td>' + E(e.l) + '</td><td class="ob-num">' + e.v + '</td><td class="ob-num">' + (i ? (R.ent[i - 1].v ? Math.round(100 * e.v / R.ent[i - 1].v) + ' %' : '—') : '—') + '</td></tr>').join('') +
      '</tbody></table></section>' +
      '<section class="obf-s"><h2>Durée du cycle</h2>' +
      (R.cy.n
        ? '<p class="obf-ligne">Création → signature : moyenne <b>' + E(jr(R.cy.moyenne)) + '</b> · médiane <b>' + E(jr(R.cy.mediane)) + '</b> · sur ' + R.cy.n + ' client(s) signé(s) ce mois.</p>'
        : '<p class="obf-ligne">Création → signature : <b>non mesurable</b> — aucun client signé avec une date de signature dans ce mois.</p>') +
      (etapesAvecDonnees.length
        ? '<table class="obf-t"><thead><tr><th>Étape</th><th>Temps moyen</th><th>Médiane</th><th>Passages</th></tr></thead><tbody>' +
          etapesAvecDonnees.map(([k, n]) => { const l = R.du.par.get(k); return '<tr><td>' + E(n) + '</td><td class="ob-num">' + E(jr(moy(l))) + '</td><td class="ob-num">' + E(jr(med(l))) + '</td><td class="ob-num">' + l.length + '</td></tr>'; }).join('') +
          '</tbody></table>'
        : '<p class="obf-vide">Temps par étape : non mesurable pour ce mois — aucun passage d’étape terminé n’y est enregistré.</p>') +
      (texteMesure(R.du) ? '<p class="obf-note">' + E(texteMesure(R.du)) + '</p>' : '') +
      '</section>' +
      (R.membres
        ? '<section class="obf-s"><h2>Résultats par membre</h2><table class="obf-t"><thead><tr><th>Membre</th><th>Contacts</th><th>RDV fixés</th><th>Devis</th><th>Signés</th><th>Chiffre signé</th></tr></thead><tbody>' +
          R.membres.lignes.slice(0, 13).map(x => '<tr><td>' + E(x.nom) + '</td><td class="ob-num">' + x.contacts + '</td><td class="ob-num">' + x.rdv + '</td><td class="ob-num">' + x.devis + '</td><td class="ob-num">' + x.signes + '</td><td class="ob-num">' + E(x.ca) + '</td></tr>').join('') +
          '</tbody></table></section>'
        : '<section class="obf-s"><h2>Résultats par membre</h2><p class="obf-vide">Le module équipe n’est pas utilisé : aucune répartition à montrer.</p></section>') +
      '<footer class="obf-pied">Rapport établi le ' + E(new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })) + ' · TopMove</footer>' +
      '</article>';
  }
  function ouvrirRapport() {
    fermerRapport(true);
    const R = donneesRapport(moisChoisi().cle);
    OB.retour = document.activeElement;
    const el = document.createElement('div');
    el.className = 'ob-rap';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Rapport mensuel');
    el.innerHTML = '<header class="ob-rap__barre"><div class="ob-rap__t"><p class="mono">Rapport mensuel</p><h2>' + E(R.b.nom) + '</h2></div>' +
      '<div class="actions"><button type="button" class="btn" data-ob-fermer aria-label="Fermer le rapport">✕</button>' +
      '<button type="button" class="btn" data-ob-csv>CSV</button>' +
      '<button type="button" class="btn btn--lime" data-ob-imprimer>Imprimer</button></div></header>' +
      '<div class="ob-rap__corps">' + htmlFeuille(R) + '</div>';
    document.body.appendChild(el);
    document.body.classList.add('ob-ouvert');
    const app = $('.app'); if (app) app.inert = true;
    const f = $('[data-ob-fermer]', el); if (f) f.focus({ preventScroll: true });
  }
  function fermerRapport(silencieux) {
    const el = $('.ob-rap');
    if (!el) return false;
    el.remove();
    document.body.classList.remove('ob-ouvert');
    const app = $('.app'); if (app) app.inert = false;
    if (!silencieux && OB.retour && document.contains(OB.retour)) { try { OB.retour.focus({ preventScroll: true }); } catch (e) {} }
    OB.retour = null;
    return true;
  }
  function imprimer() {
    const avant = document.title;
    document.title = ('Rapport ' + moisChoisi().nom).replace(/[\\/:*?"<>|]+/g, ' ').trim();
    const remettre = () => { document.title = avant; window.removeEventListener('afterprint', remettre); };
    window.addEventListener('afterprint', remettre);
    window.print();
  }

  /* ---------- export CSV ----------
     Même garde qu'exporterCSV d'app.js : une cellule qui commence par = + - @ (ou une tabulation,
     ou un retour chariot) est désamorcée, sinon un tableur l'exécute comme une formule. */
  function exporter() {
    const R = donneesRapport(moisChoisi().cle);
    const q = x => { let v = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const L = [['Section', 'Ligne', 'Cible', 'Mesuré', 'Détail']];
    R.s.lignes.forEach(x => L.push(['Objectifs', 'Chiffre signé ' + x.devise, x.cible, x.fait, x.pct + ' % · ' + (x.reste ? 'non tenu' : 'tenu')]));
    if (R.s.clients) L.push(['Objectifs', 'Nouveaux clients', R.s.clients.cible, R.s.clients.fait, R.s.clients.pct + ' % · ' + (R.s.clients.reste ? 'non tenu' : 'tenu')]);
    if (!R.s.lignes.length && !R.s.clients) L.push(['Objectifs', 'Aucun objectif fixé', '', '', '']);
    L.push(['Chiffre', 'Chiffre signé du mois', '', R.caMois, R.s.sig.length + ' client(s)']);
    L.push(['Chiffre', 'Devis envoyés dans le mois', '', R.devisMois, '']);
    if (R.s.sansDate) L.push(['Chiffre', 'Signés sans date de signature', '', R.s.sansDate, 'non rattachés à un mois']);
    R.ent.forEach((e, i) => L.push(['Entonnoir', e.l, '', e.v, i ? (R.ent[i - 1].v ? Math.round(100 * e.v / R.ent[i - 1].v) + ' % de l’étape précédente' : '') : '']));
    L.push(['Entonnoir', 'Perdus parmi les contacts créés', '', R.perdus, '']);
    L.push(['Cycle', 'Création → signature, moyenne', '', R.cy.n ? jr(R.cy.moyenne) : 'non mesurable', R.cy.n + ' client(s) mesuré(s)']);
    L.push(['Cycle', 'Création → signature, médiane', '', R.cy.n ? jr(R.cy.mediane) : 'non mesurable', '']);
    etapesVues().filter(([k]) => k !== 'perdu').forEach(([k, n]) => {
      const l = R.du.par.get(k) || [];
      L.push(['Cycle', 'Temps dans « ' + n + ' »', '', l.length ? jr(moy(l)) : 'non mesurable', l.length ? l.length + ' passage(s) terminé(s) · médiane ' + jr(med(l)) : 'aucun passage terminé enregistré']);
    });
    if (R.du.retenus) {
      L.push(['Cycle', 'Passages mesurés par la clé d’étape', '', R.du.parCle, 'exact : la ligne du journal porte la clé']);
      L.push(['Cycle', 'Passages relus dans le texte', '', R.du.parNom, 'anciennes lignes, sans clé : le nom affiché a été relu']);
    }
    if (R.du.inconnus) L.push(['Cycle', 'Anciennes lignes non rattachées', '', R.du.inconnus, 'nom d’étape qui n’existe plus et pas de clé']);
    if (R.du.discordants) L.push(['Cycle', 'Passages écartés', '', R.du.discordants, 'la ligne du journal ne s’enchaîne pas avec la précédente']);
    if (R.membres) R.membres.lignes.forEach(x => L.push(['Membres', x.nom, '', x.signes + ' signé(s)', x.contacts + ' contact(s) · ' + x.rdv + ' RDV fixé(s) · ' + x.devis + ' devis · ' + x.ca]));
    else L.push(['Membres', 'Module équipe non utilisé', '', '', '']);
    tele(prefixe() + '-rapport-' + R.b.cle + '.csv', '﻿' + L.map(r => r.map(q).join(';')).join('\n'), 'text/csv');
    dis('Rapport de ' + R.b.nom + ' exporté (' + (L.length - 1) + ' lignes)');
  }

  /* ---------- réglages ---------- */
  function htmlReglages() {
    const o = lire(), vues = devisesVues();
    const toutes = [...new Set([...vues, ...Object.keys(o.ca)])].sort();
    const ligne = d => '<label class="ob-champ"><span class="mono">Chiffre signé par mois · ' + E(d) + (vues.includes(d) ? '' : ' (devise plus proposée)') + '</span>' +
      '<input class="champ" type="number" min="0" step="100" max="' + MAX_CA + '" data-ob-ca="' + E(d) + '" value="' + (o.ca[d] || '') + '" placeholder="0 = aucun objectif"></label>';
    return '<section class="bloc ob-reg" id="objectifs"><h2>Objectifs mensuels</h2>' +
      '<p class="vide ob-reg__intro">Un objectif par mois. À 0 ou vide, aucune barre ni aucun pourcentage ne s’affiche : le CRM ne montre rien plutôt qu’un chiffre creux. ' +
      'Le suivi se lit sur le tableau de bord et dans Analytics, et le rapport mensuel dit s’il a été tenu.</p>' +
      '<div class="ob-reg__grille">' + toutes.map(ligne).join('') +
      '<label class="ob-champ"><span class="mono">Nouveaux clients par mois</span>' +
      '<input class="champ" type="number" min="0" step="1" max="' + MAX_CLIENTS + '" data-ob-clients value="' + (o.clients || '') + '" placeholder="0 = aucun objectif"></label></div>' +
      '<p class="mono ob-notes">Un client est compté au mois de sa date de signature. Les devises proposées se règlent plus haut, dans « Personnalisation de ton CRM ».</p></section>';
  }

  /* ---------- injections ---------- */
  function injecter(vue) {
    const v = $('#vue'); if (!v) return;
    if (vue === 'reglages') { if (!$('.ob-reg', v)) v.insertAdjacentHTML('beforeend', htmlReglages()); return; }
    if (vue === 'tableau') {
      if ($('.ob-obj', v)) return;
      const k = $('.kpis', v);
      if (k) k.insertAdjacentHTML('afterend', htmlObjectifs(true)); else v.insertAdjacentHTML('beforeend', htmlObjectifs(true));
      return;
    }
    if (vue !== 'analytics' || $('.ob-obj', v)) return;
    const k = $('.kpis', v);
    if (k) k.insertAdjacentHTML('afterend', htmlObjectifs(false)); else v.insertAdjacentHTML('beforeend', htmlObjectifs(false));
    /* les blocs d'analyse se posent juste avant le journal de l'espace, qui reste le dernier */
    const bas = htmlCycle() + htmlMembres() + htmlBarreRapport();
    const jrn = $$('#vue section.bloc').find(s => $('h2', s) && /^\s*Journal de l’espace/.test($('h2', s).textContent.replace(/'/g, '’')));
    if (jrn) jrn.insertAdjacentHTML('beforebegin', bas); else v.insertAdjacentHTML('beforeend', bas);
  }

  /* ---------- branchements ---------- */
  CRM.on('chargement', reparer);
  reparer();
  CRM.on('rendu', ({ vue }) => {
    if (!D || typeof D !== 'object' || !Array.isArray(D.contacts)) return;
    if (!charges) reparer();
    injecter(vue);
  });

  /* Un seul écouteur délégué par type (CSP : aucun gestionnaire dans le HTML). */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ob-rapport],[data-ob-fermer],[data-ob-csv],[data-ob-imprimer]');
    if (!t || t.disabled) return;
    if (t.hasAttribute('data-ob-rapport')) ouvrirRapport();
    else if (t.hasAttribute('data-ob-fermer')) fermerRapport();
    else if (t.hasAttribute('data-ob-csv')) exporter();
    else if (t.hasAttribute('data-ob-imprimer')) imprimer();
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (!t || !t.dataset || t.disabled) return;
    if (t.dataset.obCa !== undefined) {
      const d = String(t.dataset.obCa);
      if (!/^[A-Z]{3}$/.test(d) || !devisesConnues().includes(d)) { dis('Devise inconnue : objectif refusé'); refaire(); return; }
      const brut = t.value.trim();
      const n = brut === '' ? 0 : nombre(brut, MAX_CA);
      if (n === null) { dis('Objectif refusé : il faut un nombre entre 0 et ' + MAX_CA.toLocaleString('fr-FR')); refaire(); return; }
      ecrire(o => { if (n) o.ca[d] = n; else delete o.ca[d]; });
      dis(n ? 'Objectif ' + d + ' : ' + montant(n, d) + ' par mois' : 'Objectif ' + d + ' retiré');
      return;
    }
    if (t.dataset.obClients !== undefined) {
      const brut = t.value.trim();
      const n = brut === '' ? 0 : nombre(brut, MAX_CLIENTS);
      if (n === null) { dis('Objectif refusé : il faut un nombre entier entre 0 et ' + MAX_CLIENTS.toLocaleString('fr-FR')); refaire(); return; }
      ecrire(o => { o.clients = n; });
      dis(n ? 'Objectif : ' + n + ' nouveau' + (n > 1 ? 'x' : '') + ' client' + (n > 1 ? 's' : '') + ' par mois' : 'Objectif de nouveaux clients retiré');
      return;
    }
    if (t.dataset.obMois !== undefined) {
      OB.mois = /^\d{4}-\d{2}$/.test(t.value) ? t.value : '';
      if ($('.ob-rap')) ouvrirRapport(); else refaire();
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.ob-rap')) { e.stopPropagation(); fermerRapport(); } });

  /* Accès en lecture pour les tests et pour d'autres modules. */
  window.Objectifs = {
    lire, valider, etat, cycle, dureesEtapes, parMembre, carteNoms, perimetre,
    mois: () => moisChoisi(), choisirMois: c => { OB.mois = /^\d{4}-\d{2}$/.test(c) ? c : ''; },
    rapport: cle => donneesRapport(cle || moisChoisi().cle),
    ouvrir: ouvrirRapport, fermer: fermerRapport, exporter,
    charges: () => charges
  };
})();
