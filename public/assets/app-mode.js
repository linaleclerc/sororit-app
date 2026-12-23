// Mode sombre (par défaut) ou clair pour l'application. Chargé dans <head>,
// sans attendre, pour appliquer le mode avant l'affichage. Même réglage que la vitrine.
(function () {
  var root = document.documentElement;
  var CLE = 'sororit-mode';
  var mode = 'dark';
  try { if (localStorage.getItem(CLE) === 'light') mode = 'light'; } catch (e) {}
  root.dataset.mode = mode;

  // Couleur de la barre d'état du téléphone, accordée au mode.
  function barreEtat() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', root.dataset.mode === 'light' ? '#f4f4f6' : '#1d1730');
  }
  barreEtat();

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
    });
  });
})();
