/* CRM Weskale · import de prospects par lot : plusieurs fichiers ou un dossier entier, en une fois.
   Script autonome, chargé APRÈS app.js. Il réutilise l'import CSV d'app.js : lireCSV (séparateur , ; ou
   tabulation), importer(lignes, rendre) pour deviner les colonnes, importerLignes(…, { analyse: true })
   pour construire les contacts, écarter les désinscrits et les doublons (même e-mail, même téléphone
   normalisé, même Instagram), et la neutralisation « = + - @ » de l'export (apostrophe retirée à la relecture).
   Globales utilisées : D, FC, esc, toast, sauver, route, journal, lectureSeule, lireCSV, importer, importerLignes,
   CHAMPS_IMPORT, champsPerso, clesContact, correspond, idxDesinscrits, ETAPES_CLIENT, automatismes, CRM.

   Formats : CSV, TSV et TXT (UTF-8 avec ou sans BOM, UTF-16 avec BOM, repli Windows-1252), XLSX (toutes les
   feuilles, lu ici : ZIP décompressé par DecompressionStream('deflate-raw'), XML lu par DOMParser), VCF
   (plusieurs cartes par fichier). Le reste est ignoré et listé avec la raison.
   Aucune bibliothèque, aucun réseau : le CRM fonctionne hors connexion. */
(function () {
  'use strict';
  const MAX_FICHIERS = 50, MAX_LIGNES = 20000, MAX_OCTETS = 10e6, MAX_LOT_OCTETS = 50e6;   /* 10 Mo par fichier, 50 Mo par lot */
  const MAX_PARCOURUS = 2000, MAX_XML = 80 * 1024 * 1024, DELAI_ANNULER = 10;
  const q = s => document.querySelector(s);
  const pluriel = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
  const enMo = o => (Math.round(o / 1e5) / 10).toLocaleString('fr-FR') + ' Mo';
  const sansAcc = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nomSeul = chemin => String(chemin).split('/').pop();

  /* ================= lecture des fichiers ================= */
  const IMAGES = /^(jpe?g|png|gif|webp|heic|heif|bmp|tiff?|svg|avif)$/;
  function classer(nom) {
    const base = nomSeul(nom), ext = (/\.([^.]+)$/.exec(base) || [])[1];
    const e = (ext || '').toLowerCase();
    if (base.startsWith('~$')) return { raison: 'fichier temporaire d’Office (le vrai fichier est à côté)' };
    if (/^(csv|tsv|tab|txt)$/.test(e)) return { type: 'texte', ext: e };
    if (/^(xlsx|xlsm)$/.test(e)) return { type: 'xlsx' };
    if (/^(vcf|vcard)$/.test(e)) return { type: 'vcf' };
    if (e === 'xls') return { raison: 'ancien format Excel (.xls) : ouvre-le et enregistre-le en .xlsx ou .csv' };
    if (/^(ods|numbers)$/.test(e)) return { raison: 'format .' + e + ' non lu : exporte-le en .xlsx ou .csv' };
    if (e === 'pdf') return { raison: 'PDF : les contacts n’y sont pas lisibles, exporte-les en CSV ou Excel' };
    if (IMAGES.test(e)) return { raison: 'image : aucun contact à lire' };
    if (/^(docx?|pages|rtf|odt)$/.test(e)) return { raison: 'document texte : exporte les contacts en CSV ou Excel' };
    return { raison: 'format non reconnu' + (e ? ' (.' + e + ')' : ' (fichier sans extension)') };
  }
  /* Même décodage que l'import CSV : BOM UTF-16, UTF-8 strict, sinon Windows-1252 (Excel français ancien). */
  function decoderTexte(u) {
    if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(u);
    if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(u);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { return new TextDecoder('windows-1252').decode(u); }
  }
  const nettoyerTexte = t => t.replace(/^﻿/, '').replace(/\u0000/g, '');
  /* Lignes vides retirées, en-tête allongé à la largeur du tableau (colonne sans nom = « Colonne N »). */
  function tableDe(lignes) {
    const l = lignes.map(r => r.map(x => (x == null ? '' : String(x)))).filter(r => r.some(x => x.trim()));
    if (l.length < 2) return null;
    const larg = Math.max(...l.map(r => r.length));
    while (l[0].length < larg) l[0].push('');
    return l;
  }

  function lireTexte(u, k) {
    const debut = u.subarray(0, 4096);
    if (!(u[0] === 0xFF && u[1] === 0xFE) && !(u[0] === 0xFE && u[1] === 0xFF) && debut.includes(0)) return { raison: 'contenu binaire : ce n’est pas un tableau texte' };
    const txt = nettoyerTexte(decoderTexte(u));
    const l1 = (txt.split('\n').find(x => x.trim()) || '');
    if (k.ext === 'txt' && !/[;,\t]/.test(l1)) return { raison: 'texte sans colonnes (ni virgule, ni point-virgule, ni tabulation)' };
    const t = tableDe(lireCSV(txt));
    return t ? { tables: [{ lignes: t }] } : { raison: 'aucune ligne de contact sous l’en-tête' };
  }

  /* ---------- VCF : cartes de visite (vCard 2.1, 3.0 et 4.0) ---------- */
  const VCF_COLS = ['Nom', 'Prénom', 'Nom de famille', 'E-mail', 'Téléphone', 'Entreprise', 'Ville', 'Pays', 'Site web', 'Instagram', 'Notes'];
  const vcfEchap = s => s.replace(/\\([nN,;:\\])/g, (m, c) => (c === 'n' || c === 'N' ? '\n' : c));
  const vcfParts = s => { const out = []; let cur = '';
    for (let i = 0; i < s.length; i++) { if (s[i] === '\\' && i + 1 < s.length) { cur += s[i] + s[i + 1]; i++; } else if (s[i] === ';') { out.push(cur); cur = ''; } else cur += s[i]; }
    out.push(cur); return out.map(x => vcfEchap(x).trim()); };
  function decoderQP(v, charset) {
    const octets = []; const s = v.replace(/=\r?\n/g, '');
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.substr(i + 1, 2))) { octets.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
      else { const c = s.charCodeAt(i); if (c < 128) octets.push(c); else new TextEncoder().encode(s[i]).forEach(b => octets.push(b)); }
    }
    try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(octets)); } catch (e) { return new TextDecoder('utf-8').decode(new Uint8Array(octets)); }
  }
  function lireVcf(u) {
    const txt = nettoyerTexte(decoderTexte(u));
    if (!/BEGIN:VCARD/i.test(txt)) return { raison: 'aucune carte de visite dans ce fichier' };
    /* Lignes repliées (espace ou tabulation en tête) ; en 2.1, une valeur quoted-printable se poursuit après « = ». */
    const brutes = txt.split(/\r\n|\r|\n/), lignes = [];
    for (const b of brutes) {
      const prec = lignes[lignes.length - 1];
      if (prec != null && /^[ \t]/.test(b)) lignes[lignes.length - 1] = prec + b.slice(1);
      else if (prec != null && /QUOTED-PRINTABLE/i.test(prec.split(':')[0]) && /=$/.test(prec)) lignes[lignes.length - 1] = prec.slice(0, -1) + b;
      else lignes.push(b);
    }
    const cartes = []; let c = null;
    for (const l of lignes) {
      const k = l.indexOf(':'); if (k < 0) continue;
      const tete = l.slice(0, k), params = tete.split(';'), nom = params[0].split('.').pop().toUpperCase();
      let val = l.slice(k + 1);
      if (nom === 'BEGIN' && /^vcard$/i.test(val.trim())) { c = { tels: [], mails: [], urls: [], notes: [] }; continue; }
      if (nom === 'END' && c) { cartes.push(c); c = null; continue; }
      if (!c) continue;
      const p = params.slice(1).join(';');
      if (/ENCODING=QUOTED-PRINTABLE|(^|;)QUOTED-PRINTABLE/i.test(p)) val = decoderQP(val, (/CHARSET=([^;:]+)/i.exec(p) || [])[1]);
      const typ = (p.match(/TYPE=("?)([^;:"]+)\1/gi) || []).join(',').toLowerCase() + ',' + p.toLowerCase();
      if (nom === 'FN') c.fn = vcfEchap(val).trim();
      else if (nom === 'N') { const [fam, pre] = vcfParts(val); c.famille = fam || ''; c.prenom = pre || ''; }
      else if (nom === 'EMAIL') { const v = vcfEchap(val).trim(); if (v) c.mails.push(v); }
      else if (nom === 'TEL') { const v = vcfEchap(val).replace(/^tel:/i, '').trim(); if (v) c.tels.push(v); }
      else if (nom === 'ORG') { const [org] = vcfParts(val); c.org = org || ''; }
      else if (nom === 'ADR') { const [, , rue, ville, region, cp, pays] = vcfParts(val);
        if (!c.ville && ville) c.ville = ville; if (!c.pays && pays) c.pays = pays;
        const adr = [rue, [cp, ville].filter(Boolean).join(' '), region, pays].filter(Boolean).join(', '); if (adr) c.notes.push('Adresse : ' + adr); }
      else if (nom === 'NOTE') { const v = vcfEchap(val).trim(); if (v) c.notes.unshift(v); }
      else if (nom === 'URL') { const v = vcfEchap(val).trim(); if (v) c.urls.push(v); }
      else if (nom === 'X-SOCIALPROFILE' || nom === 'X-INSTAGRAM') { const v = vcfEchap(val).trim(); if (v && (nom === 'X-INSTAGRAM' || /instagram/.test(typ + v))) c.ig = c.ig || v; }
    }
    const lignesT = [VCF_COLS];
    cartes.forEach(c => {
      const ig = c.ig || c.urls.find(x => /instagram\.com\//i.test(x)) || '';
      const site = c.urls.find(x => !/instagram\.com\//i.test(x)) || '';
      const notes = [...c.notes]; if (c.mails.length > 1) notes.push('Autres e-mails : ' + c.mails.slice(1).join(', '));
      lignesT.push([c.fn || [c.prenom, c.famille].filter(Boolean).join(' '), c.prenom || '', c.famille || '', c.mails[0] || '', c.tels.join(' / '), c.org || '', c.ville || '', c.pays || '', site, ig, notes.join('\n')]);
    });
    const t = tableDe(lignesT);
    return t ? { tables: [{ lignes: t }] } : { raison: 'cartes de visite vides' };
  }

  /* ---------- XLSX : ZIP + XML, sans bibliothèque ---------- */
  async function decompresser(donnees, max) {
    const flux = new Blob([donnees]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const r = flux.getReader(), morceaux = []; let total = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; total += value.length;
      if (total > max) { try { await r.cancel(); } catch (e) {} throw new Error('contenu décompressé trop lourd'); }
      morceaux.push(value); }
    const out = new Uint8Array(total); let p = 0; morceaux.forEach(m => { out.set(m, p); p += m.length; });
    return out;
  }
  function ouvrirZip(buf) {
    const u = new Uint8Array(buf), v = new DataView(buf);
    let fin = -1;
    for (let k = u.length - 22; k >= Math.max(0, u.length - 22 - 65535); k--) if (v.getUint32(k, true) === 0x06054b50) { fin = k; break; }
    if (fin < 0) throw new Error('archive ZIP introuvable');
    const n = v.getUint16(fin + 10, true); let p = v.getUint32(fin + 16, true);
    const entrees = new Map();
    for (let k = 0; k < n; k++) {
      if (p + 46 > u.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('archive ZIP abîmée');
      const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const nom = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/').replace(/^\//, '').toLowerCase();
      entrees.set(nom, { drap: v.getUint16(p + 8, true), meth: v.getUint16(p + 10, true), taille: v.getUint32(p + 20, true), brut: v.getUint32(p + 24, true), off: v.getUint32(p + 42, true) });
      p += 46 + nl + el + cl;
    }
    return {
      a: nom => entrees.has(nom.toLowerCase()),
      async texte(nom) {
        const e = entrees.get(nom.toLowerCase()); if (!e) return null;
        if (e.drap & 1) throw new Error('fichier protégé par mot de passe');
        if (e.brut > MAX_XML) throw new Error('feuille trop lourde');
        if (v.getUint32(e.off, true) !== 0x04034b50) throw new Error('archive ZIP abîmée');
        const debut = e.off + 30 + v.getUint16(e.off + 26, true) + v.getUint16(e.off + 28, true);
        const d = u.subarray(debut, debut + e.taille);
        const octets = e.meth === 0 ? d : e.meth === 8 ? await decompresser(d, MAX_XML) : null;
        if (!octets) throw new Error('compression non prise en charge');
        return new TextDecoder('utf-8').decode(octets);
      }
    };
  }
  const xml = txt => { const d = new DOMParser().parseFromString(txt, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('XML illisible'); return d; };
  const tous = (el, nom) => [...el.getElementsByTagNameNS('*', nom)];
  const enfants = (el, nom) => [...el.children].filter(x => x.localName === nom);
  const attr = (el, nom) => { for (const a of el.attributes) if (a.localName === nom) return a.value; return null; };
  const sansX = s => s.replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  /* Texte d'une chaîne : <t> direct ou morceaux <r><t>, sans la lecture phonétique <rPh>. */
  const texteSi = si => sansX(tous(si, 't').filter(t => !t.parentNode || t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''));
  const colIndex = ref => { const m = /^([A-Z]+)/i.exec(ref || ''); if (!m) return -1; let n = 0; for (const ch of m[1].toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const DATES = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]), HEURES = new Set([18, 19, 20, 21, 45, 46, 47]);
  function genreFormat(id, code) {
    if (DATES.has(id)) return id === 22 ? 'dateheure' : 'date';
    if (HEURES.has(id)) return 'heure';
    if (!code) return '';
    const c = code.split(';')[0].replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').replace(/[_*]./g, '');
    if (/[dy]/i.test(c) || /mmm/i.test(c)) return /[hs]/i.test(c) ? 'dateheure' : 'date';
    if (/[hs]/i.test(c)) return 'heure';
    return '';
  }
  const deux = n => String(n).padStart(2, '0');
  function serieVersTexte(n, genre, base1904) {
    const ms = Math.round(((base1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + n * 864e5) / 6e4) * 6e4, d = new Date(ms);
    const jour = deux(d.getUTCDate()) + '/' + deux(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(), heure = deux(d.getUTCHours()) + ':' + deux(d.getUTCMinutes());
    if (genre === 'heure') return heure;
    return genre === 'dateheure' && (d.getUTCHours() || d.getUTCMinutes()) ? jour + ' ' + heure : jour;
  }
  const nombreTexte = n => String(Number(n.toPrecision(15)));
  async function lireXlsx(buf) {
    const u = new Uint8Array(buf);
    if (u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11 && u[3] === 0xE0) return { raison: 'classeur protégé par mot de passe ou ancien format : enregistre-le sans mot de passe en .xlsx' };
    if (!(u[0] === 0x50 && u[1] === 0x4B)) return { raison: 'ce n’est pas un vrai fichier .xlsx' };
    if (typeof DecompressionStream === 'undefined') return { raison: 'ce navigateur ne sait pas lire les .xlsx : enregistre le fichier en .csv' };
    const z = ouvrirZip(buf);
    const wbTxt = await z.texte('xl/workbook.xml'); if (!wbTxt) return { raison: 'classeur Excel sans feuille lisible' };
    const wb = xml(wbTxt);
    const pr = tous(wb, 'workbookPr')[0], base1904 = !!pr && /^(1|true)$/.test(attr(pr, 'date1904') || '');
    const cibles = {};
    const relsTxt = await z.texte('xl/_rels/workbook.xml.rels');
    if (relsTxt) tous(xml(relsTxt), 'Relationship').forEach(r => { const t = r.getAttribute('Target') || ''; cibles[r.getAttribute('Id')] = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); });
    const ssTxt = await z.texte('xl/sharedStrings.xml');
    const chaines = ssTxt ? tous(xml(ssTxt), 'si').map(texteSi) : [];
    const genres = [];
    const stTxt = await z.texte('xl/styles.xml');
    if (stTxt) { const st = xml(stTxt), codes = {};
      tous(st, 'numFmt').forEach(f => { codes[+f.getAttribute('numFmtId')] = f.getAttribute('formatCode') || ''; });
      const xfs = tous(st, 'cellXfs')[0];
      if (xfs) enfants(xfs, 'xf').forEach(x => { const id = +(x.getAttribute('numFmtId') || 0); genres.push(genreFormat(id, codes[id])); }); }
    const tables = [], vides = [];
    const feuilles = tous(wb, 'sheet');
    for (let n = 0; n < feuilles.length; n++) {
      const f = feuilles[n], nom = f.getAttribute('name') || 'Feuille ' + (n + 1);
      let chemin = cibles[attr(f, 'id')] || 'xl/worksheets/sheet' + (n + 1) + '.xml';
      chemin = chemin.replace(/\/[^/]+\/\.\.\//g, '/');
      if (!/worksheets\//i.test(chemin) || !z.a(chemin)) continue;   /* feuille graphique ou absente */
      const doc = xml(await z.texte(chemin)), lignes = []; let rang = -1;
      tous(doc, 'row').forEach(row => {
        const r = parseInt(row.getAttribute('r'), 10); rang = r > 0 ? r - 1 : rang + 1;
        const cells = []; let col = 0;
        enfants(row, 'c').forEach(c => {
          const k = colIndex(c.getAttribute('r')); if (k >= 0) col = k;
          const t = c.getAttribute('t') || 'n', ve = enfants(c, 'v')[0], v = ve ? ve.textContent : '';
          let val = '';
          if (t === 's') val = chaines[+v] ?? '';
          else if (t === 'inlineStr') { const is = enfants(c, 'is')[0]; val = is ? texteSi(is) : ''; }
          else if (t === 'str') val = sansX(v);
          else if (t === 'b') val = v === '1' ? 'oui' : v === '0' ? 'non' : '';
          else if (t === 'e') val = '';
          else if (t === 'd') { const d = new Date(v); val = isNaN(d) ? v : deux(d.getUTCDate()) + '/' + deux(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
          else if (v !== '') { const num = Number(v); const g = genres[+(c.getAttribute('s') || 0)] || '';
            val = !Number.isFinite(num) ? v : g ? serieVersTexte(num, g, base1904) : nombreTexte(num); }
          cells[col] = val; col++;
        });
        lignes[rang] = Array.from(cells, x => x ?? '');
      });
      const t = tableDe(Array.from(lignes, x => x || []));
      if (t) tables.push({ feuille: nom, lignes: t }); else vides.push(nom);
    }
    return tables.length ? { tables, vides } : { raison: 'aucune feuille avec des contacts' + (vides.length ? ' (' + pluriel(vides.length, 'feuille vide', 'feuilles vides') + ')' : '') };
  }

  async function lireUn(x) {
    const k = classer(x.chemin); if (k.raison) return k;
    const buf = await x.f.arrayBuffer();
    if (k.type === 'xlsx') return lireXlsx(buf);
    if (k.type === 'vcf') return lireVcf(new Uint8Array(buf));
    return lireTexte(new Uint8Array(buf), k);
  }

  /* ---------- choix : champ fichiers, champ dossier, dépôt (avec sous-dossiers) ---------- */
  const cache = chemin => String(chemin).split('/').some(p => p.startsWith('.') || p === '__MACOSX');
  async function parcourir(entrees) {
    const out = []; let trop = false;
    const visite = async e => {
      if (!e || out.length >= MAX_PARCOURUS) { if (e) trop = true; return; }
      if (e.isFile) { try { const f = await new Promise((ok, ko) => e.file(ok, ko)); out.push({ f, chemin: String(e.fullPath || f.name).replace(/^\//, '') }); } catch (err) { /* illisible : sauté */ } }
      else if (e.isDirectory) {
        const lecteur = e.createReader();
        for (;;) { let lot; try { lot = await new Promise((ok, ko) => lecteur.readEntries(ok, ko)); } catch (err) { break; }
          if (!lot.length) break;
          for (const x of lot) { await visite(x); if (out.length >= MAX_PARCOURUS) { trop = true; return; } } }
      }
    };
    for (const e of entrees) await visite(e);
    return { liste: out, trop };
  }
  /* Les entrées doivent être prises pendant l'événement « drop » : après un await, le navigateur les vide. */
  function depuisDepot(dt) {
    const items = [...(dt.items || [])].filter(it => it.kind === 'file');
    const entrees = items.map(it => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null));
    const fichiers = [...(dt.files || [])];
    if (entrees.length && entrees.every(Boolean)) return parcourir(entrees);
    return Promise.resolve({ liste: fichiers.map(f => ({ f, chemin: f.name })), trop: false });
  }

  /* ================= lot : lecture, regroupement, analyse ================= */
  let LOT = null, jeton = 0;
  async function preparer(liste, trop) {
    if (refusLecture()) return;
    const t = ++jeton;
    liste = liste.filter(x => !cache(x.chemin)).sort((a, b) => (a.chemin < b.chemin ? -1 : a.chemin > b.chemin ? 1 : 0));
    const ignores = [], aLire = [];
    if (trop) ignores.push({ chemin: '…', raison: 'dossier très grand : seuls les ' + MAX_PARCOURUS + ' premiers fichiers ont été regardés' });
    liste.forEach(x => { const k = classer(x.chemin);
      if (k.raison) ignores.push({ chemin: x.chemin, raison: k.raison });
      else if (!x.f.size) ignores.push({ chemin: x.chemin, raison: 'fichier vide' });
      else if (x.f.size > MAX_OCTETS) ignores.push({ chemin: x.chemin, raison: 'trop lourd (' + enMo(x.f.size) + ', ' + enMo(MAX_OCTETS) + ' au maximum)' });
      else aLire.push(x); });
    if (!liste.length) return ecranRefus('Aucun fichier trouvé.');
    if (aLire.length > MAX_FICHIERS) return ecranRefus(aLire.length + ' fichiers à lire : ' + MAX_FICHIERS + ' au maximum par import. Importe-les en plusieurs fois (par exemple dossier par dossier).');
    const poids = aLire.reduce((s, x) => s + x.f.size, 0);
    if (poids > MAX_LOT_OCTETS) return ecranRefus('Lot trop lourd (' + enMo(poids) + ') : ' + enMo(MAX_LOT_OCTETS) + ' au maximum par import. Importe-le en plusieurs fois.');
    const tables = [], lus = [];
    for (let n = 0; n < aLire.length; n++) {
      const x = aLire[n];
      ecranAttente('Lecture du fichier ' + (n + 1) + ' sur ' + aLire.length + ' : ' + x.chemin);
      let r; try { r = await lireUn(x); } catch (e) { r = { raison: 'illisible (' + (e && e.message || 'erreur') + ')' }; }
      if (t !== jeton) return;   /* fenêtre fermée ou autre choix entre-temps */
      if (r.raison) { ignores.push({ chemin: x.chemin, raison: r.raison }); continue; }
      lus.push(x.chemin);
      r.tables.forEach(tb => tables.push({ chemin: x.chemin, fichier: nomSeul(x.chemin), feuille: tb.feuille || '', lignes: tb.lignes }));
      (r.vides || []).forEach(v => ignores.push({ chemin: x.chemin + ' · ' + v, raison: 'feuille vide', info: true }));
    }
    const lignes = tables.reduce((s, tb) => s + tb.lignes.length - 1, 0);
    if (lignes > MAX_LIGNES) return ecranRefus(lignes.toLocaleString('fr-FR') + ' lignes dans ce lot : ' + MAX_LIGNES.toLocaleString('fr-FR') + ' au maximum par import. Sépare les fichiers en plusieurs imports.');
    LOT = { tables, ignores, lus, lignes, groupes: grouper(tables) };
    ecranCorrespondance();
  }
  /* Fichiers aux mêmes en-têtes (accents, casse et espaces ignorés) = un seul groupe, une seule correspondance. */
  function grouper(tables) {
    const parCle = new Map(), groupes = [];
    tables.forEach(tb => {
      const ent = tb.lignes[0].map(sansAcc); while (ent.length && !ent[ent.length - 1]) ent.pop();
      const cle = ent.join('\u0001');
      let g = parCle.get(cle); if (!g) { g = { tables: [] }; parCle.set(cle, g); groupes.push(g); }
      g.tables.push(tb);
    });
    groupes.forEach(g => { g.carte = deviner(g.tables[0].lignes); g.entetes = g.tables[0].lignes[0].map(x => String(x || '').trim()); });
    return groupes;
  }
  /* Correspondance devinée par l'import CSV d'app.js (noms usuels FR et EN). En plus : un fichier
     « Nom ; Prénom » sans colonne « Nom de famille » met le nom de famille dans « Nom » (usage français). */
  function deviner(lignes) {
    let carte = { i: {}, persoCols: [] };
    importer(lignes, (l, i, persoCols) => { carte = { i: { ...i }, persoCols: persoCols.slice() }; });
    const i = carte.i;
    Object.keys(i).forEach(k => { if (!(i[k] >= 0)) delete i[k]; });
    if (i.prenom >= 0 && i.nom >= 0 && !(i.famille >= 0) && /^(nom|last ?name|surname)$/.test(sansAcc(lignes[0][i.nom]))) { i.famille = i.nom; delete i.nom; }
    return carte;
  }
  function analyser() {
    const r = { nouveaux: [], doublons: 0, seuls: 0, desins: 0, vides: 0, groupesSans: 0 };
    let idxLot;
    LOT.groupes.forEach(g => {
      const { i, persoCols } = g.carte;
      if (!Object.keys(i).length && !persoCols.length) { r.groupesSans++; return; }
      g.tables.forEach(tb => {
        const source = ('Import : ' + tb.fichier.replace(/[<>\u0000-\u001f]/g, '')).slice(0, 60);
        /* index partagé par tout le lot : un doublon entre deux fichiers est vu */
        const b = importerLignes(tb.lignes, i, persoCols, { analyse: true, source, existants: idxLot });
        idxLot = b.existants;
        /* même fichier seul face au CRM : la différence donne les doublons entre fichiers du lot */
        const a = importerLignes(tb.lignes, i, persoCols, { analyse: true });
        r.nouveaux.push(...b.nouveaux); r.doublons += b.doublons; r.desins += b.desins; r.vides += b.vides; r.seuls += a.doublons;
      });
    });
    r.entre = Math.max(0, r.doublons - r.seuls);
    return r;
  }

  /* ================= écrans ================= */
  const voile = () => q('#voile'), modale = () => q('#modale');
  const ouvert = () => voile() && !voile().hidden && modale().querySelector('.if');
  const montrer = html => { modale().innerHTML = '<div class="if">' + html + '</div>'; voile().hidden = false; };
  const refusLecture = () => { if (!lectureSeule()) return false; toast('Rôle lecture seule : import désactivé'); return true; };
  function ecranChoix(msg) {
    if (refusLecture()) return;
    jeton++; LOT = null;
    const dossier = 'webkitdirectory' in document.createElement('input');
    montrer(`<h2>Importer des fichiers ou un dossier</h2>
      <p class="if-aide">CSV, TXT, Excel (.xlsx, toutes les feuilles) et cartes de visite (.vcf). Les autres fichiers sont ignorés et listés. Jusqu’à ${MAX_FICHIERS} fichiers et ${MAX_LIGNES.toLocaleString('fr-FR')} lignes par import.</p>
      ${msg ? `<p class="if-refus" role="alert">${esc(msg)}</p>` : ''}
      <div class="if-zone" data-if-zone tabindex="0" role="button" aria-label="Déposer des fichiers ou un dossier, ou appuyer pour choisir des fichiers">
        <b>Dépose ici tes fichiers ou un dossier</b><small>les sous-dossiers sont lus aussi</small></div>
      <div class="actions if-choix">
        <label class="btn btn--lime" tabindex="0" data-if-label>Choisir des fichiers<input type="file" multiple data-if-fichiers hidden></label>
        ${dossier ? '<label class="btn" tabindex="0" data-if-label>Choisir un dossier<input type="file" webkitdirectory multiple data-if-dossier hidden></label>' : ''}
      </div>
      <div class="actions"><button class="btn" data-fermer>Annuler</button></div>`);
  }
  function ecranAttente(msg) { montrer(`<h2>Importer des fichiers</h2><p class="if-aide" role="status" data-if-attente>${esc(msg)}</p>`); }
  function ecranRefus(msg) { LOT = null; ecranChoix(msg); }

  function exemple(g, j) {
    for (const tb of g.tables) { const r = tb.lignes.slice(1).find(r => String(r[j] || '').trim()); if (r) return String(r[j]).trim().slice(0, 40); }
    return '—';
  }
  function cibleDe(g, j) {
    const k = Object.keys(g.carte.i).find(x => g.carte.i[x] === j); if (k) return k;
    const p = g.carte.persoCols.find(x => x.k === j); return p ? 'perso:' + p.f.cle : '';
  }
  function ecranCorrespondance() {
    const L = LOT, opts = [['', '— ne pas importer —'], ...CHAMPS_IMPORT, ...champsPerso().map(f => ['perso:' + f.cle, f.nom + ' (champ ajouté)'])];
    const ign = L.ignores.filter(x => !x.info), infos = L.ignores.filter(x => x.info);
    if (!L.groupes.length) return ecranChoix('Aucun fichier lisible' + (ign.length ? ' : ' + ign.map(x => nomSeul(x.chemin) + ' (' + x.raison + ')').slice(0, 5).join(' · ') : '.'));
    const ouvrir = L.groupes.length <= 3;
    const groupes = L.groupes.map((g, n) => {
      const noms = g.tables.map(tb => tb.chemin + (tb.feuille ? ' · ' + tb.feuille : ''));
      const nl = g.tables.reduce((s, tb) => s + tb.lignes.length - 1, 0);
      const reconnues = g.entetes.filter((x, j) => cibleDe(g, j)).length;
      return `<details class="if-groupe" ${ouvrir ? 'open' : ''} data-if-groupe="${n}"><summary><b>${L.groupes.length > 1 ? 'Groupe ' + (n + 1) + ' · ' : ''}${(() => { const nf = g.tables.filter(tb => tb.feuille).length, n = g.tables.length; return !nf ? pluriel(n, 'fichier') : nf === n ? pluriel(n, 'feuille') : n + ' fichiers ou feuilles'; })()} · ${pluriel(nl, 'ligne')}</b>
        <small>${esc(noms.slice(0, 4).join(', '))}${noms.length > 4 ? ' et ' + (noms.length - 4) + ' autres' : ''} · ${reconnues} colonne${reconnues > 1 ? 's' : ''} sur ${g.entetes.length} reconnue${reconnues > 1 ? 's' : ''}</small></summary>
        <div class="liste">${g.entetes.map((h, j) => `<div class="ligne imp-ligne"><div class="ligne__t" style="flex:1;min-width:0"><b title="${esc(h)}">${esc(h) || 'Colonne ' + (j + 1)}</b><small>${esc(exemple(g, j))}</small></div>
          <select class="champ" data-if-col="${n}:${j}" aria-label="Correspondance de la colonne ${esc(h) || (j + 1)}">${opts.map(([k, lib]) => `<option value="${esc(k)}" ${cibleDe(g, j) === k ? 'selected' : ''}>${esc(lib)}</option>`).join('')}</select></div>`).join('')}</div></details>`;
    }).join('');
    montrer(`<h2>Importer ${pluriel(L.lus.length, 'fichier')}</h2>
      <p class="if-chiffres"><span><b data-if-chiffre="lus">${L.lus.length}</b> lu${L.lus.length > 1 ? 's' : ''}</span><span><b data-if-chiffre="ignores">${ign.length}</b> ignoré${ign.length > 1 ? 's' : ''}</span><span><b data-if-chiffre="lignes">${L.lignes.toLocaleString('fr-FR')}</b> ligne${L.lignes > 1 ? 's' : ''}</span></p>
      ${ign.length || infos.length ? `<details class="if-ignores"><summary>${ign.length ? pluriel(ign.length, 'fichier ignoré', 'fichiers ignorés') : 'Détails'}${infos.length ? ' · ' + pluriel(infos.length, 'feuille vide', 'feuilles vides') : ''}</summary>
        <ul>${[...ign, ...infos].map(x => `<li data-if-ignore><b>${esc(x.chemin)}</b> : ${esc(x.raison)}</li>`).join('')}</ul></details>` : ''}
      <p class="if-aide">${L.groupes.length > 1 ? 'Les fichiers qui ont les mêmes colonnes sont regroupés : une correspondance par groupe.' : 'Vérifie où va chaque colonne.'} Les doublons et les désinscrits sont écartés.</p>
      ${groupes}
      <div class="if-recap" data-if-recap aria-live="polite"></div>
      <div class="actions"><button class="btn" data-if-retour>Autres fichiers</button><button class="btn" data-fermer>Annuler</button><button class="btn btn--lime" data-if-ok>Importer</button></div>`);
    majRecap();
  }
  function lireCarte(n) {
    const i = {}, persoCols = [];
    document.querySelectorAll('#modale [data-if-col^="' + n + ':"]').forEach(sel => { const j = +sel.dataset.ifCol.split(':')[1], v = sel.value; if (!v) return;
      if (v.startsWith('perso:')) { const f = champsPerso().find(x => x.cle === v.slice(6)); if (f && !persoCols.some(x => x.f.cle === f.cle)) persoCols.push({ f, k: j }); }
      else if (!(i[v] >= 0)) i[v] = j; });
    return { i, persoCols };
  }
  function majRecap() {
    if (!LOT || !ouvert()) return;
    LOT.groupes.forEach((g, n) => { if (q('#modale [data-if-col^="' + n + ':"]')) g.carte = lireCarte(n); });
    const r = analyser(); LOT.analyse = r;
    const el = q('[data-if-recap]'), ok = q('[data-if-ok]'); if (!el) return;
    el.innerHTML = `<h3>Avant d’importer</h3><ul>
      <li><b data-if-chiffre="nouveaux">${r.nouveaux.length}</b> nouveau${r.nouveaux.length > 1 ? 'x' : ''} contact${r.nouveaux.length > 1 ? 's' : ''}</li>
      <li><b data-if-chiffre="doublons">${r.doublons}</b> doublon${r.doublons > 1 ? 's' : ''} ignoré${r.doublons > 1 ? 's' : ''}${r.doublons ? ` <small>(dont <span data-if-chiffre="entre">${r.entre}</span> entre fichiers de ce lot)</small>` : ''}</li>
      <li><b data-if-chiffre="desinscrits">${r.desins}</b> désinscrit${r.desins > 1 ? 's' : ''} écarté${r.desins > 1 ? 's' : ''}</li>
      ${r.vides ? `<li><b data-if-chiffre="vides">${r.vides}</b> ligne${r.vides > 1 ? 's' : ''} sans nom ni coordonnée ignorée${r.vides > 1 ? 's' : ''}</li>` : ''}
      ${r.groupesSans ? `<li class="if-alerte">${pluriel(r.groupesSans, 'groupe')} sans aucune colonne choisie : non importé${r.groupesSans > 1 ? 's' : ''}</li>` : ''}</ul>`;
    if (ok) { ok.disabled = !r.nouveaux.length; ok.textContent = r.nouveaux.length ? 'Importer ' + pluriel(r.nouveaux.length, 'contact') : 'Rien à importer'; }
  }

  /* ================= import et annulation ================= */
  let ANNUL = null;
  function valider() {
    if (refusLecture() || !LOT) return;
    majRecap();
    const r = LOT.analyse; if (!r || !r.nouveaux.length) { toast('Rien à importer'); return; }
    finirAnnulation();
    const L = LOT, ids = r.nouveaux.map(c => c.id), desAjoutes = [];
    LOT = null; voile().hidden = true;
    r.nouveaux.forEach(c => { D.contacts.push(c);
      if (c.desinscrit) { const dej = idxDesinscrits(); clesContact(c).forEach(k => { if (!correspond(dej, [k])) { D.desinscrits.push(k); desAjoutes.push(k); } }); }
      if (ETAPES_CLIENT.includes(c.etape)) automatismes(c);
      CRM.emit('contact-cree', { c, origine: 'import' }); });
    const noms = L.lus.map(nomSeul);
    journal(null, 'import', 'Import par lot : ' + pluriel(ids.length, 'contact') + ' depuis ' + pluriel(noms.length, 'fichier') + ' (' + noms.slice(0, 5).join(', ') + (noms.length > 5 ? ' et ' + (noms.length - 5) + ' autres' : '') + ')'
      + (r.doublons ? ' · ' + pluriel(r.doublons, 'doublon') + ' ignoré' + (r.doublons > 1 ? 's' : '') : '') + (r.desins ? ' · ' + pluriel(r.desins, 'désinscrit') + ' écarté' + (r.desins > 1 ? 's' : '') : ''), false, { lot: ids.length });
    const evt = D.evenements[D.evenements.length - 1].id;
    sauver(); route();
    proposerAnnulation({ ids, evt, desAjoutes, n: ids.length });
  }
  function barre() {
    let b = q('#if-annuler');
    if (!b) { b = document.createElement('div'); b.id = 'if-annuler'; b.className = 'toast if-annuler'; b.setAttribute('role', 'status'); b.hidden = true; document.body.appendChild(b); }
    return b;
  }
  function proposerAnnulation(A) {
    ANNUL = A; A.reste = DELAI_ANNULER;
    const b = barre();
    const peindre = () => { b.innerHTML = esc(pluriel(A.n, 'contact importé', 'contacts importés')) + ' <button class="toast__btn" data-if-annuler>Annuler cet import (' + A.reste + ' s)</button>'; };
    peindre(); b.hidden = false;
    A.minuteur = setInterval(() => { A.reste--; if (A.reste <= 0) finirAnnulation(); else peindre(); }, 1000);
  }
  function finirAnnulation() { if (!ANNUL) return; clearInterval(ANNUL.minuteur); ANNUL = null; const b = q('#if-annuler'); if (b) { b.hidden = true; b.innerHTML = ''; } }
  function annulerImport() {
    const A = ANNUL; if (!A) return; finirAnnulation();
    if (lectureSeule()) { toast('Rôle lecture seule : modification désactivée'); return; }
    const ids = new Set(A.ids), des = new Set(A.desAjoutes);
    D.contacts = D.contacts.filter(c => !ids.has(c.id));
    D.taches = D.taches.filter(x => !ids.has(x.contact));
    D.evenements = D.evenements.filter(x => !ids.has(x.contact) && x.id !== A.evt);
    if (Array.isArray(D.appels)) D.appels = D.appels.filter(x => !ids.has(x.contact));
    D.desinscrits = D.desinscrits.filter(k => !des.has(k));
    if (typeof FC !== 'undefined' && FC.sel) A.ids.forEach(id => FC.sel.delete(id));
    sauver(); route(); toast('Import annulé : ' + pluriel(A.n, 'contact retiré', 'contacts retirés'));
  }

  /* ================= branchements ================= */
  function bouton() {
    const act = q('#vue .tete .actions'); if (!act || act.querySelector('[data-if-ouvrir]')) return;
    const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.dataset.ifOuvrir = ''; b.textContent = 'Importer des fichiers ou un dossier';
    if (lectureSeule()) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.classList.add('eq-ro'); b.title = 'Rôle lecture seule : modification désactivée'; }
    const csv = act.querySelector('[data-import]'); act.insertBefore(b, csv ? csv.closest('label') || csv : act.firstChild);
  }
  CRM.on('rendu', x => { if (x && x.vue === 'contacts') bouton(); });
  if (D && /^#\/?contacts/.test(location.hash)) bouton();

  const choisir = liste => { if (refusLecture()) return; preparer(liste.liste, liste.trop); };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-if-ouvrir],[data-if-ok],[data-if-retour],[data-if-annuler],[data-if-zone]');
    if (!t) return;
    if (t.dataset.ifOuvrir !== undefined) ecranChoix();
    else if (t.dataset.ifOk !== undefined) valider();
    else if (t.dataset.ifRetour !== undefined) ecranChoix();
    else if (t.dataset.ifAnnuler !== undefined) annulerImport();
    else if (t.dataset.ifZone !== undefined) { const i = q('#modale [data-if-fichiers]'); if (i) i.click(); }
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#modale [data-if-zone], #modale [data-if-label]')) {
      e.preventDefault(); const i = e.target.matches('[data-if-zone]') ? q('#modale [data-if-fichiers]') : e.target.querySelector('input'); if (i) i.click(); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-if-fichiers],[data-if-dossier]')) { const l = [...(t.files || [])].map(f => ({ f, chemin: f.webkitRelativePath || f.name })); t.value = ''; if (l.length) choisir({ liste: l, trop: false }); }
    else if (t.matches('#modale [data-if-col]')) majRecap();
  });
  const surZone = e => e.target && e.target.closest && e.target.closest('#modale [data-if-zone]');
  document.addEventListener('dragover', e => { const z = surZone(e); if (!z) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; z.classList.add('if-zone--survol'); });
  document.addEventListener('dragleave', e => { const z = surZone(e); if (z) z.classList.remove('if-zone--survol'); });
  document.addEventListener('drop', e => { const z = surZone(e); if (!z) return; e.preventDefault(); z.classList.remove('if-zone--survol');
    if (refusLecture()) return; depuisDepot(e.dataTransfer).then(choisir); });
  /* Fenêtre fermée (Annuler, Échap, clic à côté) : une lecture en cours est abandonnée. */
  new MutationObserver(() => { if (voile() && voile().hidden) jeton++; }).observe(q('#voile') || document.body, { attributes: true, attributeFilter: ['hidden'] });

  window.ImportFichiers = { ouvrir: ecranChoix, preparer, parcourir, depuisDepot, lireXlsx, lireVcf: u => lireVcf(u), classer,
    limites: { MAX_FICHIERS, MAX_LIGNES, MAX_OCTETS, MAX_LOT_OCTETS, DELAI_ANNULER } };
})();
