import { api, moi, afficherMessage, toast, pendant, deconnexion } from '../commun.js';

const $ = (id) => document.getElementById(id);
const message = $('message');
$('deconnexion').addEventListener('click', deconnexion);

const etat = await moi().catch(() => ({ connectee: false }));
if (!etat.connectee || etat.utilisatrice.role !== 'admin') {
  location.replace('/accueil.html');
  throw new Error('accès refusé');
}

let statutActuel = 'en_attente';
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

async function charger() {
  message.hidden = true;
  const liste = $('liste');
  liste.textContent = '';
  let r;
  try {
    r = await api(`/api/admin/dossiers?statut=${statutActuel}`);
  } catch (e) {
    return afficherMessage(message, e.message);
  }
  if (r.dossiers.length === 0) {
    const p = document.createElement('p');
    p.className = 'vide';
    p.textContent = 'Aucun dossier ici.';
    return liste.append(p);
  }
  for (const d of r.dossiers) liste.append(carte(d));
}

function carte(d) {
  const el = $('modele-dossier').content.firstElementChild.cloneNode(true);
  const q = (s) => el.querySelector(s);
  q('.avatar').textContent = d.prenom.charAt(0).toUpperCase();
  q('.nom').textContent = d.prenom;
  q('.meta').textContent = [d.email, d.age !== null ? `${d.age} ans` : null, d.ville, `envoyé le ${date(d.soumisLe)}`].filter(Boolean).join(' · ');
  q('.mineure').hidden = !d.mineure;
  q('.google').hidden = !d.google;
  q('.presentation').textContent = d.presentation;
  for (const dom of d.domaines) {
    const t = document.createElement('span');
    t.className = 'tag';
    t.textContent = dom;
    q('.tags').append(t);
  }

  const preuve = q('.preuve');
  if (d.typePreuve === 'linkedin') {
    preuve.append('Preuve : ');
    const a = document.createElement('a');
    a.href = d.linkedin;
    a.textContent = 'profil LinkedIn';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    preuve.append(a);
  } else if (d.aPiece) {
    preuve.append('Preuve : pièce d\'identité ');
    const b = document.createElement('button');
    b.className = 'btn btn-contour btn-petit';
    b.type = 'button';
    b.textContent = 'Voir la pièce';
    b.addEventListener('click', () => voirPiece(d.id));
    preuve.append(b);
  } else {
    preuve.textContent = 'Preuve : pièce d\'identité (déjà supprimée)';
  }

  if (d.motifRefus) {
    q('.motif').hidden = false;
    q('.motif').textContent = `Motif du refus : ${d.motifRefus}`;
  }
  if (d.statut !== 'en_attente') {
    q('.actions').hidden = true;
    return el;
  }

  q('.valider').addEventListener('click', async (e) => {
    try {
      await pendant(e.currentTarget, () => api(`/api/admin/dossiers/${d.id}/decision`, { json: { decision: 'valider' } }));
      toast(`${d.prenom} est validée`);
      el.remove();
    } catch (err) {
      afficherMessage(message, err.message);
    }
  });
  q('.refuser').addEventListener('click', () => { q('.bloc-refus').hidden = false; q('.motif-saisie').focus(); });
  q('.annuler-refus').addEventListener('click', () => { q('.bloc-refus').hidden = true; });
  q('.confirmer-refus').addEventListener('click', async (e) => {
    try {
      await pendant(e.currentTarget, () => api(`/api/admin/dossiers/${d.id}/decision`, { json: { decision: 'refuser', motif: q('.motif-saisie').value } }));
      toast('Dossier refusé, la personne a été prévenue');
      el.remove();
    } catch (err) {
      afficherMessage(message, err.message);
    }
  });
  return el;
}

let urlImage = null;
async function voirPiece(id) {
  const rep = await fetch(`/api/admin/dossiers/${id}/piece`, { credentials: 'same-origin' });
  if (!rep.ok) return afficherMessage(message, 'Pièce introuvable ou déjà supprimée.');
  urlImage = URL.createObjectURL(await rep.blob());
  $('image-piece').src = urlImage;
  $('fenetre').hidden = false;
}
function fermer() {
  $('fenetre').hidden = true;
  $('image-piece').removeAttribute('src');
  if (urlImage) URL.revokeObjectURL(urlImage);
  urlImage = null;
}
$('fermer').addEventListener('click', fermer);
$('fenetre').addEventListener('click', (e) => { if (e.target.id === 'fenetre') fermer(); });

document.querySelectorAll('.onglet').forEach((o) => o.addEventListener('click', () => {
  document.querySelectorAll('.onglet').forEach((x) => x.classList.toggle('actif', x === o));
  statutActuel = o.dataset.statut;
  charger();
}));

charger();
