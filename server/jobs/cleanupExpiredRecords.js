const prisma = require('../config/prisma');
const { purgeExpiredPhotos } = require('../utils/identity');
const { flushSheets } = require('../utils/sheets');

const UNFINISHED_DAYS = 30;

/** Entraron con Google y nunca cargaron sus datos. Si vuelven, la cuenta se crea de nuevo. */
async function purgeUnfinishedAccounts(now) {
  const { count } = await prisma.usuario.deleteMany({
    where: {
      role: 'MEMBER',
      googleSub: { not: null },
      datosRegistrado: { is: null },
      createdAt: { lt: new Date(now.getTime() - UNFINISHED_DAYS * 864e5) },
    },
  });
  return count;
}

async function cleanupExpiredRecords() {
  const now = new Date();
  const [jtiResult, totpResult, refreshResult] = await Promise.all([
    prisma.jtiAccesoRevocado.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.codigoTotpUsado.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.sesionRefresco.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  const idPhotos = await purgeExpiredPhotos();
  const unfinishedAccounts = await purgeUnfinishedAccounts(now);
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      ts: now.toISOString(),
      action: 'cleanup.expired_records',
      revokedJti: jtiResult.count,
      totpCodes: totpResult.count,
      refreshSessions: refreshResult.count,
      idPhotos,
      unfinishedAccounts,
    })
  );
  // Lo que Google no aceptó en su momento.
  await flushSheets();
}

if (require.main === module) {
  cleanupExpiredRecords()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
}

module.exports = { cleanupExpiredRecords };
