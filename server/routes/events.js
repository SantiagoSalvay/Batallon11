const router = require('express').Router();
const {
  findEvent,
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
} = require('../controllers/eventController');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { requireExisting } = require('../middleware/requireExisting');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const { eventBodySchema, eventBodyUpdateSchema } = require('../schemas/contentSchemas');
const { publicIdParam } = require('../utils/publicId');

router.param('id', publicIdParam('Evento no encontrado'));

router.get('/', listEvents);
router.get('/:id', getEvent);
router.post(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.single('image'),
  validateBody(eventBodySchema),
  processUploadedImages,
  createEvent
);
router.put(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.single('image'),
  validateBody(eventBodyUpdateSchema),
  requireExisting(findEvent, 'Evento no encontrado'),
  processUploadedImages,
  updateEvent
);
router.delete('/:id', authRequired, requireRole('ADMIN', 'EDITOR'), deleteEvent);

module.exports = router;
