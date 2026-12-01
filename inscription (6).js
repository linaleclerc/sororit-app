import { api, afficherMessage, pendant } from '../commun.js';

const form = document.getElementById('formulaire');
const message = document.getElementById('message');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const donnees = {
    prenom: form.prenom.value,
    email: form.email.value,
    motDePasse: form.motDePasse.value,
    dateNaissance: form.dateNaissance.value,
    charte: document.getElementById('charte').checked,
  };
  if (!donnees.charte) return afficherMessage(message, 'Tu dois accepter la charte et la politique de confidentialité.');
  try {
    await pendant(form.querySelector('button'), () => api('/api/auth/inscription', { json: donnees }));
    location.href = `/verifier-email.html?email=${encodeURIComponent(donnees.email)}`;
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
