const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const globalForPrisma = globalThis;

/** pg lee sslmode=require como verify-full; así sigue significando "cifrada", como en la URL. */
function databaseUrl() {
  const raw = process.env.DATABASE_URL;
  return raw?.includes('sslmode=require') && !raw.includes('uselibpqcompat')
    ? `${raw}&uselibpqcompat=true`
    : raw;
}

/** En Amplify no hay contraseña de base: cada conexión usa un token IAM de una hora. */
function amplifyPool() {
  const { createDatabaseConnector } = require('@aws-amplifygen3/db-js');

  const connector = createDatabaseConnector();
  return {
    host: process.env.AMPLIFY_DATABASE_HOST,
    port: Number(process.env.AMPLIFY_DATABASE_PORT),
    database: process.env.AMPLIFY_DATABASE_NAME,
    user: 'amplify_admin',
    password: async () => (await connector.credentials()).password,
    ssl: { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  };
}

function localPool() {
  return {
    connectionString: databaseUrl(),
    max: Number(process.env.PRISMA_CONNECTION_LIMIT || 5),
    connectionTimeoutMillis: Number(process.env.PRISMA_POOL_TIMEOUT || 20) * 1000,
  };
}

function createPrisma() {
  const pool = process.env.AMPLIFY_DATABASE_HOST ? amplifyPool() : localPool();
  return new PrismaClient({
    adapter: new PrismaPg(pool, {
      // La base se duerme y corta las conexiones ociosas.
      onPoolError: (err) => {
        // eslint-disable-next-line no-console
        console.error('[db] conexión ociosa cerrada:', err.message);
      },
    }),
    // Sin 'error': imprime los argumentos de la consulta, que pueden ser datos personales.
    // El error igual se lanza y lo registra errorHandler.
    log: process.env.NODE_ENV === 'development' ? ['warn'] : [],
  });
}

const prisma = globalForPrisma.__batallonPrisma ?? createPrisma();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__batallonPrisma = prisma;
}

module.exports = prisma;
