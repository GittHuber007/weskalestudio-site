/* Gioielli Casablanca : pièces relevées sur le profil Instagram public @gioielli.casablanca (12 derniers posts, du 19/10 au 28/11/2026, relus le 02/12/2026).
   images[0] : packshot sur fond blanc pur, détouré depuis la vraie photo du post (seul le fond est retiré, aucune retouche ni génération IA).
   images[1+] : la photo d'origine du post (ambiance : héros, univers, survol des cartes, galerie de fiche).
   price : null, aucun prix n'est écrit dans les posts (« Prix sur demande »).
   Aucune matière n'est écrite dans les légendes : les descriptions ne décrivent que ce qui se voit.
   caption : légende d'origine sans les mots-clés ; les posts produits ne disent que « Available Now », « Available » ou « Soon ». */

window.JJ_CATEGORIES = [
  { id: 'colliers', name: { fr: 'Colliers', en: 'Necklaces' } },
  { id: 'bracelets', coverSrc: 'assets/ig/bracelets-alignes.jpg', name: { fr: 'Bracelets', en: 'Bracelets' } },
  { id: 'joncs', coverSrc: 'assets/ig/manchettes-empilees.jpg', name: { fr: 'Joncs & manchettes', en: 'Bangles & cuffs' } },
  { id: 'bagues', coverSrc: 'assets/ig/catalogue-cleopatra.jpg', coverPos: '20% 50%', name: { fr: 'Bagues', en: 'Rings' } }
];

var IGP = 'https://www.instagram.com/gioielli.casablanca/';
window.JJ_PRODUCTS = [
  {
    id: 'collier-tubogas', cat: 'colliers', best: true,
    name: { fr: 'Collier rigide nervuré', en: 'Ribbed rigid collar' },
    desc: { fr: 'Un collier rigide à fines nervures serrées, qui épouse la base du cou.', en: 'A rigid collar with fine tight ribs that follows the base of the neck.' },
    caption: '', price: null,
    images: ['assets/ig/collier-tubogas-fond-blanc.jpg?v=1', 'assets/ig/collier-bague-portes.jpg'],
    post: IGP + 'p/DerZ73UIy55/', date: '2026-10-19'
  },
  {
    id: 'bague-dome', cat: 'bagues', best: true,
    name: { fr: 'Bague dôme', en: 'Dome ring' },
    desc: { fr: 'Une bague cocktail en dôme : une grosse pierre blanche ronde tenue par une monture d’or sculptée.', en: 'A dome cocktail ring: a large round white stone held by a sculpted gold setting.' },
    caption: '', price: null,
    images: ['assets/ig/bague-dome-fond-blanc.jpg?v=1'],
    post: IGP + 'p/DerZ73UIy55/', date: '2026-10-19'
  },
  {
    id: 'ras-du-cou-serti', cat: 'colliers', best: true,
    name: { fr: 'Ras-du-cou nervuré serti', en: 'Ribbed choker with set bars' },
    desc: { fr: 'Un ras-du-cou plat à nervures, ponctué de trois barrettes serties de petites pierres blanches. Porté seul ou par deux.', en: 'A flat ribbed choker punctuated by three bars set with small white stones. Worn alone or in pairs.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/ras-du-cou-serti-fond-blanc.jpg?v=1', 'assets/ig/ras-du-cou-porte.jpg'],
    post: IGP + 'p/DgAF-6OICOP/', date: '2026-11-21'
  },
  {
    id: 'chaine-torsadee', cat: 'colliers', best: true,
    name: { fr: 'Chaîne torsadée', en: 'Rope chain' },
    desc: { fr: 'Une chaîne épaisse à maille torsadée, à porter seule ou superposée.', en: 'A thick rope chain, to wear alone or layered.' },
    caption: '', price: null,
    images: ['assets/ig/chaine-torsadee-fond-blanc.jpg?v=1', 'assets/ig/chaines-portees.jpg'],
    post: IGP + 'p/Dfzxg0mobs5/', date: '2026-11-16'
  },
  {
    id: 'collier-multirangs', cat: 'colliers',
    name: { fr: 'Collier multirangs', en: 'Multi-strand necklace' },
    desc: { fr: 'Plusieurs chaînes fines de longueurs différentes, réunies sur un même fermoir.', en: 'Several fine chains of different lengths, joined on a single clasp.' },
    caption: '', price: null,
    images: ['assets/ig/collier-multirangs-fond-blanc.jpg?v=1', 'assets/ig/collier-rangs-porte.jpg'],
    post: IGP + 'p/DgFrIeJoug-/', date: '2026-11-23'
  },
  {
    id: 'joncs-maille-perlee', cat: 'joncs', best: true, hero: true, heroImg: 1,
    name: { fr: 'Joncs en maille perlée', en: 'Beaded mesh bangles' },
    heroTitle: { fr: 'Les joncs|en maille perlée', en: 'The bangles|in beaded mesh' },
    desc: { fr: 'Cinq joncs à maille perlée présentés ensemble, dont deux ornés d’une barrette sertie de petites pierres blanches.', en: 'Five beaded mesh bangles shown together, two of them with a bar set with small white stones.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/joncs-perles-fond-blanc.jpg?v=5', 'assets/ig/joncs-perles.jpg'],
    post: IGP + 'p/Dfz4_D4oLug/', date: '2026-11-16'
  },
  {
    id: 'manchettes-empilees', cat: 'joncs', best: true, hero: true, heroImg: 1,
    name: { fr: 'Manchettes nervurées empilées', en: 'Stacked ribbed cuffs' },
    heroTitle: { fr: 'Les manchettes|nervurées', en: 'The cuffs|ribbed' },
    desc: { fr: 'Des manchettes ouvertes à fines nervures, portées empilées, de la plus étroite à la plus large.', en: 'Open cuffs with fine ribs, worn stacked, from the narrowest to the widest.' },
    caption: '', price: null,
    images: ['assets/ig/manchettes-fond-blanc.jpg?v=5', 'assets/ig/manchettes-empilees.jpg'],
    post: IGP + 'p/DfkYhpYIP0n/', date: '2026-11-10'
  },
  {
    id: 'bracelet-fer-a-cheval', cat: 'bracelets', best: true,
    name: { fr: 'Bracelet maille et fermoir fer à cheval', en: 'Mesh bracelet with horseshoe clasp' },
    desc: { fr: 'Une maille souple et texturée, fermée par un fer à cheval serti de petites pierres blanches, entre deux cabochons sombres.', en: 'A supple textured mesh, closed by a horseshoe set with small white stones, between two dark cabochons.' },
    caption: 'Soon', price: null,
    images: ['assets/ig/bracelet-fer-fond-blanc.jpg?v=5', 'assets/ig/bracelet-fer.jpg'],
    post: IGP + 'p/DfkLtmCo_Ow/', date: '2026-11-10'
  },
  {
    id: 'bague-cocktail-cleopatra', cat: 'bagues', best: true,
    name: { fr: 'Bague cocktail Cleopatra', en: 'Cleopatra cocktail ring' },
    desc: { fr: 'Un éventail plissé posé sur un anneau à maillons : la bague présentée sous le nom « Anello cocktail Cleopatra » sur le visuel du post.', en: 'A pleated fan on a link band: the ring presented as “Anello cocktail Cleopatra” on the post visual.' },
    caption: 'Available', price: null,
    images: ['assets/ig/bague-cleopatra-fond-blanc.jpg?v=5', 'assets/ig/catalogue-cleopatra.jpg'],
    post: IGP + 'p/DfR5cgaovkh/', date: '2026-11-03'
  },
  {
    id: 'bracelet-mailles-ovales', cat: 'bracelets',
    name: { fr: 'Bracelet grosses mailles ovales', en: 'Large oval link bracelet' },
    desc: { fr: 'De grosses mailles ovales entrelacées et un fermoir rond, présentées sous le nom « Bracciale maxi maglie ovali a intreccio » sur le visuel du post.', en: 'Large interlaced oval links and a round clasp, presented as “Bracciale maxi maglie ovali a intreccio” on the post visual.' },
    caption: 'Available', price: null,
    images: ['assets/ig/bracelet-mailles-ovales-fond-blanc.jpg?v=5'],
    post: IGP + 'p/DfR5cgaovkh/', date: '2026-11-03'
  },
  {
    id: 'manchette-large-perlee', cat: 'joncs',
    name: { fr: 'Manchette large perlée', en: 'Wide beaded cuff' },
    desc: { fr: 'Une manchette large, faite de rangs de perles serrées, avec un fermoir latéral.', en: 'A wide cuff made of rows of tightly set beads, with a side clasp.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/manchette-large-fond-blanc.jpg?v=5'],
    post: IGP + 'p/DgSsKwqImty/', date: '2026-11-28'
  },
  {
    id: 'bracelet-maille-perlee', cat: 'bracelets',
    name: { fr: 'Bracelet maille perlée', en: 'Beaded mesh bracelet' },
    desc: { fr: 'Un bracelet rond et dense, tissé de petites perles, terminé par un fermoir ciselé.', en: 'A round, dense bracelet woven from small beads, finished with a chiselled clasp.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/bracelet-maille-perlee-fond-blanc.jpg?v=5'],
    post: IGP + 'p/DgSsKwqImty/', date: '2026-11-28'
  },
  {
    id: 'jonc-fin-perle', cat: 'joncs',
    name: { fr: 'Jonc fin perlé', en: 'Slim beaded bangle' },
    desc: { fr: 'Un jonc fin à maille perlée, rythmé de petites viroles lisses.', en: 'A slim beaded mesh bangle, punctuated by small smooth rings.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/jonc-fin-perle-fond-blanc.jpg?v=5'],
    post: IGP + 'p/DgSsKwqImty/', date: '2026-11-28'
  },
  {
    id: 'bracelet-boules', cat: 'bracelets',
    name: { fr: 'Bracelet boules', en: 'Bead bracelet' },
    desc: { fr: 'Un rang de boules polies, enfilées les unes contre les autres.', en: 'A single row of polished beads, set one against the other.' },
    caption: 'Available Now', price: null,
    images: ['assets/ig/bracelet-boules-fond-blanc.jpg?v=5'],
    post: IGP + 'p/DgSsKwqImty/', date: '2026-11-28'
  }
];

/* Bande Instagram : photos pleines des posts portés (aucun visage en gros plan). */
window.JJ_INSTA = [
  { src: 'assets/ig/collier-bague-portes.jpg', post: IGP + 'p/DerZ73UIy55/' },
  { src: 'assets/ig/ras-du-cou-porte.jpg', post: IGP + 'p/DgAF-6OICOP/' },
  { src: 'assets/ig/bracelet-poignet.jpg', post: IGP + 'p/De4y7L8oXF5/' },
  { src: 'assets/ig/chaines-portees.jpg', post: IGP + 'p/Dfzxg0mobs5/' },
  { src: 'assets/ig/collier-rangs-porte.jpg', post: IGP + 'p/DgFrIeJoug-/' },
  { src: 'assets/ig/piercings.jpg', post: IGP + 'p/DffbFapIJXY/' }
];
