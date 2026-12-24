import { api, moi, deconnexion } from '../commun.js';

const $ = (id) => document.getElementById(id);
$('navLogout').addEventListener('click', deconnexion);

const etat = await moi().catch(() => ({ connectee: false }));
if (!etat.connectee || etat.utilisatrice.role !== 'admin') {
  location.replace('/accueil.html');
  throw new Error('accès refusé');
}
// Prénom en bas de la barre latérale.
$('navMoiAvatar').textContent = (etat.utilisatrice.prenom || '?').charAt(0).toUpperCase();
$('topbarAvatar').textContent = $('navMoiAvatar').textContent;
$('navMoiPrenom').textContent = etat.utilisatrice.prenom || '';
$('navMoiParcours').textContent = 'Administratrice';
$('navMoi').hidden = false;

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined && texte !== null) e.textContent = texte;
  return e;
}
function bouton(classe, texte, action) {
  const b = el('button', classe, texte);
  b.type = 'button';
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await action(b); } catch (e) { erreur(e.message); } finally { b.disabled = false; }
  });
  return b;
}
function toast(m) {
  const t = $('appToast');
  t.textContent = m;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}
function erreur(m) {
  $('message').textContent = m;
  $('message').hidden = false;
}
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

let onglet = 'en_attente';
async function charger() {
  $('message').hidden = true;
  const liste = $('liste');
  liste.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    if (onglet.startsWith('signalements')) {
      const r = await api(`/api/admin/signalements?statut=${onglet === 'signalements' ? 'ouvert' : 'traite'}`);
      liste.replaceChildren(...(r.signalements.length ? r.signalements.map(carteSignalement) : [el('div', 'empty-state', 'Aucun signalement ici.')]));
    } else {
      const r = await api(`/api/admin/dossiers?statut=${onglet}`);
      liste.replaceChildren(...(r.dossiers.length ? r.dossiers.map(carteDossier) : [el('div', 'empty-state', 'Aucun dossier ici.')]));
    }
  } catch (e) {
    liste.replaceChildren();
    erreur(e.message);
  }
}

// ---------- Inscriptions ----------
function carteDossier(d) {
  const carte = el('article', 'pub-post-card');
  const tete = el('div', 'pub-post-header');
  const info = el('div', 'pub-author-info');
  info.append(el('div', 'pub-author-avatar', d.prenom.charAt(0).toUpperCase()));
  const det = el('div', 'pub-author-details');
  det.append(el('div', 'name', d.prenom));
  det.append(el('div', 'meta', [d.email, d.age !== null ? `${d.age} ans` : null, d.ville, `envoyé le ${date(d.soumisLe)}`].filter(Boolean).join(' · ')));
  info.append(det);
  const badges = el('div', 'post-badges');
  if (d.mineure) badges.append(el('span', 'badge-mineure', 'Mineure'));
  if (d.google) badges.append(el('span', 'pub-badge-post', 'Google'));
  tete.append(info, badges);
  carte.append(tete, el('p', 'pub-post-content full', d.presentation));

  const tags = el('div', 'home-tags');
  for (const dom of d.domaines) tags.append(el('span', 'home-tag', dom));
  carte.append(tags);

  const preuve = el('p', 'admin-meta');
  if (d.typePreuve === 'linkedin') {
    preuve.append('Preuve : ');
    const a = el('a', null, 'profil LinkedIn');
    a.href = d.linkedin;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    preuve.append(a);
  } else if (d.aPiece) {
    preuve.append('Preuve : pièce d\'identité  ', bouton('btn-light', 'Voir la pièce', () => voirPiece(d.id)));
  } else {
    preuve.textContent = 'Preuve : pièce d\'identité (déjà supprimée)';
  }
  carte.append(preuve);
  if (d.motifRefus) carte.append(el('p', 'citation', `Motif du refus : ${d.motifRefus}`));
  if (d.statut !== 'en_attente') return carte;

  const actions = el('div', 'admin-actions');
  const zoneRefus = el('div', 'refus-zone');
  zoneRefus.hidden = true;
  const motif = el('textarea', 'reply-textarea');
  motif.maxLength = 500;
  motif.placeholder = 'Motif du refus, il sera envoyé à la personne (ex. : présentation trop courte, lien LinkedIn introuvable…)';
  zoneRefus.append(motif, el('div', 'admin-actions'));
  zoneRefus.lastChild.append(
    bouton('btn-danger', 'Confirmer le refus', async () => {
      await api(`/api/admin/dossiers/${d.id}/decision`, { json: { decision: 'refuser', motif: motif.value } });
      toast('Dossier refusé, la personne a été prévenue');
      carte.remove();
    }),
    bouton('btn-light', 'Annuler', () => { zoneRefus.hidden = true; }),
  );
  actions.append(
    bouton('btn-ok', 'Valider', async () => {
      await api(`/api/admin/dossiers/${d.id}/decision`, { json: { decision: 'valider' } });
      toast(`${d.prenom} est validée`);
      carte.remove();
    }),
    bouton('btn-danger', 'Refuser', () => { zoneRefus.hidden = false; motif.focus(); }),
  );
  carte.append(actions, zoneRefus);
  return carte;
}

// ---------- Signalements ----------
const TYPES = { publication: 'Publication signalée', commentaire: 'Réponse signalée', membre: 'Profil signalé', opportunite: 'Offre signalée', evenement: 'Événement signalé', conversation: 'Messages privés signalés' };
function carteSignalement(s) {
  const carte = el('article', 'pub-post-card');
  const tete = el('div', 'pub-post-header');
  tete.append(el('div', 'name', `${TYPES[s.type]} · ${s.motif}`), el('span', 'pub-badge-post', date(s.creeLe)));
  carte.append(tete);
  carte.append(el('p', 'admin-meta', `Signalé par ${s.signalePar}${s.autrice ? ` · concerne ${s.autrice.prenom} (${s.autrice.email})${s.autrice.statut === 'suspendue' ? ', compte suspendu' : ''}` : ''}`));
  if (s.details) carte.append(el('p', 'citation', `Précisions : ${s.details}`));
  carte.append(el('p', 'citation', s.contenu || 'Contenu déjà supprimé.'));
  if (s.statut !== 'ouvert') return carte;

  const actions = el('div', 'admin-actions');
  const traiter = (action, message) => async () => {
    await api(`/api/admin/signalements/${s.id}/traiter`, { json: { action } });
    toast(message);
    carte.remove();
  };
  actions.append(bouton('btn-light', 'Rien à signaler', traiter('ignorer', 'Signalement classé')));
  if (!['membre', 'conversation'].includes(s.type)) actions.append(bouton('btn-danger', 'Retirer le contenu', traiter('retirer', 'Contenu retiré')));
  actions.append(bouton('btn-danger', 'Suspendre le compte', async (b) => {
    if (!confirm('Suspendre ce compte ? La personne sera déconnectée et ses publications ne seront plus visibles.')) return;
    await traiter('suspendre', 'Compte suspendu')(b);
  }));
  carte.append(actions);
  return carte;
}

// ---------- Pièce d'identité ----------
let urlImage = null;
async function voirPiece(id) {
  const rep = await fetch(`/api/admin/dossiers/${id}/piece`, { credentials: 'same-origin' });
  if (!rep.ok) return erreur('Pièce introuvable ou déjà supprimée.');
  urlImage = URL.createObjectURL(await rep.blob());
  $('image-piece').src = urlImage;
  $('fenetre').classList.add('open');
}
function fermer() {
  $('fenetre').classList.remove('open');
  $('image-piece').removeAttribute('src');
  if (urlImage) URL.revokeObjectURL(urlImage);
  urlImage = null;
}
$('fermer').addEventListener('click', fermer);
$('fenetre').addEventListener('click', (e) => { if (e.target.id === 'fenetre') fermer(); });

document.querySelectorAll('[data-onglet]').forEach((o) => o.addEventListener('click', () => {
  document.querySelectorAll('[data-onglet]').forEach((x) => x.classList.toggle('active', x === o));
  onglet = o.dataset.onglet;
  charger();
}));
charger();
