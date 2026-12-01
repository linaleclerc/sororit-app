// Affiche la pièce d'identité déchiffrée, uniquement pour l'admin, sans aucune mise en cache.

import { erreur, maintenant, nouvelId } from '../../../../../src/lib/outils.js';
import { dechiffrer } from '../../../../../src/lib/crypto.js';

export async function onRequestGet({ params, env, data }) {
  const p = await env.DB.prepare('SELECT type_mime, iv, contenu FROM pieces_identite WHERE utilisatrice_id = ?').bind(params.id).first();
  if (!p) return erreur('Pièce introuvable ou déjà supprimée.', 404);

  await env.DB.prepare('INSERT INTO journal_admin (id, admin_id, action, cible_id, le) VALUES (?, ?, ?, ?, ?)')
    .bind(nouvelId(), data.utilisatrice.id, 'consultation_piece', params.id, maintenant()).run();

  const image = await dechiffrer(env, p.iv, p.contenu);
  return new Response(image, {
    headers: {
      'Content-Type': p.type_mime,
      'Cache-Control': 'no-store, private',
      'Content-Disposition': 'inline',
      'X-Robots-Tag': 'noindex',
    },
  });
}
