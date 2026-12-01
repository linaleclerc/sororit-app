// Lien reçu par e-mail : confirme l'adresse puis ouvre une session.

import { redirection, maintenant } from '../../../src/lib/outils.js';
import { consommerJeton } from '../../../src/lib/securite.js';
import { creerSession } from '../../../src/lib/session.js';
import { statutApresVerification } from '../../../src/lib/comptes.js';

export async function onRequestGet({ request, env }) {
  const jeton = new URL(request.url).searchParams.get('jeton');
  const id = await consommerJeton(env, jeton, 'verification_email');
  if (!id) return redirection('/verifier-email.html?erreur=lien');

  const u = await env.DB.prepare('SELECT * FROM utilisatrices WHERE id = ?').bind(id).first();
  if (!u) return redirection('/verifier-email.html?erreur=lien');

  await env.DB.prepare('UPDATE utilisatrices SET email_verifie = 1, statut = ?, maj_le = ? WHERE id = ?')
    .bind(statutApresVerification(env, u), maintenant(), id).run();

  const cookie = await creerSession(env, id);
  return redirection('/dossier.html', { 'Set-Cookie': cookie });
}
