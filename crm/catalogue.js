/* CRM Weskale · module « Catalogue et encaissement » (catalogue.js, chargé après app.js et devis.js).
   Globales d'app.js : D, esc, uid, sauver, toast, CRM, contact, DEVISES, numeroWhatsApp.
   devis.js n'est pas modifié : on lit window.DevisFactures (lire, calculer, argent) et on remplit
   son éditeur par le DOM (attributs data-dv-* et data-l=*) en déclenchant les événements qu'il écoute.
   Montants en centimes entiers, quantités et taux de TVA en centièmes : exactement comme devis.js.
   Données du module : D.reglages.catalogue = { articles: [{ id, ref, nom, desc, prix, unite, tva, devise, actif }] }
                       D.reglages.encaissement = { liens: [{ id, nom, url, note }], modeleMessage }
   Aucune clé d'API, aucun secret, aucun envoi : Mehdi colle lui-même l'adresse de ses liens de paiement. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const MAX_ART = 100, MAX_LIENS = 20;
  const MAX_REF = 40, MAX_NOM = 160, MAX_DESC = 400, MAX_UNITE = 24, MAX_URL = 500, MAX_NOTE = 160, MAX_MODELE = 1200;
  const MAX_CTS = 1e12;      /* 10 milliards d'unités : au-delà, la valeur est refusée */
  const MAX_TVA = 10000;     /* 100 % en centièmes, comme devis.js */
  const COLONNES = ['ref', 'nom', 'description', 'prix', 'unite', 'tva', 'devise'];   /* devise : facultative à l'import */
  /* Message livré en deux langues : un modèle enregistré identique à l'un d'eux suit la langue de l'interface,
     un modèle retouché reste tel quel (WKI18N.defaut, i18n.js). */
  const I18 = window.WKI18N || null;
  const EN = !!(I18 && I18.langue === 'en');
  const MODELE_LIVRE = { fr: 'Bonjour {client}, voici le lien de paiement pour régler {montant} ({numero}) :\n{lien}\nMerci et à bientôt.',
    en: 'Hello {client}, here is the payment link to settle {montant} ({numero}):\n{lien}\nThank you, and see you soon.' };
  const MODELE_DEFAUT = MODELE_LIVRE[EN ? 'en' : 'fr'];
  const modeleLangue = m => (I18 && I18.defaut ? I18.defaut(m, MODELE_LIVRE) : (m || MODELE_DEFAUT));
  const URL_OK = /^https:\/\/[^\s<>"'`]{4,}$/;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* État de l'interface seulement : rien de persistant ici. */
  const CE = { q: '', qSel: '', edition: null, rapport: null, csv: '', dernierCopie: '', dernierControle: null, tva: false };

  /* ---------- nombres : monnaie saisie → centimes entiers, sans flottant ---------- */
  const SEPS = /[\s   '’]/g;
  /* « 19,99 » « 1 250,50 » « 1,250.50 » « 0,01 » → centimes entiers. NaN si invalide.
     Trois décimales (« 1,234 ») : refusé, on ne devine pas. Aucun parseFloat : on lit les chiffres. */
  function lirePrix(v) {
    const s = String(v == null ? '' : v).trim().replace(SEPS, '');
    if (!s || /[^\d.,]/.test(s)) return NaN;
    let chiffres, dec;
    if (/^\d+$/.test(s)) { chiffres = s; dec = '00'; }
    else {
      const i = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
      const d = s.slice(i + 1), e = s.slice(0, i);
      if (!/^\d{1,2}$/.test(d)) return NaN;                                        /* 0, 3 décimales ou plus : refusé */
      if (!/^\d{1,12}$/.test(e) && !/^\d{1,3}(?:[.,]\d{3})*$/.test(e)) return NaN; /* partie entière mal groupée */
      chiffres = e.replace(/[.,]/g, ''); dec = d.padEnd(2, '0');
    }
    if (!/^\d{1,12}$/.test(chiffres)) return NaN;
    const cts = Number(chiffres) * 100 + Number(dec);
    return cts > MAX_CTS ? NaN : cts;
  }
  /* Centimes → saisie relue à l'identique par lire() de devis.js (125050 → « 1250,50 »). */
  function ecrirePrix(cts) {
    const n = Math.abs(Math.round(Number(cts) || 0));
    return (Number(cts) < 0 ? '-' : '') + Math.floor(n / 100) + ',' + String(n % 100).padStart(2, '0');
  }
  /* Taux en centièmes → texte du pourcentage : 2000 → « 20 », 1950 → « 19,5 ». */
  const pourCent = tva => ecrirePrix(tva).replace(/,00$/, '').replace(/(,\d)0$/, '$1');
  const DF = () => (window.DevisFactures && typeof window.DevisFactures.calculer === 'function') ? window.DevisFactures : null;
  function montantTexte(cts, devise) {
    const d = DF();
    return d ? d.argent(cts, devise, 'fr') : ecrirePrix(cts) + ' ' + devise;
  }

  /* ---------- données : validées au chargement et à chaque lecture, sans jamais planter ---------- */
  const txt = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '';
  const borne = (v, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= max ? n : 0; };

  function reglages() {
    if (!D || typeof D !== 'object') return null;
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    return D.reglages;
  }
  /* Même règle qu'app.js : devise de l'espace, sinon l'euro s'il est proposé, sinon la première. */
  function deviseDefaut() {
    const r = D && D.reglages;
    if (r && /^[A-Z]{3}$/.test(r.devise || '')) return r.devise;
    const ds = (typeof DEVISES !== 'undefined' && Array.isArray(DEVISES)) ? DEVISES : [];
    return ds.includes('EUR') ? 'EUR' : (ds[0] || 'EUR');
  }
  function normArticle(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
    const nom = txt(a.nom, MAX_NOM);
    if (!nom) return null;
    return {
      id: typeof a.id === 'string' && /^[\w-]{1,64}$/.test(a.id) ? a.id : uid(),
      ref: txt(a.ref, MAX_REF), nom, desc: txt(a.desc, MAX_DESC),
      prix: borne(a.prix, MAX_CTS), unite: txt(a.unite, MAX_UNITE), tva: borne(a.tva, MAX_TVA),
      devise: typeof a.devise === 'string' && /^[A-Z]{3}$/.test(a.devise) ? a.devise : deviseDefaut(),
      actif: a.actif !== false
    };
  }
  function normLien(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    const nom = txt(l.nom, MAX_NOM), url = txt(l.url, MAX_URL);
    if (!nom || !URL_OK.test(url)) return null;   /* https:// seulement : un http:// est refusé */
    return { id: typeof l.id === 'string' && /^[\w-]{1,64}$/.test(l.id) ? l.id : uid(), nom, url, note: txt(l.note, MAX_NOTE) };
  }
  function articles() {
    const r = D && D.reglages, c = r && r.catalogue;
    if (!c || typeof c !== 'object' || Array.isArray(c) || !Array.isArray(c.articles)) return [];
    const vus = new Set();
    return c.articles.map(normArticle).filter(a => a && !vus.has(a.id) && vus.add(a.id)).slice(0, MAX_ART);
  }
  function liens() {
    const r = D && D.reglages, e = r && r.encaissement;
    if (!e || typeof e !== 'object' || Array.isArray(e) || !Array.isArray(e.liens)) return [];
    const vus = new Set();
    return e.liens.map(normLien).filter(l => l && !vus.has(l.id) && vus.add(l.id)).slice(0, MAX_LIENS);
  }
  function modeleMessage() {
    const r = D && D.reglages, e = r && r.encaissement;
    return (e && typeof e === 'object' && !Array.isArray(e) && txt(e.modeleMessage, MAX_MODELE)) || '';
  }
  /* Remet les deux espaces du module en état. Appelée au chargement : une donnée corrompue est écartée. */
  function valider() {
    const r = reglages(); if (!r) return { articles: [], liens: [], modeleMessage: '' };
    let perdus = 0;
    if (r.catalogue !== undefined) {
      if (r.catalogue && typeof r.catalogue === 'object' && !Array.isArray(r.catalogue)) {
        const brut = Array.isArray(r.catalogue.articles) ? r.catalogue.articles.length : 0;
        r.catalogue.articles = articles();
        perdus += brut - r.catalogue.articles.length;
      } else { delete r.catalogue; perdus++; }
    }
    if (r.encaissement !== undefined) {
      if (r.encaissement && typeof r.encaissement === 'object' && !Array.isArray(r.encaissement)) {
        const brut = Array.isArray(r.encaissement.liens) ? r.encaissement.liens.length : 0;
        r.encaissement.liens = liens();
        r.encaissement.modeleMessage = modeleMessage();
        perdus += brut - r.encaissement.liens.length;
      } else { delete r.encaissement; perdus++; }
    }
    if (perdus > 0 && typeof sauver === 'function') sauver();
    return { articles: articles(), liens: liens(), modeleMessage: modeleMessage(), perdus };
  }
  function ecrireArticles(arts) {
    const r = reglages(); if (!r) return false;
    if (!r.catalogue || typeof r.catalogue !== 'object' || Array.isArray(r.catalogue)) r.catalogue = { articles: [] };
    r.catalogue.articles = arts.map(normArticle).filter(Boolean).slice(0, MAX_ART);
    sauver();
    return true;
  }
  function ecrireEncaissement(ls, modele) {
    const r = reglages(); if (!r) return false;
    if (!r.encaissement || typeof r.encaissement !== 'object' || Array.isArray(r.encaissement)) r.encaissement = { liens: [], modeleMessage: '' };
    if (ls) r.encaissement.liens = ls.map(normLien).filter(Boolean).slice(0, MAX_LIENS);
    if (modele != null) r.encaissement.modeleMessage = txt(modele, MAX_MODELE);
    sauver();
    return true;
  }

  /* ---------- presse-papiers et téléchargement ---------- */
  function copier(texte) {
    CE.dernierCopie = String(texte == null ? '' : texte);
    let ok = false;
    try {
      const z = document.createElement('textarea');
      z.value = CE.dernierCopie; z.setAttribute('aria-hidden', 'true');
      z.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(z); z.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      z.remove();
    } catch (err) { ok = false; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { navigator.clipboard.writeText(CE.dernierCopie).then(() => { ok = true; }, () => {}); } catch (err) { /* refusé par le navigateur */ }
    }
    return ok;
  }
  function telecharger(nom, contenu) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([contenu], { type: 'text/csv;charset=utf-8' }));
      a.download = nom; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return true;
    } catch (err) { return false; }
  }

  /* ---------- CSV : ref;nom;description;prix;unite;tva;devise ---------- */
  /* Comme app.js : une cellule qui commence par = + - @ ou une tabulation est désamorcée,
     sinon Excel et LibreOffice l'exécutent à l'ouverture du fichier. */
  const champCsv = s => { let v = String(s == null ? '' : s); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function exportCsv() {
    const l = [COLONNES.join(';')];
    articles().forEach(a => l.push([a.ref, a.nom, a.desc, ecrirePrix(a.prix), a.unite, ecrirePrix(a.tva), a.devise].map(champCsv).join(';')));
    return l.join('\r\n');
  }
  /* Découpe « a;b;"c;d" » en champs, guillemets doublés compris. */
  function decouper(ligne) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < ligne.length; i++) {
      const ch = ligne[i];
      if (q) {
        if (ch === '"') { if (ligne[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (ch === ';') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(x => x.trim());
  }
  /* Lecture seule : renvoie { repris, refuses:[{n, texte, raison}], total }. N'écrit rien. */
  function lireCsv(contenu, dejaN) {
    const lignes = String(contenu || '').replace(/^﻿/, '').split(/\r?\n/);
    const repris = [], refuses = [];
    let place = MAX_ART - (Number(dejaN) || 0);
    lignes.forEach((brut, i) => {
      const n = i + 1, l = brut.trim();
      if (!l) return;
      const ch = decouper(l);
      if (i === 0 && /^(ref|r[ée]f[ée]rence)$/i.test(ch[0] || '') && /^(nom|name)$/i.test(ch[1] || '')) return;   /* en-tête (français, ou anglais tel que l'affiche l'interface en EN) */
      const refus = raison => refuses.push({ n, texte: l.slice(0, 120), raison });
      if (ch.length < 4) { refus('il manque des colonnes (attendu : ' + COLONNES.join(';') + ')'); return; }
      const nom = txt(ch[1], MAX_NOM);
      if (!nom) { refus('nom vide'); return; }
      const prix = lirePrix(ch[3]);
      if (!Number.isFinite(prix)) { refus('prix « ' + String(ch[3]).slice(0, 24) + ' » illisible : chiffres, deux décimales au plus'); return; }
      let tva = 0;
      if (String(ch[5] || '').trim()) {
        tva = lirePrix(ch[5]);
        if (!Number.isFinite(tva) || tva > MAX_TVA) { refus('TVA « ' + String(ch[5]).slice(0, 24) + ' » illisible ou au-dessus de 100 %'); return; }
      }
      /* Devise : colonne 7, facultative (anciens fichiers). Un code ISO à 3 lettres est gardé tel quel (CHF compris) ;
         sans colonne, la devise de l'espace. Avant, un export puis un réimport changeait 12 500 MAD en 12 500 €. */
      const dev = String(ch[6] || '').trim().toUpperCase();
      if (dev && !/^[A-Z]{3}$/.test(dev)) { refus('devise « ' + String(ch[6]).slice(0, 24) + ' » illisible : code à 3 lettres (EUR, MAD, USD…)'); return; }
      if (place <= 0) { refus('catalogue plein (' + MAX_ART + ' articles au plus)'); return; }
      place--;
      repris.push({ id: uid(), ref: txt(ch[0], MAX_REF), nom, desc: txt(ch[2], MAX_DESC), prix, unite: txt(ch[4], MAX_UNITE), tva, devise: dev || deviseDefaut(), actif: true });
    });
    return { repris, refuses, total: repris.length + refuses.length };
  }

  /* ---------- Réglages : bloc « Catalogue » ---------- */
  function htmlArticle(a) {
    const meta = [a.ref ? 'réf. ' + a.ref : '', montantTexte(a.prix, a.devise) + (a.unite ? ' / ' + a.unite : ''),
      a.tva ? 'TVA ' + pourCent(a.tva) + ' %' : 'sans TVA', a.actif ? '' : 'désactivé'].filter(Boolean).join(' · ');
    return '<div class="ligne cat-art' + (a.actif ? '' : ' cat-art--off') + '" data-cat-art="' + esc(a.id) + '">' +
      '<div class="ligne__t"><b>' + esc(a.nom) + '</b><small>' + esc(meta) + (a.desc ? ' · ' + esc(a.desc.slice(0, 70)) : '') + '</small></div>' +
      '<span class="cat-actions">' +
        '<button type="button" class="mini" data-cat-haut="' + esc(a.id) + '" aria-label="Monter ' + esc(a.nom) + '">↑</button>' +
        '<button type="button" class="mini" data-cat-bas="' + esc(a.id) + '" aria-label="Descendre ' + esc(a.nom) + '">↓</button>' +
        '<button type="button" class="btn btn--petit" data-cat-edit="' + esc(a.id) + '">Modifier</button>' +
        '<button type="button" class="btn btn--petit" data-cat-bascule="' + esc(a.id) + '">' + (a.actif ? 'Désactiver' : 'Activer') + '</button>' +
        '<button type="button" class="mini" data-cat-suppr="' + esc(a.id) + '" aria-label="Supprimer ' + esc(a.nom) + '">×</button>' +
      '</span></div>';
  }
  function htmlFormArticle() {
    if (!CE.edition || CE.edition.type !== 'article') return '';
    const id = CE.edition.id;
    const a = id ? articles().find(x => x.id === id) : null;
    const v = a || { ref: '', nom: '', desc: '', prix: 0, unite: '', tva: 0, devise: deviseDefaut(), actif: true };
    const devs = [...new Set([...((typeof DEVISES !== 'undefined' && Array.isArray(DEVISES)) ? DEVISES : ['USD']), v.devise])];
    const ch = (k, l, extra) => '<label class="cat-champ"><span class="mono">' + l + '</span><input class="champ" data-a="' + k + '" value="' + esc(v[k]) + '" ' + extra + '></label>';
    return '<div class="cat-form" data-cat-form><h3 class="mono">' + (a ? 'Modifier l’article' : 'Nouvel article') + '</h3><div class="cat-form__grille">' +
      ch('nom', 'Nom (obligatoire)', 'maxlength="160"') + ch('ref', 'Référence', 'maxlength="40"') +
      '<label class="cat-champ cat-champ--large"><span class="mono">Description</span><input class="champ" data-a="desc" value="' + esc(v.desc) + '" maxlength="400"></label>' +
      '<label class="cat-champ"><span class="mono">Prix</span><input class="champ" data-a="prix" value="' + esc(v.prix ? ecrirePrix(v.prix) : '') + '" inputmode="decimal" placeholder="0,00"></label>' +
      ch('unite', 'Unité (jour, mois, page…)', 'maxlength="24"') +
      '<label class="cat-champ"><span class="mono">TVA (%)</span><input class="champ" data-a="tva" value="' + esc(v.tva ? pourCent(v.tva) : '') + '" inputmode="decimal" placeholder="0"></label>' +
      '<label class="cat-champ"><span class="mono">Devise</span><select class="champ" data-a="devise">' + devs.map(d => '<option' + (d === v.devise ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label>' +
      '<label class="cat-champ cat-case"><input type="checkbox" data-a="actif" ' + (v.actif ? 'checked' : '') + '> Actif (proposé dans les devis)</label>' +
      '</div><div class="actions cat-form__actions"><button type="button" class="btn" data-cat-annuler>Annuler</button>' +
      '<button type="button" class="btn btn--lime" data-cat-ok="' + esc(id || '') + '">Enregistrer l’article</button></div></div>';
  }
  /* Recherche sans tenir compte des accents ni des majuscules : « seance » trouve « Séance ». */
  const plat = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const trouve = (a, q) => plat(a.nom + ' ' + a.ref + ' ' + a.desc + ' ' + a.unite).includes(q);
  function htmlListeArticles() {
    const arts = articles(), q = plat(CE.q.trim());
    const vus = q ? arts.filter(a => trouve(a, q)) : arts;
    return '<div class="liste" data-cat-liste>' + (vus.map(htmlArticle).join('') ||
      '<p class="vide">' + (arts.length ? 'Aucun article ne correspond à cette recherche.' : 'Aucun article. Ajoute-en un ou importe un CSV.') + '</p>') + '</div>';
  }
  function htmlRapport() {
    const r = CE.rapport; if (!r) return '';
    const n = r.refuses.length;
    return '<div class="cat-rapport" data-cat-rapport><p><b>' + r.repris + ' article' + (r.repris > 1 ? 's' : '') + ' repris</b> · ' +
      n + ' ligne' + (n > 1 ? 's' : '') + ' refusée' + (n > 1 ? 's' : '') + ' sur ' + r.total + ' lue' + (r.total > 1 ? 's' : '') + '.</p>' +
      (n ? '<ul>' + r.refuses.slice(0, 20).map(x => '<li><span class="mono">ligne ' + x.n + '</span> ' + esc(x.raison) + ' — <i>' + esc(x.texte) + '</i></li>').join('') +
        (n > 20 ? '<li>… et ' + (n - 20) + ' autres.</li>' : '') + '</ul>' : '') +
      '<div class="actions"><button type="button" class="btn btn--petit" data-cat-rapport-fermer>Fermer le compte-rendu</button></div></div>';
  }
  function htmlCorpsCatalogue() {
    return htmlFormArticle() + htmlListeArticles() +
      '<div class="actions cat-io"><label class="btn btn--petit">Importer un CSV<input type="file" accept=".csv,text/csv,text/plain" data-cat-import hidden></label>' +
      '<button type="button" class="btn btn--petit" data-cat-export>Exporter en CSV</button>' +
      '<span class="mono cat-io__aide">' + esc(COLONNES.join(';')) + '</span></div>' +
      (CE.csv ? '<label class="cat-champ"><span class="mono">CSV du catalogue</span><textarea class="champ cat-csv" data-cat-csv rows="5" readonly>' + esc(CE.csv) + '</textarea></label>' +
        '<div class="actions"><button type="button" class="btn btn--petit" data-cat-csv-copier>Copier le CSV</button>' +
        '<button type="button" class="btn btn--petit" data-cat-csv-fichier>Télécharger le fichier</button>' +
        '<button type="button" class="btn btn--petit" data-cat-csv-fermer>Fermer</button></div>' : '') +
      htmlRapport();
  }
  function htmlCatalogue() {
    const arts = articles();
    return '<h2>Catalogue <span class="tag" data-cat-nb>' + arts.length + '</span>' +
      '<button type="button" class="btn btn--petit btn--lime" data-cat-nouveau>+ Article</button></h2>' +
      '<p class="vide cat-intro">Tes produits et prestations avec leur prix. Dans un devis ou une facture, le bouton « Catalogue » insère la ligne en un clic. ' + MAX_ART + ' articles au plus.</p>' +
      '<input class="champ cat-q" data-cat-q type="text" inputmode="search" enterkeyhint="search" autocomplete="off" value="' + esc(CE.q) + '" placeholder="Rechercher dans le catalogue…" aria-label="Rechercher dans le catalogue">' +
      '<div class="cat-corps" data-cat-corps>' + htmlCorpsCatalogue() + '</div>';
  }
  function majCatalogue() {
    const z = $('[data-cat-corps]'); if (!z) return;
    z.innerHTML = htmlCorpsCatalogue();
    const t = $('[data-cat-nb]'); if (t) t.textContent = String(articles().length);
  }
  function majListeArticles() {
    const z = $('[data-cat-liste]'); if (!z) return;
    z.outerHTML = htmlListeArticles();
  }

  /* ---------- Réglages : bloc « Encaissement » ---------- */
  function htmlLien(l) {
    return '<div class="ligne cat-lien" data-cat-lien="' + esc(l.id) + '">' +
      '<div class="ligne__t"><b>' + esc(l.nom) + '</b><small>' + esc(l.url) + (l.note ? ' · ' + esc(l.note) : '') + '</small></div>' +
      '<span class="cat-actions"><button type="button" class="btn btn--petit" data-enc-edit="' + esc(l.id) + '">Modifier</button>' +
      '<button type="button" class="mini" data-enc-suppr="' + esc(l.id) + '" aria-label="Supprimer ' + esc(l.nom) + '">×</button></span></div>';
  }
  function htmlFormLien() {
    if (!CE.edition || CE.edition.type !== 'lien') return '';
    const id = CE.edition.id, l = id ? liens().find(x => x.id === id) : null;
    const v = l || { nom: '', url: '', note: '' };
    return '<div class="cat-form" data-enc-form><h3 class="mono">' + (l ? 'Modifier le lien' : 'Nouveau lien de paiement') + '</h3><div class="cat-form__grille">' +
      '<label class="cat-champ"><span class="mono">Nom (banque, Stripe, PayPal, CMI…)</span><input class="champ" data-k="nom" value="' + esc(v.nom) + '" maxlength="160"></label>' +
      '<label class="cat-champ"><span class="mono">Note (facultatif)</span><input class="champ" data-k="note" value="' + esc(v.note) + '" maxlength="160"></label>' +
      '<label class="cat-champ cat-champ--large"><span class="mono">Adresse du lien (https:// obligatoire)</span><input class="champ" data-k="url" value="' + esc(v.url) + '" maxlength="500" placeholder="https://…" inputmode="url"></label>' +
      '</div><div class="actions cat-form__actions"><button type="button" class="btn" data-enc-annuler>Annuler</button>' +
      '<button type="button" class="btn btn--lime" data-enc-ok="' + esc(id || '') + '">Enregistrer le lien</button></div></div>';
  }
  function htmlCorpsEncaissement() {
    const ls = liens();
    return htmlFormLien() +
      '<div class="liste" data-enc-liste>' + (ls.map(htmlLien).join('') || '<p class="vide">Aucun lien de paiement enregistré.</p>') + '</div>' +
      '<label class="cat-champ cat-modele"><span class="mono">Modèle de message · {client} {montant} {numero} {lien}</span>' +
      '<textarea class="champ" data-enc-modele rows="4" maxlength="' + MAX_MODELE + '" placeholder="' + esc(MODELE_DEFAUT) + '">' + esc((m => m ? modeleLangue(m) : '')(modeleMessage())) + '</textarea></label>' +
      '<div class="actions"><button type="button" class="btn btn--lime" data-enc-modele-ok>Enregistrer le modèle</button></div>';
  }
  function htmlEncaissement() {
    return '<h2>Encaissement <span class="tag" data-enc-nb>' + liens().length + '</span>' +
      '<button type="button" class="btn btn--petit btn--lime" data-enc-nouveau>+ Lien de paiement</button></h2>' +
      '<p class="vide cat-intro">Colle ici l’adresse d’un lien de paiement que tu as créé toi-même (ta banque, Stripe, PayPal, CMI). Le CRM n’en crée aucun, n’encaisse rien et n’envoie rien : il copie le lien et prépare le message, c’est toi qui envoies. ' + MAX_LIENS + ' liens au plus.</p>' +
      '<div class="cat-corps" data-enc-corps>' + htmlCorpsEncaissement() + '</div>';
  }
  function majEncaissement() {
    const z = $('[data-enc-corps]'); if (!z) return;
    z.innerHTML = htmlCorpsEncaissement();
    const t = $('[data-enc-nb]'); if (t) t.textContent = String(liens().length);
  }
  function injecterReglages() {
    const vue = $('#vue'); if (!vue || $('.cat-reg', vue)) return;
    const html = '<section class="bloc cat-reg" id="catalogue">' + htmlCatalogue() + '</section>' +
      '<section class="bloc cat-enc" id="encaissement">' + htmlEncaissement() + '</section>';
    const apres = $('.dv-reg', vue) || $('.grille2', vue);
    if (apres) apres.insertAdjacentHTML('afterend', html); else vue.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- éditeur de devis.js : bouton « Catalogue » et sélecteur ---------- */
  const actifs = () => articles().filter(a => a.actif);
  function injecterEditeur(dv) {
    if (!actifs().length) return;                      /* catalogue vide : l'app ne change pas */
    if (!$('[data-dv-enregistrer]', dv)) return;       /* document en lecture seule : on n'ajoute rien */
    const actions = $('.dv-barre__actions', dv);
    if (!actions || $('[data-cat-ouvrir]', dv)) return;
    actions.insertAdjacentHTML('afterbegin', '<button type="button" class="btn" data-cat-ouvrir>Catalogue</button>');
  }
  const valChamp = sel => { const x = $(sel); return x ? String(x.value || '') : ''; };
  const valLigne = (row, champ) => { const x = row.querySelector('[data-l="' + champ + '"]'); return x ? String(x.value || '') : ''; };
  const deviseDoc = () => valChamp('.dv-form [data-f="devise"]') || deviseDefaut();

  function htmlListeSel() {
    const dv = $('.dv');
    const devise = deviseDoc();
    const q = plat(CE.qSel.trim());
    const liste = actifs().filter(a => !q || trouve(a, q));
    const peut = !!(dv && $('[data-dv-lignes]', dv) && $('[data-dv-ligne]', dv));
    return '<div class="liste cat-sel__liste" data-cat-sel-liste>' + (liste.map(a => {
      const alerte = a.devise !== devise ? ' · prix en ' + a.devise + ', document en ' + devise : '';
      return '<div class="ligne"><div class="ligne__t"><b>' + esc(a.nom) + '</b><small>' + esc(montantTexte(a.prix, a.devise) +
        (a.unite ? ' / ' + a.unite : '') + (a.tva ? ' · TVA ' + pourCent(a.tva) + ' %' : '') + alerte) + '</small></div>' +
        '<span class="cat-actions">' + (peut ? '<button type="button" class="btn btn--petit btn--lime" data-cat-inserer="' + esc(a.id) + '">Insérer</button>' : '') +
        '<button type="button" class="btn btn--petit" data-cat-copier-ligne="' + esc(a.id) + '">Copier la ligne</button></span></div>';
    }).join('') || '<p class="vide">Aucun article actif ne correspond.</p>') + '</div>';
  }
  function htmlSelecteur() {
    const dv = $('.dv');
    const peut = !!(dv && $('[data-dv-lignes]', dv) && $('[data-dv-ligne]', dv));
    return '<div class="cat-sel__boite" role="dialog" aria-modal="true" aria-label="Catalogue">' +
      '<header class="cat-sel__tete"><h2>Catalogue</h2><button type="button" class="btn btn--petit" data-cat-sel-fermer>Fermer</button></header>' +
      '<input class="champ" data-cat-sel-q value="' + esc(CE.qSel) + '" placeholder="Rechercher un article…" aria-label="Rechercher un article">' +
      '<label class="cat-case"><input type="checkbox" data-cat-sel-tva ' + (CE.tva ? 'checked' : '') + '> Appliquer aussi la TVA de l’article au document</label>' +
      (peut ? '' : '<p class="cat-sel__note">Les lignes du document ne sont pas accessibles : utilise « Copier la ligne ».</p>') +
      htmlListeSel() + '<p class="cat-sel__pied mono" data-cat-sel-etat></p></div>';
  }
  function ouvrirSelecteur() {
    const dv = $('.dv'); if (!dv) return;
    fermerSelecteur();
    CE.qSel = '';
    const el = document.createElement('div');
    el.className = 'cat-sel'; el.setAttribute('data-cat-sel', '');
    el.innerHTML = htmlSelecteur();
    dv.appendChild(el);
    const i = $('[data-cat-sel-q]', el); if (i) i.focus();
  }
  function fermerSelecteur() { const el = $('[data-cat-sel]'); if (el) el.remove(); }
  function majListeSel() { const z = $('[data-cat-sel-liste]'); if (z) z.outerHTML = htmlListeSel(); }
  function etatSel(m) { const p = $('[data-cat-sel-etat]'); if (p) p.textContent = m; }

  /* Remplit un champ de devis.js et déclenche l'événement que son écouteur attend. */
  function poser(x, valeur) {
    if (!x) return false;
    x.value = valeur;
    x.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  /* Insère un article comme ligne du document ouvert, par le DOM. Renvoie l'indice de la ligne,
     -1 si c'est impossible, -2 si la personne a renoncé (devise ou TVA différente). */
  function insererArticle(id) {
    const a = actifs().find(x => x.id === id); if (!a) return -1;
    const dv = $('.dv'); if (!dv) return -1;
    let zone = $('[data-dv-lignes]', dv); if (!zone) return -1;
    const estVide = r => r && !valLigne(r, 'libelle').trim() && !valLigne(r, 'pu').trim();
    const prixPoses = () => $$('.dv-ligne', dv).some(r => { const v = valLigne(r, 'pu').trim(); return v && v !== '0'; });
    /* Devise : aucun taux de change ici. Un article en MAD n'est jamais posé tel quel dans un document en EUR. */
    const devise = deviseDoc();
    if (a.devise !== devise) {
      const sel = $('.dv-form [data-f="devise"]', dv);
      if (!sel || prixPoses()) {
        toast('« ' + a.nom + ' » est en ' + a.devise + ' et le document en ' + devise + ' : aucune conversion automatique. Utilise un article en ' + devise + ', ou change la devise du document.');
        return -2;
      }
      if (!confirm('« ' + a.nom + ' » est en ' + a.devise + ' et le document en ' + devise + '. Aucune conversion n’est faite.\nPasser le document en ' + a.devise + ' ?')) return -2;
      if (![...sel.options].some(o => o.value === a.devise)) sel.insertAdjacentHTML('beforeend', '<option value="' + esc(a.devise) + '">' + esc(a.devise) + '</option>');
      sel.value = a.devise;
      sel.dispatchEvent(new Event('change', { bubbles: true }));   /* devis.js refait le formulaire */
      zone = $('[data-dv-lignes]', dv); if (!zone) return -1;
    }
    /* TVA : un seul taux par document. Changer le taux d'un document qui a déjà des prix se demande. */
    let tvaNote = '', tvaPoser = false;
    if (CE.tva && a.tva) {
      const champ = $('.dv-form [data-f="tva"]', dv), df = DF();
      const actuel = champ && df ? df.lire(champ.value) : NaN;
      if (champ && actuel !== a.tva) {
        const avant = Number.isFinite(actuel) ? pourCent(actuel) + ' %' : String(champ.value || '?');
        if (!prixPoses() || confirm('Le document est à TVA ' + avant + ' et « ' + a.nom + ' » à ' + pourCent(a.tva) + ' %. Un document n’a qu’un taux de TVA.\nOK : passer TOUT le document à ' + pourCent(a.tva) + ' %. Annuler : insérer la ligne sans changer la TVA.')) tvaPoser = true;
        else tvaNote = ' · TVA du document gardée à ' + avant;
      }
    }
    let rows = $$('.dv-ligne', zone), row = rows[rows.length - 1];
    if (!estVide(row)) {
      const plus = $('[data-dv-ligne]', dv); if (!plus) return -1;
      plus.click();                                   /* devis.js ajoute la ligne et refait la liste */
      zone = $('[data-dv-lignes]', dv); if (!zone) return -1;
      rows = $$('.dv-ligne', zone); row = rows[rows.length - 1];
    }
    if (!row) return -1;
    poser(row.querySelector('[data-l="libelle"]'), a.nom);
    poser(row.querySelector('[data-l="detail"]'), detailLigne(a));
    poser(row.querySelector('[data-l="qte"]'), '1');
    poser(row.querySelector('[data-l="pu"]'), ecrirePrix(a.prix));
    if (tvaPoser) poser($('.dv-form [data-f="tva"]', dv), pourCent(a.tva));
    /* devis.js recalcule après 90 ms : on contrôle ensuite que son total est bien celui attendu. */
    setTimeout(() => {
      const ctrl = controlerTotal();
      CE.dernierControle = ctrl;
      if (ctrl && !ctrl.ok) toast('Contrôle : le total affiché (' + ctrl.affiche + ') ne correspond pas au total attendu (' + ctrl.attenduTexte + ')');
      else etatSel('Ligne insérée · total du document ' + (ctrl ? ctrl.attenduTexte : '') + tvaNote);
    }, 200);
    return rows.length - 1;
  }
  /* Recalcule le total avec les fonctions de devis.js et le compare à ce qu'il affiche. */
  function controlerTotal() {
    const df = DF(), dv = $('.dv'); if (!df || !dv) return null;
    const L = df.lire;
    const n = v => { const x = L(v); return Number.isFinite(x) ? x : 0; };
    const lignes = $$('.dv-ligne', dv).map(r => ({ qte: n(valLigne(r, 'qte')), pu: n(valLigne(r, 'pu')) }));
    const mode = valChamp('.dv-form [data-f="remiseMode"]') === 'montant' ? 'montant' : 'pct';
    const k = df.calculer({ lignes, remise: { mode, valeur: n(valChamp('.dv-form [data-f="remise"]')) }, tva: Math.min(n(valChamp('.dv-form [data-f="tva"]')), MAX_TVA) });
    const devise = deviseDoc();
    const b = $('[data-dv-resume] b', dv);
    const affiche = b ? b.textContent.trim() : '';
    const attenduTexte = df.argent(k.total, devise, 'fr');
    return { attendu: k.total, attenduTexte, affiche, ok: affiche === attenduTexte, devise };
  }
  /* L'unité de l'article (« mois », « jour »…) suit la ligne : dans le détail, puisque le document n'a pas de colonne unité. */
  function detailLigne(a) {
    if (!a.unite) return a.desc;
    const en = valChamp('.dv-form [data-f="langue"]') === 'en';
    return [a.desc, (en ? 'Price per ' : 'Prix par ') + a.unite].filter(Boolean).join(' · ');
  }
  const ligneTexte = a => [a.nom, a.desc, '1', ecrirePrix(a.prix) + ' ' + a.devise + (a.unite ? ' / ' + a.unite : '')].filter(Boolean).join(' · ');

  /* ---------- encaissement : facture et fiche contact ---------- */
  const remplirModele = (modele, v) => String(modeleLangue(modele) || MODELE_DEFAUT).replace(/\{(client|montant|numero|lien)\}/g, (m, k) => v[k] == null ? '' : String(v[k]));
  const facturesDe = c => (c && Array.isArray(c.documents)) ? c.documents.filter(d => d && typeof d === 'object' && d.type === 'facture') : [];
  const nomContact = c => (c && (c.entreprise || c.nom)) || '';
  function infosPaiement(c, doc) {
    const devise = (doc && /^[A-Z]{3}$/.test(doc.devise || '')) ? doc.devise : (/^[A-Z]{3}$/.test((c && c.devise) || '') ? c.devise : deviseDefaut());
    const cts = doc ? Math.max(0, Math.round(Number(doc.total) || 0)) : Math.max(0, Math.round((Number(c && c.valeur) || 0) * 100));
    const d = DF(), montant = !cts ? '' : (EN && d ? d.argent(cts, devise, 'en') : montantTexte(cts, devise));
    return { devise, cts, montant, numero: doc && doc.numero ? (EN ? 'invoice no. ' : 'facture n° ') + doc.numero : '' };
  }
  function htmlPanneauEnc(c, doc) {
    const ls = liens(), inf = infosPaiement(c, doc);
    const tel = (typeof numeroWhatsApp === 'function' ? numeroWhatsApp(c) : '') || '';
    const sujet = EN ? (inf.numero ? 'Payment · ' + inf.numero : 'Payment') : (inf.numero ? 'Paiement · ' + inf.numero : 'Paiement');
    const corps = ls.map(l => {
      const msg = remplirModele(modeleMessage(), { client: nomContact(c), montant: inf.montant, numero: inf.numero, lien: l.url });
      return '<div class="cat-enc__lien" data-enc-bloc="' + esc(l.id) + '">' +
        '<p class="ligne__t"><b>' + esc(l.nom) + '</b><small>' + esc(l.url) + (l.note ? ' · ' + esc(l.note) : '') + '</small></p>' +
        '<label class="cat-champ"><span class="mono">Message prêt</span><textarea class="champ" data-enc-msg="' + esc(l.id) + '" rows="4">' + esc(msg) + '</textarea></label>' +
        '<div class="actions"><button type="button" class="btn btn--petit" data-enc-copier-lien="' + esc(l.id) + '">Copier le lien</button>' +
        '<button type="button" class="btn btn--petit" data-enc-copier-msg="' + esc(l.id) + '">Copier le message</button>' +
        (tel ? '<a class="btn btn--petit" data-enc-wa="' + esc(l.id) + '" href="https://wa.me/' + esc(tel) + '?text=' + esc(encodeURIComponent(msg)) + '" target="_blank" rel="noopener noreferrer">Ouvrir WhatsApp</a>' : '') +
        (c && c.email ? '<a class="btn btn--petit" data-enc-mail="' + esc(l.id) + '" href="mailto:' + esc(encodeURIComponent(c.email)) + '?subject=' + esc(encodeURIComponent(sujet)) + '&amp;body=' + esc(encodeURIComponent(msg)) + '">Ouvrir l’e-mail</a>' : '') +
        '</div></div>';
    }).join('');
    return '<div class="cat-sel__boite" role="dialog" aria-modal="true" aria-label="Encaissement">' +
      '<header class="cat-sel__tete"><h2>Encaissement' + (inf.montant ? ' · ' + esc(inf.montant) : '') + '</h2>' +
      '<button type="button" class="btn btn--petit" data-enc-fermer>Fermer</button></header>' +
      '<p class="cat-sel__note">' + esc(nomContact(c)) + (inf.numero ? ' · ' + esc(inf.numero) : '') + ' · rien n’est envoyé automatiquement : le brouillon s’ouvre, c’est toi qui envoies.</p>' +
      (corps || '<p class="vide">Aucun lien de paiement. Ajoute-en un dans Réglages → Encaissement.</p>') + '</div>';
  }
  function ouvrirPanneauEnc(c, doc) {
    fermerPanneauEnc();
    const el = document.createElement('div');
    el.className = 'cat-sel'; el.setAttribute('data-enc-panneau', '');
    el.innerHTML = htmlPanneauEnc(c, doc);
    document.body.appendChild(el);
    const b = $('[data-enc-fermer]', el); if (b) b.focus();
  }
  function fermerPanneauEnc() { const el = $('[data-enc-panneau]'); if (el) el.remove(); }

  function injecterFiche(id) {
    if (!liens().length) return;                 /* aucun lien : l'app ne change pas */
    const c = typeof contact === 'function' ? contact(id) : null;
    const vue = $('#vue'); if (!c || !vue) return;
    const facts = facturesDe(c);
    /* un bouton par facture, dans la liste des documents posée par devis.js */
    $$('.dv-doc', vue).forEach(row => {
      const d = facts.find(x => x.id === row.dataset.doc);
      const zone = $('.dv-doc__actions', row);
      if (!d || !zone || $('[data-enc-doc]', row)) return;
      zone.insertAdjacentHTML('beforeend', '<button type="button" class="btn btn--petit" data-enc-doc="' + esc(d.id) + '">Encaisser</button>');
    });
    /* un bloc sur la fiche, pour un encaissement sans facture */
    if ($('.cat-fiche', vue)) return;
    const ancre = $('.dv-docs', vue) || $$('section.bloc', vue).find(s => { const h = $('h2', s); return h && /^\s*(Devis et paiements|Suivi client)/.test(h.textContent || ''); });
    if (!ancre) return;
    const inf = infosPaiement(c, null), n = liens().length;
    ancre.insertAdjacentHTML('afterend', '<section class="bloc cat-fiche" aria-label="Encaissement">' +
      '<h2>Encaissement <span class="tag">' + n + ' lien' + (n > 1 ? 's' : '') + '</span></h2>' +
      '<p class="vide cat-intro">Copie un lien de paiement ou prépare le message. ' +
      (inf.cts ? 'Montant repris de la fiche : ' + esc(inf.montant) + '.' : 'Aucun montant sur la fiche : le message partira sans montant.') + '</p>' +
      '<div class="actions"><button type="button" class="btn btn--petit" data-enc-fiche="' + esc(c.id) + '">Ouvrir l’encaissement</button></div></section>');
  }

  /* ---------- enregistrements ---------- */
  function enregistrerArticle(id) {
    const lu = k => { const x = $('[data-a="' + k + '"]'); return x ? x.value : ''; };
    const nom = txt(lu('nom'), MAX_NOM);
    if (!nom) { toast('Donne un nom à l’article'); return; }
    const prix = lirePrix(String(lu('prix')).trim() || '0');
    if (!Number.isFinite(prix)) { toast('Prix illisible : chiffres, deux décimales au plus (ex. 1 250,50)'); return; }
    const brutTva = String(lu('tva')).trim();
    const tva = brutTva ? lirePrix(brutTva) : 0;
    if (!Number.isFinite(tva) || tva > MAX_TVA) { toast('TVA illisible ou au-dessus de 100 %'); return; }
    const chk = $('[data-a="actif"]');
    const a = { id: id || uid(), ref: txt(lu('ref'), MAX_REF), nom, desc: txt(lu('desc'), MAX_DESC), prix,
      unite: txt(lu('unite'), MAX_UNITE), tva, devise: lu('devise') || deviseDefaut(), actif: !chk || chk.checked };
    const arts = articles();
    const i = id ? arts.findIndex(x => x.id === id) : -1;
    if (i >= 0) arts[i] = a;
    else { if (arts.length >= MAX_ART) { toast('Catalogue plein : ' + MAX_ART + ' articles au plus'); return; } arts.push(a); }
    ecrireArticles(arts);
    CE.edition = null; CE.rapport = null;
    majCatalogue();
    toast(i >= 0 ? 'Article modifié' : 'Article ajouté au catalogue');
  }
  function enregistrerLien(id) {
    const lu = k => { const x = $('[data-k="' + k + '"]'); return x ? x.value : ''; };
    const nom = txt(lu('nom'), MAX_NOM), url = txt(lu('url'), MAX_URL);
    if (!nom) { toast('Donne un nom au lien (banque, Stripe, PayPal, CMI…)'); return; }
    if (!URL_OK.test(url)) { toast('Adresse refusée : un lien de paiement commence par https://'); return; }
    const ls = liens();
    const i = id ? ls.findIndex(x => x.id === id) : -1;
    const l = { id: id || uid(), nom, url, note: txt(lu('note'), MAX_NOTE) };
    if (i >= 0) ls[i] = l;
    else { if (ls.length >= MAX_LIENS) { toast('Trop de liens : ' + MAX_LIENS + ' au plus'); return; } ls.push(l); }
    ecrireEncaissement(ls, null);
    CE.edition = null;
    majEncaissement();
    toast(i >= 0 ? 'Lien de paiement modifié' : 'Lien de paiement enregistré');
  }
  function importerCsv(contenu) {
    const arts = articles();
    const r = lireCsv(contenu, arts.length);
    if (r.repris.length) ecrireArticles(arts.concat(r.repris));
    CE.rapport = { repris: r.repris.length, refuses: r.refuses, total: r.total };
    CE.csv = ''; CE.edition = null;
    majCatalogue();
    toast(r.repris.length + ' article(s) repris · ' + r.refuses.length + ' refusé(s)');
  }
  function bouger(id, pas) {
    const arts = articles();
    const i = arts.findIndex(x => x.id === id), j = i + pas;
    if (i < 0 || j < 0 || j >= arts.length) return;
    const x = arts[i]; arts[i] = arts[j]; arts[j] = x;
    ecrireArticles(arts); majListeArticles();
  }

  /* ---------- un seul écouteur délégué par type, au niveau document ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('button'); if (!t) return;   /* les liens WhatsApp et e-mail sont de vrais <a> : rien à intercepter */
    const d = t.dataset || {};

    /* catalogue (réglages) */
    if (t.hasAttribute('data-cat-nouveau')) { CE.edition = { type: 'article', id: '' }; majCatalogue(); const i = $('[data-a="nom"]'); if (i) i.focus(); return; }
    if (d.catEdit) { CE.edition = { type: 'article', id: d.catEdit }; majCatalogue(); const i = $('[data-a="nom"]'); if (i) i.focus(); return; }
    if (t.hasAttribute('data-cat-annuler')) { CE.edition = null; majCatalogue(); return; }
    if (t.hasAttribute('data-cat-ok')) { enregistrerArticle(d.catOk || ''); return; }
    if (d.catBascule) {
      const arts = articles(), a = arts.find(x => x.id === d.catBascule); if (!a) return;
      a.actif = !a.actif; ecrireArticles(arts); majListeArticles(); return;
    }
    if (d.catSuppr) {
      const a = articles().find(x => x.id === d.catSuppr); if (!a) return;
      if (!confirm('Supprimer « ' + a.nom + ' » du catalogue ? Les devis déjà enregistrés ne changent pas.')) return;
      ecrireArticles(articles().filter(x => x.id !== d.catSuppr));
      if (CE.edition && CE.edition.id === d.catSuppr) CE.edition = null;
      majCatalogue(); toast('Article supprimé du catalogue'); return;
    }
    if (d.catHaut) { bouger(d.catHaut, -1); return; }
    if (d.catBas) { bouger(d.catBas, 1); return; }
    if (t.hasAttribute('data-cat-export')) { CE.csv = exportCsv(); CE.rapport = null; majCatalogue(); toast(articles().length + ' article(s) mis en CSV'); return; }
    if (t.hasAttribute('data-cat-csv-copier')) { copier(CE.csv); toast('CSV copié'); return; }
    if (t.hasAttribute('data-cat-csv-fichier')) { toast(telecharger('catalogue.csv', CE.csv) ? 'Fichier CSV téléchargé' : 'Téléchargement impossible : copie le CSV'); return; }
    if (t.hasAttribute('data-cat-csv-fermer')) { CE.csv = ''; majCatalogue(); return; }
    if (t.hasAttribute('data-cat-rapport-fermer')) { CE.rapport = null; majCatalogue(); return; }

    /* encaissement (réglages) */
    if (t.hasAttribute('data-enc-nouveau')) { CE.edition = { type: 'lien', id: '' }; majEncaissement(); const i = $('[data-k="nom"]'); if (i) i.focus(); return; }
    if (d.encEdit) { CE.edition = { type: 'lien', id: d.encEdit }; majEncaissement(); const i = $('[data-k="nom"]'); if (i) i.focus(); return; }
    if (t.hasAttribute('data-enc-annuler')) { CE.edition = null; majEncaissement(); return; }
    if (t.hasAttribute('data-enc-ok')) { enregistrerLien(d.encOk || ''); return; }
    if (d.encSuppr) {
      const l = liens().find(x => x.id === d.encSuppr); if (!l) return;
      if (!confirm('Supprimer le lien de paiement « ' + l.nom + ' » ?')) return;
      ecrireEncaissement(liens().filter(x => x.id !== d.encSuppr), null);
      if (CE.edition && CE.edition.id === d.encSuppr) CE.edition = null;
      majEncaissement(); toast('Lien de paiement supprimé'); return;
    }
    if (t.hasAttribute('data-enc-modele-ok')) {
      const x = $('[data-enc-modele]'); if (!x) return;
      ecrireEncaissement(null, x.value); majEncaissement(); toast('Modèle de message enregistré'); return;
    }

    /* sélecteur dans l'éditeur de devis */
    if (t.hasAttribute('data-cat-ouvrir')) { ouvrirSelecteur(); return; }
    if (t.hasAttribute('data-cat-sel-fermer')) { fermerSelecteur(); return; }
    if (d.catInserer) {
      const i = insererArticle(d.catInserer);
      if (i === -2) return;   /* devise ou TVA : la personne a renoncé, le message est déjà affiché */
      if (i < 0) toast('Insertion impossible : utilise « Copier la ligne »');
      else etatSel('Ligne ' + (i + 1) + ' insérée · contrôle du total…');
      return;
    }
    if (d.catCopierLigne) {
      const a = actifs().find(x => x.id === d.catCopierLigne); if (!a) return;
      copier(ligneTexte(a)); toast('Ligne copiée : ' + a.nom); return;
    }

    /* panneau d'encaissement */
    if (d.encDoc) {
      const c = typeof contact === 'function' ? contact((location.hash.split('/')[2] || '')) : null;
      const doc = c ? facturesDe(c).find(x => x.id === d.encDoc) : null;
      if (c && doc) ouvrirPanneauEnc(c, doc); else toast('Facture introuvable');
      return;
    }
    if (d.encFiche) { const c = typeof contact === 'function' ? contact(d.encFiche) : null; if (c) ouvrirPanneauEnc(c, null); return; }
    if (t.hasAttribute('data-enc-fermer')) { fermerPanneauEnc(); return; }
    if (d.encCopierLien) { const l = liens().find(x => x.id === d.encCopierLien); if (!l) return; copier(l.url); toast('Lien de paiement copié'); return; }
    if (d.encCopierMsg) { const x = $('[data-enc-msg="' + CSS.escape(d.encCopierMsg) + '"]'); if (!x) return; copier(x.value); toast('Message copié'); return; }
  });
  document.addEventListener('input', ev => {
    const x = ev.target;
    if (!x || !x.hasAttribute) return;
    if (x.hasAttribute('data-cat-q')) { CE.q = x.value; majListeArticles(); return; }
    if (x.hasAttribute('data-cat-sel-q')) { CE.qSel = x.value; majListeSel(); return; }
  });
  document.addEventListener('change', ev => {
    const x = ev.target;
    if (!x || !x.hasAttribute) return;
    if (x.hasAttribute('data-cat-sel-tva')) { CE.tva = !!x.checked; return; }
    if (x.hasAttribute('data-cat-import')) {
      const f = x.files && x.files[0]; x.value = '';
      if (!f) return;
      if (f.size > 1024 * 1024) { toast('Fichier CSV trop gros (1 Mo au plus)'); return; }
      const r = new FileReader();
      r.onerror = () => toast('Fichier illisible');
      r.onload = () => { try { importerCsv(String(r.result || '')); } catch (err) { toast('Import impossible'); console.warn('Catalogue : import', err); } };
      try { r.readAsText(f, 'utf-8'); } catch (err) { toast('Fichier illisible'); }
    }
  });

  /* ---------- branchements ---------- */
  CRM.on('chargement', () => { try { valider(); } catch (err) { console.warn('Catalogue : données ignorées', err); } });
  CRM.on('rendu', ({ vue, param }) => {
    try {
      fermerPanneauEnc();
      if (vue === 'reglages') injecterReglages();
      else { CE.edition = null; CE.csv = ''; CE.q = ''; CE.rapport = null; }
      if (vue === 'contact') injecterFiche(param);
    } catch (err) { console.warn('Catalogue : rendu', err); }
  });
  /* L'éditeur de devis.js s'ouvre en ajoutant « .dv » au body : on y greffe notre bouton. */
  new MutationObserver(muts => {
    muts.forEach(m => {
      Array.prototype.forEach.call(m.addedNodes, n => {
        if (n.nodeType === 1 && n.classList && n.classList.contains('dv')) { try { injecterEditeur(n); } catch (err) { console.warn('Catalogue : éditeur', err); } }
      });
      Array.prototype.forEach.call(m.removedNodes, n => {
        if (n.nodeType === 1 && n.classList && n.classList.contains('dv')) fermerSelecteur();
      });
    });
  }).observe(document.body, { childList: true });

  /* Accès pour les tests et d'autres modules. */
  window.CatalogueEncaissement = {
    lirePrix, ecrirePrix, valider, articles, liens, modeleMessage,
    exportCsv, lireCsv, insererArticle, controlerTotal, remplirModele,
    ouvrirSelecteur, fermerSelecteur,
    dernierCopie: () => CE.dernierCopie, dernierControle: () => CE.dernierControle,
    reglerTva: v => { CE.tva = !!v; }
  };
})();
