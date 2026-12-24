const router = require('express').Router();
const { authRequired, requireRole } = require('../middleware/auth');

router.use(authRequired, requireRole('ADMIN'));

module.exports = router;
