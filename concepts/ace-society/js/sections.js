/* ACE Society : toutes les sections du site (entrée, network, gatherings, inside, access, how it works, FAQ, clôture).
   Même grammaire que le hero et les cartes : glissement de droite à gauche, masques de texte, lavis de couleur.
   Défilement natif, GSAP ScrollTrigger, transform et opacity uniquement.
   La FAQ et le lecteur du film fonctionnent aussi en mouvement réduit. */
(function () {
  'use strict';
  var root = document.documentElement;
  var motion = root.classList.contains('is-motion') && window.gsap && window.ScrollTrigger;

  /* ---------- FAQ : accordéon accessible au clavier ---------- */
  var triggers = [].slice.call(document.querySelectorAll('.faq-trigger'));
  function setOpen(btn, open) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    btn.closest('.faq-item').classList.toggle('is-open', open);
  }
  triggers.forEach(function (btn, i) {
    setOpen(btn, false);
    btn.addEventListener('click', function () { setOpen(btn, btn.getAttribute('aria-expanded') !== 'true'); });
    btn.addEventListener('keydown', function (e) {
      var k = e.key, j = null;
      if (k === 'ArrowDown') j = (i + 1) % triggers.length;
      else if (k === 'ArrowUp') j = (i - 1 + triggers.length) % triggers.length;
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = triggers.length - 1;
      if (j !== null) { e.preventDefault(); triggers[j].focus(); }
    });
  });

  /* ---------- film complet : fenêtre avec son et contrôles, chargée au clic ---------- */
  var film = document.getElementById('film');
  var filmVideo = film && film.querySelector('video');
  var closeBtn = film && film.querySelector('.film-close');
  var opener = null;
  function closeFilm() {
    if (film.hidden) return;
    filmVideo.pause();
    film.hidden = true;
    root.classList.remove('film-open');
    if (root.classList.contains('is-motion')) [].slice.call(document.querySelectorAll('video.hero-video, video.network-loop')).some(function (v) {
      if (!v.__in) return false; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); return true; // une seule reprend
    });
    if (opener) opener.focus();
  }
  [].slice.call(document.querySelectorAll('[data-film]')).forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!film) return;
      e.preventDefault();
      opener = a;
      film.hidden = false;
      root.classList.add('film-open');
      [].slice.call(document.querySelectorAll('video.hero-video, video.network-loop')).forEach(function (v) { v.pause(); });
      closeBtn.focus();
      var pr = filmVideo.play(); if (pr && pr.catch) pr.catch(function () {});
    });
  });
  if (film) {
    closeBtn.addEventListener('click', closeFilm);
    film.addEventListener('click', function (e) { if (e.target === film) closeFilm(); });
    document.addEventListener('keydown', function (e) {
      if (film.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeFilm(); }
      if (e.key === 'Tab') { // le focus reste dans la fenêtre : croix et lecteur
        var f = [closeBtn, filmVideo];
        var idx = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
  }

  /* ---------- vidéos : une vidéo ne décode que si elle est à l'écran (au plus deux à la fois) ---------- */
  var loops = [].slice.call(document.querySelectorAll('video.hero-video, video.network-loop'));
  if ('IntersectionObserver' in window && loops.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        v.__in = en.isIntersecting;
        if (v.__in && root.classList.contains('is-motion')) {
          loops.forEach(function (o) { if (o !== v) o.pause(); }); // une seule vidéo décodée à la fois
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        } else {
          v.pause();
          var other = loops.filter(function (o) { return o !== v && o.__in; })[0]; // reprend l'autre si elle est encore à l'écran
          if (other && root.classList.contains('is-motion')) { var p2 = other.play(); if (p2 && p2.catch) p2.catch(function () {}); }
        }
      });
    }, { rootMargin: '80px 0px' });
    loops.forEach(function (v) { io.observe(v); });
  }

  var marquee = document.querySelector('.marquee');
  if (marquee && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { marquee.classList.toggle('is-off', !en[0].isIntersecting); }).observe(marquee);
  }

  /* ---------- images de la galerie décodées dès leur chargement, avant d'entrer à l'écran ---------- */
  [].slice.call(document.querySelectorAll('.gallery img, .tier-card')).forEach(function (img) {
    function dec() { if (img.decode) img.decode().catch(function () {}); }
    if (img.complete && img.naturalWidth) dec(); else img.addEventListener('load', dec, { once: true });
  });

  /* ---------- sections longues hors écran : rendu ignoré (content-visibility), taille réservée mesurée ---------- */
  var cvEls = [].slice.call(document.querySelectorAll('.how, .faq'));
  function cvMeasure() {
    cvEls.forEach(function (el) {
      el.style.contentVisibility = 'visible';
      var cs = getComputedStyle(el); // la taille réservée porte sur le contenu : on retire marges intérieures et bordures
      var h = el.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
      el.style.containIntrinsicSize = 'auto ' + Math.round(h) + 'px';
      el.style.contentVisibility = 'auto';
    });
  }
  if (cvEls.length && CSS.supports && CSS.supports('content-visibility', 'auto')) {
    cvMeasure();
    if (window.ScrollTrigger) window.ScrollTrigger.addEventListener('refreshInit', cvMeasure);
    else window.addEventListener('resize', cvMeasure);
  }

  if (!motion) return;
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  /* rotation du téléphone ou nouvelle largeur : toutes les positions sont recalculées (ScrollTrigger ignore certains
     redimensionnements sur mobile) */
  var lastW = window.innerWidth, lastH = window.innerHeight, rt = 0;
  function onViewport() {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var w = window.innerWidth, h = window.innerHeight;
      // barre d'adresse qui apparaît ou disparaît : hauteur seule et faible, on ne touche à rien
      if (w === lastW && Math.abs(h - lastH) < 160) return;
      lastW = w; lastH = h;
      ScrollTrigger.refresh();
    }, 180);
  }
  window.addEventListener('resize', onViewport);
  window.addEventListener('orientationchange', onViewport);

  /* ---------- entrées au défilement : de droite à gauche ---------- */
  var items = [].slice.call(document.querySelectorAll('[data-r]'));
  items.forEach(function (el) {
    var type = el.getAttribute('data-r');
    if (type === 'mask') gsap.set(el.firstElementChild, { xPercent: 104 });
    else if (type === 'img') { gsap.set(el, { x: 140, opacity: 0 }); gsap.set(el.querySelector('.media-in'), { scale: 1.16, xPercent: 6 }); }
    else if (type === 'tier') gsap.set(el, { x: 110, opacity: 0, rotateY: -10, transformPerspective: 1200 });
    else gsap.set(el, { x: 56, opacity: 0 }); // opacity seule : l'élément reste atteignable au clavier
  });
  // déclenchement par IntersectionObserver : aucun calcul JS à chaque image du défilement
  function reveal(el, k) {
    if (el.__shown) return; el.__shown = true;
    // une seule fois, 0,6 s au plus, ease out ; à la fin les styles sont retirés : plus de calque inutile
    var type = el.getAttribute('data-r'), d = Math.min(k * 0.05, 0.2), o = { duration: 0.6, ease: 'power3.out', delay: d, clearProps: 'transform,opacity,visibility' };
    if (type === 'mask') gsap.to(el.firstElementChild, Object.assign({ xPercent: 0 }, o));
    else if (type === 'img') {
      gsap.to(el, Object.assign({ x: 0, opacity: 1 }, o));
      gsap.to(el.querySelector('.media-in'), Object.assign({ scale: 1, xPercent: 0 }, o));
    } else if (type === 'tier') gsap.to(el, Object.assign({ x: 0, opacity: 1, rotateY: 0 }, o, { clearProps: 'transform,opacity,visibility,transformPerspective' }));
    else gsap.to(el, Object.assign({ x: 0, opacity: 1 }, o));
  }
  if ('IntersectionObserver' in window) {
    var rio = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (en) {
        // visible, ou déjà dépassé (arrivée par ancre, rechargement plus bas) : révélé une fois
        if (en.isIntersecting || en.boundingClientRect.bottom < 0) { rio.unobserve(en.target); reveal(en.target, en.isIntersecting ? k++ : 0); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    items.forEach(function (el) { rio.observe(el); });
    // focus clavier sur un élément pas encore révélé : il apparaît tout de suite
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest && e.target.closest('[data-r]');
      if (el && !el.__shown) { rio.unobserve(el); reveal(el, 0); }
    });
  } else items.forEach(function (el) { reveal(el, 0); });

  /* ---------- lavis de couleur de chaque section ---------- */
  [].slice.call(document.querySelectorAll('.sec-wash')).forEach(function (w) {
    // calque pré-rendu : seule l'opacité varie, 1:1 avec le défilement
    gsap.fromTo(w, { opacity: 0 }, {
      opacity: 1, ease: 'none',
      scrollTrigger: { trigger: w.parentNode, start: 'top 85%', end: 'top 25%', scrub: true,
        onToggle: function (self) { w.style.willChange = self.isActive ? 'opacity' : 'auto'; } } // calque seulement pendant le fondu
    });
  });

  /* ---------- galerie des gatherings : glisse de droite à gauche avec le défilement ---------- */
  var gallery = document.querySelector('.gallery');
  var track = gallery && gallery.querySelector('.gallery-track');
  if (track) {
    gsap.fromTo(track, { x: function () { return window.innerWidth * 0.12; } }, {
      x: function () { return -Math.max(0, track.scrollWidth - gallery.clientWidth) - window.innerWidth * 0.02; },
      ease: 'none',
      scrollTrigger: { trigger: gallery, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
    });
  }

  /* ---------- numéros géants de HOW IT WORKS : traversent légèrement vers la gauche ---------- */
  [].slice.call(document.querySelectorAll('.how-n')).forEach(function (n) {
    gsap.fromTo(n, { x: 60 }, { x: -60, ease: 'none', scrollTrigger: { trigger: n, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

})();
