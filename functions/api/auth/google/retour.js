// Étape 2 de « Se connecter avec Google » : Google renvoie ici avec un code.

import { redirection, origine, maintenant, nouvelId, texte } from '../../../../src/lib/outils.js';
import { depuisBase64url } from '../../../../src/lib/crypto.js';
import { creerSession, lireCookie } from '../../../../src/lib/session.js';
import { estAdmin } from '../../../../src/lib/comptes.js';

const effacerEtat = '__Host-sororit-oauth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
const echec = (raison) => redirection(`/connexion.html?erreur=${raison}`, { 'Set-Cookie': effacerEtat });

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const etat = url.searchParams.get('state');
  if (!code || !etat || etat !== lireCookie(request, '__Host-sororit-oauth')) return echec('google');

  // Échange du code contre les informations du compte, directement auprès de Google.
  const rep = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${origine(request)}/api/auth/google/retour`,
      grant_type: 'authorization_code',
    }),
  });
  if (!rep.ok) return echec('google');
  const { id_token } = await rep.json();
  let infos;
  try {
    infos = JSON.parse(new TextDecoder().decode(depuisBase64url(id_token.split('.')[1])));
  } catch {
    return echec('google');
  }
  const issuers = ['https://accounts.google.com', 'accounts.google.com'];
  if (infos.aud !== env.GOOGLE_CLIENT_ID || !issuers.includes(infos.iss) || infos.exp * 1000 < Date.now()) return echec('google');
  if (!infos.email_verified) return echec('google-email');

  const email = String(infos.email).toLowerCase();
  const now = maintenant();
  let u = await env.DB.prepare('SELECT * FROM utilisatrices WHERE google_id = ? OR email = ?').bind(infos.sub, email).first();

  if (u) {
    if (u.statut === 'suspendue') return echec('suspendue');
    // Compte existant avec la même adresse : on y rattache Google (l'adresse est confirmée par Google).
    // Si l'adresse n'avait jamais été confirmée, le mot de passe a pu être choisi par quelqu'un d'autre :
    // on le supprime pour éviter qu'une inconnue garde l'accès au compte.
    const effacerMdp = !u.email_verifie;
    await env.DB.prepare(
      `UPDATE utilisatrices SET google_id = ?, email_verifie = 1, maj_le = ?${effacerMdp ? ', mot_de_passe = NULL' : ''} WHERE id = ?`
    ).bind(infos.sub, now, u.id).run();
    if (effacerMdp) await env.DB.prepare('DELETE FROM sessions WHERE utilisatrice_id = ?').bind(u.id).run();
    if (estAdmin(env, u.email) && u.statut !== 'validee') {
      await env.DB.prepare("UPDATE utilisatrices SET role = 'admin', statut = 'validee' WHERE id = ?").bind(u.id).run();
    }
  } else {
    const admin = estAdmin(env, email);
    u = { id: nouvelId() };
    await env.DB.prepare(
      `INSERT INTO utilisatrices (id, email, prenom, google_id, email_verifie, role, statut, cree_le, maj_le)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`
    ).bind(u.id, email, texte(infos.given_name || infos.name || 'Membre', 50), infos.sub,
      admin ? 'admin' : 'membre', admin ? 'validee' : 'dossier_a_completer', now, now).run();
  }

  const cookie = await creerSession(env, u.id);
  const entetes = new Headers({ Location: '/dossier.html', 'Cache-Control': 'no-store' });
  entetes.append('Set-Cookie', cookie);
  entetes.append('Set-Cookie', effacerEtat);
  return new Response(null, { status: 302, headers: entetes });
}
