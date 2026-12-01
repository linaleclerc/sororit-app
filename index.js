import { json, age } from '../../../../src/lib/outils.js';
import { nettoyer } from '../../../../src/lib/securite.js';

const STATUTS = ['en_attente', 'refusee', 'validee', 'suspendue'];

export async function onRequestGet({ request, env }) {
  await nettoyer(env); // supprime au passage les pièces de plus de 7 jours
  const statut = new URL(request.url).searchParams.get('statut');
  const filtre = STATUTS.includes(statut) ? statut : 'en_attente';

  const { results } = await env.DB.prepare(
    `SELECT u.id, u.prenom, u.email, u.date_naissance, u.statut, u.role, u.google_id IS NOT NULL AS google,
            d.presentation, d.ville, d.type_preuve, d.linkedin, d.soumis_le, d.decide_le, d.motif_refus,
            (SELECT GROUP_CONCAT(domaine, '|') FROM domaines_utilisatrice du WHERE du.utilisatrice_id = u.id) AS domaines,
            EXISTS (SELECT 1 FROM pieces_identite p WHERE p.utilisatrice_id = u.id) AS a_piece
     FROM utilisatrices u JOIN dossiers d ON d.utilisatrice_id = u.id
     WHERE u.statut = ? AND u.role = 'membre'
     ORDER BY d.soumis_le ASC LIMIT 200`
  ).bind(filtre).all();

  return json({
    dossiers: results.map((r) => {
      const a = age(r.date_naissance);
      return {
        id: r.id, prenom: r.prenom, email: r.email, age: a, mineure: a !== null && a < 18,
        statut: r.statut, google: !!r.google, presentation: r.presentation, ville: r.ville,
        domaines: r.domaines ? r.domaines.split('|') : [], typePreuve: r.type_preuve, linkedin: r.linkedin,
        aPiece: !!r.a_piece, soumisLe: r.soumis_le, decideLe: r.decide_le, motifRefus: r.motif_refus,
      };
    }),
  });
}
