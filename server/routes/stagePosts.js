const router = require('express').Router();
const {
  findStagePost,
  listStagePostsByStageSlug,
  createStagePost,
  updateStagePost,
  deleteStagePost,
} = require('../controllers/stagePostController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { requireExisting } = require('../middleware/requireExisting');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const {
  stagePostBodySchema,
  stagePostBodyUpdateSchema,
} = require('../schemas/contentSchemas');
const { MAX_POST_IMAGES } = require('../utils/publicacionApi');
const { publicIdParam } = require('../utils/publicId');

router.param('id', publicIdParam('Post no encontrado'));

// Sólo la usa el panel; el sitio lee /api/stages/:slug/posts.
router.get(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  requireStageScope,
  listStagePostsByStageSlug
);
router.post(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.array('image', MAX_POST_IMAGES),
  requireStageScope,
  validateBody(stagePostBodySchema),
  processUploadedImages,
  createStagePost
);
router.put(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.array('image', MAX_POST_IMAGES),
  requireStageScope,
  validateBody(stagePostBodyUpdateSchema),
  requireExisting(findStagePost, 'Post no encontrado'),
  processUploadedImages,
  updateStagePost
);
router.delete(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  requireStageScope,
  deleteStagePost
);

module.exports = router;
