/* CRM TopMove · 10 modèles de devis par corps de métier (chargé avant devis.js).
   Chaque modèle remplit la description, les lignes, la validité et les conditions du devis, en français ou en anglais
   selon la langue du document. Les prix restent vides : chaque client met les siens, dans sa devise.
   Format d'une ligne : [libellé, détail, quantité]. Conditions : une par ligne, « Titre : texte ».
   reperes : un EXEMPLE de prix unitaire par ligne, en euros, affiché grisé dans le champ prix (« ex. 450 € »).
   Jamais enregistré, jamais compté : un devis dont une ligne n'a pas de prix saisi ne peut pas être enregistré.
   Ordres de grandeur indicatifs, à remplacer par le client ; pas des tarifs du marché vérifiés. */
window.MODELES_DEVIS = [
  {
    id: 'agence', nom: 'Agence web et marketing', validite: 30, reperes: [2400, 600, 450, 150, 90],
    fr: {
      objet: 'Création d’un site vitrine et lancement de la présence en ligne.',
      lignes: [['Création du site', 'Maquette, intégration et mise en ligne, jusqu’à 5 pages', '1'], ['Rédaction des contenus', 'Textes des pages, optimisés pour Google', '1'], ['Référencement local', 'Fiche Google, mots-clés et suivi de position', '1'], ['Hébergement et nom de domaine', '12 mois', '1'], ['Maintenance mensuelle', 'Mises à jour, sauvegardes et petites modifications', '12']],
      conditions: 'Délai : La date de livraison est fixée ensemble au démarrage, une fois l’acompte et vos contenus reçus.\nValidation : Le travail vous est présenté avant la mise en ligne. Deux séries de retouches sont comprises.\nPropriété : Le site vous appartient une fois le solde payé.\nHors devis : Toute demande en dehors de ce devis fait l’objet d’un devis séparé.'
    },
    en: {
      objet: 'Building a showcase website and launching your online presence.',
      lignes: [['Website build', 'Design, development and launch, up to 5 pages', '1'], ['Copywriting', 'Page copy, optimised for Google', '1'], ['Local SEO', 'Google Business Profile, keywords and ranking tracking', '1'], ['Hosting and domain name', '12 months', '1'], ['Monthly maintenance', 'Updates, backups and small changes', '12']],
      conditions: 'Timeline: The delivery date is set together at the start, once the deposit and your content are received.\nReview: The work is shown to you before launch. Two rounds of revisions are included.\nOwnership: The website is yours once the balance is paid.\nOut of scope: Any request outside this quote is quoted separately.'
    }
  },
  {
    id: 'batiment', nom: 'Bâtiment et rénovation', validite: 30, reperes: [600, 1800, 70, 900, 1200],
    fr: {
      objet: 'Rénovation d’une salle de bains : dépose, plomberie, carrelage et finitions.',
      lignes: [['Dépose et évacuation', 'Dépose de l’existant et évacuation des gravats', '1'], ['Plomberie', 'Alimentation et évacuation, pose des sanitaires', '1'], ['Carrelage sol et murs', 'Fourniture et pose, prix au m²', '12'], ['Électricité', 'Mise aux normes des prises et de l’éclairage', '1'], ['Peinture et finitions', 'Plafond et murs, nettoyage de fin de chantier', '1']],
      conditions: 'Démarrage : Les travaux commencent à la date convenue après signature et versement de l’acompte.\nMatériaux : Les fournitures choisies sont commandées à la signature.\nImprévus : Tout travail non prévu découvert sur le chantier fait l’objet d’un avenant signé avant exécution.\nRéception : Une visite de fin de chantier est faite avec vous avant le paiement du solde.'
    },
    en: {
      objet: 'Bathroom renovation: strip-out, plumbing, tiling and finishing.',
      lignes: [['Strip-out and removal', 'Removal of existing fittings and rubble', '1'], ['Plumbing', 'Supply and waste pipes, fitting of sanitary ware', '1'], ['Floor and wall tiling', 'Supply and fitting, price per m²', '12'], ['Electrical work', 'Sockets and lighting brought up to standard', '1'], ['Painting and finishing', 'Ceiling and walls, end-of-job cleaning', '1']],
      conditions: 'Start: Work begins on the agreed date once the quote is signed and the deposit paid.\nMaterials: The chosen materials are ordered when the quote is signed.\nUnforeseen work: Any work not planned that is found on site is covered by a signed amendment before it is carried out.\nHandover: A final walk-through is done with you before the balance is paid.'
    }
  },
  {
    id: 'bijouterie', nom: 'Bijouterie et joaillerie', validite: 15, reperes: [350, 900, 1500, 1200, 60],
    fr: {
      objet: 'Création sur mesure d’une bague, du dessin à la remise en boutique.',
      lignes: [['Dessin et rendu 3D', 'Deux propositions, une série de modifications', '1'], ['Métal', 'Or 18 carats, poids estimé', '1'], ['Pierre principale', 'Selon la pierre choisie, avec son certificat', '1'], ['Fabrication à l’atelier', 'Façonnage, sertissage et polissage', '1'], ['Gravure', 'Texte ou date à l’intérieur de l’anneau', '1']],
      conditions: 'Commande : La fabrication démarre après validation du dessin et versement de l’acompte.\nCours des métaux : Le prix du métal est garanti pendant la durée de validité de ce devis.\nDélai : Le délai de fabrication est confirmé à la validation du dessin.\nSur mesure : Une pièce créée sur mesure n’est ni reprise ni échangée.'
    },
    en: {
      objet: 'Custom-made ring, from the first sketch to collection in store.',
      lignes: [['Design and 3D render', 'Two proposals, one round of changes', '1'], ['Metal', '18-carat gold, estimated weight', '1'], ['Centre stone', 'According to the chosen stone, with its certificate', '1'], ['Workshop craftsmanship', 'Shaping, setting and polishing', '1'], ['Engraving', 'Text or date inside the band', '1']],
      conditions: 'Order: Making starts once the design is approved and the deposit paid.\nMetal prices: The metal price is guaranteed for the validity period of this quote.\nTimeline: The making time is confirmed when the design is approved.\nCustom work: A custom-made piece cannot be returned or exchanged.'
    }
  },
  {
    id: 'dentaire', nom: 'Clinique dentaire', validite: 60, reperes: [50, 70, 90, 600, 400],
    fr: {
      objet: 'Plan de traitement proposé après la consultation.',
      lignes: [['Consultation et bilan', 'Examen, radiographie panoramique', '1'], ['Détartrage et polissage', 'Une séance', '1'], ['Soin de carie', 'Par dent traitée', '2'], ['Couronne céramique', 'Empreinte, provisoire et pose', '1'], ['Blanchiment', 'Au fauteuil, une séance', '1']],
      conditions: 'Traitement : Ce plan est établi après examen ; il peut évoluer au cours du traitement, avec votre accord.\nRemboursement : La part prise en charge dépend de votre assurance ou de votre mutuelle.\nRendez-vous : Tout rendez-vous non annulé 24 heures à l’avance peut être facturé.\nPaiement : Chaque acte est réglé à la séance où il est réalisé.'
    },
    en: {
      objet: 'Treatment plan proposed after the consultation.',
      lignes: [['Consultation and check-up', 'Examination, panoramic X-ray', '1'], ['Scaling and polishing', 'One session', '1'], ['Cavity filling', 'Per tooth treated', '2'], ['Ceramic crown', 'Impression, temporary crown and fitting', '1'], ['Teeth whitening', 'In-chair, one session', '1']],
      conditions: 'Treatment: This plan is based on the examination; it may change during treatment, with your agreement.\nReimbursement: The covered share depends on your insurance.\nAppointments: Any appointment not cancelled 24 hours in advance may be charged.\nPayment: Each procedure is paid at the session in which it is performed.'
    }
  },
  {
    id: 'immobilier', nom: 'Agence immobilière', validite: 30, reperes: [250, 300, 200, 9000],
    fr: {
      objet: 'Mandat de vente d’un appartement : estimation, diffusion et accompagnement jusqu’à l’acte.',
      lignes: [['Estimation du bien', 'Visite, étude du marché et avis de valeur écrit', '1'], ['Reportage photo et visite virtuelle', 'Photos professionnelles et plan', '1'], ['Diffusion de l’annonce', 'Portails immobiliers et réseaux sociaux, 3 mois', '1'], ['Honoraires de transaction', 'En pourcentage du prix de vente, dus à la signature de l’acte', '1']],
      conditions: 'Mandat : Les honoraires de transaction ne sont dus qu’à la signature de l’acte de vente.\nDurée : Le mandat est conclu pour trois mois, renouvelable.\nDocuments : Le vendeur fournit les diagnostics et documents obligatoires avant la mise en vente.\nVisites : Chaque visite fait l’objet d’un compte rendu au vendeur.'
    },
    en: {
      objet: 'Sale mandate for an apartment: valuation, marketing and support until completion.',
      lignes: [['Property valuation', 'Visit, market study and written valuation', '1'], ['Photo shoot and virtual tour', 'Professional photos and floor plan', '1'], ['Listing promotion', 'Property portals and social media, 3 months', '1'], ['Sales commission', 'Percentage of the sale price, due at completion', '1']],
      conditions: 'Mandate: The sales commission is only due when the deed of sale is signed.\nDuration: The mandate runs for three months and can be renewed.\nDocuments: The seller provides the mandatory surveys and documents before the property is listed.\nViewings: The seller receives a report after each viewing.'
    }
  },
  {
    id: 'traiteur', nom: 'Restauration et traiteur', validite: 15, reperes: [18, 35, 6, 140, 250],
    fr: {
      objet: 'Réception de 80 personnes : cocktail, buffet et service.',
      lignes: [['Cocktail', '8 pièces salées et sucrées par personne', '80'], ['Buffet', 'Entrées, deux plats chauds et desserts, par personne', '80'], ['Boissons sans alcool', 'Jus frais, eaux et boissons chaudes, par personne', '80'], ['Service', 'Maîtres d’hôtel, par tranche de 4 heures', '4'], ['Vaisselle et nappage', 'Location, livraison et reprise', '1']],
      conditions: 'Nombre de convives : Le nombre définitif est confirmé 7 jours avant l’événement ; il sert de base à la facture.\nMenu : Les allergies et régimes particuliers sont signalés à la commande.\nAnnulation : En cas d’annulation à moins de 7 jours, l’acompte reste acquis.\nInstallation : L’accès au lieu est prévu au moins 2 heures avant le début du service.'
    },
    en: {
      objet: 'Reception for 80 guests: cocktail, buffet and service.',
      lignes: [['Cocktail', '8 savoury and sweet bites per guest', '80'], ['Buffet', 'Starters, two hot dishes and desserts, per guest', '80'], ['Soft drinks', 'Fresh juices, water and hot drinks, per guest', '80'], ['Service staff', 'Waiters, per 4-hour block', '4'], ['Tableware and linen', 'Rental, delivery and collection', '1']],
      conditions: 'Guest count: The final number is confirmed 7 days before the event and is used for the invoice.\nMenu: Allergies and special diets are given when ordering.\nCancellation: If cancelled less than 7 days before, the deposit is kept.\nSet-up: Access to the venue is needed at least 2 hours before service begins.'
    }
  },
  {
    id: 'photo', nom: 'Photographie et vidéo', validite: 30, reperes: [1800, 1500, 400, 350, 80],
    fr: {
      objet: 'Reportage photo et vidéo d’un mariage, de la préparation à la soirée.',
      lignes: [['Reportage photo', 'Préparatifs, cérémonie et soirée, journée complète', '1'], ['Film du mariage', 'Montage de 5 minutes et version longue', '1'], ['Retouche des photos', 'Sélection et retouche, galerie en ligne', '1'], ['Album imprimé', '30 x 30 cm, 40 pages', '1'], ['Déplacement', 'Au-delà de 50 km', '1']],
      conditions: 'Réservation : La date est bloquée à la réception de l’acompte.\nLivraison : Les photos et le film sont livrés en ligne dans un délai convenu à la signature.\nDroits : Les images sont livrées pour un usage privé ; toute autre utilisation se discute à part.\nAnnulation : L’acompte reste acquis en cas d’annulation à moins de 60 jours.'
    },
    en: {
      objet: 'Wedding photo and video coverage, from getting ready to the evening party.',
      lignes: [['Photo coverage', 'Getting ready, ceremony and evening, full day', '1'], ['Wedding film', '5-minute edit and long version', '1'], ['Photo editing', 'Selection and retouching, online gallery', '1'], ['Printed album', '30 x 30 cm, 40 pages', '1'], ['Travel', 'Beyond 50 km', '1']],
      conditions: 'Booking: The date is secured once the deposit is received.\nDelivery: Photos and film are delivered online within a timeframe agreed at signing.\nRights: Images are delivered for private use; any other use is discussed separately.\nCancellation: The deposit is kept if cancelled less than 60 days before.'
    }
  },
  {
    id: 'formation', nom: 'Formation et coaching', validite: 30, reperes: [600, 1200, 25, 90, 400],
    fr: {
      objet: 'Programme de formation de deux jours pour une équipe commerciale.',
      lignes: [['Analyse des besoins', 'Entretien avec le responsable et questionnaire aux participants', '1'], ['Formation en présentiel', 'Par journée, groupe jusqu’à 10 personnes', '2'], ['Supports de formation', 'Guide et exercices remis à chaque participant', '10'], ['Suivi individuel', 'Séance de coaching d’une heure, par participant', '10'], ['Bilan de fin de formation', 'Évaluation et recommandations écrites', '1']],
      conditions: 'Dates : Les dates sont fixées ensemble à la signature.\nReport : Une session peut être reportée sans frais jusqu’à 10 jours avant.\nAnnulation : À moins de 10 jours, la moitié du prix de la session est due.\nAttestation : Une attestation de présence est remise à chaque participant.'
    },
    en: {
      objet: 'Two-day training programme for a sales team.',
      lignes: [['Needs analysis', 'Interview with the manager and participant questionnaire', '1'], ['In-person training', 'Per day, group of up to 10 people', '2'], ['Training materials', 'Guide and exercises for each participant', '10'], ['One-to-one follow-up', 'One-hour coaching session, per participant', '10'], ['End-of-training review', 'Assessment and written recommendations', '1']],
      conditions: 'Dates: The dates are set together at signing.\nRescheduling: A session can be moved free of charge up to 10 days before.\nCancellation: Within 10 days, half the price of the session is due.\nCertificate: Each participant receives a certificate of attendance.'
    }
  },
  {
    id: 'beaute', nom: 'Beauté, esthétique et spa', validite: 30, reperes: [50, 75, 45, 70, 60],
    fr: {
      objet: 'Forfait de soins sur trois mois.',
      lignes: [['Diagnostic de peau', 'Première séance, conseils personnalisés', '1'], ['Soin du visage', 'Séance de 60 minutes', '6'], ['Hammam et gommage', 'Séance de 45 minutes', '3'], ['Massage relaxant', 'Séance de 60 minutes', '3'], ['Produits de soin à domicile', 'Routine conseillée', '1']],
      conditions: 'Validité : Les séances du forfait sont à utiliser dans les 3 mois suivant la première séance.\nRendez-vous : Tout rendez-vous non annulé 24 heures à l’avance est décompté du forfait.\nSanté : Toute contre-indication médicale est signalée avant la première séance.\nForfait : Le forfait est nominatif et n’est pas remboursable.'
    },
    en: {
      objet: 'Three-month treatment package.',
      lignes: [['Skin assessment', 'First session, personalised advice', '1'], ['Facial', '60-minute session', '6'], ['Hammam and scrub', '45-minute session', '3'], ['Relaxing massage', '60-minute session', '3'], ['Home care products', 'Recommended routine', '1']],
      conditions: 'Validity: Package sessions must be used within 3 months of the first session.\nAppointments: Any appointment not cancelled 24 hours in advance is deducted from the package.\nHealth: Any medical contraindication is reported before the first session.\nPackage: The package is personal and non-refundable.'
    }
  },
  {
    id: 'garage', nom: 'Garage et mécanique', validite: 15, reperes: [60, 180, 140, 90, 65],
    fr: {
      objet: 'Révision et réparation du véhicule après diagnostic.',
      lignes: [['Diagnostic électronique', 'Lecture des codes défaut et contrôle', '1'], ['Révision constructeur', 'Vidange, filtres et points de contrôle', '1'], ['Plaquettes de frein avant', 'Pièces et main-d’œuvre', '1'], ['Pneumatiques', 'Fourniture, montage et équilibrage, par pneu', '2'], ['Main-d’œuvre complémentaire', 'Par heure', '1']],
      conditions: 'Accord : Aucun travail hors devis n’est fait sans votre accord préalable.\nPièces : Les pièces remplacées vous sont remises sur demande.\nGarantie : Les pièces posées sont garanties selon les conditions du fabricant.\nRetrait : Le véhicule est rendu après paiement de la facture.'
    },
    en: {
      objet: 'Vehicle service and repair following diagnosis.',
      lignes: [['Electronic diagnosis', 'Fault code reading and inspection', '1'], ['Manufacturer service', 'Oil change, filters and checkpoints', '1'], ['Front brake pads', 'Parts and labour', '1'], ['Tyres', 'Supply, fitting and balancing, per tyre', '2'], ['Additional labour', 'Per hour', '1']],
      conditions: 'Approval: No work outside this quote is done without your prior approval.\nParts: Replaced parts are given back to you on request.\nWarranty: Fitted parts are covered by the manufacturer’s warranty terms.\nCollection: The vehicle is returned once the invoice is paid.'
    }
  }
];
