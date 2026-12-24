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

  // Safari récent prend la couleur de la barre collée en haut, et la garde en mémoire.
  // On la décolle le temps de deux images pour qu'il relise la nouvelle couleur.
  function relireBarreHaut() {
    var t = document.querySelector('.topbar');
    if (!t) return;
    t.classList.add('topbar-decollee');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { t.classList.remove('topbar-decollee'); });
    });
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
      relireBarreHaut();
    });
  });
})();
