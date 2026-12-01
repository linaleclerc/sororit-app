import { json } from '../../src/lib/outils.js';
import { vuePrivee } from '../../src/lib/comptes.js';

export async function onRequestGet({ data, env }) {
  const u = data.utilisatrice;
  if (!u) return json({ connectee: false });
  const dossier = await env.DB.prepare('SELECT type_preuve, soumis_le, motif_refus FROM dossiers WHERE utilisatrice_id = ?').bind(u.id).first();
  return json({ connectee: true, utilisatrice: vuePrivee(u), dossier: dossier || null });
}
