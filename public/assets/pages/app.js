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
// Sur téléphone, Déconnexion et l'Espace admin sont dans Mon Espace (rubrique « Plus »).
$('espaceAdmin').hidden = !EST_ADMIN;
$('espaceDeconnexion').addEventListener('click', deconnexion);

// ---------- Outils d'affichage ----------
function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined && texte !== null) e.textContent = texte;
  return e;
}

// Prénom et parcours en bas de la barre latérale.
function majNavMoi() {
  const a = $('navMoiAvatar');
  a.textContent = (monProfil.prenom || '?').charAt(0).toUpperCase();
  if (monProfil.couleur) a.style.background = monProfil.couleur;
  $('navMoiPrenom').textContent = monProfil.prenom || '';
  $('navMoiParcours').textContent = monProfil.parcours || '';
  $('navMoi').hidden = false;
  const t = $('topbarAvatar');
  if (t) {
    t.textContent = a.textContent;
    if (monProfil.couleur) t.style.background = monProfil.couleur;
  }
}
majNavMoi();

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
  a.style.background = personne.couleur || '#4e3189';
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

const CLASSE_BADGE = {
  entraide: 'entraide',
  projet: 'projet',
  conseil: 'conseil',
  experience: 'experience',
  avis: 'avis',
  ressource: 'ressource',
  victoire: 'victoire',
  encouragement: 'encouragement',
};

// ---------- Publication ----------
// Présentation « en marge » : la marge porte la date, l'autrice et la catégorie ;
// le corps porte le titre, le texte, les mots-clés et les actions.
function cartePublication(p, { detail = false } = {}) {
  const classes = ['pub-post-card', 'publication', CLASSE_BADGE[p.categorie], p.aLaUne && 'est-une', detail && 'est-detail'];
  const carte = el('article', classes.filter(Boolean).join(' '));

  const marge = el('div', 'pub-marge');
  const date = el('time', 'pub-date', ilYa(p.creeLe));
  date.dateTime = p.creeLe;
  const auteur = el('div', 'pub-author-info');
  auteur.append(avatar('pub-author-avatar', p.auteur));
  const details = el('div', 'pub-author-details');
  details.append(el('div', 'name', p.auteur.prenom));
  const sousTitre = [p.auteur.parcours, p.auteur.ville].filter(Boolean).join(' · ');
  if (sousTitre) details.append(el('div', 'meta', sousTitre));
  auteur.append(details);
  auteur.addEventListener('click', (e) => { e.stopPropagation(); ouvrirProfil(p.auteur.id); });

  const badges = el('div', 'post-badges');
  if (p.aLaUne) badges.append(el('span', 'badge-une', 'À la une'));
  badges.append(el('span', `pub-badge-post ${CLASSE_BADGE[p.categorie] || ''}`, p.categorieLabel));
  marge.append(date, auteur, badges);

  const corps = el('div', 'pub-corps');
  const titre = el('h3', 'home-post-title', p.titre);
  const contenu = el('p', `pub-post-content${detail ? ' full' : ''}`, p.contenu);
  corps.append(titre, contenu);
  carte.append(marge, corps);

  if (p.tags.length || p.domaine) {
    const tags = el('div', 'home-tags');
    if (p.domaine) tags.append(el('span', 'home-tag', p.domaine));
    for (const t of p.tags) {
      const tag = el('span', 'home-tag', `#${t}`);
      tag.addEventListener('click', (e) => { e.stopPropagation(); location.hash = `publications?tag=${encodeURIComponent(t)}`; });
      tags.append(tag);
    }
    corps.append(tags);
  }

  const pied = el('div', 'pub-post-footer');
  const repondre = boutonAction('pub-reply-btn', 'repondre', 'Répondre');
  repondre.addEventListener('click', (e) => { e.stopPropagation(); location.hash = `publication/${p.id}`; });
  const soutien = boutonAction('pub-support-btn', 'soutien', 'Soutenir');
  const majCoeur = () => {
    soutien.classList.toggle('active', p.soutenue);
    soutien.setAttribute('aria-pressed', String(!!p.soutenue));
  };
  majCoeur();
  soutien.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (soutien.disabled) return;
    soutien.disabled = true; // un double appui ne doit pas envoyer deux bascules
    try {
      const r = await api(`/api/publications/${p.id}/soutien`, { json: {} });
      p.soutenue = r.soutenue;
      majCoeur();
      toast(r.soutenue ? 'Soutien envoyé, seule l\'autrice le voit' : 'Soutien retiré');
    } catch (err) {
      toast(err.message);
    } finally {
      soutien.disabled = false;
    }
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
  pied.append(soutien, repondre, garder);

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
  // Menu « ⋯ » au bout de la ligne d'actions : Signaler, Supprimer, Mettre à la une (mêmes actions qu'avant).
  const plus = el('details', 'post-plus');
  const resume = el('summary', null, '⋯');
  resume.title = 'Plus d\'actions';
  resume.setAttribute('aria-label', 'Plus d\'actions');
  plus.append(resume, menu);
  plus.addEventListener('click', (e) => {
    e.stopPropagation(); // ouvrir le menu ne doit pas ouvrir la publication
    if (e.target.closest('.post-menu')) plus.open = false;
  });
  pied.append(plus);
  corps.append(pied);

  // Sous sa propre publication seulement : l'API n'envoie « soutiens » qu'à l'autrice.
  if (p.estAutrice && p.soutiens > 0) {
    const aimee = el('button', 'pub-aimee', `Aimée par ${p.soutiens} personne${p.soutiens > 1 ? 's' : ''}`);
    aimee.type = 'button';
    aimee.title = 'Visible par toi seule';
    aimee.addEventListener('click', (e) => { e.stopPropagation(); ouvrirAimees(p.id); });
    corps.append(aimee);
  }

  if (!detail) carte.addEventListener('click', () => { location.hash = `publication/${p.id}`; });
  return carte;
}

// Prénoms de celles qui ont aimé ma publication.
async function ouvrirAimees(id) {
  try {
    const { personnes } = await api(`/api/publications/${id}/soutien`);
    $('aimeesListe').replaceChildren(...(personnes.length ? personnes.map((x) => {
      const b = el('button', 'aimees-personne');
      b.type = 'button';
      b.append(avatar('pub-author-avatar', x), el('span', null, x.prenom));
      b.addEventListener('click', () => { $('feuilleAimees').close(); ouvrirProfil(x.id); });
      return b;
    }) : [el('p', 'profile-empty', 'Personne pour le moment.')]));
    $('feuilleAimees').showModal();
  } catch (e) {
    toast(e.message);
  }
}
$('feuilleAimeesFermer').addEventListener('click', () => $('feuilleAimees').close());
$('feuilleAimees').addEventListener('click', (e) => { if (e.target === $('feuilleAimees')) $('feuilleAimees').close(); });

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
const ECRANS = ['accueil', 'publications', 'membres', 'membre', 'publication', 'publier', 'opportunites', 'proposer-offre', 'evenements', 'proposer-evenement', 'echanges', 'mon-espace', 'a-propos'];
let ecranPrecedent = 'publications';

function afficher(nom) {
  for (const e of ECRANS) $(`screen-${e}`).hidden = e !== nom;
  document.querySelectorAll('.nav-item[data-screen]').forEach((b) => {
    const parent = { membre: 'membres', publication: 'publications', publier: 'publications', 'proposer-offre': 'opportunites', 'proposer-evenement': 'evenements' }[nom];
    const actif = b.dataset.screen === nom || b.dataset.screen === parent;
    b.classList.toggle('active', actif);
  });
  window.scrollTo(0, 0);
}

async function router() {
  const brut = location.hash.slice(1) || 'accueil';
  const [chemin, requete] = brut.split('?');
  const [nom, id, sous] = chemin.split('/');
  const params = new URLSearchParams(requete || '');
  if (nom === 'publication' && id) return ecranPublication(id);
  if (nom === 'echanges') return ecranEchanges(id);
  if (nom === 'membre') {
    if (!id) return (location.hash = 'membres');
    ecranPrecedent = brut; // « ← Retour » d'une publication ouverte depuis ce profil revient ici
    // Même fiche, autre onglet : on change seulement de panneau, sans tout recharger.
    if (membrePage && membrePage.profil.id === id && !$('screen-membre').hidden && !$('membreVue').hidden) return ongletMembre(sous);
    return ecranMembre(id, sous);
  }
  if (nom === 'mon-espace' && !$('screen-mon-espace').hidden && !$('profilVue').hidden) {
    ecranPrecedent = brut;
    return ongletMonEspace(id);
  }
  if (!ECRANS.includes(nom)) return (location.hash = 'accueil');
  if (nom !== 'publication') ecranPrecedent = brut;
  afficher(nom);
  if (nom === 'accueil') ecranAccueil();
  if (nom === 'publications') ecranPublications(params.get('tag'));
  if (nom === 'membres') chargerMembres();
  if (nom === 'publier') ecranPublier();
  if (nom === 'mon-espace') ecranMonEspace(id);
  if (nom === 'opportunites') chargerOffres();
  if (nom === 'evenements') chargerEvenements();
}
window.addEventListener('hashchange', router);

// Bouton + (téléphone) : choisir entre publication, événement et opportunité.
const feuille = $('feuillePartage');
$('navPlus').addEventListener('click', () => feuille.showModal());
$('feuillePartageAnnuler').addEventListener('click', () => feuille.close());
feuille.addEventListener('click', (e) => {
  if (e.target === feuille || e.target.closest('a')) feuille.close(); // clic sur le fond, ou choix fait
});

// ---------- Filtres (Publications, Opportunités, Événements) ----------
// Ordinateur : les champs restent dans la page et filtrent tout de suite.
// Téléphone : le bouton « Filtres » les déplace dans une feuille ; rien n'est chargé avant « Appliquer ».
const FILTRES = {
  pub: { champs: ['pubCategory'], charger: () => { majSpectre(); chargerPublications(); } },
  job: { champs: ['jobLieu', 'jobDomaine', 'jobContrat', 'jobMode'], charger: () => chargerOffres() },
  ev: { champs: ['evLieu', 'evDomaine', 'evFormat', 'evTheme'], charger: () => chargerEvenements() },
};
const feuilleFiltres = $('feuilleFiltres');
const filtresActifs = (page) => FILTRES[page].champs.some((id) => $(id).value.trim());
const filtresEnAttente = () => feuilleFiltres.open; // les champs sont dans la feuille : attendre « Appliquer »
let filtresOuverts = null; // { page, bloc, repere, avant }

function majBoutonFiltres(page) {
  const b = $(`${page}FiltresBouton`);
  const actif = filtresActifs(page);
  b.classList.toggle('actif', actif);
  b.querySelector('span').textContent = actif ? 'Filtres actifs' : 'Filtres';
}
function ouvrirFiltres(page) {
  const bloc = $(`${page}Filtres`);
  const repere = document.createComment('filtres');
  bloc.replaceWith(repere);
  $('feuilleFiltresZone').append(bloc);
  $('pubCategory').removeAttribute('aria-hidden');
  $('pubCategory').removeAttribute('tabindex');
  filtresOuverts = { page, bloc, repere, avant: FILTRES[page].champs.map((id) => $(id).value) };
  $('filtresEffacer').hidden = !filtresActifs(page);
  feuilleFiltres.showModal();
}
for (const page of Object.keys(FILTRES)) $(`${page}FiltresBouton`).addEventListener('click', () => ouvrirFiltres(page));
// Fermeture (Annuler, fond, Échap ou Appliquer) : les champs reviennent dans la page.
feuilleFiltres.addEventListener('close', () => {
  const { page, bloc, repere, avant } = filtresOuverts;
  filtresOuverts = null;
  const appliquer = feuilleFiltres.returnValue === 'appliquer';
  feuilleFiltres.returnValue = '';
  repere.replaceWith(bloc);
  $('pubCategory').setAttribute('aria-hidden', 'true');
  $('pubCategory').tabIndex = -1;
  if (appliquer) FILTRES[page].charger();
  else FILTRES[page].champs.forEach((id, i) => { $(id).value = avant[i]; });
});
$('formFiltres').addEventListener('submit', (e) => { e.preventDefault(); feuilleFiltres.close('appliquer'); });
$('filtresAnnuler').addEventListener('click', () => feuilleFiltres.close());
$('filtresEffacer').addEventListener('click', () => {
  for (const id of FILTRES[filtresOuverts.page].champs) $(id).value = '';
  feuilleFiltres.close('appliquer');
});
feuilleFiltres.addEventListener('click', (e) => { if (e.target === feuilleFiltres) feuilleFiltres.close(); });
// Passage en grand écran (rotation, fenêtre agrandie) : les filtres sont de nouveau dans la page.
matchMedia('(max-width: 760px)').addEventListener('change', (e) => { if (!e.matches && feuilleFiltres.open) feuilleFiltres.close(); });

// ---------- Accueil ----------
async function ecranAccueil() {
  $('homePrenom').textContent = monProfil.prenom;
  const [une, nv, t, pourToi, evs, offres] = await Promise.all([
    api('/api/publications?vue=une').catch(() => ({ publications: [] })),
    api('/api/publications?vue=nouvelles-voix').catch(() => ({ publications: [] })),
    api('/api/tendances').catch(() => ({ tags: [] })),
    api('/api/publications?vue=pour-toi').catch(() => ({ publications: [] })),
    api('/api/evenements').catch(() => null),
    api('/api/opportunites').catch(() => null),
  ]);
  accueilEvenements(evs);
  accueilOpportunites(offres);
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
    // Tout vu : une simple phrase (le bandeau et le + permettent déjà de publier).
    liste.replaceChildren(dejaVues.size
      ? el('p', 'empty-state accueil-toutvu', 'Tu as tout vu pour le moment.')
      : blocVide('Personne n\'a encore publié.', '#publier', 'Publier quelque chose'));
  } else {
    liste.replaceChildren(...pubs.map((p) => cartePublication(p)));
    const lien = el('a', 'voir-tout', 'Voir toutes les publications →');
    lien.href = '#publications';
    liste.append(lien);
  }
}

// Message court + bouton pour créer, quand une section de l'accueil est vide.
function blocVide(message, href, libelle) {
  const bloc = el('div', 'empty-state cote-vide');
  const lien = el('a', 'btn-secondary', libelle);
  lien.href = href;
  bloc.append(el('p', null, message), lien);
  return bloc;
}

// Colonne de droite : les 3 prochains événements (déjà triés par date de début par l'API).
function accueilEvenements(r) {
  const zone = $('accueilEvenements');
  if (!r) return zone.replaceChildren(el('p', 'cote-erreur', 'Impossible de charger les événements.'));
  const liste = r.evenements.slice(0, 3);
  if (!liste.length) return zone.replaceChildren(blocVide('Aucun événement à venir.', '#proposer-evenement', '+ Proposer un événement'));
  zone.replaceChildren(...liste.map((ev) => {
    const [date, heure] = ev.debut.split('T');
    const [, mois, jour] = date.split('-');
    const item = el('a', 'cote-item');
    item.href = '#evenements';
    const boite = el('span', 'cote-date');
    boite.append(el('span', 'cote-date-jour', String(Number(jour))), el('span', 'cote-date-mois', MOIS[Number(mois) - 1]));
    const texte = el('span', 'cote-item-texte');
    if (ev.themeLabel) texte.append(el('span', 'cote-badge', ev.themeLabel));
    texte.append(el('span', 'cote-item-titre', ev.titre),
      el('span', 'cote-item-meta', [heure ? heure.replace(':', 'h') : null, ev.formatLabel, ev.lieu].filter(Boolean).join(' · ')));
    item.append(boite, texte);
    return item;
  }));
}

// Colonne de droite : les 3 dernières opportunités (les plus récentes de la première page).
function accueilOpportunites(r) {
  const zone = $('accueilOpportunites');
  if (!r) return zone.replaceChildren(el('p', 'cote-erreur', 'Impossible de charger les opportunités.'));
  const liste = [...r.opportunites].sort((a, b) => (a.creeLe < b.creeLe ? 1 : -1)).slice(0, 3);
  if (!liste.length) return zone.replaceChildren(blocVide('Aucune offre pour le moment.', '#proposer-offre', '+ Publier une offre'));
  zone.replaceChildren(...liste.map((o) => {
    const item = el('a', 'cote-item cote-offre');
    item.href = '#opportunites';
    const texte = el('span', 'cote-item-texte');
    if (o.contratLabel) texte.append(el('span', 'cote-badge', o.contratLabel));
    texte.append(el('span', 'cote-item-titre', o.titre),
      el('span', 'cote-item-meta', [o.organisation, o.ville, ilYa(o.creeLe)].filter(Boolean).join(' · ')));
    item.append(texte);
    return item;
  }));
}

// ---------- Membres ----------
// page = true : le clic ouvre la page profil complète au lieu de la fenêtre d'aperçu.
function carteMembre(m, { page = false } = {}) {
  const carte = el('button', 'membre-card');
  carte.type = 'button';
  carte.append(avatar('pub-author-avatar', m));
  const info = el('div', 'membre-info');
  info.append(el('div', 'name', m.prenom));
  if (m.parcours) info.append(el('div', 'meta', m.parcours));
  if (m.domaines.length) {
    const tags = el('div', 'home-tags');
    for (const d of m.domaines) tags.append(el('span', 'home-tag', d));
    info.append(tags);
  }
  carte.append(info);
  carte.addEventListener('click', () => { if (page) location.hash = `membre/${m.id}`; else ouvrirProfil(m.id); });
  return carte;
}

let minuteurMembres;
let numRechercheMembres = 0;
async function chargerMembres() {
  const q = $('membresRecherche').value.trim();
  const zone = $('listeMembres');
  const n = ++numRechercheMembres;
  if (q.length < 2) return zone.replaceChildren(el('div', 'empty-state', 'Tape au moins 2 lettres : un prénom, une école, une compétence, un domaine…'));
  zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/membres?${new URLSearchParams({ q })}`);
    if (n !== numRechercheMembres) return;
    if (!r.membres.length) return zone.replaceChildren(el('div', 'empty-state', 'Aucune membre ne correspond à ta recherche.'));
    zone.replaceChildren(...r.membres.map(carteMembre));
  } catch (e) {
    if (n === numRechercheMembres) zone.replaceChildren(el('div', 'empty-state', e.message));
  }
}
$('membresRecherche').addEventListener('input', () => { clearTimeout(minuteurMembres); minuteurMembres = setTimeout(chargerMembres, 350); });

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
  majBoutonFiltres('pub');
  pagePubs = ajouter ? pagePubs + 1 : 0;
  const params = { vue: vuePubs, page: pagePubs };
  if ($('pubSearch').value.trim()) params.q = $('pubSearch').value.trim();
  if ($('pubCategory').value) params.categorie = $('pubCategory').value;
  if (tagPubs) params.tag = tagPubs;
  const r = await remplirListe($('listePublications'), params, { vide: 'Aucune publication ne correspond à ta recherche.', ajouter });
  $('plusPublications').hidden = !r.suite;
}

// Spectre des thématiques : une pastille par thématique, qui règle le menu déroulant #pubCategory
// (il reste la source du filtre lue par chargerPublications).
function remplirSpectre() {
  $('spectreThemes').replaceChildren(...[...$('pubCategory').options].map((o) => {
    const b = el('button', `spectre-item ${CLASSE_BADGE[o.value] || 'toutes'}`, o.textContent);
    b.type = 'button';
    b.dataset.valeur = o.value;
    b.addEventListener('click', () => {
      $('pubCategory').value = o.value;
      majSpectre();
      chargerPublications();
    });
    return b;
  }));
  majSpectre();
}
function majSpectre() {
  document.querySelectorAll('#spectreThemes .spectre-item').forEach((b) => {
    const actif = b.dataset.valeur === $('pubCategory').value;
    b.classList.toggle('on', actif);
    b.setAttribute('aria-pressed', String(actif));
  });
}
remplirSpectre();
$('pubCategory').addEventListener('change', () => { if (!filtresEnAttente()) majSpectre(); });

document.addEventListener('click', (e) => {
  document.querySelectorAll('details.post-plus[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
});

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
// ---------- Recherche globale (barre du haut) ----------
// Pendant la frappe : membres, publications, opportunités et événements, 3 résultats par groupe.
// Entrée : toutes les publications qui correspondent (comme avant).
const ICONES_RECHERCHE = {
  offre: 'M3 7h18v13H3zM9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18',
  evenement: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  publication: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
};
function iconeRecherche(nom) {
  const boite = el('span', 'recherche-ico');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONES_RECHERCHE[nom]);
  svg.append(path);
  boite.append(svg);
  return boite;
}
function itemRecherche(debut, titre, meta, action) {
  const b = el('button', 'recherche-item');
  b.type = 'button';
  const texte = el('span', 'recherche-item-texte');
  texte.append(el('span', 'recherche-item-titre', titre));
  if (meta) texte.append(el('span', 'recherche-item-meta', meta));
  b.append(debut, texte);
  b.addEventListener('click', () => { fermerRecherche(); action(); });
  return b;
}
function groupeRecherche(titre, items, voirTout) {
  if (!items.length) return null;
  const g = el('div', 'recherche-groupe');
  const tete = el('div', 'recherche-groupe-titre');
  tete.append(el('span', null, titre));
  if (voirTout) {
    const b = el('button', null, 'Tout voir');
    b.type = 'button';
    b.addEventListener('click', () => { fermerRecherche(); voirTout(); });
    tete.append(b);
  }
  g.append(tete, ...items);
  return g;
}
function allerVers(ecran, champ, q, charger) {
  $(champ).value = q;
  if (location.hash.replace('#', '') === ecran) charger();
  else location.hash = ecran;
}
function fermerRecherche() {
  $('recherchePanneau').hidden = true;
  $('rechercheGlobaleChamp').setAttribute('aria-expanded', 'false');
}
let minuteurGlobal;
let numRechercheGlobale = 0;
async function rechercheGlobale() {
  const q = $('rechercheGlobaleChamp').value.trim();
  const panneau = $('recherchePanneau');
  const n = ++numRechercheGlobale;
  if (q.length < 2) return fermerRecherche();
  const rien = { membres: [], publications: [], opportunites: [], evenements: [] };
  const [m, p, o, ev] = await Promise.all([
    api(`/api/membres?${new URLSearchParams({ q })}`).catch(() => rien),
    api(`/api/publications?${new URLSearchParams({ vue: 'recent', q })}`).catch(() => rien),
    api(`/api/opportunites?${new URLSearchParams({ q })}`).catch(() => rien),
    api(`/api/evenements?${new URLSearchParams({ q })}`).catch(() => rien),
  ]);
  if (n !== numRechercheGlobale) return; // une frappe plus récente a pris le relais
  const groupes = [
    groupeRecherche('Membres', (m.membres || []).slice(0, 3).map((x) => itemRecherche(
      avatar('pub-author-avatar', x), x.prenom, x.parcours, () => ouvrirProfil(x.id))),
    () => allerVers('membres', 'membresRecherche', q, chargerMembres)),
    groupeRecherche('Publications', (p.publications || []).slice(0, 3).map((x) => itemRecherche(
      iconeRecherche('publication'), x.titre, [x.categorieLabel, x.auteur && x.auteur.prenom].filter(Boolean).join(' · '),
      () => { location.hash = `publication/${x.id}`; })),
    () => allerVers('publications', 'pubSearch', q, chargerPublications)),
    groupeRecherche('Opportunités', (o.opportunites || []).slice(0, 3).map((x) => itemRecherche(
      iconeRecherche('offre'), x.titre, [x.organisation, x.contratLabel, x.ville].filter(Boolean).join(' · '),
      () => allerVers('opportunites', 'jobRecherche', q, chargerOffres))),
    () => allerVers('opportunites', 'jobRecherche', q, chargerOffres)),
    groupeRecherche('Événements', (ev.evenements || []).slice(0, 3).map((x) => {
      const [date] = x.debut.split('T');
      const [, mois, jour] = date.split('-');
      return itemRecherche(iconeRecherche('evenement'), x.titre, [`${Number(jour)} ${MOIS[Number(mois) - 1]}`, x.lieu].filter(Boolean).join(' · '),
        () => allerVers('evenements', 'evRecherche', q, chargerEvenements));
    }),
    () => allerVers('evenements', 'evRecherche', q, chargerEvenements)),
  ].filter(Boolean);
  panneau.replaceChildren(...(groupes.length ? groupes : [el('p', 'recherche-vide', `Aucun résultat pour « ${q} ».`)]));
  panneau.hidden = false;
  $('rechercheGlobaleChamp').setAttribute('aria-expanded', 'true');
}
$('rechercheGlobaleChamp').addEventListener('input', () => { clearTimeout(minuteurGlobal); minuteurGlobal = setTimeout(rechercheGlobale, 300); });
$('rechercheGlobaleChamp').addEventListener('focus', () => { if ($('rechercheGlobaleChamp').value.trim().length >= 2 && $('recherchePanneau').childElementCount) $('recherchePanneau').hidden = false; });
$('rechercheGlobale').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { fermerRecherche(); $('rechercheGlobaleChamp').blur(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const items = [...$('recherchePanneau').querySelectorAll('.recherche-item')];
    if (!items.length || $('recherchePanneau').hidden) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const suivant = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
    items[suivant].focus();
  }
});
document.addEventListener('click', (e) => { if (!$('rechercheGlobale').contains(e.target)) fermerRecherche(); });
window.addEventListener('hashchange', fermerRecherche);
$('rechercheGlobale').addEventListener('submit', (e) => {
  e.preventDefault();
  fermerRecherche();
  $('pubSearch').value = $('rechercheGlobaleChamp').value.trim();
  if (location.hash.replace('#', '') === 'publications') chargerPublications();
  else location.hash = 'publications';
});
$('pubSearch').addEventListener('input', () => { clearTimeout(minuteurRecherche); minuteurRecherche = setTimeout(() => chargerPublications(), 350); });
$('pubCategory').addEventListener('change', () => { if (!filtresEnAttente()) chargerPublications(); });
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
  // Le choix public/privé n'a pas de sens quand on répond à sa propre publication.
  $('choixVisibilite').hidden = r.publication.estAutrice;
  $('formCommentaire').elements.visibiliteReponse.value = 'public';
  afficherCommentaires(r.commentaires);
}

function afficherCommentaires(liste) {
  const zone = $('listeCommentaires');
  zone.replaceChildren();
  if (!liste.length) zone.append(el('p', 'private-hint', 'Pas encore de réponse. Sois la première à répondre !'));
  for (const c of liste) {
    const bloc = el('div', c.prive ? 'comment comment-prive' : 'comment');
    const tete = el('div', 'comment-head');
    const nom = el('strong', null, c.auteur.prenom);
    nom.addEventListener('click', () => ouvrirProfil(c.auteur.id));
    const gauche = el('span');
    gauche.append(nom, ` · ${ilYa(c.creeLe)}`);
    if (c.prive) {
      const mention = el('span', 'mention-privee', 'Réponse privée');
      mention.title = "Visible seulement par son autrice et l'autrice de la publication";
      gauche.append(mention);
    }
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
    const prive = !$('choixVisibilite').hidden && $('reponsePrivee').checked;
    await api(`/api/publications/${publicationOuverte}/commentaires`, { json: { contenu: texte, prive } });
    $('texteCommentaire').value = '';
    $('formCommentaire').elements.visibiliteReponse.value = 'public';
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
  const b = el('button', `chip-btn ${CLASSE_BADGE[cle] || ''}${cle === categorieChoisie ? ' active' : ''}`, label);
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
  $('prevCategory').className = `pv-badge-post ${CLASSE_BADGE[categorieChoisie] || ''}`;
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
const VUES_PROFIL = ['profilVue', 'profilModif', 'profilActivite', 'profilConnexions', 'profilEnregistres', 'profilDonnees'];
const montrerVueProfil = (v) => VUES_PROFIL.forEach((x) => { $(x).hidden = x !== v; });
document.querySelectorAll('.js-retour-profil').forEach((b) => b.addEventListener('click', () => { montrerVueProfil('profilVue'); window.scrollTo(0, 0); }));

function puces(conteneur, liste, vide) {
  conteneur.replaceChildren(...(liste.length ? liste.map((x) => el('span', 'skill-chip', x)) : [el('span', 'private-hint', vide)]));
}

// Texte d'un bloc de Mon Espace, ou phrase d'invitation (style discret) s'il est vide.
function blocTexte(e, valeur, invitation) {
  e.textContent = valeur || invitation;
  e.classList.toggle('bloc-vide', !valeur);
}

// ---------- Onglets des fiches (Mon espace et fiche d'une membre) ----------
// Publications (par défaut), Événements, Opportunités, À propos. L'onglet est gardé
// dans l'adresse (#membre/<id>/evenements, #mon-espace/a-propos) pour le bouton retour.
const ONGLETS_FICHE = ['publications', 'evenements', 'opportunites', 'a-propos'];
const ongletValide = (o) => (ONGLETS_FICHE.includes(o) ? o : 'publications');

function montrerOnglet(racine, onglet) {
  racine.querySelectorAll('.onglet').forEach((a) => {
    const actif = a.dataset.onglet === onglet;
    a.classList.toggle('actif', actif);
    if (actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  racine.querySelectorAll('.onglet-panneau').forEach((p) => { p.hidden = p.dataset.panneau !== onglet; });
  // Si on avait défilé plus bas que les onglets, on remonte juste à leur niveau.
  const nav = racine.querySelector('.onglets-profil');
  const barre = document.querySelector('.topbar');
  const haut = barre ? barre.getBoundingClientRect().bottom : 0;
  const top = nav.getBoundingClientRect().top;
  if (!nav.hidden && top < haut) window.scrollTo(0, window.scrollY + top - haut - 8);
}

// Événements ou offres proposés par une membre (auteur = son id, ou « moi »).
async function listeProposees(zone, type, auteur, vide) {
  const cle = type === 'evenements' ? 'evenements' : 'opportunites';
  const carte = type === 'evenements' ? carteEvenement : carteOffre;
  zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/${cle}?${new URLSearchParams({ auteur })}`);
    zone.replaceChildren(...(r[cle].length ? r[cle].map(carte) : vide));
  } catch (e) {
    zone.replaceChildren(el('div', 'empty-state', e.message));
  }
}
const phraseVide = (texte, lien, libelle) => {
  const p = el('p', 'empty-state onglet-vide', texte);
  if (lien) { const a = el('a', 'lien-action', libelle); a.href = lien; p.append(' ', a); }
  return [p];
};

// Aperçu de la bio dans l'en-tête : deux lignes, puis « Voir plus » (onglet À propos).
function apercuBio(bloc, texte, bio) {
  texte.textContent = bio || '';
  bloc.hidden = !bio;
}

let ongletMonEspaceActif = 'publications';
function ongletMonEspace(onglet) {
  onglet = ongletValide(onglet);
  ongletMonEspaceActif = onglet;
  montrerOnglet($('profilVue'), onglet);
  if (onglet === 'evenements') {
    listeProposees($('mesEvenementsProposes'), 'evenements', 'moi', phraseVide('Aucun événement pour le moment.', '#proposer-evenement', 'Proposer un événement'));
  }
  if (onglet === 'opportunites') {
    listeProposees($('mesOffresPartagees'), 'opportunites', 'moi', phraseVide('Aucune opportunité pour le moment.', '#proposer-offre', 'Publier une offre'));
  }
}

function ecranMonEspace(onglet) {
  montrerVueProfil('profilVue');
  const p = monProfil;
  const a = $('profAvatar');
  a.textContent = p.prenom.charAt(0).toUpperCase();
  a.style.background = p.couleur;
  $('profPrenom').textContent = p.prenom;
  $('profParcours').textContent = p.parcours || 'Ajoute ton parcours dans « Modifier le profil »';
  $('profMeta').textContent = [p.ecole, p.ville].filter(Boolean).join(' · ');
  $('profStatut').hidden = !p.statutRechercheLabel;
  $('profStatut').textContent = p.statutRechercheLabel;
  blocTexte($('profBio'), p.bio, 'Présente-toi en quelques mots. Ajoute-le dans « Modifier le profil ». Si c\'est vide, les autres ne verront pas cette carte.');
  blocTexte($('profCherche'), p.cherche, 'Dis ce que tu cherches : un stage, des conseils, une binôme… Ajoute-le dans « Modifier le profil ».');
  blocTexte($('profPropose'), p.propose, 'Partage ce que tu peux apporter aux autres membres. Ajoute-le dans « Modifier le profil ».');
  puces($('profCompetences'), p.competences, 'Aucune compétence ajoutée');
  puces($('profDomaines'), p.domaines, 'Aucun domaine');
  apercuBio($('profApercu'), $('profApercuBio'), p.bio);
  afficherMesPublications();
  $('formParcours').hidden = true;
  parcoursDeplie = false;
  chargerMonParcours();
  chargerConnexions();
  ongletMonEspace(onglet);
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
    majNavMoi();
    toast('Profil enregistré');
    ecranMonEspace(ongletMonEspaceActif);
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

// Mes publications (onglet Publications) : la première page, puis « Voir la suite ».
let pageMesPubs = 0;
let suiteMesPubs = false;
async function afficherMesPublications() {
  pageMesPubs = 0;
  const zone = $('listeMesPublications');
  $('plusMesPublications').hidden = true;
  const r = await remplirListe(zone, { vue: 'moi' }, { vide: 'Tu n\'as encore rien publié.' });
  suiteMesPubs = r.suite;
  $('plusMesPublications').hidden = !suiteMesPubs;
}
$('plusMesPublications').addEventListener('click', async () => {
  const zone = $('listeMesPublications');
  const cachees = [...zone.querySelectorAll('.pub-post-card[hidden]')];
  if (cachees.length) {
    cachees.forEach((c) => { c.hidden = false; });
  } else if (suiteMesPubs) {
    pageMesPubs += 1;
    const r = await remplirListe(zone, { vue: 'moi', page: pageMesPubs }, { ajouter: true });
    suiteMesPubs = r.suite;
  }
  $('plusMesPublications').hidden = !suiteMesPubs;
});

$('btnConnexions').addEventListener('click', () => {
  montrerVueProfil('profilConnexions');
  window.scrollTo(0, 0);
  chargerConnexions();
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
  const qui = el('span', 'job-by', `Publiée par ${o.auteur.prenom} · ${ilYa(o.creeLe)}`);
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
  majBoutonFiltres('job');
  pageOffres = ajouter ? pageOffres + 1 : 0;
  const params = { page: pageOffres };
  const champs = { q: 'jobRecherche', lieu: 'jobLieu', domaine: 'jobDomaine', contrat: 'jobContrat', mode: 'jobMode' };
  for (const [k, id] of Object.entries(champs)) if ($(id).value.trim()) params[k] = $(id).value.trim();
  const zone = $('listeOffres');
  if (!ajouter) zone.replaceChildren(el('div', 'loading', 'Chargement…'));
  try {
    const r = await api(`/api/opportunites?${new URLSearchParams(params)}`);
    if (!ajouter) zone.replaceChildren();
    if (!r.opportunites.length && !ajouter) zone.append(el('div', 'empty-state', filtresActifs('job') || params.q
      ? 'Aucune offre ne correspond à ta recherche.' : 'Aucune offre pour le moment. Tu en connais une ? Tu peux la publier.'));
    for (const o of r.opportunites) zone.append(carteOffre(o));
    $('plusOffres').hidden = !r.suite;
  } catch (e) {
    zone.replaceChildren(el('div', 'empty-state', e.message));
  }
}
let minuteurOffres;
['jobRecherche', 'jobLieu'].forEach((id) => $(id).addEventListener('input', () => { if (filtresEnAttente()) return; clearTimeout(minuteurOffres); minuteurOffres = setTimeout(() => chargerOffres(), 350); }));
['jobDomaine', 'jobContrat', 'jobMode'].forEach((id) => $(id).addEventListener('change', () => { if (!filtresEnAttente()) chargerOffres(); }));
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
  const b = el('button', `btn-register${ev.participe ? ' is-registered' : ''}`, ev.participe ? 'Inscrite' : 'Je participe');
  b.type = 'button';
  b.addEventListener('click', async () => {
    const r = await api(`/api/evenements/${ev.id}/participer`, { json: {} });
    ev.participe = r.participe;
    b.classList.toggle('is-registered', r.participe);
    b.textContent = r.participe ? 'Inscrite' : 'Je participe';
    toast(r.participe ? 'Ajouté à « Je participe »' : 'Participation retirée');
  });
  actions.append(b);
  if (ev.lien) actions.append(lienExterne(ev.lien, ev.format === 'online' ? 'Lien de connexion' : 'Inscription', 'btn-apply'));
  carte.append(boiteDate, info, actions);
  return carte;
}

async function chargerEvenements(ajouter = false) {
  majBoutonFiltres('ev');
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
      zone.append(el('div', 'empty-state', filtresActifs('ev') || params.q ? 'Aucun événement ne correspond à ta recherche.' : vueEvenements === 'mes-evenements'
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
['evRecherche', 'evLieu'].forEach((id) => $(id).addEventListener('input', () => { if (filtresEnAttente()) return; clearTimeout(minuteurEv); minuteurEv = setTimeout(() => chargerEvenements(), 350); }));
['evDomaine', 'evFormat', 'evTheme'].forEach((id) => $(id).addEventListener('change', () => { if (!filtresEnAttente()) chargerEvenements(); }));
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
const majMotsMembre = compteurMots($('membreMessage'), $('membreMots'), $('membreEnvoyer'));

async function majBadge() {
  try {
    const r = await api('/api/echanges/compteur');
    $('badgeEchanges').hidden = !r.total;
    $('badgeEchanges').textContent = r.total > 9 ? '9+' : String(r.total);
    if ($('topbarPoint')) $('topbarPoint').hidden = !r.total;
  } catch { /* hors ligne : on réessaiera */ }
  majBadgeConnexions();
}
// Pastille sur « Mon Espace » : demandes de connexion reçues en attente (seulement pour moi).
function afficherBadgeConnexions(n) {
  $('badgeConnexions').hidden = !n;
  $('badgeConnexions').textContent = n > 9 ? '9+' : String(n);
}
async function majBadgeConnexions() {
  try {
    afficherBadgeConnexions((await api('/api/connexions/compteur')).demandes);
  } catch { /* hors ligne : on réessaiera */ }
}
majBadge();
setInterval(majBadge, 60_000);

// ---------- Notifications (cloche de la barre du haut) ----------
// La date de la notification la plus récente déjà vue est gardée dans localStorage (par compte).
// On garde la date fournie par le serveur, pas l'horloge du navigateur, pour éviter les décalages.
const CLE_NOTIFS_VUES = `sororit:notifications-vues:${MOI.id}`;
let notifications = [];
let vueALOuverture = null; // pendant que le panneau est ouvert, les nouvelles restent en gras

function lireDerniereVue() {
  try { return localStorage.getItem(CLE_NOTIFS_VUES) || ''; } catch { return ''; }
}
function ecrireDerniereVue(date) {
  try { localStorage.setItem(CLE_NOTIFS_VUES, date); } catch { /* stockage indisponible : tant pis */ }
}

function courtTitre(titre) {
  const t = titre || '';
  return t.length > 60 ? `${t.slice(0, 57).trimEnd()}…` : t;
}

// Phrase et destination de chaque type de notification.
function decrireNotification(n) {
  const p = n.personne.prenom || 'Une membre';
  switch (n.type) {
    case 'connexion_recue': return { phrase: `${p} veut se connecter avec toi`, lien: '#mon-espace' };
    case 'connexion_acceptee': return { phrase: `${p} a accepté ta demande de connexion`, lien: `#membre/${encodeURIComponent(n.personne.id)}` };
    case 'echange_recu': return { phrase: `${p} souhaite échanger avec toi`, lien: `#echanges/${encodeURIComponent(n.cible)}` };
    case 'echange_accepte': return { phrase: `${p} a accepté ta demande d'échange`, lien: `#echanges/${encodeURIComponent(n.cible)}` };
    case 'reponse': return { phrase: `${p} a répondu à ta publication « ${courtTitre(n.titre)} »`, lien: `#publication/${encodeURIComponent(n.cible)}` };
    case 'aime': {
      const autres = (n.nombre || 1) - 1;
      const qui = autres ? `${p} et ${autres} autre${autres > 1 ? 's' : ''} personne${autres > 1 ? 's' : ''} ont aimé` : `${p} a aimé`;
      return { phrase: `${qui} ta publication « ${courtTitre(n.titre)} »`, lien: `#publication/${encodeURIComponent(n.cible)}` };
    }
    default: return null;
  }
}

const panneauNotifs = $('notifPanneau');
const boutonNotifs = $('notifBouton');
const notifOuvert = () => !panneauNotifs.hidden;

function marquerNotificationsVues() {
  if (notifications.length) ecrireDerniereVue(notifications[0].date);
  $('notifPoint').hidden = true;
}

function afficherNotifications() {
  const vue = lireDerniereVue();
  const liste = $('notifListe');
  liste.replaceChildren();
  for (const n of notifications) {
    const d = decrireNotification(n);
    if (!d) continue;
    const li = el('li');
    const a = el('a', 'notif-item');
    a.href = d.lien;
    if (n.date > (vueALOuverture ?? vue)) a.classList.add('nouvelle');
    a.append(el('span', 'notif-initiale', (n.personne.prenom || '?').charAt(0).toUpperCase()));
    const texte = el('span', 'notif-texte');
    texte.append(el('span', 'notif-phrase', d.phrase), el('span', 'notif-date', ilYa(n.date)));
    a.append(texte);
    a.addEventListener('click', () => {
      fermerNotifications();
      // Même adresse que l'écran actuel : hashchange ne se déclenche pas, on relance l'affichage.
      if (location.hash === d.lien) router();
    });
    li.append(a);
    liste.append(li);
  }
  $('notifVide').hidden = liste.childElementCount > 0;
  $('notifPoint').hidden = !(notifications.length && notifications[0].date > vue);
  if (notifOuvert()) marquerNotificationsVues();
}

async function chargerNotifications() {
  try {
    notifications = (await api('/api/notifications')).notifications || [];
    afficherNotifications();
  } catch { /* hors ligne : on réessaiera */ }
}

function ouvrirNotifications() {
  vueALOuverture = lireDerniereVue();
  panneauNotifs.hidden = false;
  boutonNotifs.setAttribute('aria-expanded', 'true');
  afficherNotifications(); // affichage immédiat, puis rafraîchissement ci-dessous
  chargerNotifications();
}
function fermerNotifications() {
  if (!notifOuvert()) return;
  panneauNotifs.hidden = true;
  boutonNotifs.setAttribute('aria-expanded', 'false');
  vueALOuverture = null;
  afficherNotifications(); // les notifications vues ne sont plus en gras
}

boutonNotifs.addEventListener('click', () => (notifOuvert() ? fermerNotifications() : ouvrirNotifications()));
document.addEventListener('click', (e) => { if (!$('notif').contains(e.target)) fermerNotifications(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && notifOuvert()) { fermerNotifications(); boutonNotifs.focus(); }
});

chargerNotifications();
setInterval(chargerNotifications, 60_000);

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
  if (membrePage && membrePage.profil.id === profilOuvert.id && !$('screen-membre').hidden) ecranMembre(profilOuvert.id, ongletMembreActif);
});
$('modalVoirProfil').addEventListener('click', () => {
  $('modalProfil').classList.remove('open');
  location.hash = `membre/${profilOuvert.id}`;
});

// ---------- Page profil complète d'une autre membre (#membre/<id>) ----------
let membrePage = null; // { profil, relation }
let pageMembrePubs = 0;
// Vrai dès qu'on a navigué dans le site : « ← Retour » peut alors revenir à la page d'avant.
let aNavigueDansLeSite = false;
window.addEventListener('hashchange', () => { aNavigueDansLeSite = true; });

// Affiche un texte seulement s'il est rempli.
function texteSiRempli(id, valeur) {
  $(id).textContent = valeur || '';
  $(id).hidden = !valeur;
}

// Onglet ouvert sur la fiche d'une membre ; les listes déjà chargées ne sont pas redemandées.
let ongletMembreActif = 'publications';
let ongletsMembreCharges = new Set();

function ongletMembre(onglet) {
  const { profil, relation } = membrePage;
  // Si je l'ai bloquée, seul l'onglet À propos (avec « Débloquer ») a du sens.
  onglet = relation.bloque ? 'a-propos' : ongletValide(onglet);
  ongletMembreActif = onglet;
  montrerOnglet($('membreVue'), onglet);
  if (ongletsMembreCharges.has(onglet)) return;
  ongletsMembreCharges.add(onglet);
  if (onglet === 'publications') chargerPublicationsMembre(profil);
  if (onglet === 'evenements') listeProposees($('membreEvenements'), 'evenements', profil.id, phraseVide('Aucun événement pour le moment.'));
  if (onglet === 'opportunites') listeProposees($('membreOffres'), 'opportunites', profil.id, phraseVide('Aucune opportunité pour le moment.'));
}

async function chargerPublicationsMembre(profil) {
  pageMembrePubs = 0;
  $('membrePlus').hidden = true;
  const res = await remplirListe($('membrePublications'), { auteur: profil.id, vue: 'recent' }, { vide: 'Aucune publication pour le moment.' });
  suiteMembrePubs = res.suite;
  $('membrePlus').hidden = !suiteMembrePubs;
}

async function ecranMembre(id, onglet) {
  if (id === MOI.id) { location.hash = onglet ? `mon-espace/${onglet}` : 'mon-espace'; return; }
  afficher('membre');
  $('membreVue').hidden = true;
  $('membreErreur').hidden = false;
  $('membreErreur').textContent = 'Chargement…';
  let r;
  try {
    r = await api(`/api/membres/${encodeURIComponent(id)}`);
  } catch (e) {
    $('membreErreur').textContent = 'Ce profil n\'est pas disponible.';
    return;
  }
  const { profil, relation } = r;
  membrePage = r;
  $('membreErreur').hidden = true;
  $('membreVue').hidden = false;

  const a = $('membreAvatar');
  a.textContent = profil.prenom.charAt(0).toUpperCase();
  a.style.background = profil.couleur;
  $('membrePrenom').textContent = profil.prenom;

  // Si je l'ai bloquée, le serveur ne renvoie rien de son profil : on n'affiche que le prénom et « Débloquer ».
  const bloquee = relation.bloque;
  texteSiRempli('membreParcours', bloquee ? '' : profil.parcours);
  texteSiRempli('membreMeta', bloquee ? '' : [profil.ecole, profil.ville].filter(Boolean).join(' · '));
  texteSiRempli('membreStatut', bloquee ? '' : profil.statutRechercheLabel);
  texteSiRempli('membreBio', bloquee ? '' : profil.bio);
  $('membreBlocBio').hidden = $('membreBio').hidden; // carte « Bio » seulement si elle est remplie
  apercuBio($('membreApercu'), $('membreApercuBio'), bloquee ? '' : profil.bio);
  $('membreVoirPlus').href = `#membre/${encodeURIComponent(profil.id)}/a-propos`;
  $('membreOnglets').querySelectorAll('.onglet').forEach((a) => {
    a.href = `#membre/${encodeURIComponent(profil.id)}${a.dataset.onglet === 'publications' ? '' : `/${a.dataset.onglet}`}`;
  });
  $('membreOnglets').hidden = bloquee;
  $('membreDomaines').replaceChildren(...profil.domaines.map((d) => el('span', 'skill-chip', d)));
  $('membreDomaines').hidden = bloquee || !profil.domaines.length;

  texteSiRempli('membreCherche', profil.cherche);
  texteSiRempli('membrePropose', profil.propose);
  $('membreColCherche').hidden = bloquee || !profil.cherche;
  $('membreColPropose').hidden = bloquee || !profil.propose;
  $('membreSeekOffer').hidden = $('membreColCherche').hidden && $('membreColPropose').hidden;
  $('membreCompetences').replaceChildren(...profil.competences.map((c) => el('span', 'skill-chip', c)));
  $('membreBlocCompetences').hidden = bloquee || !profil.competences.length;
  $('membreDetails').hidden = $('membreSeekOffer').hidden && $('membreBlocCompetences').hidden;

  // Actions, comme dans la fenêtre d'aperçu
  $('membreDemande').hidden = !profil.peutDemander;
  $('membreMessage').value = '';
  majMotsMembre();
  $('membreOuvrirChat').hidden = bloquee || !relation.conversationId || relation.conversationStatut === 'refusee';
  const info = relation.jeBloque ? 'Tu as bloqué cette membre.'
    : relation.conversationStatut === 'refusee' ? 'Cette membre n\'a pas accepté ta demande d\'échange.'
    : !profil.messagesAutorises && !relation.conversationId ? 'Cette membre ne reçoit pas de demandes de messages privés.' : '';
  texteSiRempli('membreInfo', info);
  $('membreBloquer').textContent = relation.jeBloque ? 'Débloquer' : 'Bloquer';
  $('membreSignaler').hidden = bloquee;
  afficherConnexion(profil, relation);
  afficherParcoursMembre(bloquee ? [] : profil.parcoursEntrees || []);

  // Onglets : Publications par défaut, les autres listes sont chargées à la première ouverture.
  ongletsMembreCharges = new Set();
  $('membreEvenements').replaceChildren();
  $('membreOffres').replaceChildren();
  $('membrePublications').replaceChildren();
  ongletMembre(onglet);
}
let suiteMembrePubs = false;

// ---------- Parcours structuré (formations, expériences, projets) ----------
const TYPES_PARCOURS = ['formation', 'experience', 'projet'];
const CONTRATS_PARCOURS = { stage: 'Stage', alternance: 'Alternance', emploi: 'Emploi', benevolat: 'Bénévolat' };
const NOMS_MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const LIBELLES_PARCOURS = {
  formation: { titre: 'Diplôme ou formation', organisme: 'École / établissement' },
  experience: { titre: 'Poste', organisme: 'Entreprise / structure' },
  projet: { titre: 'Nom du projet', organisme: '' },
};

const formatMois = (v) => { const [a, m] = v.split('-'); return `${NOMS_MOIS[Number(m) - 1]} ${a}`; };
const datesParcours = (e) => (e.debut ? `${formatMois(e.debut)} – ${e.fin ? formatMois(e.fin) : 'en cours'}` : '');

// Une entrée du parcours. actions : boutons Modifier / Supprimer (Mon espace uniquement).
function carteParcours(e, actions) {
  const bloc = el('div', 'parcours-entree');
  const texte = el('div', 'parcours-entree-texte');
  texte.append(el('div', 'parcours-entree-titre', e.titre));
  const org = [e.organisme, CONTRATS_PARCOURS[e.contrat]].filter(Boolean).join(' · ');
  if (org) texte.append(el('div', 'parcours-entree-org', org));
  const dates = datesParcours(e);
  if (dates) texte.append(el('div', 'parcours-entree-dates', dates));
  if (e.description) texte.append(el('p', 'parcours-entree-desc', e.description));
  if (e.lien && e.lien.startsWith('https://')) {
    const a = el('a', 'parcours-entree-lien', e.lien.replace(/^https:\/\//, ''));
    a.href = e.lien;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    texte.append(a);
  }
  bloc.append(texte);
  if (actions) bloc.append(actions);
  return bloc;
}

// Listes déroulantes mois / année du formulaire
function remplirMoisAnnee(selMois, selAnnee) {
  selMois.append(new Option('Mois', ''));
  NOMS_MOIS.forEach((m, i) => selMois.append(new Option(m, String(i + 1).padStart(2, '0'))));
  selAnnee.append(new Option('Année', ''));
  for (let a = new Date().getFullYear() + 6; a >= 1960; a--) selAnnee.append(new Option(String(a), String(a)));
}
remplirMoisAnnee($('parcDebutMois'), $('parcDebutAnnee'));
remplirMoisAnnee($('parcFinMois'), $('parcFinAnnee'));
for (const [cle, label] of Object.entries(CONTRATS_PARCOURS)) $('parcContrat').append(new Option(label, cle));

// '' si vide, 'AAAA-MM' si complet, null si un seul des deux est choisi
function lireMoisAnnee(selMois, selAnnee) {
  if (!selMois.value && !selAnnee.value) return '';
  if (!selMois.value || !selAnnee.value) return null;
  return `${selAnnee.value}-${selMois.value}`;
}
function ecrireMoisAnnee(selMois, selAnnee, v) {
  const [a, m] = v ? v.split('-') : ['', ''];
  selAnnee.value = a;
  selMois.value = m;
}

let mesEntreesParcours = [];
let entreeEnEdition = null; // { type, id } (id null = ajout)
// Mon parcours replié : 2 entrées par section, puis « Voir tout mon parcours ».
const APERCU_PARCOURS = 2;
let parcoursDeplie = false;
$('plusMonParcours').addEventListener('click', () => { parcoursDeplie = !parcoursDeplie; chargerMonParcours(); });

async function chargerMonParcours() {
  try {
    mesEntreesParcours = (await api('/api/parcours')).entrees;
  } catch (e) {
    toast(e.message);
    return;
  }
  for (const type of TYPES_PARCOURS) {
    const liste = mesEntreesParcours.filter((e) => e.type === type);
    $(`mesParcours-${type}`).replaceChildren(...(liste.length ? liste.map((e, i) => {
      const actions = el('div', 'parcours-entree-actions');
      const modif = el('button', 'lien-action', 'Modifier');
      modif.type = 'button';
      modif.addEventListener('click', () => ouvrirFormParcours(type, e));
      const suppr = el('button', 'lien-action danger', 'Supprimer');
      suppr.type = 'button';
      suppr.addEventListener('click', async () => {
        if (!confirm('Supprimer cette entrée de ton parcours ?')) return;
        try {
          await api(`/api/parcours/${e.id}/supprimer`, { json: {} });
          toast('Entrée supprimée');
          chargerMonParcours();
        } catch (err) {
          toast(err.message);
        }
      });
      actions.append(modif, suppr);
      const carte = carteParcours(e, actions);
      carte.hidden = !parcoursDeplie && i >= APERCU_PARCOURS;
      return carte;
    }) : [el('p', 'parcours-vide', 'Rien pour le moment.')]));
  }
  const repliable = TYPES_PARCOURS.some((t) => mesEntreesParcours.filter((e) => e.type === t).length > APERCU_PARCOURS);
  $('plusMonParcours').hidden = !repliable;
  $('plusMonParcours').textContent = parcoursDeplie ? 'Voir moins' : 'Voir tout mon parcours';
}

// Ouvre le formulaire sous la bonne section, vide (ajout) ou rempli (modification).
function ouvrirFormParcours(type, entree = null) {
  entreeEnEdition = { type, id: entree ? entree.id : null };
  const form = $('formParcours');
  $(`mesParcours-${type}`).after(form);
  $('parcTitreLabel').textContent = LIBELLES_PARCOURS[type].titre;
  $('parcOrganismeLabel').textContent = LIBELLES_PARCOURS[type].organisme;
  $('parcChampOrganisme').hidden = type === 'projet';
  $('parcChampContrat').hidden = type !== 'experience';
  $('parcChampDates').hidden = type === 'projet';
  $('parcChampDescription').hidden = type === 'formation';
  $('parcChampLien').hidden = type !== 'projet';
  $('parcTitre').value = entree?.titre || '';
  $('parcOrganisme').value = entree?.organisme || '';
  $('parcContrat').value = entree?.contrat || '';
  $('parcDescription').value = entree?.description || '';
  $('parcLien').value = entree?.lien || '';
  ecrireMoisAnnee($('parcDebutMois'), $('parcDebutAnnee'), entree?.debut);
  ecrireMoisAnnee($('parcFinMois'), $('parcFinAnnee'), entree?.fin);
  $('parcErreur').hidden = true;
  form.hidden = false;
  $('parcTitre').focus();
}

document.querySelectorAll('.js-ajout-parcours').forEach((b) => b.addEventListener('click', () => ouvrirFormParcours(b.dataset.type)));
$('parcAnnuler').addEventListener('click', () => { $('formParcours').hidden = true; entreeEnEdition = null; });

$('formParcours').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!entreeEnEdition) return;
  const erreurForm = (msg) => { $('parcErreur').textContent = msg; $('parcErreur').hidden = false; };
  const debut = lireMoisAnnee($('parcDebutMois'), $('parcDebutAnnee'));
  const fin = lireMoisAnnee($('parcFinMois'), $('parcFinAnnee'));
  if (debut === null || fin === null) return erreurForm('Pour une date, choisis le mois et l\'année.');
  const corps = {
    type: entreeEnEdition.type,
    titre: $('parcTitre').value,
    organisme: $('parcOrganisme').value,
    contrat: $('parcContrat').value,
    debut,
    fin,
    description: $('parcDescription').value,
    lien: $('parcLien').value.trim(),
  };
  try {
    await api(entreeEnEdition.id ? `/api/parcours/${entreeEnEdition.id}` : '/api/parcours', { json: corps });
    $('formParcours').hidden = true;
    toast(entreeEnEdition.id ? 'Entrée modifiée' : 'Entrée ajoutée');
    entreeEnEdition = null;
    chargerMonParcours();
  } catch (err) {
    erreurForm(err.message);
  }
});

// Page profil d'une membre : seulement les sections qui ont des entrées (déjà triées par le serveur),
// repliées à 2 entrées par section, puis « Voir tout le parcours ».
let parcoursMembre = [];
let parcoursMembreDeplie = false;
function afficherParcoursMembre(entrees, { deplie = false } = {}) {
  parcoursMembre = entrees;
  parcoursMembreDeplie = deplie;
  let repliable = false;
  for (const type of TYPES_PARCOURS) {
    const liste = entrees.filter((e) => e.type === type);
    if (liste.length > APERCU_PARCOURS) repliable = true;
    $(`membreParcours-${type}`).replaceChildren(...liste.map((e, i) => {
      const carte = carteParcours(e);
      carte.hidden = !deplie && i >= APERCU_PARCOURS;
      return carte;
    }));
    $(`membreGroupe-${type}`).hidden = !liste.length;
  }
  $('membreBlocParcours').hidden = !entrees.length;
  $('membrePlusParcours').hidden = !repliable;
  $('membrePlusParcours').textContent = deplie ? 'Voir moins' : 'Voir tout le parcours';
}
$('membrePlusParcours').addEventListener('click', () => afficherParcoursMembre(parcoursMembre, { deplie: !parcoursMembreDeplie }));

// ---------- Connexions ----------
function boutonConnexion(texte, classe, action) {
  const b = el('button', classe, texte);
  b.type = 'button';
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await action(); } catch (err) { toast(err.message); } finally { b.disabled = false; }
  });
  return b;
}

// Appelle une action de connexion et renvoie le nouvel état (aucune | envoyee | recue | connectees).
async function actionConnexion(id, action) {
  const r = await api(`/api/membres/${encodeURIComponent(id)}/connexion${action ? `/${action}` : ''}`, { json: {} });
  return r.etat;
}

// Bouton de connexion sur la page profil d'une membre.
function afficherConnexion(profil, relation) {
  const zone = $('membreConnexion');
  zone.hidden = relation.bloque;
  if (relation.bloque) { zone.replaceChildren(); return; }
  const maj = (etat) => { relation.connexion = etat; afficherConnexion(profil, relation); majBadgeConnexions(); };
  const etat = relation.connexion || 'aucune';
  if (etat === 'aucune') {
    zone.replaceChildren(boutonConnexion('Ajouter à mes connexions', 'btn-edit-profile btn-publier', async () => {
      const e = await actionConnexion(profil.id);
      toast(e === 'connectees' ? `Vous êtes maintenant connectées` : 'Demande de connexion envoyée');
      maj(e);
    }));
  } else if (etat === 'envoyee') {
    zone.replaceChildren(
      el('span', 'connexion-etat', 'Demande envoyée'),
      boutonConnexion('Annuler', 'lien-action', async () => {
        if (!confirm('Annuler ta demande de connexion ?')) return;
        maj(await actionConnexion(profil.id, 'retirer'));
        toast('Demande annulée');
      }),
    );
  } else if (etat === 'recue') {
    zone.replaceChildren(
      el('span', 'connexion-etat', `${profil.prenom} souhaite se connecter avec toi`),
      boutonConnexion('Accepter', 'btn-edit-profile btn-publier', async () => {
        maj(await actionConnexion(profil.id, 'accepter'));
        toast('Vous êtes maintenant connectées');
      }),
      boutonConnexion('Ignorer', 'btn-edit-profile', async () => {
        maj(await actionConnexion(profil.id, 'ignorer'));
        toast('Demande ignorée');
      }),
    );
  } else {
    zone.replaceChildren(
      el('span', 'connexion-etat connectees', 'Connectées'),
      boutonConnexion('Retirer la connexion', 'lien-action', async () => {
        if (!confirm(`Retirer ta connexion avec ${profil.prenom} ?`)) return;
        maj(await actionConnexion(profil.id, 'retirer'));
        toast('Connexion retirée');
      }),
    );
  }
}

// Mon espace : demandes reçues et mes connexions (visible seulement par moi).
async function chargerConnexions() {
  let r;
  try {
    r = await api('/api/connexions');
  } catch (e) {
    $('listeMesConnexions').replaceChildren(el('p', 'profile-empty', e.message));
    return;
  }
  $('blocDemandesConnexion').hidden = !r.demandes.length;
  afficherBadgeConnexions(r.demandes.length);
  $('listeDemandesConnexion').replaceChildren(...r.demandes.map((m) => {
    const ligne = el('div', 'ligne-connexion');
    const boutons = el('div', 'boutons-connexion');
    boutons.append(
      boutonConnexion('Accepter', 'btn-edit-profile btn-publier', async () => {
        await actionConnexion(m.id, 'accepter');
        toast(`Tu es maintenant connectée avec ${m.prenom}`);
        chargerConnexions();
      }),
      boutonConnexion('Ignorer', 'btn-edit-profile', async () => {
        await actionConnexion(m.id, 'ignorer');
        chargerConnexions();
      }),
    );
    ligne.append(carteMembre(m, { page: true }), boutons);
    return ligne;
  }));
  $('titreMesConnexions').textContent = `Mes connexions (${r.nombre})`;  $('listeMesConnexions').replaceChildren(...(r.connexions.length
    ? r.connexions.map((m) => carteMembre(m, { page: true }))
    : [el('p', 'profile-empty', 'Tu n\'as pas encore de connexion. Va sur le profil d\'une membre et clique sur « Ajouter à mes connexions ».')]));
}

$('membrePlus').addEventListener('click', async () => {
  const zone = $('membrePublications');
  const cachees = [...zone.querySelectorAll('.pub-post-card[hidden]')];
  if (cachees.length) {
    cachees.forEach((c) => { c.hidden = false; });
  } else if (suiteMembrePubs) {
    pageMembrePubs += 1;
    const res = await remplirListe(zone, { auteur: membrePage.profil.id, vue: 'recent', page: pageMembrePubs }, { ajouter: true });
    suiteMembrePubs = res.suite;
  }
  $('membrePlus').hidden = !suiteMembrePubs;
});
$('retourMembre').addEventListener('click', () => {
  if (aNavigueDansLeSite) history.back(); else location.hash = 'membres';
});
$('membreEnvoyer').addEventListener('click', async () => {
  try {
    const r = await api('/api/echanges', { json: { destinataireId: membrePage.profil.id, message: $('membreMessage').value } });
    toast('Demande envoyée');
    location.hash = `echanges/${r.id}`;
  } catch (err) {
    toast(err.message);
  }
});
$('membreOuvrirChat').addEventListener('click', () => { location.hash = `echanges/${membrePage.relation.conversationId}`; });
$('membreBloquer').addEventListener('click', async () => {
  const { profil, relation } = membrePage;
  if (!relation.jeBloque && !confirm(`Bloquer ${profil.prenom} ? Vous ne pourrez plus vous écrire.`)) return;
  const r = await api(`/api/membres/${profil.id}/bloquer`, { json: {} });
  toast(r.bloquee ? `${profil.prenom} est bloquée` : `${profil.prenom} est débloquée`);
  ecranMembre(profil.id, ongletMembreActif);
});
$('membreSignaler').addEventListener('click', () => ouvrirSignalement('membre', membrePage.profil.id));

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
