// Étape 3 : opportunités (stages, alternances, emplois...) et événements.

import { json, erreur, lireJson, texte, maintenant, nouvelId, DOMAINES } from '../../src/lib/outils.js';
import { limiter } from '../../src/lib/securite.js';
import { exigerMembre, nettoyerTags, listeTags, couleurPour } from '../../src/lib/communaute.js';

export const CONTRATS = {
  stage: 'Stage', alternance: 'Alternance', cdi: 'CDI', cdd: 'CDD', freelance: 'Freelance / mission',
  benevolat: 'Bénévolat', bourse: 'Bourse / programme', autre: 'Autre',
};
export const MODES = { 'sur-site': 'Sur site', hybride: 'Hybride', remote: 'Full remote' };
export const FORMATS = { online: 'En ligne', presentiel: 'Présentiel' };
export const THEMES = {
  atelier: 'Atelier pratique', 'table-ronde': 'Table ronde', networking: 'Networking', conference: 'Conférence',
  webinaire: 'Webinaire', salon: 'Salon / forum', hackathon: 'Hackathon', autre: 'Autre',
};
const PAR_PAGE = 20;

function lienValide(lien) {
  if (!lien) return null;
  try {
    const u = new URL(lien);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString().slice(0, 500) : undefined;
  } catch {
    return undefined;
  }
}

function auteurDe(r) {
  return { id: r.auteur_id, prenom: r.prenom, couleur: r.couleur || couleurPour(r.auteur_id) };
}

// Ajoute un filtre texte sur plusieurs colonnes avec des paramètres numérotés.
function filtres(valeurs, conditions, p, colonnesRecherche, colonneLieu) {
  const ajouter = (sql, v) => { valeurs.push(v); conditions.push(sql.replaceAll('?', `?${valeurs.length}`)); };
  const q = texte(p.get('q'), 80).toLowerCase();
  if (q) ajouter(`(${colonnesRecherche.map((c) => `LOWER(${c}) LIKE ?`).join(' OR ')})`, `%${q}%`);
  const lieu = texte(p.get('lieu'), 80).toLowerCase();
  if (lieu) ajouter(`(LOWER(${colonneLieu}) LIKE ? OR LOWER(x.pays) LIKE ?)`, `%${lieu}%`);
  const domaine = p.get('domaine');
  if (domaine === 'mes-domaines') conditions.push('x.domaine IN (SELECT domaine FROM domaines_utilisatrice WHERE utilisatrice_id = ?1)');
  else if (DOMAINES.includes(domaine)) ajouter('x.domaine = ?', domaine);
  return ajouter;
}

// Filtre « proposé par » : auteur=moi, ou l'id d'une membre (onglets de sa fiche).
// Rien n'est renvoyé si l'une a bloqué l'autre, comme pour ses publications.
function filtreAutrice(p, conditions, ajouter) {
  const auteur = texte(p.get('auteur'), 60);
  if (!auteur) return;
  if (auteur === 'moi') { conditions.push('x.auteur_id = ?1'); return; }
  ajouter('x.auteur_id = ?', auteur);
  conditions.push(`NOT EXISTS (SELECT 1 FROM blocages b WHERE (b.bloqueuse_id = ?1 AND b.bloquee_id = x.auteur_id)
                                                        OR (b.bloqueuse_id = x.auteur_id AND b.bloquee_id = ?1))`);
}

// ---------- Opportunités ----------
export async function listerOpportunites({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const p = new URL(request.url).searchParams;
  const page = Math.max(0, Math.min(50, parseInt(p.get('page') || '0', 10) || 0));
  const valeurs = [moi.id];
  const conditions = ['x.masquee = 0'];
  const ajouter = filtres(valeurs, conditions, p, ['x.titre', 'x.organisation', 'x.description', 'x.tags'], 'x.ville');
  if (CONTRATS[p.get('contrat')]) ajouter('x.contrat = ?', p.get('contrat'));
  if (MODES[p.get('mode')]) ajouter('x.mode = ?', p.get('mode'));
  filtreAutrice(p, conditions, ajouter);
  // Offres expirées masquées (date limite dépassée).
  ajouter("(x.date_limite IS NULL OR x.date_limite >= ?)", maintenant().slice(0, 10));

  const { results } = await env.DB.prepare(
    `SELECT x.*, u.prenom, pr.couleur FROM opportunites x
     JOIN utilisatrices u ON u.id = x.auteur_id AND u.statut = 'validee'
     LEFT JOIN profils pr ON pr.utilisatrice_id = x.auteur_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY (x.domaine IN (SELECT domaine FROM domaines_utilisatrice WHERE utilisatrice_id = ?1)) DESC, x.cree_le DESC
     LIMIT ${PAR_PAGE + 1} OFFSET ${page * PAR_PAGE}`
  ).bind(...valeurs).all();
  return json({
    opportunites: results.slice(0, PAR_PAGE).map((r) => ({
      id: r.id, titre: r.titre, organisation: r.organisation, contrat: r.contrat, contratLabel: CONTRATS[r.contrat],
      domaine: r.domaine, pays: r.pays, ville: r.ville, mode: r.mode, modeLabel: MODES[r.mode],
      description: r.description, lien: r.lien, dateLimite: r.date_limite, tags: listeTags(r.tags), creeLe: r.cree_le,
      auteur: auteurDe(r), estAutrice: r.auteur_id === moi.id,
    })),
    suite: results.length > PAR_PAGE,
  });
}

export async function creerOpportunite({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  if (!c) return erreur('Données invalides.');
  const titre = texte(c.titre, 140);
  const organisation = texte(c.organisation, 120);
  const description = texte(c.description, 4000);
  const lien = lienValide(texte(c.lien, 500));
  const dateLimite = /^\d{4}-\d{2}-\d{2}$/.test(c.dateLimite || '') ? c.dateLimite : null;
  if (titre.length < 5) return erreur('Ajoute un intitulé (5 caractères minimum).');
  if (organisation.length < 2) return erreur('Indique l\'entreprise ou l\'organisme.');
  if (!CONTRATS[c.contrat]) return erreur('Choisis un type de contrat.');
  if (!MODES[c.mode]) return erreur('Choisis un mode de travail.');
  if (description.length < 20) return erreur('Décris l\'offre en quelques lignes (20 caractères minimum).');
  if (lien === undefined) return erreur('Le lien doit commencer par https://');
  if (!(await limiter(env, `opportunite:${moi.id}`, 10, 60 * 24))) return erreur('Tu as partagé beaucoup d\'offres aujourd\'hui, réessaie demain.', 429);
  const id = nouvelId();
  await env.DB.prepare(
    `INSERT INTO opportunites (id, auteur_id, titre, organisation, contrat, domaine, pays, ville, mode, description, lien, date_limite, tags, cree_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, moi.id, titre, organisation, c.contrat, DOMAINES.includes(c.domaine) ? c.domaine : null,
    texte(c.pays, 60) || null, texte(c.ville, 80) || null, c.mode, description, lien, dateLimite,
    nettoyerTags(c.tags).join(','), maintenant()).run();
  return json({ ok: true, id });
}

// ---------- Événements ----------
export async function listerEvenements({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const p = new URL(request.url).searchParams;
  const page = Math.max(0, Math.min(50, parseInt(p.get('page') || '0', 10) || 0));
  const valeurs = [moi.id];
  const conditions = ['x.masquee = 0'];
  const ajouter = filtres(valeurs, conditions, p, ['x.titre', 'x.description', 'x.lieu'], 'x.lieu');
  if (FORMATS[p.get('format')]) ajouter('x.format = ?', p.get('format'));
  if (THEMES[p.get('theme')]) ajouter('x.theme = ?', p.get('theme'));
  filtreAutrice(p, conditions, ajouter);
  if (p.get('vue') === 'mes-evenements') {
    conditions.push('EXISTS (SELECT 1 FROM participations pa WHERE pa.evenement_id = x.id AND pa.utilisatrice_id = ?1)');
  } else {
    // Seulement les événements à venir (ou commencés depuis moins d'un jour).
    ajouter('COALESCE(x.fin, x.debut) >= ?', new Date(Date.now() - 86_400_000).toISOString().slice(0, 16));
  }

  const { results } = await env.DB.prepare(
    `SELECT x.*, u.prenom, pr.couleur,
       EXISTS (SELECT 1 FROM participations pa WHERE pa.evenement_id = x.id AND pa.utilisatrice_id = ?1) AS participe
     FROM evenements x
     JOIN utilisatrices u ON u.id = x.auteur_id AND u.statut = 'validee'
     LEFT JOIN profils pr ON pr.utilisatrice_id = x.auteur_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY x.debut ASC LIMIT ${PAR_PAGE + 1} OFFSET ${page * PAR_PAGE}`
  ).bind(...valeurs).all();

  // Nombre de participantes : visible uniquement par l'organisatrice.
  const nb = {};
  const miens = results.filter((r) => r.auteur_id === moi.id).map((r) => r.id);
  for (const id of miens) {
    nb[id] = (await env.DB.prepare('SELECT COUNT(*) AS n FROM participations WHERE evenement_id = ?').bind(id).first()).n;
  }
  return json({
    evenements: results.slice(0, PAR_PAGE).map((r) => ({
      id: r.id, titre: r.titre, description: r.description, domaine: r.domaine, format: r.format, formatLabel: FORMATS[r.format],
      theme: r.theme, themeLabel: THEMES[r.theme], debut: r.debut, fin: r.fin, lieu: r.lieu, pays: r.pays, lien: r.lien,
      auteur: auteurDe(r), estAutrice: r.auteur_id === moi.id, participe: !!r.participe,
      participantes: r.auteur_id === moi.id ? nb[r.id] : undefined,
    })),
    suite: results.length > PAR_PAGE,
  });
}

export async function creerEvenement({ request, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const c = await lireJson(request);
  if (!c) return erreur('Données invalides.');
  const titre = texte(c.titre, 140);
  const description = texte(c.description, 4000);
  const debut = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.debut || '') ? c.debut : null;
  const fin = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.fin || '') ? c.fin : null;
  const lien = lienValide(texte(c.lien, 500));
  if (titre.length < 5) return erreur('Ajoute un titre (5 caractères minimum).');
  if (description.length < 20) return erreur('Décris l\'événement en quelques lignes (20 caractères minimum).');
  if (!FORMATS[c.format]) return erreur('Choisis en ligne ou présentiel.');
  if (!THEMES[c.theme]) return erreur('Choisis un type d\'événement.');
  if (!debut) return erreur('Indique la date et l\'heure de début.');
  if (debut < new Date().toISOString().slice(0, 10)) return erreur('La date de début est déjà passée.');
  if (fin && fin < debut) return erreur('La fin doit être après le début.');
  if (lien === undefined) return erreur('Le lien doit commencer par https://');
  if (c.format === 'presentiel' && texte(c.lieu, 120).length < 2) return erreur('Indique le lieu de l\'événement.');
  if (!(await limiter(env, `evenement:${moi.id}`, 10, 60 * 24))) return erreur('Tu as proposé beaucoup d\'événements aujourd\'hui, réessaie demain.', 429);
  const id = nouvelId();
  await env.DB.prepare(
    `INSERT INTO evenements (id, auteur_id, titre, description, domaine, format, theme, debut, fin, lieu, pays, lien, cree_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, moi.id, titre, description, DOMAINES.includes(c.domaine) ? c.domaine : null, c.format, c.theme, debut, fin,
    texte(c.lieu, 120) || null, texte(c.pays, 60) || null, lien, maintenant()).run();
  return json({ ok: true, id });
}

export async function participer({ params, env, data }) {
  const refus = exigerMembre(data);
  if (refus) return refus;
  const moi = data.utilisatrice;
  const ev = await env.DB.prepare('SELECT id FROM evenements WHERE id = ? AND masquee = 0').bind(params.id).first();
  if (!ev) return erreur('Événement introuvable.', 404);
  const deja = await env.DB.prepare('SELECT 1 AS x FROM participations WHERE evenement_id = ? AND utilisatrice_id = ?').bind(params.id, moi.id).first();
  if (deja) {
    await env.DB.prepare('DELETE FROM participations WHERE evenement_id = ? AND utilisatrice_id = ?').bind(params.id, moi.id).run();
    return json({ participe: false });
  }
  await env.DB.prepare('INSERT INTO participations (evenement_id, utilisatrice_id, cree_le) VALUES (?, ?, ?)').bind(params.id, moi.id, maintenant()).run();
  return json({ participe: true });
}

// ---------- Suppression (autrice ou admin) ----------
function suppression(table) {
  return async ({ params, env, data }) => {
    const refus = exigerMembre(data);
    if (refus) return refus;
    const moi = data.utilisatrice;
    const x = await env.DB.prepare(`SELECT auteur_id FROM ${table} WHERE id = ?`).bind(params.id).first();
    if (!x) return erreur('Introuvable.', 404);
    if (x.auteur_id !== moi.id && moi.role !== 'admin') return erreur('Tu ne peux supprimer que ce que tu as proposé.', 403);
    await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(params.id).run();
    return json({ ok: true });
  };
}
export const supprimerOpportunite = suppression('opportunites');
export const supprimerEvenement = suppression('evenements');
