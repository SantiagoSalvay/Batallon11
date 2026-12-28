const router = require('express').Router();
const {
  findImage,
  listImages,
  createImage,
  updateImage,
  deleteImage,
} = require('../controllers/galleryController');
const { authRequired, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { requireExisting } = require('../middleware/requireExisting');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const { galleryImageSchema } = require('../schemas/contentSchemas');
const { publicIdParam } = require('../utils/publicId');

router.param('id', publicIdParam('Imagen no encontrada'));

router.get('/', listImages);
router.post(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('galerias'),
  upload.single('image'),
  validateBody(galleryImageSchema),
  processUploadedImages,
  createImage
);
router.put(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('galerias'),
  upload.single('image'),
  validateBody(galleryImageSchema.partial()),
  requireExisting(findImage, 'Imagen no encontrada'),
  processUploadedImages,
  updateImage
);
router.delete('/:id', authRequired, requireRole('ADMIN', 'EDITOR'), deleteImage);

module.exports = router;
