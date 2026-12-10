/* CRM Weskale · page publique « Ne plus recevoir de messages ».
   Le jeton arrive dans le fragment (#…) : il n'est jamais envoyé dans l'adresse demandée au serveur web,
   ni dans les journaux. Il ne contient aucune donnée personnelle (identifiant d'envoi + date, signés).
   Rien ne se passe sans le clic de la personne : un antivirus ou un aperçu de lien qui ouvre la page
   ne désinscrit personne. Aucune donnée n'est insérée en HTML : tout passe par textContent (h()). */
import { adresseApi, langueDeLaPage, h } from './outils.js';

const T = {
  fr: { titre: 'Ne plus recevoir de messages', texte: 'Confirmez pour que votre adresse soit retirée de la liste d’envoi de cet expéditeur.',
    bouton: 'Confirmer', enCours: 'Un instant…', ok: 'C’est fait. Votre adresse est retirée de la liste d’envoi de cet expéditeur.',
    invalide: 'Ce lien n’est pas valable. Vous pouvez aussi répondre au message reçu pour demander à ne plus être contacté.', expire: 'Ce lien a expiré. Vous pouvez aussi répondre au message reçu pour demander à ne plus être contacté.',
    erreur: 'Le service ne répond pas pour l’instant. Réessayez dans quelques minutes, ou répondez au message reçu pour demander à ne plus être contacté.' },
  en: { titre: 'Stop receiving messages', texte: 'Confirm to remove your address from this sender’s mailing list.',
    bouton: 'Confirm', enCours: 'One moment…', ok: 'Done. Your address has been removed from this sender’s mailing list.',
    invalide: 'This link is not valid. You can also reply to the message you received and ask not to be contacted again.', expire: 'This link has expired. You can also reply to the message you received and ask not to be contacted again.',
    erreur: 'The service is not responding right now. Try again in a few minutes, or reply to the message you received and ask not to be contacted again.' }
};
const lang = langueDeLaPage();
const t = T[lang] || T.fr;
document.documentElement.lang = lang;
const page = document.getElementById('page');
const jeton = decodeURIComponent(location.hash.slice(1));
const valide = /^[A-Za-z0-9_-]{27}\.[A-Za-z0-9_-]{22}$/.test(jeton);
/* Le jeton est retiré de la barre d'adresse : il ne reste pas dans l'historique partagé. */
try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}

const message = h('p', { class: 'sous', role: 'status' }, valide ? t.texte : t.invalide);
const bouton = h('button', { class: 'btn', type: 'button' }, t.bouton);
page.append(h('h1', {}, t.titre), message);
if (valide) {
  page.append(h('div', { class: 'bloc' }, bouton));
  bouton.addEventListener('click', async () => {
    bouton.disabled = true; bouton.textContent = t.enCours;
    let statut = 0, j = null;
    const ctrl = new AbortController(), minuterie = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch(adresseApi(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ desinscription: jeton }), signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      statut = r.status; try { j = await r.json(); } catch (e) {}
    } catch (e) { statut = 0; } finally { clearTimeout(minuterie); }
    const ok = statut === 200 && j && j.ok === true;
    message.textContent = ok ? t.ok : statut === 410 ? t.expire : (statut === 400 || statut === 404) ? t.invalide : t.erreur;
    if (ok || statut === 400 || statut === 404 || statut === 410) bouton.parentElement.remove();
    else { bouton.disabled = false; bouton.textContent = t.bouton; }
  });
}
