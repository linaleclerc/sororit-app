// Point d'entrée du Worker SororIT.
// Les pages du dossier public/ sont servies directement par Cloudflare.
// Les adresses /api/... sont dirigées ici vers les fichiers du dossier functions/api/.

import * as apiMiddleware from '../functions/api/_middleware.js';
import * as adminMiddleware from '../functions/api/admin/_middleware.js';
import * as inscription from '../functions/api/auth/inscription.js';
import * as verifier from '../functions/api/auth/verifier.js';
import * as connexion from '../functions/api/auth/connexion.js';
import * as deconnexion from '../functions/api/auth/deconnexion.js';
import * as renvoyerVerification from '../functions/api/auth/renvoyer-verification.js';
import * as motDePasseOublie from '../functions/api/auth/mot-de-passe-oublie.js';
import * as reinitialiser from '../functions/api/auth/reinitialiser.js';
import * as google from '../functions/api/auth/google/index.js';
import * as googleRetour from '../functions/api/auth/google/retour.js';
import * as moi from '../functions/api/moi.js';
import * as domaines from '../functions/api/domaines.js';
import * as dossier from '../functions/api/dossier.js';
import * as adminDossiers from '../functions/api/admin/dossiers/index.js';
import * as adminPiece from '../functions/api/admin/dossiers/[id]/piece.js';
import * as adminDecision from '../functions/api/admin/dossiers/[id]/decision.js';
import * as communaute from '../functions/api/communaute.js';
import * as profil from '../functions/api/profil.js';
import * as moderation from '../functions/api/admin/moderation.js';
import * as agenda from '../functions/api/agenda.js';
import * as echanges from '../functions/api/echanges.js';
import * as compte from '../functions/api/compte.js';
import * as connexions from '../functions/api/connexions.js';
import * as parcours from '../functions/api/parcours.js';
import * as notifications from '../functions/api/notifications.js';
import { erreur } from './lib/outils.js';

// Chaque route : un chemin (avec :id pour une partie variable) et son fichier.
const ROUTES = [
  ['/api/auth/inscription', inscription],
  ['/api/auth/verifier', verifier],
  ['/api/auth/connexion', connexion],
  ['/api/auth/deconnexion', deconnexion],
  ['/api/auth/renvoyer-verification', renvoyerVerification],
  ['/api/auth/mot-de-passe-oublie', motDePasseOublie],
  ['/api/auth/reinitialiser', reinitialiser],
  ['/api/auth/google', google],
  ['/api/auth/google/retour', googleRetour],
  ['/api/moi', moi],
  ['/api/domaines', domaines],
  ['/api/dossier', dossier],
  ['/api/admin/dossiers', adminDossiers],
  ['/api/admin/dossiers/:id/piece', adminPiece],
  ['/api/admin/dossiers/:id/decision', adminDecision],
  // Étape 2 : communauté
  ['/api/listes', { onRequestGet: communaute.listes }],
  ['/api/publications', { onRequestGet: communaute.listerPublications, onRequestPost: communaute.creerPublication }],
  ['/api/publications/:id', { onRequestGet: communaute.lirePublication }],
  ['/api/publications/:id/supprimer', { onRequestPost: communaute.supprimerPublication }],
  ['/api/publications/:id/commentaires', { onRequestPost: communaute.commenter }],
  ['/api/publications/:id/soutien', { onRequestGet: communaute.listerSoutiens, onRequestPost: communaute.soutenir }],
  ['/api/publications/:id/enregistrer', { onRequestPost: communaute.enregistrer }],
  ['/api/commentaires/:id/supprimer', { onRequestPost: communaute.supprimerCommentaire }],
  ['/api/tendances', { onRequestGet: communaute.tendances }],
  ['/api/signalements', { onRequestPost: communaute.signaler }],
  ['/api/profil', { onRequestGet: profil.monProfil, onRequestPost: profil.modifierProfil }],
  ['/api/activite', { onRequestGet: profil.monActivite }],
  ['/api/membres', { onRequestGet: profil.rechercherMembres }],
  ['/api/membres/:id', { onRequestGet: profil.profilMembre }],
  // Étape 3 : opportunités et événements
  ['/api/opportunites', { onRequestGet: agenda.listerOpportunites, onRequestPost: agenda.creerOpportunite }],
  ['/api/opportunites/:id/supprimer', { onRequestPost: agenda.supprimerOpportunite }],
  ['/api/evenements', { onRequestGet: agenda.listerEvenements, onRequestPost: agenda.creerEvenement }],
  ['/api/evenements/:id/participer', { onRequestPost: agenda.participer }],
  ['/api/evenements/:id/supprimer', { onRequestPost: agenda.supprimerEvenement }],
  // Étape 4 : messages privés et compte
  ['/api/echanges', { onRequestGet: echanges.listerConversations, onRequestPost: echanges.demander }],
  ['/api/echanges/compteur', { onRequestGet: echanges.compteur }],
  ['/api/echanges/:id', { onRequestGet: echanges.lireConversation }],
  ['/api/echanges/:id/messages', { onRequestPost: echanges.envoyer }],
  ['/api/echanges/:id/repondre', { onRequestPost: echanges.repondreDemande }],
  ['/api/echanges/:id/masquer', { onRequestPost: echanges.masquer }],
  ['/api/membres/:id/bloquer', { onRequestPost: echanges.bloquer }],
  // Connexions entre membres (la liste n'est jamais lisible pour une autre membre)
  ['/api/connexions', { onRequestGet: connexions.mesConnexions }],
  ['/api/connexions/compteur', { onRequestGet: connexions.compteurDemandes }],
  // Parcours structuré (formations, expériences, projets) de la membre connectée
  ['/api/parcours', { onRequestGet: parcours.mesEntrees, onRequestPost: parcours.ajouter }],
  ['/api/parcours/:id', { onRequestPost: parcours.modifier }],
  ['/api/parcours/:id/supprimer', { onRequestPost: parcours.supprimer }],
  ['/api/membres/:id/connexion', { onRequestPost: connexions.demander }],
  ['/api/membres/:id/connexion/retirer', { onRequestPost: connexions.retirer }],
  ['/api/membres/:id/connexion/accepter', { onRequestPost: connexions.accepter }],
  ['/api/membres/:id/connexion/ignorer', { onRequestPost: connexions.ignorer }],
  // Notifications calculées à partir des données existantes (pas de table dédiée)
  ['/api/notifications', notifications],
  ['/api/compte/export',{ onRequestGet: compte.exporter }],
  ['/api/compte/supprimer', { onRequestPost: compte.supprimer }],
  ['/api/admin/signalements', { onRequestGet: moderation.listerSignalements }],
  ['/api/admin/signalements/:id/traiter', { onRequestPost: moderation.traiterSignalement }],
  ['/api/admin/publications/:id/une', { onRequestPost: moderation.basculerUne }],
].map(([chemin, module]) => ({
  regex: new RegExp('^' + chemin.replace(/:id/g, '([^/]+)') + '/?$'),
  module,
}));

const NOMS_METHODES = { GET: 'onRequestGet', POST: 'onRequestPost', HEAD: 'onRequestGet' };

function trouver(chemin, methode) {
  for (const r of ROUTES) {
    const m = chemin.match(r.regex);
    if (!m) continue;
    const handler = r.module[NOMS_METHODES[methode]] || r.module.onRequest;
    if (!handler) return { methodeRefusee: true };
    return { handler, params: m[1] ? { id: decodeURIComponent(m[1]) } : {} };
  }
  return null;
}

// Exécute les « middlewares » (comme Pages Functions) puis la route.
async function executer(request, env, ctx, chemin) {
  const route = trouver(chemin, request.method);
  if (!route) return erreur('Adresse introuvable.', 404);
  if (route.methodeRefusee) return erreur('Méthode non autorisée.', 405);

  const chaine = [apiMiddleware.onRequest];
  if (chemin.startsWith('/api/admin/')) chaine.push(adminMiddleware.onRequest);
  chaine.push(route.handler);

  const contexte = { request, env, params: route.params, data: {}, waitUntil: ctx.waitUntil.bind(ctx) };
  let i = 0;
  contexte.next = () => chaine[i++](contexte);
  return contexte.next();
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return executer(request, env, ctx, url.pathname);
    return env.ASSETS.fetch(request);
  },
};
