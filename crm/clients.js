/* CRM Weskale · module « Accès des clients » (clients.js).
   Script autonome, chargé APRÈS app.js. Il ajoute dans Réglages un bloc qui permet au PROPRIÉTAIRE
   d'ouvrir lui-même un accès au CRM à un nouveau client, sans écrire une ligne SQL à la main.

   Ce qu'il fait :
   1. visible seulement si window.Compte && Compte.role === 'proprietaire' (aucun client ne le voit) ;
   2. liste les accès existants : e-mail, rôle, date d'ouverture, et si le compte s'est déjà connecté ;
   3. ouvre un accès (e-mail + rôle + nom), change un rôle, retire un accès.

   Règles tenues par ce fichier :
   * tout passe par Compte.rpc(...). Aucun appel direct à la base, aucune table lue ni écrite ici ;
   * rien n'est envoyé avant d'avoir validé la saisie (format de l'e-mail, rôle connu, longueurs) ;
   * tout ce qui vient de la base est écrit avec esc() : un nom piégé s'affiche comme du texte ;
   * un propriétaire ne peut pas se retirer lui-même ni se rétrograder (l'interface l'empêche, la base le refuse aussi) ;
   * sans Compte.rpc (copie de test, version locale), le bloc s'affiche en lecture avec un message clair
     et n'appelle rien du tout.

   Ce module n'écrit AUCUNE donnée dans D : les accès vivent dans la table crm_acces, pas dans l'espace.

   Besoin côté compte.js : Compte.rpc (la même fonction que celle attendue par entrees.js, avec
   quatre noms de plus dans la liste blanche). Les lignes exactes sont dans
   registre/tests-crm/module-clients.md.
   Besoin côté base : serveur/migration-comptes-clients.sql (NON appliquée). */
(function () {
  'use strict';
  if (!window.CRM) return;

  const MAX_ACCES = 50;        /* au-delà, le formulaire d'ouverture se ferme : garde-fou, pas une limite commerciale */
  const MAX_LIGNES = 200;      /* ce qu'on accepte d'afficher même si la base renvoie plus */
  const MAX_EMAIL = 160, MAX_NOM = 80;
  const ROLES = [['client', 'Client'], ['proprietaire', 'Propriétaire']];
  const NOM_ROLE = r => (ROLES.find(x => x[0] === r) || ['', String(r || '')])[1];
  const EST_ROLE = r => ROLES.some(x => x[0] === r);
  /* E-mail : un seul @, pas d'espace, domaine avec au moins un point. Volontairement strict :
     mieux vaut refuser une adresse exotique que d'ouvrir un accès à une adresse fausse. */
  const EMAIL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

  const proprio = () => !!(window.Compte && Compte.role === 'proprietaire');
  /* Les fonctions d'accès des clients ne sont pas encore posées en base : le bloc reste en lecture tant que compte.js ne les permet pas. */
  const enLigne = () => !!(window.Compte && typeof Compte.rpc === 'function' && typeof Compte.rpcPermis === 'function' && Compte.rpcPermis('crm_acces_lister'));
  const moiEmail = () => String((window.Compte && Compte.email) || '').trim().toLowerCase();
  const txt = (x, n) => String(x == null ? '' : x).slice(0, n);
  const jour = v => { const t = new Date(v).getTime(); return Number.isFinite(t) ? fmtDate(t) : 'date inconnue'; };

  /* ---------- 1. validation de la saisie (avant tout appel) ---------- */
  /* Renvoie { email, role, nom } propre, ou { erreur: 'phrase pour Mehdi' }. */
  function valider(email, role, nom) {
    const e = String(email == null ? '' : email).trim().toLowerCase();
    const n = String(nom == null ? '' : nom).trim();
    const r = String(role == null ? '' : role).trim();
    if (!e) return { erreur: 'Indique l’e-mail du client.' };
    if (e.length > MAX_EMAIL) return { erreur: 'E-mail trop long (' + MAX_EMAIL + ' caractères au plus).' };
    if (!EMAIL.test(e)) return { erreur: 'E-mail mal formé : vérifie l’adresse (exemple : nom@entreprise.com).' };
    if (!EST_ROLE(r)) return { erreur: 'Rôle inconnu : choisis « Client » ou « Propriétaire ».' };
    if (n.length > MAX_NOM) return { erreur: 'Nom trop long (' + MAX_NOM + ' caractères au plus).' };
    return { email: e, role: r, nom: n };
  }

  /* ---------- 2. appels à la base, toujours par Compte.rpc ---------- */
  const MESSAGES = {
    interdit: 'Seul un compte propriétaire peut gérer les accès.',
    acces_deja_ouvert: 'Cet e-mail a déjà un accès.',
    email_invalide: 'E-mail refusé par la base : vérifie l’adresse.',
    role_invalide: 'Rôle inconnu.',
    pas_soi_meme: 'Tu ne peux pas modifier ni retirer ton propre accès.',
    dernier_proprietaire: 'Il doit rester au moins un propriétaire.',
    introuvable: 'Cet accès n’existe pas (ou plus).',
    trop_d_acces: 'Trop d’accès ouverts : retires-en un avant d’en ouvrir un autre.',
    rpc_non_autorisee: 'Appel refusé par le CRM (liste blanche de compte.js).'
  };
  /* La base lève des erreurs courtes (« interdit », « pas_soi_meme »…). On cherche ce mot dans le message
     renvoyé, qui peut être enveloppé par Supabase, et on affiche une phrase compréhensible. */
  const lisible = m => {
    const s = String(m || '').trim();
    const cle = Object.keys(MESSAGES).find(k => s === k || s.includes(k));
    return cle ? MESSAGES[cle] : 'action impossible pour le moment' + (s ? ' (' + txt(s, 120) + ')' : '');
  };

  async function appel(nom, args) {
    if (!enLigne()) return { data: null, error: { message: 'hors_ligne' } };
    try {
      const r = await Compte.rpc(nom, args || {});
      return r && typeof r === 'object' ? r : { data: null, error: { message: 'reponse_invalide' } };
    } catch (e) {
      return { data: null, error: { message: (e && e.message) || 'erreur' } };
    }
  }

  /* Ce que la base renvoie n'est jamais pris tel quel : type, longueur, rôle connu. */
  function nettoyerLignes(data) {
    if (!Array.isArray(data)) return [];
    const vus = new Set(), out = [];
    for (const l of data) {
      if (!l || typeof l !== 'object') continue;
      const email = txt(l.email, MAX_EMAIL).trim().toLowerCase();
      if (!email || vus.has(email)) continue;
      vus.add(email);
      out.push({
        email,
        role: EST_ROLE(l.role) ? l.role : txt(l.role, 40),
        nom: txt(l.nom, MAX_NOM),
        cree: l.cree_le == null ? null : l.cree_le,
        connecte: l.connecte_le == null ? null : l.connecte_le,
        confirme: l.confirme === true,
        moi: l.moi === true || email === moiEmail()
      });
      if (out.length >= MAX_LIGNES) break;
    }
    return out.sort((a, b) => (a.role === b.role ? 0 : a.role === 'proprietaire' ? -1 : 1) || a.email.localeCompare(b.email));
  }

  /* ---------- 3. le bloc dans Réglages ---------- */
  let lignes = [], chargement = false;

  function htmlBloc() {
    const dispo = enLigne();
    const form = `<div class="champs champs--2 cl-form">
        <label><span class="mono">E-mail du client</span><input class="champ" type="email" maxlength="${MAX_EMAIL}" data-cl-email placeholder="nom@entreprise.com" ${dispo ? '' : 'disabled'}></label>
        <label><span class="mono">Nom (facultatif)</span><input class="champ" maxlength="${MAX_NOM}" data-cl-nom placeholder="Prénom et nom, ou entreprise" ${dispo ? '' : 'disabled'}></label>
        <label><span class="mono">Rôle</span><select class="champ" data-cl-nouveau-role ${dispo ? '' : 'disabled'}>${ROLES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      </div>
      <div class="actions cl-actions"><button type="button" class="btn btn--lime" data-cl-ouvrir ${dispo ? '' : 'disabled'}>Ouvrir l’accès</button></div>`;
    return `<section class="bloc cl-reg" id="acces-clients" aria-label="Accès des clients">
      <h2>Accès des clients <span class="tag cl-compte" data-cl-compte></span></h2>
      <p class="vide cl-intro">Ouvre l’accès au CRM à un nouveau client : il reçoit sa propre page de connexion et son propre espace, séparé du tien. Un <b>client</b> ne voit que ses données. Un <b>propriétaire</b> peut en plus gérer les accès. Retirer un accès ne supprime jamais les données du compte : il ne peut simplement plus entrer.</p>
      ${dispo ? form : (window.Compte && Compte.user
        /* Compte connecté sans la fonction : dire la vraie raison, pas « page de test ». */
        ? '<p class="cl-hors-ligne">L’ouverture d’accès pour tes clients n’est pas encore disponible sur ton compte. Rien n’est appelé ici.</p>'
        : '<p class="cl-hors-ligne">Cette page de test n’est pas reliée à la base : les accès se gèrent uniquement depuis le CRM en ligne, avec un compte propriétaire connecté. Rien n’est appelé ici.</p>')}
      <div class="cl-liste" data-cl-liste><p class="vide">${dispo ? 'Chargement des accès…' : 'Aucun accès à afficher hors connexion.'}</p></div>
    </section>`;
  }

  function htmlLigne(l) {
    const soi = l.moi;
    const etat = l.connecte
      ? '<span class="tag cl-tag-vu">Déjà connecté · ' + esc(jour(l.connecte)) + '</span>'
      : '<span class="tag cl-tag-jamais">Jamais connecté</span>';
    return `<div class="ligne cl-ligne" data-cl-item="${esc(l.email)}">
      <div class="ligne__t cl-ligne__t">
        <b>${esc(l.email)}</b>
        <small>${l.nom ? esc(l.nom) + ' · ' : ''}accès ouvert le ${esc(jour(l.cree))} ${etat}${l.confirme ? '' : ' <span class="tag cl-tag-attente">E-mail pas encore confirmé</span>'}${soi ? ' <span class="tag cl-tag-moi">Toi</span>' : ''}</small>
      </div>
      <div class="cl-ligne__actions">
        <select class="champ cl-select" data-cl-role="${esc(l.email)}" aria-label="Rôle de ${esc(l.email)}" ${soi ? 'disabled' : ''}>
          ${ROLES.map(([k, t]) => `<option value="${k}" ${l.role === k ? 'selected' : ''}>${t}</option>`).join('')}
          ${EST_ROLE(l.role) ? '' : `<option value="${esc(l.role)}" selected>${esc(l.role)} (inconnu)</option>`}
        </select>
        <button type="button" class="btn btn--petit btn--danger" data-cl-retirer="${esc(l.email)}" ${soi ? 'disabled' : ''}>Retirer</button>
      </div>
    </div>`;
  }

  function dessinerListe() {
    const zone = document.querySelector('[data-cl-liste]'); if (!zone) return;
    const compte = document.querySelector('[data-cl-compte]');
    if (compte) compte.textContent = lignes.length ? String(lignes.length) : '';
    const ouvrir = document.querySelector('[data-cl-ouvrir]');
    if (ouvrir && enLigne()) {
      const plein = lignes.length >= MAX_ACCES;
      ouvrir.disabled = plein;
      ouvrir.title = plein ? MESSAGES.trop_d_acces : '';
    }
    if (chargement) { zone.innerHTML = '<p class="vide">Chargement des accès…</p>'; return; }
    zone.innerHTML = lignes.length
      ? '<div class="liste">' + lignes.map(htmlLigne).join('') + '</div>'
      : '<p class="vide">Aucun accès lisible. Vérifie que la migration des accès est appliquée.</p>';
  }

  async function charger() {
    if (!enLigne()) return;
    chargement = true; dessinerListe();
    const r = await appel('crm_acces_lister', {});
    chargement = false;
    if (r.error) {
      lignes = [];
      const zone = document.querySelector('[data-cl-liste]');
      if (zone) zone.innerHTML = '<p class="vide">Accès indisponibles : ' + esc(lisible(r.error.message)) + '</p>';
      return;
    }
    lignes = nettoyerLignes(r.data);
    dessinerListe();
  }

  function injecterReglages() {
    const vue = document.getElementById('vue');
    if (!vue || !proprio() || vue.querySelector('.cl-reg')) return;
    const blocs = vue.querySelectorAll(':scope > section.bloc, :scope > .grille2');
    const dernier = blocs.length ? blocs[blocs.length - 1] : null;
    if (dernier) dernier.insertAdjacentHTML('afterend', htmlBloc());
    else vue.insertAdjacentHTML('beforeend', htmlBloc());
    lignes = []; chargement = false;
    if (enLigne()) charger();
  }

  /* ---------- 4. actions ---------- */
  /* Un seul appel à la fois : un double clic (ou Entrée puis clic) quand la base est lente n'ouvre pas deux fois. */
  let ouverture = false;
  async function ouvrir() {
    if (ouverture) return;
    ouverture = true;
    const b = document.querySelector('[data-cl-ouvrir]'), texte = b ? b.textContent : '';
    if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    try { await ouvrirAcces(); }
    finally {
      ouverture = false;
      if (b && document.contains(b)) { b.removeAttribute('aria-busy'); b.textContent = texte; b.disabled = enLigne() ? lignes.length >= MAX_ACCES : true; }
    }
  }
  async function ouvrirAcces() {
    const e = document.querySelector('[data-cl-email]'), n = document.querySelector('[data-cl-nom]'), s = document.querySelector('[data-cl-nouveau-role]');
    if (!e || !s) return;
    const v = valider(e.value, s.value, n ? n.value : '');
    if (v.erreur) { toast(v.erreur); return; }
    if (lignes.length >= MAX_ACCES) { toast(MESSAGES.trop_d_acces); return; }
    if (lignes.some(l => l.email === v.email)) { toast(MESSAGES.acces_deja_ouvert); return; }
    if (v.role === 'proprietaire' && !confirm('Ouvrir un accès PROPRIÉTAIRE à ' + v.email + ' ? Il pourra gérer les accès, dont le tien.')) return;
    const bouton = document.querySelector('[data-cl-ouvrir]'); if (bouton) bouton.textContent = 'Ouverture…';
    const r = await appel('crm_acces_ouvrir', { p_email: v.email, p_role: v.role, p_nom: v.nom });
    if (r.error) { toast('Accès non ouvert : ' + lisible(r.error.message)); return; }
    e.value = ''; if (n) n.value = '';
    toast('Accès ouvert pour ' + v.email + ' · il doit maintenant créer son mot de passe depuis la page de connexion.');
    charger();
  }

  async function changerRole(email, role, select) {
    const v = valider(email, role, '');
    if (v.erreur) { toast(v.erreur); charger(); return; }
    if (v.email === moiEmail()) { toast(MESSAGES.pas_soi_meme); charger(); return; }
    const avant = lignes.find(l => l.email === v.email);
    if (avant && avant.role === v.role) return;
    const txtConf = v.role === 'proprietaire'
      ? 'Passer ' + v.email + ' en PROPRIÉTAIRE ? Il pourra gérer les accès, dont le tien.'
      : 'Repasser ' + v.email + ' en simple client ? Il ne pourra plus gérer les accès.';
    if (!confirm(txtConf)) { if (select && avant) select.value = avant.role; return; }
    const r = await appel('crm_acces_role', { p_email: v.email, p_role: v.role });
    toast(r.error ? 'Rôle inchangé : ' + lisible(r.error.message) : 'Rôle de ' + v.email + ' : ' + NOM_ROLE(v.role).toLowerCase());
    charger();
  }

  async function retirer(email) {
    const v = valider(email, 'client', '');
    if (v.erreur) { toast(v.erreur); return; }
    if (v.email === moiEmail()) { toast(MESSAGES.pas_soi_meme); return; }
    if (!confirm('Retirer l’accès de ' + v.email + ' ?\n\nIl ne pourra plus ouvrir le CRM. Ses données ne sont PAS supprimées : elles restent dans la base, simplement inaccessibles. Tu peux lui réouvrir l’accès plus tard avec le même e-mail et il retrouvera son espace.')) return;
    const r = await appel('crm_acces_retirer', { p_email: v.email });
    toast(r.error ? 'Accès gardé : ' + lisible(r.error.message) : 'Accès retiré · les données de ' + v.email + ' sont conservées');
    charger();
  }

  /* ---------- 5. un seul écouteur délégué, comme app.js ---------- */
  document.addEventListener('click', ev => {
    if (!document.querySelector('.cl-reg')) return;
    const b = ev.target.closest('[data-cl-ouvrir], [data-cl-retirer]');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-cl-ouvrir')) ouvrir();
    else retirer(b.dataset.clRetirer);
  });
  /* Entrée dans le champ e-mail (ou nom) valide le formulaire, comme le bouton « Ouvrir l’accès ». */
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || ev.isComposing || ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const x = ev.target; if (!x || !x.closest || !x.closest('.cl-reg') || !x.matches('[data-cl-email], [data-cl-nom]') || x.disabled) return;
    ev.preventDefault();
    const b = document.querySelector('[data-cl-ouvrir]');
    if (b && !b.disabled) ouvrir();
  });
  document.addEventListener('change', ev => {
    const s = ev.target.closest('[data-cl-role]');
    if (!s || s.disabled || !document.querySelector('.cl-reg')) return;
    changerRole(s.dataset.clRole, s.value, s);
  });

  CRM.on('rendu', x => { if (x && x.vue === 'reglages') injecterReglages(); });

  /* Pour le banc : rien d'autre ne s'appuie sur cet objet. */
  window.Clients = { valider, injecterReglages, charger, liste: () => lignes.slice(), proprio, enLigne };
})();
