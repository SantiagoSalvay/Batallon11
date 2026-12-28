const router = require('express').Router();
const {
  searchMembers,
  getMember,
  revokePhotoConsent,
  deleteMember,
} = require('../controllers/memberController');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { memberSearchSchema } = require('../schemas/memberSchemas');
const { publicIdParam } = require('../utils/publicId');

router.use(authRequired, requireRole('ADMIN'));
router.param('id', publicIdParam('Registrado no encontrado'));

// POST y no GET: lo que se busca (nombres, emails) no queda en la URL ni en los logs.
router.post('/search', validateBody(memberSearchSchema), searchMembers);
router.get('/:id', getMember);
router.post('/:id/revoke-photo-consent', revokePhotoConsent);
router.delete('/:id', deleteMember);

module.exports = router;
