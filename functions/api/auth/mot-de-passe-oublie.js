import { json, erreur, lireJson, normaliserEmail, origine } from '../../../src/lib/outils.js';
import { limiter, ipDe, creerJeton } from '../../../src/lib/securite.js';
import { envoyerEmail, prenomEmail } from '../../../src/lib/email.js';

export async function onRequestPost({ request, env }) {
  const corps = await lireJson(request);
  const email = normaliserEmail(corps?.email);
  if (!(await limiter(env, `oubli:${email}`, 3, 60)) || !(await limiter(env, `oubli-ip:${ipDe(request)}`, 10, 60))) {
    return erreur('Trop de demandes. Réessaie dans une heure.', 429);
  }
  const u = await env.DB.prepare('SELECT * FROM utilisatrices WHERE email = ? AND email_verifie = 1').bind(email).first();
  if (u && u.statut !== 'suspendue') {
    const jeton = await creerJeton(env, u.id, 'reinitialisation', 60);
    await envoyerEmail(env, {
      a: u.email,
      prenom: u.prenom,
      sujet: 'Réinitialise ton mot de passe',
      titre: 'Mot de passe oublié ?',
      paragraphes: [
        `Bonjour ${prenomEmail(u.prenom)}, tu as demandé à changer ton mot de passe SororIT.`,
        'Le lien est valable une heure. Si tu as fait plusieurs demandes, seul le dernier e-mail reçu fonctionne.',
      ],
      // Jeton dans ?jeton= (et pas après un #) : le suivi des clics de Brevo peut perdre la partie après #.
      bouton: { texte: 'Choisir un nouveau mot de passe', url: `${origine(request)}/nouveau-mot-de-passe.html?jeton=${encodeURIComponent(jeton)}` },
      apresBouton: ['Si tu n\'as rien demandé, ignore cet e-mail, ton mot de passe ne changera pas.'],
      signature: false,
    });
  }
  return json({ ok: true }); // même réponse dans tous les cas
}
