const router = require('express').Router();
const {
  listMixedImages,
  listImagesByStageSlug,
  createImage,
  updateImage,
  deleteImage,
} = require('../controllers/stageGalleryController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const { stageGalleryImageSchema } = require('../schemas/contentSchemas');
const { publicIdParam } = require('../utils/publicId');

router.param('id', publicIdParam('Imagen no encontrada'));

router.get('/mixed', listMixedImages);
router.get('/', listImagesByStageSlug);
router.post(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  uploadLimiter,
  tagUploadKind('galerias'),
  upload.single('image'),
  requireStageScope,
  processUploadedImages,
  validateBody(stageGalleryImageSchema),
  createImage
);
router.put(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  uploadLimiter,
  tagUploadKind('galerias'),
  upload.single('image'),
  requireStageScope,
  processUploadedImages,
  validateBody(stageGalleryImageSchema.partial()),
  updateImage
);
router.delete(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  requireStageScope,
  deleteImage
);

module.exports = router;
