// Application SororIT (mise en page reprise de la maquette app-preview).
import { api, moi, deconnexion } from '../commun.js';

const $ = (id) => document.getElementById(id);

// ---------- Session ----------
const etat = await moi().catch(() => ({ connectee: false }));
if (!etat.connectee) {
  location.replace('/connexion.html');
  throw new Error('non connectée');
}
if (etat.utilisatrice.statut !== 'validee') {
  location.replace('/dossier.html');
  throw new Error('non validée');
}
const MOI = etat.utilisatrice;
const EST_ADMIN = MOI.role === 'admin';
const LISTES = await api('/api/listes');
let monProfil = (await api('/api/profil')).profil;

$('navAdmin').hidden = !EST_ADMIN;
$('navAdminSep').hidden = !EST_ADMIN;
$('navLogout').addEventListener('click', deconnexion);

// ---------- Outils d'affichage ----------
function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined && texte !== null) e.textContent = texte;
  return e;
}

function toast(message) {
  const t = $('appToast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toast.minuteur);
  toast.minuteur = setTimeout(() => t.classList.remove('show'), 2600);
}

function ilYa(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function avatar(classe, personne) {
  const a = el('div', classe, (personne.prenom || '?').charAt(0).toUpperCase());
  a.style.background = personne.couleur || '#35215e';
  return a;
}

const ICONES = {
  repondre: 'M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm3.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm3.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a.75.75 0 0 1-.816-.816 6.12 6.12 0 0 1 1.057-2.316C4.24 16.29 3 14.28 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z',
  soutien: 'M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z',
  enregistrer: 'M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z',
  signaler: 'M3 3v18M3 4.5h13.5l-1.5 3.75 1.5 3.75H3',
};

function boutonAction(classe, icone, libelle) {
  const b = el('button', `pub-btn-action ${classe}`);
  b.type = 'button';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('d', ICONES[icone]);
  svg.append(path);
  b.append(svg, el('span', null, libelle));
  b.title = libelle;
  return b;
}

const CLASSE_BADGE = { entraide: 'entraide', projet: 'projet', conseil: 'conseil' };

// ---------- Carte de publication ----------
function cartePublication(p, { detail = false } = {}) {
  const carte = el('article', 'pub-post-card');
  const tete = el('div', 'pub-post-header');
  const auteur = el('div', 'pub-author-info');
  auteur.append(avatar('pub-author-avatar', p.auteur));
  const details = el('div', 'pub-author-details');
  details.append(el('div', 'name', p.auteur.prenom));
  details.append(el('div', 'meta', [p.auteur.parcours, p.auteur.ville, ilYa(p.creeLe)].filter(Boolean).join(' · ')));
  auteur.append(details);
  auteur.addEventListener('click', (e) => { e.stopPropagation(); ouvrirProfil(p.auteur.id); });

  const badges = el('div', 'post-badges');
  if (p.aLaUne) badges.append(el('span', 'badge-une', 'À la une'));
  badges.append(el('span', `pub-badge-post ${CLASSE_BADGE[p.categorie] || ''}`, p.categorieLabel));
  tete.append(auteur, badges);

  const titre = el('h3', 'home-post-title', p.titre);
  const contenu = el('p', `pub-post-content${detail ? ' full' : ''}`, p.contenu);
  carte.append(tete, titre, contenu);

  if (p.tags.length || p.domaine) {
    const tags = el('div', 'home-tags');
    if (p.domaine) tags.append(el('span', 'home-tag', p.domaine));
    for (const t of p.tags) {
      const tag = el('span', 'home-tag', `#${t}`);
      tag.addEventListener('click', (e) => { e.stopPropagation(); location.hash = `publications?tag=${encodeURIComponent(t)}`; });
      tags.append(tag);
    }
    carte.append(tags);
  }

  const pied = el('div', 'pub-post-footer');
  const repondre = boutonAction('pub-reply-btn', 'repondre', 'Répondre');
  repondre.addEventListener('click', (e) => { e.stopPropagation(); location.hash = `publication/${p.id}`; });
  const soutien = boutonAction('pub-support-btn', 'soutien', 'Soutenir');
  soutien.classList.toggle('active', p.soutenue);
  soutien.addEventListener('click', async (e) => {
    e.stopPropagation();
    const r = await api(`/api/publications/${p.id}/soutien`, { json: {} });
    p.soutenue = r.soutenue;
    soutien.classList.toggle('active', r.soutenue);
    toast(r.soutenue ? 'Soutien envoyé, seule l\'autrice le voit' : 'Soutien retiré');
  });
  const garder = boutonAction('save-btn', 'enregistrer', 'Enregistrer');
  garder.classList.toggle('active', p.enregistree);
  garder.addEventListener('click', async (e) => {
    e.stopPropagation();
    const r = await api(`/api/publications/${p.id}/enregistrer`, { json: {} });
    p.enregistree = r.enregistree;
    garder.classList.toggle('active', r.enregistree);
    toast(r.enregistree ? 'Ajoutée à tes enregistrés' : 'Retirée de tes enregistrés');
  });
  pied.append(repondre, soutien, garder);

  const menu = el('div', 'post-menu');
  if (detail && EST_ADMIN) {
    const une = el('button', 'lien-action', p.aLaUne ? 'Retirer de la une' : 'Mettre à la une');
    une.type = 'button';
    une.addEventListener('click', async () => {
      const r = await api(`/api/admin/publications/${p.id}/une`, { json: {} });
      p.aLaUne = r.aLaUne;
      une.textContent = r.aLaUne ? 'Retirer de la une' : 'Mettre à la une';
      toast(r.aLaUne ? 'Publication mise à la une' : 'Publication retirée de la une');
    });
    menu.append(une);
  }
  if (p.estAutrice || (detail && EST_ADMIN)) {
    const suppr = el('button', 'lien-action danger', 'Supprimer');
    suppr.type = 'button';
    suppr.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('Supprimer définitivement cette publication ?')) return;
      await api(`/api/publications/${p.id}/supprimer`, { json: {} });
      toast('Publication supprimée');
      if (detail) location.hash = 'publications'; else carte.remove();
    });
    menu.append(suppr);
  }
  if (!p.estAutrice) {
    const signal = boutonAction('pub-report-btn', 'signaler', 'Signaler');
    signal.addEventListener('click', (e) => { e.stopPropagation(); ouvrirSignalement('publication', p.id); });
    menu.append(signal);
  }
  pied.append(menu);
  carte.append(pied);

  if (!detail) carte.addEventListener('click', () => { location.hash = `publication/${p.id}`; });
  return carte;
}

async function remplirListe(conteneur, params, { vide = 'Aucune publication pour le moment.', ajouter = false } = {}) {
  if (!ajouter) conteneur.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/publications?${new URLSearchParams(params)}`);
    if (!ajouter) conteneur.replaceChildren();
    if (!r.publications.length && !ajouter) conteneur.append(el('div', 'empty-state', vide));
    for (const p of r.publications) conteneur.append(cartePublication(p));
    return r;
  } catch (e) {
    conteneur.replaceChildren(el('div', 'empty-state', e.message));
    return { publications: [], suite: false };
  }
}

// ---------- Navigation entre écrans ----------
const ECRANS = ['accueil', 'publications', 'publication', 'publier', 'opportunites', 'evenements', 'echanges', 'mon-espace', 'a-propos'];
let ecranPrecedent = 'publications';

function afficher(nom) {
  for (const e of ECRANS) $(`screen-${e}`).hidden = e !== nom;
  document.querySelectorAll('.nav-item[data-screen]').forEach((b) => {
    const actif = b.dataset.screen === nom || (nom === 'publication' && b.dataset.screen === 'publications') || (nom === 'publier' && b.dataset.screen === 'publications');
    b.classList.toggle('active', actif);
  });
  window.scrollTo(0, 0);
}

async function router() {
  const brut = location.hash.slice(1) || 'accueil';
  const [chemin, requete] = brut.split('?');
  const [nom, id] = chemin.split('/');
  const params = new URLSearchParams(requete || '');
  if (nom === 'publication' && id) return ecranPublication(id);
  if (!ECRANS.includes(nom)) return (location.hash = 'accueil');
  if (nom !== 'publication') ecranPrecedent = brut;
  afficher(nom);
  if (nom === 'accueil') ecranAccueil();
  if (nom === 'publications') ecranPublications(params.get('tag'));
  if (nom === 'publier') ecranPublier();
  if (nom === 'mon-espace') ecranMonEspace();
}
window.addEventListener('hashchange', router);

// ---------- Accueil ----------
async function ecranAccueil() {
  $('homePrenom').textContent = monProfil.prenom;
  const [une, nv, t, pourToi] = await Promise.all([
    api('/api/publications?vue=une').catch(() => ({ publications: [] })),
    api('/api/publications?vue=nouvelles-voix').catch(() => ({ publications: [] })),
    api('/api/tendances').catch(() => ({ tags: [] })),
    api('/api/publications?vue=pour-toi').catch(() => ({ publications: [] })),
  ]);
  // Une publication n'apparaît qu'une fois sur l'accueil.
  const dejaVues = new Set();
  const garder = (liste) => liste.filter((p) => !dejaVues.has(p.id) && dejaVues.add(p.id));

  const pubsUne = garder(une.publications);
  $('blocUne').hidden = !pubsUne.length;
  $('listeUne').replaceChildren(...pubsUne.map((p) => cartePublication(p)));

  const pubsNv = garder(nv.publications.filter((p) => !p.estAutrice));
  $('blocNouvelles').hidden = !pubsNv.length;
  $('listeNouvelles').replaceChildren(...pubsNv.map((p) => cartePublication(p)));

  $('blocTendances').hidden = !t.tags.length;
  $('listeTendances').replaceChildren(...t.tags.map((tag) => {
    const b = el('button', 'trend-chip', `#${tag}`);
    b.type = 'button';
    b.addEventListener('click', () => { location.hash = `publications?tag=${encodeURIComponent(tag)}`; });
    return b;
  }));

  const pubs = garder(pourToi.publications).slice(0, 8);
  const liste = $('listeAccueil');
  if (!pubs.length) {
    liste.replaceChildren(el('div', 'empty-state', dejaVues.size ? 'Tu as tout vu pour le moment.' : 'Personne n\'a encore publié. Lance-toi avec « Partager quelque chose » !'));
  } else {
    liste.replaceChildren(...pubs.map((p) => cartePublication(p)));
    const lien = el('a', 'voir-tout', 'Voir toutes les publications →');
    lien.href = '#publications';
    liste.append(lien);
  }
}

// ---------- Publications ----------
for (const [cle, label] of Object.entries(LISTES.categories)) {
  const o = el('option', null, label);
  o.value = cle;
  $('pubCategory').append(o);
}
let vuePubs = 'pour-toi';
let pagePubs = 0;
let tagPubs = null;

async function chargerPublications(ajouter = false) {
  pagePubs = ajouter ? pagePubs + 1 : 0;
  const params = { vue: vuePubs, page: pagePubs };
  if ($('pubSearch').value.trim()) params.q = $('pubSearch').value.trim();
  if ($('pubCategory').value) params.categorie = $('pubCategory').value;
  if (tagPubs) params.tag = tagPubs;
  const r = await remplirListe($('listePublications'), params, { vide: 'Aucune publication ne correspond à ta recherche.', ajouter });
  $('plusPublications').hidden = !r.suite;
}

function ecranPublications(tag) {
  tagPubs = tag || null;
  $('filtreTag').hidden = !tagPubs;
  if (tagPubs) {
    $('filtreTag').replaceChildren(`Publications avec #${tagPubs} · `);
    const a = el('a', null, 'tout afficher');
    a.href = '#publications';
    $('filtreTag').append(a);
  }
  chargerPublications();
}
document.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-vue]').forEach((x) => x.classList.toggle('active', x === b));
  vuePubs = b.dataset.vue;
  chargerPublications();
}));
let minuteurRecherche;
$('pubSearch').addEventListener('input', () => { clearTimeout(minuteurRecherche); minuteurRecherche = setTimeout(() => chargerPublications(), 350); });
$('pubCategory').addEventListener('change', () => chargerPublications());
$('plusPublications').addEventListener('click', () => chargerPublications(true));

// ---------- Détail d'une publication ----------
let publicationOuverte = null;
async function ecranPublication(id) {
  afficher('publication');
  publicationOuverte = id;
  $('detailPublication').replaceChildren(el('div', 'loading', 'Chargement…'));
  $('listeCommentaires').replaceChildren();
  let r;
  try {
    r = await api(`/api/publications/${id}`);
  } catch (e) {
    $('detailPublication').replaceChildren(el('div', 'empty-state', e.message));
    return;
  }
  $('detailPublication').replaceChildren(cartePublication(r.publication, { detail: true }));
  afficherCommentaires(r.commentaires);
}

function afficherCommentaires(liste) {
  const zone = $('listeCommentaires');
  zone.replaceChildren();
  if (!liste.length) zone.append(el('p', 'private-hint', 'Pas encore de réponse. Sois la première à répondre !'));
  for (const c of liste) {
    const bloc = el('div', 'comment');
    const tete = el('div', 'comment-head');
    const nom = el('strong', null, c.auteur.prenom);
    nom.addEventListener('click', () => ouvrirProfil(c.auteur.id));
    const gauche = el('span');
    gauche.append(nom, ` · ${ilYa(c.creeLe)}`);
    const droite = el('span');
    if (c.estAutrice || EST_ADMIN) {
      const s = el('button', 'lien-discret', 'Supprimer');
      s.type = 'button';
      s.addEventListener('click', async () => {
        if (!confirm('Supprimer cette réponse ?')) return;
        await api(`/api/commentaires/${c.id}/supprimer`, { json: {} });
        bloc.remove();
      });
      droite.append(s);
    }
    if (!c.estAutrice) {
      const s = el('button', 'lien-discret', 'Signaler');
      s.type = 'button';
      s.addEventListener('click', () => ouvrirSignalement('commentaire', c.id));
      droite.append(' ', s);
    }
    tete.append(gauche, droite);
    bloc.append(tete, el('p', null, c.contenu));
    zone.append(bloc);
  }
}

$('formCommentaire').addEventListener('submit', async (e) => {
  e.preventDefault();
  const texte = $('texteCommentaire').value.trim();
  if (!texte) return;
  try {
    await api(`/api/publications/${publicationOuverte}/commentaires`, { json: { contenu: texte } });
    $('texteCommentaire').value = '';
    const r = await api(`/api/publications/${publicationOuverte}`);
    afficherCommentaires(r.commentaires);
  } catch (err) {
    toast(err.message);
  }
});
$('retourDetail').addEventListener('click', () => { location.hash = ecranPrecedent; });

// ---------- Publier ----------
let categorieChoisie = 'experience';
for (const [cle, label] of Object.entries(LISTES.categories)) {
  const b = el('button', `chip-btn${cle === categorieChoisie ? ' active' : ''}`, label);
  b.type = 'button';
  b.dataset.cat = cle;
  b.addEventListener('click', () => {
    categorieChoisie = cle;
    document.querySelectorAll('#chipsCategories .chip-btn').forEach((x) => x.classList.toggle('active', x === b));
    apercu();
  });
  $('chipsCategories').append(b);
}
for (const d of LISTES.domaines) {
  const o = el('option', null, d);
  o.value = d;
  $('inputDomaine').append(o);
}

function apercu() {
  $('prevAvatar').textContent = monProfil.prenom.charAt(0).toUpperCase();
  $('prevAvatar').style.background = monProfil.couleur;
  $('prevName').textContent = monProfil.prenom;
  $('prevCategory').textContent = LISTES.categories[categorieChoisie];
  $('prevTitle').textContent = $('inputTitle').value.trim() || 'Ton titre apparaîtra ici...';
  $('prevContent').textContent = $('inputContent').value.trim() || 'Le contenu de ton message s\'affichera au fur et à mesure que tu l\'écris.';
  const tags = $('inputTags').value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 5);
  $('prevTags').replaceChildren(...tags.map((t) => el('span', 'tag-chip', `#${t.replace(/^#/, '')}`)));
}
['inputTitle', 'inputContent', 'inputTags'].forEach((id) => $(id).addEventListener('input', apercu));

function ecranPublier() {
  if (!$('inputDomaine').value && monProfil.domaines.length) $('inputDomaine').value = monProfil.domaines[0];
  apercu();
}

$('formPublier').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('erreurPublier').hidden = true;
  const bouton = e.submitter || $('formPublier').querySelector('button[type=submit]');
  bouton.disabled = true;
  try {
    const r = await api('/api/publications', {
      json: {
        categorie: categorieChoisie,
        domaine: $('inputDomaine').value,
        titre: $('inputTitle').value,
        contenu: $('inputContent').value,
        tags: $('inputTags').value,
      },
    });
    $('formPublier').reset();
    toast('Ta publication est en ligne');
    location.hash = `publication/${r.id}`;
  } catch (err) {
    $('erreurPublier').textContent = err.message;
    $('erreurPublier').hidden = false;
  } finally {
    bouton.disabled = false;
  }
});

// ---------- Mon espace ----------
const VUES_PROFIL = ['profilVue', 'profilModif', 'profilActivite', 'profilEnregistres'];
const montrerVueProfil = (v) => VUES_PROFIL.forEach((x) => { $(x).hidden = x !== v; });
document.querySelectorAll('.js-retour-profil').forEach((b) => b.addEventListener('click', () => { montrerVueProfil('profilVue'); window.scrollTo(0, 0); }));

function puces(conteneur, liste, vide) {
  conteneur.replaceChildren(...(liste.length ? liste.map((x) => el('span', 'skill-chip', x)) : [el('span', 'private-hint', vide)]));
}

function ecranMonEspace() {
  montrerVueProfil('profilVue');
  const p = monProfil;
  const a = $('profAvatar');
  a.textContent = p.prenom.charAt(0).toUpperCase();
  a.style.background = p.couleur;
  $('profPrenom').textContent = p.prenom;
  $('profParcours').textContent = p.parcours || 'Ajoute ton parcours dans « Modifier le profil »';
  $('profMeta').textContent = [p.ville, p.ecole].filter(Boolean).join(' · ');
  $('profStatut').hidden = !p.statutRechercheLabel;
  $('profStatut').textContent = p.statutRechercheLabel;
  $('profBio').textContent = p.bio;
  $('profCherche').textContent = p.cherche || '—';
  $('profPropose').textContent = p.propose || '—';
  puces($('profCompetences'), p.competences, 'Aucune compétence ajoutée');
  puces($('profDomaines'), p.domaines, 'Aucun domaine');
  remplirListe($('listeMesPublications'), { vue: 'moi' }, { vide: 'Tu n\'as encore rien publié.' });
}

const { statuts } = await api('/api/profil');
for (const [cle, label] of Object.entries(statuts)) {
  const o = el('option', null, label);
  o.value = cle;
  $('setStatut').append(o);
}
for (const d of LISTES.domaines) {
  const l = el('label');
  const c = el('input');
  c.type = 'checkbox';
  c.value = d;
  l.append(c, el('span', null, d));
  $('setDomaines').append(l);
}

$('btnModifier').addEventListener('click', () => {
  const p = monProfil;
  $('setPrenom').value = p.prenom;
  $('setParcours').value = p.parcours;
  $('setVille').value = p.ville;
  $('setEcole').value = p.ecole;
  $('setStatut').value = p.statutRecherche;
  $('setBio').value = p.bio;
  $('setCherche').value = p.cherche;
  $('setPropose').value = p.propose;
  $('setCompetences').value = p.competences.join(', ');
  $('setMessages').checked = p.messagesAutorises;
  $('setDomaines').querySelectorAll('input').forEach((c) => { c.checked = p.domaines.includes(c.value); });
  $('erreurProfil').hidden = true;
  montrerVueProfil('profilModif');
  window.scrollTo(0, 0);
});

$('formProfil').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api('/api/profil', {
      json: {
        prenom: $('setPrenom').value, parcours: $('setParcours').value, ville: $('setVille').value, ecole: $('setEcole').value,
        statutRecherche: $('setStatut').value, bio: $('setBio').value, cherche: $('setCherche').value, propose: $('setPropose').value,
        competences: $('setCompetences').value, messagesAutorises: $('setMessages').checked,
        domaines: [...$('setDomaines').querySelectorAll('input:checked')].map((c) => c.value),
      },
    });
    monProfil = r.profil;
    toast('Profil enregistré');
    ecranMonEspace();
  } catch (err) {
    $('erreurProfil').textContent = err.message;
    $('erreurProfil').hidden = false;
  }
});

$('btnActivite').addEventListener('click', async () => {
  montrerVueProfil('profilActivite');
  const r = await api('/api/activite');
  $('statPubs').textContent = r.totaux.publications;
  $('statSoutiens').textContent = r.totaux.soutiens;
  $('statCommentaires').textContent = r.totaux.commentaires;
  $('listeActivite').replaceChildren(...(r.publications.length ? r.publications.map((p) => {
    const ligne = el('div', 'activity-row');
    const titre = el('div', 'activity-row-title', p.titre);
    titre.addEventListener('click', () => { location.hash = `publication/${p.id}`; });
    ligne.append(titre, el('div', 'activity-row-nums', `${p.soutiens} soutien${p.soutiens > 1 ? 's' : ''} · ${p.commentaires} réponse${p.commentaires > 1 ? 's' : ''}`));
    return ligne;
  }) : [el('p', 'profile-empty', 'Tu n\'as encore rien publié.')]));
});

$('btnEnregistres').addEventListener('click', () => {
  montrerVueProfil('profilEnregistres');
  remplirListe($('listeEnregistres'), { vue: 'enregistrees' }, { vide: 'Tu n\'as encore rien enregistré. Utilise le marque-page sous une publication.' });
});

// ---------- Profil d'une autre membre ----------
let profilOuvert = null;
async function ouvrirProfil(id) {
  if (id === MOI.id) { location.hash = 'mon-espace'; return; }
  try {
    const { profil } = await api(`/api/membres/${id}`);
    profilOuvert = profil;
    const a = $('modalAvatar');
    a.textContent = profil.prenom.charAt(0).toUpperCase();
    a.style.background = profil.couleur;
    $('modalNom').textContent = profil.prenom;
    $('modalMeta').textContent = [profil.parcours, profil.ville, profil.statutRechercheLabel].filter(Boolean).join(' · ');
    $('modalBio').textContent = profil.bio || '';
    puces($('modalDomaines'), profil.domaines, '');
    $('modalProfil').classList.add('open');
  } catch (e) {
    toast(e.message);
  }
}
$('modalFermer').addEventListener('click', () => $('modalProfil').classList.remove('open'));
$('modalProfil').addEventListener('click', (e) => { if (e.target.id === 'modalProfil') $('modalProfil').classList.remove('open'); });
$('modalSignaler').addEventListener('click', () => {
  $('modalProfil').classList.remove('open');
  ouvrirSignalement('membre', profilOuvert.id);
});

// ---------- Signalement ----------
let cibleSignalement = null;
for (const [cle, label] of Object.entries(LISTES.motifs)) {
  const o = el('option', null, label);
  o.value = cle;
  $('signalMotif').append(o);
}
function ouvrirSignalement(type, id) {
  cibleSignalement = { type, id };
  $('formSignalement').reset();
  $('modalSignalement').classList.add('open');
}
const fermerSignalement = () => $('modalSignalement').classList.remove('open');
$('signalFermer').addEventListener('click', fermerSignalement);
$('modalSignalement').addEventListener('click', (e) => { if (e.target.id === 'modalSignalement') fermerSignalement(); });
$('formSignalement').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/signalements', { json: { ...cibleSignalement, motif: $('signalMotif').value, details: $('signalDetails').value } });
    fermerSignalement();
    toast('Merci, ton signalement a été envoyé à l\'équipe');
  } catch (err) {
    toast(err.message);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { $('modalProfil').classList.remove('open'); fermerSignalement(); }
});

router();
