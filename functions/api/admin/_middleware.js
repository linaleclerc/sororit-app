import { erreur } from '../../../src/lib/outils.js';

// Toutes les routes /api/admin sont réservées au rôle admin.
export async function onRequest(context) {
  const u = context.data.utilisatrice;
  if (!u) return erreur('Connecte-toi d\'abord.', 401);
  if (u.role !== 'admin' || u.statut !== 'validee') return erreur('Accès réservé à l\'admin.', 403);
  return context.next();
}
