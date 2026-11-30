// Enregistre les tutoriels vidéo à partir de l'application en cours d'exécution.
// Usage : BASE_URL=http://localhost:5055 node enregistrer.js [directeur|secretaire|professeur|etudiant]
// Prérequis : base de démonstration (npm run db:seed dans server/), ffmpeg installé.
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { Studio } = require('./studio');
const scenarios = require('./scenarios');

const OUT = process.env.OUT_DIR || path.resolve(__dirname, '../../tutoriels');
const NOMS = {
  directeur: '1-Direction', secretaire: '2-Secretariat', professeur: '3-Enseignant', etudiant: '4-Etudiant',
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const liste = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(NOMS);
  for (const role of liste) {
    // base remise à zéro avant chaque vidéo : chaque tutoriel part des mêmes données
    execFileSync('node', ['prisma/seed.js'], { cwd: path.resolve(__dirname, '../../server'), stdio: 'ignore' });
    console.log(`▶ ${role}…`);
    const s = await Studio.open(path.join(OUT, '.brut'));
    try { await scenarios[role](s); } catch (e) {
      await s.page.screenshot({ path: path.join(OUT, `erreur-${role}.png`) });
      console.error(`✗ ${role} : ${e.message.split('\n')[0]}`);
    }
    const brut = await s.close();
    const mp4 = path.join(OUT, `Aqoon-UNEFD-Tutoriel-${NOMS[role]}.mp4`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', brut, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24',
      '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', mp4]);
    fs.rmSync(brut);
    console.log(`✓ ${mp4}`);
  }
})();
