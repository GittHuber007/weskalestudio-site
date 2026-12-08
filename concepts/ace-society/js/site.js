/* ACE Society : langues (fr par défaut, en, ar), menu mobile et panier, comme sur www.acesociety.online.
   - Textes : dictionnaires du site en ligne (js/i18n-data.js, généré par _build.py --i18n), mot pour mot.
   - Choix mémorisé comme sur le site : localStorage « ace-lang » + cookie « ace-lang » (1 an, Path=/, SameSite=Lax).
   - ar : <html lang="ar" dir="rtl">.
   - Panier : tiroir à droite, « VOTRE PANIER » et « Votre panier est vide. » en dur en français, comme en ligne.
   Animations : transform et opacity seulement. */
(function () {
  'use strict';
  var root = document.documentElement;
  var D = window.ACE_I18N;
  var KEY = 'ace-lang', MAX_AGE = 3600 * 24 * 365;

  /* ---------- langues ---------- */
  function lookup(d, key) {
    return key.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, d);
  }
  function stored() {
    try { var v = localStorage.getItem(KEY); if (v === 'fr' || v === 'en' || v === 'ar') return v; } catch (e) {}
    var m = /(?:^|; )ace-lang=(fr|en|ar)(?:;|$)/.exec(document.cookie);
    return m ? m[1] : 'fr';
  }
  function persist(lang) {
    document.cookie = KEY + '=' + lang + '; Max-Age=' + MAX_AGE + '; Path=/; SameSite=Lax';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
  }
  var current = 'fr';
  function apply(lang) {
    var d = D && D[lang];
    if (!d) return;
    current = lang;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    [].forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      var v = lookup(d, el.getAttribute('data-i18n'));
      if (typeof v === 'string' && el.textContent !== v) el.textContent = v;
    });
    [].forEach.call(document.querySelectorAll('[data-i18n-attr]'), function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (spec) {
        var i = spec.indexOf(':'), name = spec.slice(0, i), rest = spec.slice(i + 1).split('|');
        var v = lookup(d, rest[0]);
        if (typeof v === 'string') el.setAttribute(name, v + (rest[1] || ''));
      });
    });
    var mq = (d.marquee + ' •  ');
    mq = mq + mq + mq;
    [].forEach.call(document.querySelectorAll('[data-i18n-marquee]'), function (el) { if (el.textContent !== mq) el.textContent = mq; });
    [].forEach.call(document.querySelectorAll('.lang button'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    root.classList.remove('lang-pending');
  }
  function setLang(lang) {
    if (lang === current) return;
    apply(lang);
    persist(lang);
    // nouvelles longueurs de texte : positions du défilement recalculées (cartes, galerie, sections)
    if (window.ScrollTrigger) requestAnimationFrame(function () { window.ScrollTrigger.refresh(); });
    if (document.fonts && document.fonts.ready && window.ScrollTrigger) {
      document.fonts.ready.then(function () { window.ScrollTrigger.refresh(); });
    }
  }
  var first = stored();
  if (first !== 'fr') apply(first); else { current = 'fr'; root.classList.remove('lang-pending'); }
  [].forEach.call(document.querySelectorAll('.lang button'), function (b) {
    b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === current));
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });
  window.__aceLang = { set: setLang, get: function () { return current; } };

  /* ---------- menu mobile ---------- */
  var header = document.querySelector('.site-header');
  var burger = header && header.querySelector('.burger');
  var menu = document.getElementById('mobile-menu');
  function setMenu(open, focusBack) {
    if (!burger || !menu) return;
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (!open && focusBack) burger.focus();
  }
  if (burger && menu) {
    burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    // un lien du menu : le menu se ferme, l'ancre fait défiler jusqu'à la section
    [].forEach.call(menu.querySelectorAll('a'), function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) setMenu(false, true);
    });
    document.addEventListener('click', function (e) {
      if (header.classList.contains('menu-open') && !header.contains(e.target)) setMenu(false);
    });
    var wide = window.matchMedia('(min-width: 1180px)');
    var onWide = function () { if (wide.matches) setMenu(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
  }

  /* ---------- panier ---------- */
  var drawer = document.getElementById('cart');
  var overlay = document.querySelector('.drawer-overlay');
  var cartBtn = document.querySelector('.cart-btn');
  if (drawer && overlay && cartBtn) {
    var closeBtn = drawer.querySelector('.drawer-close');
    var lastFocus = null, hideT = 0, isOpen = false;
    var others = [].slice.call(document.body.children).filter(function (el) {
      return el !== drawer && el !== overlay && el.tagName !== 'SCRIPT';
    });
    // défilement de la page bloqué tant que le panier est ouvert, sans toucher à la mise en page (pas d'overflow)
    var KEYS = { ' ': 1, PageUp: 1, PageDown: 1, End: 1, Home: 1, ArrowUp: 1, ArrowDown: 1 };
    function block(e) { e.preventDefault(); }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); closeCart(); return; }
      if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); return; } // un seul élément focalisable
      if (KEYS[e.key] && !(e.key === ' ' && e.target === closeBtn)) e.preventDefault(); // Espace sur « Close » : ferme
    }
    function openCart() {
      if (isOpen) return;
      isOpen = true;
      clearTimeout(hideT);
      lastFocus = document.activeElement;
      setMenu(false);
      overlay.hidden = false; drawer.hidden = false;
      void drawer.offsetWidth; // l'état fermé est posé avant la transition
      root.classList.add('cart-open');
      cartBtn.setAttribute('aria-expanded', 'true');
      others.forEach(function (el) { el.inert = true; });
      document.addEventListener('wheel', block, { passive: false });
      document.addEventListener('touchmove', block, { passive: false });
      document.addEventListener('keydown', onKey);
      closeBtn.focus({ preventScroll: true });
    }
    function closeCart() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove('cart-open');
      cartBtn.setAttribute('aria-expanded', 'false');
      others.forEach(function (el) { el.inert = false; });
      document.removeEventListener('wheel', block, { passive: false });
      document.removeEventListener('touchmove', block, { passive: false });
      document.removeEventListener('keydown', onKey);
      hideT = setTimeout(function () { overlay.hidden = true; drawer.hidden = true; }, 420);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    cartBtn.addEventListener('click', openCart);
    [].forEach.call(document.querySelectorAll('[data-cart-close]'), function (el) { el.addEventListener('click', closeCart); });
    window.__aceCart = { open: openCart, close: closeCart };
  }
})();
