import { moi, deconnexion } from '../commun.js';

const etat = await moi().catch(() => ({ connectee: false }));
if (!etat.connectee) {
  location.replace('/connexion.html');
  throw new Error('non connectée');
}
const u = etat.utilisatrice;
if (u.statut !== 'validee') {
  location.replace('/dossier.html');
  throw new Error('non validée');
}
document.getElementById('bonjour').textContent = `Bienvenue, ${u.prenom}`;
if (u.role === 'admin') document.getElementById('lien-admin').hidden = false;
document.getElementById('deconnexion').addEventListener('click', deconnexion);
