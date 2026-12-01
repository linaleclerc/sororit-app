import { json, erreur, lireJson, normaliserEmail } from '../../../src/lib/outils.js';
import { verifierMotDePasse } from '../../../src/lib/crypto.js';
import { limiter, ipDe } from '../../../src/lib/securite.js';
import { creerSession } from '../../../src/lib/session.js';
import { vuePrivee } from '../../../src/lib/comptes.js';

// Hash factice : on fait le même calcul même si le compte n'existe pas (évite de deviner les e-mails au chronomètre).
const HASH_FACTICE = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export async function onRequestPost({ request, env }) {
  const corps = await lireJson(request);
  if (!corps) return erreur('Données invalides.');
  const email = normaliserEmail(corps.email);
  const motDePasse = typeof corps.motDePasse === 'string' ? corps.motDePasse.slice(0, 200) : '';

  if (!(await limiter(env, `connexion:${email}`, 8, 15)) || !(await limiter(env, `connexion-ip:${ipDe(request)}`, 30, 15))) {
    return erreur('Trop de tentatives. Réessaie dans 15 minutes.', 429);
  }

  const u = await env.DB.prepare('SELECT * FROM utilisatrices WHERE email = ?').bind(email).first();
  const ok = await verifierMotDePasse(motDePasse, u?.mot_de_passe || HASH_FACTICE);
  if (!u || !ok) return erreur('E-mail ou mot de passe incorrect.', 401);
  if (!u.email_verifie) return erreur('Confirme d\'abord ton adresse e-mail grâce au lien reçu.', 403);
  if (u.statut === 'suspendue') return erreur('Ce compte a été suspendu.', 403);

  const cookie = await creerSession(env, u.id);
  return json({ ok: true, utilisatrice: vuePrivee(u) }, 200, { 'Set-Cookie': cookie });
}
