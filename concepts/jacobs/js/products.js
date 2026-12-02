/* Jacobs Jewelry : pièces relevées sur le profil Instagram public @jacobs_jewelry_casablanca (posts du 18 au 29/11/2026, relus le 02/12/2026).
   images[0] : packshot sur fond blanc pur, détouré depuis la vraie photo du post (seul le fond est retiré, aucune retouche ni génération IA).
   images[1+] : la photo d'origine du post, utilisée en ambiance (héros, univers, survol des cartes, galerie de fiche).
   price : null, aucun prix n'est écrit dans les posts (« Prix sur demande »).
   caption : légende d'origine, mot pour mot ; vide si le post n'a pas de légende. */

window.JJ_CATEGORIES = [
  { id: 'earrings', cover: 'eclat-royal-saphirs', coverImg: 2, name: { fr: 'Boucles d’oreilles', en: 'Earrings' } },
  { id: 'necklaces', cover: 'collier-cordon-vert', coverImg: 1, name: { fr: 'Colliers & pendentifs', en: 'Necklaces & pendants' } },
  { id: 'belts', cover: 'ceinture-or-18k', coverImg: 1, name: { fr: 'Ceintures', en: 'Belts' } }
];

var IGP = 'https://www.instagram.com/jacobs_jewelry_casablanca/';
window.JJ_PRODUCTS = [
  {
    id: 'eclat-royal-saphirs', cat: 'earrings', best: true,
    name: { fr: 'L’Éclat Royal, saphirs et diamants bleus', en: 'L’Éclat Royal, sapphires and blue diamonds' },
    heroTitle: { fr: 'L’Éclat Royal|saphirs et diamants bleus', en: 'L’Éclat Royal|sapphires and blue diamonds' },
    desc: { fr: 'Pendants d’oreilles à deux cabochons ovales bleu profond, chacun entouré d’une couronne de pierres bleues.', en: 'Drop earrings with two deep blue oval cabochons, each framed by a crown of blue stones.' },
    caption: 'L’Éclat Royal des Saphirs & Diamants Bleus',
    price: null, heroImg: 1,
    images: ['assets/ig/saphirs-fond-blanc.jpg', 'assets/ig/saphirs-eclat-royal.jpg', 'assets/ig/saphirs-portes-jardin.jpg'],
    post: IGP + 'p/DgCfmoeI5Z4/', date: '2026-11-22'
  },
  {
    id: 'boucles-filigrane', cat: 'earrings', best: true, hero: true, heroImg: 1,
    name: { fr: 'Boucles fleurs en filigrane', en: 'Filigree flower earrings' },
    heroTitle: { fr: 'L’art du filigrane|boucles fleurs', en: 'The art of filigree|flower earrings' },
    desc: { fr: 'Pendants d’oreilles en fleurs travaillées en filigrane, sertis de pierres rouges et vertes, terminés par un croissant et une goutte.', en: 'Flower drop earrings in filigree work, set with red and green stones, ending in a crescent and a drop.' },
    caption: '', price: null,
    images: ['assets/ig/boucles-filigrane-fond-blanc.jpg', 'assets/ig/filigrane-boucles.jpg'],
    post: IGP + 'p/Df-bewHCtn_/', date: '2026-11-20'
  },
  {
    id: 'collier-plastron-filigrane', cat: 'necklaces', hero: true, best: true,
    heroWide: 'assets/ig/heros-collier-filigrane-porte.jpg', heroWideSm: 'assets/ig/heros-collier-filigrane-porte-1200.jpg', /* photo éditoriale générée (Google Flow) à partir de la vraie photo du collier */
    name: { fr: 'Collier plastron en filigrane', en: 'Filigree bib necklace' },
    heroTitle: { fr: 'Le plastron|un collier en filigrane', en: 'The bib|a filigree necklace' },
    desc: { fr: 'Un collier plastron à pampilles en filigrane et pierres de couleur, sur un cordon vert.', en: 'A bib necklace with filigree drops and coloured stones, on a green cord.' },
    caption: '', price: null, heroImg: 1,
    images: ['assets/ig/collier-plastron-fond-blanc.jpg', 'assets/ig/filigrane-collier.jpg'],
    post: IGP + 'p/Df-bewHCtn_/', date: '2026-11-20'
  },
  {
    id: 'ceinture-or-18k', cat: 'belts', best: true,
    name: { fr: 'Ceinture en or 18 carats', en: '18 carat gold belt' },
    desc: { fr: 'Une ceinture à plaques ciselées serties de pierres vertes, montée sur un cordon tressé vert et or à pompon.', en: 'A belt of chiselled plaques set with green stones, on a braided green and gold cord with a tassel.' },
    caption: 'Ceinture en or 18 carats, une pièce d’exception qui sublime chaque silhouette avec élégance et raffinement.',
    price: null,
    images: ['assets/ig/ceinture-fond-blanc.jpg', 'assets/ig/ceinture-or-18k.jpg'],
    post: IGP + 'reel/DgVMtr6IN0C/', date: '2026-11-29'
  },
  {
    id: 'collier-cordon-vert', cat: 'necklaces', best: true,
    name: { fr: 'Collier à pampilles émaillées', en: 'Enamelled drop necklace' },
    desc: { fr: 'Un collier de perles ciselées et de pampilles émaillées, sur un cordon tressé vert et or.', en: 'A necklace of chiselled beads and enamelled drops, on a braided green and gold cord.' },
    caption: '', price: null,
    images: ['assets/ig/cordon-vert-fond-blanc.jpg', 'assets/ig/collier-cordon-vert.jpg'],
    post: IGP + 'p/Df-bewHCtn_/', date: '2026-11-20'
  },
  {
    id: 'boucles-baroques-or', cat: 'earrings', best: true,
    name: { fr: 'Boucles baroques en or 18 carats', en: 'Baroque 18 carat gold earrings' },
    desc: { fr: 'Une silhouette pendante, des détails ciselés et un médaillon en navette.', en: 'A drop silhouette, chiselled details and a navette medallion.' },
    caption: 'Des boucles d’oreilles en or 18 carats au design baroque raffiné, sublimées par un travail de détails ciselés et une élégante silhouette pendante.',
    price: null,
    images: ['assets/ig/boucle-baroque-fond-blanc.jpg', 'assets/ig/boucles-baroques.jpg'],
    post: IGP + 'p/Df5TQGgqq9z/', date: '2026-11-18'
  },
  {
    id: 'boucles-marguerite', cat: 'earrings', best: true,
    name: { fr: 'Boucles Marguerite diamants', en: 'Marguerite diamond earrings' },
    desc: { fr: 'Des dormeuses en fleur : une pierre centrale entourée d’une couronne de pierres.', en: 'Flower lever-back earrings: a central stone framed by a crown of stones.' },
    caption: 'Boucles d’oreilles Marguerites diamants',
    price: null,
    images: ['assets/ig/marguerite-paire-fond-blanc.jpg', 'assets/ig/marguerite-main.jpg'],
    post: IGP + 'p/DgAQbdXKzyH/', date: '2026-11-21'
  },
  {
    id: 'pendentif-papillon', cat: 'necklaces', best: true,
    name: { fr: 'Pendentif papillon', en: 'Butterfly pendant' },
    desc: { fr: 'Un papillon aux ailes violettes, sur une chaîne dorée. Il fait partie du trio « Trois chaînes ».', en: 'A butterfly with violet wings, on a gold-tone chain. Part of the “Trois chaînes” trio.' },
    caption: 'Trois chaînes. Un look incomparable. L’originalité se porte au quotidien. ✨',
    price: null,
    images: ['assets/ig/papillon-fond-blanc.jpg', 'assets/ig/trois-chaines-1.jpg'],
    post: IGP + 'reel/DgHxLSQIdsO/', date: '2026-11-24'
  },
  {
    id: 'pendentif-spirale', cat: 'necklaces',
    name: { fr: 'Pendentif spirale', en: 'Spiral pendant' },
    desc: { fr: 'Un pendentif en spirale serti de pierres rouges, sur une chaîne dorée. Il fait partie du trio « Trois chaînes ».', en: 'A spiral pendant set with red stones, on a gold-tone chain. Part of the “Trois chaînes” trio.' },
    caption: 'Trois chaînes. Un look incomparable. L’originalité se porte au quotidien. ✨',
    price: null,
    images: ['assets/ig/serpent-fond-blanc.jpg', 'assets/ig/trois-chaines-1.jpg'],
    post: IGP + 'reel/DgHxLSQIdsO/', date: '2026-11-24'
  },
  {
    id: 'pendentif-violet', cat: 'necklaces',
    name: { fr: 'Pendentif pierre violette', en: 'Violet stone pendant' },
    desc: { fr: 'Une pierre violette coussin, sur une chaîne dorée. Elle fait partie du trio « Trois chaînes ».', en: 'A cushion violet stone, on a gold-tone chain. Part of the “Trois chaînes” trio.' },
    caption: 'Trois chaînes. Un look incomparable. L’originalité se porte au quotidien. ✨',
    price: null,
    images: ['assets/ig/amethyste-fond-blanc.jpg', 'assets/ig/trois-chaines-1.jpg'],
    post: IGP + 'reel/DgHxLSQIdsO/', date: '2026-11-24'
  }
];

/* Bande Instagram : photos d'ambiance des posts. */
window.JJ_INSTA = ['eclat-royal-saphirs', 'collier-plastron-filigrane', 'ceinture-or-18k', 'boucles-filigrane', 'collier-cordon-vert', 'boucles-baroques-or'];
