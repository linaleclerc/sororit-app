// Parcours structuré du profil : formations, expériences, projets.
// Chaque membre ne lit et ne modifie que ses propres entrées ici ;
// les entrées d'une autre membre sont renvoyées par profilMembre (profil.js), qui applique déjà les règles de blocage.

import { json, erreur, lireJson, texte, maintenant, nouvelId } from '../../src/lib/outils.js';
import { limiter } from '../../src/lib/securite.js';
import { exigerMembre } from '../../src/lib/communaute.js';

export const TYPES_PARCOURS = ['formation', 'experience', 'projet'];
export const CONTRATS_PARCOURS = { stage: 'Stage', alternance: 'Alternance', emploi: 'Emploi', benevolat: 'Bénévolat' };
const MAX_ENTREES = 30;

// Mois et année au format AAAA-MM, ou null.
function moisAnnee(v) {
  const s = texte(v, 7);
  if (!s) return null;
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(s);
  if (!m) return undefined;
  const annee = Number(m[1]);
  return annee >= 1950 && annee <= 2100 ? s : undefined;
}

function lienValide(v) {
  const s = texte(v, 300);
  if (!s) return null;
  if (!s.startsWith('https://')) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname ? s : undefined;
  } catch {
    return undefined;
  }
}

// Vérifie et nettoie une entrée envoyée par le formulaire.
function lireEntree(c) {
  if (!c || !TYPES_PARCOURS.includes(c.type)) return { erreur: 'Type d\'entrée invalide.' };
  const titre = texte(c.titre, 120);
  if (titre.length < 2) return { erreur: c.type === 'formation' ? 'Indique le diplôme ou la formation.' : c.type === 'experience' ? 'Indique le poste.' : 'Indique le nom du projet.' };
  const debut = c.type === 'projet' ? null : moisAnnee(c.debut);
  const fin = c.type === 'projet' ? null : moisAnnee(c.fin);
  if (debut === undefined || fin === undefined) return { erreur: 'Date invalide : choisis le mois et l\'année.' };
  if (debut && fin && fin < debut) return { erreur: 'La date de fin est avant la date de début.' };
  if (fin && !debut) return { erreur: 'Ajoute aussi la date de début.' };
  const lien = c.type === 'projet' ? lienValide(c.lien) : null;
  if (lien === undefined) return { erreur: 'Le lien doit être une adresse complète commençant par https://' };
  return {
    entree: {
      type: c.type,
      titre,
      organisme: c.type === 'projet' ? null : texte(c.organisme, 120) || null,
      contrat: c.type === 'experience' && CONTRATS_PARCOURS[c.contrat] ? c.contrat : null,
      debut,
      fin,
      description: c.type === 'formation' ? null : texte(c.description, 600) || null,
      lien,
    },
  };
}

// De la plus récente à la plus ancienne : « en cours » d'abord, puis par date de fin, puis de début.
export async function listerEntrees(env, utilisatriceId) {
  const { results } = await env.DB.prepare(
    `SELECT id, type, titre, organisme, contrat, debut, fin, description, lien
     FROM parcours_entrees WHERE utilisatrice_id = ?
     ORDER BY CASE WHEN debut IS NOT NULL AND fin IS NULL THEN '9999-99' ELSE COALESCE(fin, debut, substr(cree_le, 1, 7)) END DESC,
              COALESCE(debut, '') DESC, cree_le DESC
     LIMIT ${MAX_ENTREES}`
  ).bind(utilisatriceId).all();
  return results;
}

// GET /api/parcours : mes entrées
export async function mesEntrees({ env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  return json({ entrees: await listerEntrees(env, data.utilisatrice.id), contrats: CONTRATS_PARCOURS });
}

// POST /api/parcours : ajouter une entrée
export async function ajouter({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const { entree: e, erreur: msg } = lireEntree(await lireJson(request));
  if (msg) return erreur(msg);
  if (!(await limiter(env, `parcours:${moi.id}`, 60, 60))) return erreur('Trop de modifications, réessaie dans une heure.', 429);
  const nb = await env.DB.prepare('SELECT COUNT(*) AS n FROM parcours_entrees WHERE utilisatrice_id = ?').bind(moi.id).first();
  if (nb.n >= MAX_ENTREES) return erreur(`Tu as atteint le maximum de ${MAX_ENTREES} entrées.`);
  const id = nouvelId();
  await env.DB.prepare(
    `INSERT INTO parcours_entrees (id, utilisatrice_id, type, titre, organisme, contrat, debut, fin, description, lien, cree_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, moi.id, e.type, e.titre, e.organisme, e.contrat, e.debut, e.fin, e.description, e.lien, maintenant()).run();
  return json({ ok: true, id });
}

// POST /api/parcours/:id : modifier une de mes entrées (le type ne change pas)
export async function modifier({ request, params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const existante = await env.DB.prepare('SELECT type FROM parcours_entrees WHERE id = ? AND utilisatrice_id = ?').bind(params.id, moi.id).first();
  if (!existante) return erreur('Entrée introuvable.', 404);
  const corps = await lireJson(request);
  const { entree: e, erreur: msg } = lireEntree(corps ? { ...corps, type: existante.type } : null);
  if (msg) return erreur(msg);
  if (!(await limiter(env, `parcours:${moi.id}`, 60, 60))) return erreur('Trop de modifications, réessaie dans une heure.', 429);
  await env.DB.prepare(
    `UPDATE parcours_entrees SET titre = ?, organisme = ?, contrat = ?, debut = ?, fin = ?, description = ?, lien = ?
     WHERE id = ? AND utilisatrice_id = ?`
  ).bind(e.titre, e.organisme, e.contrat, e.debut, e.fin, e.description, e.lien, params.id, moi.id).run();
  return json({ ok: true });
}

// POST /api/parcours/:id/supprimer
export async function supprimer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  await env.DB.prepare('DELETE FROM parcours_entrees WHERE id = ? AND utilisatrice_id = ?').bind(params.id, moi.id).run();
  return json({ ok: true });
}
