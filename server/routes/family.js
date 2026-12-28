const router = require('express').Router();
const {
  loadActiveMember,
  loadMemberForPhotos,
  loadAnyMember,
  getFamily,
  requireAdultAccount,
  createAccount,
  updateAccount,
  addMember,
  updateMember,
  setPhotoConsent,
  saveHealth,
  deleteHealth,
  deactivateMember,
} = require('../controllers/familyController');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { isRegistrationOpen } = require('../utils/registration');
const { completeAccountSchema } = require('../schemas/authSchemas');
const {
  accountSchema,
  addMemberSchema,
  updateChildSchema,
  updateSelfSchema,
  photoConsentSchema,
  healthSchema,
} = require('../schemas/familySchemas');
const { publicIdParam } = require('../utils/publicId');

router.use(authRequired, requireRole('MEMBER'));
router.param('id', publicIdParam('Persona no encontrada'));

// Con el registro cerrado los textos legales no están publicados: no se reciben datos nuevos.
function requireOpenRegistration(_req, res, next) {
  if (isRegistrationOpen()) return next();
  return res
    .status(403)
    .json({ code: 'REGISTRATION_CLOSED', message: 'El registro todavía no está abierto.' });
}

router.get('/', getFamily);
router.post('/account', requireOpenRegistration, validateBody(completeAccountSchema), createAccount);
// Antes de validar: a un menor se le explica por qué, sea cual sea la fecha que mande.
router.put('/account', requireAdultAccount, validateBody(accountSchema), updateAccount);
router.post('/members', requireOpenRegistration, validateBody(addMemberSchema), addMember);

// La persona se busca antes de validar: lo ajeno es 404 aunque los datos estén mal.
router.put(
  '/members/:id',
  loadActiveMember,
  (req, res, next) =>
    validateBody(req.member.titularId === null ? updateChildSchema : updateSelfSchema)(req, res, next),
  updateMember
);
router.put('/members/:id/photo-consent', loadMemberForPhotos, validateBody(photoConsentSchema), setPhotoConsent);
router.put(
  '/members/:id/health',
  requireOpenRegistration,
  loadActiveMember,
  validateBody(healthSchema),
  saveHealth
);
router.delete('/members/:id/health', loadAnyMember, deleteHealth);
router.post('/members/:id/deactivate', loadActiveMember, deactivateMember);

module.exports = router;
