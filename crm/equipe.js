/* CRM Weskale · module « Équipe » (equipe.js, chargé après app.js).
   Plusieurs personnes dans un même espace, avec des rôles et l'attribution des contacts.
   Tout est local : personne ne se connecte, celui qui utilise l'app dit qui il est (« Je suis »).
   Les rôles sont donc une discipline de travail partagée, pas une sécurité : qui peut ouvrir
   cet espace peut se déclarer patron. C'est écrit dans les réglages, sous le sélecteur.

   Utilise les globales d'app.js : D, esc, uid, sauver, journal, route, toast, fmtMontant, ETAPES, CRM ;
   et, seulement si elles existent (lecture défensive) : FERMES, devisExpire, etatArgent, contactsFiltres, FP, FC.

   Données écrites, et elles seules :
     D.reglages.equipe = { membres: [{ id, nom, role, couleur }], moi: '<id>' }
     c.assigne = '<id d'un membre>' (absent = non attribué)
   Rôles : patron (tout) · commercial (ses contacts et les non attribués, pas de suppression ni de réglages)
           · lecture (voit tout, ne modifie rien).
   Règle première : équipe absente ou à un seul membre = l'app est exactement comme avant,
   seul le bloc de réglages s'affiche (il est le seul endroit d'où créer l'équipe). */
(function () {
  'use strict';
  if (!window.CRM) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const JOUR = 864e5;
  const MAX_MEMBRES = 12, MAX_NOM = 40;
  const ROLES = [['patron', 'Patron'], ['commercial', 'Commercial'], ['lecture', 'Lecture seule']];
  const NOM_ROLE = { patron: 'Patron', commercial: 'Commercial', lecture: 'Lecture seule' };
  const COULEURS = ['#c8f751', '#6cc8ff', '#ff9f5e', '#b98cff', '#5fe3a1', '#ff7ba8', '#ffd75e', '#7ee8d8', '#ff6b5e', '#a8b39a', '#8ab4ff', '#d9a66c'];
  const HEX = /^#[0-9a-f]{6}$/, ID_OK = /^[\w-]{1,64}$/;
  const FERMES_DEFAUT = ['perdu', 'livre', 'suivi'];
  const debutJ = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

  /* Affichage seulement, jamais enregistré : filtre par membre de la liste des contacts. */
  const EQ = { filtre: '' };

  /* ---------- lecture et validation des données ----------
     nettoyerReglages() laisse passer la clé « equipe » sans la valider : on la valide ici,
     à chaque lecture, et une donnée corrompue est ignorée plutôt que de faire planter l'app. */
  function brut() { const r = D && D.reglages; return r && typeof r === 'object' && !Array.isArray(r) ? r.equipe : undefined; }
  function lireEquipe() {
    const e = brut();
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
    const vus = new Set();
    const membres = (Array.isArray(e.membres) ? e.membres : []).filter(m => m && typeof m === 'object' && !Array.isArray(m))
      .map((m, i) => ({
        id: typeof m.id === 'string' && ID_OK.test(m.id) ? m.id : '',
        nom: String(m.nom ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOM) || 'Sans nom',
        role: ROLES.some(([k]) => k === m.role) ? m.role : 'commercial',
        couleur: typeof m.couleur === 'string' && HEX.test(m.couleur.toLowerCase()) ? m.couleur.toLowerCase() : COULEURS[i % COULEURS.length]
      }))
      .filter(m => m.id && !vus.has(m.id) && (vus.add(m.id), true))
      .slice(0, MAX_MEMBRES);
    if (!membres.length) return null;
    if (!membres.some(m => m.role === 'patron')) membres[0].role = 'patron';   /* un espace garde toujours un patron */
    const moi = typeof e.moi === 'string' && membres.some(m => m.id === e.moi) ? e.moi : membres[0].id;
    return { membres, moi };
  }
  /* Au chargement : la version validée remplace la version enregistrée, et les attributions
     qui pointent vers un membre disparu sont effacées. Rien n'est créé si la clé est absente. */
  let charges = 0;   /* nombre de validations faites : repère de l'état prêt, lu par le banc */
  function reparer() {
    if (!D || typeof D !== 'object' || !Array.isArray(D.contacts)) return;
    charges++;
    if (brut() === undefined) return;
    const e = lireEquipe();
    if (!e) { delete D.reglages.equipe; libererTous(new Set()); sauver(); return; }
    D.reglages.equipe = e;
    libererTous(new Set(e.membres.map(m => m.id)));
    sauver();
  }
  function libererTous(ids) {
    (Array.isArray(D.contacts) ? D.contacts : []).forEach(c => {
      if (c && c.assigne !== undefined && (typeof c.assigne !== 'string' || !ids.has(c.assigne))) delete c.assigne;
    });
  }

  const membres = () => (lireEquipe() || { membres: [] }).membres;
  const actif = () => membres().length > 1;
  const monId = () => { const e = lireEquipe(); return e ? e.moi : ''; };
  const membre = id => membres().find(m => m.id === id) || null;
  function role() { if (!actif()) return 'patron'; const m = membre(monId()); return m ? m.role : 'patron'; }
  /* Un commercial ne voit que ses contacts et ceux que personne ne suit encore. */
  function visible(c) { return role() !== 'commercial' || !c.assigne || c.assigne === monId(); }
  const assigneDe = c => (c && typeof c.assigne === 'string' && membre(c.assigne)) ? c.assigne : '';

  /* ---------- emprunts défensifs à app.js ---------- */
  const fermes = () => (typeof FERMES !== 'undefined' && Array.isArray(FERMES)) ? FERMES : FERMES_DEFAUT;
  const expire = c => { try { return typeof devisExpire === 'function' && !!devisExpire(c); } catch (e) { return false; } };
  const argentDe = c => { try { return typeof etatArgent === 'function' ? (etatArgent(c) || []) : []; } catch (e) { return []; } };
  const filtresApp = () => { try { return typeof contactsFiltres === 'function' ? contactsFiltres() : D.contacts; } catch (e) { return D.contacts; } };
  const fp = () => (typeof FP !== 'undefined' && FP && typeof FP === 'object') ? FP : { source: '', pays: '' };
  const okFp = c => { const f = fp(); return (!f.source || c.source === f.source) && (!f.pays || c.pays === f.pays); };
  /* Même règle que totauxPipeline() d'app.js : affaires ouvertes, devis non expirés. */
  function totaux(cs) {
    const t = {};
    cs.filter(c => !fermes().includes(c.etape) && c.valeur && !expire(c)).forEach(c => t[c.devise] = (t[c.devise] || 0) + Number(c.valeur));
    return Object.entries(t).map(([d, v]) => fmtMontant(v, d)).join(' · ') || '0';
  }
  const mesVisibles = () => D.contacts.filter(visible);
  const contactDe = id => D.contacts.find(c => c.id === id);

  /* ---------- pastille d'un membre (compact = point de couleur seul) ---------- */
  function pastille(id, compact) {
    const m = membre(id); if (!m) return '';
    return '<span class="eq-pas' + (compact ? ' eq-pas--seule' : '') + '" style="--eq-c:' + esc(m.couleur) + '" title="Attribué à ' + esc(m.nom) + '">' +
      '<i class="eq-pas__p" aria-hidden="true"></i><span class="eq-pas__n">' + esc(m.nom) + '</span></span>';
  }

  /* ---------- réglages : le bloc « Équipe » ---------- */
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.eq-reg', vue)) return;
    const e = lireEquipe(), ms = e ? e.membres : [];
    const patrons = ms.filter(m => m.role === 'patron').length;
    const nbDe = id => D.contacts.filter(c => assigneDe(c) === id).length;
    const ligne = m => {
      const dernier = m.role === 'patron' && patrons < 2;
      return '<div class="ligne eq-m" data-eq-m="' + esc(m.id) + '">' + pastille(m.id, true) +
        '<div class="ligne__t"><input class="champ eq-m__nom" data-eq-nom="' + esc(m.id) + '" value="' + esc(m.nom) + '" maxlength="' + MAX_NOM + '" aria-label="Nom du membre">' +
        '<small>' + nbDe(m.id) + ' contact' + (nbDe(m.id) > 1 ? 's' : '') + (m.id === e.moi ? ' · c’est moi' : '') + (dernier ? ' · dernier patron' : '') + '</small></div>' +
        '<select class="champ eq-m__role" data-eq-role="' + esc(m.id) + '" aria-label="Rôle de ' + esc(m.nom) + '"' + (dernier ? ' disabled title="Le dernier patron ne peut pas être rétrogradé"' : '') + '>' +
        ROLES.map(([k, l]) => '<option value="' + k + '"' + (m.role === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
        '<button type="button" class="mini" data-eq-suppr="' + esc(m.id) + '" aria-label="Supprimer ' + esc(m.nom) + '"' + (dernier ? ' disabled title="Le dernier patron ne peut pas être supprimé"' : '') + '>×</button></div>';
    };
    const html = '<section class="bloc eq-reg" id="equipe"><h2>Équipe <span class="tag">' + ms.length + '</span></h2>' +
      '<p class="vide eq-reg__intro">' + (ms.length > 1
        ? 'Chacun dit qui il est ci-dessous. Un <b>commercial</b> ne voit que ses contacts et ceux que personne ne suit ; un rôle <b>lecture seule</b> voit tout sans rien modifier. Les rôles organisent le travail, ils ne protègent pas les données : qui ouvre cet espace peut se déclarer patron.'
        : 'Tu travailles seul : rien ne change dans le CRM. Ajoute une deuxième personne pour partager cet espace, attribuer les contacts et donner des rôles.') + '</p>' +
      (ms.length ? '<label class="eq-moi"><span class="mono">Je suis</span><select class="champ" data-eq-moi>' +
        ms.map(m => '<option value="' + esc(m.id) + '"' + (m.id === e.moi ? ' selected' : '') + '>' + esc(m.nom) + ' · ' + NOM_ROLE[m.role] + '</option>').join('') + '</select></label>' : '') +
      '<div class="liste eq-reg__liste">' + (ms.map(ligne).join('') || '<p class="vide">Aucun membre.</p>') + '</div>' +
      '<div class="actions eq-reg__ajout">' + (ms.length >= MAX_MEMBRES
        ? '<small class="mono">' + MAX_MEMBRES + ' membres au maximum.</small>'
        : '<input class="champ" data-eq-nouveau placeholder="Nom de la personne" maxlength="' + MAX_NOM + '" aria-label="Nom du nouveau membre"><button type="button" class="btn btn--lime" data-eq-ajout>+ Ajouter un membre</button>') +
      '</div></section>';
    vue.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- fiche contact : « Attribué à » ---------- */
  function injecterFiche(id) {
    if (!actif()) return;
    const vue = $('#vue'); if (!vue || $('.eq-fiche', vue)) return;
    const c = contactDe(id); if (!c) return;
    const etape = $('#vue .champs label [data-champ="etape"]');
    const ancre = etape ? etape.closest('label') : null; if (!ancre) return;
    const cour = assigneDe(c);
    ancre.insertAdjacentHTML('afterend', '<label class="eq-fiche"><span class="mono">Attribué à</span>' +
      '<select class="champ" data-eq-assigne="' + esc(c.id) + '"><option value="">Non attribué</option>' +
      membres().map(m => '<option value="' + esc(m.id) + '"' + (cour === m.id ? ' selected' : '') + '>' + esc(m.nom) + ' · ' + NOM_ROLE[m.role] + '</option>').join('') +
      '</select></label>');
  }

  /* ---------- liste des contacts : colonne, filtre, attribution en lot ---------- */
  function injecterListe() {
    if (!actif()) return;
    const vue = $('#vue'); if (!vue) return;
    /* colonne « Attribué » (après l'étape), pastille sur chaque rangée */
    const tete = $('.table thead tr', vue);
    if (tete && !$('.eq-col', tete) && tete.children[2]) {
      tete.children[2].insertAdjacentHTML('afterend', '<th class="eq-col">Attribué</th>');
      $$('.table tbody tr[data-ouvrir]', vue).forEach(tr => {
        const c = contactDe(tr.dataset.ouvrir);
        if (c && tr.children[2]) tr.children[2].insertAdjacentHTML('afterend', '<td class="eq-col">' + (assigneDe(c) ? pastille(assigneDe(c)) : '<small class="eq-vide">—</small>') + '</td>');
      });
      const vide = $('.table tbody td[colspan]', vue); if (vide) vide.setAttribute('colspan', '8');
    }
    /* filtre par membre : « Mes contacts » en premier choix */
    const f = $('.filtres', vue);
    if (f && !$('[data-eq-filtre]', vue)) {
      const opts = [['moi', 'Mes contacts'], ['', 'Toute l’équipe'], ['-', 'Non attribués']].concat(membres().map(m => [m.id, m.nom]));
      f.insertAdjacentHTML('beforeend', '<select class="champ eq-filtre" data-eq-filtre aria-label="Filtrer par membre de l’équipe">' +
        opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (EQ.filtre === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>');
    }
    /* attribution en lot sur la sélection */
    const barre = $('.barre-sel', vue);
    if (barre && !$('[data-eq-lot]', barre)) {
      barre.insertAdjacentHTML('beforeend', '<select class="champ" data-eq-lot aria-label="Attribuer la sélection"><option value="">Attribuer à…</option>' +
        '<option value="-">Retirer l’attribution</option>' + membres().map(m => '<option value="' + esc(m.id) + '">' + esc(m.nom) + '</option>').join('') + '</select>');
    }
    /* le filtre retire les rangées qui ne correspondent pas */
    if (EQ.filtre) $$('.table tbody tr[data-ouvrir]', vue).forEach(tr => { const c = contactDe(tr.dataset.ouvrir); if (!c || !garde(c)) tr.remove(); });
  }
  function garde(c) {
    if (!EQ.filtre) return true;
    if (EQ.filtre === 'moi') return assigneDe(c) === monId();
    if (EQ.filtre === '-') return !assigneDe(c);
    return assigneDe(c) === EQ.filtre;
  }
  function verifierFiltre() {
    if (!EQ.filtre) return;
    if (!actif() || !['moi', '-'].includes(EQ.filtre) && !membre(EQ.filtre)) EQ.filtre = '';
  }

  /* ---------- pipeline : pastille sur chaque carte ---------- */
  function injecterPipeline() {
    if (!actif()) return;
    $$('#vue .carte[data-carte]').forEach(a => {
      if ($('.eq-pas', a)) return;
      const c = contactDe(a.dataset.carte); if (!c || !assigneDe(c)) return;
      const bas = $('.carte__bas', a) || a;
      bas.insertAdjacentHTML('afterbegin', pastille(assigneDe(c)));
    });
  }

  /* ---------- tableau de bord : une ligne par membre ---------- */
  function injecterTableau() {
    if (!actif()) return;
    const vue = $('#vue'); if (!vue || $('.eq-tb', vue)) return;
    const seul = role() === 'commercial', moi = monId();
    const ms = membres().filter(m => !seul || m.id === moi);
    const n = Date.now();
    const ligne = (titre, cs, couleur, sous) => {
      const rdv = cs.filter(c => c.rdv && c.rdv.quand && new Date(c.rdv.quand).getTime() >= n).length;
      const t = totaux(cs);
      return '<div class="ligne eq-tb__l"><span class="eq-pas eq-pas--seule" style="--eq-c:' + esc(couleur) + '" aria-hidden="true"><i class="eq-pas__p"></i></span>' +
        '<div class="ligne__t"><b>' + esc(titre) + '</b><small>' + esc(sous) + '</small></div>' +
        '<span class="tag">' + cs.length + ' contact' + (cs.length > 1 ? 's' : '') + '</span>' +
        '<small class="mono eq-tb__v">' + (t === '0' ? '—' : t) + '</small>' +
        '<span class="tag' + (rdv ? ' tag--lime' : '') + '">' + rdv + ' RDV</span></div>';
    };
    const nonAttr = D.contacts.filter(c => !assigneDe(c));
    const html = '<section class="bloc eq-tb"><h2>Équipe' + (seul ? ' <span class="tag">mes chiffres</span>' : '') + '</h2>' +
      '<p class="vide eq-tb__intro">Contacts attribués, pipeline ouvert et rendez-vous à venir' + (seul ? '. En rôle commercial, seuls tes chiffres s’affichent.' : ' pour chaque membre.') + '</p>' +
      '<div class="liste">' + ms.map(m => ligne(m.nom, D.contacts.filter(c => assigneDe(c) === m.id), m.couleur, NOM_ROLE[m.role] + (m.id === moi ? ' · c’est moi' : ''))).join('') +
      (nonAttr.length ? ligne('Non attribués', nonAttr, '#9aa396', 'Personne ne les suit encore') : '') + '</div></section>';
    const k = $('.kpis', vue);
    if (k) k.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- rôle commercial : le DOM rendu est filtré ----------
     app.js rend toutes les données ; on retire ici ce que ce membre n'a pas à voir,
     puis on recalcule les compteurs et les totaux affichés. */
  function filtrer(vue, param) {
    if (role() !== 'commercial') return false;
    const vueEl = $('#vue'); if (!vueEl) return false;
    const caches = new Set(D.contacts.filter(c => !visible(c)).map(c => c.id));
    if (!caches.size) return false;
    if (vue === 'contact' && caches.has(param)) {
      vueEl.innerHTML = '<a class="retour" href="#/contacts">← Contacts</a><p class="vide eq-interdit">Cette fiche est attribuée à un autre membre de l’équipe. Demande au patron de te l’attribuer.</p>';
      return true;
    }
    const oter = el => {
      if (!el.isConnected) return;
      if (el.matches('[data-carte]')) { const s = el.nextElementSibling; if (s && s.dataset && s.dataset.carteEtape === el.dataset.carte) s.remove(); el.remove(); return; }
      const l = el.closest('tr, .ligne, .evt-rdv, .evt-tache, .carte');
      (l || el).remove();
    };
    $$('[data-ouvrir],[data-carte],[data-sel]', vueEl).forEach(el => {
      const id = el.dataset.ouvrir || el.dataset.carte || el.dataset.sel;
      if (caches.has(id)) oter(el);
    });
    $$('a[href^="#/contact/"]', vueEl).forEach(a => { if (caches.has(a.getAttribute('href').slice(10))) oter(a); });
    $$('option[value]', vueEl).forEach(o => { if (o.closest('datalist') && caches.has(o.value)) o.remove(); });
    /* « Tout sélectionner » porterait sur des contacts invisibles : on le retire. */
    const tous = $('[data-sel-tous]', vueEl); if (tous) { const td = tous.closest('th'); tous.remove(); if (td) td.textContent = ''; }
    /* une liste vidée par le filtrage garde un texte, pas un trou */
    $$('.liste', vueEl).forEach(l => { if (!l.children.length) l.innerHTML = '<p class="vide">Rien ici.</p>'; });
    return false;
  }

  /* ---------- compteurs et totaux affichés ---------- */
  function recalculer(vue) {
    if (!actif()) return;
    const comm = role() === 'commercial';
    const vis = mesVisibles();
    if (vue === 'contacts') {
      const p = $('#vue .tete p');
      if (p && (comm || EQ.filtre)) p.textContent = vis.length + ' contacts · ' + filtresApp().filter(c => visible(c) && garde(c)).length + ' affichés';
      const corps = $('#vue .table tbody');
      if (corps && !corps.children.length) corps.innerHTML = '<tr><td colspan="8" class="vide" style="padding:18px">Aucun contact ne correspond.</td></tr>';
      return;
    }
    if (!comm) return;
    if (vue === 'pipeline') {
      $$('#vue .col[data-col]').forEach(col => {
        const cs = vis.filter(c => c.etape === col.dataset.col && okFp(c));
        const n = $('.col__t b span', col), t = $('.col__t small', col);
        if (n) n.textContent = cs.length;
        if (t) t.textContent = totaux(cs);
      });
      return;
    }
    if (vue !== 'tableau') return;
    const val = (lab, v) => { const k = $$('#vue .kpis .kpi').find(x => { const s = $('.mono', x); return s && s.textContent.trim() === lab; }); if (k && $('b', k)) $('b', k).textContent = v; return k; };
    const idsVis = new Set(vis.map(c => c.id));
    const fin = debutJ(Date.now()) + JOUR;
    val('Pipeline ouvert', totaux(vis));
    val('À faire aujourd\'hui', (D.taches || []).filter(t => !t.fait && t.echeance < fin && (!t.contact || idsVis.has(t.contact))).length);
    val('Rendez-vous', vis.filter(c => c.etape === 'rdv').length);
    const kp = val('Prospection', vis.filter(c => c.etape === 'a-contacter').length);
    if (kp && $('small', kp)) $('small', kp).textContent = 'à contacter · ' + vis.filter(c => c.etape === 'contacte').length + ' sans réponse';
    val('Nouveaux', vis.filter(c => c.cree > Date.now() - 7 * JOUR).length);
    /* « Pipeline par étape » : refait à partir des seuls contacts visibles */
    const sec = $$('#vue section.bloc').find(s => $('h2', s) && /^\s*Pipeline par étape/.test($('h2', s).textContent));
    if (sec && $('.liste', sec)) {
      $('.liste', sec).innerHTML = ETAPES.map(([k, l]) => {
        const cs = vis.filter(c => c.etape === k); if (!cs.length) return '';
        const t = totaux(cs);
        return '<div class="ligne"><div class="ligne__t"><b>' + l + '</b></div><span class="tag">' + cs.length + '</span><small class="mono">' + (t === '0' ? '' : t) + '</small></div>';
      }).join('') || '<p class="vide">Aucun contact attribué.</p>';
    }
    /* « Argent et échéances » : le total à encaisser ne compte que mes contacts */
    const arg = $$('#vue section.bloc').find(s => $('h2', s) && /^\s*Argent et échéances/.test($('h2', s).textContent));
    if (arg && $('h2 .tag', arg)) {
      const du = {};
      vis.filter(c => c.projet && c.etape !== 'perdu').forEach(c => argentDe(c).filter(a => a.type === 'argent').forEach(a => { const dv = a.devise || c.devise; du[dv] = (du[dv] || 0) + Number(a.montant || 0); }));
      const t = Object.entries(du).map(([d, v]) => fmtMontant(v, d)).join(' · ');
      if (t) $('h2 .tag', arg).textContent = 'À encaisser : ' + t; else $('h2 .tag', arg).remove();
    }
  }

  /* ---------- neutralisation des contrôles selon le rôle ----------
     Lecture : tout ce qui modifie est désactivé. Commercial : pas de suppression, pas de réglages.
     « Je suis » reste toujours actif, sinon personne ne pourrait reprendre la main. */
  const MODIF = ['[data-champ]', '[data-perso]', '[data-ajout-tag]', '[data-suppr-tag]', '[data-note]', '[data-note-ajout]',
    '[data-t-titre]', '[data-t-date]', '[data-t-ajout]', '[data-relances]', '[data-suppr-contact]', '[data-nouveau]',
    '[data-coche]', '[data-reporter]', '[data-suppr-tache]', '[data-nt]', '[data-nt-ok]', '[data-lot]', '[data-lot-tag]',
    '[data-lot-relance]', '[data-lot-suppr]', '[data-lot-vider]', '[data-carte-etape]', '[data-import]', '[data-restaurer]',
    '[data-reinit]', '[data-recharger]', '[data-desinscrits]', '[data-desinscrits-ok]', '[data-mod-nouveau]', '[data-mod-edit]',
    '[data-mod-suppr]', '[data-ajouter-metier]', '[data-renommer-metier]', '[data-supprimer-metier]', '[data-modele-metier]',
    '[data-marquer-contacte]', '[data-relance-demain]', '[data-noter-appel]', '[data-sel]', '[data-sel-tous]',
    '[data-rdv-fait]', '[data-rdv-absent]', '[data-rdv-annule]', '[data-rdv-ok]', '[data-e-ok]', '[data-e-fichier]', '[data-e-retirer]',
    '[data-dv-creer]', '[data-dv-ouvrir]', '[data-dv-dup]', '[data-dv-envoye]', '[data-dv-paye]', '[data-dv-facture]', '[data-dv-annule]',
    '[data-eq-assigne]', '[data-eq-lot]', '[data-eq-nom]', '[data-eq-role]', '[data-eq-suppr]', '[data-eq-ajout]', '[data-eq-nouveau]'].join(',');
  /* Toujours actifs : « Je suis », les filtres, les tris, la recherche. Un commercial n'exporte pas
     (l'export porte sur tout l'espace) ; un rôle lecture peut exporter, il voit déjà tout. */
  const GARDER = '[data-eq-moi],[data-eq-filtre],[data-chercher],[data-fc],[data-fc-cles],[data-fp],[data-fpr],[data-fj],[data-fa],[data-tri],[data-plus],[data-vue],[data-sem],[data-ag-jour],[data-journal-plus],[data-fpr-plus],[data-fpr-raz],[data-vue-raz]';
  function neutraliser(vue) {
    const r = role(); if (r === 'patron') return;
    const vueEl = $('#vue'); if (!vueEl) return;
    const garder = r === 'lecture' ? GARDER + ',[data-export],[data-export-journal]' : GARDER;
    const motif = r === 'lecture' ? 'Rôle lecture seule : modification désactivée' : 'Réservé au patron';
    const bloquer = el => {
      if (el.matches(garder)) return;
      if ('disabled' in el) el.disabled = true;
      el.setAttribute('aria-disabled', 'true');
      el.classList.add('eq-ro');
      if (!el.title) el.title = motif;
      const lab = el.closest('label.btn'); if (lab) lab.classList.add('eq-ro');
    };
    if (vue === 'reglages') $$('input,select,textarea,button', vueEl).forEach(bloquer);
    if (r === 'lecture') { $$(MODIF, vueEl).forEach(bloquer); $$('[data-carte]', vueEl).forEach(a => a.draggable = false); }
    else $$('[data-suppr-contact],[data-lot-suppr],[data-reinit],[data-recharger],[data-restaurer],[data-export],[data-export-journal],[data-sauvegarde]', vueEl).forEach(bloquer);
  }

  /* ---------- recherche (⌘K) : la fenêtre n'est pas rendue par route() ---------- */
  function filtrerModale() {
    if (role() !== 'commercial') return;
    const m = $('#modale'); if (!m) return;
    $$('[data-ouvrir]', m).forEach(el => { const c = contactDe(el.dataset.ouvrir); if (!c || !visible(c)) (el.closest('.ligne') || el).remove(); });
  }

  /* ---------- écritures ---------- */
  function majEquipe(f) {
    const e = lireEquipe() || { membres: [], moi: '' };
    f(e);
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    D.reglages.equipe = e;
    const v = lireEquipe();
    if (v) D.reglages.equipe = v; else delete D.reglages.equipe;
    sauver(); route();
  }
  function ajouterMembre() {
    const champ = $('[data-eq-nouveau]'); if (!champ) return;
    const nom = champ.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOM);
    if (!nom) { toast('Écris le nom de la personne'); return; }
    const ms = membres();
    if (ms.length >= MAX_MEMBRES) { toast(MAX_MEMBRES + ' membres au maximum'); return; }
    const prises = new Set(ms.map(m => m.couleur));
    majEquipe(e => {
      const id = uid();
      e.membres.push({ id, nom, role: ms.some(m => m.role === 'patron') ? 'commercial' : 'patron', couleur: COULEURS.find(c => !prises.has(c)) || COULEURS[ms.length % COULEURS.length] });
      if (!e.moi) e.moi = id;
    });
    toast('« ' + nom + ' » ajouté à l’équipe');
  }
  function renommer(id, valeur) {
    const m = membre(id); if (!m) return;
    const nom = String(valeur).replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOM);
    if (!nom) { toast('Le nom ne peut pas être vide'); route(); return; }
    if (nom === m.nom) return;
    majEquipe(e => { const x = e.membres.find(y => y.id === id); if (x) x.nom = nom; });
    toast('Membre renommé');
  }
  function changerRole(id, valeur) {
    const m = membre(id); if (!m || !ROLES.some(([k]) => k === valeur) || m.role === valeur) { route(); return; }
    if (m.role === 'patron' && valeur !== 'patron' && membres().filter(x => x.role === 'patron').length < 2) {
      toast('Le dernier patron ne peut pas être rétrogradé'); route(); return;
    }
    majEquipe(e => { const x = e.membres.find(y => y.id === id); if (x) x.role = valeur; });
    toast(m.nom + ' · ' + NOM_ROLE[valeur]);
  }
  function supprimerMembre(id) {
    const m = membre(id); if (!m) return;
    if (m.role === 'patron' && membres().filter(x => x.role === 'patron').length < 2) { toast('Le dernier patron ne peut pas être supprimé'); return; }
    const n = D.contacts.filter(c => assigneDe(c) === id).length;
    if (!confirm('Retirer ' + m.nom + ' de l’équipe ?' + (n ? '\n\n' + n + ' contact' + (n > 1 ? 's' : '') + ' redeviendra' + (n > 1 ? 'ont' : '') + ' « non attribué' + (n > 1 ? 's' : '') + " ». Aucun contact n'est supprimé." : ''))) return;
    D.contacts.forEach(c => { if (c.assigne === id) { delete c.assigne; c.maj = Date.now(); journal(c.id, 'equipe', 'Attribution retirée : ' + m.nom + ' a quitté l’équipe'); } });
    majEquipe(e => { e.membres = e.membres.filter(x => x.id !== id); if (e.moi === id) e.moi = (e.membres[0] || {}).id || ''; });
    toast(m.nom + ' retiré de l’équipe' + (n ? ' · ' + n + ' contact' + (n > 1 ? 's' : '') + ' libéré' + (n > 1 ? 's' : '') : ''));
  }
  function attribuer(c, id, silencieux) {
    const avant = assigneDe(c);
    const apres = id && membre(id) ? id : '';
    if (avant === apres) return false;
    if (apres) c.assigne = apres; else delete c.assigne;
    c.maj = Date.now();
    const nom = x => x ? (membre(x) || {}).nom || '?' : 'personne';
    journal(c.id, 'equipe', 'Attribué à ' + nom(apres) + (avant ? ' (avant : ' + nom(avant) + ')' : ''));
    if (!silencieux) { sauver(); route(); toast(apres ? 'Attribué à ' + nom(apres) : 'Attribution retirée'); }
    return true;
  }
  function selection() {
    const ids = (typeof FC !== 'undefined' && FC && FC.sel instanceof Set) ? [...FC.sel] : $$('#vue [data-sel]:checked').map(x => x.dataset.sel);
    return ids.map(contactDe).filter(c => c && visible(c));
  }

  /* ---------- branchements ---------- */
  /* « chargement » peut partir avant que ce script ne soit exécuté (app.js lance ses fetch pendant
     que le navigateur télécharge encore les modules) : on valide aussi au premier rendu. */
  CRM.on('chargement', reparer);
  reparer();
  CRM.on('rendu', ({ vue, param }) => {
    if (!D || typeof D !== 'object' || !Array.isArray(D.contacts)) return;
    if (!charges) reparer();
    verifierFiltre();
    if (filtrer(vue, param)) return;
    if (vue === 'reglages') injecterReglages();
    else if (vue === 'contact') injecterFiche(param);
    else if (vue === 'contacts') injecterListe();
    else if (vue === 'pipeline') injecterPipeline();
    else if (vue === 'tableau') injecterTableau();
    recalculer(vue);
    neutraliser(vue);
  });

  /* Un seul écouteur délégué par type (CSP : aucun gestionnaire dans le HTML). */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-eq-ajout],[data-eq-suppr]'); if (!t || t.disabled) return;
    if (t.dataset.eqSuppr) supprimerMembre(t.dataset.eqSuppr); else ajouterMembre();
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.disabled) return;
    if (t.dataset.eqMoi !== undefined) { majEquipe(x => { if (membre(t.value)) x.moi = t.value; }); const m = membre(monId()); toast('Tu es ' + ((m || {}).nom || '?') + ' · ' + NOM_ROLE[role()]); }
    else if (t.dataset.eqNom) renommer(t.dataset.eqNom, t.value);
    else if (t.dataset.eqRole) changerRole(t.dataset.eqRole, t.value);
    else if (t.dataset.eqFiltre !== undefined) { EQ.filtre = t.value; route(); }
    else if (t.dataset.eqAssigne) { const c = contactDe(t.dataset.eqAssigne); if (c) attribuer(c, t.value); }
    else if (t.dataset.eqLot !== undefined) {
      if (!t.value) return;
      const id = t.value === '-' ? '' : t.value, cs = selection();
      let n = 0; cs.forEach(c => { if (attribuer(c, id, true)) n++; });
      sauver(); route();
      toast(n + ' contact' + (n > 1 ? 's' : '') + (id ? ' attribué' + (n > 1 ? 's' : '') + ' à ' + ((membre(id) || {}).nom || '?') : ' sans attribution'));
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.eqNouveau !== undefined) { e.preventDefault(); ajouterMembre(); }
  });
  /* La fenêtre de recherche se remplit hors de route() : on la filtre à chaque changement. */
  const mod = $('#modale');
  if (mod && window.MutationObserver) new MutationObserver(filtrerModale).observe(mod, { childList: true, subtree: true });

  /* Accès en lecture pour les tests et d'autres modules. */
  window.Equipe = { lire: lireEquipe, membres, actif, role, visible, monId, assigne: assigneDe, charges: () => charges };
})();
