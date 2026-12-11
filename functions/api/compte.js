// Droits RGPD en libre-service : télécharger ses données, supprimer son compte.

import { json, erreur, lireJson } from '../../src/lib/outils.js';
import { verifierMotDePasse } from '../../src/lib/crypto.js';
import { cookieEffacement } from '../../src/lib/session.js';
import { limiter } from '../../src/lib/securite.js';

export async function exporter({ env, data }) {
  const u = data.utilisatrice;
  if (!u) return erreur('Connecte-toi d\'abord.', 401);
  if (!(await limiter(env, `export:${u.id}`, 5, 60))) return erreur('Trop de demandes, réessaie dans une heure.', 429);
  const tout = async (sql) => (await env.DB.prepare(sql).bind(u.id).all()).results;
  const donnees = {
    exporte_le: new Date().toISOString(),
    compte: {
      prenom: u.prenom, email: u.email, date_naissance: u.date_naissance, connexion_google: !!u.google_id,
      statut: u.statut, role: u.role, charte_acceptee_le: u.charte_acceptee_le, cree_le: u.cree_le,
    },
    dossier_inscription: await env.DB.prepare('SELECT presentation, ville, type_preuve, linkedin, soumis_le, decide_le, motif_refus FROM dossiers WHERE utilisatrice_id = ?').bind(u.id).first(),
    domaines: (await tout('SELECT domaine FROM domaines_utilisatrice WHERE utilisatrice_id = ?')).map((r) => r.domaine),
    profil: await env.DB.prepare('SELECT parcours, ville, ecole, statut_recherche, bio, cherche, propose, competences, messages_autorises, couleur FROM profils WHERE utilisatrice_id = ?').bind(u.id).first(),
    publications: await tout('SELECT titre, contenu, categorie, domaine, tags, cree_le FROM publications WHERE auteur_id = ?'),
    reponses: await tout('SELECT publication_id, contenu, prive, cree_le FROM commentaires WHERE auteur_id = ?'),
    soutiens_donnes: await tout('SELECT publication_id, cree_le FROM soutiens WHERE utilisatrice_id = ?'),
    enregistrements: await tout('SELECT publication_id, cree_le FROM enregistrements WHERE utilisatrice_id = ?'),
    offres_partagees: await tout('SELECT titre, organisation, contrat, description, lien, cree_le FROM opportunites WHERE auteur_id = ?'),
    evenements_proposes: await tout('SELECT titre, description, debut, fin, lieu, cree_le FROM evenements WHERE auteur_id = ?'),
    participations: await tout('SELECT evenement_id, cree_le FROM participations WHERE utilisatrice_id = ?'),
    messages_envoyes: await tout('SELECT conversation_id, contenu, cree_le FROM messages WHERE auteur_id = ?'),
    signalements_faits: await tout('SELECT type, motif, details, cree_le FROM signalements WHERE auteur_id = ?'),
    blocages: await tout('SELECT bloquee_id, cree_le FROM blocages WHERE bloqueuse_id = ?'),
    parcours: await tout('SELECT type, titre, organisme, contrat, debut, fin, description, lien, cree_le FROM parcours_entrees WHERE utilisatrice_id = ?'),
    // Une demande que l'autre a ignorée reste « en attente » pour la demandeuse : la décision de l'autre ne lui est pas révélée.
    connexions: await tout(
      `SELECT CASE WHEN demandeuse_id = ?1 THEN 'envoyee' ELSE 'recue' END AS sens,
              CASE WHEN demandeuse_id = ?1 THEN destinataire_id ELSE demandeuse_id END AS membre_id,
              CASE WHEN statut = 'refusee' AND demandeuse_id = ?1 THEN 'attente' ELSE statut END AS statut,
              cree_le, accepte_le
       FROM connexions WHERE demandeuse_id = ?1 OR destinataire_id = ?1`
    ),
  };
  return new Response(JSON.stringify(donnees, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="mes-donnees-sororit.json"',
      'Cache-Control': 'no-store',
    },
  });
}

export async function supprimer({ request, env, data }) {
  const u = data.utilisatrice;
  if (!u) return erreur('Connecte-toi d\'abord.', 401);
  if (u.role === 'admin') return erreur('Le compte admin ne peut pas être supprimé depuis le site.', 403);
  const c = await lireJson(request);
  if (c?.confirmation !== 'SUPPRIMER') return erreur('Écris SUPPRIMER pour confirmer.');
  if (!(await limiter(env, `suppression:${u.id}`, 5, 60))) return erreur('Trop de tentatives, réessaie plus tard.', 429);
  if (u.mot_de_passe && !(await verifierMotDePasse(String(c.motDePasse || ''), u.mot_de_passe))) return erreur('Mot de passe incorrect.', 401);
  // Toutes les données liées (profil, publications, messages...) sont supprimées en cascade.
  await env.DB.batch([
    env.DB.prepare('UPDATE dossiers SET decide_par = NULL WHERE decide_par = ?').bind(u.id),
    env.DB.prepare('DELETE FROM utilisatrices WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': cookieEffacement() });
}
