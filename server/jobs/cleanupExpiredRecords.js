const prisma = require('../config/prisma');

async function cleanupExpiredRecords() {
  const now = new Date();
  const [jtiResult, totpResult, refreshResult] = await Promise.all([
    prisma.jtiAccesoRevocado.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.codigoTotpUsado.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.sesionRefresco.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      ts: now.toISOString(),
      action: 'cleanup.expired_records',
      revokedJti: jtiResult.count,
      totpCodes: totpResult.count,
      refreshSessions: refreshResult.count,
    })
  );
}

if (require.main === module) {
  cleanupExpiredRecords()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
}

module.exports = { cleanupExpiredRecords };
