// Données publiques de la page d'accueil (sans authentification).
// N'expose que des informations institutionnelles : jamais de données personnelles.
const router = require('express').Router();
const prisma = require('../utils/prisma');
const { ah } = require('../utils/scope');

let cache = { t: 0, data: null };
const DUREE_CACHE = 5 * 60 * 1000;

router.get('/centre', ah(async (req, res) => {
  if (!cache.data || Date.now() - cache.t > DUREE_CACHE) {
    const etablissements = await prisma.etablissement.findMany({
      where: { statut: 'ACTIF' },
      select: {
        nom: true, adresse: true, telephone: true,
        filieres: {
          where: { actif: true },
          select: { nom: true, description: true, duree: true, niveaux: { select: { nom: true }, orderBy: { ordre: 'asc' } } },
          orderBy: { nom: 'asc' }
        }
      },
      orderBy: { createdAt: 'asc' }
    });
    cache = { t: Date.now(), data: { etablissements } };
  }
  res.set('Cache-Control', 'public, max-age=300');
  res.json(cache.data);
}));

module.exports = router;
