// Mode sombre (par défaut) ou clair pour l'application. Chargé dans <head>,
// sans attendre, pour appliquer le mode avant l'affichage. Même réglage que la vitrine.
(function () {
  var root = document.documentElement;
  var CLE = 'sororit-mode';
  var mode = 'dark';
  try { if (localStorage.getItem(CLE) === 'light') mode = 'light'; } catch (e) {}
  root.dataset.mode = mode;

  // Couleur de la barre d'état du téléphone, accordée au mode.
  // Safari garde parfois l'ancienne couleur si on change seulement la valeur : on remplace la balise.
  function barreEtat() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) return;
    var n = m.cloneNode();
    n.setAttribute('content', root.dataset.mode === 'light' ? '#e7ddf9' : '#1d1730');
    m.replaceWith(n);
  }
  barreEtat();

  // Sur téléphone, Safari garde l'ancienne couleur tout en haut jusqu'au prochain chargement.
  // On recharge donc la page, sauf si un texte est en cours d'écriture (il serait perdu).
  function rechargerSiTelephone() {
    if (!window.matchMedia || !matchMedia('(max-width: 760px)').matches) return;
    var champs = document.querySelectorAll('input, textarea, select');
    for (var i = 0; i < champs.length; i++) {
      var c = champs[i];
      if (c.type === 'file' ? c.files.length : /^(INPUT|TEXTAREA)$/.test(c.tagName) && !/^(checkbox|radio|hidden)$/.test(c.type) && c.value !== c.defaultValue) return;
    }
    location.reload();
  }

  function majBouton(b) {
    var sombre = root.dataset.mode === 'dark';
    var libelle = sombre ? 'Mode clair' : 'Mode sombre';
    var texte = b.querySelector('span');
    if (texte) texte.textContent = libelle;
    b.setAttribute('aria-label', 'Passer en ' + libelle.toLowerCase());
    b.title = libelle;
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Sur téléphone, la phrase complète ne tient pas dans la barre de recherche.
    var champ = document.getElementById('rechercheGlobaleChamp');
    if (champ && window.matchMedia) {
      var long = champ.placeholder;
      var mq = window.matchMedia('(max-width: 760px)');
      var majChamp = function () { champ.placeholder = mq.matches ? 'Rechercher une personne, un sujet…' : long; };
      majChamp();
      if (mq.addEventListener) mq.addEventListener('change', majChamp);
    }

    var b = document.getElementById('modeBouton');
    if (!b) return;
    majBouton(b);
    b.addEventListener('click', function () {
      root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(CLE, root.dataset.mode); } catch (e) {}
      majBouton(b);
      barreEtat();
      rechargerSiTelephone();
    });
  });
})();
