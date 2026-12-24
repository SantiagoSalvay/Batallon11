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

/** requireStageScope completa el body; en los GET la etapa de la sesión va en la query. */
function useSessionStage(req, _res, next) {
  if (req.user.role === 'COORDINATOR') req.query.stageSlug = req.user.stageSlug;
  next();
}

router.use(authRequired, requireRole('ADMIN', 'COORDINATOR'), requireStageScope);

router.get('/', useSessionStage, validateQuery(attendanceQuerySchema), getAttendance);
router.get(
  '/history',
  useSessionStage,
  validateQuery(attendanceHistorySchema),
  getAttendanceHistory
);
router.put('/', validateBody(attendanceSaveSchema), saveAttendance);

module.exports = router;
