// Cryptographie : mots de passe, jetons, chiffrement des pièces d'identité.
// Tout repose sur l'API Web Crypto disponible dans Cloudflare Workers.

const enc = new TextEncoder();
const ITERATIONS = 100_000; // maximum autorisé par Workers pour PBKDF2

export function base64url(octets) {
  let s = '';
  for (const o of new Uint8Array(octets)) s += String.fromCharCode(o);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function depuisBase64url(texte) {
  const b64 = texte.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texte.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export function aleatoire(n = 32) {
  return crypto.getRandomValues(new Uint8Array(n));
}

export const nouveauJeton = () => base64url(aleatoire(32));

export async function sha256(texte) {
  return base64url(await crypto.subtle.digest('SHA-256', enc.encode(texte)));
}

async function pbkdf2(motDePasse, sel, iterations) {
  const cle = await crypto.subtle.importKey('raw', enc.encode(motDePasse), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations }, cle, 256);
}

export async function hacherMotDePasse(motDePasse) {
  const sel = aleatoire(16);
  const hash = await pbkdf2(motDePasse, sel, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${base64url(sel)}$${base64url(hash)}`;
}

export async function verifierMotDePasse(motDePasse, stocke) {
  if (!stocke) return false;
  const [algo, iter, sel, hash] = stocke.split('$');
  if (algo !== 'pbkdf2') return false;
  const calcule = new Uint8Array(await pbkdf2(motDePasse, depuisBase64url(sel), Number(iter)));
  const attendu = depuisBase64url(hash);
  if (calcule.length !== attendu.length) return false;
  let diff = 0;
  for (let i = 0; i < calcule.length; i++) diff |= calcule[i] ^ attendu[i];
  return diff === 0;
}

// Clé AES-256 fournie en secret (CLE_PIECES, 32 octets encodés en base64).
async function clePieces(env) {
  if (!env.CLE_PIECES) throw new Error('Secret CLE_PIECES manquant');
  const brut = Uint8Array.from(atob(env.CLE_PIECES), (c) => c.charCodeAt(0));
  if (brut.length !== 32) throw new Error('CLE_PIECES doit faire 32 octets');
  return crypto.subtle.importKey('raw', brut, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function chiffrer(env, octets) {
  const iv = aleatoire(12);
  const contenu = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await clePieces(env), octets);
  return { iv, contenu: new Uint8Array(contenu) };
}

export async function dechiffrer(env, iv, contenu) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, await clePieces(env), new Uint8Array(contenu));
}
