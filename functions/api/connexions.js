// Connexions entre membres, avec acceptation (pas d'abonnement).
// Règles :
//  - une demande ignorée reste « Demande envoyée » pour la demandeuse : elle ne sait jamais qu'elle a été ignorée
//    et ne peut pas en renvoyer une (la ligne reste en base avec le statut 'refusee') ;
//  - la liste et le nombre de connexions ne sont renvoyés qu'à la personne concernée, jamais pour une autre membre ;
//  - bloquer supprime la connexion et les demandes entre les deux (voir bloquer() dans echanges.js).

import { json, erreur, maintenant, nouvelId } from '../../src/lib/outils.js';
import { limiter } from '../../src/lib/securite.js';
import { exigerMembre, couleurPour } from '../../src/lib/communaute.js';
import { estBloque } from './echanges.js';

export const clePaireConnexion = (a, b) => [a, b].sort().join(':');

const lireLigne = (env, moiId, autreId) =>
  env.DB.prepare('SELECT * FROM connexions WHERE cle_paire = ?').bind(clePaireConnexion(moiId, autreId)).first();

// État vu par moi : aucune | envoyee | recue | connectees
function etatDepuisLigne(ligne, moiId) {
  if (!ligne) return 'aucune';
  if (ligne.statut === 'acceptee') return 'connectees';
  if (ligne.demandeuse_id === moiId) return 'envoyee'; // en attente OU ignorée : toujours « envoyée » pour elle
  if (ligne.statut === 'attente') return 'recue';
  return 'aucune'; // j'avais ignoré sa demande : je peux encore me connecter (cela l'accepte)
}

export async function etatConnexion(env, moiId, autreId) {
  return etatDepuisLigne(await lireLigne(env, moiId, autreId), moiId);
}

async function verifierAutre(env, moi, autreId) {
  if (!autreId || autreId === moi.id) return erreur('Action impossible.');
  const autre = await env.DB.prepare("SELECT id FROM utilisatrices WHERE id = ? AND statut = 'validee'").bind(autreId).first();
  if (!autre) return erreur('Membre introuvable.', 404);
  if (await estBloque(env, moi.id, autreId)) return erreur('Action impossible.', 403);
  return null;
}

// POST /api/membres/:id/connexion : « Se connecter »
export async function demander({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const probleme = await verifierAutre(env, moi, params.id);
  if (probleme) return probleme;

  const ligne = await lireLigne(env, moi.id, params.id);
  if (ligne) {
    // Elle m'avait demandé (en attente ou ignorée) : me connecter revient à accepter.
    if (ligne.destinataire_id === moi.id && ligne.statut !== 'acceptee') {
      await env.DB.prepare("UPDATE connexions SET statut = 'acceptee', accepte_le = ? WHERE id = ?").bind(maintenant(), ligne.id).run();
      return json({ etat: 'connectees' });
    }
    // Déjà connectées, ou demande déjà envoyée (même ignorée) : rien ne change.
    return json({ etat: etatDepuisLigne(ligne, moi.id) });
  }

  if (!(await limiter(env, `connexion:${moi.id}`, 20, 60))) return erreur('Trop de demandes de connexion, réessaie dans une heure.', 429);
  await env.DB.prepare(
    `INSERT INTO connexions (id, cle_paire, demandeuse_id, destinataire_id, statut, cree_le) VALUES (?, ?, ?, ?, 'attente', ?)
     ON CONFLICT(cle_paire) DO NOTHING`
  ).bind(nouvelId(), clePaireConnexion(moi.id, params.id), moi.id, params.id, maintenant()).run();
  return json({ etat: await etatConnexion(env, moi.id, params.id) });
}

// POST /api/membres/:id/connexion/retirer : annuler ma demande, ou retirer une connexion acceptée
export async function retirer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const ligne = await lireLigne(env, moi.id, params.id);
  if (ligne && (ligne.statut === 'acceptee' || ligne.demandeuse_id === moi.id)) {
    await env.DB.prepare('DELETE FROM connexions WHERE id = ?').bind(ligne.id).run();
  }
  return json({ etat: await etatConnexion(env, moi.id, params.id) });
}

// POST /api/membres/:id/connexion/accepter
export async function accepter({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const probleme = await verifierAutre(env, moi, params.id);
  if (probleme) return probleme;
  await env.DB.prepare(
    "UPDATE connexions SET statut = 'acceptee', accepte_le = ? WHERE cle_paire = ? AND destinataire_id = ? AND statut IN ('attente', 'refusee')"
  ).bind(maintenant(), clePaireConnexion(moi.id, params.id), moi.id).run();
  return json({ etat: await etatConnexion(env, moi.id, params.id) });
}

// POST /api/membres/:id/connexion/ignorer : la demandeuse n'en saura rien
export async function ignorer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  await env.DB.prepare(
    "UPDATE connexions SET statut = 'refusee' WHERE cle_paire = ? AND destinataire_id = ? AND statut = 'attente'"
  ).bind(clePaireConnexion(moi.id, params.id), moi.id).run();
  return json({ etat: await etatConnexion(env, moi.id, params.id) });
}

// GET /api/connexions : MES demandes reçues et MES connexions. Aucune route ne donne celles d'une autre membre.
const COLONNES_MEMBRE = `u.id, u.prenom, pr.parcours, pr.couleur,
  (SELECT GROUP_CONCAT(d.domaine) FROM domaines_utilisatrice d WHERE d.utilisatrice_id = u.id) AS domaines`;
const SANS_BLOCAGE = `NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueuse_id = ?1 AND b.bloquee_id = u.id)
                                                       OR (b.bloqueuse_id = u.id AND b.bloquee_id = ?1))`;
const vueMembre = (r) => ({
  id: r.id,
  prenom: r.prenom,
  parcours: r.parcours || '',
  couleur: r.couleur || couleurPour(r.id),
  domaines: r.domaines ? r.domaines.split(',').filter(Boolean) : [],
});

// GET /api/connexions/compteur : nombre de MES demandes reçues en attente (pastille du menu).
export async function compteurDemandes({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM connexions cx
     JOIN utilisatrices u ON u.id = cx.demandeuse_id AND u.statut = 'validee'
     WHERE cx.destinataire_id = ?1 AND cx.statut = 'attente' AND ${SANS_BLOCAGE}`
  ).bind(data.utilisatrice.id).first();
  return json({ demandes: r.n });
}

export async function mesConnexions({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const demandes = await env.DB.prepare(
    `SELECT ${COLONNES_MEMBRE}
     FROM connexions cx
     JOIN utilisatrices u ON u.id = cx.demandeuse_id AND u.statut = 'validee'
     LEFT JOIN profils pr ON pr.utilisatrice_id = u.id
     WHERE cx.destinataire_id = ?1 AND cx.statut = 'attente' AND ${SANS_BLOCAGE}
     ORDER BY cx.cree_le DESC LIMIT 200`
  ).bind(moi.id).all();
  const connexions = await env.DB.prepare(
    `SELECT ${COLONNES_MEMBRE}
     FROM connexions cx
     JOIN utilisatrices u ON u.id = CASE WHEN cx.demandeuse_id = ?1 THEN cx.destinataire_id ELSE cx.demandeuse_id END
                         AND u.statut = 'validee'
     LEFT JOIN profils pr ON pr.utilisatrice_id = u.id
     WHERE (cx.demandeuse_id = ?1 OR cx.destinataire_id = ?1) AND cx.statut = 'acceptee' AND ${SANS_BLOCAGE}
     ORDER BY u.prenom COLLATE NOCASE LIMIT 1000`
  ).bind(moi.id).all();
  return json({
    demandes: demandes.results.map(vueMembre),
    connexions: connexions.results.map(vueMembre),
    nombre: connexions.results.length,
  });
}
