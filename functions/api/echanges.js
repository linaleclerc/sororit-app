// Étape 4 : messages privés, uniquement après acceptation d'une demande d'échange.

import { json, erreur, lireJson, texte, maintenant, nouvelId } from '../../src/lib/outils.js';
import { limiter } from '../../src/lib/securite.js';
import { exigerMembre, couleurPour } from '../../src/lib/communaute.js';

export const MOTS_MAX = 100;
const cleePaire = (a, b) => [a, b].sort().join(':');
const compterMots = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);

function verifierMessage(brut) {
  const contenu = texte(brut, 1000);
  if (!contenu) return { erreur: 'Ton message est vide.' };
  if (compterMots(contenu) > MOTS_MAX) return { erreur: `Les messages sont limités à ${MOTS_MAX} mots.` };
  return { contenu };
}

export async function estBloque(env, a, b) {
  const r = await env.DB.prepare(
    'SELECT 1 AS x FROM blocages WHERE (bloqueuse_id = ?1 AND bloquee_id = ?2) OR (bloqueuse_id = ?2 AND bloquee_id = ?1)'
  ).bind(a, b).first();
  return !!r;
}

// Informations utilisées par le profil public : peut-on envoyer une demande à cette membre ?
export async function relation(env, moiId, autreId) {
  const conv = await env.DB.prepare('SELECT id, statut FROM conversations WHERE cle_paire = ?').bind(cleePaire(moiId, autreId)).first();
  const jeBloque = !!(await env.DB.prepare('SELECT 1 AS x FROM blocages WHERE bloqueuse_id = ? AND bloquee_id = ?').bind(moiId, autreId).first());
  const bloque = jeBloque || (await estBloque(env, moiId, autreId));
  return { conversationId: conv?.id || null, conversationStatut: conv?.statut || null, jeBloque, bloque };
}

async function chargerConversation(env, id, moiId) {
  const c = await env.DB.prepare('SELECT * FROM conversations WHERE id = ?').bind(id).first();
  if (!c || (c.demandeuse_id !== moiId && c.destinataire_id !== moiId)) return null;
  return c;
}

async function marquerLu(env, convId, moiId, masquee = 0) {
  await env.DB.prepare(
    `INSERT INTO lectures (conversation_id, utilisatrice_id, lu_le, masquee) VALUES (?, ?, ?, ?)
     ON CONFLICT(conversation_id, utilisatrice_id) DO UPDATE SET lu_le = excluded.lu_le, masquee = excluded.masquee`
  ).bind(convId, moiId, maintenant(), masquee).run();
}

// ---------- Liste des discussions ----------
export async function listerConversations({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const { results } = await env.DB.prepare(
    `SELECT c.*, u.id AS autre_id, u.prenom AS autre_prenom, u.statut AS autre_statut, pr.couleur AS autre_couleur,
       (SELECT contenu FROM messages m WHERE m.conversation_id = c.id ORDER BY m.cree_le DESC LIMIT 1) AS dernier,
       (SELECT cree_le FROM messages m WHERE m.conversation_id = c.id ORDER BY m.cree_le DESC LIMIT 1) AS dernier_le,
       (SELECT auteur_id FROM messages m WHERE m.conversation_id = c.id ORDER BY m.cree_le DESC LIMIT 1) AS dernier_auteur,
       l.lu_le, COALESCE(l.masquee, 0) AS masquee
     FROM conversations c
     JOIN utilisatrices u ON u.id = CASE WHEN c.demandeuse_id = ?1 THEN c.destinataire_id ELSE c.demandeuse_id END
     LEFT JOIN profils pr ON pr.utilisatrice_id = u.id
     LEFT JOIN lectures l ON l.conversation_id = c.id AND l.utilisatrice_id = ?1
     WHERE (c.demandeuse_id = ?1 OR c.destinataire_id = ?1) AND c.statut != 'refusee'
     ORDER BY COALESCE(dernier_le, c.maj_le) DESC LIMIT 100`
  ).bind(moi.id).all();
  const visibles = results.filter((r) => !r.masquee && r.autre_statut === 'validee');
  return json({
    conversations: visibles.map((r) => ({
      id: r.id,
      autre: { id: r.autre_id, prenom: r.autre_prenom, couleur: r.autre_couleur || couleurPour(r.autre_id) },
      statut: r.statut,
      demandeRecue: r.destinataire_id === moi.id,
      dernier: r.dernier,
      dernierLe: r.dernier_le,
      nonLu: !!r.dernier_le && r.dernier_auteur !== moi.id && (!r.lu_le || r.lu_le < r.dernier_le),
    })),
  });
}

// Pastille du menu : demandes reçues en attente + discussions avec un message non lu.
export async function compteur({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const r = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM conversations c WHERE c.destinataire_id = ?1 AND c.statut = 'en_attente') AS demandes,
       (SELECT COUNT(*) FROM conversations c LEFT JOIN lectures l ON l.conversation_id = c.id AND l.utilisatrice_id = ?1
         WHERE (c.demandeuse_id = ?1 OR c.destinataire_id = ?1) AND c.statut = 'acceptee'
           AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.auteur_id != ?1 AND (l.lu_le IS NULL OR m.cree_le > l.lu_le))) AS non_lus`
  ).bind(moi.id).first();
  return json({ demandes: r.demandes, nonLus: r.non_lus, total: r.demandes + r.non_lus });
}

// ---------- Nouvelle demande d'échange ----------
export async function demander({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  const autreId = texte(c?.destinataireId, 60);
  const msg = verifierMessage(c?.message);
  if (msg.erreur) return erreur(msg.erreur);
  if (autreId === moi.id) return erreur('Tu ne peux pas t\'écrire à toi-même.');

  const autre = await env.DB.prepare(
    `SELECT u.id, u.statut, COALESCE(pr.messages_autorises, 1) AS ok FROM utilisatrices u LEFT JOIN profils pr ON pr.utilisatrice_id = u.id WHERE u.id = ?`
  ).bind(autreId).first();
  if (!autre || autre.statut !== 'validee') return erreur('Membre introuvable.', 404);
  if (!autre.ok) return erreur('Cette membre ne reçoit pas de demandes de messages privés.', 403);
  if (await estBloque(env, moi.id, autreId)) return erreur('Tu ne peux pas écrire à cette membre.', 403);
  const existe = await env.DB.prepare('SELECT id, statut FROM conversations WHERE cle_paire = ?').bind(cleePaire(moi.id, autreId)).first();
  if (existe) return erreur(existe.statut === 'refusee' ? 'Cette membre n\'a pas accepté ta demande.' : 'Une discussion existe déjà avec cette membre.', 409);
  if (!(await limiter(env, `demande:${moi.id}`, 10, 60 * 24))) return erreur('Tu as envoyé beaucoup de demandes aujourd\'hui, réessaie demain.', 429);

  const id = nouvelId();
  const now = maintenant();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO conversations (id, cle_paire, demandeuse_id, destinataire_id, statut, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, cleePaire(moi.id, autreId), moi.id, autreId, 'en_attente', now, now),
    env.DB.prepare('INSERT INTO messages (id, conversation_id, auteur_id, contenu, cree_le) VALUES (?, ?, ?, ?, ?)')
      .bind(nouvelId(), id, moi.id, msg.contenu, now),
    env.DB.prepare('INSERT INTO lectures (conversation_id, utilisatrice_id, lu_le) VALUES (?, ?, ?)').bind(id, moi.id, now),
  ]);
  return json({ ok: true, id });
}

// ---------- Une discussion ----------
export async function lireConversation({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await chargerConversation(env, params.id, moi.id);
  if (!c) return erreur('Discussion introuvable.', 404);
  const autreId = c.demandeuse_id === moi.id ? c.destinataire_id : c.demandeuse_id;
  const autre = await env.DB.prepare('SELECT u.prenom, u.statut, pr.couleur FROM utilisatrices u LEFT JOIN profils pr ON pr.utilisatrice_id = u.id WHERE u.id = ?').bind(autreId).first();
  const { results } = await env.DB.prepare('SELECT id, auteur_id, contenu, cree_le FROM messages WHERE conversation_id = ? ORDER BY cree_le ASC LIMIT 500').bind(c.id).all();
  await marquerLu(env, c.id, moi.id);
  const rel = await relation(env, moi.id, autreId);
  return json({
    conversation: {
      id: c.id, statut: c.statut, demandeRecue: c.destinataire_id === moi.id,
      autre: { id: autreId, prenom: autre?.prenom || 'Membre', couleur: autre?.couleur || couleurPour(autreId), active: autre?.statut === 'validee' },
      jeBloque: rel.jeBloque, bloquee: rel.bloque,
    },
    messages: results.map((m) => ({ id: m.id, deMoi: m.auteur_id === moi.id, contenu: m.contenu, creeLe: m.cree_le })),
  });
}

export async function envoyer({ request, params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await chargerConversation(env, params.id, moi.id);
  if (!c) return erreur('Discussion introuvable.', 404);
  if (c.statut !== 'acceptee') return erreur('La discussion n\'est pas encore ouverte.', 403);
  const autreId = c.demandeuse_id === moi.id ? c.destinataire_id : c.demandeuse_id;
  if (await estBloque(env, moi.id, autreId)) return erreur('Cette discussion est bloquée.', 403);
  const msg = verifierMessage((await lireJson(request))?.contenu);
  if (msg.erreur) return erreur(msg.erreur);
  if (!(await limiter(env, `message:${moi.id}`, 120, 60))) return erreur('Trop de messages, fais une petite pause.', 429);
  const now = maintenant();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO messages (id, conversation_id, auteur_id, contenu, cree_le) VALUES (?, ?, ?, ?, ?)').bind(nouvelId(), c.id, moi.id, msg.contenu, now),
    env.DB.prepare('UPDATE conversations SET maj_le = ? WHERE id = ?').bind(now, c.id),
    // Une discussion masquée par l'autre réapparaît quand elle reçoit un nouveau message.
    env.DB.prepare('UPDATE lectures SET masquee = 0 WHERE conversation_id = ? AND utilisatrice_id = ?').bind(c.id, autreId),
  ]);
  await marquerLu(env, c.id, moi.id);
  return json({ ok: true });
}

export async function repondreDemande({ request, params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await chargerConversation(env, params.id, moi.id);
  if (!c || c.destinataire_id !== moi.id) return erreur('Demande introuvable.', 404);
  if (c.statut !== 'en_attente') return erreur('Tu as déjà répondu à cette demande.', 409);
  const decision = (await lireJson(request))?.decision;
  if (!['accepter', 'refuser'].includes(decision)) return erreur('Décision invalide.');
  await env.DB.prepare('UPDATE conversations SET statut = ?, maj_le = ? WHERE id = ?')
    .bind(decision === 'accepter' ? 'acceptee' : 'refusee', maintenant(), c.id).run();
  return json({ ok: true, statut: decision === 'accepter' ? 'acceptee' : 'refusee' });
}

export async function masquer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const c = await chargerConversation(env, params.id, data.utilisatrice.id);
  if (!c) return erreur('Discussion introuvable.', 404);
  await marquerLu(env, c.id, data.utilisatrice.id, 1);
  return json({ ok: true });
}

export async function bloquer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  if (params.id === moi.id) return erreur('Action impossible.');
  const deja = await env.DB.prepare('SELECT 1 AS x FROM blocages WHERE bloqueuse_id = ? AND bloquee_id = ?').bind(moi.id, params.id).first();
  if (deja) {
    await env.DB.prepare('DELETE FROM blocages WHERE bloqueuse_id = ? AND bloquee_id = ?').bind(moi.id, params.id).run();
    return json({ bloquee: false });
  }
  await env.DB.prepare('INSERT INTO blocages (bloqueuse_id, bloquee_id, cree_le) VALUES (?, ?, ?)').bind(moi.id, params.id, maintenant()).run();
  // Une demande en attente de cette personne est refusée automatiquement.
  await env.DB.prepare("UPDATE conversations SET statut = 'refusee' WHERE cle_paire = ? AND statut = 'en_attente'").bind(cleePaire(moi.id, params.id)).run();
  // Bloquer supprime la connexion et les demandes de connexion entre nous (même clé de paire).
  await env.DB.prepare('DELETE FROM connexions WHERE cle_paire = ?').bind(cleePaire(moi.id, params.id)).run();
  return json({ bloquee: true });
}
