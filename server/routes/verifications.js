const router = require('express').Router();
const {
  countPending,
  listVerifications,
  getVerification,
  getPhoto,
  approve,
  approveInPerson,
  askAnotherPhoto,
} = require('../controllers/verificationController');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { approveSchema, inPersonSchema, retrySchema } = require('../schemas/identitySchemas');
const { publicIdParam } = require('../utils/publicId');

router.use(authRequired, requireRole('ADMIN'));
router.param('userId', publicIdParam('Verificación no encontrada'));

router.get('/count', countPending);
router.get('/', listVerifications);
router.get('/:userId', getVerification);
router.get('/:userId/photo', getPhoto);
router.post('/:userId/approve', validateBody(approveSchema), approve);
router.post('/:userId/in-person', validateBody(inPersonSchema), approveInPerson);
router.post('/:userId/retry', validateBody(retrySchema), askAnotherPhoto);

module.exports = router;
