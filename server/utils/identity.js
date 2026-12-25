const prisma = require('../config/prisma');

const PHOTO_DAYS = 30;

const EXPIRED = {
  status: 'FALTA',
  method: null,
  autoResult: null,
  autoDiffs: [],
  reason: 'VENCIDA',
  submittedAt: null,
};

/** Las fotos enviadas hasta este momento ya vencieron. */
const expiryLimit = () => new Date(Date.now() - PHOTO_DAYS * 864e5);

/** Una foto vencida vale como si ya se hubiera borrado, aunque la limpieza todavía no pasó. */
function currentIdentity(row) {
  const waitsPhoto = row?.status === 'EN_REVISION' && row.method === 'FOTO';
  return waitsPhoto && row.submittedAt <= expiryLimit() ? { ...row, ...EXPIRED } : row;
}

const isVerified = (row) => row?.status === 'VERIFICADA';

/** Alcanza con haber mandado la foto o elegido mostrarlo en persona. */
const canAddMembers = (row) => isVerified(row) || currentIdentity(row)?.status === 'EN_REVISION';

function identityView(stored) {
  const row = currentIdentity(stored);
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

/**
 * Los datos del adulto cambiaron: lo enviado o aprobado ya no vale. Dentro de la transacción del
 * cambio. La versión sube siempre: el ADMIN pudo tener abiertos los datos anteriores.
 */
async function resetIdentity(tx, userId) {
  const row = await tx.verificacionIdentidad.findUnique({ where: { userId } });
  if (!row) {
    await tx.verificacionIdentidad.create({ data: { userId, version: 1 } });
    return;
  }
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
  const before = expiryLimit();
  return prisma.$transaction(async (tx) => {
    // Primero la verificación, como al subir y al decidir: así no se traban entre sí.
    await tx.verificacionIdentidad.updateMany({
      where: { status: 'EN_REVISION', method: 'FOTO', submittedAt: { lte: before } },
      data: { ...EXPIRED, version: { increment: 1 } },
    });
    const { count } = await tx.fotoDni.deleteMany({ where: { createdAt: { lte: before } } });
    return count;
  });
}

module.exports = {
  PHOTO_DAYS,
  expiryLimit,
  currentIdentity,
  isVerified,
  canAddMembers,
  identityView,
  resetIdentity,
  purgeExpiredPhotos,
};
