// Fonctions liées aux comptes : vue publique, e-mails de vérification, rôle admin.

import { envoyerEmail, prenomEmail } from './email.js';
import { creerJeton } from './securite.js';
import { age, origine } from './outils.js';
import { limiter } from './securite.js';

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

// Quelqu'un s'inscrit avec une adresse qui a déjà un compte. L'écran dit la même chose
// que pour une nouvelle inscription (on ne révèle pas qui a un compte), mais la personne
// reçoit un e-mail qui lui dit quoi faire, selon l'état de son compte.
export async function prevenirDejaInscrite(request, env, u) {
  // Au plus 3 e-mails par heure pour une même adresse, pour qu'on ne puisse pas s'en servir pour la harceler.
  if (!(await limiter(env, `deja-inscrite:${u.email}`, 3, 60))) return false;
  if (!u.email_verifie) return envoyerVerification(request, env, u);
  const site = origine(request);
  const connexion = { texte: 'Me connecter', url: `${site}/connexion.html` };
  const moyen = u.mot_de_passe ? 'avec ton adresse e-mail et ton mot de passe' : 'avec Google';
  const oubli = u.mot_de_passe
    ? [`Mot de passe oublié ? Tu peux en choisir un nouveau ici : ${site}/mot-de-passe-oublie.html`]
    : [];
  const base = { a: u.email, prenom: u.prenom, sujet: 'Tu as déjà un compte SororIT', titre: `Bonjour ${prenomEmail(u.prenom)},`, signature: true };

  if (u.statut === 'suspendue') {
    return envoyerEmail(env, {
      ...base,
      apercu: 'Ton adresse a déjà un compte SororIT.',
      paragraphes: [
        'Quelqu\'un vient d\'essayer de créer un compte SororIT avec ton adresse, mais un compte existe déjà.',
        'Ce compte a été suspendu. Si tu penses que c\'est une erreur, écris-nous à sororit.contact@gmail.com.',
      ],
    });
  }
  if (u.statut === 'refusee') {
    return envoyerEmail(env, {
      ...base,
      apercu: 'Pas besoin de recréer un compte : corrige ton dossier.',
      paragraphes: [
        'Tu as essayé de créer un compte, mais ton adresse en a déjà un.',
        'Ton dossier n\'a pas encore pu être validé. Pas besoin de recréer un compte : connecte-toi ' + moyen + ', tu retrouveras ton dossier avec le motif, et tu pourras le corriger et le renvoyer.',
      ],
      bouton: connexion,
      apresBouton: oubli,
    });
  }
  return envoyerEmail(env, {
    ...base,
    apercu: 'Connecte-toi avec ton compte existant.',
    paragraphes: [
      'Tu as essayé de créer un compte, mais ton adresse en a déjà un.',
      `Pas besoin d'en créer un autre : connecte-toi ${moyen}.`,
    ],
    bouton: connexion,
    apresBouton: oubli,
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
