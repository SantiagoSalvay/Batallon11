const router = require('express').Router();
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const {
  requireOpenRegistration,
  requireSubmittable,
  submitPhoto,
  chooseInPerson,
} = require('../controllers/identityController');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { photoConsentSchema } = require('../schemas/identitySchemas');

const photoLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `dni:${req.user.id}`,
  message: { message: 'Hiciste muchos intentos. Probá de nuevo en una hora.' },
});

// Solo en memoria: la foto sin cifrar nunca toca el disco.
const receivePhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 1024, parts: 6 },
}).single('photo');

function uploadPhoto(req, res, next) {
  receivePhoto(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'La foto pesa más de 5 MB. Probá con otra más liviana.'
        : 'No pudimos recibir la foto. Probá de nuevo.';
    res
      .status(400)
      .json({ message: 'Datos de entrada inválidos.', errors: [{ field: 'photo', message }] });
  });
}

router.use(authRequired, requireRole('MEMBER'));

router.post(
  '/photo',
  requireOpenRegistration,
  requireSubmittable,
  photoLimiter,
  uploadPhoto,
  validateBody(photoConsentSchema),
  submitPhoto
);
router.post('/in-person', requireOpenRegistration, chooseInPerson);

module.exports = router;
