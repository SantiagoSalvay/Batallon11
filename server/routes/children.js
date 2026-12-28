const router = require('express').Router();
const {
  searchChildren,
  getChild,
  printChildren,
  changeStage,
  deactivateChild,
  deleteChild,
} = require('../controllers/childrenController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { printSchema, childSearchSchema, stageChangeSchema } = require('../schemas/childrenSchemas');
const { isPublicId, publicIdParam } = require('../utils/publicId');

const panel = [requireRole('ADMIN', 'COORDINATOR'), requireStageScope];
const adminOnly = requireRole('ADMIN');

/** Antes de validar: con un número viejo o un texto cualquiera, esa persona no existe. */
function requirePublicIds(req, res, next) {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.every(isPublicId)) return next();
  return res.status(404).json({ message: 'Persona no encontrada' });
}

router.use(authRequired);
router.param('id', publicIdParam('Persona no encontrada'));

// POST y no GET: los nombres que se buscan no quedan en la URL ni en los logs.
router.post('/search', panel, validateBody(childSearchSchema), searchChildren);
router.post('/print', panel, validateBody(printSchema), printChildren);
router.get('/:id', panel, getChild);
router.put('/stage', adminOnly, requirePublicIds, validateBody(stageChangeSchema), changeStage);
router.post('/:id/deactivate', adminOnly, deactivateChild);
router.delete('/:id', adminOnly, deleteChild);

module.exports = router;
