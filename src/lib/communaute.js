// Données et règles communes à la partie communauté (publications, profils, modération).

import { erreur, texte } from './outils.js';

export const CATEGORIES = {
  entraide: "Demande d'entraide",
  projet: 'Projet / Collaboration',
  conseil: 'Conseil & REX',
  experience: 'Expérience',
  avis: 'Avis',
  ressource: 'Ressource',
  victoire: 'Victoire',
  encouragement: 'Encouragement',
};

export const STATUTS_RECHERCHE = {
  alternance: "En recherche d'alternance",
  stage: 'En recherche de stage',
  emploi: "En recherche d'emploi",
  poste: 'En poste',
  etudes: 'En études',
  dispo: 'Disponible pour échanger',
};

export const MOTIFS_SIGNALEMENT = {
  irrespect: 'Propos irrespectueux ou harcèlement',
  discrimination: 'Propos discriminants',
  spam: 'Spam ou publicité',
  faux_compte: 'Faux compte ou personne extérieure',
  donnees: 'Informations personnelles partagées',
  autre: 'Autre',
};

export const COULEURS = ['#b08aca', '#ad9070', '#d6a1bb', '#81abc2', '#88d588', '#bf85bf', '#c96b93', '#7d8fd1', '#e0a458', '#6fb5a8'];

export function couleurPour(id) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COULEURS[h % COULEURS.length];
}

// Toutes les routes de la communauté sont réservées aux comptes validés.
export function exigerMembre(data) {
  const u = data.utilisatrice;
  if (!u) return erreur('Connecte-toi d\'abord.', 401);
  if (u.statut !== 'validee') return erreur('Ton compte n\'est pas encore validé.', 403);
  return null;
}

export function nettoyerTags(brut) {
  const liste = Array.isArray(brut) ? brut : String(brut || '').split(',');
  const tags = liste
    .map((t) => texte(String(t), 40).toLowerCase().replace(/^#+/, '').replace(/[^\p{L}\p{N}+#.\- ]/gu, '').trim().slice(0, 30))
    .filter((t) => t.length >= 2);
  return [...new Set(tags)].slice(0, 5);
}

export const listeTags = (t) => (t ? t.split(',').filter(Boolean) : []);

// Colonnes communes pour afficher une publication avec son autrice.
export const SELECT_PUBLICATION = `
  SELECT p.id, p.auteur_id, p.categorie, p.domaine, p.titre, p.contenu, p.tags, p.a_la_une_le, p.cree_le,
         u.prenom, pr.parcours, pr.ville, pr.couleur,
         EXISTS (SELECT 1 FROM soutiens s WHERE s.publication_id = p.id AND s.utilisatrice_id = ?1) AS soutenue,
         EXISTS (SELECT 1 FROM enregistrements e WHERE e.publication_id = p.id AND e.utilisatrice_id = ?1) AS enregistree
  FROM publications p
  JOIN utilisatrices u ON u.id = p.auteur_id AND u.statut = 'validee'
  LEFT JOIN profils pr ON pr.utilisatrice_id = p.auteur_id
  WHERE p.masquee = 0`;

// Likes comptés et listés pour l'autrice d'une publication (alias : s = soutiens, us = utilisatrices, p = publications).
// Son propre like, les comptes non validés et les personnes bloquées (dans un sens ou dans l'autre) n'y figurent pas.
export const SOUTIENS_VISIBLES = `us.statut = 'validee' AND s.utilisatrice_id != p.auteur_id
  AND NOT EXISTS (SELECT 1 FROM blocages bs WHERE (bs.bloqueuse_id = p.auteur_id AND bs.bloquee_id = s.utilisatrice_id)
                                               OR (bs.bloqueuse_id = s.utilisatrice_id AND bs.bloquee_id = p.auteur_id))`;

// Total des likes, uniquement pour les publications dont « moi » est l'autrice : { id: total }.
export async function totauxSoutiens(env, lignes, moi) {
  const ids = lignes.filter((r) => r.auteur_id === moi.id).map((r) => r.id);
  if (!ids.length) return {};
  const { results } = await env.DB.prepare(
    `SELECT s.publication_id AS id, COUNT(*) AS n
     FROM soutiens s JOIN publications p ON p.id = s.publication_id JOIN utilisatrices us ON us.id = s.utilisatrice_id
     WHERE p.auteur_id = ?1 AND s.publication_id IN (${ids.map((_, i) => `?${i + 2}`).join(', ')}) AND ${SOUTIENS_VISIBLES}
     GROUP BY s.publication_id`
  ).bind(moi.id, ...ids).all();
  return Object.fromEntries([...ids.map((id) => [id, 0]), ...results.map((r) => [r.id, r.n])]);
}

// « totaux » vient de totauxSoutiens : le champ soutiens n'existe donc que pour l'autrice.
// Les autres savent seulement si elles ont liké ou non (soutenue).
export function vuePublication(r, moi, totaux = {}) {
  return {
    id: r.id,
    auteur: {
      id: r.auteur_id,
      prenom: r.prenom,
      parcours: r.parcours || null,
      ville: r.ville || null,
      couleur: r.couleur || couleurPour(r.auteur_id),
    },
    categorie: r.categorie,
    categorieLabel: CATEGORIES[r.categorie] || r.categorie,
    domaine: r.domaine,
    titre: r.titre,
    contenu: r.contenu,
    tags: listeTags(r.tags),
    creeLe: r.cree_le,
    aLaUne: !!r.a_la_une_le,
    estAutrice: r.auteur_id === moi.id,
    soutenue: !!r.soutenue,
    enregistree: !!r.enregistree,
    ...(r.auteur_id === moi.id ? { soutiens: totaux[r.id] || 0 } : {}),
  };
}
