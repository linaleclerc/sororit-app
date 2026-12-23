// GET /api/notifications : notifications de la membre connectée, calculées à partir des données existantes
// (aucune table dédiée). Règles :
//  - uniquement les 30 derniers jours, 30 notifications au maximum, de la plus récente à la plus ancienne ;
//  - jamais de notification venant d'une personne bloquée (dans un sens ou dans l'autre) ou d'un compte non validé ;
//  - une demande ignorée ou refusée n'est jamais signalée à la demandeuse : seules les demandes
//    au statut « acceptée » lui sont remontées.

import { json } from '../../src/lib/outils.js';
import { exigerMembre, SOUTIENS_VISIBLES } from '../../src/lib/communaute.js';

const JOURS = 30;
const MAXIMUM = 30;

// ?1 = mon identifiant, ?2 = date limite (ISO), ?3 = nombre maximum.
const REQUETE = `
  SELECT n.type, n.ref_id, n.cible_id, n.titre, n.le, n.nombre, u.id AS autre_id, u.prenom
  FROM (
    -- Demande de connexion reçue, en attente
    SELECT 'connexion_recue' AS type, cx.id AS ref_id, NULL AS cible_id, cx.demandeuse_id AS autre_id, NULL AS titre, cx.cree_le AS le, 1 AS nombre
    FROM connexions cx
    WHERE cx.destinataire_id = ?1 AND cx.statut = 'attente' AND cx.cree_le >= ?2
    UNION ALL
    -- Ma demande de connexion acceptée
    SELECT 'connexion_acceptee', cx.id, NULL, cx.destinataire_id, NULL, cx.accepte_le, 1
    FROM connexions cx
    WHERE cx.demandeuse_id = ?1 AND cx.statut = 'acceptee' AND cx.accepte_le >= ?2
    UNION ALL
    -- Demande d'échange reçue, en attente
    SELECT 'echange_recu', c.id, c.id, c.demandeuse_id, NULL, c.cree_le, 1
    FROM conversations c
    WHERE c.destinataire_id = ?1 AND c.statut = 'en_attente' AND c.cree_le >= ?2
    UNION ALL
    -- Ma demande d'échange acceptée. La table ne garde pas la date d'acceptation : on prend le premier
    -- message envoyé après la demande (forcément postérieur à l'acceptation), sinon la date de mise à jour
    -- (qui est alors celle de l'acceptation, puisqu'aucun message n'a suivi).
    SELECT 'echange_accepte', c.id, c.id, c.destinataire_id, NULL,
           COALESCE((SELECT MIN(m.cree_le) FROM messages m WHERE m.conversation_id = c.id AND m.cree_le > c.cree_le), c.maj_le), 1
    FROM conversations c
    WHERE c.demandeuse_id = ?1 AND c.statut = 'acceptee' AND c.maj_le >= ?2
    UNION ALL
    -- Réponse d'une autre membre à une de mes publications
    SELECT 'reponse', co.id, p.id, co.auteur_id, p.titre, co.cree_le, 1
    FROM commentaires co
    JOIN publications p ON p.id = co.publication_id
    WHERE p.auteur_id = ?1 AND co.auteur_id != ?1 AND co.masque = 0 AND p.masquee = 0 AND co.cree_le >= ?2
    UNION ALL
    -- Likes reçus, regroupés par publication. Avec un seul MAX(), SQLite prend les autres colonnes
    -- sur la ligne du maximum : autre_id est donc la dernière personne à avoir liké.
    SELECT 'aime', p.id, p.id, s.utilisatrice_id, p.titre, MAX(s.cree_le), COUNT(*)
    FROM soutiens s
    JOIN publications p ON p.id = s.publication_id
    JOIN utilisatrices us ON us.id = s.utilisatrice_id
    WHERE p.auteur_id = ?1 AND p.masquee = 0 AND s.cree_le >= ?2 AND ${SOUTIENS_VISIBLES}
    GROUP BY p.id
  ) n
  JOIN utilisatrices u ON u.id = n.autre_id AND u.statut = 'validee'
  WHERE n.le >= ?2
    AND NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueuse_id = ?1 AND b.bloquee_id = u.id)
                                                OR (b.bloqueuse_id = u.id AND b.bloquee_id = ?1))
  ORDER BY n.le DESC
  LIMIT ?3`;

export async function onRequestGet({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const limite = new Date(Date.now() - JOURS * 86400 * 1000).toISOString();
  const { results } = await env.DB.prepare(REQUETE).bind(data.utilisatrice.id, limite, MAXIMUM).all();
  return json({
    notifications: results.map((r) => ({
      id: `${r.type}:${r.ref_id}`,
      type: r.type,
      date: r.le,
      personne: { id: r.autre_id, prenom: r.prenom },
      cible: r.cible_id || null,
      titre: r.titre || null,
      nombre: r.nombre,
    })),
  });
}
