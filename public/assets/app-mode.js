// Mode sombre (par défaut) ou clair pour l'application. Chargé dans <head>,
// sans attendre, pour appliquer le mode avant l'affichage. Même réglage que la vitrine.
(function () {
  var root = document.documentElement;
  var CLE = 'sororit-mode';
  var mode = 'dark';
  try { if (localStorage.getItem(CLE) === 'light') mode = 'light'; } catch (e) {}
  root.dataset.mode = mode;

  function majBouton(b) {
    var sombre = root.dataset.mode === 'dark';
    var libelle = sombre ? 'Mode clair' : 'Mode sombre';
    var texte = b.querySelector('span');
    if (texte) texte.textContent = libelle;
    b.setAttribute('aria-label', 'Passer en ' + libelle.toLowerCase());
    b.title = libelle;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('modeBouton');
    if (!b) return;
    majBouton(b);
    b.addEventListener('click', function () {
      root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(CLE, root.dataset.mode); } catch (e) {}
      majBouton(b);
    });
  });
})();
