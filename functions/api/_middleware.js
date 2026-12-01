// S'exécute avant chaque route /api : protection CSRF, chargement de la session, gestion des erreurs.

import { utilisatriceConnectee } from '../../src/lib/session.js';
import { erreur } from '../../src/lib/outils.js';

export async function onRequest(context) {
  const { request, env } = context;
  try {
    // Les requêtes qui modifient des données doivent venir du site lui-même.
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const origin = request.headers.get('Origin');
      const site = request.headers.get('Sec-Fetch-Site');
      const attendu = new URL(request.url).origin;
      if ((origin && origin !== attendu) || (!origin && site && site !== 'same-origin')) {
        return erreur('Requête refusée.', 403);
      }
    }
    context.data.utilisatrice = await utilisatriceConnectee(request, env);
    const reponse = await context.next();
    reponse.headers.set('X-Content-Type-Options', 'nosniff');
    return reponse;
  } catch (e) {
    console.error(e);
    return erreur('Une erreur est survenue. Réessaie dans un instant.', 500);
  }
}
