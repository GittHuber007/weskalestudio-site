/* CRM Weskale · couche de traduction FR → EN, autonome (aucun module n'est modifié).

   Chargée AVANT les autres scripts, juste après i18n-en.js (le dictionnaire généré).
   - Langue : localStorage « wkcrm-langue » ('fr' | 'en'). Sans choix : navigateur en « fr… » → FR, sinon EN.
     Exception : sous automatisation (navigator.webdriver), défaut FR, pour que les bancs existants,
     écrits en français et lancés dans un Chromium anglais, restent valables sans changement.
   - Mode FR : rien n'est traduit ni surchargé. Seul le sélecteur de langue est ajouté (écran de
     connexion, en-tête de Réglages).
   - Mode EN : traduction à l'affichage des nœuds texte et des attributs placeholder, title, aria-label,
     alt, value (boutons input seulement) et du titre du document, par un MutationObserver ; textes de
     confirm / alert / prompt ; dates et nombres demandés en 'fr' / 'fr-FR' rendus en 'en-US' (sauf
     devis.js et contrats.js : la langue y est celle du DOCUMENT, pas de l'interface).
   - Jamais traduit : champs de saisie, contenteditable, aperçus de devis et de contrat, [translate=no],
     .wk-i18n-non, et tout texte égal à une donnée saisie de l'espace (contacts, tâches, réglages…),
     sauf s'il s'agit d'un libellé par défaut du CRM (étapes, sources, métiers…).
   - Le code lit toujours le français : textContent renvoie le texte d'origine des nœuds traduits
     (les modules repèrent leurs blocs par le titre français), et une <option> sans value garde sa
     valeur d'origine. */
(function () {
  'use strict';
  var CLE = 'wkcrm-langue';
  function lue() { try { var v = localStorage.getItem(CLE); return v === 'fr' || v === 'en' ? v : ''; } catch (e) { return ''; } }
  function parDefaut() {
    if (navigator.webdriver) return 'fr';
    return /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';
  }
  var LANGUE = lue() || parDefaut();
  var EN = LANGUE === 'en' && !!window.WK_I18N_EN;
  var I = window.WKI18N = { langue: EN ? 'en' : 'fr', parDefaut: parDefaut, cle: CLE };
  /* Gabarit composé par un module : I.f('tâche « {0} » {1}', [titre, delai]). FR : le gabarit est rempli tel quel ;
     EN : remplacé d'abord par sa traduction (entrée {0}/{1} du dictionnaire). Les valeurs passent sans traduction
     (données). I.exact(s) : traduction d'un libellé ENTIER s'il est au dictionnaire (libellés par défaut), sinon s. */
  function remplir(g, v) { v = v || []; return String(g).replace(/\{(\d+)\}/g, function (x, k) { return v[k] !== undefined && v[k] !== null ? String(v[k]) : ''; }); }
  I.f = function (fr, v) { return remplir(fr, v); };
  I.exact = function (s) { return s; };
  I.choisir = function (l) {
    if (l !== 'fr' && l !== 'en') return;
    try { localStorage.setItem(CLE, l); } catch (e) {}
    if (l !== I.langue) location.reload();
  };

  /* ---------------- sélecteur de langue (les deux modes) ---------------- */
  var LIB = { fr: 'Français', en: 'English' };
  function selecteur(classe) {
    var w = document.createElement('div');
    w.className = 'wk-langue ' + classe;
    w.setAttribute('translate', 'no');
    var s = document.createElement('select');
    s.className = 'wk-langue__choix';
    s.setAttribute('aria-label', 'Langue · Language');
    s.setAttribute('data-wk-langue', '');
    ['fr', 'en'].forEach(function (l) { var o = document.createElement('option'); o.value = l; o.textContent = LIB[l]; if (l === I.langue) o.selected = true; s.appendChild(o); });
    s.addEventListener('change', function () { I.choisir(s.value); });
    var ic = document.createElement('span'); ic.className = 'wk-langue__ico'; ic.setAttribute('aria-hidden', 'true'); ic.textContent = '🌐';
    w.appendChild(ic); w.appendChild(s);
    return w;
  }
  function poserSelecteurs() {
    var carte = document.querySelector('.cx:not([hidden]) .cx__carte');
    if (carte && !carte.querySelector('.wk-langue')) carte.appendChild(selecteur('wk-langue--cx'));
    var vue = document.getElementById('vue');
    if (vue && /^#\/reglages\b/.test(location.hash || '')) {
      var tete = vue.querySelector(':scope > .tete');
      if (tete && !tete.querySelector('.wk-langue')) tete.appendChild(selecteur('wk-langue--reglages'));
    }
  }
  I.poserSelecteurs = poserSelecteurs;

  /* Textes par défaut livrés en deux langues (messages types, réponses rapides, modèles de contrat…).
     I.defaut(valeur, { fr, en }) ou I.defaut(valeur, [{ fr, en }, …]) :
     - valeur vide, ou identique au texte livré en français OU en anglais (même texte, aux espaces de fin
       de ligne, retours chariot et apostrophes près) → le texte livré dans la langue de l'interface ;
     - tout autre texte (retouché et enregistré par l'utilisateur) → rendu tel quel, jamais changé.
     I.defaut(valeur, paires, false) : une valeur vide reste vide. */
  function normDefaut(s) { return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[  ]/g, ' ').replace(/[‘’]/g, "'").replace(/[ \t]+\n/g, '\n').trim(); }
  I.estDefaut = function (valeur, paires) {
    var n = normDefaut(valeur), l = Array.isArray(paires) ? paires : [paires];
    if (!n) return null;
    for (var i = 0; i < l.length; i++) { var p = l[i]; if (p && (n === normDefaut(p.fr) || n === normDefaut(p.en))) return p; }
    return null;
  };
  I.defaut = function (valeur, paires, videDefaut) {
    var l = Array.isArray(paires) ? paires : [paires];
    if (!normDefaut(valeur)) return videDefaut === false || !l[0] ? valeur : l[0][I.langue] || l[0].fr;
    var p = I.estDefaut(valeur, l);
    return p ? (p[I.langue] || p.fr) : valeur;
  };

  if (!EN) {
    /* FR : seulement le sélecteur. Un observateur léger : une vérification par lot de mutations. */
    var prevu = false;
    var obsFr = new MutationObserver(function () { if (prevu) return; prevu = true; Promise.resolve().then(function () { prevu = false; poserSelecteurs(); }); });
    var lancerFr = function () { poserSelecteurs(); obsFr.observe(document.body || document.documentElement, { childList: true, subtree: true }); };
    if (document.body) lancerFr(); else document.addEventListener('DOMContentLoaded', lancerFr);
    window.addEventListener('hashchange', function () { setTimeout(poserSelecteurs, 0); });
    return;
  }

  /* ======================= MODE ANGLAIS ======================= */
  document.documentElement.lang = 'en';
  var DICO = window.WK_I18N_EN;

  /* ---------- normalisation ---------- */
  var RE_ESP = /[\s  ]+/g;
  function norm(s) { return s.replace(RE_ESP, ' ').replace(/’/g, "'").trim(); }

  /* ---------- dictionnaire exact et motifs ---------- */
  var EXACT = new Map(), GABARITS = new Map();
  var MOTIFS_PRE = new Map(), MOTIFS_SUF = new Map(), MOTIFS_MIL = [];
  function seau(m, k, x) { var l = m.get(k); if (!l) m.set(k, l = []); l.push(x); }
  DICO.e.forEach(function (p) {
    var fr = p[0], en = p[1];
    if (fr.indexOf('{') < 0 || !/\{\d+\}/.test(fr)) {
      EXACT.set(fr, en);
      /* variante sans séparateur final (« en retard · », « Statut : ») */
      var m = /^(.*?)\s*([·:—–])$/.exec(fr);
      if (m && m[1] && !EXACT.has(m[1])) EXACT.set(m[1], en.replace(/\s*[·:—–]\s*$/, ''));
      return;
    }
    GABARITS.set(fr, en);
    var lits = fr.split(/\{\d+\}/), trous = (fr.match(/\{\d+\}/g) || []).map(function (t) { return +t.slice(1, -1); });
    var lettres = lits.join('').replace(/[^A-Za-zÀ-ÿœ]/g, '').length;
    if (lettres < 1 || lits.join('').replace(/\s/g, '').length < 3) return;   /* « {0} · {1} » : trop général */
    /* espaces souples autour des trous : un trou vide ou rendu dans une autre balise laisse le reste reconnaissable */
    var re = '^\\s*';
    for (var q = 0; q < lits.length; q++) {
      var lt = lits[q].trim();
      /* « {0} lien{1} » : « lien » commence un mot. Sans cette borne, « Client » se lisait « C » + « lien » + « t » (« C linkt »). */
      if (q > 0 && /^\s/.test(lits[q]) && /^[A-Za-zÀ-ÿ]/.test(lt)) re += '(?<![A-Za-zÀ-ÿ])';
      re += lt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
      if (q < lits.length - 1) re += /[A-Za-zÀ-ÿ]$/.test(lits[q]) ? '([a-zà-ÿ]{0,3})\\s*' : (/[A-Za-zÀ-ÿ]\s$/.test(lits[q]) ? '(?![A-Za-zÀ-ÿ])' : '') + '\\s*([\\s\\S]*?)\\s*';   /* « contact{1} » : accord seulement (s, e, es, x) */
    }
    re += '\\s*$';
    var mo = { re: new RegExp(re), trous: trous, en: en, poids: lettres };
    var pre = lits[0].trim(), suf = lits[lits.length - 1].trim();
    if (pre.length >= 2) seau(MOTIFS_PRE, pre.slice(0, 2).toLowerCase(), mo);
    else if (suf.length >= 2) seau(MOTIFS_SUF, suf.slice(-2).toLowerCase(), mo);
    else MOTIFS_MIL.push(mo);
  });
  var parPoids = function (a, b) { return b.poids - a.poids; };
  MOTIFS_PRE.forEach(function (l) { l.sort(parPoids); }); MOTIFS_SUF.forEach(function (l) { l.sort(parPoids); }); MOTIFS_MIL.sort(parPoids);
  var VOCAB = new Set(DICO.v);

  /* ---------- dates françaises restées dans le texte ---------- */
  var MOIS = { janvier: 'January', 'février': 'February', fevrier: 'February', mars: 'March', avril: 'April', mai: 'May', juin: 'June', juillet: 'July', 'août': 'August', aout: 'August', septembre: 'September', octobre: 'October', novembre: 'November', 'décembre': 'December', decembre: 'December',
    'janv.': 'Jan', 'févr.': 'Feb', 'fevr.': 'Feb', 'avr.': 'Apr', 'juil.': 'Jul', 'sept.': 'Sep', 'oct.': 'Oct', 'nov.': 'Nov', 'déc.': 'Dec', 'dec.': 'Dec' };
  var JOURS = { lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday',
    'lun.': 'Mon', 'mar.': 'Tue', 'mer.': 'Wed', 'jeu.': 'Thu', 'ven.': 'Fri', 'sam.': 'Sat', 'dim.': 'Sun' };
  var MOIS_RE = 'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|janv\\.|f[ée]vr\\.|avr\\.|juil\\.|sept\\.|oct\\.|nov\\.|d[ée]c\\.';
  var JOURS_RE = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lun\\.|mar\\.|mer\\.|jeu\\.|ven\\.|sam\\.|dim\\.';
  var RE_DATE = new RegExp('(?:\\b(' + JOURS_RE + ')\\s+)?\\b(\\d{1,2})(?:er)?\\s+(' + MOIS_RE + ')(?:\\s+(\\d{4}))?(?:\\s*(?:à|,)\\s*(\\d{1,2})[:h](\\d{2}))?', 'gi');
  var RE_MOIS_AN = new RegExp('\\b(' + MOIS_RE.replace(/\\\./g, '') + ')\\s+(\\d{4})\\b', 'gi');
  var RE_JOUR_SEUL = new RegExp('^(' + JOURS_RE + ')$', 'i');
  var RE_INDICE = new RegExp('\\b(' + MOIS_RE + '|' + JOURS_RE + ')(?=\\s|$|[^a-zà-ÿ])', 'i');
  function cle(x) { return x.toLowerCase(); }
  function dates(s) {
    if (!RE_INDICE.test(s)) return s;
    var r = s.replace(RE_DATE, function (m, j, d, mo, an, h, mi) {
      var M = MOIS[cle(mo)] || MOIS[cle(mo).normalize('NFD').replace(/[̀-ͯ]/g, '')] || mo;
      var J = j ? (JOURS[cle(j)] || j) : '';
      return (J ? J + ', ' : '') + M + ' ' + (+d) + (an ? ', ' + an : '') + (h ? ' at ' + h + ':' + mi : '');
    });
    r = r.replace(RE_MOIS_AN, function (m, mo, an) { return (MOIS[cle(mo)] || MOIS[cle(mo) + '.'] || mo) + ' ' + an; });
    r = r.replace(RE_JOUR_SEUL, function (m, j) { return JOURS[cle(j)] || j; });
    return r;
  }

  /* ---------- données de l'espace : jamais traduites ---------- */
  var DATA = new Set(), LIBRES = new Set(), dataSale = true, dataD = null, dataQuand = 0;
  var SANS_DONNEE = { evenements: 1, journal: 1, automatisations: 1, automatisationsFaites: 1, automatisationsLog: 1, id: 1, cle: 1, etape: 1, source: 1, pays: 1, devise: 1, statut: 1, type: 1, role: 1, canal: 1, origine: 1, metier: 1, lieu: 1 };
  var dataVersion = 0;
  function lireD() { try { return typeof D !== 'undefined' ? D : null; } catch (e) { return null; } }   /* D : variable globale de app.js */
  function rafraichirData() {
    var d = lireD(), maintenant = Date.now();
    if (!dataSale && d === dataD && maintenant - dataQuand < 5000) return;
    dataSale = false; dataD = d; dataQuand = maintenant;
    var avant = DATA, avantL = LIBRES.size;
    DATA = new Set(); LIBRES = new Set();
    if (!d) return;
    /* Règles d'automatisation : leurs noms, titres et notes ne sont pas protégés (les libellés par défaut se
       traduisent), mais un texte libre en français dans un trou de motif reste accepté tel quel. */
    (Array.isArray(d.automatisations) ? d.automatisations : []).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      libre(r.nom);
      (Array.isArray(r.actions) ? r.actions : []).forEach(function (a) { if (a) { libre(a.titre); libre(a.texte); libre(a.tag); libre(a.modele); } });
      (Array.isArray(r.conditions) ? r.conditions : []).forEach(function (k) { if (k) libre(k.valeur); });
      if (r.declencheur) { libre(r.declencheur.tag); libre(r.declencheur.contient); }
    });
    var pile = [d], vus = 0;
    while (pile.length && vus < 400000) {
      var o = pile.pop(); vus++;
      if (o.auto && !Array.isArray(o)) continue;   /* tâches et lignes créées par le CRM : textes du code, traduits */
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) { var x = o[i]; if (typeof x === 'string') ajoutData(x); else if (x && typeof x === 'object') pile.push(x); } }
      else for (var k in o) {
        if (SANS_DONNEE[k]) continue;
        var v = o[k];
        if (typeof v === 'string') ajoutData(v); else if (v && typeof v === 'object') pile.push(v);
      }
    }
    var change = avant.size !== DATA.size || avantL !== LIBRES.size;
    if (!change) DATA.forEach(function (x) { if (!avant.has(x)) change = true; });
    if (change) { dataVersion++; CACHE.clear(); }
  }
  /* Seules comptent les données qui tomberaient sur une entrée exacte du dictionnaire (« Modifier »,
     « Rappeler »…) : ce sont elles qui seraient traduites à tort. Coût : un test et une lecture de Map. */
  var RE_A_NORMER = /[\u00a0\u202f’\t\n\r]|  |^\s|\s$/;
  function ajoutData(s) {
    if (s.length < 2 || s.length > 200) return;
    var n = RE_A_NORMER.test(s) ? norm(s) : s;
    if (EXACT.has(n) && !VOCAB.has(n)) DATA.add(n);
    else if (RE_FR.test(n)) LIBRES.add(n);   /* texte saisi en français : accepté dans un trou de motif */
  }
  /* Trou de motif resté en français : accepté s'il s'agit d'un texte saisi (éventuellement suivi d'une date
     entre parenthèses : « Accueil Acme : planifier l’appel (Dec 11) »). */
  var RE_PAREN_FIN = /^(.*?)\s*\([^()]*\)$/;
  function saisi(b) {
    var n = norm(b);
    if (DATA.has(n) || LIBRES.has(n)) return true;
    var m = RE_PAREN_FIN.exec(n);
    return !!(m && m[1] && (DATA.has(m[1]) || LIBRES.has(m[1])));
  }
  function libre(s) { if (typeof s === 'string' && s.length > 1 && s.length <= 200) { var n = norm(s); if (n && !EXACT.has(n)) LIBRES.add(n); } }
  I.donneesProtegees = function () { rafraichirData(); return DATA.size; };

  /* ---------- traduction d'un texte ---------- */
  var CACHE = new Map(), MAX_CACHE = 8000;
  var RE_LETTRE = /[A-Za-zÀ-ÿœ]/;
  var RE_SEP = /( · | — | – | : | \| |: )/;
  var RE_FR = /[àâçéèêëîïôûùœ]|(^|\s)(le|la|les|des|du|de|un|une|et|pour|avec|sans|dans|sur|est|pas|aux|au|à|ce|cette|tes|ton|ta|ou|qui|que)(?=\s|$)/i;
  function motif(n, prof) {
    var cands = [], a = MOTIFS_PRE.get(n.slice(0, 2).toLowerCase()), b = MOTIFS_SUF.get(n.slice(-2).toLowerCase());
    if (a) cands = a; if (b) cands = cands.length ? cands.concat(b) : b;
    if (MOTIFS_MIL.length) cands = cands.length ? cands.concat(MOTIFS_MIL) : MOTIFS_MIL;
    for (var i = 0; i < cands.length; i++) {
      var mo = cands[i], m = mo.re.exec(n);
      if (!m) continue;
      var val = {}, rate = false;
      for (var j = 0; j < mo.trous.length && !rate; j++) {
        var brut = m[j + 1], v = morceau(brut, prof + 1);
        /* un trou resté en français (et qui n'est pas une donnée) : ce motif ne convient pas, on n'écrit pas un mélange */
        if (v === brut && brut.length > 3 && RE_FR.test(brut) && !saisi(brut)) rate = true;
        val[mo.trous[j]] = v;
      }
      if (rate) continue;
      return mo.en.replace(/\{(\d+)\}/g, function (x, k) { return val[k] !== undefined ? val[k] : ''; }).replace(/ {2,}/g, ' ').replace(/ ([,.:;)])/g, '$1').replace(/\( /g, '(').trim();
    }
    return null;
  }
  function morceau(s, prof) {
    if (!s || !RE_LETTRE.test(s)) return s;
    var n = norm(s);
    if (DATA.has(n)) return s;
    var t = trad(n, prof);
    if (t === null && n.indexOf(', ') > 0 && prof < 3) {   /* listes : « tâche … J+2 à 10:00, étape → « Perdu » » */
      var bouts = n.split(', '), chg = false;
      for (var i = 0; i < bouts.length; i++) { var b = DATA.has(bouts[i]) ? null : trad(bouts[i], prof + 1); if (b !== null) { bouts[i] = b; chg = true; } }
      if (chg) t = bouts.join(', ');
    }
    if (t === null) return s;
    var deb = /^\s*/.exec(s)[0], fin = /\s*$/.exec(s)[0];
    return deb + t + fin;
  }
  /* n normalisé → anglais, ou null si rien à changer */
  function base(n, prof) {
    var e = EXACT.get(n);
    if (e !== undefined) return e;
    var c0 = n.charAt(0);
    if (c0 !== c0.toUpperCase()) {   /* « étape » écrit en minuscule par le code : on cherche « Étape » */
      e = EXACT.get(c0.toUpperCase() + n.slice(1));
      if (e !== undefined && !/^[A-Z]{2}/.test(e)) return e.charAt(0).toLowerCase() + e.slice(1);
    }
    if (prof > 3) return null;
    /* symboles ou nombre en tête / en queue : « Mis à jour ↓ », « +15 joignable », « → Envoyer… » */
    var sy = RE_SYMB.exec(n);
    if (sy && (sy[1] || sy[3]) && sy[2] && sy[2] !== n) {
      var c = DATA.has(sy[2]) ? null : base(sy[2], prof + 1);
      if (c != null) return (sy[1] || '') + c + (sy[3] || '');
    }
    var r = motif(n, prof);
    if (r !== null) return r;
    return null;
  }
  function trad(n, prof) {
    var r = base(n, prof);
    if (r !== null) return r;
    if (prof <= 3 && RE_SEP.test(n)) {
      var p = n.split(RE_SEP), chg = false;
      for (var i = 0; i < p.length; i += 2) {
        if (!p[i]) continue;
        var t = DATA.has(p[i]) ? null : base(p[i], prof + 1);
        if (t === null) { var dd = dates(p[i]); if (dd !== p[i]) t = dd; }
        if (t !== null) { p[i] = t; chg = true; if (p[i + 1] === ' : ') p[i + 1] = ': '; }
      }
      if (chg) return p.join('');
    }
    var d = dates(n);
    return d !== n ? d : null;
  }
  var RE_SYMB = /^([+\-−]?\d+(?:[.,]\d+)?\s+|[↓↑→←✓✎+•▾▸⚠★☆✕×⌕↻⟳…·\s]+)?(.*?)([\s↓↑→←✓✎…▾▸·:]+)?$/;
  /* texte brut (espaces conservés aux extrémités) → anglais ou null */
  var BRUT = new Map();   /* texte tel quel → résultat : évite la normalisation des textes déjà vus */
  function T(s) {
    if (!s || !RE_LETTRE.test(s)) return null;
    var b = BRUT.get(s);
    if (b !== undefined && b.v === dataVersion) return b.r;
    var r0 = T0(s);
    if (BRUT.size > MAX_CACHE) BRUT.clear();
    BRUT.set(s, { r: r0, v: dataVersion });
    return r0;
  }
  function T0(s) {
    var n = norm(s);
    if (!n) return null;
    if (DATA.has(n)) return null;
    var r = CACHE.get(n);
    if (r === undefined) {
      r = trad(n, 0);
      if (CACHE.size > MAX_CACHE) CACHE.clear();
      CACHE.set(n, r);
    }
    if (r === null || r === n) return null;
    var deb = /^\s*/.exec(s)[0], fin = /\s*$/.exec(s)[0];
    return deb + r + fin;
  }
  function Tlignes(s) {
    s = String(s == null ? '' : s);
    rafraichirData();
    return s.split('\n').map(function (l) { var t = T(l); return t === null ? l : t; }).join('\n');
  }
  I.t = function (s) { rafraichirData(); var t = T(String(s)); return t === null ? String(s) : t; };
  I.f = function (fr, v) { var en = GABARITS.get(norm(String(fr))); if (en === undefined) { en = EXACT.get(norm(String(fr))); } return remplir(en !== undefined ? en : fr, v); };
  I.exact = function (s) { if (typeof s !== 'string' || !s) return s; rafraichirData(); var n = norm(s); if (DATA.has(n)) return s; var e = EXACT.get(n); return e !== undefined ? e : s; };

  /* ---------- confirm / alert / prompt ---------- */
  var conf0 = window.confirm, alert0 = window.alert, prompt0 = window.prompt;
  window.confirm = function (m) { return conf0.call(window, Tlignes(m)); };
  window.alert = function (m) { return alert0.call(window, Tlignes(m)); };
  window.prompt = function (m, d) { return arguments.length > 1 ? prompt0.call(window, Tlignes(m), d) : prompt0.call(window, Tlignes(m)); };

  /* ---------- dates et nombres : 'fr' / 'fr-FR' → 'en-US' (sauf documents devis / contrats) ---------- */
  var RE_DOC = /\/(devis|contrats)\.js/;
  /* Pile d'appels lue sans la mettre en texte (V8 : CallSite), sinon via la chaîne .stack. */
  var V8 = typeof Error.captureStackTrace === 'function';
  var lirePile = function (e, cs) { return cs; };
  function depuisDocument() {
    if (V8) {
      var lim = Error.stackTraceLimit, prep = Error.prepareStackTrace, o = {};
      Error.stackTraceLimit = 6; Error.prepareStackTrace = lirePile;
      try { Error.captureStackTrace(o, depuisDocument); var cs = o.stack; } finally { Error.prepareStackTrace = prep; Error.stackTraceLimit = lim; }
      if (Array.isArray(cs)) { for (var i = 0; i < cs.length; i++) { var f = cs[i].getFileName && cs[i].getFileName(); if (f && RE_DOC.test(f)) return true; } return false; }
    }
    return RE_DOC.test(new Error().stack || '');
  }
  function loc(l) {
    if (l !== 'fr' && l !== 'fr-FR' && !(Array.isArray(l) && (l[0] === 'fr' || l[0] === 'fr-FR'))) return l;
    if (I.stats) I.stats.pile = (I.stats.pile || 0) + 1;
    return depuisDocument() ? l : 'en-US';
  }
  [[Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleTimeString'], [Date.prototype, 'toLocaleString'], [Number.prototype, 'toLocaleString']].forEach(function (x) {
    var p = x[0], nom = x[1], f = p[nom];
    Object.defineProperty(p, nom, { configurable: true, writable: true, value: function (l, o) { return f.call(this, loc(l), o); } });
  });
  ['NumberFormat', 'DateTimeFormat'].forEach(function (nom) {
    var C = Intl[nom];
    var N = function (l, o) { return new C(loc(l), o); };
    N.prototype = C.prototype; N.supportedLocalesOf = C.supportedLocalesOf.bind(C);
    Intl[nom] = N;
  });

  /* ---------- le code lit le texte d'origine ---------- */
  var ORIG = new WeakMap();          // Text → { fr, en }
  var ATTR = new WeakMap();          // Element → { nom: { fr, en } }
  var nTrad = 0;
  var dTC = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  var getTC = dTC.get;
  Object.defineProperty(Node.prototype, 'textContent', {
    configurable: true, enumerable: dTC.enumerable, set: dTC.set,
    get: function () {
      if (!nTrad) return getTC.call(this);
      var t = this.nodeType;
      if (t === 3) { var o = ORIG.get(this); return o && this.data === o.en ? o.fr : this.data; }
      if (t !== 1 && t !== 11) return getTC.call(this);
      var w = document.createTreeWalker(this, NodeFilter.SHOW_TEXT), x, s = '';
      while ((x = w.nextNode())) { var oo = ORIG.get(x); s += oo && x.data === oo.en ? oo.fr : x.data; }
      return s;
    }
  });
  var gA = Element.prototype.getAttribute;
  Element.prototype.getAttribute = function (n) {
    var v = gA.call(this, n);
    if (v !== null && nTrad) { var a = ATTR.get(this); if (a && a[n] && a[n].en === v) return a[n].fr; }
    return v;
  };

  /* ---------- parcours du DOM ---------- */
  var EXCLU = 'script,style,noscript,textarea,template,[contenteditable]:not([contenteditable="false"]),[translate="no"],.wk-i18n-non,.dv-pages,.ct-pages';
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var BOUTONS = { button: 1, submit: 1, reset: 1 };
  function exclu(el) { return !!(el && el.closest && el.closest(EXCLU)); }
  function texte(n) {
    var d = n.data;
    var t = T(d);
    if (t === null) return;
    var o = ORIG.get(n);
    if (o && d === o.en) return;                         // déjà traduit
    var p = n.parentNode;
    if (p && p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', getTC.call(p));   /* valeur d'origine gardée */
    ORIG.set(n, { fr: d, en: t }); nTrad++;
    n.data = t;
  }
  function attributs(el) {
    for (var i = 0; i < ATTRS.length; i++) attribut(el, ATTRS[i]);
    if (el.nodeName === 'INPUT' && BOUTONS[(el.type || '').toLowerCase()]) attribut(el, 'value');
  }
  function attribut(el, nom) {
    var v = gA.call(el, nom);
    if (!v) return;
    var a = ATTR.get(el);
    if (a && a[nom] && a[nom].en === v) return;
    var t = T(v);
    if (t === null) return;
    if (!a) ATTR.set(el, a = {});
    a[nom] = { fr: v, en: t }; nTrad++;
    el.setAttribute(nom, t);
  }
  var TAGS_EXCLUS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, TEMPLATE: 1 };
  function exclEl(n) {   /* même règle que EXCLU, sans matches() sur chaque élément */
    if (TAGS_EXCLUS[n.nodeName]) return true;
    if (n.hasAttribute('contenteditable') || n.hasAttribute('translate')) return n.matches(EXCLU);
    var c = n.classList;
    return c.length > 0 && (c.contains('dv-pages') || c.contains('ct-pages') || c.contains('wk-i18n-non'));
  }
  /* Une zone de saisie (textarea) garde son contenu tel quel, mais son texte d'aide (placeholder, title, aria-label) se traduit. */
  function aideSaisie(el) { if (el && el.nodeName === 'TEXTAREA' && el.isConnected && !(el.parentElement && exclu(el.parentElement))) attributs(el); }
  var FILTRE = { acceptNode: function (n) { if (n.nodeType === 1 && n.nodeName === 'TEXTAREA') { aideSaisie(n); return NodeFilter.FILTER_REJECT; } return n.nodeType === 1 && exclEl(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } };
  function arbre(racine) {
    if (racine.nodeType === 3) { if (!exclu(racine.parentElement)) texte(racine); return; }
    if (racine.nodeType !== 1 && racine.nodeType !== 9 && racine.nodeType !== 11) return;
    if (racine.nodeType === 1) { if (exclu(racine)) { aideSaisie(racine); return; } attributs(racine); }
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, FILTRE), x;
    while ((x = w.nextNode())) { if (x.nodeType === 3) texte(x); else attributs(x); }
  }
  I.traduireArbre = function (r) { lot(obs.takeRecords().concat([{ type: 'childList', addedNodes: [r || document.documentElement] }])); };

  var obs = new MutationObserver(lot);
  var OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['value']) };
  var STATS = I.stats = { lots: 0, ms: 0, max: 0 };
  function lot(recs) {
    var t0 = performance.now();
    rafraichirData();
    obs.disconnect();   /* nos propres écritures ne produisent ainsi aucun enregistrement */
    try { traiterLot(recs); poserSelecteurs(); }
    catch (e) { try { console.warn('i18n :', e); } catch (x) {} }
    finally { obs.observe(document.documentElement, OPTS); }
    var dt = performance.now() - t0; STATS.lots++; STATS.ms += dt; if (dt > STATS.max) STATS.max = dt;
  }
  function traiterLot(recs) {
    var vus = new Set();
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r.type === 'childList') { for (var j = 0; j < r.addedNodes.length; j++) { var a = r.addedNodes[j]; if (!vus.has(a) && a.isConnected) { vus.add(a); arbre(a); } } }
      else if (r.type === 'characterData') { if (!vus.has(r.target) && r.target.isConnected && !exclu(r.target.parentElement)) texte(r.target); }
      else if (r.type === 'attributes') { var el = r.target; if (el.nodeName === 'TEXTAREA' && r.attributeName !== 'value') aideSaisie(el); else if (el.isConnected && !exclu(el)) { if (r.attributeName === 'value') { if (el.nodeName === 'INPUT' && BOUTONS[(el.type || '').toLowerCase()]) attribut(el, 'value'); } else attribut(el, r.attributeName); } }
    }
  }
  /* sauver() (app.js) : une donnée vient de changer → la liste des textes protégés sera relue */
  function brancherSauver() {
    var f = window.sauver;
    if (typeof f === 'function' && !f.__wkI18n) { var g = function () { dataSale = true; return f.apply(this, arguments); }; g.__wkI18n = true; try { window.sauver = g; } catch (e) {} }
  }
  function demarrer() {
    brancherSauver();
    rafraichirData();
    lot(obs.takeRecords().concat([{ type: 'childList', addedNodes: [document.documentElement] }]));
  }
  obs.observe(document.documentElement, OPTS);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
  window.addEventListener('load', function () { brancherSauver(); dataSale = true; });
})();
