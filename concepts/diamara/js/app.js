/* Diamara Jewelry, maquette v1 (base Jacobs v4) : vues, langue EN/FR, sélection, commande WhatsApp. */
(function () {
  'use strict';

  var WA = '212661313330';
  var IG = 'https://www.instagram.com/diamara.officiel/';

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
      'cta.whatsapp': 'Order on WhatsApp', 'cta.discover': 'Discover', 'cta.explore': 'Explore', 'cta.all': 'View all jewellery', 'cta.add': 'Add to my selection', 'cta.added': 'In my selection',
      'price.request': 'Price on request',
      'hero.eyebrow': 'Maison de joaillerie',
      'intro.eyebrow': 'Diamara Jewelry · Maârif, Casablanca', 'intro.t1': 'The art', 'intro.t2': 'of fine jewellery.',
      'trust.1': 'Boutique in Maârif, Casablanca', 'trust.2': 'Gold and diamonds, gold and emeralds', 'trust.3': 'Orders on WhatsApp and by phone',
      'sel.eyebrow': 'The jewellery', 'sel.t': 'Selected pieces', 'sel.p': 'Real pieces of the house, taken from its own photographs.',
      'order.eyebrow': 'Ordering', 'order.t1': 'Order in', 'order.t2': 'three steps', 'order.s1': 'Choose your piece on this site.', 'order.s2': 'Tap “Order on WhatsApp”: the message with the name of the piece is ready.', 'order.s3': 'The house confirms the price and availability with you.',
      'house.eyebrow': 'The House', 'house.t1': 'The boutique', 'house.t2': 'in Maârif, Casablanca',
      'house.p': 'Each piece is ordered directly with the house, on WhatsApp or by phone. Send the name of the piece: the house confirms its price and availability with you.',
      'house.city': 'Address', 'house.orders': 'Orders and contact',
      'insta.eyebrow': 'Follow the house', 'ft.tag': 'The art of fine jewellery.', 'ft.demo': 'Mock-up designed by Weskale Studio · Not the live site',
      'shop.all': 'All jewellery', 'shop.count1': '1 piece', 'shop.count': '{n} pieces', 'all': 'All',
      'pdp.home': 'Home', 'pdp.desc': 'Description', 'pdp.how': 'How to order', 'pdp.house': 'The house',
      'pdp.howp': 'Tap “Order on WhatsApp”: a message with the name of this piece is ready, you only have to send it. The house then confirms the price and availability with you.',
      'pdp.call': 'Or call', 'pdp.orig': 'Caption on Instagram', 'pdp.nocap': 'This Instagram post has no caption: ask the house for the details of the piece.',
      'pdp.src': 'See this piece on Instagram', 'pdp.housep': 'Diamara Jewelry, N°65, corner of Rue Assad Ibno Zarara, Maârif, Casablanca. Orders and contact: +212 6 61 31 33 30.',
      'pdp.also': 'You may also like',
      'bag.title': 'Your selection', 'bag.empty': 'Your selection is empty. Add the pieces you like, then send them to the house in one message.',
      'bag.note': 'No payment on the site. Send your selection and the house confirms price and availability with you.',
      'bag.send': 'Send my selection on WhatsApp', 'bag.remove': 'Remove', 'bag.added': 'Added to your selection',
      'notfound': 'This piece is not available on the site.',
      'wa.generic': 'Hello Diamara Jewelry, I would like some information about your jewellery.',
      'wa.piece': 'Hello Diamara Jewelry, I am interested in this piece: {name}. {link} Could you tell me the price and availability?',
      'wa.bag': 'Hello Diamara Jewelry, I am interested in these pieces:', 'wa.bagend': 'Could you tell me the prices and availability?'
    },
    fr: {
      'a11y.skip': 'Aller au contenu', 'nav.menu': 'Menu', 'nav.shop': 'Bijoux', 'nav.house': 'La Maison', 'nav.all': 'Tous les bijoux',
      'cta.whatsapp': 'Commander sur WhatsApp', 'cta.discover': 'Découvrir', 'cta.explore': 'Explorer', 'cta.all': 'Voir tous les bijoux', 'cta.add': 'Ajouter à ma sélection', 'cta.added': 'Dans ma sélection',
      'price.request': 'Prix sur demande',
      'hero.eyebrow': 'Maison de joaillerie',
      'intro.eyebrow': 'Diamara Jewelry · Maârif, Casablanca', 'intro.t1': 'L’art', 'intro.t2': 'de la joaillerie.',
      'trust.1': 'Boutique au Maârif, Casablanca', 'trust.2': 'Or et diamants, or et émeraudes', 'trust.3': 'Commandes sur WhatsApp et par téléphone',
      'sel.eyebrow': 'Les bijoux', 'sel.t': 'Pièces choisies', 'sel.p': 'De vraies pièces de la maison, tirées de ses propres photographies.',
      'order.eyebrow': 'Commander', 'order.t1': 'Commander en', 'order.t2': 'trois étapes', 'order.s1': 'Choisissez votre pièce sur ce site.', 'order.s2': 'Touchez « Commander sur WhatsApp » : le message avec le nom de la pièce est prêt.', 'order.s3': 'La maison vous confirme le prix et la disponibilité.',
      'house.eyebrow': 'La Maison', 'house.t1': 'La boutique', 'house.t2': 'au Maârif, Casablanca',
      'house.p': 'Chaque pièce se commande directement auprès de la maison, sur WhatsApp ou par téléphone. Envoyez le nom de la pièce : la maison vous confirme son prix et sa disponibilité.',
      'house.city': 'Adresse', 'house.orders': 'Commandes et contact',
      'beldi.eyebrow': 'Héritage', 'beldi.t1': 'La parure beldi,', 'beldi.t2': 'un patrimoine marocain',
      'beldi.p': 'Or jaune et émeraudes, collier à double rang et sautoir aux motifs finement travaillés : Diamara perpétue la joaillerie traditionnelle marocaine, pièce après pièce.',
      'beldi.cite': 'Diamara, sur Instagram', 'beldi.cta': 'Découvrir la parure',
      'moi.eyebrow': 'De moi, pour moi', 'moi.t1': 'Un bijou', 'moi.t2': 'que l’on s’offre',
      'moi.p': 'Nul besoin d’attendre une occasion : une bague pour célébrer la femme que vous êtes, le chemin parcouru et vos propres réussites.',
      'moi.cite': 'Diamara, sur Instagram', 'moi.cta': 'Découvrir la bague',
      'brac.eyebrow': 'Or et diamants', 'brac.t1': 'Le bracelet', 'brac.t2': 'aux motifs floraux',
      'brac.p': 'Des lignes délicates, des fleurs de diamants posées sur l’or : une allure intemporelle, qui se porte seule ou en accumulation.',
      'brac.cite': 'Diamara, sur Instagram', 'brac.cta': 'Découvrir le bracelet',
      'duo.eyebrow': 'Pièces de caractère', 'duo.t1': 'Deux bagues,', 'duo.t2': 'deux expressions',
      'duo.p': 'Une bague soleil en or jaune et diamants, une seconde aux courbes entrelacées : entre audace et raffinement, pour affirmer votre singularité.',
      'duo.cite': 'Diamara, sur Instagram', 'duo.cta': 'Découvrir la bague soleil',
      'man.p': 'De l’or jaune, des diamants, des émeraudes. Des parures beldi qui célèbrent la joaillerie traditionnelle marocaine, et des créations de caractère, entre audace et raffinement, pensées pour affirmer votre singularité.',
      'duo.a.eyebrow': 'Héritage', 'duo.a.t': 'Les parures', 'duo.a.p': 'Or jaune et émeraudes : colliers à double rang, sautoirs et parures complètes, dans la tradition marocaine.',
      'duo.b.eyebrow': 'Créations', 'duo.b.t': 'Or et diamants', 'duo.b.p': 'Bagues, boucles d’oreilles et bracelets aux lignes sculptées, inspirées du soleil et des fleurs.',
      'row.n': '01', 'row.t': 'Pièces choisies', 'row.all': 'Voir tous les bijoux',
      'ass.1t': 'La boutique', 'ass.1p': 'N°65, angle rue Assad Ibno Zarara, au Maârif, à Casablanca. Chaque pièce est à découvrir sur place.',
      'ass.2t': 'Prix sur demande', 'ass.2p': 'Envoyez le nom de la pièce : la boutique vous confirme le prix et la disponibilité.',
      'ass.3t': 'Commande simple', 'ass.3p': 'Un message WhatsApp déjà rédigé pour chaque pièce, ou un appel au 06 61 31 33 30.',
      'exc.eyebrow': 'Parures et pièces d’exception', 'exc.t': 'Les pièces d’exception',
      'cats.eyebrow': 'Collections', 'cats.t': 'Choisir par univers',
      'insta.eyebrow': 'Suivez la maison', 'ft.tag': 'L’art de la joaillerie.', 'ft.demo': 'Maquette conçue par Weskale Studio · Ce n’est pas le site en ligne',
      'shop.all': 'Tous les bijoux', 'shop.count1': '1 pièce', 'shop.count': '{n} pièces', 'all': 'Tout',
      'pdp.home': 'Accueil', 'pdp.desc': 'Description', 'pdp.how': 'Comment commander', 'pdp.house': 'La maison',
      'pdp.howp': 'Touchez « Commander sur WhatsApp » : un message avec le nom de cette pièce est prêt, il suffit de l’envoyer. La maison vous confirme ensuite le prix et la disponibilité.',
      'pdp.call': 'Ou appelez le', 'pdp.orig': 'Légende sur Instagram', 'pdp.nocap': 'Ce post Instagram n’a pas de légende : demandez à la maison le détail de la pièce.',
      'pdp.src': 'Voir cette pièce sur Instagram', 'pdp.housep': 'Diamara Jewelry, N°65, angle rue Assad Ibno Zarara, Maârif, Casablanca. Commandes et contact : +212 6 61 31 33 30.',
      'pdp.also': 'Vous aimerez aussi',
      'bag.title': 'Votre sélection', 'bag.empty': 'Votre sélection est vide. Ajoutez les pièces qui vous plaisent, puis envoyez-les à la maison en un seul message.',
      'bag.note': 'Aucun paiement sur le site. Envoyez votre sélection : la maison vous confirme prix et disponibilité.',
      'bag.send': 'Envoyer ma sélection sur WhatsApp', 'bag.remove': 'Retirer', 'bag.added': 'Ajouté à votre sélection',
      'notfound': 'Cette pièce n’est pas disponible sur le site.',
      'wa.generic': 'Bonjour Diamara Jewelry, je souhaite des informations sur vos bijoux.',
      'wa.piece': 'Bonjour Diamara Jewelry, je suis intéressé(e) par cette pièce : {name}. {link} Pouvez-vous m’indiquer le prix et la disponibilité ?',
      'wa.bag': 'Bonjour Diamara Jewelry, je suis intéressé(e) par ces pièces :', 'wa.bagend': 'Pouvez-vous m’indiquer les prix et la disponibilité ?'
    }
  };

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var lang = store.get('dm_lang_v1', 'fr');
  if (!T[lang]) lang = 'fr';
  var bag = store.get('dm-bag', []);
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

  function waUrl(p) {
    var msg = p ? t('wa.piece', { name: L(p.name), link: p.post || '' }).replace(/\s+/g, ' ') : t('wa.generic');
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
  }
  function waBagUrl() {
    var items = bag.map(byId).filter(Boolean);
    var msg = t('wa.bag') + '\n' + items.map(function (p) { return '• ' + L(p.name) + (p.post ? ' (' + p.post + ')' : ''); }).join('\n') + '\n' + t('wa.bagend');
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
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

  function excTiles(list) {
    return list.map(function (p) {
      return '<a class="cat exc reveal" href="#/piece/' + esc(p.id) + '">' + img(p, 0, { pos: p.pos }) +
        '<div class="cat-cap"><h3>' + esc(L(p.name)) + '</h3><span class="link">' + t('cta.discover') + '</span></div></a>';
    }).join('');
  }
  function packs(list) { return list.filter(function (p) { return p.pack; }); }
  function exceptions(list) { return list.filter(function (p) { return !p.pack; }); }

  /* Vues */
  function viewHome() {
    if (!DATA.length) return '<p class="empty">' + t('notfound') + '</p>';
    var heroes = DATA.filter(function (p) { return p.hero; });
    if (!heroes.length) heroes = DATA.slice(0, 2);
    var hero = heroes.slice(0, 2).map(function (p, i) {
      var parts = (L(p.heroTitle) || L(p.name)).split('|');
      var H = i === 0 ? 'h1' : 'h2';
      return '<a class="hero-tile" href="#/piece/' + esc(p.id) + '">' + img(p, p.heroImg || 0, { eager: i === 0, pos: p.heroPos }) +
        '<div class="hero-cap"><p class="eyebrow">' + t('hero.eyebrow') + '</p><' + H + '>' + esc(parts[0]) + (parts[1] ? '<em>' + esc(parts[1]) + '</em>' : '') + '</' + H + '>' +
        '<span class="link">' + t('cta.discover') + '</span></div>' + (i === 0 ? '<span class="scroll-cue" aria-hidden="true"></span>' : '') + '</a>';
    }).join('');

    var cats = CATS.slice(0, 4).map(function (c) {
      var p = byId(c.cover);
      if (!p || p.cat !== c.id) p = inCat(c.id)[0];
      return '<a class="cat reveal" href="#/shop/' + esc(c.id) + '">' + img(p, c.coverImg || 0, { alt: L(c.name), pos: c.coverPos }) +
        '<div class="cat-cap"><h3>' + esc(L(c.name)) + '</h3><span class="link">' + t('cta.explore') + '</span></div></a>';
    }).join('');

    var best = packs(DATA);
    /* Peu de pièces : on n'affiche pas deux fois les mêmes photos (catégories et grille seulement s'il y a de quoi). */
    var showCats = false; /* Diamara : les univers passent par le duo éditorial, sans répéter les photos */
    var showGrid = best.length >= 2;

    var steps = '<section class="steps"><p class="eyebrow reveal">' + t('order.eyebrow') + '</p>' +
      '<h2 class="reveal">' + t('order.t1') + '<em>' + t('order.t2') + '</em></h2>' +
      '<ol class="steps-list reveal"><li><span>01</span>' + t('order.s1') + '</li><li><span>02</span>' + t('order.s2') + '</li><li><span>03</span>' + t('order.s3') + '</li></ol>' +
      '<a class="btn btn-dark js-wa" href="' + waUrl(null) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><use href="#i-wa"/></svg>' + t('cta.whatsapp') + '</a></section>';

    function story(id, k, imgIdx, rev, quote) {
      var sp = byId(id); if (!sp) return '';
      return '<section class="story' + (rev ? ' rev' : '') + '"><div class="story-media reveal">' + img(sp, imgIdx, { alt: L(sp.name) }) + '</div>' +
        '<div class="story-txt"><p class="eyebrow reveal">' + t(k + '.eyebrow') + '</p><h2 class="reveal">' + t(k + '.t1') + '<em>' + t(k + '.t2') + '</em></h2>' +
        (quote && (sp.quote || sp.caption) ? '<blockquote class="reveal">« ' + esc(sp.quote || sp.caption) + ' »<cite>' + t(k + '.cite') + '</cite></blockquote>' : '') +
        '<p class="reveal">' + t(k + (quote ? '.p' : '.p1')) + '</p>' + (quote ? '' : '<p class="reveal">' + t(k + '.p2') + '</p>') +
        '<a class="link reveal" href="#/piece/' + esc(sp.id) + '">' + t(k + '.cta') + '</a></div></section>';
    }
    function duoTile(id, k, i) {
      var dp = byId(id); if (!dp) return '';
      return '<a class="duo-tile reveal" href="#/shop/' + esc(dp.cat) + '"><div class="ph">' + img(dp, i, { alt: L(dp.name) }) + '</div>' +
        '<p class="eyebrow">' + t(k + '.eyebrow') + '</p><h2>' + t(k + '.t') + '</h2><p>' + t(k + '.p') + '</p><span class="link">' + t('cta.explore') + '</span></a>';
    }
    var duo = '<section class="duo2">' + duoTile('parure-emeraude', 'duo.a', 0) + duoTile('bracelet-floral', 'duo.b', 0) + '</section>';
    var assur = '<section class="assur2">' + [1, 2, 3].map(function (n) { return '<div class="reveal"><h4>' + t('ass.' + n + 't') + '</h4><p>' + t('ass.' + n + 'p') + '</p></div>'; }).join('') + '</section>';
    return '<section class="hero">' + hero + '</section>' +
      '<section class="intro manif"><p class="eyebrow reveal">' + t('intro.eyebrow') + '</p>' +
      '<h2 class="reveal">' + t('intro.t1') + '<em>' + t('intro.t2') + '</em></h2>' +
      '<p class="manif-p reveal">' + t('man.p') + '</p>' +
      '<ul class="trust reveal"><li>' + t('trust.1') + '</li><li>' + t('trust.2') + '</li><li>' + t('trust.3') + '</li></ul>' +
      '<a class="link reveal" href="#/shop">' + t('cta.all') + '</a></section>' +
      (showCats ? '<div class="sec-head"><p class="eyebrow reveal">' + t('cats.eyebrow') + '</p><h2 class="reveal">' + t('cats.t') + '</h2></div><section class="cats cats4">' + cats + '</section>' : '') +
      duo +
      (showGrid ? '<div class="row-head2 reveal"><h3><span>' + t('row.n') + '</span>' + t('row.t') + '</h3><a class="link" href="#/shop">' + t('row.all') + '</a></div>' +
        '<section class="grid">' + best.slice(0, 8).map(card).join('') + '</section>' : '') +
      story('parure-beldi-double-rang', 'beldi', 0, false, true) +
      story('bague-de-moi-pour-moi', 'moi', 1, true, true) + story('bague-soleil', 'duo', 0, false, true) + assur + steps;
  }

  function viewShop(catId) {
    var c = catId ? cat(catId) : null;
    var list = c ? inCat(c.id) : DATA.slice();
    var chips = '<a href="#/shop" aria-current="' + (!c) + '">' + t('all') + '</a>' +
      CATS.map(function (x) { return '<a href="#/shop/' + esc(x.id) + '" aria-current="' + (!!c && c.id === x.id) + '">' + esc(L(x.name)) + '</a>'; }).join('');
    return '<header class="page-head"><p class="eyebrow">Diamara Jewelry</p><h1>' + (c ? esc(L(c.name)) : t('shop.all')) + '</h1>' +
      '<p class="count">' + (list.length === 1 ? t('shop.count1') : t('shop.count', { n: list.length })) + '</p></header>' +
      '<nav class="filters" aria-label="Categories">' + chips + '</nav>' +
      (packs(list).length ? '<section class="grid">' + packs(list).map(card).join('') + '</section>' : '') +
      (exceptions(list).length ? '<div class="sec-head"><p class="eyebrow reveal">' + t('exc.eyebrow') + '</p></div><section class="cats excs">' + excTiles(exceptions(list)) + '</section>' : '') +
      (list.length ? '' : '<p class="empty">' + t('notfound') + '</p>');
  }

  function viewPiece(id) {
    var p = byId(id);
    if (!p) return '<p class="empty">' + t('notfound') + '</p><div class="more"><a class="btn btn-line" href="#/shop">' + t('cta.all') + '</a></div>';
    var c = cat(p.cat);
    var figs = p.images.map(function (s, i) { return '<figure>' + img(p, i, { eager: i === 0, alt: L(p.name) + (i ? ' (' + (i + 1) + ')' : '') }) + '</figure>'; }).join('');
    var dots = p.images.length > 1 ? '<div class="dots">' + p.images.map(function (s, i) { return '<span' + (i ? '' : ' class="on"') + '></span>'; }).join('') + '</div>' : '';
    var inBag = bag.indexOf(p.id) > -1;
    var tags = p.tags && L(p.tags) && L(p.tags).length ? ' · ' + L(p.tags).map(esc).join(' · ') : '';
    var also = packs(DATA).filter(function (x) { return x.id !== p.id; }).slice(0, 4);

    return '<article class="pdp">' +
      '<div class="pdp-gal"><div class="pdp-track">' + figs + '</div>' + dots + '</div>' +
      '<div class="pdp-info">' +
        '<p class="crumb"><a href="#/">' + t('pdp.home') + '</a> / ' + (c ? '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '</a>' : '<a href="#/shop">' + t('nav.shop') + '</a>') + '</p>' +
        '<h1>' + esc(L(p.name)) + '</h1>' +
        '<p class="pdp-price">' + priceOf(p) + tags + '</p>' +
        '<p class="pdp-lead">' + esc(L(p.desc)) + '</p>' +
        '<div class="pdp-buy">' +
          '<a class="btn btn-dark js-main-buy" href="' + waUrl(p) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><use href="#i-wa"/></svg>' + t('cta.whatsapp') + '</a>' +
          '<button type="button" class="btn btn-line js-add" data-id="' + esc(p.id) + '">' + (inBag ? t('cta.added') : t('cta.add')) + '</button>' +
        '</div>' +
        '<p class="pdp-call">' + t('pdp.call') + ' <a href="tel:+212661313330">+212 6 61 31 33 30</a></p>' +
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
      '<div class="sticky-buy"><a class="btn btn-dark" href="' + waUrl(p) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><use href="#i-wa"/></svg>' + t('cta.whatsapp') + '</a></div>';
  }

  /* Éléments fixes de la page */
  function renderChrome() {
    var links = '<a href="#/shop">' + t('nav.all') + '<small>' + DATA.length + '</small></a>' +
      CATS.map(function (c) { return '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '<small>' + inCat(c.id).length + '</small></a>'; }).join('');
    var d = $('.js-cat-links'); if (d) d.innerHTML = links;
    var f = $('.js-cat-links-ft'); if (f) f.innerHTML = '<a href="#/shop">' + t('nav.all') + '</a>' + CATS.map(function (c) { return '<a href="#/shop/' + esc(c.id) + '">' + esc(L(c.name)) + '</a>'; }).join('');
    var ig = $('.js-insta');
    if (ig) {
      var pics = (window.JJ_INSTA || []).map(byId).filter(Boolean);
      if (pics.length < 6) pics = DATA.slice(0, 6);
      ig.innerHTML = pics.slice(0, 6).map(function (p) { return '<a href="' + esc(p.post || IG) + '" target="_blank" rel="noopener" aria-label="Instagram">' + img(p, 1, { alt: L(p.name) }) + '</a>'; }).join('');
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
    if (send) { send.href = n ? waBagUrl() : '#'; send.setAttribute('aria-disabled', String(!n)); }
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
      if (window.console) console.warn('Jacobs maquette, vue en repli :', err);
      html = '<p class="empty">' + t('notfound') + '</p><div class="more"><a class="btn btn-line" href="#/shop">' + t('cta.all') + '</a></div>';
    }
    app.innerHTML = html;
    isHome = !parts[0];
    setOver();
    $$('.js-wa').forEach(function (a) { a.href = waUrl(piece); a.target = '_blank'; a.rel = 'noopener'; });
    document.title = piece ? L(piece.name) + ' · Diamara Jewelry' : (lang === 'fr' ? 'Diamara Jewelry · Joaillerie au Maârif, Casablanca' : 'Diamara Jewelry · Fine jewellery in Maârif, Casablanca');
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
      store.set('dm_lang_v1', lang);
      renderChrome(); render(current || '#/');
    } else if (el.matches('.menu-btn')) { open($('#drawer'), el); }
    else if (el.matches('.bag-btn')) { renderBag(); open($('#bag'), el); }
    else if (el.matches('.js-close')) { close(); }
    else if (el.matches('.js-add')) {
      var id = el.getAttribute('data-id');
      if (bag.indexOf(id) === -1) { bag.push(id); store.set('dm-bag', bag); toast(t('bag.added')); }
      el.textContent = t('cta.added');
      renderBag();
    } else if (el.hasAttribute('data-remove')) {
      bag = bag.filter(function (x) { return x !== el.getAttribute('data-remove'); });
      store.set('dm-bag', bag); renderBag();
      var add = $('.js-add'); if (add) add.textContent = t('cta.add');
    } else if (el.matches('.drawer a, .bag a') && !el.matches('.js-bag-send') && el.target !== '_blank') { close(); }
    else if (el.matches('.js-bag-send') && el.getAttribute('aria-disabled') === 'true') { e.preventDefault(); }
  });
  veil.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('hashchange', route);

  renderChrome();
  route();
  requestAnimationFrame(function () { document.body.classList.add('ready'); });
})();
