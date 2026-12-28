const router = require('express').Router();
const {
  findImage,
  listMixedImages,
  listImagesByStageSlug,
  createImage,
  updateImage,
  deleteImage,
} = require('../controllers/stageGalleryController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { requireExisting } = require('../middleware/requireExisting');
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
  validateBody(stageGalleryImageSchema),
  processUploadedImages,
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
  validateBody(stageGalleryImageSchema.partial()),
  requireExisting(findImage, 'Imagen no encontrada'),
  processUploadedImages,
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
