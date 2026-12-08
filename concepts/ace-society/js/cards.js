/* ACE Society : cartes de membre 3D, pilotées par le défilement natif.
   - Défilement 100 % natif : aucun lissage maison, aucune interception de la molette ou du toucher.
   - .cards-pin reste collé à l'écran (position: sticky, épinglage natif sans recalcul).
   - GSAP ScrollTrigger lit la progression de la section 1:1 (scrub: true), sans lissage ni aimantation.
   - Le rendu n'écrit que transform et opacity (et le prix qui compte), sans lecture de mise en page.
   Vraies cartes du site (photos redressées) sur des plans fins en CSS 3D. Prototype local Weskale Studio. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.addEventListener) reduce.addEventListener('change', function () { location.reload(); });
  if (!root.classList.contains('is-motion')) return;

  var section = document.querySelector('[data-cards]');
  if (!section || !window.gsap || !window.ScrollTrigger) { root.classList.remove('is-motion'); return; }
  window.__aceCards = true;
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  var $ = function (sel) { return [].slice.call(section.querySelectorAll(sel)); };
  var pin = section.querySelector('.cards-pin');
  var cards = $('.card');
  var lights = cards.map(function (c) {
    var f = c.querySelector('.front');
    return { shade: f.querySelector('.shade'), sheen: f.querySelector('.sheen'), sheenI: f.querySelector('.sheen i'),
      sweep: f.querySelector('.sweep'), sweepI: f.querySelector('.sweep i'), edges: [].slice.call(c.querySelectorAll('.edge')) };
  });
  var washes = $('.wash');
  var ghosts = $('[data-ghost]');
  var fanWrap = section.querySelector('.fan-cta');
  var fanItems = $('.fan-item');
  var fanLinks = fanItems.map(function (f) { return f.querySelector('a'); }); // final sans boutons : l'offre suit dans ACCESS
  var railSteps = $('.rail-step');
  var railBar = section.querySelector('.rail-bar i');
  var panels = $('.panel').map(function (el) {
    var price = el.querySelector('.price .mask-in');
    var txt = price ? price.textContent : '';
    return {
      el: el, inner: el.querySelector('.panel-inner'), ov: 0, on: false,
      lines: [].slice.call(el.querySelectorAll('[data-line]')).map(function (l) {
        return { el: l, mask: l.getAttribute('data-line') === 'mask' ? l.querySelector('.mask-in') : null };
      }),
      price: price, priceText: txt, priceValue: parseInt(txt.replace(/[^\d]/g, ''), 10) || 0, priceShown: txt
    };
  });

  /* ---------- outils ---------- */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function outCubic(v) { return 1 - Math.pow(1 - v, 3); }
  function outQuart(v) { return 1 - Math.pow(1 - v, 4); }
  function inOutSine(v) { return -(Math.cos(Math.PI * v) - 1) / 2; }
  function ramp(v, a, b) { return clamp01((v - a) / (b - a)); }
  function r2(v) { return Math.round(v * 100) / 100; }
  var cache = new WeakMap();
  function setStyle(el, prop, val) {
    var c = cache.get(el);
    if (!c) { c = {}; cache.set(el, c); }
    if (c[prop] === val) return;
    c[prop] = val;
    if (prop.charAt(0) === '-') el.style.setProperty(prop, val); else el.style[prop] = val;
  }

  /* ---------- mise en page : lue seulement au chargement et au redimensionnement ---------- */
  var L = {};
  var P = 1500;
  function layout() {
    var vw = window.innerWidth;
    var vh = pin.clientHeight || window.innerHeight;
    var header = parseFloat(getComputedStyle(root).getPropertyValue('--header')) || 64;
    var mobile = vw <= 860;
    L.vw = vw; L.vh = vh; L.mobile = mobile;
    if (!mobile) {
      P = 1500;
      var cw = Math.min(Math.max(vw * 0.34, 300), 560, (vh - 230) * 1.586);
      L.cw = cw; L.ch = cw / 1.586;
      L.ax = -vw * 0.215; L.ay = 8;
      var fanW = Math.min(vw * 0.26, 380, cw);
      L.fs = fanW / cw; L.fsp = fanW * 1.14; L.fy = -vh * 0.02;
      L.fanTop = vh / 2 + L.fy + (fanW / 1.586) / 2 + 44;
    } else {
      P = 1100;
      var cwm = Math.min(vw - 72, 380, vh * 0.3 * 1.586);
      var chm = cwm / 1.586;
      L.cw = cwm; L.ch = chm;
      var top = header + 26;
      L.ax = 0; L.ay = top + chm / 2 - vh / 2;
      pin.style.setProperty('--panel-top', Math.round(top + chm + 8) + 'px');
      var fanWm = Math.min(vw * 0.5, 240);
      var fanHm = fanWm / 1.586;
      L.fs = fanWm / cwm; L.fsp = fanWm * 0.5; L.fy = header / 2 + 0 * fanHm;
      L.fanTop = header + 40 + fanHm + 46;
    }
    pin.style.setProperty('--cw-live', Math.round(L.cw) + 'px');
    pin.style.setProperty('--fan-sp', Math.round(L.fsp) + 'px');
    pin.style.setProperty('--fan-top', Math.round(L.fanTop) + 'px');
    panels.forEach(function (p) {
      if (p.price) { var box = p.price.parentNode; box.style.height = ''; box.style.height = box.offsetHeight + 'px'; }
      p.inner.style.transform = 'none';
      p.el.classList.remove('is-tall');
      var pad = parseFloat(getComputedStyle(p.el).paddingTop) || 0;
      var ov = p.inner.offsetHeight + pad - p.el.clientHeight;
      p.el.classList.toggle('is-tall', ov > 0);
      p.ov = ov > 0 ? ov + 8 : 0;
      cache.delete(p.inner);
    });
    L.ghostW = ghosts.map(function (g) { return g.offsetWidth; });
    L.anyTall = panels.some(function (p) { return p.ov > 0; });
  }

  /* ---------- chorégraphie : de droite à gauche ---------- */
  var FAN0 = 3.2, FAN_STEP = 0.13, FAN_DUR = 0.6, BREAK = 0.84;
  function timeOf(p) { return p < BREAK ? -0.12 + p / BREAK * 3.12 : 3.0 + (p - BREAK) / (1 - BREAK) * 1.32; }
  function fanTarget(i) {
    var off = i - 1;
    if (L.mobile) return { x: off * L.fsp, y: L.fy + Math.abs(off) * 10, z: 0, rx: 8, ry: -off * 8, rz: off * 9, s: L.fs };
    return { x: off * L.fsp, y: L.fy + Math.abs(off) * 14, z: 0, rx: 6, ry: -off * 16, rz: off * 3, s: L.fs };
  }
  function cardState(i, t) {
    var u = t - i;
    var st = { vis: false, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, shade: 1, sweep: -1, shadow: 0, f: 0 };
    var xR = L.vw / 2 + L.cw * 0.75;
    var xL = -L.vw / 2 - L.cw * 0.95;
    var fStart = FAN0 + i * FAN_STEP;
    if (t >= fStart) { // final : retour par la droite, se range côte à côte
      var f = outCubic(ramp(t, fStart, fStart + FAN_DUR));
      var g = fanTarget(i);
      st.vis = true; st.f = f;
      st.x = lerp(xR, g.x, f); st.y = lerp(g.y + 30, g.y, f); st.z = lerp(-220, 0, f);
      st.rx = g.rx; st.ry = lerp(-50, g.ry, outQuart(ramp(t, fStart, fStart + FAN_DUR))); st.rz = lerp(6, g.rz, f);
      st.s = g.s; st.shade = 0.55 * (1 - f); st.shadow = 0.85 * f;
      var fs = (t - fStart - 0.32) / 0.36;
      if (fs > 0 && fs < 1) st.sweep = inOutSine(fs);
      return st;
    }
    if (u < -0.12) return st;
    var xo = i < 2 ? (u - 0.88) / 0.36 : (u - 0.95) / 0.3;
    if (xo >= 1) return st;
    var ex = clamp01(xo); ex = ex * ex * ex;
    st.vis = true;
    var e = outCubic(ramp(u, -0.12, 0.32));
    st.x = lerp(xR, L.ax, e);
    st.y = L.ay + (1 - e) * 36;
    st.z = -(1 - e) * 260;
    st.ry = -58 * (1 - outQuart(ramp(u, -0.1, 0.36)));
    st.rx = 6 * (1 - e);
    st.rz = 5 * (1 - e);
    st.shade = 0.85 * (1 - outCubic(ramp(u, -0.12, 0.22)));
    var live = inOutSine(ramp(u, 0.3, 0.9));
    st.ry += 8 * live; st.rx += 3 * live;
    var sw = (u - 0.18) / 0.36;
    if (sw > 0 && sw < 1) st.sweep = inOutSine(sw);
    st.shadow = e;
    if (ex > 0) {
      st.x = lerp(st.x, xL, ex); st.ry = lerp(st.ry, 55, ex); st.z = lerp(st.z, -260, ex);
      st.rz = lerp(st.rz, -5, ex); st.shade = Math.max(st.shade, 0.6 * ex); st.shadow *= 1 - ex;
    }
    return st;
  }
  function fmtPrice(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' AED'; }

  /* ---------- pointeur et survol (ordinateur) ---------- */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var ptr = { tx: 0, ty: 0, x: 0, y: 0 };
  if (fine) {
    window.addEventListener('pointermove', function (ev) {
      ptr.tx = ev.clientX / window.innerWidth * 2 - 1;
      ptr.ty = ev.clientY / window.innerHeight * 2 - 1;
    }, { passive: true });
  }
  var hov = [0, 0, 0], hovT = [0, 0, 0], hovStart = [-1e9, -1e9, -1e9];
  cards.forEach(function (c, i) {
    function on() { hovT[i] = 1; hovStart[i] = performance.now(); animUntil = hovStart[i] + 1150; }
    function off() { hovT[i] = 0; }
    c.addEventListener('pointerenter', on); c.addEventListener('pointerleave', off);
    c.addEventListener('focus', on); c.addEventListener('blur', off);
  });

  /* ---------- rendu (transform et opacity uniquement) ---------- */
  var prog = { p: 0 };
  var animUntil = 0, lastP = -1, dirty = true;
  function render() {
    var t = timeOf(prog.p);
    var now = performance.now();
    for (var i = 0; i < 3; i++) {
      var st = cardState(i, t);
      var c = cards[i];
      setStyle(c, 'visibility', st.vis ? 'visible' : 'hidden');
      if (c.classList.contains('is-live') !== st.vis) c.classList.toggle('is-live', st.vis); // will-change limité aux cartes visibles
      if (!st.vis) continue;
      var h = st.f > 0.95 && fine ? hov[i] : 0;
      var active = st.f > 0.5 ? 1 : Math.max(0, 1 - Math.abs(t - i - 0.55) * 1.6);
      var w = (0.45 + 0.55 * active) * (fine ? 1 : 0);
      var rx = st.rx - ptr.y * 6 * w, ry = st.ry + ptr.x * 9 * w;
      var x = st.x, y = st.y - 14 * h, z = st.z + 80 * h, s = st.s * (1 + 0.03 * h);
      setStyle(c, 'transform', 'translate3d(' + r2(x) + 'px,' + r2(y) + 'px,' + r2(z) + 'px) rotateX(' + r2(rx) +
        'deg) rotateY(' + r2(ry) + 'deg) rotateZ(' + r2(st.rz) + 'deg) scale(' + (Math.round(s * 1000) / 1000) + ')');
      var lt = lights[i], shade = r2(st.shade);
      setStyle(lt.shade, 'opacity', String(shade));
      for (var e = 0; e < lt.edges.length; e++) setStyle(lt.edges[e], 'opacity', String(r2(1 - shade)));
      var rad = ry * Math.PI / 180;
      setStyle(lt.sheenI, 'transform', 'translate3d(' + r2(Math.sin(rad) * 38 + ptr.x * 10) + '%,0,0)');
      setStyle(lt.sheen, 'opacity', String(r2(0.3 + 0.4 * Math.abs(Math.sin(rad)) + 0.1 * Math.abs(ptr.x))));
      var sweep = st.sweep, hs = (now - hovStart[i]) / 1100;
      if (st.f > 0.95 && hs > 0 && hs < 1) { sweep = inOutSine(hs); animUntil = Math.max(animUntil, now + 50); }
      if (sweep >= 0) {
        setStyle(lt.sweepI, 'transform', 'translate3d(' + r2(-130 + sweep * 370) + '%,0,0) skewX(-14deg)');
        setStyle(lt.sweep, 'opacity', String(r2(Math.sin(sweep * Math.PI) * 0.95)));
      } else setStyle(lt.sweep, 'opacity', '0');
      setStyle(c, 'zIndex', h > 0.05 ? '2' : '');
    }

    // textes : entrent par la droite, sortent par la gauche ; le prix compte jusqu'à sa valeur
    for (var j = 0; j < 3; j++) {
      var p = panels[j], u = t - j;
      var exitA = j < 2 ? 0.84 : 0.9, exitB = j < 2 ? 0.94 : 1.0;
      var on = u > 0.24 && u < exitB;
      if (on !== p.on) { p.on = on; p.el.classList.toggle('is-on', on); }
      if (u < 0.2 && p.r0) { p.r0 = p.c0 = 0; if (p.price) { p.priceShown = fmtPrice(0); p.price.textContent = p.priceShown; } }
      if (!on && (u < 0.2 || u > exitB + 0.05)) continue;
      var n = p.lines.length, stag = Math.min(0.05, 0.3 / n);
      var q = ramp(u, exitA, exitB); q = q * q;
      // l'entrée des lignes se joue en temps (0,75 s, décalée), pour que le texte soit complet dès que le défilement s'arrête
      if (on && !p.r0) { p.r0 = now; animUntil = Math.max(animUntil, now + 1200); }
      var rt = p.r0 ? now - p.r0 : -1;
      for (var m = 0; m < n; m++) {
        var ln = p.lines[m];
        var lp = u < 0.24 || rt < 0 ? 0 : outCubic(clamp01((rt - m * 1000 * stag) / 600));
        var qm = clamp01(q * 1.25 - m * 0.02);
        if (ln.mask) {
          setStyle(ln.mask, 'transform', 'translate3d(' + r2((1 - lp) * 105) + '%,0,0)');
          setStyle(ln.el, 'opacity', String(r2(1 - qm)));
          setStyle(ln.el, 'transform', 'translate3d(' + r2(-qm * 70) + 'px,0,0)');
        } else {
          setStyle(ln.el, 'opacity', String(r2(lp * (1 - qm))));
          setStyle(ln.el, 'transform', 'translate3d(' + r2((1 - lp) * 60 - qm * 70) + 'px,0,0)');
        }
      }
      if (p.price) { // le décompte part quand le texte arrive et finit en 0,9 s, même si le défilement s'arrête
        if (!p.c0 && u > 0.24) { p.c0 = now; animUntil = Math.max(animUntil, now + 800); }
        var cp = p.c0 ? outCubic(clamp01((now - p.c0) / 700)) : 0;
        if (u > 1) cp = 1;
        var txt = cp >= 1 ? p.priceText : fmtPrice(Math.round(p.priceValue * cp / 50) * 50);
        if (txt !== p.priceShown) { p.priceShown = txt; p.price.textContent = txt; }
      }
      if (p.ov > 0) setStyle(p.inner, 'transform', 'translate3d(0,' + r2(-p.ov * inOutSine(ramp(u, 0.5, 0.8))) + 'px,0)');
    }

    // lavis de couleur : noir et or, graphite et argent, brun chaud et or (fondu continu)
    var a1 = ramp(t, 0.85, 1.15), a2 = ramp(t, 1.85, 2.15);
    setStyle(washes[0], 'opacity', String(r2(1 - a1)));
    setStyle(washes[1], 'opacity', String(r2(a1 - a2)));
    setStyle(washes[2], 'opacity', String(r2(a2)));

    // grand nom du tier qui traverse l'écran de droite à gauche
    for (var gI = 0; gI < 3; gI++) {
      var gu = t - gI;
      var go = ramp(gu, -0.12, 0.05) * (1 - ramp(gu, 0.95, 1.12));
      setStyle(ghosts[gI], 'opacity', String(r2(go)));
      if (go > 0) {
        var gx = lerp(L.vw, -L.ghostW[gI], ramp(gu, -0.12, 1.12));
        setStyle(ghosts[gI], 'transform', 'translate3d(' + Math.round(gx) + 'px,-50%,0)');
      }
    }

    // boutons du final (s'il y en a)
    var anyOn = false;
    for (var fI = 0; fI < fanItems.length; fI++) {
      var a = outCubic(ramp(t, FAN0 + fI * FAN_STEP + FAN_DUR * 0.8, FAN0 + fI * FAN_STEP + FAN_DUR * 0.8 + 0.22));
      setStyle(fanItems[fI], 'opacity', String(r2(a)));
      setStyle(fanItems[fI], 'transform', 'translate3d(' + r2((1 - a) * 40) + 'px,0,0)');
      var isOn = a > 0.9;
      anyOn = anyOn || isOn;
      if (fanItems[fI].classList.contains('is-on') !== isOn) {
        fanItems[fI].classList.toggle('is-on', isOn);
        fanLinks[fI].tabIndex = isOn ? 0 : -1;
      }
    }
    if (fanWrap && fanWrap.getAttribute('aria-hidden') !== String(!anyOn)) fanWrap.setAttribute('aria-hidden', String(!anyOn));
    var step = t < 0.95 ? 0 : t < 1.95 ? 1 : 2, allOn = t >= FAN0;
    railSteps.forEach(function (r, k) { var o = allOn || k === step; if (r.classList.contains('is-on') !== o) r.classList.toggle('is-on', o); });
    setStyle(railBar, 'transform', 'scaleX(' + (Math.round(prog.p * 1000) / 1000) + ')');
  }

  /* ---------- faces décodées avant l'animation ---------- */
  cards.forEach(function (c) {
    var m = /url\(["']?([^"')]+)/.exec(getComputedStyle(c.querySelector('.front .tex')).backgroundImage || '');
    if (!m) return;
    var im = new Image(); im.decoding = 'async'; im.src = m[1];
    if (im.decode) im.decode().catch(function () {});
  });

  /* ---------- branchement GSAP ---------- */
  layout();
  var visible = false;
  var tween = gsap.to(prog, {
    p: 1, ease: 'none',
    scrollTrigger: {
      trigger: section, start: 'top top', end: 'bottom bottom', scrub: true, // 1:1 avec le défilement, sans lissage ni aimantation
      invalidateOnRefresh: true
    }
  });
  // la boucle d'images n'existe que lorsque la section est à l'écran : hors écran, rien ne tourne
  ScrollTrigger.create({
    trigger: section, start: 'top bottom', end: 'bottom top',
    onToggle: function (self) {
      visible = self.isActive;
      if (visible) { dirty = true; render(); gsap.ticker.add(tick); } else gsap.ticker.remove(tick);
    }
  });
  function tick(time, dt) {
    if (!visible) return;
    var moving = false;
    if (fine) {
      var k = 1 - Math.exp(-5 * Math.min(dt, 50) / 1000), kh = 1 - Math.exp(-9 * Math.min(dt, 50) / 1000);
      if (Math.abs(ptr.tx - ptr.x) > 0.002 || Math.abs(ptr.ty - ptr.y) > 0.002) { ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; moving = true; }
      for (var i = 0; i < 3; i++) if (Math.abs(hovT[i] - hov[i]) > 0.002) { hov[i] += (hovT[i] - hov[i]) * kh; moving = true; }
    }
    // dessine seulement si le défilement, le pointeur ou une entrée en cours ont changé quelque chose
    if (dirty || moving || prog.p !== lastP || performance.now() < animUntil) { lastP = prog.p; dirty = false; render(); }
  }
  ScrollTrigger.addEventListener('refreshInit', function () { cache = new WeakMap(); });
  ScrollTrigger.addEventListener('refresh', function () { layout(); dirty = true; render(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  window.__aceCardsTween = tween;
  render();
})();
