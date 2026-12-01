const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/paiement.controller');
const { requireAuth, requireRole, STAFF } = require('../middlewares/auth.middleware');

router.use(requireAuth);
router.get('/', ctrl.getAll); // ETUDIANT : uniquement ses propres données
router.get('/export', requireRole('SUPER_ADMIN', 'DIRECTEUR', 'SECRETAIRE'), require('../controllers/import.controller').exporterPaiements);
router.get('/:id', ctrl.getById);
router.post('/', requireRole('SUPER_ADMIN', 'DIRECTEUR', 'SECRETAIRE'), ctrl.create);
router.put('/:id', requireRole('SUPER_ADMIN', 'DIRECTEUR', 'SECRETAIRE'), ctrl.update);
router.delete('/:id', requireRole('SUPER_ADMIN', 'DIRECTEUR'), ctrl.remove);

module.exports = router;
