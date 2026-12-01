// Import d'étudiants depuis un fichier Excel (.xlsx) ou CSV.
//
// Déroulé : 1) l'utilisateur télécharge le modèle (filières/niveaux de SON établissement
// en listes déroulantes) ; 2) il envoie le fichier en mode « aperçu » : chaque ligne est
// vérifiée, rien n'est écrit ; 3) il confirme : seules les lignes valides sont créées.
const { Readable } = require('stream');
const multer = require('multer');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const prisma = require('../utils/prisma');
const { generateMatricule, generateTempPassword } = require('../utils/helpers');
const { ah, HttpError, etabIdFor } = require('../utils/scope');

const MAX_LIGNES = 3000;
const MAX_COMPTES = 300; // création de comptes = hachage bcrypt (~70 ms chacun) : on borne la durée de la requête
const COLONNES = [
  { cle: 'nom', titre: 'Nom *', largeur: 20 },
  { cle: 'prenom', titre: 'Prénom *', largeur: 20 },
  { cle: 'sexe', titre: 'Sexe (M/F)', largeur: 12 },
  { cle: 'dateNaissance', titre: 'Date de naissance (JJ/MM/AAAA)', largeur: 26 },
  { cle: 'telephone', titre: 'Téléphone', largeur: 18 },
  { cle: 'email', titre: 'Email', largeur: 30 },
  { cle: 'filiere', titre: 'Filière *', largeur: 32 },
  { cle: 'niveau', titre: 'Niveau', largeur: 16 },
  { cle: 'acces', titre: 'Accès portail (oui/non)', largeur: 22 },
];

/** Normalise un texte pour comparer sans casse ni accents : « Électronique » = « electronique ». */
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[*]/g, '').replace(/\s+/g, ' ').trim();

/** Valeur lisible d'une cellule ExcelJS (texte enrichi, formule, lien, date…). */
const valeur = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((r) => r.text).join('');
    if ('result' in v) return valeur(v.result);
    if (v.text !== undefined) return valeur(v.text);
    return '';
  }
  return v;
};

const parseDate = (v) => {
  if (!v) return null;
  let d = null;
  if (v instanceof Date) d = v;
  else if (typeof v === 'number') d = new Date(Math.round((v - 25569) * 86400000)); // numéro de série Excel
  else {
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (m) {
      d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
      // refuse les dates impossibles (30/02 deviendrait silencieusement le 1er mars)
      if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return undefined;
    }
    m = !d && s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }
  if (!d || Number.isNaN(d.getTime())) return undefined; // undefined = invalide
  const an = d.getUTCFullYear();
  if (an < 1940 || an > new Date().getFullYear() - 10) return undefined;
  return d;
};

const parseSexe = (v) => {
  const s = norm(v);
  if (!s) return 'M';
  if (['m', 'h', 'masculin', 'homme', 'garcon'].includes(s)) return 'M';
  if (['f', 'feminin', 'femme', 'fille'].includes(s)) return 'F';
  return undefined;
};

const parseTel = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const chiffres = s.replace(/[^\d]/g, '');
  if (chiffres.length < 8 || chiffres.length > 15) return undefined;
  return s.replace(/[^\d+ ]/g, '').replace(/\s+/g, ' ');
};

/** Lit le fichier et renvoie les lignes brutes indexées par clé de colonne. */
const lireFichier = async (file) => {
  const wb = new ExcelJS.Workbook();
  const nom = (file.originalname || '').toLowerCase();
  try {
    if (nom.endsWith('.csv')) {
      // séparateur « ; » (Excel français) ou « , »
      const texte = file.buffer.toString('utf8').replace(/^﻿/, '');
      const sep = (texte.split('\n')[0].match(/;/g) || []).length >= (texte.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
      await wb.csv.read(Readable.from([texte]), { parserOptions: { delimiter: sep } });
    } else {
      await wb.xlsx.load(file.buffer);
    }
  } catch {
    throw new HttpError(400, 'Fichier illisible. Utilisez le modèle Excel (.xlsx) ou un fichier CSV.');
  }
  const ws = wb.worksheets.find((w) => norm(w.name) === 'etudiants') || wb.worksheets[0];
  if (!ws) throw new HttpError(400, 'Le fichier ne contient aucune feuille');

  // Repérage des colonnes par leur titre (l'ordre n'a pas d'importance)
  const entetes = {};
  ws.getRow(1).eachCell((cell, col) => {
    const t = norm(valeur(cell.value));
    const c = COLONNES.find((x) => t && (t === norm(x.titre) || t.startsWith(norm(x.titre).split(' (')[0])));
    if (c) entetes[c.cle] = col;
  });
  const manquantes = ['nom', 'prenom', 'filiere'].filter((k) => !entetes[k]);
  if (manquantes.length) {
    throw new HttpError(400, `Colonnes obligatoires absentes : ${manquantes.map((k) => COLONNES.find((c) => c.cle === k).titre).join(', ')}. Téléchargez le modèle.`);
  }

  const lignes = [];
  ws.eachRow({ includeEmpty: false }, (row, numero) => {
    if (numero === 1) return;
    const brut = {};
    for (const [cle, col] of Object.entries(entetes)) brut[cle] = valeur(row.getCell(col).value);
    if (Object.values(brut).every((v) => String(v).trim() === '')) return; // ligne vide
    lignes.push({ numero, brut });
  });
  if (lignes.length > MAX_LIGNES) throw new HttpError(400, `Maximum ${MAX_LIGNES} étudiants par fichier (${lignes.length} trouvés). Découpez le fichier.`);
  return lignes;
};

/** Vérifie chaque ligne ; ne modifie rien en base. */
const analyser = async (lignes, etablissementId) => {
  const [filieres, existants, emailsPris] = await Promise.all([
    prisma.filiere.findMany({ where: { etablissementId }, include: { niveaux: true } }),
    prisma.etudiant.findMany({
      where: { etablissementId },
      select: { nom: true, prenom: true, telephone: true, dateNaissance: true, matricule: true }
    }),
    prisma.user.findMany({
      where: { email: { in: lignes.map((l) => String(l.brut.email || '').toLowerCase().trim()).filter(Boolean) } },
      select: { email: true }
    })
  ]);
  const emailsExistants = new Set(emailsPris.map((u) => u.email));
  const cleIdentite = (nom, prenom, date) => `${norm(nom)}|${norm(prenom)}|${date ? date.toISOString().slice(0, 10) : ''}`;
  const identites = new Map(existants.map((e) => [cleIdentite(e.nom, e.prenom, e.dateNaissance), e.matricule]));
  const telephones = new Map(existants.filter((e) => e.telephone).map((e) => [e.telephone.replace(/\D/g, ''), e.matricule]));
  const vusFichier = new Map();
  const emailsFichier = new Map();

  const valides = []; const erreurs = [];
  for (const { numero, brut } of lignes) {
    const msg = [];
    const nom = String(brut.nom || '').trim();
    const prenom = String(brut.prenom || '').trim();
    if (!nom) msg.push('Nom manquant');
    if (!prenom) msg.push('Prénom manquant');
    if (nom.length > 80 || prenom.length > 80) msg.push('Nom ou prénom trop long');

    const sexe = parseSexe(brut.sexe);
    if (sexe === undefined) msg.push(`Sexe « ${brut.sexe} » invalide (M ou F)`);
    const dateNaissance = parseDate(brut.dateNaissance);
    if (dateNaissance === undefined) msg.push(`Date de naissance « ${brut.dateNaissance instanceof Date ? brut.dateNaissance.toISOString().slice(0, 10) : brut.dateNaissance} » invalide (JJ/MM/AAAA)`);
    const telephone = parseTel(brut.telephone);
    if (telephone === undefined) msg.push(`Téléphone « ${brut.telephone} » invalide`);

    const email = String(brut.email || '').toLowerCase().trim() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) msg.push(`Email « ${email} » invalide`);
    else if (email && emailsExistants.has(email)) msg.push(`Email déjà utilisé par un compte existant`);
    else if (email && emailsFichier.has(email)) msg.push(`Email en double (déjà à la ligne ${emailsFichier.get(email)})`);
    if (email) emailsFichier.set(email, emailsFichier.get(email) || numero);

    const acces = ['oui', 'o', 'yes', 'x', '1', 'vrai'].includes(norm(brut.acces));
    if (acces && !email) msg.push('Email obligatoire pour créer l\'accès portail');

    const filiere = filieres.find((f) => norm(f.nom) === norm(brut.filiere));
    if (!brut.filiere) msg.push('Filière manquante');
    else if (!filiere) msg.push(`Filière « ${brut.filiere} » inconnue dans votre établissement`);
    let niveau = null;
    if (filiere && brut.niveau) {
      niveau = filiere.niveaux.find((n) => norm(n.nom) === norm(brut.niveau));
      if (!niveau) msg.push(`Niveau « ${brut.niveau} » inconnu pour ${filiere.nom}`);
    }

    // Doublons : même identité (nom + prénom + date) ou même téléphone, en base ou dans le fichier
    if (nom && prenom && dateNaissance !== undefined) {
      const id = cleIdentite(nom, prenom, dateNaissance);
      if (identites.has(id)) msg.push(`Déjà inscrit (matricule ${identites.get(id)})`);
      else if (vusFichier.has(id)) msg.push(`Doublon de la ligne ${vusFichier.get(id)}`);
      vusFichier.set(id, vusFichier.get(id) || numero);
    }
    if (telephone && telephones.has(telephone.replace(/\D/g, ''))) {
      msg.push(`Téléphone déjà attribué (matricule ${telephones.get(telephone.replace(/\D/g, ''))})`);
    }

    if (msg.length) erreurs.push({ ligne: numero, etudiant: `${nom} ${prenom}`.trim() || '—', messages: msg });
    else {
      valides.push({
        ligne: numero, nom, prenom, sexe, dateNaissance, telephone, email, acces,
        filiereId: filiere.id, filiere: filiere.nom, niveauId: niveau?.id || null, niveau: niveau?.nom || null
      });
    }
  }
  return { valides, erreurs };
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(xlsx|csv)$/i.test(file.originalname || '');
    cb(ok ? null : new HttpError(400, 'Format accepté : Excel (.xlsx) ou CSV'), ok);
  }
}).single('fichier');

const recevoir = (req, res, next) => upload(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, 'Fichier trop volumineux (5 Mo maximum)'));
  if (err) return next(err);
  if (!req.file) return next(new HttpError(400, 'Aucun fichier reçu'));
  next();
});

/** POST /api/etudiants/import?mode=apercu|import */
const importer = ah(async (req, res) => {
  const etablissementId = etabIdFor(req);
  if (!etablissementId) throw new HttpError(400, 'Établissement requis');
  const lignes = await lireFichier(req.file);
  if (!lignes.length) throw new HttpError(400, 'Aucun étudiant trouvé dans le fichier (la ligne 1 doit contenir les titres)');
  const { valides, erreurs } = await analyser(lignes, etablissementId);
  const nbComptes = valides.filter((v) => v.acces).length;

  if (req.query.mode !== 'import') {
    return res.json({
      mode: 'apercu', total: lignes.length, valides: valides.length, nbComptes,
      erreurs, apercu: valides.slice(0, 50),
      avertissement: nbComptes > MAX_COMPTES ? `Création d'accès limitée à ${MAX_COMPTES} par import : seuls les ${MAX_COMPTES} premiers seront créés.` : null
    });
  }
  if (!valides.length) throw new HttpError(400, 'Aucune ligne valide à importer');

  // Matricules uniques générés à l'avance
  const pris = new Set((await prisma.etudiant.findMany({ select: { matricule: true } })).map((e) => e.matricule));
  const nouveauMatricule = () => { let m; do { m = generateMatricule(); } while (pris.has(m)); pris.add(m); return m; };

  const comptes = [];
  let crees = 0; let comptesRestants = MAX_COMPTES;
  for (let i = 0; i < valides.length; i += 200) {
    const lot = valides.slice(i, i + 200);
    // eslint-disable-next-line no-await-in-loop
    const prepares = await Promise.all(lot.map(async (v) => {
      const avecCompte = v.acces && comptesRestants-- > 0;
      const motDePasse = avecCompte ? generateTempPassword() : null;
      return { v, matricule: nouveauMatricule(), motDePasse, hash: motDePasse ? await bcrypt.hash(motDePasse, 10) : null };
    }));
    // eslint-disable-next-line no-await-in-loop
    await prisma.$transaction(async (tx) => {
      const sansCompte = prepares.filter((p) => !p.hash);
      if (sansCompte.length) {
        await tx.etudiant.createMany({
          data: sansCompte.map(({ v, matricule }) => ({
            nom: v.nom, prenom: v.prenom, sexe: v.sexe, dateNaissance: v.dateNaissance, telephone: v.telephone,
            email: v.email, filiereId: v.filiereId, niveauId: v.niveauId, etablissementId, matricule
          }))
        });
      }
      for (const { v, matricule, motDePasse, hash } of prepares.filter((p) => p.hash)) {
        const user = await tx.user.create({
          data: { nom: v.nom, prenom: v.prenom, email: v.email, telephone: v.telephone, password: hash, role: 'ETUDIANT', etablissementId }
        });
        await tx.etudiant.create({
          data: {
            nom: v.nom, prenom: v.prenom, sexe: v.sexe, dateNaissance: v.dateNaissance, telephone: v.telephone,
            email: v.email, filiereId: v.filiereId, niveauId: v.niveauId, etablissementId, matricule, userId: user.id
          }
        });
        comptes.push({ matricule, nom: v.nom, prenom: v.prenom, filiere: v.filiere, email: v.email, motDePasse });
      }
    }, { timeout: 60_000 });
    crees += lot.length;
  }

  res.status(201).json({ mode: 'import', crees, ignores: erreurs.length, erreurs, comptes });
});

/** GET /api/etudiants/import/modele : modèle Excel pré-rempli avec les filières de l'établissement. */
const modele = ah(async (req, res) => {
  const etablissementId = etabIdFor(req);
  const filieres = await prisma.filiere.findMany({
    where: etablissementId ? { etablissementId } : {}, include: { niveaux: { orderBy: { ordre: 'asc' } } }, orderBy: { nom: 'asc' }
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Aqoon UNEFD';
  const ws = wb.addWorksheet('Etudiants', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLONNES.map((c) => ({ header: c.titre, key: c.cle, width: c.largeur }));
  const entete = ws.getRow(1);
  entete.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  entete.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0071E3' } };
  entete.height = 22;

  const ref = wb.addWorksheet('Filieres');
  ref.columns = [{ header: 'Filière', key: 'f', width: 36 }, { header: 'Niveaux disponibles', key: 'n', width: 50 }];
  ref.getRow(1).font = { bold: true };
  filieres.forEach((f) => ref.addRow({ f: f.nom, n: f.niveaux.map((n) => n.nom).join(', ') }));
  const niveaux = [...new Set(filieres.flatMap((f) => f.niveaux.map((n) => n.nom)))];
  niveaux.forEach((n, i) => { ref.getCell(`D${i + 2}`).value = n; });
  ref.getCell('D1').value = 'Niveaux'; ref.getCell('D1').font = { bold: true };

  // Listes déroulantes sur 3000 lignes
  const finF = Math.max(2, filieres.length + 1); const finN = Math.max(2, niveaux.length + 1);
  for (let r = 2; r <= MAX_LIGNES + 1; r++) {
    ws.getCell(`C${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"M,F"'] };
    ws.getCell(`D${r}`).numFmt = 'dd/mm/yyyy';
    ws.getCell(`E${r}`).numFmt = '@';
    ws.getCell(`G${r}`).dataValidation = { type: 'list', allowBlank: false, formulae: [`Filieres!$A$2:$A$${finF}`], showErrorMessage: true, errorTitle: 'Filière inconnue', error: 'Choisissez une filière dans la liste.' };
    ws.getCell(`H${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`Filieres!$D$2:$D$${finN}`] };
    ws.getCell(`I${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"oui,non"'] };
  }

  const aide = wb.addWorksheet('Mode d\'emploi');
  aide.getColumn(1).width = 110;
  [
    'IMPORT DES ÉTUDIANTS — Aqoon UNEFD',
    '',
    '1. Remplissez la feuille « Etudiants » : une ligne par étudiant, sans modifier la ligne de titres.',
    '2. Colonnes obligatoires : Nom, Prénom, Filière (choisie dans la liste déroulante).',
    '3. Sexe : M ou F (M par défaut). Date de naissance au format JJ/MM/AAAA.',
    '4. Niveau : doit exister pour la filière choisie (voir la feuille « Filieres »).',
    '5. Accès portail = « oui » : un compte est créé et un mot de passe temporaire généré (email obligatoire).',
    '6. Le matricule est attribué automatiquement : ne l\'ajoutez pas.',
    '7. Dans Aqoon : Étudiants → Importer → choisissez ce fichier. Un aperçu signale les erreurs ligne par ligne',
    '   avant tout enregistrement. Les doublons (même nom + prénom + date, ou même téléphone) sont refusés.',
    `8. Maximum ${MAX_LIGNES} étudiants par fichier et ${MAX_COMPTES} accès portail par import.`,
  ].forEach((t, i) => { const c = aide.getCell(`A${i + 1}`); c.value = t; if (i === 0) c.font = { bold: true, size: 14 }; });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=modele_import_etudiants.xlsx');
  await wb.xlsx.write(res);
  res.end();
});

// --- Export -------------------------------------------------------------------

const { calculerRisques } = require('../utils/risque');

/** Classeur avec en-tête coloré, filtres automatiques et volet figé. */
const nouveauClasseur = (nomFeuille, colonnes) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Aqoon UNEFD';
  const ws = wb.addWorksheet(nomFeuille, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = colonnes;
  const entete = ws.getRow(1);
  entete.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  entete.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0071E3' } };
  entete.height = 22;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colonnes.length } };
  return { wb, ws };
};

const envoyer = async (res, wb, nom) => {
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=${nom}_${date}.xlsx`);
  await wb.xlsx.write(res);
  res.end();
};

/** GET /api/etudiants/export?filiereId=&niveauId=&statut= */
const exporterEtudiants = ah(async (req, res) => {
  const where = {};
  const etablissementId = etabIdFor(req);
  if (etablissementId) where.etablissementId = etablissementId;
  if (req.query.filiereId) where.filiereId = req.query.filiereId;
  if (req.query.niveauId) where.niveauId = req.query.niveauId;
  if (['ACTIF', 'INACTIF', 'SUSPENDU'].includes(req.query.statut)) where.statut = req.query.statut;

  const etudiants = await prisma.etudiant.findMany({
    where,
    include: { filiere: { select: { nom: true } }, niveau: { select: { nom: true } } },
    orderBy: [{ filiere: { nom: 'asc' } }, { nom: 'asc' }, { prenom: 'asc' }]
  });
  const ids = etudiants.map((e) => e.id);
  const [risques, paiements] = await Promise.all([
    calculerRisques(ids),
    prisma.paiement.groupBy({ by: ['etudiantId'], where: { etudiantId: { in: ids } }, _sum: { montant: true, montantPaye: true } })
  ]);
  const comptes = new Set((await prisma.etudiant.findMany({ where: { id: { in: ids }, userId: { not: null } }, select: { id: true } })).map((e) => e.id));

  const { wb, ws } = nouveauClasseur('Etudiants', [
    { header: 'Matricule', key: 'matricule', width: 15 },
    { header: 'Nom', key: 'nom', width: 18 }, { header: 'Prénom', key: 'prenom', width: 18 },
    { header: 'Sexe', key: 'sexe', width: 7 }, { header: 'Date de naissance', key: 'dateNaissance', width: 16, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Téléphone', key: 'telephone', width: 17 }, { header: 'Email', key: 'email', width: 28 },
    { header: 'Filière', key: 'filiere', width: 30 }, { header: 'Niveau', key: 'niveau', width: 13 },
    { header: 'Statut', key: 'statut', width: 10 }, { header: 'Accès portail', key: 'acces', width: 13 },
    { header: 'Moyenne /20', key: 'moyenne', width: 12, style: { numFmt: '0.00' } },
    { header: 'Absences non justifiées', key: 'absences', width: 12 },
    { header: 'Reste à payer (FDJ)', key: 'reste', width: 16, style: { numFmt: '#,##0' } },
    { header: 'Risque de décrochage', key: 'risque', width: 14 },
  ]);
  const libRisque = { ELEVE: 'Élevé', MOYEN: 'Moyen', FAIBLE: 'Faible' };
  etudiants.forEach((e) => {
    const r = risques[e.id]; const p = paiements.find((x) => x.etudiantId === e.id);
    const row = ws.addRow({
      matricule: e.matricule, nom: e.nom, prenom: e.prenom, sexe: e.sexe, dateNaissance: e.dateNaissance,
      telephone: e.telephone, email: e.email, filiere: e.filiere?.nom, niveau: e.niveau?.nom, statut: { ACTIF: 'Actif', INACTIF: 'Inactif', SUSPENDU: 'Suspendu' }[e.statut],
      acces: comptes.has(e.id) ? 'oui' : 'non',
      moyenne: r?.nbNotes ? r.moyenne : null, absences: r?.absencesNJ ?? 0,
      reste: p ? (p._sum.montant || 0) - (p._sum.montantPaye || 0) : 0,
      risque: r ? `${libRisque[r.niveau]} (${r.score})` : '',
    });
    if (r?.nbNotes && r.moyenne < 10) row.getCell('moyenne').font = { color: { argb: 'FFD70015' }, bold: true };
    if (r?.niveau === 'ELEVE') row.getCell('risque').font = { color: { argb: 'FFD70015' }, bold: true };
  });
  await envoyer(res, wb, 'etudiants');
});

/** GET /api/paiements/export?statut=&mois=&annee= */
const exporterPaiements = ah(async (req, res) => {
  const where = {};
  const etablissementId = etabIdFor(req);
  if (etablissementId) where.etablissementId = etablissementId;
  if (['PAYE', 'PARTIEL', 'IMPAYE'].includes(req.query.statut)) where.statut = req.query.statut;
  if (req.query.mois) where.mois = String(req.query.mois);
  if (req.query.annee) where.annee = String(req.query.annee);
  const paiements = await prisma.paiement.findMany({
    where,
    include: { etudiant: { select: { matricule: true, nom: true, prenom: true, telephone: true, filiere: { select: { nom: true } } } } },
    orderBy: { createdAt: 'desc' }
  });
  const { wb, ws } = nouveauClasseur('Paiements', [
    { header: 'Référence', key: 'reference', width: 20 }, { header: 'Date', key: 'date', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Matricule', key: 'matricule', width: 15 }, { header: 'Étudiant', key: 'etudiant', width: 26 },
    { header: 'Téléphone', key: 'telephone', width: 16 }, { header: 'Filière', key: 'filiere', width: 28 },
    { header: 'Objet', key: 'objet', width: 30 }, { header: 'Période', key: 'periode', width: 15 },
    { header: 'Mode', key: 'mode', width: 14 },
    { header: 'Montant dû (FDJ)', key: 'du', width: 15, style: { numFmt: '#,##0' } },
    { header: 'Payé (FDJ)', key: 'paye', width: 13, style: { numFmt: '#,##0' } },
    { header: 'Reste (FDJ)', key: 'reste', width: 13, style: { numFmt: '#,##0' } },
    { header: 'Statut', key: 'statut', width: 10 },
  ]);
  const libStatut = { PAYE: 'Payé', PARTIEL: 'Partiel', IMPAYE: 'Impayé' };
  const libMode = { ESPECES: 'Espèces', VIREMENT: 'Virement bancaire', CHEQUE: 'Chèque', MOBILE_MONEY: 'Mobile money' };
  paiements.forEach((p) => ws.addRow({
    reference: p.reference, date: p.datePaiement || p.createdAt, matricule: p.etudiant.matricule,
    etudiant: `${p.etudiant.nom} ${p.etudiant.prenom}`, telephone: p.etudiant.telephone, filiere: p.etudiant.filiere?.nom,
    objet: p.description, periode: [p.mois, p.annee].filter(Boolean).join(' '), mode: libMode[p.typePaiement] || p.typePaiement,
    du: p.montant, paye: p.montantPaye, reste: p.montant - p.montantPaye, statut: libStatut[p.statut],
  }));
  // Ligne de totaux calculée par Excel (reste juste si l'utilisateur filtre ou modifie)
  const n = paiements.length + 1;
  const total = ws.addRow({ etudiant: 'TOTAL', du: { formula: `SUBTOTAL(9,J2:J${n})` }, paye: { formula: `SUBTOTAL(9,K2:K${n})` }, reste: { formula: `SUBTOTAL(9,L2:L${n})` } });
  total.font = { bold: true };
  await envoyer(res, wb, 'paiements');
});

// --- Import des notes -------------------------------------------------------------
//
// Le modèle est pré-rempli avec les élèves de la classe (filière de la matière + niveau) :
// l'enseignant ne saisit que la colonne « Note ». La correspondance se fait par matricule.

const { assertMatiereAccess } = require('./note.controller');
const TYPES_NOTE = ['DEVOIR', 'EXAMEN', 'INTERROGATION', 'TP', 'PROJET'];

/** Paramètres de l'évaluation (query) + contrôle des droits sur la matière. */
const parametresEvaluation = async (req) => {
  const { matiereId, niveauId, periode, annee } = req.query;
  const type = TYPES_NOTE.includes(req.query.type) ? req.query.type : 'DEVOIR';
  if (!matiereId) throw new HttpError(400, 'Matière requise');
  const matiere = await assertMatiereAccess(req.user, matiereId);
  if (niveauId) {
    const niveau = await prisma.niveau.findUnique({ where: { id: niveauId } });
    if (!niveau || niveau.filiereId !== matiere.filiereId) throw new HttpError(400, 'Niveau invalide pour cette matière');
  }
  return { matiere, niveauId: niveauId || null, type, periode: periode || null, annee: annee || null };
};

const elevesDeLaClasse = (matiere, niveauId) => prisma.etudiant.findMany({
  where: { filiereId: matiere.filiereId, statut: 'ACTIF', ...(niveauId ? { niveauId } : {}) },
  select: { id: true, matricule: true, nom: true, prenom: true },
  orderBy: [{ nom: 'asc' }, { prenom: 'asc' }]
});

/** GET /api/notes/import/modele?matiereId=&niveauId=&type=&periode=&annee= */
const modeleNotes = ah(async (req, res) => {
  const ev = await parametresEvaluation(req);
  const eleves = await elevesDeLaClasse(ev.matiere, ev.niveauId);
  const { wb, ws } = nouveauClasseur('Notes', [
    { header: 'Matricule', key: 'matricule', width: 16 },
    { header: 'Nom', key: 'nom', width: 20 }, { header: 'Prénom', key: 'prenom', width: 20 },
    { header: 'Note /20', key: 'note', width: 11 }, { header: 'Observation', key: 'observation', width: 40 },
  ]);
  eleves.forEach((e) => ws.addRow({ matricule: e.matricule, nom: e.nom, prenom: e.prenom }));
  for (let r = 2; r <= eleves.length + 1; r++) {
    ws.getCell(`D${r}`).dataValidation = {
      type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 20],
      showErrorMessage: true, errorTitle: 'Note invalide', error: 'La note doit être comprise entre 0 et 20.'
    };
    ws.getCell(`D${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8E1' } };
    ['A', 'B', 'C'].forEach((c) => { ws.getCell(`${c}${r}`).font = { color: { argb: 'FF6E6E73' } }; });
  }
  const info = wb.addWorksheet('Evaluation');
  info.getColumn(1).width = 18; info.getColumn(2).width = 50;
  [['Matière', ev.matiere.nom], ['Type', ev.type], ['Période', ev.periode || '—'], ['Année', ev.annee || '—'],
    ['Élèves', eleves.length], [],
    ['Consignes', 'Saisissez uniquement la colonne « Note /20 » (virgule ou point acceptés).'],
    ['', 'Laissez vide pour un élève absent : aucune note ne sera créée.'],
    ['', 'Ne modifiez pas les matricules.']].forEach((l) => info.addRow(l));
  info.getColumn(1).font = { bold: true };
  const nomFichier = `notes_${norm(ev.matiere.nom).replace(/[^a-z0-9]+/g, '_')}`;
  await envoyer(res, wb, nomFichier);
});

/** POST /api/notes/import?mode=apercu|import&matiereId=…  (fichier : champ « fichier ») */
const importerNotes = ah(async (req, res) => {
  const ev = await parametresEvaluation(req);
  const eleves = await elevesDeLaClasse(ev.matiere, ev.niveauId);
  const parMatricule = new Map(eleves.map((e) => [norm(e.matricule), e]));

  const wb = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(req.file.originalname)) {
      const texte = req.file.buffer.toString('utf8').replace(/^﻿/, '');
      const l1 = texte.split('\n')[0];
      await wb.csv.read(Readable.from([texte]), { parserOptions: { delimiter: (l1.match(/;/g) || []).length >= (l1.match(/,/g) || []).length ? ';' : ',' } });
    } else await wb.xlsx.load(req.file.buffer);
  } catch { throw new HttpError(400, 'Fichier illisible. Utilisez le modèle Excel (.xlsx).'); }
  const ws = wb.worksheets.find((w) => norm(w.name) === 'notes') || wb.worksheets[0];

  const cols = {};
  ws.getRow(1).eachCell((c, i) => {
    const t = norm(valeur(c.value));
    if (t.startsWith('matricule')) cols.matricule = i;
    else if (t.startsWith('note')) cols.note = i;
    else if (t.startsWith('observation')) cols.observation = i;
  });
  if (!cols.matricule || !cols.note) throw new HttpError(400, 'Colonnes « Matricule » et « Note /20 » introuvables. Téléchargez le modèle.');

  // Notes déjà saisies pour cette même évaluation : on refuse les doublons
  const deja = new Set((await prisma.note.findMany({
    where: { matiereId: ev.matiere.id, type: ev.type, periode: ev.periode, annee: ev.annee, etudiantId: { in: eleves.map((e) => e.id) } },
    select: { etudiantId: true }
  })).map((n) => n.etudiantId));

  const valides = []; const erreurs = []; const vus = new Map(); let vides = 0; let total = 0;
  ws.eachRow({ includeEmpty: false }, (row, numero) => {
    if (numero === 1) return;
    const matricule = String(valeur(row.getCell(cols.matricule).value)).trim();
    const brute = valeur(row.getCell(cols.note).value);
    const observation = cols.observation ? String(valeur(row.getCell(cols.observation).value) || '').slice(0, 500) || null : null;
    if (!matricule && String(brute).trim() === '') return;
    total += 1;
    const e = parMatricule.get(norm(matricule));
    const nomEleve = e ? `${e.nom} ${e.prenom}` : matricule || '—';
    if (String(brute).trim() === '' || ['abs', 'absent', 'absente'].includes(norm(brute))) { vides += 1; return; }
    const msg = [];
    if (!e) msg.push(`Matricule « ${matricule} » absent de cette classe`);
    const note = typeof brute === 'number' ? brute : Number(String(brute).replace(',', '.').trim());
    if (Number.isNaN(note) || note < 0 || note > 20) msg.push(`Note « ${brute} » invalide (0 à 20)`);
    if (e && vus.has(e.id)) msg.push(`Élève en double (déjà à la ligne ${vus.get(e.id)})`);
    if (e && deja.has(e.id)) msg.push('Une note existe déjà pour cette évaluation');
    if (e) vus.set(e.id, vus.get(e.id) || numero);
    if (msg.length) erreurs.push({ ligne: numero, etudiant: nomEleve, messages: msg });
    else valides.push({ ligne: numero, etudiantId: e.id, etudiant: nomEleve, matricule: e.matricule, valeur: Math.round(note * 100) / 100, observation });
  });
  if (total > MAX_LIGNES) throw new HttpError(400, `Maximum ${MAX_LIGNES} lignes`);

  const moyenne = valides.length ? +(valides.reduce((s, v) => s + v.valeur, 0) / valides.length).toFixed(2) : null;
  if (req.query.mode !== 'import') {
    return res.json({ mode: 'apercu', total, valides: valides.length, vides, erreurs, moyenne, apercu: valides.slice(0, 50) });
  }
  if (!valides.length) throw new HttpError(400, 'Aucune note valide à importer');
  const r = await prisma.note.createMany({
    data: valides.map((v) => ({
      etudiantId: v.etudiantId, matiereId: ev.matiere.id, niveauId: ev.niveauId, valeur: v.valeur,
      type: ev.type, periode: ev.periode, annee: ev.annee, observation: v.observation
    }))
  });
  res.status(201).json({ mode: 'import', crees: r.count, ignores: erreurs.length, vides, moyenne, erreurs });
});

module.exports = {
  importer, modele, recevoir, analyser, lireFichier, exporterEtudiants, exporterPaiements, modeleNotes, importerNotes
};
