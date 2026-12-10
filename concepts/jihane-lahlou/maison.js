/* Diamantaire by Jihane Lahlou, maquette prospect. Bascule FR/EN (textes et liens WhatsApp), menu, filtres, zoom.
   Plus de panier : la demande de prix part sur WhatsApp. Le code du panier reste inerte (aucun élément panier dans les pages). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ROOT = document.body.getAttribute('data-root') || '';

  /* ---------------------------------------------------------------- langue */
  var LANG = 'fr';
  try { LANG = localStorage.getItem('jl-lang') === 'en' ? 'en' : 'fr'; } catch (err) { }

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
    $$('[data-href-en]').forEach(function (el) {
      if (!el.hasAttribute('data-href-fr')) el.setAttribute('data-href-fr', el.getAttribute('href'));
      el.setAttribute('href', el.getAttribute(lang === 'en' ? 'data-href-en' : 'data-href-fr'));
    });
    $$('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
    try { localStorage.setItem('jl-lang', lang); } catch (err) { }
    count();
    renderCart();
  }
  $$('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang')); });
  });

  function mad(n) {
    if (n === null || n === undefined || isNaN(n)) return LANG === 'en' ? 'Price on request' : 'Prix sur demande';
    var s = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, LANG === 'en' ? ',' : ' ');
    return LANG === 'en' ? 'MAD ' + s : s + ' MAD';
  }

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

  /* ---------------------------------------------------------------- panier */
  var cart = $('.cart'), veil = $('.veil'), toastEl = $('.toast'), toastT;
  var items = [];
  try { items = JSON.parse(localStorage.getItem('jl-cart') || '[]') || []; } catch (err) { items = []; }
  function save() { try { localStorage.setItem('jl-cart', JSON.stringify(items)); } catch (err) { } }
  function total() { return items.some(function (x) { return x.p == null; }) ? null : items.reduce(function (s, x) { return s + x.p * x.q; }, 0); }
  function nb() { return items.reduce(function (s, x) { return s + x.q; }, 0); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function renderCart() {
    $$('[data-count]').forEach(function (el) { el.textContent = nb(); });
    if (!cart) return;
    var ul = $('.lines', cart);
    ul.innerHTML = items.map(function (x, i) {
      return '<li><img src="' + ROOT + x.i + '" alt="">' +
        '<div><a class="nm" href="' + ROOT + x.u + '">' + esc(x.n) + '</a><span class="vr">' + esc(x.v || '') + '</span>' +
        '<div class="qty sm"><button type="button" data-line="' + i + '" data-d="-1" aria-label="-">−</button>' +
        '<input type="text" value="' + x.q + '" readonly aria-label="Quantité"><button type="button" data-line="' + i + '" data-d="1" aria-label="+">+</button></div></div>' +
        '<div class="pr">' + mad(x.p == null ? null : x.p * x.q) + '<button type="button" class="rm" data-rm="' + i + '">' + (LANG === 'en' ? 'Remove' : 'Retirer') + '</button></div></li>';
    }).join('');
    $$('[data-total]', cart).forEach(function (el) { el.textContent = mad(total()); });
    cart.classList.toggle('is-empty', items.length === 0);
  }

  function openCart(step) {
    if (!cart) return;
    cart.setAttribute('data-step', step || 'bag');
    cart.classList.add('on'); veil.classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function closeCart() {
    if (!cart) return;
    cart.classList.remove('on'); veil.classList.remove('on'); document.body.style.overflow = '';
  }
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  function add(data, q, variant) {
    var key = data.id + '|' + (variant || '');
    var found = items.filter(function (x) { return x.k === key; })[0];
    if (found) found.q += q;
    else items.push({ k: key, id: data.id, n: data.n, p: data.p, u: data.u, i: data.i, v: variant || '', q: q });
    save(); renderCart();
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t.closest) return;
    var a = t.closest('[data-add]');
    if (a) {
      ev.preventDefault();
      var data = JSON.parse(a.getAttribute('data-add'));
      var q = 1, variant = '';
      if (a.hasAttribute('data-from-form')) {
        var f = a.closest('form');
        var qi = $('[data-qty]', f); q = Math.max(1, parseInt(qi.value, 10) || 1);
        variant = $$('input[type=radio]:checked', f).map(function (r) { return r.value; }).join(', ');
      }
      add(data, q, variant);
      if (a.hasAttribute('data-from-form')) openCart('bag');
      else toast(LANG === 'en' ? 'Added to your selection' : 'Ajouté à votre sélection');
      return;
    }
    if (t.closest('[data-cart]')) { ev.preventDefault(); openCart('bag'); return; }
    if (t.closest('[data-close]')) { closeCart(); return; }
    var go = t.closest('[data-go]');
    if (go) { ev.preventDefault(); cart.setAttribute('data-step', go.getAttribute('data-go')); cart.scrollTop = 0; return; }
    var ln = t.closest('[data-line]');
    if (ln) {
      var x = items[+ln.getAttribute('data-line')];
      x.q += +ln.getAttribute('data-d');
      if (x.q < 1) items.splice(+ln.getAttribute('data-line'), 1);
      save(); renderCart(); return;
    }
    var rm = t.closest('[data-rm]');
    if (rm) { items.splice(+rm.getAttribute('data-rm'), 1); save(); renderCart(); return; }
    var qb = t.closest('[data-q]');
    if (qb) {
      var inp = $('[data-qty]', qb.parentNode);
      inp.value = Math.max(1, Math.min(9, (parseInt(inp.value, 10) || 1) + +qb.getAttribute('data-q')));
    }
  });
  if (veil) veil.addEventListener('click', closeCart);

  var co = cart ? $('.co', cart) : null;
  if (co) co.addEventListener('input', function (ev) { var l = ev.target.closest('label'); if (l) l.classList.remove('err'); });
  if (co) co.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ok = true;
    $$('input[required]', co).forEach(function (i) {
      var bad = !i.value.trim();
      i.closest('label').classList.toggle('err', bad);
      if (bad) ok = false;
    });
    if (!ok) return;
    items = []; save(); renderCart(); co.reset();
    cart.setAttribute('data-step', 'done');
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    closeCart();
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
