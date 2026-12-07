(function () {
  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }

  /* ---------- langue : EN par défaut, FR au choix ---------- */
  var lang = 'en';
  try { lang = localStorage.getItem('bz-lang') || 'en'; } catch (e) { }
  function applyLang(L) {
    lang = (L === 'fr') ? 'fr' : 'en';
    d.documentElement.lang = lang;
    $$('[data-en]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang);
      if (v !== null) el.textContent = v;
    });
    $$('[data-ph-en]').forEach(function (el) {
      var v = el.getAttribute('data-ph-' + lang);
      if (v !== null) el.placeholder = v;
    });
    $$('[data-al-en]').forEach(function (el) {
      var v = el.getAttribute('data-al-' + lang);
      if (v !== null) el.setAttribute('aria-label', v);
    });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === lang); });
    try { localStorage.setItem('bz-lang', lang); } catch (e) { }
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

  /* ---------- panneau de contact ---------- */
  var ask = $('.ask'), veil = $('.veil');
  function openAsk(piece) {
    if (!ask) return;
    var f = $('[name=piece]', ask);
    if (f) f.value = piece || '';
    ask.classList.remove('sent');
    ask.classList.add('on');
    veil.classList.add('on');
    d.body.style.overflow = 'hidden';
    if (dr) dr.classList.remove('on');
  }
  function closeAsk() {
    if (!ask) return;
    ask.classList.remove('on');
    veil.classList.remove('on');
    d.body.style.overflow = '';
  }
  $$('[data-ask]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openAsk(a.dataset.ask); });
  });
  if (veil) veil.addEventListener('click', closeAsk);
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeAsk); });
  var form = $('.ask form');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); ask.classList.add('sent'); });
  $$('.news').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var i = $('input', f);
      i.value = '';
      i.placeholder = lang === 'fr' ? 'Maquette : rien n’a été envoyé' : 'Mock-up: nothing was sent';
    });
  });

  /* ---------- apparition au défilement ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' });
  $$('[data-r]').forEach(function (el) { io.observe(el); });

  /* ---------- filtre par époque ---------- */
  var grid = $('.cgrid'), state = { era: 'all' };
  function apply() {
    var cards = $$('.card', grid), n = 0;
    cards.forEach(function (c) {
      var show = state.era === 'all' || c.dataset.era === state.era;
      c.hidden = !show;
      if (show) n++;
    });
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.era === state.era); });
    var cnt = $('.count');
    if (cnt) cnt.textContent = n + (lang === 'fr' ? (n > 1 ? ' pièces' : ' pièce') : (n > 1 ? ' pieces' : ' piece'));
    var meta = window.ERAS && window.ERAS[state.era];
    if (meta) {
      var h = $('.col-h h1'), p = $('.col-h p');
      if (h) { h.textContent = meta[lang === 'fr' ? 2 : 0]; h.setAttribute('data-en', meta[0]); h.setAttribute('data-fr', meta[2]); }
      if (p) { p.textContent = meta[lang === 'fr' ? 3 : 1]; p.setAttribute('data-en', meta[1]); p.setAttribute('data-fr', meta[3]); }
    }
    var q = new URLSearchParams();
    if (state.era !== 'all') q.set('e', state.era);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  }
  if (grid) {
    var p0 = new URLSearchParams(location.search).get('e');
    if (p0) state.era = p0;
    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () { state.era = b.dataset.era; apply(); });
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
    if (e.key === 'Escape') { closeAsk(); closeZoom(); if (dr) { dr.classList.remove('on'); d.body.style.overflow = ''; } }
  });

  applyLang(lang);
})();
