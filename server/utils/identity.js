const prisma = require('../config/prisma');

const PHOTO_DAYS = 30;

const isVerified = (row) => row?.status === 'VERIFICADA';

/** Alcanza con haber mandado la foto o elegido mostrarlo en persona. */
const canAddMembers = (row) => isVerified(row) || row?.status === 'EN_REVISION';

function identityView(row) {
  const waitsPhoto = row?.status === 'EN_REVISION' && row.method === 'FOTO';
  return {
    status: row?.status ?? 'FALTA',
    method: row?.method ?? null,
    reason: row?.reason ?? null,
    submittedAt: row?.submittedAt ?? null,
    expiresAt: waitsPhoto ? new Date(row.submittedAt.getTime() + PHOTO_DAYS * 864e5) : null,
    decidedAt: row?.decidedAt ?? null,
  };
}

/** Los datos del adulto cambiaron: lo enviado o aprobado ya no vale. Dentro de la transacción del cambio. */
async function resetIdentity(tx, userId) {
  const row = await tx.verificacionIdentidad.findUnique({ where: { userId } });
  if (!row || row.status === 'FALTA') return;
  await tx.fotoDni.deleteMany({ where: { userId } });
  await tx.verificacionIdentidad.update({
    where: { userId },
    data: {
      status: 'FALTA',
      method: null,
      autoResult: null,
      autoDiffs: [],
      reason: null,
      submittedAt: null,
      version: { increment: 1 },
      ...(isVerified(row) && { changedAt: new Date() }),
    },
  });
}

/** Si nadie la revisó a tiempo, la foto se borra y se pide de nuevo. */
async function purgeExpiredPhotos() {
  const before = new Date(Date.now() - PHOTO_DAYS * 864e5);
  return prisma.$transaction(async (tx) => {
    const expired = await tx.fotoDni.findMany({
      where: { createdAt: { lte: before } },
      select: { userId: true },
    });
    const userId = { in: expired.map((f) => f.userId) };
    const { count } = await tx.fotoDni.deleteMany({ where: { userId, createdAt: { lte: before } } });
    await tx.verificacionIdentidad.updateMany({
      where: { userId, status: 'EN_REVISION', method: 'FOTO', submittedAt: { lte: before } },
      data: {
        status: 'FALTA',
        method: null,
        autoResult: null,
        autoDiffs: [],
        reason: 'VENCIDA',
        submittedAt: null,
        version: { increment: 1 },
      },
    });
    return count;
  });
}

module.exports = {
  PHOTO_DAYS,
  isVerified,
  canAddMembers,
  identityView,
  resetIdentity,
  purgeExpiredPhotos,
};
