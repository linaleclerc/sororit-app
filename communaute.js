// Publications, commentaires, soutiens, enregistrements, tendances et signalements.

import { json, erreur, lireJson, texte, maintenant, nouvelId, DOMAINES } from '../../src/lib/outils.js';
import { limiter } from '../../src/lib/securite.js';
import {
  CATEGORIES, MOTIFS_SIGNALEMENT, exigerMembre, nettoyerTags, SELECT_PUBLICATION, vuePublication, couleurPour,
} from '../../src/lib/communaute.js';
import { CONTRATS, MODES, FORMATS, THEMES } from './agenda.js';

const PAR_PAGE = 20;

// ---------- Liste des publications ----------
// vue = pour-toi | recent | une | nouvelles-voix | enregistrees | moi | membre
export async function listerPublications({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const p = new URL(request.url).searchParams;
  const vue = p.get('vue') || 'pour-toi';
  const page = Math.max(0, Math.min(50, parseInt(p.get('page') || '0', 10) || 0));
  const q = texte(p.get('q'), 80).toLowerCase();
  const categorie = p.get('categorie');
  const tag = texte(p.get('tag'), 30).toLowerCase();

  const conditions = [];
  const valeurs = [moi.id]; // ?1
  const ajouter = (sql, valeur) => { valeurs.push(valeur); conditions.push(sql.replace('?', `?${valeurs.length}`)); };

  if (q) {
    valeurs.push(`%${q}%`);
    const n = valeurs.length;
    conditions.push(`(LOWER(p.titre) LIKE ?${n} OR LOWER(p.contenu) LIKE ?${n} OR LOWER(p.tags) LIKE ?${n})`);
  }
  if (CATEGORIES[categorie]) ajouter('p.categorie = ?', categorie);
  if (tag) ajouter("(',' || p.tags || ',') LIKE ?", `%,${tag},%`);

  let ordre = 'p.cree_le DESC';
  let limite = PAR_PAGE;
  if (vue === 'pour-toi') {
    // D'abord les publications des domaines choisis par la membre, puis les autres, toujours des plus récentes aux plus anciennes.
    ordre = `(p.domaine IN (SELECT domaine FROM domaines_utilisatrice WHERE utilisatrice_id = ?1)) DESC, p.cree_le DESC`;
  } else if (vue === 'une') {
    conditions.push('p.a_la_une_le IS NOT NULL');
    ordre = 'p.a_la_une_le DESC';
    limite = 5;
  } else if (vue === 'nouvelles-voix') {
    // Première publication de membres arrivées récemment.
    conditions.push(`p.cree_le = (SELECT MIN(p2.cree_le) FROM publications p2 WHERE p2.auteur_id = p.auteur_id)`);
    ajouter('u.cree_le > ?', new Date(Date.now() - 30 * 86_400_000).toISOString());
    limite = 4;
  } else if (vue === 'enregistrees') {
    conditions.push('EXISTS (SELECT 1 FROM enregistrements e2 WHERE e2.publication_id = p.id AND e2.utilisatrice_id = ?1)');
  } else if (vue === 'moi') {
    conditions.push('p.auteur_id = ?1');
  } else if (vue === 'membre') {
    ajouter('p.auteur_id = ?', texte(p.get('id'), 60));
  }

  const sql = `${SELECT_PUBLICATION}${conditions.length ? ' AND ' + conditions.join(' AND ') : ''}
    ORDER BY ${ordre} LIMIT ${limite + 1} OFFSET ${page * limite}`;
  const { results } = await env.DB.prepare(sql).bind(...valeurs).all();
  return json({
    publications: results.slice(0, limite).map((r) => vuePublication(r, moi)),
    suite: results.length > limite,
  });
}

// ---------- Créer une publication ----------
export async function creerPublication({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  if (!c) return erreur('Données invalides.');
  const titre = texte(c.titre, 140);
  const contenu = texte(c.contenu, 5000);
  const categorie = CATEGORIES[c.categorie] ? c.categorie : null;
  const domaine = DOMAINES.includes(c.domaine) ? c.domaine : null;
  if (!categorie) return erreur('Choisis un format de partage.');
  if (titre.length < 5) return erreur('Ajoute un titre (5 caractères minimum).');
  if (contenu.length < 20) return erreur('Ton message doit faire au moins 20 caractères.');
  if (!(await limiter(env, `publier:${moi.id}`, 10, 60))) return erreur('Tu as beaucoup publié, réessaie dans une heure.', 429);

  const id = nouvelId();
  const now = maintenant();
  await env.DB.prepare(
    `INSERT INTO publications (id, auteur_id, categorie, domaine, titre, contenu, tags, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, moi.id, categorie, domaine, titre, contenu, nettoyerTags(c.tags).join(','), now, now).run();
  return json({ ok: true, id });
}

// ---------- Une publication et ses commentaires ----------
export async function lirePublication({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const r = await env.DB.prepare(`${SELECT_PUBLICATION} AND p.id = ?2`).bind(moi.id, params.id).first();
  if (!r) return erreur('Publication introuvable.', 404);
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.auteur_id, c.contenu, c.cree_le, u.prenom, pr.couleur
     FROM commentaires c JOIN utilisatrices u ON u.id = c.auteur_id AND u.statut = 'validee'
     LEFT JOIN profils pr ON pr.utilisatrice_id = c.auteur_id
     WHERE c.publication_id = ? AND c.masque = 0 ORDER BY c.cree_le ASC LIMIT 200`
  ).bind(params.id).all();
  return json({
    publication: vuePublication(r, moi),
    commentaires: results.map((c) => ({
      id: c.id,
      auteur: { id: c.auteur_id, prenom: c.prenom, couleur: c.couleur || couleurPour(c.auteur_id) },
      contenu: c.contenu,
      creeLe: c.cree_le,
      estAutrice: c.auteur_id === moi.id,
    })),
  });
}

async function publicationVisible(env, id) {
  return env.DB.prepare(
    `SELECT p.id, p.auteur_id FROM publications p JOIN utilisatrices u ON u.id = p.auteur_id AND u.statut = 'validee' WHERE p.id = ? AND p.masquee = 0`
  ).bind(id).first();
}

export async function supprimerPublication({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const p = await env.DB.prepare('SELECT auteur_id FROM publications WHERE id = ?').bind(params.id).first();
  if (!p) return erreur('Publication introuvable.', 404);
  if (p.auteur_id !== moi.id && moi.role !== 'admin') return erreur('Tu ne peux supprimer que tes publications.', 403);
  await env.DB.prepare('DELETE FROM publications WHERE id = ?').bind(params.id).run();
  return json({ ok: true });
}

// ---------- Commentaires ----------
export async function commenter({ request, params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  const contenu = texte(c?.contenu, 2000);
  if (contenu.length < 2) return erreur('Ton commentaire est vide.');
  if (!(await publicationVisible(env, params.id))) return erreur('Publication introuvable.', 404);
  if (!(await limiter(env, `commenter:${moi.id}`, 40, 60))) return erreur('Trop de commentaires, réessaie dans une heure.', 429);
  const id = nouvelId();
  await env.DB.prepare('INSERT INTO commentaires (id, publication_id, auteur_id, contenu, cree_le) VALUES (?, ?, ?, ?, ?)')
    .bind(id, params.id, moi.id, contenu, maintenant()).run();
  return json({ ok: true, id });
}

export async function supprimerCommentaire({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await env.DB.prepare('SELECT auteur_id FROM commentaires WHERE id = ?').bind(params.id).first();
  if (!c) return erreur('Commentaire introuvable.', 404);
  if (c.auteur_id !== moi.id && moi.role !== 'admin') return erreur('Tu ne peux supprimer que tes commentaires.', 403);
  await env.DB.prepare('DELETE FROM commentaires WHERE id = ?').bind(params.id).run();
  return json({ ok: true });
}

// ---------- Soutien et enregistrement (bascule) ----------
async function basculer(env, table, publicationId, moiId) {
  const existe = await env.DB.prepare(`SELECT 1 AS x FROM ${table} WHERE publication_id = ? AND utilisatrice_id = ?`).bind(publicationId, moiId).first();
  if (existe) {
    await env.DB.prepare(`DELETE FROM ${table} WHERE publication_id = ? AND utilisatrice_id = ?`).bind(publicationId, moiId).run();
    return false;
  }
  await env.DB.prepare(`INSERT INTO ${table} (publication_id, utilisatrice_id, cree_le) VALUES (?, ?, ?)`).bind(publicationId, moiId, maintenant()).run();
  return true;
}

export async function soutenir({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  if (!(await publicationVisible(env, params.id))) return erreur('Publication introuvable.', 404);
  return json({ soutenue: await basculer(env, 'soutiens', params.id, data.utilisatrice.id) });
}

export async function enregistrer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  if (!(await publicationVisible(env, params.id))) return erreur('Publication introuvable.', 404);
  return json({ enregistree: await basculer(env, 'enregistrements', params.id, data.utilisatrice.id) });
}

// ---------- Tendances : sujets les plus utilisés sur 48 h, sans chiffres ----------
export async function tendances({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const max = Math.min(15, parseInt(new URL(request.url).searchParams.get('max') || '8', 10) || 8);
  const compter = async (heures) => {
    const { results } = await env.DB.prepare(
      `SELECT p.tags FROM publications p JOIN utilisatrices u ON u.id = p.auteur_id AND u.statut = 'validee'
       WHERE p.masquee = 0 AND p.tags != '' AND p.cree_le > ? LIMIT 1000`
    ).bind(new Date(Date.now() - heures * 3_600_000).toISOString()).all();
    const compte = new Map();
    for (const r of results) for (const t of r.tags.split(',')) if (t) compte.set(t, (compte.get(t) || 0) + 1);
    return [...compte.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  };
  // Les sujets des dernières 48 h d'abord. S'il y en a peu, on complète avec ceux de la semaine.
  let tags = await compter(48);
  if (tags.length < max) tags = [...new Set([...tags, ...(await compter(24 * 7))])];
  return json({ tags: tags.slice(0, max) });
}

// ---------- Signalements ----------
export async function signaler({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  const type = c?.type;
  const cible = texte(c?.id, 60);
  const motif = MOTIFS_SIGNALEMENT[c?.motif] ? c.motif : null;
  if (!['publication', 'commentaire', 'membre', 'opportunite', 'evenement', 'conversation'].includes(type) || !cible) return erreur('Signalement invalide.');
  if (!motif) return erreur('Choisis un motif.');
  if (type === 'conversation') {
    const conv = await env.DB.prepare('SELECT 1 AS x FROM conversations WHERE id = ? AND (demandeuse_id = ? OR destinataire_id = ?)').bind(cible, moi.id, moi.id).first();
    if (!conv) return erreur('Discussion introuvable.', 404);
  }
  if (!(await limiter(env, `signaler:${moi.id}`, 20, 60))) return erreur('Trop de signalements, réessaie plus tard.', 429);
  await env.DB.prepare(
    `INSERT INTO signalements (id, type, cible_id, auteur_id, motif, details, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(type, cible_id, auteur_id) DO NOTHING`
  ).bind(nouvelId(), type, cible, moi.id, motif, texte(c?.details, 500) || null, maintenant()).run();
  return json({ ok: true });
}

export function listes({ data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  return json({ categories: CATEGORIES, motifs: MOTIFS_SIGNALEMENT, domaines: DOMAINES, contrats: CONTRATS, modes: MODES, formats: FORMATS, themes: THEMES });
}
