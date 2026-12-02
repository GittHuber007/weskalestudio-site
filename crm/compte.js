/* CRM Weskale : comptes et espace de données en ligne (Supabase).
   Chaque compte n'accède qu'à son propre espace (règles RLS côté base).
   Seuls les e-mails ajoutés dans crm_acces peuvent entrer.
   La clé ci-dessous est la clé publique (publishable) du projet : elle est faite pour le navigateur,
   la protection vient des règles de la base. Aucun mot de passe n'est écrit ici. */
(function () {
  'use strict';
  var SB_URL = 'https://qlwubgdhimtvtelkxgzc.supabase.co';
  var SB_CLE = 'sb_publishable_sDyyhsyX6_mDB63UExJtrQ_g5vjWWyl';
  var sb = window.supabase.createClient(SB_URL, SB_CLE, { auth: { persistSession: true, storageKey: 'wkcrm-auth', detectSessionInUrl: true } });

  var etat = { user: null, role: null, nom: null, timer: null, enCours: false, enAttente: null };

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var ecran = null;
  function afficher(contenu) {
    if (!ecran) { ecran = el('<div class="cx" role="dialog" aria-modal="true"><div class="cx__carte"></div></div>'); document.body.appendChild(ecran); }
    ecran.hidden = false;
    ecran.querySelector('.cx__carte').innerHTML =
      '<div class="cx__logo"><img src="assets/logo-w.png" alt=""><span>Weskale<small>CRM</small></span></div>' + contenu;
    var p = ecran.querySelector('input'); if (p) p.focus();
  }
  function cacher() { if (ecran) ecran.hidden = true; }
  function message(txt, erreur) { var m = ecran && ecran.querySelector('.cx__msg'); if (m) { m.textContent = txt; m.className = 'cx__msg' + (erreur ? ' cx__msg--err' : ''); } }

  function traduire(err) {
    var m = (err && err.message) || '';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Confirme d’abord ton e-mail : clique sur le lien reçu, puis reconnecte-toi.';
    if (/User already registered/i.test(m)) return 'Ce compte existe déjà : connecte-toi, ou utilise « Mot de passe oublié ».';
    if (/Password should be at least/i.test(m)) return 'Le mot de passe doit faire au moins 8 caractères.';
    if (/rate limit/i.test(m)) return 'Trop d’essais d’affilée. Réessaie dans quelques minutes.';
    return m || 'Une erreur est survenue. Réessaie.';
  }
  var lienRetour = function () { return location.origin + location.pathname; };

  function formConnexion(onOk) {
    afficher('<h1>Connexion</h1><p class="cx__sous">Accès réservé. Chaque compte ne voit que son propre CRM.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Mot de passe</span><input type="password" autocomplete="current-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="connexion">Se connecter</button>' +
      '<p class="cx__msg"></p>' +
      '<div class="cx__liens"><button data-cx-act="vers-creation">Première connexion : créer mon mot de passe</button><button data-cx-act="oubli">Mot de passe oublié</button></div>');
    brancher(onOk);
  }
  function formCreation(onOk) {
    afficher('<h1>Créer mon accès</h1><p class="cx__sous">Uniquement pour un e-mail déjà autorisé par Weskale Studio.</p>' +
      '<label><span>E-mail</span><input type="email" autocomplete="username" data-cx="email"></label>' +
      '<label><span>Choisis ton mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="creation">Créer mon accès</button>' +
      '<p class="cx__msg"></p><div class="cx__liens"><button data-cx-act="vers-connexion">J’ai déjà un mot de passe</button></div>');
    brancher(onOk);
  }
  function formNouveauMdp(onOk) {
    afficher('<h1>Nouveau mot de passe</h1><p class="cx__sous">Choisis ton nouveau mot de passe.</p>' +
      '<label><span>Nouveau mot de passe (8 caractères minimum)</span><input type="password" autocomplete="new-password" data-cx="mdp"></label>' +
      '<button class="btn btn--lime cx__btn" data-cx-act="nouveau-mdp">Enregistrer</button><p class="cx__msg"></p>');
    brancher(onOk);
  }
  function refuse() {
    afficher('<h1>Accès réservé</h1><p class="cx__sous">Le compte <b>' + esc(etat.user && etat.user.email) + '</b> n’a pas encore d’espace CRM. Contacte Weskale Studio.</p>' +
      '<button class="btn cx__btn" data-cx-act="deconnexion">Se déconnecter</button>');
    brancher(function () {});
  }

  function val(k) { var i = ecran.querySelector('[data-cx="' + k + '"]'); return i ? i.value.trim() : ''; }
  function brancher(onOk) {
    var carte = ecran.querySelector('.cx__carte');
    carte.onclick = async function (e) {
      var b = e.target.closest('[data-cx-act]'); if (!b) return;
      var act = b.getAttribute('data-cx-act');
      if (act === 'vers-creation') return formCreation(onOk);
      if (act === 'vers-connexion') return formConnexion(onOk);
      if (act === 'deconnexion') { await sb.auth.signOut(); location.reload(); return; }
      b.disabled = true;
      try {
        if (act === 'connexion') {
          var r = await sb.auth.signInWithPassword({ email: val('email'), password: ecran.querySelector('[data-cx="mdp"]').value });
          if (r.error) throw r.error; await onOk(r.data.user);
        } else if (act === 'creation') {
          var mdp = ecran.querySelector('[data-cx="mdp"]').value;
          if (mdp.length < 8) throw { message: 'Password should be at least 8' };
          var s = await sb.auth.signUp({ email: val('email'), password: mdp, options: { emailRedirectTo: lienRetour() } });
          if (s.error) throw s.error;
          if (s.data.session) await onOk(s.data.user);
          else message('C’est presque fini : ouvre l’e-mail de confirmation reçu à ' + val('email') + ', clique sur le lien, puis connecte-toi ici.');
        } else if (act === 'oubli') {
          if (!val('email')) throw { message: 'Écris ton e-mail ci-dessus, puis clique sur « Mot de passe oublié ».' };
          var o = await sb.auth.resetPasswordForEmail(val('email'), { redirectTo: lienRetour() });
          if (o.error) throw o.error; message('Un lien pour choisir un nouveau mot de passe a été envoyé à ' + val('email') + '.');
        } else if (act === 'nouveau-mdp') {
          var n = ecran.querySelector('[data-cx="mdp"]').value;
          if (n.length < 8) throw { message: 'Password should be at least 8' };
          var u = await sb.auth.updateUser({ password: n }); if (u.error) throw u.error;
          history.replaceState(null, '', location.pathname); await onOk(u.data.user);
        }
      } catch (err) { message(traduire(err), true); }
      b.disabled = false;
    };
    ecran.querySelector('.cx__carte').onkeydown = function (e) { if (e.key === 'Enter') { var b = ecran.querySelector('.cx__btn'); if (b) b.click(); } };
  }

  async function verifierAcces(user) {
    etat.user = user;
    var r = await sb.from('crm_acces').select('role, nom').maybeSingle();
    if (r.error || !r.data) { refuse(); return false; }
    etat.role = r.data.role; etat.nom = r.data.nom;
    return true;
  }

  window.Compte = {
    get user() { return etat.user; },
    get role() { return etat.role; },
    get email() { return etat.user && etat.user.email; },
    /* Bloque jusqu'à ce qu'un compte autorisé soit connecté. */
    exigerConnexion: function () {
      return new Promise(async function (resolve) {
        var fini = false;
        async function ok(user) { if (fini) return; if (await verifierAcces(user)) { fini = true; cacher(); resolve(user); } }
        var recup = /type=recovery/.test(location.hash);
        sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') formNouveauMdp(ok); });
        if (recup) { formNouveauMdp(ok); return; }
        var s = await sb.auth.getSession();
        if (s.data && s.data.session) { await ok(s.data.session.user); if (!fini) return; }
        else formConnexion(ok);
      });
    },
    chargerEspace: async function () {
      var r = await sb.from('crm_espaces').select('donnees, maj').maybeSingle();
      if (r.error) throw r.error;
      etat.maj = r.data ? r.data.maj : null;
      return r.data ? r.data.donnees : null;
    },
    /* Enregistrement en ligne, groupé (1,2 s après la dernière modification). */
    enregistrer: function (donnees) {
      etat.enAttente = donnees; clearTimeout(etat.timer);
      etat.timer = setTimeout(function () { window.Compte.enregistrerMaintenant(etat.enAttente); }, 1200);
    },
    enregistrerMaintenant: async function (donnees) {
      if (!etat.user || etat.conflit) return;
      /* Protection : si le CRM a été enregistré ailleurs (autre onglet, téléphone) depuis le chargement,
         on n'écrase rien et on recharge la version la plus récente. */
      var cur = await sb.from('crm_espaces').select('maj').maybeSingle();
      if (!cur.error && cur.data && (!etat.maj || new Date(cur.data.maj).getTime() > new Date(etat.maj).getTime())) {
        etat.conflit = true; etat.enAttente = null; clearTimeout(etat.timer);
        alert('Ton CRM a été modifié ailleurs (un autre onglet ou appareil). La page va se recharger avec la version la plus récente.');
        location.reload(); return;
      }
      var quand = new Date().toISOString();
      var r = await sb.from('crm_espaces').upsert({ user_id: etat.user.id, donnees: donnees, maj: quand });
      if (!r.error) { etat.maj = quand; etat.enAttente = null; }
      var p = document.querySelector('.nav__compte small');
      if (p) p.textContent = r.error ? 'Échec de l’enregistrement en ligne' : 'Enregistré en ligne · ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (r.error && window.toast) window.toast('Enregistrement en ligne impossible : vérifie ta connexion');
    },
    deconnexion: async function () {
      if (etat.enAttente) { clearTimeout(etat.timer); await window.Compte.enregistrerMaintenant(etat.enAttente); }
      await sb.auth.signOut();
      if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) { try { localStorage.removeItem('wkcrm-v1'); } catch (e) {} }
      location.reload();
    }
  };
  document.addEventListener('click', function (e) { if (e.target.closest('[data-deco]')) window.Compte.deconnexion(); });
  window.addEventListener('beforeunload', function () { if (etat.enAttente && etat.timer) { clearTimeout(etat.timer); window.Compte.enregistrerMaintenant(etat.enAttente); } });
})();
