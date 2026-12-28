// MIGRATION: Ejecutar UNA VEZ tras desplegar cifrado TOTP, luego eliminar este script.
require('dotenv').config({ quiet: true });

const prisma = require('../config/prisma');
const { encrypt } = require('../utils/cryptoAtRest');

async function main() {
  const users = await prisma.usuario.findMany({
    where: { totpEnabled: true, totpSecret: { not: null } },
  });
  for (const u of users) {
    if (u.totpSecret.split('.').length !== 3) {
      await prisma.usuario.update({
        where: { id: u.id },
        data: { totpSecret: encrypt(u.totpSecret) },
      });
      // eslint-disable-next-line no-console
      console.log(`Migrado: ${u.email}`);
    }
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
