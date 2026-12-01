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
const ECRANS = ['accueil', 'publications', 'publication', 'publier', 'opportunites', 'proposer-offre', 'evenements', 'proposer-evenement', 'echanges', 'mon-espace', 'a-propos'];
let ecranPrecedent = 'publications';

function afficher(nom) {
  for (const e of ECRANS) $(`screen-${e}`).hidden = e !== nom;
  document.querySelectorAll('.nav-item[data-screen]').forEach((b) => {
    const parent = { publication: 'publications', publier: 'publications', 'proposer-offre': 'opportunites', 'proposer-evenement': 'evenements' }[nom];
    const actif = b.dataset.screen === nom || b.dataset.screen === parent;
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
  if (nom === 'echanges') return ecranEchanges(id);
  if (!ECRANS.includes(nom)) return (location.hash = 'accueil');
  if (nom !== 'publication') ecranPrecedent = brut;
  afficher(nom);
  if (nom === 'accueil') ecranAccueil();
  if (nom === 'publications') ecranPublications(params.get('tag'));
  if (nom === 'publier') ecranPublier();
  if (nom === 'mon-espace') ecranMonEspace();
  if (nom === 'opportunites') chargerOffres();
  if (nom === 'evenements') chargerEvenements();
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
  if (tagPubs) {
    vuePubs = 'recent';
    document.querySelectorAll('[data-vue]').forEach((x) => x.classList.toggle('active', x.dataset.vue === 'recent'));
    $('zoneTendances').hidden = true;
    $('barreFiltres').hidden = false;
    $('listePublications').hidden = false;
  } else if (!$('zoneTendances').hidden) {
    return chargerSujets();
  }
  $('filtreTag').hidden = !tagPubs;
  if (tagPubs) {
    $('filtreTag').replaceChildren(`Publications avec #${tagPubs} · `);
    const a = el('a', null, 'tout afficher');
    a.href = '#publications';
    $('filtreTag').append(a);
  }
  chargerPublications();
}
function activerOnglet(vue) {
  document.querySelectorAll('[data-vue]').forEach((x) => x.classList.toggle('active', x.dataset.vue === vue));
  const tendances = vue === 'tendances';
  $('zoneTendances').hidden = !tendances;
  $('barreFiltres').hidden = tendances;
  $('listePublications').hidden = tendances;
  if (tendances) {
    $('plusPublications').hidden = true;
    return chargerSujets();
  }
  vuePubs = vue;
  chargerPublications();
}
document.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => {
  if (tagPubs) { history.replaceState(null, '', '#publications'); tagPubs = null; $('filtreTag').hidden = true; }
  activerOnglet(b.dataset.vue);
}));

async function chargerSujets() {
  const zone = $('listeSujets');
  zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  const { tags } = await api('/api/tendances?max=15').catch(() => ({ tags: [] }));
  if (!tags.length) return zone.replaceChildren(el('div', 'empty-state', 'Pas encore assez de publications avec des mots-clés pour dégager des tendances.'));
  zone.replaceChildren(...tags.map((t, i) => {
    const b = el('button', 'sujet');
    b.type = 'button';
    const texte = el('div');
    texte.append(el('div', 'sujet-sous', 'Tendance dans la communauté'), el('div', 'sujet-nom', `#${t}`));
    b.append(el('span', 'sujet-rang', String(i + 1)), texte);
    b.addEventListener('click', () => { location.hash = `publications?tag=${encodeURIComponent(t)}`; });
    return b;
  }));
}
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
const VUES_PROFIL = ['profilVue', 'profilModif', 'profilActivite', 'profilEnregistres', 'profilDonnees'];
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

const { statuts, couleurs } = await api('/api/profil');
let couleurChoisie = monProfil.couleur;
for (const c of couleurs) {
  const b = el('button', 'pastille');
  b.type = 'button';
  b.style.background = c;
  b.dataset.couleur = c;
  b.setAttribute('aria-label', `Couleur ${c}`);
  b.addEventListener('click', () => {
    couleurChoisie = c;
    $('setCouleurs').querySelectorAll('.pastille').forEach((x) => {
      x.classList.toggle('choisie', x === b);
      x.textContent = x === b ? monProfil.prenom.charAt(0).toUpperCase() : '';
    });
  });
  $('setCouleurs').append(b);
}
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
  couleurChoisie = p.couleur;
  $('setCouleurs').querySelectorAll('.pastille').forEach((x) => {
    x.classList.toggle('choisie', x.dataset.couleur === p.couleur);
    x.textContent = x.dataset.couleur === p.couleur ? p.prenom.charAt(0).toUpperCase() : '';
  });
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
        competences: $('setCompetences').value, messagesAutorises: $('setMessages').checked, couleur: couleurChoisie,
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

$('btnActivite').addEventListener('click', async () => {
  const r = await api('/api/evenements?vue=mes-evenements').catch(() => ({ evenements: [] }));
  $('listeMesEvenements').replaceChildren(...(r.evenements.length ? r.evenements.map(carteEvenement) : [el('p', 'profile-empty', 'Tu ne participes à aucun événement pour le moment.')]));
});

$('btnEnregistres').addEventListener('click', () => {
  montrerVueProfil('profilEnregistres');
  remplirListe($('listeEnregistres'), { vue: 'enregistrees' }, { vide: 'Tu n\'as encore rien enregistré. Utilise le marque-page sous une publication.' });
});

// ---------- Profil d'une autre membre ----------
let profilOuvert = null;
let relationOuverte = null;
async function ouvrirProfil(id) {
  if (id === MOI.id) { location.hash = 'mon-espace'; return; }
  try {
    const { profil, relation } = await api(`/api/membres/${id}`);
    profilOuvert = profil;
    relationOuverte = relation;
    $('modalDemande').hidden = !profil.peutDemander;
    $('modalMessage').value = '';
    majMotsModal();
    $('modalOuvrirChat').hidden = !relation.conversationId || relation.conversationStatut === 'refusee';
    const info = relation.jeBloque ? 'Tu as bloqué cette membre.'
      : relation.conversationStatut === 'refusee' ? 'Cette membre n\'a pas accepté ta demande d\'échange.'
      : !profil.messagesAutorises && !relation.conversationId ? 'Cette membre ne reçoit pas de demandes de messages privés.' : '';
    $('modalInfo').hidden = !info;
    $('modalInfo').textContent = info;
    $('modalBloquer').textContent = relation.jeBloque ? 'Débloquer' : 'Bloquer';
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

// ---------- Listes déroulantes (filières, contrats, formats...) ----------
function remplirSelect(select, objetOuListe) {
  const entrees = Array.isArray(objetOuListe) ? objetOuListe.map((x) => [x, x]) : Object.entries(objetOuListe);
  for (const [v, l] of entrees) {
    const o = el('option', null, l);
    o.value = v;
    select.append(o);
  }
}
['jobDomaine', 'offDomaine', 'evDomaine', 'evtDomaine'].forEach((id) => remplirSelect($(id), LISTES.domaines));
remplirSelect($('jobContrat'), LISTES.contrats);
remplirSelect($('offContrat'), LISTES.contrats);
remplirSelect($('jobMode'), LISTES.modes);
remplirSelect($('offMode'), LISTES.modes);
remplirSelect($('evFormat'), LISTES.formats);
remplirSelect($('evtFormat'), LISTES.formats);
remplirSelect($('evTheme'), LISTES.themes);
remplirSelect($('evtTheme'), LISTES.themes);
document.querySelectorAll('.js-retour').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.retour; }));

function lienExterne(url, texte, classe) {
  const a = el('a', classe, texte);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer nofollow';
  a.addEventListener('click', (e) => e.stopPropagation());
  return a;
}

function lienSignaler(type, id) {
  const b = el('button', 'lien-action', 'Signaler');
  b.type = 'button';
  b.addEventListener('click', () => ouvrirSignalement(type, id));
  return b;
}

function lienSupprimer(url, carte, message) {
  const b = el('button', 'lien-action danger', 'Supprimer');
  b.type = 'button';
  b.addEventListener('click', async () => {
    if (!confirm(message)) return;
    await api(url, { json: {} });
    carte.remove();
    toast('Supprimé');
  });
  return b;
}

// ---------- Opportunités ----------
let pageOffres = 0;
function carteOffre(o) {
  const carte = el('article', 'job-card');
  const details = el('div', 'job-details');
  const tete = el('div', 'job-header');
  tete.append(el('h3', 'job-title', o.titre), el('span', `badge-job${o.contrat === 'cdi' ? ' cdi' : ''}`, o.contratLabel));
  details.append(tete);
  details.append(el('div', 'company-info', [o.organisation, [o.ville, o.pays].filter(Boolean).join(', '), o.modeLabel].filter(Boolean).join(' · ')));
  const desc = el('p', 'job-desc', o.description);
  details.append(desc);
  const tags = el('div', 'job-tags');
  if (o.domaine) tags.append(el('span', 'job-tag', o.domaine));
  for (const t of o.tags) tags.append(el('span', 'job-tag', t));
  if (o.dateLimite) tags.append(el('span', 'job-tag', `Jusqu'au ${new Date(o.dateLimite).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`));
  details.append(tags);
  const pied = el('div', 'job-foot');
  const qui = el('span', 'job-by', `Partagée par ${o.auteur.prenom} · ${ilYa(o.creeLe)}`);
  qui.addEventListener('click', () => ouvrirProfil(o.auteur.id));
  pied.append(qui);
  if (o.estAutrice || EST_ADMIN) pied.append(lienSupprimer(`/api/opportunites/${o.id}/supprimer`, carte, 'Supprimer cette offre ?'));
  if (!o.estAutrice) pied.append(lienSignaler('opportunite', o.id));
  details.append(pied);
  carte.append(details);
  if (o.lien) carte.append(lienExterne(o.lien, 'Voir l\'offre', 'btn-apply'));
  else {
    const b = el('button', 'btn-apply', 'Lire la suite');
    b.type = 'button';
    b.addEventListener('click', () => { desc.classList.toggle('ouvert'); b.textContent = desc.classList.contains('ouvert') ? 'Réduire' : 'Lire la suite'; });
    carte.append(b);
  }
  return carte;
}

async function chargerOffres(ajouter = false) {
  pageOffres = ajouter ? pageOffres + 1 : 0;
  const params = { page: pageOffres };
  const champs = { q: 'jobRecherche', lieu: 'jobLieu', domaine: 'jobDomaine', contrat: 'jobContrat', mode: 'jobMode' };
  for (const [k, id] of Object.entries(champs)) if ($(id).value.trim()) params[k] = $(id).value.trim();
  const zone = $('listeOffres');
  if (!ajouter) zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/opportunites?${new URLSearchParams(params)}`);
    if (!ajouter) zone.replaceChildren();
    if (!r.opportunites.length && !ajouter) zone.append(el('div', 'empty-state', 'Aucune offre pour le moment. Tu en connais une ? Partage-la avec « + Partager une offre ».'));
    for (const o of r.opportunites) zone.append(carteOffre(o));
    $('plusOffres').hidden = !r.suite;
  } catch (e) {
    zone.replaceChildren(el('div', 'empty-state', e.message));
  }
}
let minuteurOffres;
['jobRecherche', 'jobLieu'].forEach((id) => $(id).addEventListener('input', () => { clearTimeout(minuteurOffres); minuteurOffres = setTimeout(() => chargerOffres(), 350); }));
['jobDomaine', 'jobContrat', 'jobMode'].forEach((id) => $(id).addEventListener('change', () => chargerOffres()));
$('plusOffres').addEventListener('click', () => chargerOffres(true));

$('formOffre').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('erreurOffre').hidden = true;
  try {
    await api('/api/opportunites', {
      json: {
        titre: $('offTitre').value, organisation: $('offOrga').value, contrat: $('offContrat').value, mode: $('offMode').value,
        ville: $('offVille').value, pays: $('offPays').value, domaine: $('offDomaine').value, dateLimite: $('offLimite').value,
        description: $('offDescription').value, lien: $('offLien').value.trim(), tags: $('offTags').value,
      },
    });
    $('formOffre').reset();
    toast('Merci, ton offre est en ligne');
    location.hash = 'opportunites';
  } catch (err) {
    $('erreurOffre').textContent = err.message;
    $('erreurOffre').hidden = false;
    window.scrollTo(0, 0);
  }
});

// ---------- Événements ----------
let pageEvenements = 0;
let vueEvenements = 'a-venir';
const MOIS = ['Janv', 'Févr', 'Mars', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];

function carteEvenement(ev) {
  const carte = el('article', 'event-card');
  const [date, heure] = ev.debut.split('T');
  const [, mois, jour] = date.split('-');
  const boiteDate = el('div', 'event-date');
  boiteDate.append(el('span', 'day', String(Number(jour))), el('span', 'month', MOIS[Number(mois) - 1]));
  const info = el('div', 'event-info');
  const badges = el('div', 'event-badges');
  badges.append(el('span', `event-type${ev.format === 'online' ? ' online' : ''}`, ev.formatLabel), el('span', 'event-type theme', ev.themeLabel));
  info.append(badges, el('h3', 'event-title', ev.titre), el('p', 'event-desc', ev.description));
  const meta = el('div', 'event-meta');
  const finHeure = ev.fin ? ev.fin.split('T')[1] : null;
  meta.append(el('span', null, finHeure ? `${heure.replace(':', 'h')} - ${finHeure.replace(':', 'h')}` : heure.replace(':', 'h')));
  if (ev.lieu || ev.pays) meta.append(el('span', null, [ev.lieu, ev.format === 'presentiel' ? ev.pays : null].filter(Boolean).join(', ')));
  if (ev.domaine) meta.append(el('span', null, ev.domaine));
  info.append(meta);
  const pied = el('div', 'job-foot');
  const qui = el('span', 'job-by', `Proposé par ${ev.auteur.prenom}${ev.participantes !== undefined ? ` · ${ev.participantes} participante${ev.participantes > 1 ? 's' : ''} (visible par toi seule)` : ''}`);
  qui.addEventListener('click', () => ouvrirProfil(ev.auteur.id));
  pied.append(qui);
  if (ev.estAutrice || EST_ADMIN) pied.append(lienSupprimer(`/api/evenements/${ev.id}/supprimer`, carte, 'Supprimer cet événement ?'));
  if (!ev.estAutrice) pied.append(lienSignaler('evenement', ev.id));
  info.append(pied);

  const actions = el('div', 'event-actions');
  const b = el('button', `btn-register${ev.participe ? ' is-registered' : ''}`, ev.participe ? 'Je participe ✓' : 'Je participe');
  b.type = 'button';
  b.addEventListener('click', async () => {
    const r = await api(`/api/evenements/${ev.id}/participer`, { json: {} });
    ev.participe = r.participe;
    b.classList.toggle('is-registered', r.participe);
    b.textContent = r.participe ? 'Je participe ✓' : 'Je participe';
    toast(r.participe ? 'Ajouté à « Je participe »' : 'Participation retirée');
  });
  actions.append(b);
  if (ev.lien) actions.append(lienExterne(ev.lien, ev.format === 'online' ? 'Lien de connexion' : 'Inscription', 'btn-apply'));
  carte.append(boiteDate, info, actions);
  return carte;
}

async function chargerEvenements(ajouter = false) {
  pageEvenements = ajouter ? pageEvenements + 1 : 0;
  const params = { page: pageEvenements };
  if (vueEvenements === 'mes-evenements') params.vue = 'mes-evenements';
  const champs = { q: 'evRecherche', lieu: 'evLieu', domaine: 'evDomaine', format: 'evFormat', theme: 'evTheme' };
  for (const [k, id] of Object.entries(champs)) if ($(id).value.trim()) params[k] = $(id).value.trim();
  const zone = $('listeEvenements');
  if (!ajouter) zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/evenements?${new URLSearchParams(params)}`);
    if (!ajouter) zone.replaceChildren();
    if (!r.evenements.length && !ajouter) {
      zone.append(el('div', 'empty-state', vueEvenements === 'mes-evenements'
        ? 'Tu ne participes à aucun événement pour le moment.'
        : 'Aucun événement à venir. Tu organises quelque chose ? Propose-le avec « + Proposer un événement ».'));
    }
    for (const ev of r.evenements) zone.append(carteEvenement(ev));
    $('plusEvenements').hidden = !r.suite;
  } catch (e) {
    zone.replaceChildren(el('div', 'empty-state', e.message));
  }
}
let minuteurEv;
['evRecherche', 'evLieu'].forEach((id) => $(id).addEventListener('input', () => { clearTimeout(minuteurEv); minuteurEv = setTimeout(() => chargerEvenements(), 350); }));
['evDomaine', 'evFormat', 'evTheme'].forEach((id) => $(id).addEventListener('change', () => chargerEvenements()));
$('plusEvenements').addEventListener('click', () => chargerEvenements(true));
document.querySelectorAll('[data-vue-ev]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-vue-ev]').forEach((x) => x.classList.toggle('active', x === b));
  vueEvenements = b.dataset.vueEv;
  chargerEvenements();
}));

$('formEvenement').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('erreurEvenement').hidden = true;
  try {
    await api('/api/evenements', {
      json: {
        titre: $('evtTitre').value, format: $('evtFormat').value, theme: $('evtTheme').value, debut: $('evtDebut').value,
        fin: $('evtFin').value, lieu: $('evtLieu').value, pays: $('evtPays').value, domaine: $('evtDomaine').value,
        description: $('evtDescription').value, lien: $('evtLien').value.trim(),
      },
    });
    $('formEvenement').reset();
    toast('Ton événement est en ligne');
    location.hash = 'evenements';
  } catch (err) {
    $('erreurEvenement').textContent = err.message;
    $('erreurEvenement').hidden = false;
    window.scrollTo(0, 0);
  }
});

// ---------- Échanges (messages privés) ----------
const MOTS_MAX = 100;
const compterMots = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
function compteurMots(zone, affichage, bouton) {
  const maj = () => {
    const n = compterMots(zone.value);
    affichage.textContent = `${n} / ${MOTS_MAX} mots`;
    affichage.classList.toggle('warning', n > MOTS_MAX);
    if (bouton) bouton.disabled = n === 0 || n > MOTS_MAX;
  };
  zone.addEventListener('input', maj);
  return maj;
}

let conversationOuverte = null;
let minuteurChat = null;
const majMotsChat = compteurMots($('chatTexte'), $('chatMots'), $('chatSaisie').querySelector('button'));
const majMotsModal = compteurMots($('modalMessage'), $('modalMots'), $('modalEnvoyer'));

async function majBadge() {
  try {
    const r = await api('/api/echanges/compteur');
    $('badgeEchanges').hidden = !r.total;
    $('badgeEchanges').textContent = r.total > 9 ? '9+' : String(r.total);
  } catch { /* hors ligne : on réessaiera */ }
}
majBadge();
setInterval(majBadge, 60_000);

async function ecranEchanges(id) {
  afficher('echanges');
  await chargerDiscussions();
  if (id) ouvrirDiscussion(id);
  else {
    $('chatContainer').classList.remove('chat-open');
    fermerDiscussion();
  }
}

async function chargerDiscussions() {
  const zone = $('listeDiscussions');
  const r = await api('/api/echanges').catch(() => ({ conversations: [] }));
  if (!r.conversations.length) {
    zone.replaceChildren(el('p', 'chat-vide espace-interne', 'Aucune discussion pour le moment.'));
    return;
  }
  zone.replaceChildren(...r.conversations.map((c) => {
    const item = el('div', `contact-item${c.id === conversationOuverte ? ' active' : ''}${c.nonLu ? ' non-lu' : ''}`);
    item.append(avatar('chat-avatar', c.autre));
    const info = el('div', 'contact-info');
    const nom = el('div', 'name', c.autre.prenom);
    if (c.statut === 'en_attente') nom.append(el('span', 'etiquette-demande', c.demandeRecue ? 'Demande reçue' : 'En attente'));
    info.append(nom, el('div', 'preview', c.dernier || ''));
    item.append(info);
    item.addEventListener('click', () => { location.hash = `echanges/${c.id}`; });
    return item;
  }));
}

function fermerDiscussion() {
  conversationOuverte = null;
  clearInterval(minuteurChat);
  $('chatTitre').textContent = 'Choisis une discussion';
  $('chatMenu').hidden = true;
  $('chatDemande').hidden = true;
  $('chatSaisie').hidden = true;
  $('listeMessages').replaceChildren(el('p', 'chat-vide', 'Pour écrire à une membre, ouvre son profil en cliquant sur son prénom, puis envoie-lui une demande d\'échange.'));
}

let conversationCourante = null;
async function ouvrirDiscussion(id, silencieux = false) {
  let r;
  try {
    r = await api(`/api/echanges/${id}`);
  } catch (e) {
    toast(e.message);
    return;
  }
  const c = r.conversation;
  const nouvelle = conversationOuverte !== id;
  conversationOuverte = id;
  conversationCourante = c;
  $('chatContainer').classList.add('chat-open');
  $('chatTitre').textContent = `Discussion avec ${c.autre.prenom}`;
  $('chatMenu').hidden = false;
  $('chatBloquer').textContent = c.jeBloque ? 'Débloquer' : 'Bloquer';

  const liste = $('listeMessages');
  const enBas = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 40;
  liste.replaceChildren(...r.messages.map((m) => {
    const bulle = el('div', `msg ${m.deMoi ? 'sent' : 'received'}`, m.contenu);
    bulle.append(el('div', 'msg-heure', ilYa(m.creeLe)));
    return bulle;
  }));
  if (nouvelle || enBas) liste.scrollTop = liste.scrollHeight;

  const attente = c.statut === 'en_attente';
  $('chatDemande').hidden = !attente;
  if (attente) {
    $('chatDemandeTexte').textContent = c.demandeRecue
      ? `${c.autre.prenom} aimerait échanger avec toi. Si tu acceptes, vous pourrez vous écrire. Si tu refuses, elle ne pourra plus t'envoyer de demande.`
      : `Ta demande a été envoyée à ${c.autre.prenom}. Tu pourras écrire dès qu'elle l'aura acceptée.`;
    $('chatAccepter').parentElement.hidden = !c.demandeRecue;
  }
  $('chatSaisie').hidden = c.statut !== 'acceptee' || c.bloquee || !c.autre.active;
  if (c.bloquee && c.statut === 'acceptee') {
    $('chatDemande').hidden = false;
    $('chatDemandeTexte').textContent = c.jeBloque ? 'Tu as bloqué cette membre. Débloque-la pour lui écrire à nouveau.' : 'Cette discussion n\'est plus disponible.';
    $('chatAccepter').parentElement.hidden = true;
  }
  if (nouvelle) {
    majMotsChat();
    clearInterval(minuteurChat);
    minuteurChat = setInterval(() => {
      if (conversationOuverte === id && !document.hidden && !$('screen-echanges').hidden) ouvrirDiscussion(id, true);
    }, 10_000);
  }
  if (!silencieux || nouvelle) { chargerDiscussions(); majBadge(); }
}

$('chatRetour').addEventListener('click', () => { location.hash = 'echanges'; });
$('chatSaisie').addEventListener('submit', async (e) => {
  e.preventDefault();
  const texte = $('chatTexte').value.trim();
  if (!texte || !conversationOuverte) return;
  try {
    await api(`/api/echanges/${conversationOuverte}/messages`, { json: { contenu: texte } });
    $('chatTexte').value = '';
    majMotsChat();
    ouvrirDiscussion(conversationOuverte);
  } catch (err) {
    toast(err.message);
  }
});
$('chatTexte').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('chatSaisie').requestSubmit(); }
});
const repondre = (decision) => async () => {
  try {
    await api(`/api/echanges/${conversationOuverte}/repondre`, { json: { decision } });
    if (decision === 'refuser') { toast('Demande refusée'); location.hash = 'echanges'; return; }
    toast('Demande acceptée, vous pouvez échanger');
    ouvrirDiscussion(conversationOuverte);
  } catch (err) {
    toast(err.message);
  }
};
$('chatAccepter').addEventListener('click', repondre('accepter'));
$('chatRefuser').addEventListener('click', repondre('refuser'));
$('chatProfil').addEventListener('click', () => conversationCourante && ouvrirProfil(conversationCourante.autre.id));
$('chatSignaler').addEventListener('click', () => conversationOuverte && ouvrirSignalement('conversation', conversationOuverte));
$('chatMasquer').addEventListener('click', async () => {
  if (!confirm('Masquer cette discussion ? Elle réapparaîtra si tu reçois un nouveau message.')) return;
  await api(`/api/echanges/${conversationOuverte}/masquer`, { json: {} });
  location.hash = 'echanges';
});
$('chatBloquer').addEventListener('click', async () => {
  const c = conversationCourante;
  if (!c) return;
  if (!c.jeBloque && !confirm(`Bloquer ${c.autre.prenom} ? Vous ne pourrez plus vous écrire.`)) return;
  const r = await api(`/api/membres/${c.autre.id}/bloquer`, { json: {} });
  toast(r.bloquee ? `${c.autre.prenom} est bloquée` : `${c.autre.prenom} est débloquée`);
  ouvrirDiscussion(conversationOuverte);
});

// Demande d'échange depuis le profil d'une membre
$('modalEnvoyer').addEventListener('click', async () => {
  try {
    const r = await api('/api/echanges', { json: { destinataireId: profilOuvert.id, message: $('modalMessage').value } });
    $('modalProfil').classList.remove('open');
    toast('Demande envoyée');
    location.hash = `echanges/${r.id}`;
  } catch (err) {
    toast(err.message);
  }
});
$('modalOuvrirChat').addEventListener('click', () => {
  $('modalProfil').classList.remove('open');
  location.hash = `echanges/${relationOuverte.conversationId}`;
});
$('modalBloquer').addEventListener('click', async () => {
  if (!relationOuverte.jeBloque && !confirm(`Bloquer ${profilOuvert.prenom} ? Vous ne pourrez plus vous écrire.`)) return;
  const r = await api(`/api/membres/${profilOuvert.id}/bloquer`, { json: {} });
  toast(r.bloquee ? `${profilOuvert.prenom} est bloquée` : `${profilOuvert.prenom} est débloquée`);
  $('modalProfil').classList.remove('open');
});

// ---------- Mes données ----------
$('btnDonnees').addEventListener('click', () => {
  montrerVueProfil('profilDonnees');
  $('champMdpSuppression').hidden = !MOI.motDePasse;
  $('erreurSuppression').hidden = true;
  window.scrollTo(0, 0);
});
$('formSuppression').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!confirm('Dernière confirmation : supprimer définitivement ton compte SororIT ?')) return;
  try {
    await api('/api/compte/supprimer', { json: { confirmation: $('supConfirm').value.trim(), motDePasse: $('supMdp').value } });
    location.href = '/?compte-supprime=1';
  } catch (err) {
    $('erreurSuppression').textContent = err.message;
    $('erreurSuppression').hidden = false;
  }
});
if (EST_ADMIN) $('formSuppression').closest('.section-box').hidden = true;

router();
