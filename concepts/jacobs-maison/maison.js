/* Jacobs Jewelry, maquette « Maison » : langue FR par défaut (EN au choix), en-tête, tiroir,
   liens WhatsApp traduits, filtre par univers, zoom. Gabarit : Berganza Maison. */
(function () {
  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  var KEY = 'jacobs-maison-lang';

  /* ---------- langue : FR par défaut, EN au choix ---------- */
  var lang = 'fr';
  try { lang = localStorage.getItem(KEY) || 'fr'; } catch (e) { }
  var grid = $('.cgrid'), state = { cat: 'all' };
  function applyLang(L) {
    lang = (L === 'en') ? 'en' : 'fr';
    d.documentElement.lang = lang;
    $$('[data-fr]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang);
      if (v !== null) el.textContent = v;
    });
    $$('[data-al-fr]').forEach(function (el) {
      var v = el.getAttribute('data-al-' + lang);
      if (v !== null) el.setAttribute('aria-label', v);
    });
    /* liens WhatsApp : le message prérempli suit la langue */
    $$('[data-wa-fr]').forEach(function (a) {
      var v = a.getAttribute('data-wa-' + lang);
      if (v) a.href = v;
    });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === lang); });
    try { localStorage.setItem(KEY, lang); } catch (e) { }
    if (grid) apply();
  }
  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.dataset.lang); });
  });

  /* ---------- en-tête qui s'efface vers le bas ---------- */
  var hd = $('.hd'), lastY = scrollY;
  addEventListener('scroll', function () {
    var y = scrollY;
    hd.classList.toggle('hide', y > 260 && y > lastY + 3);
    if (y < lastY - 3) hd.classList.remove('hide');
    lastY = y;
  }, { passive: true });

  /* ---------- tiroir mobile ---------- */
  var dr = $('.drawer');
  $$('[data-drawer]').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = !dr.classList.contains('on');
      dr.classList.toggle('on', on);
      d.body.style.overflow = on ? 'hidden' : '';
    });
  });

  /* ---------- apparition au défilement ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' });
  $$('[data-r]').forEach(function (el) { io.observe(el); });

  /* ---------- filtre par univers ---------- */
  function apply() {
    var cards = $$('.card', grid), n = 0;
    cards.forEach(function (c) {
      var show = state.cat === 'all' || c.dataset.cat === state.cat;
      c.hidden = !show;
      if (show) n++;
    });
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === state.cat); });
    var cnt = $('.count');
    if (cnt) cnt.textContent = n + (lang === 'fr' ? (n > 1 ? ' pièces' : ' pièce') : (n > 1 ? ' pieces' : ' piece'));
    var meta = window.CATS && window.CATS[state.cat];
    if (meta) {
      var h = $('.col-h h1'), p = $('.col-h p');
      if (h) { h.textContent = meta[lang === 'fr' ? 0 : 2]; h.setAttribute('data-fr', meta[0]); h.setAttribute('data-en', meta[2]); }
      if (p) { p.textContent = meta[lang === 'fr' ? 1 : 3]; p.setAttribute('data-fr', meta[1]); p.setAttribute('data-en', meta[3]); }
    }
    var q = new URLSearchParams();
    if (state.cat !== 'all') q.set('c', state.cat);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  }
  if (grid) {
    var p0 = new URLSearchParams(location.search).get('c');
    if (p0 && window.CATS && window.CATS[p0]) state.cat = p0;
    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () { state.cat = b.dataset.cat; apply(); });
    });
  }

  /* ---------- zoom sur une photo ---------- */
  var zm = $('.zoom');
  function closeZoom() { if (zm) { zm.classList.remove('on'); d.body.style.overflow = ''; } }
  if (zm) {
    $$('.gal figure[data-zoom]').forEach(function (f) {
      f.addEventListener('click', function () {
        $('img', zm).src = f.dataset.zoom;
        zm.classList.add('on');
        d.body.style.overflow = 'hidden';
      });
    });
    zm.addEventListener('click', closeZoom);
  }

  addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeZoom(); if (dr) { dr.classList.remove('on'); d.body.style.overflow = ''; } }
  });

  applyLang(lang);
})();
