# Tutoriels vidéo

Enregistre automatiquement 4 tutoriels (Direction, Secrétariat, Enseignant, Étudiant) à partir de l'application réelle :
curseur animé, sous-titres en français, cartes de titre. À relancer après chaque changement d'interface.

```bash
# 1. base de démonstration + application compilée servie sur le port 5055
cd server && npm run db:seed && cd ../client && npm run build && cd ../server
NODE_ENV=production SERVE_CLIENT=true PORT=5055 node src/app.js &
# 2. enregistrement (Playwright + ffmpeg)
cd ../outils/tutoriels && BASE_URL=http://localhost:5055 node enregistrer.js            # les 4
BASE_URL=http://localhost:5055 node enregistrer.js etudiant                             # un seul
```

Les MP4 sont écrits dans `tutoriels/` (non versionné). Les parcours sont dans `scenarios.js`.
⚠️ Le script réinitialise la base de démonstration avant chaque vidéo.
