// Dossier d'inscription : présentation, domaines, preuve (LinkedIn ou pièce d'identité chiffrée).

import { json, erreur, texte, age, AGE_MINIMUM, DOMAINES, maintenant, origine } from '../../src/lib/outils.js';
import { chiffrer } from '../../src/lib/crypto.js';
import { limiter, nettoyer } from '../../src/lib/securite.js';
import { envoyerEmail } from '../../src/lib/email.js';

const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp'];
const TAILLE_MAX = 1_500_000; // 1,5 Mo (l'image est réduite dans le navigateur avant l'envoi)

export async function onRequestPost({ request, env, data }) {
  const u = data.utilisatrice;
  if (!u) return erreur('Connecte-toi d\'abord.', 401);
  if (!u.email_verifie) return erreur('Confirme d\'abord ton adresse e-mail.', 403);
  if (!['dossier_a_completer', 'refusee'].includes(u.statut)) return erreur('Ton dossier a déjà été envoyé.', 409);
  if (!(await limiter(env, `dossier:${u.id}`, 5, 60))) return erreur('Trop d\'envois. Réessaie dans une heure.', 429);

  let form;
  try {
    form = await request.formData();
  } catch {
    return erreur('Formulaire invalide.');
  }

  const presentation = texte(form.get('presentation'), 1500);
  const ville = texte(form.get('ville'), 80);
  const domaines = [...new Set(form.getAll('domaines').map((d) => texte(d, 60)))].filter((d) => DOMAINES.includes(d));
  const typePreuve = form.get('typePreuve');

  if (presentation.length < 80) return erreur('Ta présentation doit faire au moins 80 caractères.');
  if (domaines.length === 0 || domaines.length > 5) return erreur('Choisis entre 1 et 5 domaines.');

  // Comptes Google : date de naissance et charte demandées ici.
  let dateNaissance = u.date_naissance;
  if (!dateNaissance) {
    dateNaissance = texte(form.get('dateNaissance'), 10);
    const a = age(dateNaissance);
    if (a === null || a > 120) return erreur('Date de naissance invalide.');
    if (a < AGE_MINIMUM) return erreur(`SororIT est ouvert à partir de ${AGE_MINIMUM} ans.`);
  }
  if (!u.charte_acceptee_le && form.get('charte') !== 'oui') return erreur('Tu dois accepter la charte et la politique de confidentialité.');

  let linkedin = null;
  let piece = null;
  if (typePreuve === 'linkedin') {
    linkedin = texte(form.get('linkedin'), 200);
    if (!/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%\-]+\/?$/.test(linkedin)) {
      return erreur('Le lien LinkedIn doit ressembler à https://www.linkedin.com/in/ton-nom');
    }
  } else if (typePreuve === 'piece') {
    const fichier = form.get('piece');
    if (!fichier || typeof fichier === 'string') return erreur('Ajoute la photo de ta pièce d\'identité.');
    if (!TYPES_IMAGE.includes(fichier.type)) return erreur('La pièce doit être une image JPG, PNG ou WebP.');
    if (fichier.size > TAILLE_MAX) return erreur('Image trop lourde (1,5 Mo maximum).');
    piece = { type: fichier.type, ...(await chiffrer(env, await fichier.arrayBuffer())) };
  } else {
    return erreur('Choisis LinkedIn ou pièce d\'identité.');
  }

  const now = maintenant();
  const requetes = [
    env.DB.prepare(
      `INSERT INTO dossiers (utilisatrice_id, presentation, ville, type_preuve, linkedin, soumis_le)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(utilisatrice_id) DO UPDATE SET presentation = excluded.presentation, ville = excluded.ville,
         type_preuve = excluded.type_preuve, linkedin = excluded.linkedin, soumis_le = excluded.soumis_le,
         decide_le = NULL, decide_par = NULL, motif_refus = NULL`
    ).bind(u.id, presentation, ville || null, typePreuve, linkedin, now),
    env.DB.prepare('DELETE FROM domaines_utilisatrice WHERE utilisatrice_id = ?').bind(u.id),
    ...domaines.map((d) => env.DB.prepare('INSERT INTO domaines_utilisatrice (utilisatrice_id, domaine) VALUES (?, ?)').bind(u.id, d)),
    env.DB.prepare('DELETE FROM pieces_identite WHERE utilisatrice_id = ?').bind(u.id),
    env.DB.prepare(
      `UPDATE utilisatrices SET statut = 'en_attente', date_naissance = ?, charte_acceptee_le = COALESCE(charte_acceptee_le, ?), maj_le = ? WHERE id = ?`
    ).bind(dateNaissance, now, now, u.id),
  ];
  if (piece) {
    requetes.push(env.DB.prepare('INSERT INTO pieces_identite (utilisatrice_id, type_mime, iv, contenu, cree_le) VALUES (?, ?, ?, ?, ?)')
      .bind(u.id, piece.type, piece.iv, piece.contenu, now));
  }
  await env.DB.batch(requetes);
  await nettoyer(env);

  // Prévenir l'admin, sans aucune donnée personnelle dans l'e-mail.
  if (env.ADMIN_EMAIL) {
    await envoyerEmail(env, {
      a: env.ADMIN_EMAIL,
      sujet: 'Nouveau dossier à valider',
      titre: 'Un nouveau dossier attend ta validation',
      paragraphes: ['Une nouvelle inscription attend ta décision dans l\'espace admin.'],
      bouton: { texte: 'Ouvrir l\'espace admin', url: `${origine(request)}/admin.html` },
      signature: false,
    });
  }
  return json({ ok: true });
}
