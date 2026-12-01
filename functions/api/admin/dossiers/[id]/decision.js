// Validation ou refus d'un dossier. La pièce d'identité est supprimée dans les deux cas.

import { json, erreur, lireJson, texte, maintenant, nouvelId, origine } from '../../../../../src/lib/outils.js';
import { envoyerEmail } from '../../../../../src/lib/email.js';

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
        titre: `C'est validé, ${u.prenom} !`,
        paragraphes: ['Ton compte SororIT est validé. Tu peux maintenant rejoindre la communauté.'],
        bouton: { texte: 'Entrer dans SororIT', url: `${site}/connexion.html` },
      }
    : {
        a: u.email, prenom: u.prenom,
        sujet: 'Ton inscription à SororIT',
        titre: 'Ton dossier n\'a pas pu être validé',
        paragraphes: [
          `Bonjour ${u.prenom}, nous n'avons pas pu valider ton inscription pour la raison suivante : ${motif}`,
          'Tu peux corriger ton dossier et le renvoyer depuis ton compte.',
        ],
        bouton: { texte: 'Modifier mon dossier', url: `${site}/dossier.html` },
      });

  return json({ ok: true, statut });
}
