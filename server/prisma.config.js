require('dotenv').config({ path: require('path').resolve(__dirname, '.env'), quiet: true });

module.exports = {
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.js' },
  // Solo la usan migrate y studio; generate corre sin base.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
};
