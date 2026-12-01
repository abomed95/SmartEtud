// Contenu de la page d'accueil publique — à faire valider par la direction du CASAF.
//
// Sources (recherche web, décembre 2026) :
//  - Carte de visite du CASAF Ali-Sabieh : téléphones, horaires, slogan.
//  - La Nation (janvier 2025) : inauguration du Centre d'Action Sociale pour l'Autonomisation
//    des Femmes d'Ali-Sabieh par le Président de la République et la Première Dame, lors de la
//    Semaine nationale de la solidarité ; programmes annoncés : formation professionnelle,
//    alphabétisation, accompagnement des femmes entrepreneures, accès au microcrédit.
//  - Ministère de la Femme et de la Famille / 50 Million African Women Speak : métiers enseignés
//    dans les CASAF (informatique, audiovisuel, couture et broderie, cuisine et pâtisserie, coiffure).
//
// Réseaux sociaux : aucun compte officiel trouvé. Renseignez les liens ci-dessous ;
// une entrée vide n'est pas affichée.

export const LANDING = {
  accroche: 'Se former, entreprendre, devenir autonome.',
  intro: 'Le Centre d\'Action Sociale et d\'Autonomisation des Femmes accueille les femmes d\'Ali-Sabieh et de sa région pour apprendre un métier, reprendre confiance et lancer leur activité.',

  piliers: [
    { titre: 'Accompagnement', texte: 'Un suivi personnalisé de chaque femme : orientation, écoute et conseils tout au long du parcours.' },
    { titre: 'Formation', texte: 'Des formations professionnelles pratiques, encadrées par des formatrices et formateurs du métier.' },
    { titre: 'Autonomisation', texte: 'Des outils pour gagner un revenu : création d\'activité, gestion et accès au financement.' },
  ],

  // Programmes annoncés lors de l'inauguration (La Nation, janvier 2025)
  services: [
    { titre: 'Formation professionnelle', texte: 'Apprendre un métier recherché, de la pratique jusqu\'à la qualification.' },
    { titre: 'Alphabétisation', texte: 'Lire, écrire et compter pour gagner en indépendance au quotidien.' },
    { titre: 'Femmes entrepreneures', texte: 'Un accompagnement spécifique pour créer et développer sa propre activité.' },
    { titre: 'Accès au microcrédit', texte: 'Une orientation vers les dispositifs de financement adaptés aux petites activités.' },
  ],

  // Affiché si l'application ne contient encore aucune filière
  formationsParDefaut: [
    { nom: 'Couture & broderie' }, { nom: 'Cuisine & pâtisserie' }, { nom: 'Coiffure' },
    { nom: 'Informatique' }, { nom: 'Audiovisuel' },
  ],

  reperes: [
    { date: 'Janvier 2025', texte: 'Inauguration du centre d\'Ali-Sabieh par le Président de la République et la Première Dame, lors de la Semaine nationale de la solidarité.' },
    { date: 'Aujourd\'hui', texte: 'Formations, accompagnement et suivi des apprenantes, désormais aussi en ligne avec l\'espace membres.' },
  ],

  contact: {
    telephones: ['+253 77 60 19 58', '+253 27 42 76 86'],
    whatsapp: '25377601958',
    adresse: 'Ali-Sabieh, République de Djibouti',
    carte: 'https://www.google.com/maps/search/?api=1&query=Ali-Sabieh%2C%20Djibouti',
    horaires: 'Du dimanche au jeudi, de 8 h à 17 h',
    email: '',
  },

  reseaux: { facebook: '', instagram: '', tiktok: '', youtube: '', x: '' },

  // Photos réelles : déposez-les dans client/public/accueil/ avec ces noms (JPEG, ~1600 px de large).
  // Tant qu'un fichier est absent, une illustration aux couleurs du centre s'affiche à la place.
  photos: {
    hero: '/accueil/hero.jpg',
    galerie: ['/accueil/galerie-1.jpg', '/accueil/galerie-2.jpg', '/accueil/galerie-3.jpg'],
  },
};
