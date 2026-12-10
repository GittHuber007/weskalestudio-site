/* CRM Weskale · module « entrées publiques » (réservation en ligne et formulaire de contact).
   Script autonome, chargé APRÈS app.js. Il utilise les fonctions globales de l'app (D, sauver, route, uid, journal,
   clesContact, changerEtape, ETAPES, lieux(), estDesinscrit, toast, esc, majPastille) et le bus CRM.on.

   Ce qu'il fait :
   1. à l'ouverture (CRM.on('chargement')), puis toutes les 60 s quand l'onglet est visible :
      lit les entrées non traitées de l'espace (crm_entrees_a_traiter), les fusionne dans D
      (réservation → c.rdv ; lead → contact nouveau ou existant, dédoublonné par clesContact),
      crée la tâche « Répondre sous 1 h », enregistre, ATTEND que l'enregistrement en ligne soit fait,
      puis seulement marque les entrées traitées (crm_entrees_marquer). Si le marquage échoue, la liste
      D.entreesTraitees empêche tout doublon au passage suivant ;
   2. ajoute dans Réglages un bloc « Réservation en ligne et formulaire » : disponibilités et liens publics.

   Besoin côté compte.js (proposition pour Ace, 4 lignes dans window.Compte) :
     rpc: function (nom, args) {
       var ok = ['crm_entrees_a_traiter', 'crm_entrees_marquer', 'crm_liens_lister', 'crm_lien_creer', 'crm_lien_revoquer'];
       if (ok.indexOf(nom) < 0) return Promise.resolve({ data: null, error: { message: 'rpc_non_autorisee' } });
       return sb.rpc(nom, args || {});
     },
   Sans Compte.rpc (copie de test sans compte), l'import ne fait rien et le bloc Réglages n'édite que les disponibilités. */
(function () {
  'use strict';
  if (!window.CRM) return;
  const MAX_TRAITEES = 1000, H = 36e5;
  const enLigne = () => !!(window.Compte && Compte.user && typeof Compte.rpc === 'function');
  const txt = (x, n) => String(x == null ? '' : x).slice(0, n);
  const pad = n => String(n).padStart(2, '0');
  /* Heure murale du navigateur, au format de c.rdv.quand (datetime-local), comme le reste du CRM. */
  const versLocal = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const ordre = k => ETAPES.findIndex(e => e[0] === k);
  const quandTexte = t => new Date(t).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  /* ---------- 1. fusion des entrées ---------- */
  function fusionner(entrees, maintenant) {
    maintenant = maintenant || Date.now();
    if (!Array.isArray(D.entreesTraitees)) D.entreesTraitees = [];
    const deja = new Set(D.entreesTraitees), faites = [], resume = { reservations: 0, leads: 0, crees: 0 };
    for (const e of entrees) {
      if (!e || typeof e.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(e.id)) continue;
      if (deja.has(e.id)) { faites.push(e.id); continue; }   // déjà fusionnée (marquage précédent échoué) : on la marque seulement
      /* Type inconnu (base abîmée) : on ne devine pas, et on ne la relit pas sans fin. */
      if (e.type !== 'reservation' && e.type !== 'lead') { faites.push(e.id); D.entreesTraitees.push(e.id); deja.add(e.id); continue; }
      const d = e.donnees && typeof e.donnees === 'object' ? e.donnees : {};
      const reservation = e.type === 'reservation';
      const debut = reservation ? new Date(e.debut).getTime() : NaN;
      /* Date illisible : on la marque, sinon crm_entrees_marquer ne la marquerait jamais et importer() la relirait toutes les 60 s. */
      if (reservation && !Number.isFinite(debut)) { faites.push(e.id); D.entreesTraitees.push(e.id); deja.add(e.id); continue; }
      const cand = { nom: txt(d.nom, 80), email: txt(d.email, 160), telephone: txt(d.telephone, 30), instagram: '' };
      const cles = clesContact(cand);
      /* Même règle de doublon que l'app (correspond/indexCles : numéro complet, ou 9 derniers chiffres si le pays est inconnu). */
      const pareil = typeof correspond === 'function' && typeof indexCles === 'function'
        ? x => correspond(indexCles(clesContact(x)), cles) : x => clesContact(x).some(k => cles.includes(k));
      let c = cles.length ? D.contacts.find(pareil) : null;
      const cree = new Date(e.cree_le).getTime() || maintenant;
      const message = txt(d.message, 1000);
      if (!c) {
        c = { id: uid(), nom: cand.nom || 'Sans nom', entreprise: txt(d.entreprise, 100), email: cand.email, telephone: cand.telephone, instagram: '', pays: '', ville: '',
          source: 'Site', etape: 'nouveau', valeur: 0, devise: (D.reglages && Array.isArray(D.reglages.devises) && D.reglages.devises[0]) || 'MAD',
          tags: [reservation ? 'réservation en ligne' : 'formulaire'], notes: message, cree, maj: maintenant, accord: true, desinscrit: false, alcool: false };
        D.contacts.push(c);
        journal(c.id, 'creation', 'Contact créé · ' + (reservation ? 'réservation en ligne' : 'formulaire du site') + (d.source && !reservation ? ' (' + txt(d.source, 40) + ')' : ''));
        resume.crees++;
        CRM.emit('contact-cree', { c, origine: reservation ? 'reservation' : 'formulaire' });
      } else {
        if (!c.email && cand.email) c.email = cand.email;
        if (!c.telephone && cand.telephone) c.telephone = cand.telephone;
        if (!c.entreprise && d.entreprise) c.entreprise = txt(d.entreprise, 100);
        const tag = reservation ? 'réservation en ligne' : 'formulaire';
        c.tags = [...new Set([...(c.tags || []), tag])];
        if (c.desinscrit || (typeof estDesinscrit === 'function' && estDesinscrit(c))) journal(c.id, 'note', 'Attention : ce contact était désinscrit. Il nous a écrit lui-même ; répondre seulement à sa demande.');
      }
      if (reservation) {
        /* Même fuseau que l'entreprise : on reprend l'heure exacte vue par le client (calculée par le serveur). Sinon : heure de ce navigateur. */
        let fzNav = ''; try { fzNav = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (er) {}
        const local = d.quandMur && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.quandMur) && fzNav === d.fuseau ? d.quandMur : versLocal(debut);
        if (c.rdv && c.rdv.quand && c.rdv.quand !== local && new Date(c.rdv.quand).getTime() > maintenant) journal(c.id, 'note', 'Rendez-vous précédent remplacé : ' + quandTexte(new Date(c.rdv.quand).getTime()));
        c.rdv = { quand: local, quandImport: local, debutUtc: new Date(debut).toISOString(), duree: Number(d.duree) || undefined,
          lieu: txt(d.lieu, 60) || (typeof lieux === 'function' ? lieux()[0] : ''), objet: message ? txt(message, 120) : 'Réservation en ligne', origine: 'en-ligne',
          rappels: d.consentement && d.consentement.rappels === true };
        if (c.etape === 'perdu' || ordre(c.etape) < ordre('rdv')) changerEtape(c, 'rdv', true, true);
        journal(c.id, 'message', 'Réservation en ligne : ' + quandTexte(debut) + (message ? ' · « ' + message + ' »' : '') + (c.rdv.rappels ? ' · accepte un rappel' : ''));
        CRM.emit('rdv', { c, type: 'fixe' });
        resume.reservations++;
      } else {
        if (['a-contacter', 'contacte', 'perdu'].includes(c.etape)) changerEtape(c, 'nouveau', true, true);
        journal(c.id, 'message', 'Formulaire du site : « ' + message + ' »');
        resume.leads++;
      }
      D.taches.push({ id: uid(), contact: c.id, titre: 'Répondre sous 1 h : ' + (reservation ? 'confirmer le rendez-vous du ' + quandTexte(debut) : 'demande du formulaire'),
        echeance: cree + H, fait: false, cree: maintenant, auto: 'entree-' + e.id });
      c.maj = maintenant;
      D.entreesTraitees.push(e.id); deja.add(e.id); faites.push(e.id);
    }
    if (D.entreesTraitees.length > MAX_TRAITEES) D.entreesTraitees = D.entreesTraitees.slice(-MAX_TRAITEES);
    return { faites, resume };
  }

  /* Attend que l'espace soit bien enregistré en ligne (au plus 20 s). */
  async function attendreEnregistrement() {
    if (!window.Compte) return true;
    try { await Compte.envoyerMaintenant(); } catch (e) {}
    for (let i = 0; i < 66 && Compte.attente; i++) await new Promise(r => setTimeout(r, 300));
    return !Compte.attente;
  }

  let enCours = false;
  async function importer() {
    if (enCours || !enLigne() || !D) return;
    enCours = true;
    try {
      const r = await Compte.rpc('crm_entrees_a_traiter', {});
      if (r.error || !Array.isArray(r.data) || !r.data.length) return;
      const { faites, resume } = fusionner(r.data);
      if (!faites.length) return;
      sauver();
      const n = resume.reservations + resume.leads;
      if (n) {
        toast(n + ' nouvelle' + (n > 1 ? 's' : '') + ' demande' + (n > 1 ? 's' : '') + ' du site' + (resume.reservations ? ' · ' + resume.reservations + ' rendez-vous' : ''));
        const a = document.activeElement;
        if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) route(); else majPastille();
      }
      if (await attendreEnregistrement()) await Compte.rpc('crm_entrees_marquer', { p_ids: faites });
    } catch (e) { console.warn('Entrées publiques :', e); }
    finally { enCours = false; }
  }
  CRM.on('chargement', () => { setTimeout(importer, 0); });
  setInterval(() => { if (document.visibilityState === 'visible') importer(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') importer(); });

  /* ---------- 2. Réglages : disponibilités et liens publics ---------- */
  const JOURS = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [0, 'Dimanche']];
  const FUSEAUX = ['Africa/Casablanca', 'Europe/Paris', 'Europe/London', 'Asia/Dubai'];
  const DEFAUT = { actif: false, fuseau: 'Africa/Casablanca', duree: 30, delaiMin: 120, horizon: 21, tampon: 0, jours: { 1: [['09:00', '12:30'], ['14:00', '18:00']], 2: [['09:00', '12:30'], ['14:00', '18:00']], 3: [['09:00', '12:30'], ['14:00', '18:00']], 4: [['09:00', '12:30'], ['14:00', '18:00']], 5: [['09:00', '12:30'], ['14:00', '18:00']], 6: [], 0: [] }, fermes: [], lieu: '', titre: '' };
  let module = null;
  /* Un 404 sur ce fichier ne doit pas laisser une erreur non rattrapée : on le dit et on réessaiera. */
  const creneaux = () => module || (module = import('./public/creneaux.js').catch(() => {
    module = null; toast('Le calcul des créneaux n’a pas pu être chargé. Recharge la page.'); return null;
  }));
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'public/';
  const plagesTexte = l => (l || []).map(p => p[0] + '-' + p[1]).join(', ');
  const lirePlages = s => String(s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).map(x => x.split(/\s*[-–à]\s*/)).filter(p => p.length === 2).map(p => p.map(h => h.length === 4 ? '0' + h : h));

  /* Équipe : seul le patron règle la réservation en ligne. Ce bloc arrive après la neutralisation d'equipe.js
     (il attend le calcul des créneaux) : il se bloque donc lui-même. Copier un lien reste permis. */
  const restreint = () => typeof equipeRestreint === 'function' && equipeRestreint();
  function bloquer(zone) {
    if (!restreint()) return;
    zone.querySelectorAll('input,select,textarea,button').forEach(el => {
      if (el.dataset.epCopier !== undefined) return;
      el.disabled = true; el.setAttribute('aria-disabled', 'true'); el.classList.add('eq-ro'); if (!el.title) el.title = 'Réservé au patron';
    });
  }
  function rdvOccupes(duree) {
    return D.contacts.filter(c => c.rdv && c.rdv.quand).map(c => { const t = new Date(c.rdv.quand).getTime(); return { debut: t, fin: t + (Number(c.rdv.duree) || duree) * 6e4 }; }).filter(o => Number.isFinite(o.debut));
  }

  async function blocReglages() {
    const vue = document.getElementById('vue'); if (!vue || !D) return;
    const C = await creneaux(); if (!C) return;
    if (!/^#\/reglages/.test(location.hash) || document.getElementById('bloc-entrees')) return;
    const r = D.reglages || {}, d = C.normaliserDispo(r.disponibilites || DEFAUT) || C.normaliserDispo(DEFAUT);
    const pp = r.pagesPubliques || {};
    const sec = document.createElement('section');
    sec.className = 'bloc'; sec.id = 'bloc-entrees'; sec.style.marginTop = '16px';
    const fz = FUSEAUX.includes(d.fuseau) ? FUSEAUX : [d.fuseau, ...FUSEAUX];
    sec.innerHTML = `<h2>Réservation en ligne et formulaire</h2>
      <p class="vide" style="padding:0 0 10px">Tes clients choisissent un créneau libre ou t'écrivent depuis une page publique. Chaque demande arrive ici avec la tâche « Répondre sous 1 h ». Aucun message n'est envoyé automatiquement au client.</p>
      <div class="drapeaux"><label><input type="checkbox" data-ep="actif" ${d.actif ? 'checked' : ''}> Réservation en ligne ouverte</label></div>
      <div class="champs champs--2" style="margin-top:10px">
        <label><span class="mono">Fuseau horaire</span><select class="champ" data-ep="fuseau">${fz.map(f => `<option ${f === d.fuseau ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
        <label><span class="mono">Durée d'un rendez-vous (min)</span><input class="champ" type="number" min="10" max="240" step="5" value="${d.duree}" data-ep="duree"></label>
        <label><span class="mono">Délai minimum avant un rendez-vous (heures, 0,5 = 30 min)</span><input class="champ" type="number" min="0" max="168" step="0.5" value="${Math.round(d.delaiMin / 60 * 100) / 100}" data-ep="delai"></label>
        <label><span class="mono">Réservable jusqu'à (jours)</span><input class="champ" type="number" min="1" max="60" value="${d.horizon}" data-ep="horizon"></label>
        <label><span class="mono">Pause entre deux rendez-vous (min)</span><input class="champ" type="number" min="0" max="120" step="5" value="${d.tampon}" data-ep="tampon"></label>
        <label><span class="mono">Lieu affiché</span><input class="champ" maxlength="60" value="${esc(d.lieu)}" data-ep="lieu" placeholder="Ex. En boutique, 12 rue…"></label>
        <label><span class="mono">Titre de la page</span><input class="champ" maxlength="80" value="${esc(d.titre)}" data-ep="titre" placeholder="Prendre rendez-vous"></label>
        <label><span class="mono">Lien de ta politique de confidentialité</span><input class="champ" maxlength="300" value="${esc(pp.confidentialite || '')}" data-ep="confid" placeholder="https://…"></label>
      </div>
      <p class="mono" style="margin:14px 0 6px">Heures d'ouverture (vide = fermé) · ex. 09:00-12:30, 14:00-18:00</p>
      <div class="champs champs--2">${JOURS.map(([j, n]) => `<label><span class="mono">${n}</span><input class="champ" value="${esc(plagesTexte(d.jours[j]))}" data-ep-jour="${j}"></label>`).join('')}</div>
      <label style="display:block;margin-top:10px"><span class="mono">Jours fermés (un par ligne, AAAA-MM-JJ)</span><textarea class="champ" style="width:100%;min-height:64px" data-ep="fermes">${esc(d.fermes.join('\n'))}</textarea></label>
      <div class="actions" style="margin-top:10px"><button class="btn btn--lime btn--petit" data-ep-ok>Enregistrer les disponibilités</button></div>
      <p class="vide" data-ep-apercu style="padding:8px 0 0"></p>
      <h2 style="margin-top:18px">Liens publics</h2>
      <div data-ep-liens><p class="vide">${enLigne() ? 'Chargement…' : 'Les liens publics se créent depuis le CRM en ligne (compte connecté).'}</p></div>`;
    vue.appendChild(sec);
    bloquer(sec);
    apercu(C);
    sec.querySelector('[data-ep-ok]').addEventListener('click', () => enregistrer(sec, C));
    if (enLigne()) afficherLiens(sec);
  }

  function enregistrer(sec, C) {
    if (restreint()) { toast('Réservé au patron : les disponibilités ne changent pas'); return; }
    const v = k => sec.querySelector(`[data-ep="${k}"]`);
    const jours = {}, fautes = [];
    sec.querySelectorAll('[data-ep-jour]').forEach(el => {
      const morceaux = el.value.split(/[,;]/).map(x => x.trim()).filter(Boolean), pl = lirePlages(el.value); jours[el.dataset.epJour] = pl;
      const ok = C.normaliserDispo({ jours: { [el.dataset.epJour]: pl } }).jours[el.dataset.epJour].length;
      if (ok !== morceaux.length) fautes.push(JOURS.find(x => String(x[0]) === el.dataset.epJour)[1]);
    });
    if (fautes.length) { toast('Heures à corriger : ' + fautes.join(', ') + ' (format 09:00-12:30, 4 plages par jour au plus)'); return; }
    const confid = v('confid').value.trim();
    if (confid && !/^https:\/\/[^\s"'<>]{4,300}$/.test(confid)) { toast('Le lien de confidentialité doit commencer par https://'); return; }
    const brut = { actif: v('actif').checked, fuseau: v('fuseau').value, duree: Number(v('duree').value), delaiMin: Math.round(Number(v('delai').value) * 60), horizon: Number(v('horizon').value),
      tampon: Number(v('tampon').value), jours, fermes: v('fermes').value.split(/\s+/).filter(Boolean), lieu: v('lieu').value.trim(), titre: v('titre').value.trim() };
    const n = C.normaliserDispo(brut);
    /* On compte les dates vraiment écartées, pas l'écart de longueur : un simple doublon n'est pas une faute de format. */
    const ignores = brut.fermes.filter(f => !n.fermes.includes(f)).length;
    D.reglages = D.reglages || {};
    D.reglages.disponibilites = n;
    D.reglages.pagesPubliques = { ...(D.reglages.pagesPubliques || {}), confidentialite: confid };
    sauver(); apercu(C);
    toast('Disponibilités enregistrées' + (ignores > 0 ? ' · ' + ignores + ' date(s) fermée(s) ignorée(s) : date inexistante ou mal écrite (format AAAA-MM-JJ)' : ''));
  }

  function apercu(C) {
    const el = document.querySelector('[data-ep-apercu]'); if (!el) return;
    const d = C.normaliserDispo((D.reglages || {}).disponibilites);
    if (!d || !d.actif) { el.textContent = 'Réservation en ligne fermée : la page publique n’affiche aucun créneau.'; return; }
    const l = C.genererCreneaux(d, { occupes: rdvOccupes(d.duree) });
    /* Mise en forme comme reserver.js : heure murale calculée par creneaux.js, puis mise en forme en UTC.
       Donner le fuseau de l'entreprise à Intl reviendrait à la base de fuseaux du navigateur, qui peut diverger d'une heure. */
    const f = t => { const w = C.utcEnMur(d.fuseau, t); return new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi))); };
    /* genererCreneaux boucle d'aujourd'hui à aujourd'hui + horizon : la grille couvre horizon + 1 journées. */
    el.textContent = l.length ? l.length + ' créneaux libres sur ' + (d.horizon + 1) + ' jours (aujourd’hui et les ' + d.horizon + ' suivants). Prochains : ' + l.slice(0, 4).map(f).join(' · ') + ' (heure de ' + d.fuseau.split('/').pop().replace('_', ' ') + ')'
      : 'Aucun créneau libre avec ces réglages : vérifie les heures d’ouverture et le délai minimum.';
    if (!(D.reglages && D.reglages.identite && D.reglages.identite.entreprise)) el.textContent += ' · Renseigne le nom de ton entreprise (plus haut) : il s’affiche sur la page publique.';
  }

  async function afficherLiens(sec) {
    const zone = sec.querySelector('[data-ep-liens]');
    const r = await Compte.rpc('crm_liens_lister', {});
    if (r.error) { zone.innerHTML = '<p class="vide">Liens indisponibles pour le moment.</p>'; return; }
    const actifs = (r.data || []).filter(l => !l.revoque_le && /^[A-Za-z0-9_-]{20,64}$/.test(l.slug));
    const url = (l, page) => base() + page + '.html?l=' + l.slug;
    zone.innerHTML = (actifs.length ? actifs.map(l => `<div class="ligne" style="flex-wrap:wrap;gap:8px">
        <span class="mono">Créé le ${esc(new Date(l.cree_le).toLocaleDateString('fr-FR'))}</span>
        ${l.reservation ? `<button class="btn btn--petit" data-ep-copier="${esc(url(l, 'reserver'))}">Copier le lien de réservation</button>` : ''}
        ${l.formulaire ? `<button class="btn btn--petit" data-ep-copier="${esc(url(l, 'formulaire'))}">Copier le lien du formulaire</button>
          <button class="btn btn--petit" data-ep-copier="${esc(codeIframe(url(l, 'formulaire')))}">Copier le code à intégrer (site)</button>` : ''}
        <button class="btn btn--petit btn--danger" data-ep-revoquer="${esc(l.slug)}">Révoquer</button></div>`).join('')
      : '<p class="vide">Aucun lien actif.</p>') + (actifs.length < 5 ? '<div class="actions" style="margin-top:10px"><button class="btn btn--petit btn--lime" data-ep-creer>+ Créer un lien (réservation et formulaire)</button></div>' : '');
    zone.querySelectorAll('[data-ep-copier]').forEach(b => b.addEventListener('click', () => navigator.clipboard.writeText(b.dataset.epCopier).then(() => toast('Copié')).catch(() => toast('Copie impossible'))));
    zone.querySelectorAll('[data-ep-revoquer]').forEach(b => b.addEventListener('click', async () => {
      if (restreint()) { toast('Réservé au patron'); return; }
      if (!confirm('Révoquer ce lien ? Les pages qui l’utilisent cesseront de fonctionner tout de suite. Les demandes déjà reçues sont gardées.')) return;
      const x = await Compte.rpc('crm_lien_revoquer', { p_slug: b.dataset.epRevoquer }); toast(x.error ? 'Révocation impossible' : 'Lien révoqué'); afficherLiens(sec);
    }));
    const cr = zone.querySelector('[data-ep-creer]');
    bloquer(zone);
    if (cr) cr.addEventListener('click', async () => { if (restreint()) { toast('Réservé au patron'); return; } const x = await Compte.rpc('crm_lien_creer', { p_reservation: true, p_formulaire: true }); toast(x.error ? 'Création impossible' : 'Lien créé'); afficherLiens(sec); });
  }
  function codeIframe(src) {
    return '<iframe id="weskale-crm" src="' + src + '&entete=0" title="Formulaire de contact" loading="lazy" style="width:100%;min-height:560px;border:0"></iframe>\n'
      + '<script>addEventListener("message",function(e){if(e.origin==="' + location.origin + '"&&e.data&&e.data.type==="weskale-crm-hauteur"){document.getElementById("weskale-crm").style.height=e.data.hauteur+"px"}})</' + 'script>';
  }

  CRM.on('rendu', x => { if (x && x.vue === 'reglages') blocReglages(); });
  window.CRMEntrees = { fusionner, importer, versLocal };
})();
