import { api, afficherMessage, pendant } from '../commun.js';

const params = new URLSearchParams(location.search);
const form = document.getElementById('formulaire');
const message = document.getElementById('message');
form.email.value = params.get('email') || '';

if (params.get('erreur') === 'lien') {
  document.getElementById('titre').textContent = 'Ce lien ne marche plus';
  document.getElementById('texte').textContent = 'Il a peut-être expiré ou déjà été utilisé. Demande un nouveau lien ci-dessous.';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await pendant(form.querySelector('button'), () => api('/api/auth/renvoyer-verification', { json: { email: form.email.value } }));
    afficherMessage(message, 'Si un compte non confirmé existe avec cette adresse, un nouveau lien vient d\'être envoyé.', 'succes');
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
