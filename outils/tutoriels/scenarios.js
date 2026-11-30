// Scénarios des 4 tutoriels (un par espace). Chaque fonction reçoit un Studio.
async function directeur(s) {
  const p = s.page;
  await p.goto(`${process.env.BASE_URL}/login`);
  await s.card('Espace Direction', 'Tutoriel — l\'essentiel à savoir', [
    '1. Créer une filière (ex. Cuisine)', '2. Ajouter ses matières', '3. Ajouter un enseignant',
    '4. Inscrire un étudiant et créer son accès', '5. Suivre les alertes et les bulletins']);
  await s.wait(5500); await s.hideCard();

  await s.step('Connexion');
  await s.say('Connectez-vous avec l\'email et le mot de passe fournis par l\'administrateur.', 600);
  await s.login('directeur@unefd.dj', 'Directeur@2025!');
  await s.step('Tableau de bord');
  await s.say('Le tableau de bord résume les effectifs, les encaissements et les impayés de votre établissement.', 3800);

  // 1. Filière
  await s.step('Étape 1 · Créer une filière');
  await s.say('Commençons par créer une nouvelle filière : Cuisine & Restauration.', 1500);
  await s.menu('Filières');
  await s.click(p.getByRole('button', { name: /Nouvelle filière/ }), 900);
  const d1 = s.dialog();
  await s.type(d1.locator('input[name=nom]'), 'Cuisine & Restauration');
  await s.type(d1.locator('textarea[name=description]'), 'Art culinaire, hygiène et gestion de restaurant');
  await s.type(d1.locator('input[name=duree]'), '24');
  await s.say('Indiquez les niveaux de la formation (ici Licence 1 et Licence 2).', 800);
  await s.type(d1.locator('input[name="niveaux.0.nom"]'), 'Licence 1');
  await s.type(d1.locator('input[name="niveaux.1.nom"]'), 'Licence 2');
  await s.click(d1.locator('button[type=submit]'), 2000);
  await s.say('La filière est créée. Elle apparaît dans la liste.', 2200);

  // 2. Matières
  await s.step('Étape 2 · Ajouter les matières');
  await s.say('Ajoutons maintenant une matière à cette filière, avec son coefficient.', 1200);
  await s.menu('Matières');
  await s.click(p.getByRole('button', { name: /Ajouter une matière/ }), 900);
  const d2 = s.dialog();
  await s.type(d2.locator('input[name=nom]'), 'Techniques culinaires');
  await s.select(d2.locator('select[name=filiereId]'), 'Cuisine & Restauration');
  await s.type(d2.locator('input[name=coefficient]'), '3');
  await s.type(d2.locator('input[name=heuresTotal]'), '120');
  await s.say('Le coefficient sert au calcul automatique de la moyenne générale.', 1800);
  await s.click(d2.locator('button[type=submit]'), 2000);

  // 3. Enseignant
  await s.step('Étape 3 · Ajouter un enseignant');
  await s.say('Créons le compte de l\'enseignant qui assurera ce cours.', 1200);
  await s.menu('Enseignants');
  await s.click(p.getByRole('button', { name: /Ajouter un professeur/ }), 900);
  const d3 = s.dialog();
  await s.type(d3.locator('input[name=nom]'), 'Waberi');
  await s.type(d3.locator('input[name=prenom]'), 'Fatouma');
  await s.type(d3.locator('input[name=email]'), 'fatouma.waberi@unefd.dj');
  await s.type(d3.locator('input[name=specialite]'), 'Chef cuisinière');
  await s.type(d3.locator('input[name=password]'), 'Cuisine@2025!');
  await s.say('Sélectionnez les matières qu\'il enseignera : il ne pourra noter que celles-ci.', 800);
  await s.click(d3.getByRole('button', { name: 'Techniques culinaires' }), 900);
  await s.click(d3.locator('button[type=submit]'), 2000);
  await s.say('Transmettez-lui son email et son mot de passe : il le changera à la première connexion.', 2800);

  // 4. Étudiant
  await s.step('Étape 4 · Inscrire un étudiant');
  await s.say('Inscrivons un étudiant dans la nouvelle filière.', 1000);
  await s.menu('Étudiants');
  await s.click(p.getByRole('button', { name: /Inscrire un étudiant/ }), 900);
  const d4 = s.dialog();
  await s.type(d4.locator('input[name=nom]'), 'Moussa');
  await s.type(d4.locator('input[name=prenom]'), 'Ayan');
  await s.type(d4.locator('input[name=telephone]'), '+253 77 55 12 34');
  await s.select(d4.locator('select[name=sexe]'), 'Féminin');
  await s.select(d4.locator('select[name=filiereId]'), 'Cuisine & Restauration');
  await s.select(d4.locator('select[name=niveauId]'), 'Licence 1');
  await s.click(d4.locator('button[type=submit]'), 2000);
  await s.say('Le matricule est généré automatiquement. Créons maintenant son accès au portail étudiant.', 1500);
  await s.click(p.locator('tr', { hasText: 'Moussa Ayan' }).getByTitle('Créer l\'accès portail'), 900);
  const d5 = s.dialog();
  await s.type(d5.locator('input[type=email]'), 'ayan.moussa@unefd.dj');
  await s.click(d5.getByRole('button', { name: /Créer l'accès/ }), 1500);
  await s.say('Un mot de passe temporaire est généré : copiez-le et remettez-le à l\'étudiant.', 3500);
  await s.click(s.dialog().getByRole('button', { name: 'Fermer' }), 900);

  // 5. Suivi
  await s.step('Étape 5 · Alertes et bulletins');
  await s.menu('Alertes');
  await s.say('Les alertes classent les étudiants à risque de décrochage : notes, absences et paiements.', 3500);
  await s.click(p.getByRole('button', { name: /Méthode/ }), 1200);
  await s.say('Le calcul est transparent : vous savez pourquoi un étudiant est signalé.', 3000);
  await s.click(s.dialog().getByRole('button', { name: 'Fermer' }), 800);
  await s.menu('Bulletins');
  await s.say('Les bulletins et attestations se génèrent en PDF, en un clic.', 1000);
  await s.click(p.getByRole('button', { name: /Bulletin/ }).first(), 2200);

  await s.step('');
  await s.say('Une question ? Le bouton « Demander à l\'IA » est disponible sur chaque écran.', 3000);
  await s.say('', 0);
  await s.card('Vous êtes prêt !', 'Espace Direction — Aqoon UNEFD', ['Filières · Matières · Enseignants · Étudiants', 'Alertes · Bulletins · Paiements']);
  await s.wait(4000);
}

async function secretaire(s) {
  const p = s.page;
  await p.goto(`${process.env.BASE_URL}/login`);
  await s.card('Espace Secrétariat', 'Tutoriel — l\'essentiel à savoir', [
    '1. Traiter les requêtes des étudiants', '2. Enregistrer un paiement et imprimer le reçu',
    '3. Retrouver un étudiant', '4. Suivre l\'assiduité et les alertes']);
  await s.wait(5500); await s.hideCard();

  await s.step('Connexion');
  await s.login('secretariat@unefd.dj', 'Secret@2025!');
  await s.say('Votre accueil affiche les paiements du jour, les absents et les impayés.', 3500);

  await s.step('Étape 1 · Traiter une requête');
  await s.say('Les étudiants déposent leurs demandes en ligne : plus de file d\'attente au guichet.', 1200);
  await s.menu('Requêtes');
  await s.say('Les requêtes en attente s\'affichent ici. Ouvrons une demande de certificat.', 1500);
  await s.click(p.getByText('Certificat pour la CNSS'), 1200);
  const d = s.dialog();
  await s.say('Générez le document PDF officiel, puis marquez la requête comme traitée.', 1000);
  await s.click(d.getByRole('button', { name: /Générer le document PDF/ }), 1800);
  await s.select(d.locator('select[name=statut]'), 'Traitée');
  await s.type(d.locator('textarea[name=reponse]'), 'Votre certificat est prêt : téléchargez-le depuis votre espace.');
  await s.click(d.getByRole('button', { name: /Enregistrer/ }), 1800);
  await s.say('L\'étudiant voit la réponse et télécharge son document depuis son portail.', 3000);

  await s.step('Étape 2 · Enregistrer un paiement');
  await s.menu('Paiements');
  await s.click(p.getByRole('button', { name: /Nouveau paiement/ }), 900);
  const d2 = s.dialog();
  await s.say('Recherchez l\'étudiant par son nom ou son matricule.', 600);
  await s.type(d2.getByPlaceholder('Rechercher étudiant...'), 'Hassan', 1200);
  await s.click(d2.getByRole('button', { name: /Hassan Hodan/ }), 800);
  await s.type(d2.locator('input[name=montant]'), '45000');
  await s.type(d2.locator('input[name=montantPaye]'), '45000');
  await s.select(d2.locator('select[name=mois]'), 'Novembre');
  await s.select(d2.locator('select[name=typePaiement]'), 'Mobile money (D-Money, Waafi)');
  await s.type(d2.locator('input[name=description]'), 'Frais de scolarité — Semestre 2');
  await s.click(d2.locator('button[type=submit]'), 2000);
  await s.say('Le paiement est enregistré en francs Djibouti. Imprimez le reçu avec l\'icône de téléchargement.', 1200);
  await s.click(p.locator('tbody tr').first().locator('button').nth(1), 2500);

  await s.step('Étape 3 · Retrouver un étudiant');
  await s.menu('Étudiants');
  await s.type(p.getByPlaceholder(/Rechercher par nom/), 'Ougoureh', 1500);
  await s.say('L\'icône clé crée ou réinitialise l\'accès d\'un étudiant au portail.', 3000);

  await s.step('Étape 4 · Assiduité et alertes');
  await s.menu('Assiduité');
  await s.say('Toutes les absences et retards saisis par les enseignants sont centralisés ici.', 3000);
  await s.menu('Alertes');
  await s.say('Les étudiants à risque élevé sont en tête : un appel rapide peut éviter un abandon.', 3500);

  await s.step('');
  await s.say('', 0);
  await s.card('Vous êtes prêt !', 'Espace Secrétariat — Aqoon UNEFD', ['Requêtes · Paiements · Reçus', 'Étudiants · Assiduité · Alertes']);
  await s.wait(4000);
}

async function professeur(s) {
  const p = s.page;
  await p.goto(`${process.env.BASE_URL}/login`);
  await s.card('Espace Enseignant', 'Tutoriel — l\'essentiel à savoir', [
    '1. Saisir les notes d\'une évaluation', '2. Faire l\'appel', '3. Publier un cours vidéo', '4. Repérer les étudiants en difficulté']);
  await s.wait(5500); await s.hideCard();

  await s.step('Connexion');
  await s.login('ahmed.ibrahim@unefd.dj', 'Prof@2025!');
  await s.say('Votre accueil présente vos matières et la moyenne de vos classes.', 3200);

  await s.step('Étape 1 · Saisir les notes');
  await s.menu('Notes');
  await s.say('Choisissez la filière, le niveau, puis la matière évaluée.', 600);
  const sel = p.locator('main select');
  await s.select(sel.nth(0), 'Informatique & Réseaux', 1200);
  await s.select(sel.nth(1), 'Licence 1', 900);
  await s.select(sel.nth(2), 'Développement Web', 1200);
  await s.say('Saisissez chaque note sur 20 : la couleur indique au-dessus ou en dessous de la moyenne.', 600);
  const notes = ['14.5', '11', '8', '16', '9.5', '17.25'];
  const inputs = p.locator('main input[type=number]');
  for (let i = 0; i < notes.length; i++) await s.type(inputs.nth(i), notes[i], 150);
  await s.click(p.getByRole('button', { name: /Enregistrer tout/ }), 2000);
  await s.say('Les notes sont enregistrées : bulletins et moyennes se mettent à jour automatiquement.', 3000);

  await s.step('Étape 2 · Faire l\'appel');
  await s.menu('Appel');
  const sel2 = p.locator('main select');
  await s.select(sel2.nth(0), 'Informatique & Réseaux', 1200);
  await s.select(sel2.nth(1), 'Licence 1', 900);
  await s.select(sel2.nth(2), 'Développement Web', 1200);
  await s.say('Marquez tout le monde présent, puis signalez les absents et les retards.', 600);
  await s.click(p.getByRole('button', { name: /Tous présents/ }), 900);
  await s.click(p.getByRole('button', { name: /Absent/ }).nth(2), 800);
  await s.click(p.getByRole('button', { name: /Retard/ }).nth(4), 800);
  await s.click(p.getByRole('button', { name: /^Enregistrer$/ }), 2000);
  await s.say('Au-delà de 3 absences non justifiées, l\'étudiant remonte dans les alertes.', 3000);

  await s.step('Étape 3 · Publier un cours vidéo');
  await s.menu('Vidéos');
  await s.click(p.getByRole('button', { name: /Ajouter une vidéo/ }), 900);
  const d = s.dialog();
  await s.type(d.locator('input[name=titre]'), 'SQL — révisions avant l\'examen');
  await s.say('Collez un lien YouTube : une vidéo « non répertoriée » reste privée et ne coûte rien.', 600);
  await s.type(d.locator('input[name=url]'), 'https://www.youtube.com/watch?v=HXV3zeQKqGY');
  await s.select(d.locator('select[name=filiereId]'), 'Informatique & Réseaux');
  await s.select(d.locator('select[name=matiereId]'), 'Bases de Données');
  await s.type(d.locator('textarea[name=description]'), 'Jointures, agrégations et exercices corrigés.');
  await s.click(d.getByRole('button', { name: /^Publier$/ }), 2200);
  await s.say('La vidéo est visible par les étudiants de la filière, qui suivent leur progression.', 3000);

  await s.step('Étape 4 · Étudiants en difficulté');
  await s.menu('Alertes');
  await s.say('Repérez les étudiants de vos filières qui décrochent, pour réagir à temps.', 3500);

  await s.step('');
  await s.say('', 0);
  await s.card('Vous êtes prêt !', 'Espace Enseignant — Aqoon UNEFD', ['Notes · Appel · Cours vidéo · Alertes']);
  await s.wait(4000);
}

async function etudiant(s) {
  const p = s.page;
  await p.goto(`${process.env.BASE_URL}/login`);
  await s.card('Espace Étudiant', 'Tutoriel — l\'essentiel à savoir', [
    '1. Suivre sa moyenne et ses notes', '2. Revoir ses cours en vidéo', '3. Demander une attestation en ligne',
    '4. Poser une question à l\'assistant IA', '5. Changer son mot de passe']);
  await s.wait(5500); await s.hideCard();

  await s.step('Connexion');
  await s.say('Utilisez l\'email et le mot de passe remis par le secrétariat.', 600);
  await s.login('etudiant@unefd.dj', 'Etudiant@2025!');

  await s.step('Étape 1 · Ma moyenne');
  await s.say('L\'anneau affiche votre moyenne générale : vert au-dessus de 12, orange vers 10, rouge en dessous.', 4000);
  await s.say('En dessous : vos absences, le reste à payer et vos requêtes en cours.', 3200);
  await s.page.mouse.wheel(0, 380); await s.wait(1200);
  await s.say('« Mon suivi » vous alerte tôt et indique la note à viser pour remonter.', 3200);
  await s.page.mouse.wheel(0, -380); await s.wait(600);
  await s.menu('Notes');
  await s.say('Le détail par matière : moyenne, coefficient et toutes vos notes.', 3000);
  await s.click(p.getByRole('button', { name: /Absences/ }), 1500);
  await s.say('Et l\'historique de vos absences et retards.', 2200);

  await s.step('Étape 2 · Cours vidéo');
  await s.menu('Cours vidéo');
  await s.say('Revoyez vos cours à votre rythme, depuis votre téléphone.', 1000);
  await s.click(p.getByRole('button', { name: /Lire SQL pour débutants/ }), 3500);
  await s.say('Votre progression est enregistrée automatiquement.', 2000);
  await s.click(s.dialog().getByRole('button', { name: 'Fermer' }), 900);

  await s.step('Étape 3 · Demander une attestation');
  await s.menu('Requêtes');
  await s.click(p.getByRole('button', { name: /Nouvelle requête/ }), 900);
  const d = s.dialog();
  await s.select(d.locator('select[name=type]'), 'Attestation d\'inscription');
  await s.type(d.locator('input[name=objet]'), 'Attestation pour ma demande de stage');
  await s.click(d.getByRole('button', { name: /Déposer la requête/ }), 2200);
  await s.say('Suivez le statut ici. Dès qu\'elle est traitée, téléchargez votre document en PDF.', 1200);
  await s.click(p.getByRole('button', { name: /PDF/ }).first(), 2500);

  await s.step('Étape 4 · Demander à l\'IA');
  await s.click(p.getByRole('button', { name: 'Demander à l\'IA' }), 1200);
  await s.say('Posez vos questions : l\'assistant répond à partir de votre dossier.', 800);
  await s.click(p.getByRole('button', { name: /Quelles matières dois-je travailler/ }), 3500);
  await s.click(p.getByRole('button', { name: 'Fermer' }).last(), 900);

  await s.step('Étape 5 · Réglages');
  await s.click(p.locator('aside a[href="/profil"]'), 1400);
  await s.say('Changez votre mot de passe temporaire dès la première connexion.', 3000);
  await s.page.mouse.wheel(0, 600); await s.wait(800);
  await s.say('Vous pouvez aussi choisir le mode sombre.', 600);
  await s.click(p.getByRole('button', { name: 'Sombre' }), 2200);
  await s.click(p.getByRole('button', { name: 'Auto' }), 1200);

  await s.step('');
  await s.say('', 0);
  await s.card('Bonne année universitaire !', 'Espace Étudiant — Aqoon UNEFD', ['Notes · Cours vidéo · Requêtes · Assistant IA']);
  await s.wait(4000);
}

module.exports = { directeur, secretaire, professeur, etudiant };
