/* Jacobs Jewelry, maquette prospect. Gabarit Elizabeth Gage : bascule FR/EN (FR par défaut), menu, filtres,
   zoom. Pas de panneau de contact : chaque bouton ouvre WhatsApp avec le message prérempli dans la langue choisie. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'jacobs-maison-lang';

  /* ---------------------------------------------------------------- langue */
  var LANG = 'fr';
  try { LANG = localStorage.getItem(KEY) === 'en' ? 'en' : 'fr'; } catch (err) { }

  function applyLang(lang) {
    LANG = lang === 'en' ? 'en' : 'fr';
    document.documentElement.lang = LANG;
    $$('[data-fr]').forEach(function (el) {
      var v = el.getAttribute('data-' + LANG);
      if (v !== null) el.innerHTML = v;
    });
    $$('[data-al-fr]').forEach(function (el) {
      var v = el.getAttribute('data-al-' + LANG);
      if (v !== null) el.setAttribute('aria-label', v);
    });
    /* liens WhatsApp : le message prérempli suit la langue */
    $$('[data-wa-fr]').forEach(function (a) {
      var v = a.getAttribute('data-wa-' + LANG);
      if (v) a.href = v;
    });
    $$('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === LANG));
    });
    try { localStorage.setItem(KEY, LANG); } catch (err) { }
    count();
  }

  $$('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang')); });
  });

  /* ------------------------------------------------------------------ menu */
  var drawer = $('.drawer');
  $$('[data-drawer]').forEach(function (b) {
    b.addEventListener('click', function () {
      drawer.classList.toggle('on');
      document.body.style.overflow = drawer.classList.contains('on') ? 'hidden' : '';
    });
  });
  if (drawer) $$('nav a', drawer).forEach(function (a) {
    a.addEventListener('click', function () { drawer.classList.remove('on'); document.body.style.overflow = ''; });
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (drawer) { drawer.classList.remove('on'); document.body.style.overflow = ''; }
    var z = $('.zoom'); if (z) z.classList.remove('on');
  });

  /* --------------------------------------------------------------- filtres */
  function count() {
    var c = $('.count'); if (!c) return;
    var n = $$('.tiles.wide .tile').filter(function (t) { return !t.hidden; }).length;
    c.textContent = LANG === 'fr'
      ? (n > 1 ? n + ' pièces' : n + ' pièce')
      : (n > 1 ? n + ' pieces' : n + ' piece');
  }
  function filter(key) {
    $$('.tiles.wide .tile').forEach(function (t) {
      t.hidden = !(key === 'all' || t.getAttribute('data-cat') === key);
    });
    $$('.tabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === key));
    });
    count();
  }
  $$('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-f');
      filter(k);
      history.replaceState(null, '', k === 'all' ? location.pathname : location.pathname + '?c=' + k);
    });
  });
  if ($('.tabs')) {
    var want = new URLSearchParams(location.search).get('c');
    filter($$('.tabs button').some(function (b) { return b.getAttribute('data-f') === want; }) ? want : 'all');
  }

  /* ------------------------------------------------------------------ zoom */
  var zoom = $('.zoom');
  if (zoom) {
    $$('[data-zoom]').forEach(function (fig) {
      fig.addEventListener('click', function () {
        zoom.querySelector('img').src = fig.getAttribute('data-zoom');
        zoom.classList.add('on');
      });
    });
    zoom.addEventListener('click', function () { zoom.classList.remove('on'); });
  }

  applyLang(LANG);
})();
