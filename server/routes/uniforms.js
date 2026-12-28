const router = require('express').Router();
const { getUniforms, getSettings, updateSettings } = require('../controllers/uniformController');
const { authRequired, requireRole } = require('../middleware/auth');
const { validateBody } = require('../middleware/validateRequest');
const { uniformSettingsSchema } = require('../schemas/uniformSchemas');

const manager = requireRole('UNIFORMS', 'ADMIN');

router.use(authRequired);

router.get('/', requireRole('MEMBER'), getUniforms);
router.get('/settings', manager, getSettings);
router.put('/settings', manager, validateBody(uniformSettingsSchema), updateSettings);

module.exports = router;
