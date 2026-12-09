/* CRM Weskale · outils communs des pages publiques (réservation, formulaire).
   Aucune donnée n'est insérée en HTML : tout passe par textContent. */

/* Adresse de l'Edge Function. En local (tests), ?api=/chemin peut la remplacer, mais seulement par un chemin du même site. */
const API_PROD = 'https://qlwubgdhimtvtelkxgzc.supabase.co/functions/v1/crm-public';
export function adresseApi() {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /^\/[\w\-/]{1,80}$/.test(q)) return location.origin + q;
  return API_PROD;
}
export function slugDeLaPage() {
  const s = new URLSearchParams(location.search).get('l') || '';
  return /^[A-Za-z0-9_-]{20,64}$/.test(s) ? s : '';
}
export function langueDeLaPage() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'fr' || q === 'en') return q;
  return /^fr\b/i.test(navigator.language || '') ? 'fr' : (/^en\b/i.test(navigator.language || '') ? 'en' : 'fr');
}

/* Création d'élément : h('p', { class: 'x', 'aria-live': 'polite' }, 'texte', autreElement). Jamais d'innerHTML. */
export function h(tag, attrs, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of enfants.flat()) if (c != null && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}

export async function appel(methode, corps, slug) {
  const url = adresseApi() + (methode === 'GET' ? '?lien=' + encodeURIComponent(slug) : '');
  const ctrl = new AbortController(), minuterie = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { method: methode, headers: methode === 'POST' ? { 'Content-Type': 'application/json' } : {}, body: methode === 'POST' ? JSON.stringify(corps) : undefined, signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    let j = null; try { j = await r.json(); } catch (e) {}
    return { statut: r.status, j: j || { ok: false, erreur: 'erreur' } };
  } catch (e) {
    return { statut: 0, j: { ok: false, erreur: 'reseau' } };
  } finally { clearTimeout(minuterie); }
}

/* Contrôles côté navigateur (le serveur refait tous les contrôles). */
export function verifierChamps(v, avecMessageObligatoire) {
  if (!v.nom || v.nom.trim().length < 2) return 'nom';
  const tel = (v.telephone || '').trim(), mail = (v.email || '').trim();
  if (tel && (!/^\+?[\d\s().-]{6,30}$/.test(tel) || tel.replace(/\D/g, '').length < 8)) return 'telephone';
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return 'email';
  if (!tel && !mail) return 'telephone';
  if (avecMessageObligatoire && !(v.message || '').trim()) return 'message';
  if (!v.accord) return 'consentement';
  return '';
}

export const fuseauVisiteur = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };

/* Hauteur envoyée au site parent quand la page est intégrée dans une iframe (aucune donnée, juste la hauteur). */
export function suivreHauteur() {
  if (window.parent === window) return;
  document.body.classList.add('integre');
  let der = 0;
  const envoyer = () => { const ht = Math.ceil(document.documentElement.scrollHeight); if (ht !== der) { der = ht; window.parent.postMessage({ type: 'weskale-crm-hauteur', hauteur: ht }, '*'); } };
  new ResizeObserver(envoyer).observe(document.body); envoyer();
}
