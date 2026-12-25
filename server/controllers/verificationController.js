const prisma = require('../config/prisma');
const { audit } = require('../utils/auditLog');
const { decryptBytes } = require('../utils/cryptoAtRest');
const { currentIdentity, expiryLimit, identityView, isVerified } = require('../utils/identity');
const { isoDay, ageFrom, parseId, readDni } = require('../utils/memberView');
const { lockAccount, changeMembers } = require('../utils/memberChanges');

const isMember = { role: 'MEMBER', datosRegistrado: { isNot: null } };

const notFound = (res) => res.status(404).json({ message: 'Verificación no encontrada' });

const conflict = (message) => ({ status: 409, body: { code: 'CONFLICT', message } });
const CHANGED = 'Esta verificación cambió mientras la mirabas. Revisala de nuevo.';

/** Esperan una decisión. Las fotos vencidas no cuentan aunque la limpieza no haya pasado. */
const pendingWhere = () => ({
  status: 'EN_REVISION',
  usuario: isMember,
  OR: [{ method: 'EN_PERSONA' }, { submittedAt: { gt: expiryLimit() } }],
});

async function countPending(_req, res, next) {
  try {
    res.json({ pending: await prisma.verificacionIdentidad.count({ where: pendingWhere() }) });
  } catch (err) {
    next(err);
  }
}

async function listVerifications(_req, res, next) {
  try {
    const rows = await prisma.verificacionIdentidad.findMany({
      where: { OR: [pendingWhere(), { changedAt: { not: null }, usuario: isMember }] },
      include: {
        usuario: {
          select: {
            datosRegistrado: { select: { firstName: true, lastName: true } },
            _count: { select: { integrantes: { where: { titularId: null, deactivatedAt: null } } } },
          },
        },
      },
      orderBy: [{ submittedAt: { sort: 'asc', nulls: 'last' } }, { userId: 'asc' }],
    });
    res.json({
      items: rows.map(currentIdentity).map((row) => ({
        userId: row.userId,
        firstName: row.usuario.datosRegistrado.firstName,
        lastName: row.usuario.datosRegistrado.lastName,
        status: row.status,
        method: row.method,
        autoResult: row.autoResult,
        submittedAt: row.submittedAt,
        changedAt: row.changedAt,
        childrenCount: row.usuario._count.integrantes,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function getVerification(req, res, next) {
  try {
    const id = parseId(req.params.userId);
    const user =
      id !== null &&
      (await prisma.usuario.findFirst({
        where: { id, ...isMember },
        select: {
          datosRegistrado: true,
          verificacion: {
            include: { foto: { select: { userId: true } }, decididaPor: { select: { name: true } } },
          },
          integrantes: { where: { deactivatedAt: null }, orderBy: { id: 'asc' } },
        },
      }));
    if (!user) return notFound(res);

    const d = user.datosRegistrado;
    const row = currentIdentity(user.verificacion);
    const { status, method, reason, submittedAt, expiresAt, decidedAt } = identityView(row);
    audit(req, 'identity.view', { memberId: id });
    res.json({
      userId: id,
      account: {
        firstName: d.firstName,
        lastName: d.lastName,
        dni: readDni({ id, dniEncrypted: d.dniEncrypted }),
        birthDate: isoDay(d.birthDate),
        age: ageFrom(d.birthDate),
      },
      status,
      method,
      autoResult: row?.autoResult ?? null,
      autoDiffs: row?.autoDiffs ?? [],
      reason,
      submittedAt,
      expiresAt,
      changedAt: row?.changedAt ?? null,
      hasPhoto: status === 'EN_REVISION' && Boolean(row.foto),
      version: row?.version ?? 0,
      decidedAt,
      decidedBy: row?.decididaPor?.name ?? null,
      children: user.integrantes.map((m) => ({
        id: m.id,
        firstName: m.firstName,
        lastName: m.lastName,
        age: ageFrom(m.birthDate),
        stageSlug: m.stageSlug,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function getPhoto(req, res, next) {
  try {
    const userId = parseId(req.params.userId);
    const photo =
      userId !== null &&
      (await prisma.fotoDni.findFirst({
        where: { userId, createdAt: { gt: expiryLimit() }, verificacion: { status: 'EN_REVISION' } },
      }));
    if (!photo) return res.status(404).json({ message: 'No hay una foto para revisar.' });

    const image = decryptBytes(photo.dataEncrypted);
    audit(req, 'identity.photo.view', { memberId: userId });
    res.set({
      'Content-Type': 'image/jpeg',
      'Content-Length': image.length,
      'Content-Disposition': 'inline',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    // end() y no send(): sin ETag, que sería una huella de la foto.
    res.end(image);
  } catch (err) {
    next(err);
  }
}

/** Todo lo anotado con esta cuenta; también las bajas: si vuelven, la cuenta ya está verificada. */
async function approveMembers(tx, userId, approvedAt, mark) {
  const where = { userId, approvedAt: null };
  const members = await tx.integrante.findMany({ where });
  await tx.integrante.updateMany({ where, data: { approvedAt } });
  await mark(members.map((m) => ({ ...m, approvedAt })), { attendance: true });
}

/**
 * Decide sobre la versión que vio el ADMIN. `check` devuelve el motivo si no corresponde.
 * La foto se borra en la misma transacción.
 */
const decide = (action, check, fields) => async (req, res, next) => {
  try {
    const userId = parseId(req.params.userId);
    if (userId === null) return notFound(res);

    const failure = await changeMembers(async (tx, mark) => {
      await lockAccount(tx, userId);
      const user = await tx.usuario.findFirst({
        where: { id: userId, ...isMember },
        select: { datosRegistrado: true, verificacion: { include: { foto: { select: { userId: true } } } } },
      });
      if (!user) return { status: 404, body: { message: 'Verificación no encontrada' } };

      const row = currentIdentity(user.verificacion);
      if ((row?.version ?? 0) !== req.body.version) return conflict(CHANGED);
      const problem = check(row);
      if (problem) return conflict(problem);

      const now = new Date();
      const data = { ...fields(req.body), decidedAt: now, decidedById: req.user.id };
      if (isVerified(data)) {
        if (ageFrom(user.datosRegistrado.birthDate) < 18) {
          const message = 'Según los datos cargados, esta persona todavía no cumplió 18 años.';
          return { status: 409, body: { code: 'UNDERAGE', message } };
        }
        Object.assign(data, { reason: null, changedAt: null });
      }
      await tx.verificacionIdentidad.upsert({
        where: { userId },
        create: { userId, version: 1, ...data },
        update: { version: { increment: 1 }, ...data },
      });
      await tx.fotoDni.deleteMany({ where: { userId } });
      if (isVerified(data)) await approveMembers(tx, userId, now, mark);
      return null;
    });
    if (failure) return res.status(failure.status).json(failure.body);

    audit(req, action, { memberId: userId, ...(req.body.reason && { reason: req.body.reason }) });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

const inReview = (row) => row?.status === 'EN_REVISION';

const approve = decide(
  'identity.approve',
  (row) => !(inReview(row) && row.foto) && 'No hay una foto para aprobar.',
  () => ({ status: 'VERIFICADA', method: 'FOTO' })
);

const approveInPerson = decide(
  'identity.approve_in_person',
  (row) => isVerified(row) && 'Esta cuenta ya está verificada.',
  () => ({ status: 'VERIFICADA', method: 'EN_PERSONA', autoResult: null, autoDiffs: [] })
);

const askAnotherPhoto = decide(
  'identity.retry',
  (row) => !inReview(row) && 'No hay nada para revisar en esta cuenta.',
  ({ reason }) => ({ status: 'OTRA_FOTO', reason, autoResult: null, autoDiffs: [] })
);

module.exports = {
  countPending,
  listVerifications,
  getVerification,
  getPhoto,
  approve,
  approveInPerson,
  askAnotherPhoto,
};
