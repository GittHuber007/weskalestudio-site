/* CRM Weskale · calcul des créneaux de réservation.
   Module ES pur, sans dépendance : le même fichier sert à la page publique (navigateur),
   à l'Edge Function crm-public (Deno) et aux tests (Node).
   Toutes les heures d'ouverture sont exprimées dans le fuseau de l'entreprise (ex. Africa/Casablanca),
   tous les instants échangés sont des millisecondes UTC. */

export const FUSEAUX = ['Africa/Casablanca', 'Europe/Paris', 'Europe/London', 'Asia/Dubai'];
export const MINUTE = 6e4;
export const JOUR_MS = 864e5;

const formats = new Map();
function formatPour(fuseau) {
  let f = formats.get(fuseau);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
    formats.set(fuseau, f);
  }
  return f;
}
const p2 = n => String(n).padStart(2, '0');

export function fuseauValide(fuseau) {
  if (typeof fuseau !== 'string' || !/^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(fuseau)) return false;
  try { formatPour(fuseau).format(0); return true; } catch (e) { return false; }
}

/* Corrections légales plus récentes que la base de fuseaux de certains moteurs.
   Maroc : retour définitif à GMT (UTC+0) le dimanche 20/09/2026 à 02:00 (décret n° 2.26.530 du 25/06/2026).
   Node 22 (tzdata 2024b) applique encore UTC+1 ; Chromium 156 applique UTC+0. Sans cette correction, la page,
   l'Edge Function et le CRM pourraient afficher le même rendez-vous à une heure d'écart. À retirer quand tous les moteurs sont à jour. */
const CORRECTIFS = { 'Africa/Casablanca': { depuis: Date.UTC(2026, 8, 20, 1, 0), minutes: 0 }, 'Africa/El_Aaiun': { depuis: Date.UTC(2026, 8, 20, 1, 0), minutes: 0 } };

/* Décalage brut donné par le moteur (Intl), en minutes. */
function decalageMoteur(fuseau, t) {
  const o = {};
  formatPour(fuseau).formatToParts(new Date(t)).forEach(x => { o[x.type] = x.value; });
  return Math.round((Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute) - Math.floor(t / MINUTE) * MINUTE) / MINUTE);
}

/* Décalage du fuseau à l'instant t, en minutes (Paris : +60 ou +120 ; Casablanca : 0 depuis le 20/09/2026). */
export function decalage(fuseau, t) {
  const c = CORRECTIFS[fuseau];
  return c && t >= c.depuis ? c.minutes : decalageMoteur(fuseau, t);
}

/* Heure murale (ce qu'affiche une horloge dans le fuseau) à l'instant UTC t. */
export function utcEnMur(fuseau, t) {
  const x = new Date(Math.floor(t / MINUTE) * MINUTE + decalage(fuseau, t) * MINUTE);
  const y = x.getUTCFullYear(), m = x.getUTCMonth() + 1, d = x.getUTCDate(), h = x.getUTCHours(), mi = x.getUTCMinutes();
  return { y, m, d, h, mi, jour: x.getUTCDay(), date: y + '-' + p2(m) + '-' + p2(d), heure: p2(h) + ':' + p2(mi), iso: y + '-' + p2(m) + '-' + p2(d) + 'T' + p2(h) + ':' + p2(mi) };
}

/* Libellé du décalage, ex. « UTC+1 », « UTC+5:30 ». */
export function libelleDecalage(fuseau, t) {
  const o = decalage(fuseau, t), a = Math.abs(o);
  return 'UTC' + (o < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + p2(a % 60) : '');
}

/* Heure murale → instant UTC. Renvoie null si cette heure n'existe pas ce jour-là (passage à l'heure d'été). */
export function murEnUtc(fuseau, y, m, d, h, mi) {
  const brut = Date.UTC(y, m - 1, d, h, mi);
  let t = brut - decalage(fuseau, brut) * MINUTE;
  const t2 = brut - decalage(fuseau, t) * MINUTE;
  if (t2 !== t) t = t2;
  const w = utcEnMur(fuseau, t);
  return (w.y === y && w.m === m && w.d === d && w.h === h && w.mi === mi) ? t : null;
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$|^24:00$/;
const enMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const borne = (v, min, max, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
/* Un jour fermé doit être une date qui existe : « 2026-13-45 » et « 2026-02-30 » sont écartés.
   Date.parse est testé AVANT toISOString, qui lance une exception sur une date impossible. */
const jourSur = f => /^\d{4}-\d{2}-\d{2}$/.test(f) && Number.isFinite(Date.parse(f + 'T00:00:00Z')) && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;

/* Réglages de disponibilité nettoyés. Toute valeur inconnue ou hors bornes est remplacée ou ignorée.
   Forme : { actif, fuseau, duree, pas, delaiMin, horizon, tampon, jours: { '1': [['09:00','12:30'], …], … }, fermes: ['AAAA-MM-JJ'], lieu, titre } */
export function normaliserDispo(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const duree = borne(x.duree, 10, 240, 30);
  const jours = {};
  for (let j = 0; j <= 6; j++) {
    const plages = Array.isArray(x.jours && x.jours[j]) ? x.jours[j] : [];
    jours[j] = plages.filter(p => Array.isArray(p) && p.length === 2 && HHMM.test(p[0]) && HHMM.test(p[1]) && enMin(p[1]) > enMin(p[0]))
      .slice(0, 4).map(p => [p[0], p[1]]).sort((a, b) => enMin(a[0]) - enMin(b[0]));
  }
  return {
    actif: x.actif === true,
    fuseau: fuseauValide(x.fuseau) ? x.fuseau : 'Africa/Casablanca',
    duree,
    pas: borne(x.pas, 5, 240, duree),
    delaiMin: borne(x.delaiMin, 0, 10080, 120),
    horizon: borne(x.horizon, 1, 60, 21),
    tampon: borne(x.tampon, 0, 120, 0),
    jours,
    fermes: Array.isArray(x.fermes) ? [...new Set(x.fermes.filter(f => typeof f === 'string' && jourSur(f)))].slice(0, 400) : [],
    lieu: typeof x.lieu === 'string' ? x.lieu.slice(0, 60) : '',
    titre: typeof x.titre === 'string' ? x.titre.slice(0, 80) : ''
  };
}

/* Jour suivant d'une date murale (sans passer par un fuseau). */
function lendemain(y, m, d) { const t = new Date(Date.UTC(y, m - 1, d + 1)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }

/* Créneaux libres (débuts en ms UTC), triés.
   occupes : [{ debut, fin }] en ms UTC (rendez-vous existants et réservations en attente). */
export function genererCreneaux(dispoBrute, { maintenant = Date.now(), occupes = [] } = {}) {
  const dispo = normaliserDispo(dispoBrute);
  if (!dispo || !dispo.actif) return [];
  const { fuseau, duree, pas, tampon } = dispo;
  const premier = maintenant + dispo.delaiMin * MINUTE;
  const occ = occupes.filter(o => o && Number.isFinite(o.debut) && Number.isFinite(o.fin) && o.fin > o.debut);
  const fermes = new Set(dispo.fermes), out = [];
  let { y, m, d } = utcEnMur(fuseau, maintenant);
  for (let i = 0; i <= dispo.horizon; i++) {
    const date = y + '-' + p2(m) + '-' + p2(d);
    const jour = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (!fermes.has(date) && dispo.jours[jour].length) {
      /* Décalage constant sur la journée (cas courant) : un seul calcul. Jour de changement d'heure : calcul créneau par créneau. */
      const brut0 = Date.UTC(y, m - 1, d), off0 = decalage(fuseau, brut0 - 14 * 36e5), off1 = decalage(fuseau, brut0 + 38 * 36e5);
      const vers = off0 === off1 ? (h, mi) => Date.UTC(y, m - 1, d, h, mi) - off0 * MINUTE : (h, mi) => murEnUtc(fuseau, y, m, d, h, mi);
      const occJour = occ.filter(o => o.fin > brut0 - 2 * JOUR_MS && o.debut < brut0 + 3 * JOUR_MS);
      for (const [a, b] of dispo.jours[jour]) {
        for (let s = enMin(a); s + duree <= enMin(b); s += pas) {
          const t = vers(Math.floor(s / 60), s % 60);
          if (t === null || t < premier) continue;
          const f = t + duree * MINUTE;
          if (occJour.some(o => t < o.fin + tampon * MINUTE && f > o.debut - tampon * MINUTE)) continue;
          out.push(t);
        }
      }
    }
    [y, m, d] = lendemain(y, m, d);
  }
  return [...new Set(out)].sort((p, q) => p - q);
}

/* Un créneau demandé est-il bien proposé (même grille, libre, dans les délais) ? */
export function creneauValide(dispo, debut, contexte) {
  return Number.isFinite(debut) && genererCreneaux(dispo, contexte).includes(debut);
}
