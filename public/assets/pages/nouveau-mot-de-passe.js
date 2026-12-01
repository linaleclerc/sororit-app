import { api, afficherMessage, pendant } from '../commun.js';

// Le jeton est dans le # de l'adresse : il n'est jamais envoyé au serveur dans les journaux.
const jeton = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
const form = document.getElementById('formulaire');
const message = document.getElementById('message');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await pendant(form.querySelector('button'), () =>
      api('/api/auth/reinitialiser', { json: { jeton, motDePasse: form.motDePasse.value } })
    );
    location.href = '/connexion.html?reinitialise=1';
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
