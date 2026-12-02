/* Diamara Jewelry : pièces relevées sur le profil Instagram public @diamara.officiel (12 derniers posts, lus le 02/12/2026, sans connexion).
   pack: true  → images[0] est un packshot sur fond blanc pur, détouré depuis la vraie photo du post (seul le fond est retiré, aucune retouche ni génération IA).
   pack absent → la pièce ne se détoure pas proprement : elle n'apparaît qu'en photo pleine (pièces d'exception, récits).
   price : null, aucun prix n'est écrit dans les posts (« Prix sur demande »).
   Matières : uniquement celles écrites dans la légende. quote : phrase reprise mot pour mot de la légende. */

window.JJ_CATEGORIES = [
  { id: 'boucles', cover: 'boucles-soleil', coverImg: 1, name: { fr: 'Boucles d’oreilles', en: 'Earrings' } },
  { id: 'bagues', cover: 'bague-de-moi-pour-moi', coverImg: 1, name: { fr: 'Bagues', en: 'Rings' } },
  { id: 'parures', cover: 'parure-beldi-double-rang', coverImg: 0, name: { fr: 'Parures', en: 'Sets' } },
  { id: 'bracelets', cover: 'bracelet-floral', coverImg: 0, name: { fr: 'Bracelets', en: 'Bracelets' } }
];

var IGP = 'https://www.instagram.com/';
window.JJ_PRODUCTS = [
  {
    id: 'boucles-soleil', cat: 'boucles', pack: true, hero: true, heroImg: 1,
    name: { fr: 'Boucles d’oreilles soleil', en: 'Sun earrings' },
    heroTitle: { fr: 'Les rayons du soleil|en or et diamants', en: 'Rays of the sun|in gold and diamonds' },
    desc: { fr: 'Des boucles d’oreilles en or et diamants au design sculptural, où de fines lignes en éventail se rencontrent.', en: 'Gold and diamond earrings with a sculptural design, where fine fan-shaped lines meet.' },
    quote: 'Une élégance inspirée des rayons du soleil.',
    caption: 'Une élégance inspirée des rayons du soleil. Des boucles d’oreilles en or et diamants au design sculptural, où de délicates lignes en éventail se rencontrent dans une harmonie parfaite. Une création audacieuse et raffinée, à découvrir chez Diamara Jewelry.',
    price: null,
    images: ['assets/ig/soleil-fond-blanc.jpg?v=7', 'assets/ig/boucles-soleil-cerise.jpg?v=7'],
    post: IGP + 'p/DgGdxr-R4St/', date: '2026-11-23'
  },
  {
    id: 'boucles-florales', cat: 'boucles', pack: true,
    name: { fr: 'Boucles d’oreilles florales', en: 'Floral earrings' },
    desc: { fr: 'De fins filaments d’or jaune se déploient en éventail sous une fleur de diamants.', en: 'Fine filaments of yellow gold fan out beneath a flower of diamonds.' },
    quote: 'L’élégance prend une forme florale.',
    caption: 'L’élégance prend une forme florale. De délicats filaments d’or jaune se déploient en éventail sous une fleur de diamants, donnant naissance à une paire de boucles d’oreilles où finesse et caractère se rencontrent. À découvrir chez Diamara Jewelry.',
    price: null,
    images: ['assets/ig/florales-fond-blanc.jpg?v=7', 'assets/ig/boucles-florales.jpg?v=7'],
    post: IGP + 'p/DgTOm3rkanA/', date: '2026-11-28'
  },
  {
    id: 'bague-de-moi-pour-moi', cat: 'bagues', pack: true,
    name: { fr: 'Bague « De moi, pour moi »', en: '“De moi, pour moi” ring' },
    desc: { fr: 'Une pierre centrale coussin, entourée d’un double halo de pierres blanches.', en: 'A central cushion stone, framed by a double halo of white stones.' },
    quote: 'N’attendez pas qu’on vous l’offre.',
    caption: 'N’attendez pas qu’on vous l’offre. Il n’est pas nécessaire d’attendre une occasion particulière pour célébrer la femme que vous êtes, le chemin que vous avez parcouru et vos propres réussites. Parce que vous méritez aussi les attentions que vous offrez aux autres. De moi, pour moi.',
    price: null,
    images: ['assets/ig/bague-fond-blanc.jpg?v=7', 'assets/ig/bague-de-moi-pour-moi.jpg?v=7'],
    post: IGP + 'p/DgOPth4RVrZ/', date: '2026-11-26'
  },
  {
    id: 'bague-entrelacee', cat: 'bagues', pack: true,
    name: { fr: 'Bague aux courbes entrelacées', en: 'Intertwined ring' },
    desc: { fr: 'Une bague aux courbes délicatement entrelacées, une pièce de caractère.', en: 'A ring of delicately intertwined curves, a piece of character.' },
    quote: 'Deux créations, deux expressions de l’élégance.',
    caption: 'Deux créations, deux expressions de l’élégance. Une bague soleil en or jaune et diamants, une seconde aux courbes délicatement entrelacées. Deux pièces de caractère, entre audace et raffinement, pensées pour affirmer votre singularité.',
    price: null,
    images: ['assets/ig/bague-entrelacee-fond-blanc.jpg?v=7', 'assets/ig/bagues-gants.jpg?v=7'],
    post: IGP + 'p/DgbBZ-9xSou/', date: '2026-12-01'
  },
  {
    id: 'bague-soleil', cat: 'bagues',
    name: { fr: 'Bague soleil', en: 'Sun ring' },
    desc: { fr: 'Une bague soleil en or jaune et diamants.', en: 'A sun ring in yellow gold and diamonds.' },
    quote: 'Deux créations, deux expressions de l’élégance.',
    caption: 'Deux créations, deux expressions de l’élégance. Une bague soleil en or jaune et diamants, une seconde aux courbes délicatement entrelacées. Deux pièces de caractère, entre audace et raffinement, pensées pour affirmer votre singularité.',
    price: null,
    images: ['assets/ig/bagues-gants.jpg?v=7'], pos: '30% 30%',
    post: IGP + 'p/DgbBZ-9xSou/', date: '2026-12-01'
  },
  {
    id: 'bracelet-floral', cat: 'bracelets',
    name: { fr: 'Bracelet aux motifs floraux', en: 'Floral bracelet' },
    desc: { fr: 'Un bracelet en or et diamants aux lignes délicates, sublimé par des motifs floraux.', en: 'A gold and diamond bracelet with delicate lines, enhanced by floral motifs.' },
    quote: 'L’élégance se dessine au fil des détails.',
    caption: 'L’élégance se dessine au fil des détails. Un bracelet en or et diamants aux lignes délicates, sublimé par des motifs floraux qui lui confèrent une allure intemporelle. Diamara, l’art de la joaillerie.',
    price: null,
    images: ['assets/ig/bracelet-miroir.jpg?v=7'],
    post: IGP + 'p/DgLmQNckfzZ/', date: '2026-11-25'
  },
  {
    id: 'parure-beldi-complete', cat: 'parures', hero: true, heroImg: 0,
    name: { fr: 'Parure beldi complète', en: 'Complete beldi set' },
    heroTitle: { fr: 'La parure beldi|or jaune et émeraudes', en: 'The beldi set|yellow gold and emeralds' },
    desc: { fr: 'Une parure beldi en or jaune et émeraudes : deux colliers, un bracelet, des boucles d’oreilles et une bague assortis.', en: 'A beldi set in yellow gold and emeralds: two necklaces, a bracelet, earrings and a matching ring.' },
    quote: 'Toute la splendeur de la joaillerie traditionnelle marocaine.',
    caption: 'Toute la splendeur de la joaillerie traditionnelle marocaine. Une parure beldi en or jaune et émeraudes, composée de deux colliers, d’un bracelet, de boucles d’oreilles et d’une bague assortis. La profondeur du vert émeraude s’allie à la chaleur de l’or jaune dans un ensemble majestueux, où chaque pièce célèbre la beauté de notre patrimoine.',
    price: null,
    images: ['assets/ig/parure-beldi-buste.jpg?v=7'],
    post: IGP + 'reel/DgYJYBUxIiB/', date: '2026-11-30'
  },
  {
    id: 'parure-beldi-double-rang', cat: 'parures',
    name: { fr: 'Parure beldi, collier double rang et sautoir', en: 'Beldi set, double strand necklace and sautoir' },
    desc: { fr: 'Une parure beldi en or jaune et émeraudes, dont le collier à double rang et le sautoir portent des motifs finement travaillés.', en: 'A beldi set in yellow gold and emeralds, whose double strand necklace and sautoir carry finely worked motifs.' },
    quote: 'La beauté d’un héritage qui traverse les générations.',
    caption: 'La beauté d’un héritage qui traverse les générations. Une parure beldi en or jaune et émeraudes, où le collier à double rang et le sautoir se distinguent par leurs motifs finement travaillés. Une création qui célèbre la richesse et le raffinement de la joaillerie traditionnelle marocaine.',
    price: null,
    images: ['assets/ig/parure-beldi-vitrine.jpg?v=7'],
    post: IGP + 'p/DgV5wzQxRuv/', date: '2026-11-29'
  },
  {
    id: 'parure-emeraude', cat: 'parures',
    name: { fr: 'Parure au pendentif émeraude', en: 'Emerald pendant set' },
    desc: { fr: 'Une parure en or jaune : un collier au pendentif émeraude, des boucles d’oreilles, une bague et un bracelet assortis.', en: 'A yellow gold set: a necklace with an emerald pendant, earrings, a ring and a matching bracelet.' },
    quote: 'Quand la noblesse de l’or rencontre la beauté de l’émeraude.',
    caption: 'Quand la noblesse de l’or rencontre la beauté de l’émeraude. Une parure en or jaune composée d’un collier au pendentif émeraude, accompagné de boucles d’oreilles, d’une bague et d’un bracelet assortis. Une harmonie de couleurs et de matières qui incarne le raffinement intemporel.',
    price: null,
    images: ['assets/ig/parure-emeraude-vitrine.jpg?v=7'],
    post: IGP + 'reel/DgQ2KZGxXVt/', date: '2026-11-27'
  }
];

/* Bande Instagram : photos d'ambiance des posts. */
window.JJ_INSTA = ['boucles-florales', 'boucles-soleil', 'parure-beldi-complete', 'bracelet-floral', 'bague-de-moi-pour-moi', 'parure-emeraude'];
