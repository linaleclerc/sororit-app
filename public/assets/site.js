// Pages publiques : mode clair ou sombre, halos, animations d'arrivée.
// Chargé dans <head> sans « defer » pour appliquer le mode avant l'affichage.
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
    n.setAttribute('content', root.dataset.mode !== 'light' ? '#1d1730' : root.classList.contains('degrade') ? '#d6c3fa' : '#e7ddf9');
    m.replaceWith(n);
  }
  barreEtat();

  var SOLEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var LUNE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';

  function boutonsMode() {
    var sombre = root.dataset.mode === 'dark';
    document.querySelectorAll('.mode').forEach(function (b) {
      b.innerHTML = sombre ? SOLEIL + '<span>Mode clair</span>' : LUNE + '<span>Mode sombre</span>';
      b.setAttribute('aria-label', sombre ? 'Passer en mode clair' : 'Passer en mode sombre');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

    boutonsMode();
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.mode')) return;
      root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(CLE, root.dataset.mode); } catch (err) {}
      boutonsMode();
      barreEtat();
    });

    // Halos qui glissent doucement pendant le défilement.
    var halos = document.querySelector('.halos');
    if (halos && !calme) {
      var suivre = function () { halos.style.setProperty('--sy', String(scrollY)); };
      addEventListener('scroll', function () { requestAnimationFrame(suivre); }, { passive: true });
      suivre();
    }

    // Blocs qui apparaissent, et mots qui se barrent, à l'arrivée dans l'écran.
    var cibles = document.querySelectorAll('.rv, #barres');
    var montrer = function (el) { el.classList.add(el.id === 'barres' ? 'go' : 'in'); };
    if (!('IntersectionObserver' in window) || calme) {
      cibles.forEach(montrer);
    } else {
      var io = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (x) {
          if (x.isIntersecting) { montrer(x.target); io.unobserve(x.target); }
        });
      }, { threshold: 0.25 });
      cibles.forEach(function (el) { io.observe(el); });
    }

    // Connexion : « Ni likes. Ni abonnés. Ni classement. Juste des parcours. »
    var mots = document.getElementById('mots');
    if (mots && !calme) {
      var i = 0;
      setInterval(function () {
        var s = mots.children;
        s[i].classList.remove('on');
        i = (i + 1) % s.length;
        s[i].classList.add('on');
      }, 2600);
    }
  });
})();
