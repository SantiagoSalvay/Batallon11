const router = require('express').Router();
const {
  findPost,
  listPosts,
  getPost,
  createPost,
  updatePost,
  deletePost,
} = require('../controllers/postController');
const { authRequired, requireRole } = require('../middleware/auth');
const { attachUserOptional } = require('../middleware/attachUserOptional');
const { upload } = require('../middleware/upload');
const { processUploadedImages, tagUploadKind } = require('../middleware/processImage');
const { requireExisting } = require('../middleware/requireExisting');
const { uploadLimiter } = require('../middleware/uploadLimiter');
const { validateBody } = require('../middleware/validateRequest');
const { postBodySchema, postBodyUpdateSchema } = require('../schemas/contentSchemas');
const { MAX_POST_IMAGES } = require('../utils/publicacionApi');
const { publicIdParam } = require('../utils/publicId');

router.param('id', publicIdParam('Post no encontrado'));

router.get('/', attachUserOptional, listPosts);
router.get('/:id', attachUserOptional, getPost);

router.post(
  '/',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.array('image', MAX_POST_IMAGES),
  validateBody(postBodySchema),
  processUploadedImages,
  createPost
);
router.put(
  '/:id',
  authRequired,
  requireRole('ADMIN', 'EDITOR'),
  uploadLimiter,
  tagUploadKind('publicaciones'),
  upload.array('image', MAX_POST_IMAGES),
  validateBody(postBodyUpdateSchema),
  requireExisting(findPost, 'Post no encontrado'),
  processUploadedImages,
  updatePost
);
router.delete('/:id', authRequired, requireRole('ADMIN', 'EDITOR'), deletePost);

module.exports = router;
