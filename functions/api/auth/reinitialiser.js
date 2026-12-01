import { json, erreur, lireJson, maintenant } from '../../../src/lib/outils.js';
import { hacherMotDePasse } from '../../../src/lib/crypto.js';
import { consommerJeton, limiter, ipDe } from '../../../src/lib/securite.js';
import { supprimerToutesSessions } from '../../../src/lib/session.js';

export async function onRequestPost({ request, env }) {
  const corps = await lireJson(request);
  if (!(await limiter(env, `reinit-ip:${ipDe(request)}`, 10, 60))) return erreur('Trop de tentatives.', 429);
  const motDePasse = typeof corps?.motDePasse === 'string' ? corps.motDePasse : '';
  if (motDePasse.length < 10 || motDePasse.length > 200) return erreur('Le mot de passe doit faire au moins 10 caractères.');

  const id = await consommerJeton(env, corps?.jeton, 'reinitialisation');
  if (!id) return erreur('Ce lien n\'est plus valable. Refais une demande.', 400);

  await env.DB.prepare('UPDATE utilisatrices SET mot_de_passe = ?, maj_le = ? WHERE id = ?')
    .bind(await hacherMotDePasse(motDePasse), maintenant(), id).run();
  await supprimerToutesSessions(env, id); // déconnecte tous les appareils
  return json({ ok: true });
}
