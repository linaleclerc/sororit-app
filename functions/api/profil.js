// Profil de la membre connectée, profils publics des autres membres, activité privée.

import { json, erreur, lireJson, texte, maintenant, DOMAINES } from '../../src/lib/outils.js';
import { relation } from './echanges.js';
import { STATUTS_RECHERCHE, exigerMembre, couleurPour, CATEGORIES, COULEURS } from '../../src/lib/communaute.js';

async function chargerProfil(env, id) {
  const u = await env.DB.prepare(
    `SELECT u.id, u.prenom, u.statut, pr.* FROM utilisatrices u LEFT JOIN profils pr ON pr.utilisatrice_id = u.id WHERE u.id = ?`
  ).bind(id).first();
  if (!u) return null;
  const { results } = await env.DB.prepare('SELECT domaine FROM domaines_utilisatrice WHERE utilisatrice_id = ?').bind(id).all();
  return {
    id: u.id,
    prenom: u.prenom,
    statutCompte: u.statut,
    parcours: u.parcours || '',
    ville: u.ville || '',
    ecole: u.ecole || '',
    statutRecherche: u.statut_recherche || '',
    statutRechercheLabel: STATUTS_RECHERCHE[u.statut_recherche] || '',
    bio: u.bio || '',
    cherche: u.cherche || '',
    propose: u.propose || '',
    competences: u.competences ? u.competences.split(',').filter(Boolean) : [],
    messagesAutorises: u.messages_autorises === null || u.messages_autorises === undefined ? true : !!u.messages_autorises,
    couleur: u.couleur || couleurPour(u.id),
    domaines: results.map((r) => r.domaine),
  };
}

export async function monProfil({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  return json({ profil: await chargerProfil(env, data.utilisatrice.id), statuts: STATUTS_RECHERCHE, domaines: DOMAINES, couleurs: COULEURS });
}

export async function modifierProfil({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  if (!c) return erreur('Données invalides.');
  const prenom = texte(c.prenom, 50);
  if (prenom.length < 2) return erreur('Ton prénom doit faire au moins 2 caractères.');
  const domaines = [...new Set((Array.isArray(c.domaines) ? c.domaines : []).filter((d) => DOMAINES.includes(d)))];
  if (domaines.length === 0 || domaines.length > 5) return erreur('Choisis entre 1 et 5 domaines.');
  const competences = [...new Set(String(c.competences || '').split(',').map((s) => texte(s, 30)).filter((s) => s.length >= 2))].slice(0, 12);
  const now = maintenant();

  await env.DB.batch([
    env.DB.prepare('UPDATE utilisatrices SET prenom = ?, maj_le = ? WHERE id = ?').bind(prenom, now, moi.id),
    env.DB.prepare(
      `INSERT INTO profils (utilisatrice_id, parcours, ville, ecole, statut_recherche, bio, cherche, propose, competences, messages_autorises, couleur, maj_le)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(utilisatrice_id) DO UPDATE SET parcours = excluded.parcours, ville = excluded.ville, ecole = excluded.ecole,
         statut_recherche = excluded.statut_recherche, bio = excluded.bio, cherche = excluded.cherche, propose = excluded.propose,
         competences = excluded.competences, messages_autorises = excluded.messages_autorises, couleur = excluded.couleur, maj_le = excluded.maj_le`
    ).bind(
      moi.id, texte(c.parcours, 100) || null, texte(c.ville, 80) || null, texte(c.ecole, 100) || null,
      STATUTS_RECHERCHE[c.statutRecherche] ? c.statutRecherche : null,
      texte(c.bio, 300) || null, texte(c.cherche, 400) || null, texte(c.propose, 400) || null,
      competences.join(',') || null, c.messagesAutorises === false ? 0 : 1, COULEURS.includes(c.couleur) ? c.couleur : null, now
    ),
    env.DB.prepare('DELETE FROM domaines_utilisatrice WHERE utilisatrice_id = ?').bind(moi.id),
    ...domaines.map((d) => env.DB.prepare('INSERT INTO domaines_utilisatrice (utilisatrice_id, domaine) VALUES (?, ?)').bind(moi.id, d)),
  ]);
  return json({ ok: true, profil: await chargerProfil(env, moi.id) });
}

// Profil public : jamais d'e-mail, d'âge ni de date de naissance.
export async function profilMembre({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const p = await chargerProfil(env, params.id);
  if (!p || p.statutCompte !== 'validee') return erreur('Membre introuvable.', 404);
  delete p.statutCompte;
  const rel = await relation(env, data.utilisatrice.id, p.id);
  p.peutDemander = p.messagesAutorises && !rel.bloque && !rel.conversationId;
  return json({ profil: p, relation: rel });
}

// Activité privée : visible uniquement par l'autrice.
export async function monActivite({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.titre, p.categorie, p.cree_le,
            (SELECT COUNT(*) FROM soutiens s WHERE s.publication_id = p.id) AS soutiens,
            (SELECT COUNT(*) FROM commentaires c WHERE c.publication_id = p.id AND c.masque = 0) AS commentaires
     FROM publications p WHERE p.auteur_id = ? AND p.masquee = 0 ORDER BY p.cree_le DESC LIMIT 100`
  ).bind(moi.id).all();
  return json({
    publications: results.map((r) => ({ ...r, categorieLabel: CATEGORIES[r.categorie] || r.categorie })),
    totaux: {
      publications: results.length,
      soutiens: results.reduce((a, r) => a + r.soutiens, 0),
      commentaires: results.reduce((a, r) => a + r.commentaires, 0),
    },
  });
}
