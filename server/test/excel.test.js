// Tests import / export Excel (base de démonstration requise).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
process.env.ANTHROPIC_API_KEY = '';
const app = require('../src/app');
const prisma = require('../src/utils/prisma');

let server; let base; const tokens = {};
const login = async (email, password) => {
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return (await r.json()).token;
};
const get = (path, token) => fetch(base + path, { headers: { Authorization: `Bearer ${token}` } });
const classeur = async (res) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(Buffer.from(await res.arrayBuffer())); return wb; };
const envoyer = async (buffer, mode, token, nom = 'eleves.xlsx') => {
  const form = new FormData();
  form.append('fichier', new Blob([buffer]), nom);
  const r = await fetch(`${base}/api/etudiants/import?mode=${mode}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
  return { status: r.status, data: await r.json() };
};

before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  tokens.sec = await login('secretariat@casaf.dj', 'Secret@2025!');
  tokens.arta = await login('directeur.partenaire@casaf.dj', 'Directeur@2025!');
  tokens.etu = await login('etudiant@casaf.dj', 'Etudiant@2025!');
  tokens.prof = await login('ahmed.ibrahim@casaf.dj', 'Prof@2025!');
});
after(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: '@import.test' } } });
  await prisma.etudiant.deleteMany({ where: { OR: [{ nom: 'Import' }, { email: { endsWith: '@import.test' } }] } });
  server.close(); await prisma.$disconnect();
});

test('modèle : filières de l\'établissement uniquement, en liste déroulante', async () => {
  const wb = await classeur(await get('/api/etudiants/import/modele', tokens.sec));
  const filieres = wb.getWorksheet('Filieres').getColumn(1).values.slice(2);
  assert.ok(filieres.includes('Informatique & Bureautique'));
  assert.equal(wb.getWorksheet('Etudiants').getCell('G2').dataValidation.type, 'list');
  const arta = await classeur(await get('/api/etudiants/import/modele', tokens.arta));
  assert.equal(arta.getWorksheet('Filieres').getColumn(1).values.slice(2).length, 0); // Arta n'a pas de filière
});

test('import : aperçu sans écriture, puis création des lignes valides seulement', async () => {
  const wb = await classeur(await get('/api/etudiants/import/modele', tokens.sec));
  const ws = wb.getWorksheet('Etudiants');
  ws.getRow(2).values = ['Amina', 'Import', 'F', new Date(Date.UTC(2004, 2, 12)), '77 11 22 33', 'amina@import.test', 'Informatique & Bureautique', 'Niveau 1', 'oui'];
  ws.getRow(3).values = ['Said', 'Import', 'M', '05/06/2003', '77 11 22 34', '', 'informatique & bureautique', 'niveau 2', 'non'];
  ws.getRow(4).values = ['Erreur', 'Import', 'X', '31/02/2003', '12', 'pas-un-email', 'Médecine', '', 'oui'];
  ws.getRow(5).values = ['Amina', 'Import', 'F', '12/03/2004', '', '', 'Informatique & Bureautique', '', '']; // doublon ligne 2
  const buffer = await wb.xlsx.writeBuffer();
  const avant = await prisma.etudiant.count();

  const apercu = await envoyer(buffer, 'apercu', tokens.sec);
  assert.equal(apercu.status, 200);
  assert.equal(apercu.data.total, 4);
  assert.equal(apercu.data.valides, 2);
  assert.deepEqual(apercu.data.erreurs.map((e) => e.ligne), [4, 5]);
  assert.ok(apercu.data.erreurs[0].messages.some((m) => m.includes('Filière « Médecine »')));
  assert.ok(apercu.data.erreurs[0].messages.some((m) => m.includes('Date de naissance « 31/02/2003 »')));
  assert.ok(apercu.data.erreurs[1].messages.some((m) => m.includes('Doublon de la ligne 2')));
  assert.equal(await prisma.etudiant.count(), avant, 'l\'aperçu ne doit rien écrire');

  const imp = await envoyer(buffer, 'import', tokens.sec);
  assert.equal(imp.status, 201);
  assert.equal(imp.data.crees, 2);
  assert.equal(imp.data.comptes.length, 1);
  assert.equal(await prisma.etudiant.count(), avant + 2);

  // le compte créé fonctionne
  const tok = await login('amina@import.test', imp.data.comptes[0].motDePasse);
  assert.ok(tok);

  // ré-import du même fichier : tout est refusé comme doublon
  const re = await envoyer(buffer, 'apercu', tokens.sec);
  assert.equal(re.data.valides, 0);
});

test('import : CSV « ; » accepté, fichier non Excel refusé, étudiant interdit', async () => {
  const csv = '﻿Nom *;Prénom *;Filière *\nImport;Csv;Couture & Stylisme\n';
  const r = await envoyer(Buffer.from(csv), 'apercu', tokens.sec, 'eleves.csv');
  assert.equal(r.data.valides, 1);
  assert.equal((await envoyer(Buffer.from('x'), 'apercu', tokens.sec, 'virus.exe')).status, 400);
  assert.equal((await envoyer(Buffer.from(csv), 'apercu', tokens.etu, 'eleves.csv')).status, 403);
});

test('export étudiants et paiements', async () => {
  const r = await get('/api/etudiants/export', tokens.sec);
  assert.equal(r.status, 200);
  const ws = (await classeur(r)).getWorksheet('Etudiants');
  const nb = await prisma.etudiant.count({ where: { etablissement: { email: 'contact@casaf.dj' } } });
  assert.equal(ws.rowCount, nb + 1);
  assert.equal(ws.getCell('A1').value, 'Matricule');
  const p = (await classeur(await get('/api/paiements/export?statut=PARTIEL', tokens.sec))).getWorksheet('Paiements');
  assert.ok(p.rowCount > 2);
  assert.equal((await get('/api/etudiants/export', tokens.etu)).status, 403);
  // un autre établissement n'exporte pas les étudiants de l'UNEFD Djibouti
  const arta = (await classeur(await get('/api/etudiants/export', tokens.arta))).getWorksheet('Etudiants');
  assert.equal(arta.rowCount, 1);
});

test('import des notes : modèle pré-rempli, aperçu, import, anti-doublon, droits', async () => {
  const mat = await prisma.matiere.findFirst({ where: { nom: 'Création de sites web' } });
  const autre = await prisma.matiere.findFirst({ where: { nom: 'Bureautique (Word, Excel)' } });
  const q = `matiereId=${mat.id}&type=EXAMEN&periode=Semestre%202&annee=2025-2026`;
  const wb = await classeur(await get(`/api/notes/import/modele?${q}`, tokens.prof));
  const ws = wb.getWorksheet('Notes');
  const nbEleves = await prisma.etudiant.count({ where: { filiereId: mat.filiereId, statut: 'ACTIF' } });
  assert.equal(ws.rowCount, nbEleves + 1);
  ws.getCell('D2').value = 15.5; ws.getCell('D3').value = '12,25'; ws.getCell('D4').value = 'ABS';
  ws.getCell('D5').value = 25; ws.addRow(['INCONNU999', 'X', 'Y', 10]);
  const buffer = await wb.xlsx.writeBuffer();
  const post = async (mode, token = tokens.prof, query = q) => {
    const form = new FormData(); form.append('fichier', new Blob([buffer]), 'notes.xlsx');
    const r = await fetch(`${base}/api/notes/import?mode=${mode}&${query}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
    return { status: r.status, data: await r.json() };
  };
  const ap = await post('apercu');
  assert.equal(ap.status, 200);
  assert.equal(ap.data.valides, 2);
  assert.equal(ap.data.vides, nbEleves - 3); // absents / non saisis ignorés sans erreur
  assert.equal(ap.data.erreurs.length, 2);   // note 25 + matricule inconnu
  assert.equal(ap.data.moyenne, 13.88);
  const imp = await post('import');
  assert.equal(imp.data.crees, 2);
  assert.equal((await post('apercu')).data.erreurs.filter((e) => e.messages.includes('Une note existe déjà pour cette évaluation')).length, 2);
  // matière non affectée à l'enseignant
  assert.equal((await post('apercu', tokens.prof, `matiereId=${autre.id}`)).status, 403);
  assert.equal((await get(`/api/notes/import/modele?matiereId=${mat.id}`, tokens.etu)).status, 403);
  await prisma.note.deleteMany({ where: { matiereId: mat.id, type: 'EXAMEN', periode: 'Semestre 2' } });
});

test('prénom avant le nom : modèle d\'import, export et bulletin', async () => {
  const modele = await classeur(await get('/api/etudiants/import/modele', tokens.sec));
  assert.deepEqual(modele.getWorksheet('Etudiants').getRow(1).values.slice(1, 3), ['Prénom *', 'Nom *']);
  const exp = (await classeur(await get('/api/etudiants/export', tokens.sec))).getWorksheet('Etudiants');
  assert.deepEqual(exp.getRow(1).values.slice(2, 4), ['Prénom', 'Nom']);
});
