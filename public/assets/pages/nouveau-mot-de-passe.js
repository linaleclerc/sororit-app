import { api, afficherMessage, pendant } from '../commun.js';

// Le jeton arrive dans ?jeton= (anciens e-mails : après le #). On le garde pour la durée
// de l'onglet (un rechargement ne le perd plus), puis on l'enlève de l'adresse affichée.
const CLE = 'sororit-jeton-reinit';
const depuisAdresse = new URLSearchParams(location.search).get('jeton') || location.hash.slice(1);
if (depuisAdresse) sessionStorage.setItem(CLE, depuisAdresse);
const jeton = depuisAdresse || sessionStorage.getItem(CLE) || '';
history.replaceState(null, '', location.pathname);

const form = document.getElementById('formulaire');
const message = document.getElementById('message');
const refaire = document.getElementById('refaire');

function lienInvalide(texte) {
  afficherMessage(message, texte);
  refaire.hidden = false;
}

if (!jeton) lienInvalide('Ce lien est incomplet. Ouvre le bouton du dernier e-mail reçu, ou refais une demande.');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await pendant(form.querySelector('button'), () =>
      api('/api/auth/reinitialiser', { json: { jeton, motDePasse: form.motDePasse.value } })
    );
    sessionStorage.removeItem(CLE);
    location.href = '/connexion.html?reinitialise=1';
  } catch (err) {
    if (/plus valable/.test(err.message)) { sessionStorage.removeItem(CLE); lienInvalide(err.message); }
    else afficherMessage(message, err.message);
  }
});
