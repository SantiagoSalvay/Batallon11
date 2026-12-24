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

const panel = [requireRole('ADMIN', 'COORDINATOR'), requireStageScope];
const adminOnly = requireRole('ADMIN');

router.use(authRequired);

// POST y no GET: los nombres que se buscan no quedan en la URL ni en los logs.
router.post('/search', panel, validateBody(childSearchSchema), searchChildren);
router.post('/print', panel, validateBody(printSchema), printChildren);
router.get('/:id', panel, getChild);
router.put('/stage', adminOnly, validateBody(stageChangeSchema), changeStage);
router.post('/:id/deactivate', adminOnly, deactivateChild);
router.delete('/:id', adminOnly, deleteChild);

module.exports = router;
