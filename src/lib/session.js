// Sessions : jeton aléatoire dans un cookie HttpOnly, seul son hash est stocké en base.

import { nouveauJeton, sha256 } from './crypto.js';
import { maintenant } from './outils.js';

const NOM_COOKIE = '__Host-sororit';
const DUREE_JOURS = 30;

export async function creerSession(env, utilisatriceId) {
  const jeton = nouveauJeton();
  const expire = new Date(Date.now() + DUREE_JOURS * 86_400_000).toISOString();
  await env.DB.prepare('INSERT INTO sessions (jeton_hash, utilisatrice_id, expire_le, cree_le) VALUES (?, ?, ?, ?)')
    .bind(await sha256(jeton), utilisatriceId, expire, maintenant())
    .run();
  return `${NOM_COOKIE}=${jeton}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DUREE_JOURS * 86400}`;
}

export function cookieEffacement() {
  return `${NOM_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function lireCookie(request, nom) {
  const brut = request.headers.get('Cookie') || '';
  for (const morceau of brut.split(';')) {
    const [k, ...v] = morceau.trim().split('=');
    if (k === nom) return v.join('=');
  }
  return null;
}

export async function utilisatriceConnectee(request, env) {
  const jeton = lireCookie(request, NOM_COOKIE);
  if (!jeton) return null;
  const ligne = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN utilisatrices u ON u.id = s.utilisatrice_id
     WHERE s.jeton_hash = ? AND s.expire_le > ?`
  ).bind(await sha256(jeton), maintenant()).first();
  return ligne || null;
}

export async function supprimerSession(request, env) {
  const jeton = lireCookie(request, NOM_COOKIE);
  if (jeton) await env.DB.prepare('DELETE FROM sessions WHERE jeton_hash = ?').bind(await sha256(jeton)).run();
}

export async function supprimerToutesSessions(env, utilisatriceId) {
  await env.DB.prepare('DELETE FROM sessions WHERE utilisatrice_id = ?').bind(utilisatriceId).run();
}
