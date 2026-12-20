// Fonctions partagées par toutes les pages.

export async function api(chemin, options = {}) {
  const init = { credentials: 'same-origin', ...options, headers: { ...(options.headers || {}) } };
  if (options.json !== undefined) {
    init.method = init.method || 'POST';
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.json);
    delete init.json;
  }
  let rep;
  try {
    rep = await fetch(chemin, init);
  } catch {
    throw new Error('Connexion impossible. Vérifie ton réseau.');
  }
  const donnees = await rep.json().catch(() => ({}));
  if (!rep.ok) {
    const e = new Error(donnees.erreur || 'Une erreur est survenue.');
    e.statut = rep.status;
    throw e;
  }
  return prenomsEnMajuscule(donnees);
}

// « lina » → « Lina », « marie-anne » → « Marie-Anne ». Seulement à l'affichage :
// toutes les réponses du serveur passent ici, donc chaque prénom affiché sur le site est corrigé.
export function majusculePrenom(p) {
  if (typeof p !== 'string') return p;
  return p.replace(/(^|[\s'’-])(\p{Ll})/gu, (_, avant, lettre) => avant + lettre.toLocaleUpperCase('fr'));
}
function prenomsEnMajuscule(x) {
  if (Array.isArray(x)) { x.forEach(prenomsEnMajuscule); return x; }
  if (x && typeof x === 'object') {
    for (const k of Object.keys(x)) {
      if (k === 'prenom' || k === 'signalePar') x[k] = majusculePrenom(x[k]);
      else if (x[k] && typeof x[k] === 'object') prenomsEnMajuscule(x[k]);
    }
  }
  return x;
}

export async function moi() {
  return api('/api/moi');
}

// Page où doit aller une personne selon l'état de son compte.
export function pageSelonStatut(u) {
  if (u.statut === 'validee') return '/accueil.html';
  return '/dossier.html';
}

export function afficherMessage(el, texte, type = 'erreur') {
  el.textContent = texte;
  el.className = `message ${type}`;
  el.hidden = false;
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function toast(texte) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = texte;
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}

export async function deconnexion() {
  await api('/api/auth/deconnexion', { json: {} }).catch(() => {});
  location.href = '/connexion.html';
}

// Bouton désactivé pendant une action.
export async function pendant(bouton, action) {
  const texte = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = 'Patiente…';
  try {
    return await action();
  } finally {
    bouton.disabled = false;
    bouton.textContent = texte;
  }
}
