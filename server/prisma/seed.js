require('dotenv').config({ quiet: true });

const prisma = require('../config/prisma');
const { syncUsersFromEnv } = require('../lib/syncUsers');

syncUsersFromEnv()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
