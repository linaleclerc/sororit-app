// Modération : signalements, mise en avant « À la une », suspension de comptes.
// Accessible uniquement à l'admin (vérifié par admin/_middleware.js).

import { json, erreur, lireJson, maintenant, nouvelId } from '../../../src/lib/outils.js';
import { MOTIFS_SIGNALEMENT } from '../../../src/lib/communaute.js';

const TABLES = { publication: 'publications', commentaire: 'commentaires', opportunite: 'opportunites', evenement: 'evenements' };

async function journal(env, adminId, action, cible, details = null) {
  await env.DB.prepare('INSERT INTO journal_admin (id, admin_id, action, cible_id, details, le) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(nouvelId(), adminId, action, cible, details, maintenant()).run();
}

export async function listerSignalements({ request, env }) {
  const statut = new URL(request.url).searchParams.get('statut') === 'traite' ? 'traite' : 'ouvert';
  const { results } = await env.DB.prepare(
    `SELECT s.*, u.prenom AS signale_par,
       CASE s.type
         WHEN 'publication' THEN (SELECT p.titre || char(10) || p.contenu FROM publications p WHERE p.id = s.cible_id)
         WHEN 'commentaire' THEN (SELECT c.contenu FROM commentaires c WHERE c.id = s.cible_id)
         WHEN 'membre' THEN (SELECT m.prenom || ' (' || m.email || ')' FROM utilisatrices m WHERE m.id = s.cible_id)
         WHEN 'opportunite' THEN (SELECT o.titre || ' · ' || o.organisation || char(10) || o.description FROM opportunites o WHERE o.id = s.cible_id)
         WHEN 'evenement' THEN (SELECT e.titre || char(10) || e.description FROM evenements e WHERE e.id = s.cible_id)
         WHEN 'conversation' THEN (SELECT GROUP_CONCAT(x.ligne, char(10)) FROM (SELECT um.prenom || ' : ' || m.contenu AS ligne FROM messages m JOIN utilisatrices um ON um.id = m.auteur_id WHERE m.conversation_id = s.cible_id AND m.auteur_id != s.auteur_id ORDER BY m.cree_le DESC LIMIT 10) x)
       END AS contenu_cible,
       CASE s.type
         WHEN 'publication' THEN (SELECT p.auteur_id FROM publications p WHERE p.id = s.cible_id)
         WHEN 'commentaire' THEN (SELECT c.auteur_id FROM commentaires c WHERE c.id = s.cible_id)
         WHEN 'opportunite' THEN (SELECT o.auteur_id FROM opportunites o WHERE o.id = s.cible_id)
         WHEN 'evenement' THEN (SELECT e.auteur_id FROM evenements e WHERE e.id = s.cible_id)
         WHEN 'conversation' THEN (SELECT CASE WHEN c.demandeuse_id = s.auteur_id THEN c.destinataire_id ELSE c.demandeuse_id END FROM conversations c WHERE c.id = s.cible_id)
         ELSE s.cible_id
       END AS autrice_id
     FROM signalements s JOIN utilisatrices u ON u.id = s.auteur_id
     WHERE s.statut = ? ORDER BY s.cree_le DESC LIMIT 100`
  ).bind(statut).all();
  const ids = [...new Set(results.map((r) => r.autrice_id).filter(Boolean))];
  const noms = {};
  for (const id of ids) {
    const m = await env.DB.prepare('SELECT prenom, email, statut FROM utilisatrices WHERE id = ?').bind(id).first();
    if (m) noms[id] = m;
  }
  return json({
    signalements: results.map((r) => ({
      id: r.id, type: r.type, cibleId: r.cible_id, motif: MOTIFS_SIGNALEMENT[r.motif] || r.motif, details: r.details,
      signalePar: r.signale_par, creeLe: r.cree_le, contenu: r.contenu_cible, statut: r.statut,
      autrice: r.autrice_id && noms[r.autrice_id] ? { id: r.autrice_id, ...noms[r.autrice_id] } : null,
    })),
  });
}

// action : ignorer | retirer (masque le contenu) | suspendre (suspend le compte de l'autrice)
export async function traiterSignalement({ request, params, env, data }) {
  const c = await lireJson(request);
  const s = await env.DB.prepare('SELECT * FROM signalements WHERE id = ?').bind(params.id).first();
  if (!s) return erreur('Signalement introuvable.', 404);
  const now = maintenant();
  const requetes = [];
  if (c?.action === 'retirer') {
    if (s.type === 'publication') requetes.push(env.DB.prepare('UPDATE publications SET masquee = 1 WHERE id = ?').bind(s.cible_id));
    else if (s.type === 'commentaire') requetes.push(env.DB.prepare('UPDATE commentaires SET masque = 1 WHERE id = ?').bind(s.cible_id));
    else if (s.type === 'opportunite') requetes.push(env.DB.prepare('UPDATE opportunites SET masquee = 1 WHERE id = ?').bind(s.cible_id));
    else if (s.type === 'evenement') requetes.push(env.DB.prepare('UPDATE evenements SET masquee = 1 WHERE id = ?').bind(s.cible_id));
  } else if (c?.action === 'suspendre') {
    const autrice = s.type === 'membre' ? s.cible_id
      : s.type === 'conversation' ? (await env.DB.prepare('SELECT CASE WHEN demandeuse_id = ?2 THEN destinataire_id ELSE demandeuse_id END AS auteur_id FROM conversations WHERE id = ?1').bind(s.cible_id, s.auteur_id).first())?.auteur_id
      : (await env.DB.prepare(`SELECT auteur_id FROM ${TABLES[s.type]} WHERE id = ?`).bind(s.cible_id).first())?.auteur_id;
    if (!autrice) return erreur('Autrice introuvable.', 404);
    if (autrice === data.utilisatrice.id) return erreur('Tu ne peux pas suspendre ton propre compte.');
    requetes.push(env.DB.prepare("UPDATE utilisatrices SET statut = 'suspendue', maj_le = ? WHERE id = ? AND role != 'admin'").bind(now, autrice));
    requetes.push(env.DB.prepare('DELETE FROM sessions WHERE utilisatrice_id = ?').bind(autrice));
  } else if (c?.action !== 'ignorer') {
    return erreur('Action inconnue.');
  }
  // Tous les signalements de la même cible sont traités ensemble.
  requetes.push(env.DB.prepare("UPDATE signalements SET statut = 'traite', traite_le = ? WHERE type = ? AND cible_id = ?").bind(now, s.type, s.cible_id));
  await env.DB.batch(requetes);
  await journal(env, data.utilisatrice.id, `signalement_${c.action}`, s.cible_id, s.type);
  return json({ ok: true });
}

export async function basculerUne({ params, env, data }) {
  const p = await env.DB.prepare('SELECT a_la_une_le FROM publications WHERE id = ?').bind(params.id).first();
  if (!p) return erreur('Publication introuvable.', 404);
  const valeur = p.a_la_une_le ? null : maintenant();
  await env.DB.prepare('UPDATE publications SET a_la_une_le = ? WHERE id = ?').bind(valeur, params.id).run();
  await journal(env, data.utilisatrice.id, valeur ? 'mise_a_la_une' : 'retrait_une', params.id);
  return json({ aLaUne: !!valeur });
}
