const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { getSheet, syncSheet } = require('../controllers/sheetController');
const { authRequired, requireRole } = require('../middleware/auth');

// Rehacer todo gasta la cuota por minuto de Google.
const syncLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user.id),
  message: { message: 'Actualizaste la planilla muchas veces seguidas. Probá en unos minutos.' },
});

router.use(authRequired, requireRole('ADMIN'));

router.get('/', getSheet);
router.post('/sync', syncLimiter, syncSheet);

module.exports = router;
