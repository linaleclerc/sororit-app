import { moi, pageSelonStatut } from '../commun.js';

// Déjà connectée : on va directement au bon endroit.
moi().then((r) => {
  if (r.connectee) location.replace(pageSelonStatut(r.utilisatrice));
}).catch(() => {});

if (new URLSearchParams(location.search).get('compte-supprime')) {
  const zone = document.getElementById('annonceSucces');
  if (zone) {
    const m = document.createElement('div');
    m.className = 'message succes';
    m.textContent = 'Ton compte et toutes tes données ont été supprimés. Merci d\'avoir fait partie de SororIT.';
    zone.append(m);
  }
}
