/* Gioielli Casablanca, maquette : vues, langue FR/EN, sélection, commande sur WhatsApp (numéro WhatsApp de la maison à renseigner dans WA). */
(function () {
  'use strict';

  var IG = 'https://www.instagram.com/gioielli.casablanca/';
  var WA = ''; /* numéro WhatsApp de Gioielli, format international sans + (ex. 2126XXXXXXXX). Vide : WhatsApp s'ouvre avec le message prêt et laisse choisir le contact. */
  function waUrl(msg) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg || t('msg.generic')); }

  /* Données nettoyées : une pièce sans id ou sans photo est écartée, jamais d'erreur bloquante. */
  var DATA = (Array.isArray(window.JJ_PRODUCTS) ? window.JJ_PRODUCTS : []).filter(function (p) {
    return p && p.id && Array.isArray(p.images) && p.images.length;
  });
  var CATS = (Array.isArray(window.JJ_CATEGORIES) ? window.JJ_CATEGORIES : []).filter(function (c) {
    return c && c.id && DATA.some(function (p) { return p.cat === c.id; });
  });

  var T = {
    en: {
      'a11y.skip': 'Skip to content', 'nav.menu': 'Menu', 'nav.shop': 'Jewellery', 'nav.house': 'The House', 'nav.all': 'All jewellery',
      'cta.order': 'Order on WhatsApp', 'cta.discover': 'Discover', 'cta.explore': 'Explore', 'cta.all': 'View all jewellery', 'cta.add': 'Add to my selection', 'cta.added': 'In my selection',
      'price.request': 'Price on request',
      'hero.eyebrow': 'Gioielli Casablanca',
      'intro.eyebrow': 'Gioielli · Casablanca', 'intro.t1': 'The art of', 'intro.t2': 'designer jewellery',
      'trust.1': 'Boutique in the Triangle d’Or, Casablanca', 'trust.2': 'Also in Marrakech and Rabat', 'trust.3': '7,268 followers on Instagram',
      'sel.eyebrow': 'The jewellery', 'sel.t': 'Selected pieces', 'sel.p': 'Pieces presented by Gioielli on its Instagram.',
      'cats.eyebrow': 'Collections', 'cats.t': 'Choose by universe',
      'craft.eyebrow': 'Savoir-faire', 'craft.t1': 'Beads, links', 'craft.t2': 'and ribs',
      'craft.p1': 'Tight beaded mesh, polished beads, rows of grains: each bracelet plays with light in its own way.',
      'craft.p2': 'Worn alone or stacked, they compose a wrist that changes with every gesture.',
      'craft.cta': 'See the bracelets',
      'excep.eyebrow': 'In the details', 'excep.t1': 'Piercings', 'excep.t2': 'of exception',
      'excep.p': 'Helix, tragus, conch, lobe: the house composes the ear point by point.', 'excep.cite': 'Gioielli Casablanca, on Instagram', 'excep.cta': 'See the post on Instagram',
      'story.eyebrow': 'The House', 'story.t1': 'Gioielli,', 'story.t2': 'the art of designer jewellery',
      'story.p1': 'Gioielli Casablanca presents itself as the art of designer jewellery. Its boutique is located at 10, rue Ain Aouda, in the Triangle d’Or of Casablanca.',
      'story.p2': 'Its Instagram also lists two addresses outside Casablanca: Marrakech and Rabat.',
      'story.cta': 'Find the boutique',
      'order.eyebrow': 'Ordering', 'order.t1': 'Order in', 'order.t2': 'three steps', 'order.s1': 'Choose your piece on this site.', 'order.s2': 'Tap “Order on WhatsApp”: the message with the name of the piece is ready.', 'order.s3': 'The house replies with the price and availability. Or visit the boutique in the Triangle d’Or.',
      'house.eyebrow': 'The House', 'house.t1': 'Gioielli', 'house.t2': 'in Casablanca',
      'house.p': 'Every piece is ordered directly with the house, on WhatsApp or at the boutique. Send the name of the piece: the house tells you its price and availability.',
      'house.addr': 'Boutique', 'house.also': 'Also', 'house.orders': 'Orders and contact',
      'insta.eyebrow': 'Follow the house', 'ft.tag': 'The art of designer jewellery.', 'ft.demo': 'Mock-up designed by Weskale Studio · Not the live site',
      'shop.all': 'All jewellery', 'shop.count1': '1 piece', 'shop.count': '{n} pieces', 'all': 'All',
      'pdp.home': 'Home', 'pdp.desc': 'Description', 'pdp.how': 'How to order', 'pdp.house': 'The house',
      'pdp.howp': 'Tap “Order on WhatsApp”: a message with the name of this piece is ready, you only have to send it. The house then tells you the price and availability.',
      'pdp.visit': 'Or visit the boutique: 10, rue Ain Aouda, Triangle d’Or, Casablanca.', 'pdp.orig': 'Caption on Instagram', 'pdp.nocap': 'This Instagram post has no caption: ask the house for the details of the piece.',
      'pdp.src': 'See this piece on Instagram', 'pdp.housep': 'Gioielli Casablanca, 10, rue Ain Aouda, Triangle d’Or, Casablanca. Also in Marrakech and Rabat.',
      'pdp.also': 'You may also like',
      'bag.title': 'Your selection', 'bag.empty': 'Your selection is empty. Add the pieces you like, then send them to the house in one message.',
      'bag.note': 'No payment on the site. Send your selection on WhatsApp: the house confirms price and availability.',
      'bag.send': 'Send my selection on WhatsApp', 'bag.remove': 'Remove', 'bag.added': 'Added to your selection',
      'copied': 'Copied',
      'notfound': 'This piece is not available on the site.',
      'msg.piece': 'Hello Gioielli, I am interested in this piece: {name}. {link} Could you tell me the price and availability?',
      'msg.generic': 'Hello Gioielli, I would like some information about your jewellery.', 'msg.bag': 'Hello Gioielli, I am interested in these pieces:', 'msg.bagend': 'Could you tell me the prices and availability?'
    },
    fr: {
      'a11y.skip': 'Aller au contenu', 'nav.menu': 'Menu', 'nav.shop': 'Bijoux', 'nav.house': 'La Maison', 'nav.all': 'Tous les bijoux',
      'cta.order': 'Commander sur WhatsApp', 'cta.discover': 'Découvrir', 'cta.explore': 'Explorer', 'cta.all': 'Voir tous les bijoux', 'cta.add': 'Ajouter à ma sélection', 'cta.added': 'Dans ma sélection',
      'price.request': 'Prix sur demande',
      'hero.eyebrow': 'Gioielli Casablanca',
      'intro.eyebrow': 'Gioielli · Casablanca', 'intro.t1': 'L’art de la bijouterie', 'intro.t2': 'de créateurs',
      'trust.1': 'Boutique au Triangle d’Or, Casablanca', 'trust.2': 'Aussi à Marrakech et à Rabat', 'trust.3': '7 268 abonnés sur Instagram',
      'sel.eyebrow': 'Les bijoux', 'sel.t': 'Pièces choisies', 'sel.p': 'Des pièces présentées par Gioielli sur son Instagram.',
      'cats.eyebrow': 'Collections', 'cats.t': 'Choisir par univers',
      'craft.eyebrow': 'Savoir-faire', 'craft.t1': 'Perles, mailles', 'craft.t2': 'et nervures',
      'craft.p1': 'Maille perlée serrée, boules polies, rangs de grains : chaque bracelet accroche la lumière à sa manière.',
      'craft.p2': 'Portés seuls ou empilés, ils composent un poignet qui change à chaque geste.',
      'craft.cta': 'Voir les bracelets',
      'excep.eyebrow': 'Dans les détails', 'excep.t1': 'Des piercings', 'excep.t2': 'd’exception',
      'excep.p': 'Hélix, tragus, conque, lobe : la maison compose l’oreille point par point.', 'excep.cite': 'Gioielli Casablanca, sur Instagram', 'excep.cta': 'Voir le post sur Instagram',
      'story.eyebrow': 'La Maison', 'story.t1': 'Gioielli,', 'story.t2': 'l’art de la bijouterie de créateurs',
      'story.p1': 'Gioielli Casablanca se présente comme l’art de la bijouterie de créateurs. Sa boutique se trouve au 10, rue Ain Aouda, dans le Triangle d’Or de Casablanca.',
      'story.p2': 'Son Instagram indique aussi deux adresses hors de Casablanca : Marrakech et Rabat.',
      'story.cta': 'Trouver la boutique',
      'order.eyebrow': 'Commander', 'order.t1': 'Commander en', 'order.t2': 'trois étapes', 'order.s1': 'Choisissez votre pièce sur ce site.', 'order.s2': 'Touchez « Commander sur WhatsApp » : le message avec le nom de la pièce est prêt.', 'order.s3': 'La maison vous répond avec le prix et la disponibilité. Ou passez à la boutique du Triangle d’Or.',
      'house.eyebrow': 'La Maison', 'house.t1': 'Gioielli', 'house.t2': 'à Casablanca',
      'house.p': 'Chaque pièce se commande directement auprès de la maison, sur WhatsApp ou à la boutique. Envoyez le nom de la pièce : la maison vous indique son prix et sa disponibilité.',
      'house.addr': 'Boutique', 'house.also': 'Aussi', 'house.orders': 'Commandes et contact',
      'duo.a.t': 'Colliers', 'duo.a.p': 'Ras-du-cou sertis, colliers rigides nervurés, chaînes torsadées et multirangs.', 'duo.b.t': 'Bracelets et joncs', 'duo.b.p': 'Manchettes nervurées, joncs en maille perlée et fermoirs travaillés, à porter seuls ou empilés.', 'band.t': 'La maison', 'band.sub': '10, rue Ain Aouda, Triangle d’Or, Casablanca', 'band.cta': 'Nous rendre visite', 'insta.eyebrow': 'Suivez la maison', 'ft.tag': 'L’art de la bijouterie de créateurs.', 'ft.demo': 'Maquette conçue par Weskale Studio · Ce n’est pas le site en ligne',
      'shop.all': 'Tous les bijoux', 'shop.count1': '1 pièce', 'shop.count': '{n} pièces', 'all': 'Tout',
      'pdp.home': 'Accueil', 'pdp.desc': 'Description', 'pdp.how': 'Comment commander', 'pdp.house': 'La maison',
      'pdp.howp': 'Touchez « Commander sur WhatsApp » : un message avec le nom de cette pièce est prêt, il suffit de l’envoyer. La maison vous indique ensuite le prix et la disponibilité.',
      'pdp.visit': 'Ou passez à la boutique : 10, rue Ain Aouda, Triangle d’Or, Casablanca.', 'pdp.orig': 'Légende sur Instagram', 'pdp.nocap': 'Ce post Instagram n’a pas de légende : demandez à la maison le détail de la pièce.',
      'pdp.src': 'Voir cette pièce sur Instagram', 'pdp.housep': 'Gioielli Casablanca, 10, rue Ain Aouda, Triangle d’Or, Casablanca. Aussi à Marrakech et à Rabat.',
      'pdp.also': 'Vous aimerez aussi',
      'bag.title': 'Votre sélection', 'bag.empty': 'Votre sélection est vide. Ajoutez les pièces qui vous plaisent, puis envoyez-les à la maison en un seul message.',
      'bag.note': 'Aucun paiement sur le site. Envoyez votre sélection sur WhatsApp : la maison vous confirme prix et disponibilité.',
      'bag.send': 'Envoyer ma sélection sur WhatsApp', 'bag.remove': 'Retirer', 'bag.added': 'Ajouté à votre sélection',
      'copied': 'Copié',
      'notfound': 'Cette pièce n’est pas disponible sur le site.',
      'msg.piece': 'Bonjour Gioielli, je suis intéressé(e) par cette pièce : {name}. {link} Pouvez-vous m’indiquer le prix et la disponibilité ?',
      'msg.generic': 'Bonjour Gioielli, je souhaite des informations sur vos bijoux.', 'msg.bag': 'Bonjour Gioielli, je suis intéressé(e) par ces pièces :', 'msg.bagend': 'Pouvez-vous m’indiquer les prix et la disponibilité ?'
    }
  };

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var lang = store.get('gi_lang_v1', 'fr');
  if (!T[lang]) lang = 'fr';
  var bag = store.get('gi-bag', []);
  if (!Array.isArray(bag)) bag = [];

  function t(k, vars) {
    var s = (T[lang] && T[lang][k]) || T.fr[k] || '';
    if (vars) Object.keys(vars).forEach(function (v) { s = s.split('{' + v + '}').join(vars[v]); });
    return s;
  }
  function L(o) { return o ? (o[lang] || o.fr || o.en || '') : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function byId(id) { for (var i = 0; i < DATA.length; i++) if (DATA[i].id === id) return DATA[i]; return null; }
  function cat(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }
  function inCat(id) { return DATA.filter(function (p) { return p.cat === id; }); }
  function priceOf(p) { return p && p.price ? esc(p.price) : t('price.request'); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function pieceMsg(p) { return p ? t('msg.piece', { name: L(p.name), link: p.post || '' }).replace(/\s+/g, ' ') : ''; }
  function bagMsg() {
    var items = bag.map(byId).filter(Boolean);
    return t('msg.bag') + '\n' + items.map(function (p) { return '• ' + L(p.name) + (p.post ? ' (' + p.post + ')' : ''); }).join('\n') + '\n' + t('msg.bagend');
  }
  var ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><use href="#i-wa"/></svg>';
  function orderBtn(p, cls) {
    return '<a class="btn btn-dark js-order' + (cls ? ' ' + cls : '') + '" href="' + waUrl(p ? pieceMsg(p) : '') + '" target="_blank" rel="noopener"' + (p ? ' data-id="' + esc(p.id) + '"' : '') + '>' + ICO + t('cta.order') + '</a>';
  }
  function copy(txt) {
    if (!txt) return;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { toast(t('copied')); }, function () {}); } } catch (e) {}
  }

  function img(p, i, o) {
    o = o || {};
    var src = p && p.images && (p.images[i || 0] || p.images[0]);
    if (!src) return '';
    return '<img src="' + esc(src) + '" alt="' + esc(o.alt != null ? o.alt : L(p.name)) + '"' + (o.cls ? ' class="' + o.cls + '"' : '') +
      (o.eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"') +
      (o.pos || p.pos ? ' style="object-position:' + esc(o.pos || p.pos) + '"' : '') + '>';
  }

  function card(p) {
    return '<a class="card reveal" href="#/piece/' + esc(p.id) + '">' +
      '<div class="card-media">' + img(p, 0) + (p.images[1] ? img(p, 1, { cls: 'alt', alt: '' }) : '') + '</div>' +
      '<div class="card-body"><h3>' + esc(L(p.name)) + '</h3><span class="price">' + priceOf(p) + '</span></div></a>';
  }

  /* Vues */
  function viewHome() {
    if (!DATA.length) return '<p class="empty">' + t('notfound') + '</p>';
    var heroes = DATA.filter(function (p) { return p.hero; });
    if (!heroes.length) heroes = DATA.slice(0, 2);
    var hp = heroes[0], hparts = (L(hp.heroTitle) || L(hp.name)).split('|');
    var wideHero = '<a class="hero-wide" href="#/piece/' + esc(hp.id) + '"><img src="assets/ig/heros-joncs-portes.jpg?v=1" srcset="assets/ig/heros-joncs-portes-1200.jpg?v=1 1200w, assets/ig/heros-joncs-portes.jpg?v=1 2200w" sizes="100vw" alt="' + esc(L(hp.name)) + ', portés" fetchpriority="high">' +
      '<div class="over"><h1>' + esc(hparts[0]) + (hparts[1] ? ' ' + esc(hparts[1]) : '') + '</h1><span class="sub">Gioielli Casablanca</span><span class="link">' + t('cta.discover') + '</span></div></a>';
    var duo = '<section class="duo">' +
      '<a class="duo-t reveal" href="#/shop/colliers"><div class="ph"><img src="assets/ig/ras-du-cou-porte.jpg" alt="Ras-du-cou Gioielli portés" loading="lazy" decoding="async"></div><h2>' + t('duo.a.t') + '</h2><p>' + t('duo.a.p') + '</p><span class="link">' + t('cta.discover') + '</span></a>' +
      '<a class="duo-t reveal" href="#/shop/joncs"><div class="ph"><img src="assets/ig/manchettes-portees.jpg?v=1" alt="Manchettes nervurées Gioielli portées" loading="lazy" decoding="async"></div><h2>' + t('duo.b.t') + '</h2><p>' + t('duo.b.p') + '</p><span class="link">' + t('cta.discover') + '</span></a></section>';
    var band = '<a class="band" href="#maison"><img src="assets/ig/collier-bague-portes.jpg" alt="Collier et bague Gioielli portés" loading="lazy" decoding="async"><div class="over low"><h2>' + t('band.t') + '</h2><span class="sub">' + t('band.sub') + '</span><span class="link">' + t('band.cta') + '</span></div></a>';
    var hero = heroes.slice(0, 2).map(function (p, i) {
      var parts = (L(p.heroTitle) || L(p.name)).split('|');
      var H = i === 0 ? 'h1' : 'h2';
      return '<a class="hero-tile" href="#/piece/' + esc(p.id) + '">' + img(p, p.heroImg || 0, { eager: i === 0, pos: p.heroPos }) +
        '<div class="hero-cap"><p class="eyebrow">' + t('hero.eyebrow') + '</p><' + H + '>' + esc(parts[0]) + (parts[1] ? '<em>' + esc(parts[1]) + '</em>' : '') + '</' + H + '>' +
        '<span class="link">' + t('cta.discover') + '</span></div>' + (i === 0 ? '<span class="scroll-cue" aria-hidden="true"></span>' : '') + '</a>';
    }).join('');

    var cats = CATS.slice(0, 3).map(function (c) {
      var p = byId(c.cover);
      if (!p || p.cat !== c.id) p = inCat(c.id)[0];
      var cimg = c.coverSrc ? '<img src="' + esc(c.coverSrc) + '" alt="' + esc(L(c.name)) + '" loading="lazy" decoding="async"' + (c.coverPos ? ' style="object-position:' + esc(c.coverPos) + '"' : '') + '>' : img(p, c.coverImg || 0, { alt: L(c.name), pos: c.coverPos });
      return '<a class="cat reveal" href="#/shop/' + esc(c.id) + '">' + cimg +
        '<div class="cat-cap"><h3>' + esc(L(c.name)) + '</h3><span class="link">' + t('cta.explore') + '</span></div></a>';
    }).join('');

    var best = DATA.filter(function (p) { return p.best; });
    if (best.length < 4) best = DATA.slice(0, 8);
    /* Peu de pièces : on n'affiche pas deux fois les mêmes photos (catégories et grille seulement s'il y a de quoi). */
    var showCats = DATA.length > 2 && CATS.length > 1;
    var showGrid = DATA.length >= 4;

    var steps = '<section class="steps"><p class="eyebrow reveal">' + t('order.eyebrow') + '</p>' +
      '<h2 class="reveal">' + t('order.t1') + '<em>' + t('order.t2') + '</em></h2>' +
      '<ol class="steps-list reveal"><li><span>01</span>' + t('order.s1') + '</li><li><span>02</span>' + t('order.s2') + '</li><li><span>03</span>' + t('order.s3') + '</li></ol>' +
      orderBtn(null) + '</section>';

    /* Récit en photo pleine : src = photo du post, href = lien, caption = légende citée mot pour mot (facultative). */
    function story(o) {
      var k = o.k, ext = /^https?:/.test(o.href);
      return '<section class="story' + (o.rev ? ' rev' : '') + '"' + (o.anchor ? ' id="' + o.anchor + '"' : '') + '><div class="story-media reveal"><img src="' + esc(o.src) + '" alt="' + esc(o.alt || '') + '" loading="lazy" decoding="async"></div>' +
        '<div class="story-txt"><p class="eyebrow reveal">' + t(k + '.eyebrow') + '</p><h2 class="reveal">' + t(k + '.t1') + '<em>' + t(k + '.t2') + '</em></h2>' +
        (o.caption ? '<blockquote class="reveal">« ' + esc(o.caption) + ' »<cite>' + t(k + '.cite') + '</cite></blockquote><p class="reveal">' + t(k + '.p') + '</p>'
                   : '<p class="reveal">' + t(k + '.p1') + '</p><p class="reveal">' + t(k + '.p2') + '</p>') +
        '<a class="link reveal" href="' + esc(o.href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + t(k + '.cta') + '</a></div></section>';
    }
    return '<section class="hero hero-maison">' + wideHero + '</section>' +
      '<section class="intro"><p class="eyebrow reveal">' + t('intro.eyebrow') + '</p>' +
      '<h2 class="reveal">' + t('intro.t1') + '<em>' + t('intro.t2') + '</em></h2>' +
      '<ul class="trust reveal"><li>' + t('trust.1') + '</li><li>' + t('trust.2') + '</li><li>' + t('trust.3') + '</li></ul>' +
      '<a class="link reveal" href="#/shop">' + t('cta.all') + '</a></section>' +
      duo +
      (showGrid ? '<div class="row-head reveal"><h3>' + t('sel.t') + '</h3><a class="link" href="#/shop">' + t('cta.all') + '</a></div>' +
        '<section class="grid">' + best.slice(0, 8).map(card).join('') + '</section>' : '') +
      band +
      story({ k: 'excep', src: 'assets/ig/piercings.jpg', alt: 'Piercings Gioielli portés à l’oreille', href: 'https://www.instagram.com/gioielli.casablanca/p/DffbFapIJXY/', rev: true,
        caption: 'L’éclat dans les moindres détails… Découvrez nos piercings d’exception, pour une touche de raffinement unique' }) +
      steps;
  }

  function viewShop(catId) {
    var c = catId ? cat(catId) : null;
    var list = c ? inCat(c.id) : DATA.slice();
    var chips = '<a href="#/shop" aria-current="' + (!c) + '">' + t('all') + '</a>' +
      CATS.map(function (x) { return '<a href="#/shop/' + esc(x.id) + '" aria-current="' + (!!c && c.id === x.id) + '">' + esc(L(x.name)) + '</a>'; }).join('');
    return '<header class="page-head"><p class="eyebrow">Gioielli Casablanca</p><h1>' + (c ? esc(L(c.name)) : t('shop.all')) + '</h1>' +
      '<p class="count">' + (list.length === 1 ? t('shop.count1') : t('shop.count', { n: list.length })) + '</p></header>' +
      '<nav class="filters" aria-label="Categories">' + chips + '</nav>' +
      (list.length ? '<section class="grid">' + list.map(card).join('') + '</section>' : '<p class="empty">' + t('notfound') + '</p>');
  }

  function viewPiece(id) {
    var p = byId(id);
    if (!p) return '<p class="empty">' + t('notfound') + '</p><div class="more"><a class="btn btn-line" href="#/shop">' + t('cta.all') + '</a></div>';
    var c = cat(p.cat);
    var figs = p.images.map(function (s, i) { return '<figure>' + img(p, i, { eager: i === 0, alt: L(p.name) + (i ? ' (' + (i + 1) + ')' : '') }) + '</figure>'; }).join('');
    var dots = p.images.length > 1 ? '<div class="dots">' + p.images.map(function (s, i) { return '<span' + (i ? '' : ' class="on"') + '></span>'; }).join('') + '</div>' : '';
    var inBag = bag.indexOf(p.id) > -1;
    var tags = p.tags && L(p.tags) && L(p.tags).length ? ' · ' + L(p.tags).map(esc).join(' · ') : '';
    var also = inCat(p.cat).filter(function (x) { return x.id !== p.id; })
      .concat(DATA.filter(function (x) { return x.cat !== p.cat; })).slice(0, 4);

    return '<article class="pdp">' +
      '<div class="pdp-gal"><div class="pdp-track">' + figs + '</div>' + dots + '</div>' +
      '<div class="pdp-info">' +
        '<p class="crumb"><a href="#/">' + t('pdp.home') + '</a> / ' + (c ? '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '</a>' : '<a href="#/shop">' + t('nav.shop') + '</a>') + '</p>' +
        '<h1>' + esc(L(p.name)) + '</h1>' +
        '<p class="pdp-price">' + priceOf(p) + tags + '</p>' +
        '<p class="pdp-lead">' + esc(L(p.desc)) + '</p>' +
        '<div class="pdp-buy">' +
          orderBtn(p, 'js-main-buy') +
          '<button type="button" class="btn btn-line js-add" data-id="' + esc(p.id) + '">' + (inBag ? t('cta.added') : t('cta.add')) + '</button>' +
        '</div>' +
        '<p class="pdp-call">' + t('pdp.visit') + '</p>' +
        '<ul class="pdp-trust"><li>' + t('trust.1') + '</li><li>' + t('trust.2') + '</li><li>' + t('trust.3') + '</li></ul>' +
        '<div class="acc">' +
          '<details open><summary>' + t('pdp.desc') + '</summary><div class="acc-body">' +
            (p.caption ? '<p class="orig">« ' + esc(p.caption) + ' »</p><p>' + t('pdp.orig') + '. <a href="' + esc(p.post) + '" target="_blank" rel="noopener">' + t('pdp.src') + '</a></p>'
                       : '<p>' + t('pdp.nocap') + '</p><p><a href="' + esc(p.post) + '" target="_blank" rel="noopener">' + t('pdp.src') + '</a></p>') +
          '</div></details>' +
          '<details><summary>' + t('pdp.how') + '</summary><div class="acc-body"><p>' + t('pdp.howp') + '</p></div></details>' +
          '<details><summary>' + t('pdp.house') + '</summary><div class="acc-body"><p>' + t('pdp.housep') + '</p></div></details>' +
        '</div>' +
      '</div></article>' +
      '<div class="sec-head"><h2 class="reveal">' + t('pdp.also') + '</h2></div>' +
      '<section class="grid">' + also.map(card).join('') + '</section>' +
      '<div class="sticky-buy">' + orderBtn(p) + '</div>';
  }

  /* Éléments fixes de la page */
  function renderChrome() {
    var links = '<a href="#/shop">' + t('nav.all') + '<small>' + DATA.length + '</small></a>' +
      CATS.map(function (c) { return '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '<small>' + inCat(c.id).length + '</small></a>'; }).join('');
    var d = $('.js-cat-links'); if (d) d.innerHTML = links;
    var f = $('.js-cat-links-ft'); if (f) f.innerHTML = '<a href="#/shop">' + t('nav.all') + '</a>' + CATS.map(function (c) { return '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '</a>'; }).join('');
    var ig = $('.js-insta');
    if (ig) {
      var pics = (window.JJ_INSTA || []).filter(function (x) { return x && x.src; });
      ig.innerHTML = pics.slice(0, 6).map(function (x) { return '<a href="' + esc(x.post || IG) + '" target="_blank" rel="noopener" aria-label="Instagram"><img src="' + esc(x.src) + '" alt="" loading="lazy" decoding="async"></a>'; }).join('');
    }
    $$('[data-i18n]').forEach(function (el) { var v = t(el.getAttribute('data-i18n')); if (v) el.textContent = v; });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)); });
    document.documentElement.lang = lang;
    renderBag();
  }

  function renderBag() {
    bag = bag.filter(function (id) { return byId(id); });
    var n = bag.length, cnt = $('.bag-count');
    if (cnt) { cnt.textContent = n; cnt.hidden = !n; }
    var list = $('.bag-list');
    if (list) list.innerHTML = n ? bag.map(byId).map(function (p) {
      return '<div class="bag-item"><a href="#/piece/' + esc(p.id) + '">' + img(p, 0) + '</a><div><h3>' + esc(L(p.name)) + '</h3><p>' + priceOf(p) + '</p></div>' +
        '<button type="button" data-remove="' + esc(p.id) + '">' + t('bag.remove') + '</button></div>';
    }).join('') : '<p class="bag-empty">' + t('bag.empty') + '</p>';
    var send = $('.js-bag-send');
    if (send) { send.href = n ? DM : '#'; send.setAttribute('aria-disabled', String(!n)); }
  }

  /* Tiroirs */
  var veil = $('.veil'), openPanel = null;
  function open(panel, btn) {
    close();
    openPanel = panel;
    veil.hidden = false;
    requestAnimationFrame(function () { veil.classList.add('on'); panel.classList.add('on'); });
    panel.setAttribute('aria-hidden', 'false');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    setOver();
  }
  function close() {
    if (!openPanel) return;
    openPanel.classList.remove('on');
    openPanel.setAttribute('aria-hidden', 'true');
    $$('[aria-controls="' + openPanel.id + '"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    veil.classList.remove('on');
    setTimeout(function () { if (!openPanel) veil.hidden = true; }, 450);
    openPanel = null;
    document.body.style.overflow = '';
    setOver();
  }

  /* En-tête transparent sur le héro */
  var isHome = false;
  function setOver() { document.body.classList.remove('over'); }
  window.addEventListener('scroll', setOver, { passive: true });

  /* Apparition douce au défilement */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -5% 0px' }) : null;
  /* Ce qui est déjà dans le premier écran s'affiche tout de suite, sans animation. */
  function watchReveal() {
    var vh = window.innerHeight;
    $$('.reveal:not(.in)').forEach(function (el) {
      if (!io || el.getBoundingClientRect().top < vh) { el.classList.add('now', 'in'); }
      else io.observe(el);
    });
  }

  /* Routeur */
  var app = $('#app'), current = null;
  function route() {
    var h = location.hash || '#/';
    if (h.indexOf('#/') !== 0) {
      if (!current) render('#/');
      close();
      var el = document.getElementById(h.slice(1));
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    render(h);
    window.scrollTo(0, 0);
  }

  function render(h) {
    current = h;
    var parts = h.slice(2).split('/'), html, piece = null;
    try {
      if (parts[0] === 'shop') html = viewShop(parts[1]);
      else if (parts[0] === 'piece') { piece = byId(parts[1]); html = viewPiece(parts[1]); }
      else html = viewHome();
    } catch (err) {
      if (window.console) console.warn('Gioielli maquette, vue en repli :', err);
      html = '<p class="empty">' + t('notfound') + '</p><div class="more"><a class="btn btn-line" href="#/shop">' + t('cta.all') + '</a></div>';
    }
    app.innerHTML = html;
    isHome = !parts[0];
    setOver();
    $$('.js-dm').forEach(function (a) { a.href = waUrl(''); a.target = '_blank'; a.rel = 'noopener'; });
    document.title = piece ? L(piece.name) + ' · Gioielli Casablanca' : (lang === 'fr' ? 'Gioielli Casablanca · L’art de la bijouterie de créateurs' : 'Gioielli Casablanca · The art of designer jewellery');
    watchReveal();
    if (piece) wirePiece(piece);
  }

  function wirePiece(p) {
    var track = $('.pdp-track'), dots = $$('.dots span');
    if (track && dots.length) track.addEventListener('scroll', function () {
      var i = Math.round(track.scrollLeft / track.clientWidth);
      dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
    }, { passive: true });
    var main = $('.js-main-buy'), sticky = $('.sticky-buy');
    if (main && sticky && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { sticky.classList.toggle('on', !es[0].isIntersecting); }).observe(main);
    }
  }

  var toastT;
  function toast(msg) {
    var el = $('.toast'); if (!el) return;
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 2200);
  }

  /* Événements */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button, a') : null;
    if (!el) return;
    if (el.matches('.lang button')) {
      lang = el.getAttribute('data-lang') === 'en' ? 'en' : 'fr';
      store.set('gi_lang_v1', lang);
      renderChrome(); render(current || '#/');
    } else if (el.matches('.menu-btn')) { open($('#drawer'), el); }
    else if (el.matches('.bag-btn')) { renderBag(); open($('#bag'), el); }
    else if (el.matches('.js-close')) { close(); }
    else if (el.matches('.js-add')) {
      var id = el.getAttribute('data-id');
      if (bag.indexOf(id) === -1) { bag.push(id); store.set('gi-bag', bag); toast(t('bag.added')); }
      el.textContent = t('cta.added');
      renderBag();
    } else if (el.hasAttribute('data-remove')) {
      bag = bag.filter(function (x) { return x !== el.getAttribute('data-remove'); });
      store.set('gi-bag', bag); renderBag();
      var add = $('.js-add'); if (add) add.textContent = t('cta.add');
    } else if (el.matches('.drawer a, .bag a') && !el.matches('.js-bag-send') && el.target !== '_blank') { close(); }
    else if (el.matches('.js-bag-send')) { if (el.getAttribute('aria-disabled') === 'true') e.preventDefault(); else el.href = waUrl(bagMsg()); }
  });
  veil.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('hashchange', route);

  renderChrome();
  route();
  requestAnimationFrame(function () { document.body.classList.add('ready'); });
})();
