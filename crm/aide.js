/* Aide intégrée du CRM Weskale.

   Trois choses :
   1. une page « Aide » sur #/aide, rangée par tâche (« Entrer mes clients »…), avec une recherche ;
   2. un bouton « ? » discret dans le titre de chaque page, qui ouvre l'aide de cette page ;
   3. une visite guidée de 5 étapes, proposée une seule fois à un espace vide, rejouable depuis l'aide.

   Règle de rédaction tenue ici : chaque texte décrit une manipulation qui a été faite et vue
   dans le CRM. Rien n'est promis, rien n'est inventé.

   Espace de données : D.reglages.aide = { visite: 'faite' | 'passee', quand: <ms> }.
   Rien d'autre n'est écrit nulle part. */
(function () {
  'use strict';
  if (!window.CRM) return;

  const MAX_Q = 120;   /* longueur de la recherche gardée */

  /* ---------- l'aide par tâche ---------- */
  /* l : libellés des liens « Ouvrir … », tous vers une vue qui existe dans l'app. */
  const SUJETS = [
    { id: 'entrer', titre: 'Entrer mes clients', reps: [
      { q: 'Comment j’ajoute un client ?',
        r: 'Clique sur « + Contact », en haut à droite du Tableau, du Pipeline ou de Contacts. Seul le nom est obligatoire. Tu peux mettre l’e-mail, le téléphone ou l’Instagram dans le même champ : le CRM reconnaît lequel c’est. Dès que tu valides, sa fiche s’ouvre.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'J’ai déjà ma liste dans un fichier',
        r: 'Page Contacts, bouton « Importer un CSV ». Un écran te montre chaque colonne lue et ce que le CRM va en faire. Tu corriges ce qui ne va pas, puis tu lances l’import. Rien n’entre avant ta validation.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'Le CRM me dit que le contact existe déjà',
        r: 'Il compare l’e-mail, le téléphone et l’Instagram. Tu peux créer quand même, ou ouvrir la fiche existante. Sur la page Contacts, le bouton « Doublons » regroupe les fiches qui se ressemblent et propose de les fusionner.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'Retrouver un contact vite',
        r: 'Tape la touche / ou ⌘K depuis n’importe quelle page : la recherche s’ouvre, les flèches choisissent, Entrée ouvre la fiche.',
        l: [] },
      { q: 'Quelqu’un ne veut plus être contacté',
        r: 'Ouvre sa fiche et coche « Désinscrit (ne plus contacter) ». Son e-mail, son téléphone et son Instagram entrent dans la liste des désinscrits des Réglages, et un import futur ignorera ses lignes.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Il me manque un champ dans la fiche',
        r: 'Réglages, bloc « Personnalisation de ton CRM » : écris le nom du champ, choisis son type, « Ajouter ». Il apparaît aussitôt dans toutes les fiches.',
        l: [['#/reglages', 'Ouvrir Réglages']] } ] },

    { id: 'affaires', titre: 'Suivre mes affaires', reps: [
      { q: 'Où en est chaque affaire ?',
        r: 'Page Pipeline : une colonne par étape, de la première demande à la vente. En haut de chaque colonne, le nombre d’affaires et leur total.',
        l: [['#/pipeline', 'Ouvrir le Pipeline']] },
      { q: 'Faire avancer une affaire',
        r: 'Glisse la carte dans la colonne suivante, ou utilise le petit menu sous la carte. Dans la fiche, le menu « Étape » fait la même chose. Un message « Annuler » reste quelques secondes si tu t’es trompé.',
        l: [['#/pipeline', 'Ouvrir le Pipeline']] },
      { q: 'Mettre un montant sur une affaire',
        r: 'Dans la fiche, champ « Valeur » et sa devise. Le Tableau additionne les affaires ouvertes et laisse de côté celles qui sont terminées, perdues ou dont le devis a expiré.',
        l: [['#/tableau', 'Ouvrir le Tableau']] },
      { q: 'Filtrer mes contacts et garder le filtre',
        r: 'Page Contacts : les menus du haut filtrent par étape, métier, pays, source. Une fois filtré, « Enregistrer cette liste » la garde ; elle revient ensuite en un clic. « Tout afficher » enlève les filtres.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'J’ai deux activités différentes',
        r: 'Réglages, bloc « Personnalisation de ton CRM » : écris le nom d’un deuxième pipeline et ajoute-le. Un menu apparaît alors en haut du Pipeline, et la fiche gagne un menu « Pipeline » pour déplacer un contact de l’un à l’autre. Aucun contact n’est perdu.',
        l: [['#/reglages', 'Ouvrir Réglages'], ['#/pipeline', 'Ouvrir le Pipeline']] },
      { q: 'Mes étapes ne portent pas les bons noms',
        r: 'Réglages, bloc « Personnalisation de ton CRM » : chaque étape a un champ de nom. Change-le, et le nouveau nom s’affiche partout — Pipeline, fiches, listes. Les données ne bougent pas, seul le mot change.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Mes prospects pas encore engagés',
        r: 'Ils ne sont pas dans le Pipeline mais sur la page « À contacter » : tu choisis un pays, puis une ville, puis un corps de métier. Dès qu’un prospect répond, il passe dans le Pipeline. Si tu ne prospectes pas, tu peux masquer cette page dans Réglages.',
        l: [['#/prospection', 'Ouvrir À contacter']] },
      { q: 'Noter pourquoi j’ai perdu',
        r: 'Passe le contact à l’étape « Perdu » : un champ « Motif de perte » apparaît dans sa fiche (prix, pas le bon moment, concurrent…). Les tâches ouvertes de ce contact se ferment toutes seules.',
        l: [['#/analytics', 'Ouvrir Analytics']] } ] },

    { id: 'oublier', titre: 'Ne rien oublier', reps: [
      { q: 'Qu’est-ce que je dois faire aujourd’hui ?',
        r: 'Le Tableau ouvre sur le bloc « Aujourd’hui ». La page Tâches range tout en trois piles : en retard, aujourd’hui, à venir. La pastille à côté de « Tâches » dans le menu compte ce qui est dû aujourd’hui.',
        l: [['#/taches', 'Ouvrir Tâches']] },
      { q: 'Ajouter une tâche',
        r: 'Page Tâches, ligne « Nouvelle tâche » : ce qu’il faut faire, le client (facultatif), la date, « Ajouter ». Dans l’Agenda, le « + » d’un jour ouvre la même saisie avec cette date déjà mise.',
        l: [['#/taches', 'Ouvrir Tâches'], ['#/agenda', 'Ouvrir l’Agenda']] },
      { q: 'Reporter ou terminer une tâche',
        r: 'La coche à gauche la termine. « +1 j » la repousse à demain. La croix la supprime. Les tâches terminées restent visibles un moment en bas de la page Tâches.',
        l: [['#/taches', 'Ouvrir Tâches']] },
      { q: 'Qui est en train d’être oublié ?',
        r: 'Page Suivi : les relances en retard, les contacts actifs sans rien depuis sept jours, et ceux qui n’ont aucune prochaine action. « Relancer demain » pose la tâche en un clic.',
        l: [['#/suivi', 'Ouvrir Suivi']] },
      { q: 'Relancer un client sans le harceler',
        r: 'Dans sa fiche, « Démarrer les relances » pose la première relance dans deux jours. Dès que tu la coches, la deuxième se pose deux jours plus tard. Il n’y en a jamais plus de deux, et un contact désinscrit ou perdu est refusé.',
        l: [['#/suivi', 'Ouvrir Suivi']] },
      { q: 'Noter un appel',
        r: 'Bouton « ☎ Noter un appel » dans la fiche, sur la page Appels ou sur « À contacter ». Tu notes le sens, la durée, le résultat et ce qui s’est dit. Selon le résultat, le CRM crée tout seul la tâche de rappel et peut faire avancer l’étape.',
        l: [['#/appels', 'Ouvrir Appels']] } ] },

    { id: 'devis', titre: 'Faire un devis, une facture', reps: [
      { q: 'À faire une fois, avant le premier devis',
        r: 'Réglages, bloc « Devis et factures : ton entreprise » : nom commercial, adresse, e-mail, téléphone, logo. Ces informations s’impriment en haut de chaque devis et de chaque facture.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Créer un devis',
        r: 'Ouvre la fiche du client, bloc « Devis et paiements », bouton « Créer le devis ». Tu remplis les lignes (libellé, quantité, prix), la remise et la TVA si tu en as. L’aperçu se refait à chaque frappe. « Enregistrer » donne au devis son numéro et le pose sur la fiche.',
        l: [['#/devis', 'Ouvrir Devis']] },
      { q: 'Avoir mes prix sous la main',
        r: 'Réglages, bloc « Catalogue » : « + Article » pour chaque produit ou prestation, avec son prix. Dans l’éditeur de devis, le bouton « Catalogue » ouvre la liste et « Insérer » met l’article en ligne, prix compris. Tu peux aussi importer tes articles en CSV.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Transformer un devis en facture',
        r: 'Sur la ligne du devis, bouton « → Facture ». Une facture s’ouvre, déjà rattachée au devis, et par défaut sur l’acompte. Tu l’ajustes, tu enregistres, elle prend son propre numéro.',
        l: [['#/devis', 'Ouvrir Devis']] },
      { q: 'Suivre mes devis',
        r: 'Page Devis : ceux en attente de réponse, ceux signés, le taux de signature sur les devis tranchés, et ce qui reste à encaisser. Un devis dont la validité est passée est marqué « Expiré ».',
        l: [['#/devis', 'Ouvrir Devis']] },
      { q: 'Noter un acompte, un solde',
        r: 'Dans la fiche, bloc « Devis et paiements » : le montant de l’acompte et du solde, et les cases « Devis signé », « Acompte reçu », « Solde reçu ». Le Tableau et la page Devis recalculent ce qui reste dû.',
        l: [['#/devis', 'Ouvrir Devis']] },
      { q: 'Me faire payer',
        r: 'Réglages, bloc « Encaissement » : colle l’adresse d’un lien de paiement que tu as créé chez toi (ta banque, Stripe, PayPal, CMI). Le CRM n’en crée aucun, n’encaisse rien et n’envoie rien : il copie le lien et prépare le message, c’est toi qui envoies.',
        l: [['#/reglages', 'Ouvrir Réglages']] } ] },

    { id: 'contrat', titre: 'Faire signer un contrat', reps: [
      { q: 'Préparer mes modèles',
        r: 'Réglages, bloc « Contrats : modèles et signature ». Trois modèles sont livrés : prestation de service, acompte et échéancier, confidentialité. « Éditer le corps » ouvre le texte pour l’adapter à ton métier. Relis-les avant de les envoyer à un client.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Créer le contrat d’un client',
        r: 'Dans sa fiche, bloc « Contrats » : choisis le modèle dans le menu, puis « Créer le contrat ». Le contrat s’ouvre rempli avec le nom du client, son adresse et le montant de la fiche. L’onglet « Aperçu » montre la page telle qu’elle sortira. « Enregistrer » lui donne son numéro ; il part en brouillon.',
        l: [] },
      { q: 'Le faire signer',
        r: 'Dans l’éditeur, section « Signature » : le client tape son nom, ou le dessine au doigt sur la zone prévue. « Signer le contrat » le verrouille. Le contrat passe en « Signé », il devient lecture seule, et une empreinte SHA-256 du texte signé est enregistrée : si le texte changeait, l’empreinte ne correspondrait plus. Pour repartir d’un contrat signé, duplique-le.',
        l: [] },
      { q: 'Suivre où il en est',
        r: 'Sur la ligne du contrat : « Ouvrir » (ou « Voir » s’il est signé), « Dupliquer », « Imprimer », et pour un brouillon « Marquer envoyé » et « Marquer refusé ». Si le contact a un e-mail, « Préparer un message » ouvre un brouillon dans ta messagerie : rien n’est envoyé sans toi.',
        l: [] },
      { q: 'Le lieu de signature',
        r: 'Réglages, dans le même bloc : « Lieu de signature ». Il s’écrit dans le pied de chaque contrat.',
        l: [['#/reglages', 'Ouvrir Réglages']] } ] },

    { id: 'agenda', titre: 'Remplir mon agenda', reps: [
      { q: 'Fixer un rendez-vous',
        r: 'Dans la fiche du client, bloc « Rendez-vous » : la date et l’heure, où (boutique, visio, téléphone, chez le client), l’objet. Le rendez-vous apparaît aussitôt dans l’Agenda et sur le Tableau.',
        l: [['#/agenda', 'Ouvrir l’Agenda']] },
      { q: 'Voir ma semaine',
        r: 'Page Agenda : les sept jours, avec les rendez-vous et les tâches. Les boutons du haut changent de semaine. Les tâches en retard sont rassemblées au-dessus.',
        l: [['#/agenda', 'Ouvrir l’Agenda']] },
      { q: 'Mettre mes rendez-vous dans mon téléphone',
        r: 'Dans la fiche, « Ajouter à mon agenda » télécharge le rendez-vous en fichier .ics : tu l’ouvres et il entre dans ton agenda habituel. Sur la page Agenda, « Exporter tous mes RDV » fait le même fichier pour tous ceux à venir.',
        l: [['#/agenda', 'Ouvrir l’Agenda']] },
      { q: 'Rappeler le client avant le rendez-vous',
        r: 'Réglages, bloc « Rappels de rendez-vous » : coche « Activer les rappels », choisis les délais (24 h et 2 h par défaut) et le canal, puis « Enregistrer ». Les messages à envoyer s’affichent alors sur l’Agenda, dans « Rappels à envoyer » : tu copies, tu ouvres WhatsApp ou l’e-mail, et c’est toi qui envoies. Rien ne part tout seul.',
        l: [['#/reglages', 'Ouvrir Réglages'], ['#/agenda', 'Ouvrir l’Agenda']] },
      { q: 'Après le rendez-vous',
        r: 'Dans la fiche : « Rendez-vous tenu » le classe et fait avancer l’étape, « Pas venu » prévoit une relance pour le lendemain. Une fois l’heure passée, deux boutons « Venu » et « Absent » notent la présence ; ton taux d’absence se lit sur l’Agenda.',
        l: [['#/agenda', 'Ouvrir l’Agenda']] } ] },

    { id: 'automatiser', titre: 'Automatiser mes relances', reps: [
      { q: 'Qu’est-ce qu’une automatisation ici ?',
        r: 'Une règle « Quand… Si… Alors… ». Elle crée des tâches, des notes et des tags. Elle n’envoie jamais de message : c’est toujours toi qui envoies.',
        l: [['#/automatisations', 'Ouvrir Automatisations']] },
      { q: 'Huit règles sont déjà écrites',
        r: 'Page Automatisations : relance de devis, relance d’un prospect contacté, rendez-vous manqué, accueil d’un client qui signe, demande d’avis, réveil d’un contact inactif, réponse sous une heure à un nouveau lead, fin d’hébergement. Elles arrivent toutes désactivées ; l’interrupteur à gauche en allume une.',
        l: [['#/automatisations', 'Ouvrir Automatisations']] },
      { q: 'L’essayer avant de l’activer',
        r: 'Bouton « Tester » sur la règle, ou « Tester sur un contact » en haut de la page. C’est une simulation : le CRM te montre ce qui se passerait, sans rien écrire et sans créer de tâche.',
        l: [['#/automatisations', 'Ouvrir Automatisations']] },
      { q: 'Écrire ma propre règle',
        r: '« + Nouvelle règle » : tu choisis le déclencheur (une étape change, un contact est créé, un tag est ajouté, un appel est noté, aucune activité depuis N jours, un devis expire…), puis les conditions, puis les actions. Elle naît désactivée : tu la testes, puis tu l’allumes.',
        l: [['#/automatisations', 'Ouvrir Automatisations']] },
      { q: 'Savoir ce qu’elles ont fait',
        r: 'En bas de la page, « Journal d’exécution » : chaque passage, la règle, le contact, et si c’était fait, bloqué par une sécurité, ou en erreur. Le bloc « Sécurités intégrées » dit ce qu’elles ne feront jamais.',
        l: [['#/automatisations', 'Ouvrir Automatisations']] },
      { q: 'Préparer mes textes une fois pour toutes',
        r: 'Réglages, bloc « Messages types » : tes textes de relance, de confirmation, de rendez-vous. Dans une fiche, « ✎ Message type » les remplit avec le nom du client et ouvre WhatsApp ou l’e-mail. Tu relis avant d’envoyer.',
        l: [['#/reglages', 'Ouvrir Réglages']] } ] },

    { id: 'equipe', titre: 'Travailler à plusieurs', reps: [
      { q: 'Ajouter quelqu’un',
        r: 'Réglages, bloc « Équipe » : écris son nom, « + Ajouter un membre ». Le premier membre est le patron ; les suivants arrivent en commercial. Tu peux changer leur rôle dans la même liste.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'À quoi servent les trois rôles ?',
        r: 'Patron : il voit et modifie tout. Commercial : il ne voit que les contacts qui lui sont attribués et ceux que personne ne suit encore. Lecture seule : il voit tout, mais tous les boutons de modification sont éteints.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Dire qui je suis',
        r: 'Réglages, bloc « Équipe », menu « Je suis ». C’est ce choix qui décide de ce que ce navigateur affiche et autorise. Dès qu’il y a deux membres, les rôles s’appliquent.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Donner un client à quelqu’un',
        r: 'Dans la fiche, menu « Attribué à » (il apparaît dès qu’il y a deux membres). Pour en donner plusieurs d’un coup : page Contacts, coche les lignes, puis « Attribuer à… » dans la barre de sélection.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'Répondre à tout le monde sans rien perdre',
        r: 'Page Boîte : un seul fil avec qui attend une réponse, qui n’est pas lu, et qui est sans réponse depuis plus de trois jours. « Réponse rapide » propose des textes courts que tu règles dans Réglages. Rien n’est envoyé automatiquement : le brouillon s’ouvre, tu envoies.',
        l: [['#boite', 'Ouvrir la Boîte']] } ] },

    { id: 'sauvegarde', titre: 'Mettre mes données à l’abri', reps: [
      { q: 'Où sont mes données ?',
        r: 'Avec un compte, elles sont enregistrées en ligne dans ton espace, avec un historique automatique. Sans compte, elles restent dans ce navigateur, sur cet ordinateur. Le haut de la page Réglages te dit dans quel cas tu es.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Télécharger une sauvegarde',
        r: 'Réglages, bloc « Sauvegarde », bouton « Télécharger une sauvegarde complète » : un fichier .json avec tout, contacts, tâches, historique et réglages. Garde-le ailleurs que sur cet ordinateur. Le titre du bloc affiche la date de la dernière sauvegarde et passe en alerte au-delà de sept jours.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Remettre une sauvegarde',
        r: 'Même bloc, « Restaurer une sauvegarde » : choisis le fichier .json téléchargé plus tôt. Il remplace ce qui est là. Fais-en une avant, au cas où.',
        l: [['#/reglages', 'Ouvrir Réglages']] },
      { q: 'Sortir mes contacts pour ailleurs',
        r: '« Exporter les contacts (CSV) » dans les Réglages, ou « Exporter » sur la page Contacts. Le fichier s’ouvre dans n’importe quel tableur.',
        l: [['#/contacts', 'Ouvrir Contacts']] },
      { q: 'Garder la trace de tout ce qui s’est passé',
        r: 'Page Analytics, bloc « Journal de l’espace » en bas : chaque événement du CRM, avec une recherche et « Exporter le journal » en CSV.',
        l: [['#/analytics', 'Ouvrir Analytics']] } ] }
  ];

  /* ---------- l'aide de chaque page ---------- */
  /* clé = nom de vue émis par app.js ; sujet = sujet de la page d'aide à ouvrir ensuite. */
  const PAGES = {
    tableau: { nom: 'Tableau', sujet: 'oublier', texte: 'Ta journée en une page : ce qui est à faire aujourd’hui, l’activité récente, l’argent attendu, les prochains rendez-vous et l’état du pipeline.', points: [
      '« + Contact » en haut à droite ajoute un client.',
      '« ⌕ Rechercher » (ou la touche /) retrouve n’importe quelle fiche.',
      'Un clic sur une ligne ouvre la fiche du client.'] },
    pipeline: { nom: 'Pipeline', sujet: 'affaires', texte: 'Tes affaires en cours, une colonne par étape.', points: [
      'Glisse une carte dans une autre colonne pour changer son étape.',
      'Le petit menu sous une carte fait la même chose sans glisser.',
      'Les menus du haut filtrent par source et par pays.'] },
    contacts: { nom: 'Contacts', sujet: 'entrer', texte: 'Tout le monde, avec les filtres et les imports.', points: [
      '« Importer un CSV » ouvre l’écran de correspondance des colonnes avant d’écrire quoi que ce soit.',
      'Filtre, puis « Enregistrer cette liste » pour la retrouver en un clic.',
      'Coche des lignes pour agir sur plusieurs contacts à la fois.',
      '« Doublons » regroupe les fiches qui se ressemblent.'] },
    contact: { nom: 'Fiche du client', sujet: 'affaires', texte: 'Tout ce que tu sais de lui, et tout ce qu’il reste à faire.', points: [
      'Le menu « Étape » le fait avancer ; un message « Annuler » reste quelques secondes.',
      'Bloc « Rendez-vous » pour fixer la date, bloc « Tâches et relances » pour prévoir la suite.',
      'Bloc « Devis et paiements » pour le devis, la facture et l’acompte.',
      '« Enregistrer la note » garde ce qui s’est dit dans l’Historique.'] },
    taches: { nom: 'Tâches', sujet: 'oublier', texte: 'Tout ce que tu dois faire, en trois piles : en retard, aujourd’hui, à venir.', points: [
      '« Nouvelle tâche » en haut : quoi, pour quel client, quand.',
      'La coche termine, « +1 j » repousse à demain, la croix supprime.'] },
    devis: { nom: 'Devis', sujet: 'devis', texte: 'Tous les devis envoyés, leur échéance et ce qui a été payé.', points: [
      'Un devis se crée depuis la fiche du client, bloc « Devis et paiements ».',
      '« Expiré » veut dire que la validité du devis est passée.',
      'Le taux de signature ne compte que les devis tranchés.'] },
    prospection: { nom: 'À contacter', sujet: 'entrer', texte: 'Tes prospects pas encore engagés : pays, puis ville, puis corps de métier.', points: [
      'Deux onglets : à contacter, et contactés sans réponse.',
      '« ☎ Appel » note l’appel, « Contacté » fait passer le prospect dans l’autre onglet.',
      'Cette page peut être masquée dans Réglages si tu ne prospectes pas.'] },
    appels: { nom: 'Appels', sujet: 'oublier', texte: 'Le journal de tes appels et ceux qu’il te reste à passer.', points: [
      '« ☎ Noter un appel » : sens, durée, résultat, ce qui s’est dit.',
      'Selon le résultat, la tâche de rappel se crée toute seule.',
      'Cette page peut être masquée dans Réglages.'] },
    suivi: { nom: 'Suivi', sujet: 'oublier', texte: 'Le filet : personne ne doit tomber entre les mailles.', points: [
      'Relances en retard, oubliés depuis sept jours, actifs sans prochaine action.',
      '« Relancer demain » pose la tâche en un clic.',
      '« Les 7 prochains jours » montre ce qui arrive.'] },
    agenda: { nom: 'Agenda', sujet: 'agenda', texte: 'Ta semaine : rendez-vous et tâches.', points: [
      'Le « + » d’un jour ajoute une tâche à cette date.',
      '« Exporter tous mes RDV » fait un fichier .ics pour ton agenda habituel.',
      'Un rendez-vous se fixe dans la fiche du client, bloc « Rendez-vous ».'] },
    analytics: { nom: 'Analytics', sujet: 'sauvegarde', texte: 'Ce que disent tes données : entonnoir, activité par semaine, métiers, sources.', points: [
      'Tout est calculé à partir de l’étape actuelle de chaque contact.',
      'En bas, « Journal de l’espace » garde la trace de tout, avec export CSV.'] },
    automatisations: { nom: 'Automatisations', sujet: 'automatiser', texte: 'Des règles « Quand… Si… Alors… ». Elles créent des tâches, des notes et des tags, jamais un envoi.', points: [
      'Huit règles sont livrées, toutes désactivées. L’interrupteur en allume une.',
      '« Tester » simule sans rien écrire.',
      '« + Nouvelle règle » pour écrire la tienne.'] },
    reglages: { nom: 'Réglages', sujet: 'sauvegarde', texte: 'Ton CRM à ta main : étapes, champs, devises, modèles, équipe, sauvegarde.', points: [
      '« Personnalisation de ton CRM » renomme les étapes et ajoute des champs.',
      '« Devis et factures : ton entreprise » à remplir avant ton premier devis.',
      '« Sauvegarde » pour télécharger ou restaurer un fichier complet.',
      '« Équipe » pour ajouter des personnes et leur rôle.'] },
    boite: { nom: 'Boîte', sujet: 'equipe', texte: 'Un seul fil : qui attend une réponse, et tout l’historique d’un contact au même endroit.', points: [
      'Les filtres du haut : tout, à répondre, non lus, sans réponse depuis plus de trois jours.',
      '« Réponse rapide » ouvre un brouillon ; c’est toi qui envoies.',
      'Les contacts désinscrits sont exclus.'] }
  };

  /* ---------- vidéos de prise en main ---------- */
  /* Trois vidéos (videos/), titres tirés des scripts registre/pub-crm/demo/script-demo-v4-video-1..3.md.
     Lecteur preload="none" + affiche : rien n'est téléchargé tant qu'on ne clique pas sur Lecture, et elles ne sont
     dans le DOM que sur la page Aide. Jamais de lecture automatique. sw.js les laisse passer sans les mettre en cache.
     Bilingue : le lecteur prend la langue de l'interface (WKI18N.langue). Une version anglaise s'ajoute en déposant
     videos/topmove-video-N-en.mp4 (+ affiche topmove-video-N-en.jpg) puis en passant `en: true` ci-dessous ; tant
     qu'elle manque, l'interface anglaise lit la version française. Les textes sont traduits par i18n (complements.tsv). */
  const VIDEOS = [
    { n: 1, duree: '3:17', en: false, titre: 'Votre journée et vos clients', sections: 'Tableau, Pipeline, Contacts et fiche client, Tâches, Aujourd’hui' },
    { n: 2, duree: '3:12', en: false, titre: 'Messages, prospection, devis et agenda', sections: 'Boîte, À contacter, Devis, Agenda' },
    { n: 3, duree: '3:43', en: false, titre: 'Appels, suivi, automatisations et chiffres', sections: 'Appels, Suivi, Automatisations, Analytics, TopMove sur le téléphone' }
  ];
  /* Page de l'app → vidéo qui la montre (Réglages n'est dans aucune). */
  const VIDEO_DE_PAGE = { tableau: 1, pipeline: 1, contacts: 1, contact: 1, taches: 1,
    boite: 2, prospection: 2, devis: 2, agenda: 2, appels: 3, suivi: 3, automatisations: 3, analytics: 3 };
  /* Langue du fichier lu : celle de l'interface si la version existe, sinon le français. */
  const langueVideo = v => (window.WKI18N && window.WKI18N.langue === 'en' && v.en) ? 'en' : 'fr';
  const fichierVideo = (v, ext) => 'videos/topmove-video-' + v.n + '-' + langueVideo(v) + '.' + ext;
  function htmlVideos() {
    return '<section class="bloc ai-videos" id="aide-videos" data-aide-videos>' +
      '<h2>Vidéos de prise en main</h2><p class="ai-videos__intro">Trois vidéos de 3 à 4 minutes qui passent chaque section du menu, dans l’ordre, sur un espace de démonstration.</p>' +
      '<div class="ai-videos__grille">' + VIDEOS.map(v =>
        '<figure class="ai-video" id="aide-video-' + v.n + '">' +
          '<video controls preload="none" playsinline lang="' + langueVideo(v) + '" poster="' + fichierVideo(v, 'jpg') + '" src="' + fichierVideo(v, 'mp4') + '" aria-label="' + esc(v.titre) + '"></video>' +
          '<figcaption><b class="ai-video__t"><span>Vidéo ' + v.n + '</span> · <span>' + v.titre + '</span></b>' +
          '<span class="ai-video__s">' + v.sections + '</span>' +
          '<span class="mono ai-video__m" translate="no">' + v.duree + '</span></figcaption></figure>').join('') + '</div></section>';
  }

  /* ---------- la visite guidée ---------- */
  /* Chaque étape désigne un élément qui existe vraiment sur le Tableau d'un espace vide. */
  const VISITE = [
    { cible: '#vue .tete [data-nouveau]', titre: '1 · Entre ton premier client',
      texte: 'Ce bouton ouvre une fiche vide. Seul le nom est obligatoire. Tu le trouves aussi sur le Pipeline et sur Contacts.' },
    { cible: '.nav__liens a[data-r="contacts"]', titre: '2 · Tous tes contacts',
      texte: 'La liste complète, avec les filtres. C’est aussi d’ici que tu importes un fichier CSV.' },
    { cible: '.nav__liens a[data-r="pipeline"]', titre: '3 · Fais avancer tes affaires',
      texte: 'Une colonne par étape. Tu glisses la carte du client d’une colonne à l’autre, et le CRM garde la trace du changement.' },
    { cible: '.nav__liens a[data-r="taches"]', titre: '4 · Ne rien oublier',
      texte: 'Tes tâches et tes relances. La pastille compte ce qui est dû aujourd’hui. La page Suivi repère les clients laissés de côté.' },
    { cible: '#vue [data-aide-vue]', titre: '5 · Ce « ? » répond sur place',
      texte: 'Il est dans le titre de chaque page et ouvre l’aide de cette page. L’aide complète, rangée par tâche, est sur la page Aide.' }
  ];

  /* ---------- état du module ---------- */
  const A = { q: '', visite: -1, videos: null, surAide: false };   /* visite : -1 = éteinte, sinon l'index de l'étape ; videos : bloc vidéos affiché */

  /* ---------- nos données : validées ici, nettoyerReglages() d'app.js ne les connaît pas ---------- */
  function reglagesOk() {
    if (typeof D === 'undefined' || !D || typeof D !== 'object') return null;
    if (!D.reglages || typeof D.reglages !== 'object' || Array.isArray(D.reglages)) D.reglages = {};
    return D.reglages;
  }
  function etatAide() {
    const r = reglagesOk(), a = r ? r.aide : null, out = { visite: '', quand: 0 };
    if (!a || typeof a !== 'object' || Array.isArray(a)) return out;
    if (a.visite === 'faite' || a.visite === 'passee') out.visite = a.visite;
    const q = Number(a.quand);
    if (Number.isFinite(q) && q > 0 && q < 4e12) out.quand = q;
    return out;
  }
  function ecrireVisite(valeur) {
    const r = reglagesOk(); if (!r) return;
    r.aide = { visite: valeur === 'faite' ? 'faite' : 'passee', quand: Date.now() };
    if (typeof sauver === 'function') sauver();
  }
  /* Appelé au chargement : une valeur corrompue est remise d'aplomb sans faire planter l'app. */
  function reparer() {
    const r = reglagesOk(); if (!r) return;
    if (r.aide === undefined) return;
    const e = etatAide();
    if (e.visite) r.aide = { visite: e.visite, quand: e.quand || Date.now() };
    else delete r.aide;
  }

  const espaceVide = () => {
    if (typeof D === 'undefined' || !D) return false;
    return !(Array.isArray(D.contacts) && D.contacts.length) && !(Array.isArray(D.taches) && D.taches.length);
  };
  const monHash = () => /^#\/?aide(\/|$)/.test(location.hash);
  const sel = (s, r) => (r || document).querySelector(s);

  /* ---------- page d'aide ---------- */
  /* Module éteint dans Réglages : app.js renverrait sur le Tableau sans rien dire. On l'explique à la place du lien. */
  const MODULES_LIENS = { '#/prospection': ['prospection', 'Prospection (page À contacter)'], '#/appels': ['appels', 'Journal des appels'] };
  function moduleEteint(h) {
    const m = MODULES_LIENS[h];
    try { return m && typeof modules === 'function' && modules()[m[0]] === false ? m[1] : ''; } catch (e) { return ''; }
  }
  function htmlRep(sujetId, i, rep) {
    const liens = rep.l.map(([h, lib]) => {
      const eteint = moduleEteint(h);
      return eteint ? '<p class="ai-eteint">Le module « ' + eteint + ' » est éteint : rallume-le dans <a href="#/reglages">Réglages</a>, rubrique « Modules ».</p>'
        : '<a class="btn btn--petit" href="' + h + '">' + lib + '</a>';
    }).join('');
    return '<div class="ai-rep" data-ai-rep="' + sujetId + '-' + i + '">' +
      '<b class="ai-rep__q">' + rep.q + '</b>' +
      '<p class="ai-rep__r">' + rep.r + '</p>' +
      (liens ? '<div class="actions ai-rep__l">' + liens + '</div>' : '') + '</div>';
  }
  function htmlPage() {
    const nb = SUJETS.reduce((n, s) => n + s.reps.length, 0);
    return '<div class="tete"><div><h1>Aide</h1><p>' + nb + ' réponses, rangées par ce que tu veux faire. Chaque réponse dit où cliquer.</p></div>' +
      '<div class="actions"><button type="button" class="btn" data-aide-visite-debut>Revoir la visite guidée</button></div></div>' +
      '<div class="ai-chercher"><input class="champ" type="search" data-aide-q value="' + esc(A.q) + '" placeholder="Chercher dans l’aide : devis, relance, sauvegarde…" aria-label="Chercher dans l’aide">' +
      '<p class="mono ai-compte" data-aide-compte></p></div>' +
      '<div class="ai-sommaire"><a class="btn btn--petit btn--lime" href="#/aide" data-aide-vers="videos">Vidéos de prise en main</a>' +
      SUJETS.map(s => '<a class="btn btn--petit" href="#/aide" data-aide-vers="' + s.id + '">' + s.titre + '</a>').join('') + '</div>' +
      htmlVideos() +
      '<div data-aide-liste>' + SUJETS.map(s => '<section class="bloc ai-sujet" id="aide-' + s.id + '" data-ai-sujet="' + s.id + '"><h2>' + s.titre + '</h2>' +
        '<div class="ai-reps">' + s.reps.map((r, i) => htmlRep(s.id, i, r)).join('') + '</div></section>').join('') +
      '<p class="vide ai-rien" data-aide-rien hidden>Aucune réponse ne contient ces mots. Essaie un seul mot : devis, relance, import, sauvegarde, équipe.</p></div>' +
      '<p class="vide ai-pied">Le bouton « ? » dans le titre de chaque page donne l’aide de cette page.</p>';
  }
  function rendre() {
    const v = sel('#vue'); if (!v) return;
    /* Nouveau rendu de la page Aide (fusion venue d'un autre appareil…) : le bloc vidéos déjà affiché est
       remis tel quel, dans la même tâche, pour qu'une vidéo en cours ne s'arrête pas. */
    const garde = A.surAide && A.videos ? A.videos : null;
    v.innerHTML = htmlPage();
    if (garde) { const neuf = sel('[data-aide-videos]', v); if (neuf && neuf !== garde) neuf.replaceWith(garde); }
    A.videos = sel('[data-aide-videos]', v); A.surAide = true;
    /* La vue « aide » est inconnue d'app.js : il a enlevé la marque à tous les liens, on la remet. */
    document.querySelectorAll('.nav__liens a').forEach(a => {
      const on = a.dataset.r === 'aide';
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    filtrer();
  }
  /* Recherche insensible aux accents, à la casse et à l'apostrophe typographique (« equipe » trouve « Équipe »). */
  const plat = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  /* Filtre sans réécrire la page : la saisie ne perd pas le focus. */
  function filtrer() {
    const zone = sel('[data-aide-liste]'); if (!zone) return;
    const q = plat(A.q.trim());
    let vus = 0;
    SUJETS.forEach(s => {
      const sec = sel('[data-ai-sujet="' + s.id + '"]', zone); if (!sec) return;
      let n = 0;
      s.reps.forEach((rep, i) => {
        const el = sel('[data-ai-rep="' + s.id + '-' + i + '"]', sec); if (!el) return;
        const ok = !q || plat(s.titre + ' ' + rep.q + ' ' + rep.r).includes(q);
        el.hidden = !ok;
        if (ok) n++;
      });
      sec.hidden = !n;
      vus += n;
    });
    const rien = sel('[data-aide-rien]', zone); if (rien) rien.hidden = !!vus;
    const vid = sel('[data-aide-videos]'); if (vid) vid.hidden = !!q;   /* pendant une recherche, seules les réponses restent */
    const cpt = sel('[data-aide-compte]');
    if (cpt) cpt.textContent = q ? (vus + ' réponse' + (vus > 1 ? 's' : '') + ' sur « ' + A.q.trim() + ' »') : '';
  }

  /* ---------- bouton « ? » et panneau de la page ---------- */
  function injecterBouton(vue) {
    const v = sel('#vue'); if (!v || monHash()) return;
    const p = PAGES[vue]; if (!p) return;
    const h1 = v.querySelector('h1'); if (!h1 || h1.querySelector('[data-aide-vue]')) return;
    h1.insertAdjacentHTML('beforeend', ' <button type="button" class="ai-q" data-aide-vue="' + vue + '" title="Aide de cette page" aria-label="Aide : ' + esc(p.nom) + '">?</button>');
  }
  function ouvrirPanneau(vue) {
    const p = PAGES[vue]; if (!p) return;
    const m = sel('#modale'), voile = sel('#voile'); if (!m || !voile) return;
    const s = SUJETS.find(x => x.id === p.sujet);
    /* Sur une fiche, le nom du client est une valeur saisie : esc() obligatoire. */
    let titre = p.nom;
    if (vue === 'contact' && typeof contact === 'function') {
      const c = contact((location.hash.split('/')[2] || ''));
      if (c) titre = p.nom + ' · ' + (c.entreprise || c.nom || '');
    }
    m.innerHTML = '<h2>Aide · ' + esc(titre) + '</h2>' +
      '<p class="ai-panneau__t">' + p.texte + '</p>' +
      '<ul class="ai-panneau__l">' + p.points.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      '<div class="actions">' +
      (VIDEO_DE_PAGE[vue] ? '<a class="btn" href="#/aide" data-fermer data-aide-vers="video-' + VIDEO_DE_PAGE[vue] + '">Voir la vidéo de cette page</a>' : '') +
      (s ? '<a class="btn" href="#/aide" data-fermer data-aide-vers="' + s.id + '">' + s.titre + '</a>' : '') +
      '<a class="btn" href="#/aide" data-fermer>Toute l’aide</a>' +
      '<button type="button" class="btn btn--lime" data-fermer>Fermer</button></div>';
    voile.hidden = false;
    const b = m.querySelector('[data-fermer]'); if (b) b.focus();
  }

  /* ---------- bandeau de proposition ---------- */
  function injecterProposition(vue) {
    if (vue !== 'tableau' || A.visite >= 0) return;
    if (etatAide().visite || !espaceVide()) return;
    const v = sel('#vue'), tete = v && v.querySelector('.tete');
    if (!tete || sel('.ai-propose', v)) return;
    tete.insertAdjacentHTML('afterend', '<div class="bandeau ai-propose">Première fois ici ? La visite guidée montre les cinq endroits qui servent tous les jours. ' +
      '<button type="button" class="btn btn--petit btn--lime" data-aide-visite-debut>Commencer</button>' +
      '<button type="button" class="btn btn--petit" data-aide-visite-passer>Passer</button></div>');
  }

  /* ---------- visite guidée ---------- */
  function fermerVisite() {
    A.visite = -1;
    const el = sel('[data-aide-visite]'); if (el) el.remove();
    document.documentElement.classList.remove('ai-visite-on');
  }
  function lancerVisite() {
    const el = sel('.ai-propose'); if (el) el.remove();
    if (!/^#\/?tableau(\/|$)/.test(location.hash) && location.hash !== '' && location.hash !== '#/' ) {
      /* La visite désigne des éléments du Tableau : on y va d'abord, puis on démarre au rendu. */
      A.visite = 0;
      location.hash = '#/tableau';
      return;
    }
    A.visite = 0;
    dessinerVisite();
  }
  function etapeSuivante() {
    if (A.visite < 0) return;
    if (A.visite >= VISITE.length - 1) { ecrireVisite('faite'); fermerVisite(); if (typeof toast === 'function') toast('Visite terminée · le « ? » de chaque page reste là'); return; }
    A.visite++;
    dessinerVisite();
  }
  function dessinerVisite() {
    if (A.visite < 0) return;
    /* Une étape dont l'élément n'est pas affiché est sautée : on ne montre jamais un vide. */
    let i = A.visite, cible = null;
    while (i < VISITE.length && !(cible = document.querySelector(VISITE[i].cible))) i++;
    if (!cible) { ecrireVisite('faite'); fermerVisite(); return; }
    A.visite = i;
    const e = VISITE[i];
    let el = sel('[data-aide-visite]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ai-visite';
      el.setAttribute('data-aide-visite', '');
      document.body.appendChild(el);
      document.documentElement.classList.add('ai-visite-on');
    }
    const dernier = i >= VISITE.length - 1;
    el.innerHTML = '<div class="ai-visite__voile"></div>' +
      '<div class="ai-visite__anneau" data-aide-anneau></div>' +
      '<div class="ai-visite__bulle" role="dialog" aria-modal="true" aria-label="Visite guidée" data-aide-bulle>' +
      '<b>' + e.titre + '</b><p>' + e.texte + '</p>' +
      '<div class="ai-visite__pied"><small class="mono">Étape ' + (i + 1) + ' sur ' + VISITE.length + '</small>' +
      '<span class="actions"><button type="button" class="btn btn--petit" data-aide-visite-passer>Passer</button>' +
      '<button type="button" class="btn btn--petit btn--lime" data-aide-visite-suivant>' + (dernier ? 'Terminer' : 'Suivant') + '</button></span></div></div>';
    placerVisite(cible);
  }
  function placerVisite(cible) {
    const anneau = sel('[data-aide-anneau]'), bulle = sel('[data-aide-bulle]');
    if (!anneau || !bulle || !cible) return;
    const r = cible.getBoundingClientRect(), m = 6;
    anneau.style.top = Math.max(2, r.top - m) + 'px';
    anneau.style.left = Math.max(2, r.left - m) + 'px';
    anneau.style.width = (r.width + 2 * m) + 'px';
    anneau.style.height = (r.height + 2 * m) + 'px';
    const bw = Math.min(330, window.innerWidth - 24), bh = bulle.offsetHeight || 170;
    let top = r.bottom + 14, gauche = r.left;
    if (top + bh > window.innerHeight - 10) top = Math.max(10, r.top - bh - 14);
    if (gauche + bw > window.innerWidth - 10) gauche = Math.max(10, window.innerWidth - bw - 10);
    bulle.style.width = bw + 'px';
    bulle.style.top = top + 'px';
    bulle.style.left = Math.max(10, gauche) + 'px';
  }
  function replacer() {
    if (A.visite < 0) return;
    const cible = document.querySelector(VISITE[A.visite].cible);
    if (cible) placerVisite(cible); else fermerVisite();
  }

  /* ---------- navigation : un lien « Aide » dans le panneau « Plus » ---------- */
  function navigation() {
    if (sel('.nav__liens a[data-r="aide"]')) return;
    const panneau = sel('.nav__plus-panneau'); if (!panneau) return;
    const html = '<a href="#/aide" data-r="aide"><i aria-hidden="true"><svg class="ico" viewBox="0 0 24 24" focusable="false">' +
      '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 17h.01"/>' +
      '</svg></i><span>Aide</span></a>';
    const compte = panneau.querySelector('.nav__compte');
    if (compte) compte.insertAdjacentHTML('beforebegin', html); else panneau.insertAdjacentHTML('beforeend', html);
  }

  /* ---------- un seul écouteur délégué par type (CSP : aucun onclick dans le HTML) ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-aide-vue],[data-aide-vers],[data-aide-visite-debut],[data-aide-visite-passer],[data-aide-visite-suivant]');
    if (!t) return;
    const d = t.dataset;
    if (d.aideVisiteSuivant !== undefined) { etapeSuivante(); return; }
    if (d.aideVisitePasser !== undefined) { ecrireVisite('passee'); fermerVisite(); const b = sel('.ai-propose'); if (b) b.remove(); return; }
    if (d.aideVisiteDebut !== undefined) { lancerVisite(); return; }
    if (d.aideVue !== undefined) { ouvrirPanneau(d.aideVue); return; }
    if (d.aideVers) {
      A.q = '';
      const aller = () => { const s = sel('#aide-' + d.aideVers); if (s) { s.hidden = false; s.scrollIntoView({ block: 'start' }); s.classList.add('ai-sujet--vise'); setTimeout(() => s.classList.remove('ai-sujet--vise'), 1600); } };
      if (monHash()) { const ch = sel('[data-aide-q]'); if (ch) ch.value = ''; filtrer(); aller(); }
      else setTimeout(aller, 220);   /* le lien change le hash : on vise après le rendu */
    }
  });
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (!t || !t.dataset || t.dataset.aideQ === undefined) return;
    A.q = String(t.value || '').slice(0, MAX_Q);
    filtrer();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && A.visite >= 0) { ecrireVisite('passee'); fermerVisite(); }
  });
  /* Une seule vidéo à la fois : lancer l'une met les autres en pause (play ne remonte pas : écoute en capture). */
  document.addEventListener('play', ev => {
    const t = ev.target;
    if (!t || t.tagName !== 'VIDEO' || !t.closest('[data-aide-videos]')) return;
    document.querySelectorAll('[data-aide-videos] video').forEach(x => { if (x !== t && !x.paused) x.pause(); });
  }, true);
  window.addEventListener('resize', replacer);
  window.addEventListener('scroll', replacer, { passive: true });

  /* ---------- branchements ---------- */
  navigation();
  CRM.on('chargement', reparer);
  reparer();
  CRM.on('rendu', ({ vue }) => {
    if (typeof D === 'undefined' || !D) return;
    reparer();
    if (monHash()) { rendre(); if (A.visite >= 0) fermerVisite(); return; }
    A.surAide = false; A.videos = null;   /* page quittée : le lecteur retiré s'arrête, on ne le garde pas */
    injecterBouton(vue);
    injecterProposition(vue);
    if (A.visite >= 0) dessinerVisite();
  });
  /* Filet : la vue « aide » est inconnue d'app.js. Si son route() n'a pas rendu, on rend nous-mêmes. */
  window.addEventListener('hashchange', () => { if (monHash() && !sel('[data-aide-liste]')) rendre(); });
  if (monHash() && typeof D !== 'undefined' && D && Array.isArray(D.contacts)) rendre();

  /* Lecture pour les tests : aucun effet sur les données. */
  window.Aide = {
    sujets: () => SUJETS.map(s => ({ id: s.id, titre: s.titre, reps: s.reps.length })),
    pages: () => Object.keys(PAGES),
    videos: () => VIDEOS.map(v => ({ n: v.n, src: fichierVideo(v, 'mp4'), poster: fichierVideo(v, 'jpg'), langue: langueVideo(v), duree: v.duree, titre: v.titre })),
    liens: () => [...new Set(SUJETS.flatMap(s => s.reps.flatMap(r => r.l.map(x => x[0]))))],
    visite: () => VISITE.map(v => v.cible),
    etat: () => ({ q: A.q, visite: A.visite, memoire: etatAide() }),
    rendre, filtrer,
    chercher(q) { A.q = String(q || '').slice(0, MAX_Q); const ch = sel('[data-aide-q]'); if (ch) ch.value = A.q; filtrer(); return A.q; }
  };
})();
