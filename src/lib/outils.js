// Outils communs : réponses HTTP, dates, identifiants, validation.

export function json(donnees, statut = 200, entetes = {}) {
  return new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...entetes },
  });
}

export function erreur(message, statut = 400) {
  return json({ erreur: message }, statut);
}

export function redirection(url, entetes = {}) {
  return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store', ...entetes } });
}

export const maintenant = () => new Date().toISOString();

export function dansMinutes(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export function ilYaJours(jours) {
  return new Date(Date.now() - jours * 86_400_000).toISOString();
}

export const nouvelId = () => crypto.randomUUID();

export async function lireJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function texte(valeur, max = 1000) {
  if (typeof valeur !== 'string') return '';
  return valeur.trim().slice(0, max);
}

export function emailValide(email) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function normaliserEmail(email) {
  return texte(email, 254).toLowerCase();
}

// Âge en années à partir d'une date AAAA-MM-JJ.
export function age(dateNaissance) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance || '')) return null;
  const [a, m, j] = dateNaissance.split('-').map(Number);
  const naissance = new Date(Date.UTC(a, m - 1, j));
  if (isNaN(naissance) || naissance.getUTCMonth() !== m - 1) return null;
  const auj = new Date();
  let ans = auj.getUTCFullYear() - a;
  if (auj.getUTCMonth() < m - 1 || (auj.getUTCMonth() === m - 1 && auj.getUTCDate() < j)) ans--;
  return ans;
}

export const AGE_MINIMUM = 15;

export const DOMAINES = [
  'Cybersécurité', 'Réseaux et télécoms', 'Développement', 'Data et IA', 'Cloud et systèmes',
  'Électronique et hardware', 'Mathématiques', 'Physique', 'Chimie', 'Biologie et santé',
  'Ingénierie', 'Design et produit', 'Recherche', 'Autre',
];

// Adresse publique du site (pour les liens dans les e-mails).
export function origine(request) {
  return new URL(request.url).origin;
}
