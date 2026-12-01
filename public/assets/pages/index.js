import { moi, pageSelonStatut } from '../commun.js';

// Déjà connectée : on va directement au bon endroit.
moi().then((r) => {
  if (r.connectee) location.replace(pageSelonStatut(r.utilisatrice));
}).catch(() => {});
