import { api, moi, afficherMessage, pendant, deconnexion } from '../commun.js';

const $ = (id) => document.getElementById(id);
const form = $('formulaire');
const message = $('message');
document.querySelectorAll('[data-deconnexion]').forEach((b) => b.addEventListener('click', deconnexion));

const etat = await moi().catch(() => ({ connectee: false }));
if (!etat.connectee) {
  location.replace('/connexion.html');
  throw new Error('non connectée');
}
const u = etat.utilisatrice;
if (u.statut === 'validee') {
  location.replace('/accueil.html');
  throw new Error('déjà validée');
}

if (u.statut === 'en_attente') {
  $('attente').hidden = false;
} else {
  $('bloc-formulaire').hidden = false;
  if (!u.dateNaissanceRenseignee) $('champ-naissance').hidden = false;
  if (!u.charteAcceptee) $('case-charte').hidden = false;
  if (u.statut === 'refusee' && etat.dossier?.motif_refus) {
    afficherMessage($('refus'), `Ton dossier précédent n'a pas été validé : ${etat.dossier.motif_refus}`);
  }
}

// Domaines
const { domaines } = await api('/api/domaines');
for (const d of domaines) {
  const l = document.createElement('label');
  l.className = 'puce';
  l.innerHTML = '<input type="checkbox" name="domaines"><span></span>';
  l.querySelector('input').value = d;
  l.querySelector('span').textContent = d;
  $('domaines').append(l);
}

$('presentation').addEventListener('input', (e) => { $('compteur').textContent = e.target.value.trim().length; });

// LinkedIn ou pièce
form.querySelectorAll('input[name=typePreuve]').forEach((r) => r.addEventListener('change', () => {
  const piece = form.typePreuve.value === 'piece';
  $('bloc-piece').hidden = !piece;
  $('bloc-linkedin').hidden = piece;
}));

// ---------- Outil de masquage ----------
const toile = $('toile');
const ctx = toile.getContext('2d');
let image = null;
let rectangles = [];
let enCours = null;
const LARGEUR_MAX = 1600;

function dessiner() {
  if (!image) return;
  ctx.drawImage(image, 0, 0, toile.width, toile.height);
  ctx.fillStyle = '#000';
  for (const r of [...rectangles, enCours].filter(Boolean)) ctx.fillRect(r.x, r.y, r.l, r.h);
}

$('fichier').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return afficherMessage(message, 'Choisis une image JPG, PNG ou WebP.');
  image = await createImageBitmap(f);
  const echelle = Math.min(1, LARGEUR_MAX / image.width);
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  rectangles = [];
  $('zone-masquage').hidden = false;
  dessiner();
});

function point(e) {
  const b = toile.getBoundingClientRect();
  return { x: (e.clientX - b.left) * (toile.width / b.width), y: (e.clientY - b.top) * (toile.height / b.height) };
}
let depart = null;
toile.addEventListener('pointerdown', (e) => { depart = point(e); toile.setPointerCapture(e.pointerId); });
toile.addEventListener('pointermove', (e) => {
  if (!depart) return;
  const p = point(e);
  enCours = { x: Math.min(depart.x, p.x), y: Math.min(depart.y, p.y), l: Math.abs(p.x - depart.x), h: Math.abs(p.y - depart.y) };
  dessiner();
});
toile.addEventListener('pointerup', () => {
  if (enCours && enCours.l > 4 && enCours.h > 4) rectangles.push(enCours);
  enCours = null;
  depart = null;
  dessiner();
});
$('annuler-masque').addEventListener('click', () => { rectangles.pop(); dessiner(); });

const versBlob = (qualite) => new Promise((ok) => toile.toBlob(ok, 'image/jpeg', qualite));

// ---------- Envoi ----------
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData();
  fd.append('presentation', form.presentation.value);
  fd.append('ville', form.ville.value);
  form.querySelectorAll('input[name=domaines]:checked').forEach((c) => fd.append('domaines', c.value));
  fd.append('typePreuve', form.typePreuve.value);
  if (!u.dateNaissanceRenseignee) fd.append('dateNaissance', form.dateNaissance.value);
  if (!u.charteAcceptee) {
    if (!$('charte').checked) return afficherMessage(message, 'Tu dois accepter la charte et la politique de confidentialité.');
    fd.append('charte', 'oui');
  }
  if (form.typePreuve.value === 'linkedin') {
    fd.append('linkedin', form.linkedin.value.trim());
  } else {
    if (!image) return afficherMessage(message, 'Ajoute la photo de ta pièce d\'identité.');
    if (rectangles.length === 0 && !confirm('Tu n\'as rien masqué sur ta pièce. Envoyer quand même ?')) return;
    // L'image envoyée est celle de la toile : les zones noircies sont définitivement effacées.
    let blob = await versBlob(0.85);
    if (blob.size > 1_400_000) blob = await versBlob(0.6);
    fd.append('piece', blob, 'piece.jpg');
  }
  try {
    await pendant(form.querySelector('button[type=submit]'), () => api('/api/dossier', { method: 'POST', body: fd }));
    location.reload();
  } catch (err) {
    afficherMessage(message, err.message);
  }
});
