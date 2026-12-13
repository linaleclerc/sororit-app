// Validation ou refus d'un dossier. La pièce d'identité est supprimée dans les deux cas.

import { json, erreur, lireJson, texte, maintenant, nouvelId, origine } from '../../../../../src/lib/outils.js';
import { envoyerEmail, prenomEmail } from '../../../../../src/lib/email.js';

export async function onRequestPost({ request, params, env, data }) {
  const corps = await lireJson(request);
  const decision = corps?.decision;
  const motif = texte(corps?.motif, 500);
  if (!['valider', 'refuser'].includes(decision)) return erreur('Décision invalide.');
  if (decision === 'refuser' && motif.length < 5) return erreur('Indique un motif de refus, il sera envoyé à la personne.');

  const u = await env.DB.prepare("SELECT * FROM utilisatrices WHERE id = ? AND statut = 'en_attente'").bind(params.id).first();
  if (!u) return erreur('Ce dossier n\'est plus en attente.', 409);

  const now = maintenant();
  const statut = decision === 'valider' ? 'validee' : 'refusee';
  await env.DB.batch([
    env.DB.prepare('UPDATE utilisatrices SET statut = ?, maj_le = ? WHERE id = ?').bind(statut, now, u.id),
    env.DB.prepare('UPDATE dossiers SET decide_le = ?, decide_par = ?, motif_refus = ? WHERE utilisatrice_id = ?')
      .bind(now, data.utilisatrice.id, decision === 'refuser' ? motif : null, u.id),
    env.DB.prepare('DELETE FROM pieces_identite WHERE utilisatrice_id = ?').bind(u.id),
    env.DB.prepare('INSERT INTO journal_admin (id, admin_id, action, cible_id, details, le) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(nouvelId(), data.utilisatrice.id, decision, u.id, decision === 'refuser' ? motif : null, now),
  ]);

  const site = origine(request);
  await envoyerEmail(env, decision === 'valider'
    ? {
        a: u.email, prenom: u.prenom,
        sujet: 'Bienvenue dans SororIT !',
        titre: `Bienvenue dans SororIT, ${prenomEmail(u.prenom)} !`,
        paragraphes: [
          'Ton compte est validé. Tu fais maintenant partie de la communauté.',
          'SororIT est un espace pour partager tes expériences, poser tes questions, trouver des opportunités et rencontrer d\'autres femmes dans la tech et les sciences, sans classement et sans jugement.',
          'Que tu sois étudiante, professionnelle, en reconversion ou simplement curieuse, tu as ta place parmi nous.',
        ],
        etapes: {
          titre: 'Et maintenant ?',
          liste: [
            'Complète ton profil, avec ce que tu cherches et ce que tu proposes.',
            'Présente-toi ou pose ta première question dans les publications.',
            'Découvre les membres qui partagent tes domaines.',
          ],
        },
        bouton: { texte: 'Entrer dans SororIT', url: `${site}/connexion.html` },
        signature: true,
      }
    : {
        a: u.email, prenom: u.prenom,
        sujet: 'Ton inscription à SororIT',
        titre: 'Ton dossier n\'a pas encore pu être validé',
        paragraphes: [
          `Bonjour ${prenomEmail(u.prenom)}, merci pour ton inscription. Nous n'avons pas pu valider ton dossier pour la raison suivante.`,
          motif,
          'Pas d\'inquiétude, tu peux corriger ton dossier et le renvoyer depuis ton compte. Nous le regarderons à nouveau.',
        ],
        bouton: { texte: 'Modifier mon dossier', url: `${site}/dossier.html` },
        signature: true,
      });

  return json({ ok: true, statut });
}
