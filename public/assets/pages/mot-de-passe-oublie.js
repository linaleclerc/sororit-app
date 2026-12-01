import { api, afficherMessage, pendant } from '../commun.js';

const form = document.getElementById('formulaire');
const message = document.getElementById('message');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await pendant(form.querySelector('button'), () => api('/api/auth/mot-de-passe-oublie', { json: { email: form.email.value } }));
    afficherMessage(message, 'Si un compte existe avec cette adresse, tu vas recevoir un lien valable une heure.', 'succes');
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
