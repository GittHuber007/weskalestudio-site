/* Rafinity, maquette prospect. Bascule FR/EN (textes et liens WhatsApp), menu, filtres, zoom.
   Commande sur WhatsApp : le lien s'ouvre avec un message prérempli, rien n'est envoyé par la page. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------------------------------------------------------- langue */
  var LANG = 'fr';
  try { LANG = localStorage.getItem('rf-lang') === 'en' ? 'en' : 'fr'; } catch (err) { }

  function applyLang(lang) {
    LANG = lang;
    document.documentElement.lang = lang;
    $$('[data-en]').forEach(function (el) {
      if (!el.hasAttribute('data-fr')) el.setAttribute('data-fr', el.innerHTML);
      el.innerHTML = el.getAttribute(lang === 'en' ? 'data-en' : 'data-fr');
    });
    $$('[data-en-placeholder]').forEach(function (el) {
      if (!el.hasAttribute('data-fr-placeholder')) el.setAttribute('data-fr-placeholder', el.placeholder || '');
      el.placeholder = el.getAttribute(lang === 'en' ? 'data-en-placeholder' : 'data-fr-placeholder');
    });
    var acc = $('[data-specs-en]');
    if (acc) {
      var ul = $('.specs', acc);
      if (ul) {
        if (!acc.dataset.specsFr) acc.dataset.specsFr = ul.innerHTML;
        if (lang === 'en') {
          try {
            ul.innerHTML = JSON.parse(acc.dataset.specsEn).map(function (s) {
              var li = document.createElement('li'); li.textContent = s; return li.outerHTML;
            }).join('');
          } catch (err) { }
        } else { ul.innerHTML = acc.dataset.specsFr; }
      }
    }
    $$('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    try { localStorage.setItem('rf-lang', lang); } catch (err) { }
    count();
    waLinks();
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

  /* -------------------------------------------------------------- whatsapp */
  function fmtMsg(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, LANG === 'en' ? ',' : ' '); }
  function waFiche() {
    var b = $('[data-wa]'); if (!b) return;
    var f = b.closest('form');
    var opts = $$('input[type=radio]:checked', f).map(function (r) {
      var pre = r.getAttribute(LANG === 'en' ? 'data-pre-en' : 'data-pre-fr') || '';
      var v = (LANG === 'en' ? r.getAttribute('data-en') : r.value).toLowerCase();
      return LANG === 'en' && pre ? v + ' ' + pre.trim() : pre + v;
    });
    var obj = b.getAttribute(LANG === 'en' ? 'data-en-obj' : 'data-fr-obj');
    var p = fmtMsg(b.getAttribute('data-price'));
    var what = opts.length ? (LANG === 'en' ? ' in ' : ' en ') + opts.join(', ') : '';
    var order = b.getAttribute('data-wa') === 'order';
    var txt = LANG === 'en'
      ? (order ? 'Hello, I would like to order ' + obj + what + ', at MAD ' + p + '.'
               : 'Hello, I would like to know the availability of ' + obj + what + ', listed at MAD ' + p + '.')
      : (order ? 'Bonjour, je souhaite commander ' + obj + what + ', à ' + p + ' MAD.'
               : 'Bonjour, je souhaite connaître la disponibilité ' + b.getAttribute('data-fr-de') + what + ', au prix de ' + p + ' MAD.');
    b.href = 'https://wa.me/' + b.getAttribute('data-num') + '?text=' + encodeURIComponent(txt);
  }
  function waLinks() {
    $$('a[data-href-en]').forEach(function (a) {
      if (!a.hasAttribute('data-href-fr')) a.setAttribute('data-href-fr', a.getAttribute('href'));
      a.setAttribute('href', a.getAttribute(LANG === 'en' ? 'data-href-en' : 'data-href-fr'));
    });
    waFiche();
  }
  document.addEventListener('change', function (ev) {
    if (ev.target.matches && ev.target.matches('.buy input[type=radio]')) waFiche();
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
    c.textContent = LANG === 'en' ? (n > 1 ? n + ' pieces' : n + ' piece') : (n > 1 ? n + ' pièces' : n + ' pièce');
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
