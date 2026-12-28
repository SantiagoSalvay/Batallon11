const router = require('express').Router();
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const slowDown = require('express-slow-down');
const { callback, login, register, refresh, logout, prepare, me } = require('../controllers/authController');
const google = require('../controllers/googleController');
const { authRequired } = require('../middleware/auth');
const { attachUserOptional } = require('../middleware/attachUserOptional');
const { validateBody } = require('../middleware/validateRequest');
const {
  callbackSchema,
  loginSchema,
  registerSchema,
  googleStartSchema,
} = require('../schemas/authSchemas');
const { isRegistrationOpen } = require('../utils/registration');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_MAX_ATTEMPTS || 10),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase().slice(0, 255) : '';
    const ip = ipKeyGenerator(req.ip);
    return email ? `${ip}:${email}` : ip;
  },
  message: { message: 'Demasiados intentos. Intentá más tarde.' },
});

const loginSlow = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 3,
  delayMs: () => 120,
  maxDelayMs: 2500,
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Demasiados registros desde esta conexión. Intentá más tarde.' },
});

function registrationOpen(_req, res, next) {
  if (isRegistrationOpen()) return next();
  return res.status(403).json({ message: 'El registro todavía no está abierto.' });
}

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.REFRESH_RATE_LIMIT_MAX || 30),
  standardHeaders: true,
  legacyHeaders: false,
});

// Cada vez que se abre el formulario se pide uno: el margen es mayor que el de los intentos.
const callbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Demasiados intentos. Intentá más tarde.' },
});

// Por IP, con margen: un sábado puede haber muchas familias en la misma red.
const googleLimiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    ...options,
  });
const googleStartLimiter = googleLimiter({
  message: { message: 'Demasiados intentos. Intentá más tarde.' },
});
const googleCallbackLimiter = googleLimiter({
  handler: (_req, res) => res.redirect(303, '/iniciar-sesion?google=error'),
});

// Aca vivia POST /gate, que emitia un "gate token" a cualquiera que lo pidiera
// y por lo tanto no agregaba ninguna barrera. El acceso al panel se apoya en la
// contrasena, el TOTP opcional, los limites de abajo y el rol; el formulario
// (/iniciar-sesion) es publico y tambien lo usan las cuentas MEMBER.

router.get('/prepare', prepare);

router.post('/callback', callbackLimiter, validateBody(callbackSchema), callback);
router.post('/login', loginSlow, loginLimiter, validateBody(loginSchema), login);
router.post('/register', registrationOpen, registerLimiter, validateBody(registerSchema), register);
router.post('/refresh', refreshLimiter, refresh);
// Sin authRequired: con el access token vencido igual hay que borrar el refresh.
router.post('/logout', attachUserOptional, logout);
router.get('/me', authRequired, me);

router.get('/google/status', google.status);
router.post(
  '/google/start',
  googleStartLimiter,
  validateBody(googleStartSchema),
  attachUserOptional,
  google.start
);
// GET que cambia estado, sin CSRF: lo protege el state atado a la cookie.
router.get('/google/callback', googleCallbackLimiter, attachUserOptional, google.callback);

module.exports = router;
