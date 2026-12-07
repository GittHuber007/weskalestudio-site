/* Tejori — maquette « Maison ». Sélecteur EN/FR réel, tiroir mobile, filtres,
   panneau de contact et zoom qui fonctionne au doigt sur téléphone. */
(function () {
  var d = document;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }

  /* ---------- langue : anglais par défaut, bascule réelle ---------- */
  var LANGS = { en: 'en', fr: 'fr' };
  function lang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (LANGS[q]) return LANGS[q];
    try { return LANGS[localStorage.getItem('tejori-lang')] || 'en'; } catch (e) { return 'en'; }
  }
  function setLang(l) {
    l = LANGS[l] || 'en';
    try { localStorage.setItem('tejori-lang', l); } catch (e) { }
    d.documentElement.lang = l;
    $$('[data-en]').forEach(function (el) {
      var v = el.getAttribute('data-' + l);
      if (v === null) return;
      if (el.hasAttribute('data-attr')) el.setAttribute(el.getAttribute('data-attr'), v);
      else el.textContent = v;
    });
    $$('[data-ph-en]').forEach(function (el) {
      var v = el.getAttribute('data-ph-' + l);
      if (v !== null) el.placeholder = v;
    });
    $$('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === l); });
    if (grid) apply();
  }
  $$('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });

  /* ---------- tiroir mobile ---------- */
  var dr = $('.drawer'), veil = $('.veil');
  function closeDrawer() { if (dr) { dr.classList.remove('on'); } unlock(); }
  function lock() { d.body.style.overflow = 'hidden'; if (veil) veil.classList.add('on'); }
  function unlock() {
    if (dr && dr.classList.contains('on')) return;
    if (bk && bk.classList.contains('on')) return;
    d.body.style.overflow = ''; if (veil) veil.classList.remove('on');
  }
  $$('[data-drawer]').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = !dr.classList.contains('on');
      dr.classList.toggle('on', on);
      on ? lock() : unlock();
    });
  });

  /* ---------- panneau de contact ---------- */
  var bk = $('.book');
  function openBook(piece) {
    if (!bk) return;
    var f = $('[name=piece]', bk); if (f) f.value = piece || '';
    bk.classList.remove('sent'); bk.classList.add('on');
    if (dr) dr.classList.remove('on');
    lock();
  }
  function closeBook() { if (bk) bk.classList.remove('on'); unlock(); }
  $$('[data-book]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openBook(a.getAttribute('data-book')); });
  });
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeBook); });
  if (veil) veil.addEventListener('click', function () { closeBook(); closeDrawer(); });
  var bform = $('.book form');
  if (bform) bform.addEventListener('submit', function (e) { e.preventDefault(); bk.classList.add('sent'); });
  $$('.news').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var i = $('input', f); i.value = '';
      i.placeholder = d.documentElement.lang === 'fr' ? 'Maquette : rien n’a été envoyé' : 'Mock-up: nothing was sent';
    });
  });

  /* ---------- apparition discrète ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' });
  $$('[data-r]').forEach(function (el) { io.observe(el); });

  /* ---------- filtres de la collection ---------- */
  var grid = $('.cgrid'), cards = grid ? $$('.card', grid) : [], state = { col: 'all', type: 'all' };
  function apply() {
    if (!grid) return;
    var l = d.documentElement.lang === 'fr' ? 'fr' : 'en', n = 0;
    cards.forEach(function (c) {
      var show = (state.col === 'all' || c.getAttribute('data-cols').split(' ').indexOf(state.col) > -1)
        && (state.type === 'all' || c.getAttribute('data-type') === state.type);
      c.hidden = !show; if (show) n++;
    });
    $$('.tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-col') === state.col); });
    var sel = $('.filt select'); if (sel) sel.value = state.type;
    var cnt = $('.count');
    if (cnt) cnt.textContent = l === 'fr' ? (n + (n > 1 ? ' pièces' : ' pièce')) : (n + (n > 1 ? ' pieces' : ' piece'));
    var meta = window.COLS && window.COLS[state.col];
    if (meta) { $('.col-h h1').textContent = meta[l][0]; $('.col-h p').textContent = meta[l][1]; }
    var q = new URLSearchParams();
    if (state.col !== 'all') q.set('c', state.col);
    if (state.type !== 'all') q.set('t', state.type);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  }
  if (grid) {
    var p = new URLSearchParams(location.search);
    if (p.get('c')) state.col = p.get('c');
    if (p.get('t')) state.type = p.get('t');
    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () { state.col = b.getAttribute('data-col'); apply(); });
    });
    var sel0 = $('.filt select');
    if (sel0) sel0.addEventListener('change', function () { state.type = sel0.value; apply(); });
  }

  /* ---------- zoom : plein écran, pincement natif autorisé ---------- */
  var zm = $('.zoom');
  function closeZoom() { if (zm) { zm.classList.remove('on'); unlock(); } }
  if (zm) {
    $$('.gal figure').forEach(function (f) {
      f.addEventListener('click', function () {
        $('img', zm).src = f.getAttribute('data-zoom');
        zm.classList.add('on'); d.body.style.overflow = 'hidden';
      });
    });
    $('button', zm).addEventListener('click', closeZoom);
  }

  addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeBook(); closeDrawer(); closeZoom(); }
  });

  setLang(lang());
})();
