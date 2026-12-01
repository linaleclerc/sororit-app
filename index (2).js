// Étape 1 de « Se connecter avec Google » : redirection vers Google.

import { redirection, origine, erreur } from '../../../../src/lib/outils.js';
import { nouveauJeton } from '../../../../src/lib/crypto.js';

export async function onRequestGet({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) return erreur('La connexion Google n\'est pas encore configurée.', 503);
  const etat = nouveauJeton();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${origine(request)}/api/auth/google/retour`,
    response_type: 'code',
    scope: 'openid email profile',
    state: etat,
    prompt: 'select_account',
  });
  return redirection(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, {
    'Set-Cookie': `__Host-sororit-oauth=${etat}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
  });
}
