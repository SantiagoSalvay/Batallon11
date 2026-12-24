const router = require('express').Router();
const {
  listStagePostsByStageSlug,
  createStagePost,
  updateStagePost,
  deleteStagePost,
} = require('../controllers/stagePostController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const {
  stagePostBodySchema,
  stagePostBodyUpdateSchema,
} = require('../schemas/contentSchemas');
const { MAX_POST_IMAGES } = require('../utils/publicacionApi');

// Sólo la usa el panel; el sitio lee /api/stages/:slug/posts.
router.get(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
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
  processUploadedImages,
  validateBody(stagePostBodySchema),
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
  processUploadedImages,
  validateBody(stagePostBodyUpdateSchema),
  updateStagePost
);
router.delete(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR', 'COORDINATOR'),
  deleteStagePost
);

module.exports = router;
