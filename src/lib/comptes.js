// Fonctions liées aux comptes : vue publique, e-mails de vérification, rôle admin.

import { envoyerEmail, prenomEmail } from './email.js';
import { creerJeton } from './securite.js';
import { age, origine } from './outils.js';

export function estAdmin(env, email) {
  return !!env.ADMIN_EMAIL && email.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
}

// Ce que le navigateur a le droit de savoir sur la personne connectée.
export function vuePrivee(u) {
  return {
    id: u.id,
    prenom: u.prenom,
    email: u.email,
    emailVerifie: !!u.email_verifie,
    role: u.role,
    statut: u.statut,
    dateNaissanceRenseignee: !!u.date_naissance,
    charteAcceptee: !!u.charte_acceptee_le,
    connexionGoogle: !!u.google_id,
    motDePasse: !!u.mot_de_passe,
  };
}

export async function envoyerVerification(request, env, u) {
  const jeton = await creerJeton(env, u.id, 'verification_email', 60 * 24);
  const url = `${origine(request)}/api/auth/verifier?jeton=${encodeURIComponent(jeton)}`;
  return envoyerEmail(env, {
    a: u.email,
    prenom: u.prenom,
    sujet: 'Confirme ton adresse e-mail',
    apercu: 'Plus qu\'une étape pour créer ton compte.',
    titre: `Bienvenue ${prenomEmail(u.prenom)} !`,
    paragraphes: [
      'Merci de rejoindre SororIT. Il reste une petite étape avant de créer ton compte, confirmer ton adresse e-mail.',
      'Le lien est valable 24 heures.',
    ],
    bouton: { texte: 'Confirmer mon adresse', url },
    signature: true,
  });
}

// Statut à donner après vérification de l'e-mail.
export function statutApresVerification(env, u) {
  if (estAdmin(env, u.email)) return 'validee';
  return u.statut;
}

export function estMineure(u) {
  const a = age(u.date_naissance);
  return a !== null && a < 18;
}
