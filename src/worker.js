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
