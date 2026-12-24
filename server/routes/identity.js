const router = require('express').Router();
const { authRequired, requireRole } = require('../middleware/auth');

router.use(authRequired, requireRole('MEMBER'));

module.exports = router;
