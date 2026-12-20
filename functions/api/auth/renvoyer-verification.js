import { json, erreur, lireJson, normaliserEmail } from '../../../src/lib/outils.js';
import { limiter, ipDe } from '../../../src/lib/securite.js';
import { envoyerVerification, prevenirDejaInscrite } from '../../../src/lib/comptes.js';

export async function onRequestPost({ request, env }) {
  const corps = await lireJson(request);
  const email = normaliserEmail(corps?.email);
  if (!(await limiter(env, `renvoi:${email}`, 3, 60)) || !(await limiter(env, `renvoi-ip:${ipDe(request)}`, 10, 60))) {
    return erreur('Trop de demandes. Réessaie dans une heure.', 429);
  }
  const u = await env.DB.prepare('SELECT * FROM utilisatrices WHERE email = ?').bind(email).first();
  if (u && !u.email_verifie) await envoyerVerification(request, env, u);
  // Adresse déjà confirmée (par exemple un dossier refusé qui se réinscrit) : on lui explique quoi faire.
  else if (u) await prevenirDejaInscrite(request, env, u);
  return json({ ok: true }); // même réponse dans tous les cas
}
