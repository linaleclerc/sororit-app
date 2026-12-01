// Limitation des tentatives et jetons à usage unique.

import { nouveauJeton, sha256 } from './crypto.js';
import { maintenant, dansMinutes } from './outils.js';

// Renvoie true si l'action est autorisée, false si la limite est atteinte.
export async function limiter(env, cle, max, fenetreMinutes) {
  const debutFenetre = new Date(Date.now() - fenetreMinutes * 60_000).toISOString();
  const ligne = await env.DB.prepare('SELECT compte, debut FROM tentatives WHERE cle = ?').bind(cle).first();
  if (!ligne || ligne.debut < debutFenetre) {
    await env.DB.prepare(
      'INSERT INTO tentatives (cle, compte, debut) VALUES (?, 1, ?) ON CONFLICT(cle) DO UPDATE SET compte = 1, debut = excluded.debut'
    ).bind(cle, maintenant()).run();
    return true;
  }
  if (ligne.compte >= max) return false;
  await env.DB.prepare('UPDATE tentatives SET compte = compte + 1 WHERE cle = ?').bind(cle).run();
  return true;
}

export function ipDe(request) {
  return request.headers.get('CF-Connecting-IP') || 'local';
}

export async function creerJeton(env, utilisatriceId, type, dureeMinutes) {
  await env.DB.prepare('DELETE FROM jetons WHERE utilisatrice_id = ? AND type = ?').bind(utilisatriceId, type).run();
  const jeton = nouveauJeton();
  await env.DB.prepare('INSERT INTO jetons (jeton_hash, utilisatrice_id, type, expire_le) VALUES (?, ?, ?, ?)')
    .bind(await sha256(jeton), utilisatriceId, type, dansMinutes(dureeMinutes))
    .run();
  return jeton;
}

// Consomme un jeton : renvoie l'id de l'utilisatrice s'il est valide, sinon null.
export async function consommerJeton(env, jeton, type) {
  if (typeof jeton !== 'string' || jeton.length < 20 || jeton.length > 100) return null;
  const hash = await sha256(jeton);
  const ligne = await env.DB.prepare('SELECT utilisatrice_id, expire_le FROM jetons WHERE jeton_hash = ? AND type = ?')
    .bind(hash, type).first();
  if (!ligne) return null;
  await env.DB.prepare('DELETE FROM jetons WHERE jeton_hash = ?').bind(hash).run();
  if (ligne.expire_le < maintenant()) return null;
  return ligne.utilisatrice_id;
}

// Nettoyage : pièces de plus de 7 jours, sessions et jetons expirés, vieilles tentatives.
export async function nettoyer(env) {
  const ilYa7j = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const ilYa1j = new Date(Date.now() - 86_400_000).toISOString();
  const ilYa6mois = new Date(Date.now() - 182 * 86_400_000).toISOString();
  const now = maintenant();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pieces_identite WHERE cree_le < ?').bind(ilYa7j),
    env.DB.prepare('DELETE FROM sessions WHERE expire_le < ?').bind(now),
    env.DB.prepare('DELETE FROM jetons WHERE expire_le < ?').bind(now),
    env.DB.prepare('DELETE FROM tentatives WHERE debut < ?').bind(ilYa1j),
    // Comptes jamais confirmés après 7 jours, comptes refusés sans nouveau dossier après 6 mois.
    env.DB.prepare('DELETE FROM utilisatrices WHERE email_verifie = 0 AND cree_le < ?').bind(ilYa7j),
    env.DB.prepare("DELETE FROM utilisatrices WHERE statut = 'refusee' AND maj_le < ?").bind(ilYa6mois),
  ]);
}
