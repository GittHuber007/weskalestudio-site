/* CRM Weskale · module « Équipe » (equipe.js, chargé après app.js).
   Plusieurs personnes dans un même espace, avec des rôles et l'attribution des contacts.
   Deux modes, et le module choisit tout seul :
   • LOCAL (celui d'avant, et le seul si rien d'autre n'est disponible) : personne ne se connecte,
     celui qui utilise l'app dit qui il est (« Je suis »). Les rôles sont alors une discipline de
     travail partagée, pas une sécurité : qui peut ouvrir cet espace peut se déclarer patron.
     C'est écrit dans les réglages, sous le sélecteur.
   • VRAIS COMPTES : la base répond une liste de membres (crm_membres_lister, migration
     « équipe partagée »). Chacun a son compte, le sélecteur « Je suis » disparaît, l'identité vient
     du compte connecté et les rôles deviennent une vraie sécurité, appliquée par la base (RLS).
   Le passage en mode « vrais comptes » n'a lieu que si la base répond une liste valide et non vide.
   Tant que ce n'est pas le cas — pas de window.Compte, pas de Compte.rpc, migration pas posée,
   appel refusé, hors ligne, réponse illisible — ce fichier se comporte exactement comme avant,
   en local, sans rien écrire de plus et sans lever quoi que ce soit.

   Besoin côté compte.js, et c'est la seule chose qui manque pour que le mode « vrais comptes »
   s'allume (même convention que entrees.js, clients.js, envois.js et paiement.js) :
     rpc: function (nom, args) {
       var ok = ['crm_membres_lister', 'crm_membre_inviter', 'crm_membre_role', 'crm_membre_retirer'];
       if (ok.indexOf(nom) < 0) return Promise.resolve({ data: null, error: { message: 'rpc_non_autorisee' } });
       return sb.rpc(nom, args || {});
     },
   Compte.espaceId() et Compte.monRole() existent déjà ; Compte.rpc, non. Tant qu'il n'est pas là,
   ce fichier ne peut pas lire la liste des membres et reste en local, sans rien casser.

   Utilise les globales d'app.js : D, esc, uid, sauver, journal, route, toast, fmtMontant, ETAPES, CRM ;
   et, seulement si elles existent (lecture défensive) : FERMES, devisExpire, etatArgent, contactsFiltres, FP, FC.

   Données écrites, et elles seules :
     D.reglages.equipe = { membres: [{ id, nom, role, couleur, email? }], moi: '<id>' }
       email : seulement en mode vrais comptes, pour relier un membre local à son compte et ne
       perdre aucune attribution. Absent en local, où les données enregistrées ne changent pas.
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
  /* Mode « vrais comptes » : la base plafonne à 10 membres (MAX_MEMBRES, 12, reste le plafond local). */
  const MAX_REEL = 10, MAX_EMAIL = 160;
  const ETATS_K = ['invite', 'actif', 'retire'];
  const ETATS = { invite: 'Invité', actif: 'Actif', retire: 'Retiré' };
  const RPC_LISTER = 'crm_membres_lister', RPC_INVITER = 'crm_membre_inviter',
    RPC_ROLE = 'crm_membre_role', RPC_RETIRER = 'crm_membre_retirer';
  /* La base lève des erreurs courtes ; on les traduit, et un mot inconnu est affiché tel quel
     plutôt que remplacé par une phrase inventee. */
  const MESSAGES = {
    interdit: 'Seul le propriétaire du CRM peut gérer les membres.',
    non_proprietaire: 'Seul le propriétaire du CRM peut gérer les membres.',
    trop_de_membres: MAX_REEL + ' membres au maximum : retire quelqu’un avant d’inviter.',
    deja_membre: 'Cette personne est déjà membre de l’espace.',
    email_invalide: 'E-mail refusé par la base : vérifie l’adresse.',
    role_invalide: 'Rôle inconnu.',
    pas_soi_meme: 'Tu ne peux pas changer ni retirer ton propre accès.',
    dernier_patron: 'Il doit rester au moins un patron.',
    introuvable: 'Ce membre n’existe pas (ou plus).',
    rpc_non_autorisee: 'Appel refusé par le CRM (liste blanche de compte.js).',
    hors_ligne: 'Pas de connexion à la base.',
    non_autorise: 'Seul le propriétaire du CRM peut gérer les membres.',
    plafond_atteint: 'Ta formule est au complet : retire quelqu’un ou passe à la formule supérieure.',
    formule_sans_invitation: 'Ta formule ne permet pas d’inviter : passe à la formule 5 ou 10 personnes.',
    a_deja_son_crm: 'Cette personne a déjà son propre CRM : elle ne peut pas rejoindre le tien avec cette adresse.',
    deja_invite: 'Cette personne est déjà invitée ou membre.',
    adresse_invalide: 'E-mail refusé par la base : vérifie l’adresse.',
    nom_trop_long: 'Nom trop long.',
    proprietaire: 'Le propriétaire ne peut pas être invité, changé ni retiré.',
    inconnu: 'Ce membre n’existe pas (ou plus).',
    retire: 'Ce membre a été retiré : invite-le de nouveau.',
    deja_retire: 'Ce membre est déjà retiré.',
    aucun_espace: 'Aucun espace CRM trouvé pour ce compte.',
    non_connecte: 'Connexion requise.'
  };
  const FERMES_DEFAUT = ['perdu', 'livre', 'suivi'];
  const debutJ = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

  /* Affichage seulement, jamais enregistré : filtre par membre de la liste des contacts. */
  const EQ = { filtre: '' };

  /* ---------- membres réels (un compte par personne) ----------
     RE.dispo est l'interrupteur des deux modes : il ne passe à vrai qu'après une réponse valide
     et non vide de la base. Tant qu'il est faux, tout ce qui suit dans ce fichier se comporte
     comme avant. RE.sonde : 0 pas encore demandé, 1 en cours, 2 terminé (une seule fois par page). */
  const RE = { sonde: 0, dispo: false, liste: [] };

  const txt = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
  const nettoyerEmail = x => { const e = txt(x, MAX_EMAIL).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };

  /* window.Compte peut être absent (page de test, version locale) ou en panne (bibliiothèque de
     connexion non chargée : il expose alors indisponible = true). Jamais d'appel dans ces cas. */
  const cpt = () => (window.Compte && typeof window.Compte === 'object' && !window.Compte.indisponible) ? window.Compte : null;
  const rpcDispo = () => { const c = cpt(); return !!(c && c.user && typeof c.rpc === 'function'); };
  const monEmail = () => { const c = cpt(); return nettoyerEmail(c && c.email); };
  const proprioEspace = () => { const c = cpt(); return !!c && c.role === 'proprietaire'; };
  /* Compte.espaceId() dit dans quel espace partagé on se trouve. Absent (compte.js plus ancien),
     on se contente de Compte.user ; présent mais vide, il n'y a pas d'espace et on n'appelle rien. */
  function dansUnEspace() {
    const c = cpt(); if (!c) return false;
    if (typeof c.espaceId !== 'function') return true;
    try { return !!c.espaceId(); } catch (e) { return false; }
  }
  /* Compte.monRole() est la source du rôle en mode vrais comptes ; une valeur inconnue est ignorée. */
  function roleCompte() {
    const c = cpt(); if (!c || typeof c.monRole !== 'function') return '';
    let r = ''; try { r = c.monRole(); } catch (e) { return ''; }
    return ROLES.some(([k]) => k === r) ? r : '';
  }

  /* Diagnostic, et rien de plus : la base sait déjà qui est qui (Compte.monRole répond un rôle, ou
     l'espace ouvert n'est pas celui de ce compte), mais ce module n'a aucun moyen de lire la liste
     des membres faute de Compte.rpc. Il reste alors en local : autant le dire dans les réglages
     plutôt que de laisser croire à un bug. Faux aujourd'hui en production (migration pas posée). */
  function pontManquant() {
    const c = cpt(); if (!c || !c.user || typeof c.rpc === 'function') return false;
    if (roleCompte()) return true;
    if (typeof c.espaceId !== 'function') return false;
    try { const e = c.espaceId(); return !!e && e !== c.user.id; } catch (x) { return false; }
  }

  /* Un appel à la base, toujours par Compte.rpc (aucun accès direct à la base ici, aucune clé).
     Les fonctions de la migration répondent du jsonb { ok:true, … } / { ok:false, erreur:'…' } :
     on traite les deux, plus l'erreur de transport de Supabase, et on ne lance jamais d'exception. */
  async function appel(nom, args) {
    if (!rpcDispo()) return { ok: false, erreur: 'hors_ligne' };
    let r;
    try { r = await Compte.rpc(nom, args || {}); } catch (e) { return { ok: false, erreur: (e && e.message) || 'erreur' }; }
    if (!r || typeof r !== 'object') return { ok: false, erreur: 'reponse_invalide' };
    if (r.error) return { ok: false, erreur: (r.error && r.error.message) || 'erreur' };
    const d = r.data;
    if (d && typeof d === 'object' && !Array.isArray(d) && d.ok === false) return { ok: false, erreur: txt(d.erreur, 200) };
    return { ok: true, data: d };
  }
  /* La liste peut arriver en jsonb { ok:true, membres:[…] } ou en tableau nu (comme
     crm_acces_lister). On accepte les deux plutôt que de dépendre d'un seul nom de clé. */
  function listeDe(data) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object' || data.ok === false) return null;
    const cles = ['membres', 'liste', 'data', 'rows'];
    for (let i = 0; i < cles.length; i++) if (Array.isArray(data[cles[i]])) return data[cles[i]];
    return null;
  }
  /* Rien de ce que renvoie la base n'est pris tel quel : type, longueur, rôle et état connus.
     null = réponse illisible (on reste en local) ; [] = espace sans membre (on reste en local aussi). */
  function nettoyerMembres(data) {
    const src = listeDe(data); if (!src) return null;
    const vus = new Set(), out = [];
    for (let i = 0; i < src.length && out.length < MAX_REEL; i++) {
      const l = src[i];
      if (!l || typeof l !== 'object' || Array.isArray(l)) continue;
      const email = nettoyerEmail(l.email);
      if (!email || vus.has(email)) continue;
      vus.add(email);
      out.push({
        email,
        nom: txt(l.nom, MAX_NOM) || email.split('@')[0].slice(0, MAX_NOM),
        role: ROLES.some(([k]) => k === l.role) ? l.role : 'commercial',
        etat: ETATS_K.indexOf(l.etat) >= 0 ? l.etat : 'actif'
      });
    }
    return out;
  }
  /* Une seule demande par chargement de page. Un échec, quel qu'il soit, laisse le mode local. */
  async function sonder() {
    if (RE.sonde) return;
    /* Pas de compte connecté (page de test, version locale, connexion pas encore faite) : on ne
       demande rien et on ne verrouille pas la sonde — app.js charge les données après la
       connexion, et le prochain passage ici redécidera. Aucun appel réseau dans ce cas. */
    if (!rpcDispo() || !dansUnEspace()) return;
    RE.sonde = 1;
    try {
      const r = await appel(RPC_LISTER, {});
      const ms = r.ok ? nettoyerMembres(r.data) : null;
      if (!ms || !ms.length) return;   /* migration pas posée, appel refusé, hors ligne : rien ne change */
      RE.dispo = true; RE.liste = ms;
      fusionner();
      route();   /* la page affichée a été rendue en local : on la refait avec les vrais membres */
    } catch (e) { /* un espace sans membres réels est un cas normal : pas de bruit dans la console */ }
    finally { RE.sonde = 2; }
  }
  /* Relie chaque membre réel à un identifiant local, pour que les c.assigne déjà posés ne soient
     jamais perdus : par e-mail d'abord, sinon par nom (reprise d'une équipe locale), sinon on crée.
     Aucun membre local n'est supprimé ici : un membre sans compte garde ses contacts.
     N'écrit rien quand il n'y a rien à relier (sinon chaque chargement enverrait une version). */
  function fusionner() {
    if (!RE.dispo || !D || typeof D !== 'object' || !Array.isArray(D.contacts)) return false;
    const e = lireEquipe() || { membres: [], moi: '' };
    let change = false;
    RE.liste.forEach(r => {
      let m = e.membres.find(x => x.email === r.email);
      if (!m) m = e.membres.find(x => !x.email && x.nom.toLowerCase() === r.nom.toLowerCase());
      if (m) {
        if (m.email !== r.email) { m.email = r.email; change = true; }
        if (r.nom && m.nom !== r.nom) { m.nom = r.nom; change = true; }
        if (m.role !== r.role) { m.role = r.role; change = true; }   /* la base fait foi */
        return;
      }
      if (e.membres.length >= MAX_MEMBRES) return;
      const prises = new Set(e.membres.map(x => x.couleur));
      e.membres.push({
        id: uid(), nom: r.nom, role: r.role, email: r.email,
        couleur: COULEURS.find(c => !prises.has(c)) || COULEURS[e.membres.length % COULEURS.length]
      });
      change = true;
    });
    if (!change) return false;
    /* même fin que majEquipe(), mais sans route() : l'appelant rend la page une seule fois */
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    D.reglages.equipe = e;
    const v = lireEquipe();
    if (v) D.reglages.equipe = v; else delete D.reglages.equipe;
    sauver();
    return true;
  }

  /* ---------- lecture et validation des données ----------
     nettoyerReglages() laisse passer la clé « equipe » sans la valider : on la valide ici,
     à chaque lecture, et une donnée corrompue est ignorée plutôt que de faire planter l'app. */
  function brut() { const r = D && D.reglages; return r && typeof r === 'object' && !Array.isArray(r) ? r.equipe : undefined; }
  function lireEquipe() {
    const e = brut();
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
    const vus = new Set();
    const membres = (Array.isArray(e.membres) ? e.membres : []).filter(m => m && typeof m === 'object' && !Array.isArray(m))
      .map((m, i) => {
        const x = {
          id: typeof m.id === 'string' && ID_OK.test(m.id) ? m.id : '',
          nom: String(m.nom ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOM) || 'Sans nom',
          role: ROLES.some(([k]) => k === m.role) ? m.role : 'commercial',
          couleur: typeof m.couleur === 'string' && HEX.test(m.couleur.toLowerCase()) ? m.couleur.toLowerCase() : COULEURS[i % COULEURS.length]
        };
        /* Lien vers le compte du membre réel. Posé par fusionner(), jamais inventé ici : absent,
           la clé n'est pas écrite du tout, et les données d'une équipe locale ne changent pas. */
        const em = nettoyerEmail(m.email);
        if (em) x.email = em;
        return x;
      })
      .filter(m => m.id && !vus.has(m.id) && (vus.add(m.id), true))
      .slice(0, MAX_MEMBRES);
    if (!membres.length) return null;
    /* Deux membres locaux ne peuvent pas pointer vers le même compte : le second perd le lien,
       pas ses contacts (on ne supprime jamais un membre pour une donnée abîmée). */
    const mails = new Set();
    membres.forEach(m => { if (!m.email) return; if (mails.has(m.email)) delete m.email; else mails.add(m.email); });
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
  const membre = id => membres().find(m => m.id === id) || null;
  /* Qui je suis. En mode vrais comptes, personne ne le déclare : c'est le membre local relié au
     compte connecté. Mon compte absent de l'équipe → aucun contact n'est « à moi » (plutôt que
     d'hériter du « Je suis » de quelqu'un d'autre et de voir ses contacts). */
  function monId() {
    const e = lireEquipe(); if (!e) return '';
    if (RE.dispo) { const em = monEmail(), m = em ? e.membres.find(x => x.email === em) : null; return m ? m.id : ''; }
    return e.moi;
  }
  /* Règle première, gardée dans les deux modes : équipe à un seul membre = l'app est comme avant.
     Ensuite, en mode vrais comptes, le rôle vient du compte (Compte.monRole()), puis de la liste
     de la base, et jamais d'un choix fait dans cet écran. */
  function role() {
    if (!actif()) return 'patron';
    if (RE.dispo) {
      const r = roleCompte(); if (r) return r;
      const em = monEmail();
      const reel = em ? RE.liste.find(x => x.email === em) : null;
      if (reel) return reel.role;
      const m = em ? membres().find(x => x.email === em) : null;
      return m ? m.role : 'patron';
    }
    const m = membre(monId()); return m ? m.role : 'patron';
  }
  /* Membres qui peuvent recevoir un contact. Un membre retiré de l'espace n'en reçoit plus, mais
     il reste dans membres() : ses attributions passées s'affichent encore et rien n'est perdu.
     En local, c'est membres() à l'identique. */
  function choisissables() {
    if (!RE.dispo) return membres();
    const hors = new Set(RE.liste.filter(r => r.etat === 'retire').map(r => r.email));
    return membres().filter(m => !m.email || !hors.has(m.email));
  }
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
    const avant = (typeof AVANT !== 'undefined' && Array.isArray(AVANT)) ? AVANT : [];
    const prosp = (() => { try { return typeof modules === 'function' ? !!modules().prospection : true; } catch (e) { return true; } })();
    cs.filter(c => !fermes().includes(c.etape) && (!prosp || !avant.includes(c.etape)) && c.valeur && !expire(c)).forEach(c => t[c.devise] = (t[c.devise] || 0) + Number(c.valeur));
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
    /* Mode local : le bloc d'avant, mot pour mot, y compris le sélecteur « Je suis » et la phrase
       qui dit que les rôles ne protègent pas les données — en local, c'est la vérité. */
    const htmlLocal = () =>
      '<p class="vide eq-reg__intro">' + (ms.length > 1
        ? 'Chacun dit qui il est ci-dessous. Un <b>commercial</b> ne voit que ses contacts et ceux que personne ne suit ; un rôle <b>lecture seule</b> voit tout sans rien modifier. Les rôles organisent le travail, <b>ils ne protègent pas les données</b> : qui ouvre cet espace peut se déclarer patron, et les exports suivent le rôle sans effacer ce qui est en mémoire. Et cet espace ne se partage pas encore entre plusieurs comptes : les membres travaillent tous sur ce même compte, à tour de rôle ou sur le même appareil.'
        : 'Tu travailles seul : rien ne change dans le CRM. Ajoute une deuxième personne pour attribuer les contacts et donner des rôles. À savoir avant de compter dessus : cet espace ne se partage pas encore entre plusieurs comptes — les membres travaillent tous sur ce même compte.') + '</p>' +
      (pontManquant() ? '<p class="vide eq-reg__intro">À finir côté technique : la base connaît déjà les membres de cet espace, mais cet écran ne peut pas encore les lire — il manque <b>Compte.rpc</b> dans compte.js (à autoriser : crm_membres_lister, crm_membre_inviter, crm_membre_role, crm_membre_retirer). En attendant, l’équipe reste gérée ici, en local.</p>' : '') +
      (ms.length ? '<label class="eq-moi"><span class="mono">Je suis</span><select class="champ" data-eq-moi>' +
        ms.map(m => '<option value="' + esc(m.id) + '"' + (m.id === e.moi ? ' selected' : '') + '>' + esc(m.nom) + ' · ' + NOM_ROLE[m.role] + '</option>').join('') + '</select></label>' : '') +
      '<div class="liste eq-reg__liste">' + (ms.map(ligne).join('') || '<p class="vide">Aucun membre.</p>') + '</div>' +
      '<div class="actions eq-reg__ajout">' + (ms.length >= MAX_MEMBRES
        ? '<small class="mono">' + MAX_MEMBRES + ' membres au maximum.</small>'
        : '<input class="champ" data-eq-nouveau placeholder="Nom de la personne" maxlength="' + MAX_NOM + '" aria-label="Nom du nouveau membre"><button type="button" class="btn btn--lime" data-eq-ajout>+ Ajouter un membre</button>') +
      '</div>';

    /* Mode vrais comptes : la liste vient de la base. Pas de sélecteur « Je suis » (on ne choisit
       pas qui on est, on est connecté), pas de renommage (la base ne le propose pas), et la phrase
       sur les rôles est corrigée : ici ils sont appliqués par la base. */
    const htmlReel = () => {
      const moi = monEmail(), pro = proprioEspace(), monR = role();
      const vivants = RE.liste.filter(r => r.etat !== 'retire');
      /* Membres locaux que la base ne connaît pas : jamais invités, ou invités sous un autre
         e-mail. Ils gardent leurs contacts, donc on les montre : invisibles, ils seraient un trou. */
      const sansCompte = ms.filter(m => !RE.liste.some(r => r.email === m.email));
      const lgn = r => {
        const m = ms.find(x => x.email === r.email) || null;
        const n = m ? nbDe(m.id) : 0, soi = r.email === moi, ret = r.etat === 'retire';
        const etat = '<span class="tag' + (r.etat === 'invite' ? ' tag--alerte' : r.etat === 'actif' ? ' tag--lime' : '') + '">' + ETATS[r.etat] + '</span>';
        return '<div class="ligne eq-m" data-eq-m="' + esc(m ? m.id : r.email) + '">' + (m ? pastille(m.id, true) : '') +
          '<div class="ligne__t"><b>' + esc(r.nom) + '</b>' + etat +
          '<small>' + esc(r.email) + ' · ' + n + ' contact' + (n > 1 ? 's' : '') + (soi ? ' · c’est moi' : '') + '</small></div>' +
          (pro && !soi && !ret
            ? '<select class="champ eq-m__role" data-eq-rrole="' + esc(r.email) + '" aria-label="Rôle de ' + esc(r.email) + '">' +
              ROLES.map(([k, l]) => '<option value="' + k + '"' + (r.role === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
              '<button type="button" class="btn btn--petit btn--danger" data-eq-rretirer="' + esc(r.email) + '">Retirer</button>'
            : '<span class="tag">' + NOM_ROLE[r.role] + '</span>') + '</div>';
      };
      const invitation = !pro ? ''
        : vivants.length >= MAX_REEL ? '<p class="vide">' + MESSAGES.trop_de_membres + '</p>'
        : '<div class="champs champs--2">' +
          '<label><span class="mono">E-mail du membre</span><input class="champ" type="email" data-eq-iemail maxlength="' + MAX_EMAIL + '" placeholder="nom@entreprise.com" aria-label="E-mail du membre à inviter"></label>' +
          '<label><span class="mono">Nom</span><input class="champ" data-eq-inom maxlength="' + MAX_NOM + '" placeholder="Prénom et nom" aria-label="Nom du membre à inviter"></label>' +
          '<label><span class="mono">Rôle</span><select class="champ" data-eq-irole aria-label="Rôle du membre à inviter">' +
          ROLES.map(([k, l]) => '<option value="' + k + '"' + (k === 'commercial' ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
          '</div><div class="actions eq-reg__ajout"><button type="button" class="btn btn--lime" data-eq-inviter>+ Inviter ce membre</button></div>';
      return '<p class="vide eq-reg__intro">Chaque membre a <b>son propre compte</b> et sa propre connexion. Un <b>commercial</b> ne voit que ses contacts et ceux que personne ne suit ; un rôle <b>lecture seule</b> voit tout sans rien modifier. Ces rôles sont <b>appliqués par la base</b>, pas seulement par cet écran : personne ne peut se déclarer patron depuis cette page. Un membre retiré n’est jamais supprimé : il ne peut plus entrer, et rien de ce qu’il a fait ne disparaît.</p>' +
        '<p class="vide eq-reg__intro">Tu es connecté comme <b>' + esc(moi || 'compte inconnu') + '</b> · <b>' + esc(NOM_ROLE[monR] || monR) + '</b>. Il n’y a plus de « Je suis » à choisir : l’identité vient du compte.' +
        (pro ? '' : ' Seul le propriétaire du CRM invite un membre, change un rôle ou en retire un.') + '</p>' +
        '<div class="liste eq-reg__liste">' + (RE.liste.map(lgn).join('') || '<p class="vide">Aucun membre.</p>') + '</div>' +
        /* Membres de l'ancienne équipe locale : pas de compte, mais parfois des contacts attribués.
           On les montre pour qu'ils soient invités avec leur e-mail (fusionner() les reconnaîtra par
           leur nom et gardera leurs contacts) ou que ces contacts soient réattribués. */
        (sansCompte.length
          ? '<p class="vide eq-reg__intro">Sans compte dans cet espace : ' +
            sansCompte.map(m => esc(m.nom) + ' (' + nbDe(m.id) + ' contact' + (nbDe(m.id) > 1 ? 's' : '') + ')').join(', ') +
            '. Invite-les avec le même nom pour qu’ils retrouvent leurs contacts, ou réattribue ces contacts puis retire-les.</p>' +
            '<div class="liste eq-reg__liste">' + sansCompte.map(m => '<div class="ligne eq-m" data-eq-m="' + esc(m.id) + '">' + pastille(m.id, true) +
              '<div class="ligne__t"><b>' + esc(m.nom) + '</b><span class="tag">Sans compte</span><small>' + nbDe(m.id) + ' contact' + (nbDe(m.id) > 1 ? 's' : '') + '</small></div>' +
              '<button type="button" class="mini" data-eq-suppr="' + esc(m.id) + '" aria-label="Retirer ' + esc(m.nom) + ' de la liste locale">×</button></div>').join('') + '</div>'
          : '') +
        invitation;
    };

    const html = '<section class="bloc eq-reg" id="equipe"><h2>Équipe <span class="tag">' +
      (RE.dispo ? RE.liste.filter(r => r.etat !== 'retire').length : ms.length) + '</span></h2>' +
      (RE.dispo ? htmlReel() : htmlLocal()) + '</section>';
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
    const choix = choisissables();
    /* Un contact attribué à un membre retiré garde son nom dans la liste, sinon le sélecteur
       afficherait « Non attribué » alors que l'attribution existe toujours. */
    if (cour && !choix.some(m => m.id === cour)) { const m = membre(cour); if (m) choix.unshift(m); }
    ancre.insertAdjacentHTML('afterend', '<label class="eq-fiche"><span class="mono">Attribué à</span>' +
      '<select class="champ" data-eq-assigne="' + esc(c.id) + '"><option value="">Non attribué</option>' +
      choix.map(m => '<option value="' + esc(m.id) + '"' + (cour === m.id ? ' selected' : '') + '>' + esc(m.nom) + ' · ' + NOM_ROLE[m.role] + '</option>').join('') +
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
        '<option value="-">Retirer l’attribution</option>' + choisissables().map(m => '<option value="' + esc(m.id) + '">' + esc(m.nom) + '</option>').join('') + '</select>');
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
    '[data-eq-assigne]', '[data-eq-lot]', '[data-eq-nom]', '[data-eq-role]', '[data-eq-suppr]', '[data-eq-ajout]', '[data-eq-nouveau]',
    '[data-eq-iemail]', '[data-eq-inom]', '[data-eq-irole]', '[data-eq-inviter]', '[data-eq-rrole]', '[data-eq-rretirer]',
    /* Contrats (contrats.js bloque aussi de son côté) et champs du rendez-vous de la fiche. */
    '[data-ct-creer]', '[data-ct-choix]', '[data-ct-dup]', '[data-ct-envoye]', '[data-ct-refuse]', '[data-rdv]'].join(',');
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
  /* Deux membres du même nom ne se distinguent plus dans « Attribué à » : refusé, casse, accents et
     espaces ignorés (nuit v33 n°7, mineur 7). `sauf` : le membre qu'on renomme. */
  const cleNom = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nomPris = (nom, sauf) => membres().some(m => m.id !== sauf && cleNom(m.nom) === cleNom(nom));
  const TXT_NOM_PRIS = nom => '« ' + nom + ' » est déjà dans l’équipe. Ajoute une initiale pour distinguer les deux (ex. « ' + nom + ' B. »)';
  function ajouterMembre() {
    const champ = $('[data-eq-nouveau]'); if (!champ) return;
    const nom = champ.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOM);
    if (!nom) { toast('Écris le nom de la personne'); return; }
    const ms = membres();
    if (ms.length >= MAX_MEMBRES) { toast(MAX_MEMBRES + ' membres au maximum'); return; }
    if (nomPris(nom)) { toast(TXT_NOM_PRIS(nom)); champ.focus(); return; }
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
    if (nomPris(nom, id)) { toast(TXT_NOM_PRIS(nom)); route(); return; }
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
    if (!confirm('Retirer ' + m.nom + ' de l’équipe ?' + (n ? '\n\n' + n + ' contact' + (n > 1 ? 's' : '') + (n > 1 ? ' redeviendront' : ' redeviendra') + ' « non attribué' + (n > 1 ? 's' : '') + " ». Aucun contact n'est supprimé." : ''))) return;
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

  /* ---------- écritures en base : inviter, changer un rôle, retirer ----------
     Tout passe par Compte.rpc. Rien n'est écrit en base depuis ici sans que Mehdi ait cliqué,
     et un retrait est confirmé en disant ce qu'il fait et ce qu'il ne fait pas. */
  function lisible(m) {
    const t = txt(m, 200);
    const cle = Object.keys(MESSAGES).find(k => t === k || t.indexOf(k) >= 0);
    return cle ? MESSAGES[cle] : 'action impossible pour le moment' + (t ? ' (' + t.slice(0, 120) + ')' : '');
  }
  /* Relecture après une écriture réussie. Une relecture ratée ne doit pas faire retomber le CRM
     en mode local : on garde la liste précédente et on rend la page avec ce qu'on sait. */
  async function relister() {
    const r = await appel(RPC_LISTER, {});
    const ms = r.ok ? nettoyerMembres(r.data) : null;
    if (ms && ms.length) { RE.dispo = true; RE.liste = ms; fusionner(); }
    route();
  }
  async function inviter() {
    const ce = $('[data-eq-iemail]'), cn = $('[data-eq-inom]'), cr = $('[data-eq-irole]');
    if (!ce || !cr) return;
    const email = nettoyerEmail(ce.value);
    if (!email) { toast('Écris un e-mail valide'); return; }
    const nom = txt(cn ? cn.value : '', MAX_NOM) || email.split('@')[0].slice(0, MAX_NOM);
    const r0 = ROLES.some(([k]) => k === cr.value) ? cr.value : 'commercial';
    if (RE.liste.some(x => x.email === email && x.etat !== 'retire')) { toast(MESSAGES.deja_membre); return; }
    if (RE.liste.filter(x => x.etat !== 'retire').length >= MAX_REEL) { toast(MESSAGES.trop_de_membres); return; }
    if (r0 === 'patron' && !confirm('Inviter ' + email + ' comme PATRON ?\n\nIl verra et modifiera tout cet espace, et pourra gérer l’équipe.')) return;
    const r = await appel(RPC_INVITER, { p_email: email, p_nom: nom, p_role: r0 });
    if (!r.ok) { toast('Invitation impossible : ' + lisible(r.erreur)); return; }
    ce.value = ''; if (cn) cn.value = '';
    toast(email + ' invité · ' + NOM_ROLE[r0] + ' · il crée son mot de passe depuis la page de connexion');
    relister();
  }
  async function changerRoleReel(email, valeur, select) {
    const em = nettoyerEmail(email); if (!em) return;
    const avant = RE.liste.find(x => x.email === em);
    if (!avant || !ROLES.some(([k]) => k === valeur) || avant.role === valeur) { route(); return; }
    if (em === monEmail()) { toast(MESSAGES.pas_soi_meme); route(); return; }
    if (valeur === 'patron' && !confirm('Passer ' + em + ' en PATRON ?\n\nIl verra et modifiera tout cet espace, et pourra gérer l’équipe.')) { if (select) select.value = avant.role; return; }
    const r = await appel(RPC_ROLE, { p_email: em, p_role: valeur });
    toast(r.ok ? em + ' · ' + NOM_ROLE[valeur] : 'Rôle inchangé : ' + lisible(r.erreur));
    relister();
  }
  async function retirerReel(email) {
    const em = nettoyerEmail(email); if (!em) return;
    if (em === monEmail()) { toast(MESSAGES.pas_soi_meme); return; }
    const m = membres().find(x => x.email === em);
    const n = m ? D.contacts.filter(c => assigneDe(c) === m.id).length : 0;
    if (!confirm('Retirer ' + em + ' de l’équipe ?\n\nIl ne pourra plus ouvrir cet espace. Rien n’est supprimé : ' +
      (n ? 'ses ' + n + ' contact' + (n > 1 ? 's' : '') + ' gardent son nom tant que tu ne les réattribues pas' : 'aucun contact ne lui est attribué') + '.')) return;
    const r = await appel(RPC_RETIRER, { p_email: em });
    toast(r.ok ? em + ' retiré de l’équipe' : 'Membre gardé : ' + lisible(r.erreur));
    relister();
  }

  /* ---------- branchements ---------- */
  /* « chargement » peut partir avant que ce script ne soit exécuté (app.js lance ses fetch pendant
     que le navigateur télécharge encore les modules) : on valide aussi au premier rendu. */
  CRM.on('chargement', () => { reparer(); sonder(); });
  reparer();
  CRM.on('rendu', ({ vue, param }) => {
    if (!D || typeof D !== 'object' || !Array.isArray(D.contacts)) return;
    if (!charges) reparer();
    if (!RE.sonde) sonder();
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
    const t = e.target.closest('[data-eq-ajout],[data-eq-suppr],[data-eq-inviter],[data-eq-rretirer]'); if (!t || t.disabled) return;
    if (t.dataset.eqSuppr) supprimerMembre(t.dataset.eqSuppr);
    else if (t.dataset.eqRretirer) retirerReel(t.dataset.eqRretirer);
    else if (t.dataset.eqInviter !== undefined) inviter();
    else ajouterMembre();
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || t.disabled) return;
    if (t.dataset.eqMoi !== undefined) { majEquipe(x => { if (membre(t.value)) x.moi = t.value; }); const m = membre(monId()); toast('Tu es ' + ((m || {}).nom || '?') + ' · ' + NOM_ROLE[role()]); }
    else if (t.dataset.eqNom) renommer(t.dataset.eqNom, t.value);
    else if (t.dataset.eqRole) changerRole(t.dataset.eqRole, t.value);
    else if (t.dataset.eqRrole) changerRoleReel(t.dataset.eqRrole, t.value, t);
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
    if (e.key !== 'Enter' || !e.target || !e.target.dataset) return;
    const d = e.target.dataset;
    if (d.eqNouveau !== undefined) { e.preventDefault(); ajouterMembre(); }
    else if (d.eqIemail !== undefined || d.eqInom !== undefined) { e.preventDefault(); inviter(); }
  });
  /* La fenêtre de recherche se remplit hors de route() : on la filtre à chaque changement. */
  const mod = $('#modale');
  if (mod && window.MutationObserver) new MutationObserver(filtrerModale).observe(mod, { childList: true, subtree: true });

  /* Accès en lecture pour les tests et d'autres modules. */
  window.Equipe = {
    lire: lireEquipe, membres, actif, role, visible, monId, assigne: assigneDe, charges: () => charges,
    choisissables,
    /* État du mode « vrais comptes » : dispo faux = le module tourne en local, comme avant. */
    reel: () => ({ dispo: RE.dispo, sonde: RE.sonde, liste: RE.liste.map(r => ({ email: r.email, nom: r.nom, role: r.role, etat: r.etat })) }),
    sonder, nettoyerMembres, monEmail
  };
})();
