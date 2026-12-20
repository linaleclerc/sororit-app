import { json, erreur, lireJson, texte, emailValide, normaliserEmail, age, AGE_MINIMUM, maintenant, nouvelId } from '../../../src/lib/outils.js';
import { hacherMotDePasse } from '../../../src/lib/crypto.js';
import { limiter, ipDe } from '../../../src/lib/securite.js';
import { envoyerVerification, prevenirDejaInscrite, estAdmin } from '../../../src/lib/comptes.js';

export async function onRequestPost({ request, env }) {
  const corps = await lireJson(request);
  if (!corps) return erreur('Données invalides.');

  const prenom = texte(corps.prenom, 50);
  const email = normaliserEmail(corps.email);
  const motDePasse = typeof corps.motDePasse === 'string' ? corps.motDePasse : '';
  const dateNaissance = texte(corps.dateNaissance, 10);

  if (prenom.length < 2) return erreur('Indique ton prénom.');
  if (!emailValide(email)) return erreur('Adresse e-mail invalide.');
  if (motDePasse.length < 10 || motDePasse.length > 200) return erreur('Le mot de passe doit faire au moins 10 caractères.');
  const a = age(dateNaissance);
  if (a === null || a > 120) return erreur('Date de naissance invalide.');
  if (a < AGE_MINIMUM) return erreur(`SororIT est ouvert à partir de ${AGE_MINIMUM} ans.`);
  if (corps.charte !== true) return erreur('Tu dois accepter la charte et la politique de confidentialité.');

  if (!(await limiter(env, `inscription:${ipDe(request)}`, 5, 60))) {
    return erreur('Trop d\'inscriptions depuis ce réseau. Réessaie dans une heure.', 429);
  }

  const existante = await env.DB.prepare(
    'SELECT id, email, prenom, statut, email_verifie, mot_de_passe FROM utilisatrices WHERE email = ?'
  ).bind(email).first();
  // Même réponse que pour une nouvelle inscription, pour ne pas révéler qui a un compte,
  // mais la personne reçoit un e-mail qui lui explique quoi faire (se connecter, corriger son dossier…).
  if (existante) {
    await prevenirDejaInscrite(request, env, existante);
    return json({ ok: true });
  }

  const u = {
    id: nouvelId(), email, prenom,
    role: estAdmin(env, email) ? 'admin' : 'membre',
  };
  const now = maintenant();
  await env.DB.prepare(
    `INSERT INTO utilisatrices (id, email, prenom, mot_de_passe, date_naissance, email_verifie, role, statut, charte_acceptee_le, cree_le, maj_le)
     VALUES (?, ?, ?, ?, ?, 0, ?, 'dossier_a_completer', ?, ?, ?)`
  ).bind(u.id, email, prenom, await hacherMotDePasse(motDePasse), dateNaissance, u.role, now, now, now).run();

  await envoyerVerification(request, env, u);
  return json({ ok: true });
}
