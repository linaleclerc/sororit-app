import { api, afficherMessage, pendant, pageSelonStatut } from '../commun.js';

const form = document.getElementById('formulaire');
const message = document.getElementById('message');

const ERREURS = {
  google: 'La connexion avec Google a échoué. Réessaie.',
  'google-email': 'Ton adresse Google n\'est pas confirmée.',
  suspendue: 'Ce compte a été suspendu.',
};
const code = new URLSearchParams(location.search).get('erreur');
if (ERREURS[code]) afficherMessage(message, ERREURS[code]);
if (new URLSearchParams(location.search).get('reinitialise')) {
  afficherMessage(message, 'Ton mot de passe a été changé. Tu peux te connecter.', 'succes');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await pendant(form.querySelector('button'), () =>
      api('/api/auth/connexion', { json: { email: form.email.value, motDePasse: form.motDePasse.value } })
    );
    location.href = pageSelonStatut(r.utilisatrice);
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
