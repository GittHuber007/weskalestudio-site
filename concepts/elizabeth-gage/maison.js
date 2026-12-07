/* Elizabeth Gage, maquette prospect. Bascule EN/FR, menu, filtres, panneau de contact, zoom. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------------------------------------------------------- langue */
  var LANG = 'en';
  try { LANG = localStorage.getItem('eg-lang') === 'fr' ? 'fr' : 'en'; } catch (err) { }

  function applyLang(lang) {
    LANG = lang;
    document.documentElement.lang = lang;
    $$('[data-fr]').forEach(function (el) {
      if (!el.hasAttribute('data-en')) el.setAttribute('data-en', el.innerHTML);
      el.innerHTML = el.getAttribute(lang === 'fr' ? 'data-fr' : 'data-en');
    });
    $$('[data-fr-placeholder]').forEach(function (el) {
      if (!el.hasAttribute('data-en-placeholder')) el.setAttribute('data-en-placeholder', el.placeholder || '');
      el.placeholder = el.getAttribute(lang === 'fr' ? 'data-fr-placeholder' : 'data-en-placeholder');
    });
    var acc = $('[data-specs-fr]');
    if (acc) {
      var ul = $('.specs', acc);
      if (ul) {
        if (!acc.dataset.specsEn) acc.dataset.specsEn = ul.innerHTML;
        if (lang === 'fr') {
          try {
            ul.innerHTML = JSON.parse(acc.dataset.specsFr).map(function (s) {
              var li = document.createElement('li'); li.textContent = s; return li.outerHTML;
            }).join('');
          } catch (err) { }
        } else { ul.innerHTML = acc.dataset.specsEn; }
      }
    }
    $$('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    try { localStorage.setItem('eg-lang', lang); } catch (err) { }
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

  /* -------------------------------------------------------- panneau contact */
  var book = $('.book'), veil = $('.veil');
  function openBook(piece) {
    if (!book) return;
    var f = book.querySelector('input[name=piece]');
    if (f && piece) f.value = piece;
    book.classList.add('on'); veil.classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function closeBook() {
    if (!book) return;
    book.classList.remove('on'); book.classList.remove('sent');
    veil.classList.remove('on'); document.body.style.overflow = '';
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-book]') : null;
    if (t) { ev.preventDefault(); openBook(t.getAttribute('data-book') || ''); }
    if (ev.target.closest && ev.target.closest('[data-close]')) closeBook();
  });
  if (veil) veil.addEventListener('click', closeBook);
  if (book) book.querySelector('form').addEventListener('submit', function (ev) {
    ev.preventDefault(); book.classList.add('sent');
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    closeBook();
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
