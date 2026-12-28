const router = require('express').Router();
const {
  getAttendance,
  saveAttendance,
  getAttendanceHistory,
} = require('../controllers/attendanceController');
const { authRequired, requireRole, requireStageScope } = require('../middleware/auth');
const { validateBody, validateQuery } = require('../middleware/validateRequest');
const {
  attendanceQuerySchema,
  attendanceHistorySchema,
  attendanceSaveSchema,
} = require('../schemas/attendanceSchemas');
const { isPublicId } = require('../utils/publicId');

/** requireStageScope completa el body; en los GET la etapa de la sesión va en la query. */
function useSessionStage(req, _res, next) {
  if (req.user.role === 'COORDINATOR') {
    // En Express 5 req.query se recalcula en cada lectura: hay que reemplazarla entera.
    Object.defineProperty(req, 'query', { value: { ...req.query, stageSlug: req.user.stageSlug } });
  }
  next();
}

/** Antes de validar: con un número viejo o un texto cualquiera, esa persona no existe. */
function requirePublicIds(req, res, next) {
  const entries = req.body?.entries;
  if (!Array.isArray(entries) || entries.every((e) => isPublicId(e?.id))) return next();
  return res.status(404).json({ message: 'Persona no encontrada' });
}

router.use(authRequired, requireRole('ADMIN', 'COORDINATOR'), requireStageScope);

router.get('/', useSessionStage, validateQuery(attendanceQuerySchema), getAttendance);
router.get(
  '/history',
  useSessionStage,
  validateQuery(attendanceHistorySchema),
  getAttendanceHistory
);
router.put('/', requirePublicIds, validateBody(attendanceSaveSchema), saveAttendance);

module.exports = router;
