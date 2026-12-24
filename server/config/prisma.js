const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;

function buildDatabaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    if (!url.searchParams.has('connection_limit')) {
      const limit = process.env.PRISMA_CONNECTION_LIMIT || '5';
      url.searchParams.set('connection_limit', limit);
    }
    if (!url.searchParams.has('pool_timeout')) {
      url.searchParams.set('pool_timeout', process.env.PRISMA_POOL_TIMEOUT || '20');
    }
    return url.toString();
  } catch {
    return raw;
  }
}

/** En Amplify no hay contraseña de base: cada conexión usa un token IAM de una hora. */
function amplifyAdapter() {
  const { Pool } = require('pg');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const { createDatabaseConnector } = require('@aws-amplifygen3/db-js');

  const connector = createDatabaseConnector();
  const pool = new Pool({
    host: process.env.AMPLIFY_DATABASE_HOST,
    port: Number(process.env.AMPLIFY_DATABASE_PORT),
    database: process.env.AMPLIFY_DATABASE_NAME,
    user: 'amplify_admin',
    password: async () => (await connector.credentials()).password,
    ssl: { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });
  // Sin este listener, que la base se duerma y corte una conexión ociosa tira el proceso.
  pool.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('[db] conexión ociosa cerrada:', err.message);
  });
  return new PrismaPg(pool);
}

function createPrisma() {
  const options = {
    // Sin 'error': imprime los argumentos de la consulta, que pueden ser datos personales.
    // El error igual se lanza y lo registra errorHandler.
    log: process.env.NODE_ENV === 'development' ? ['warn'] : [],
  };
  if (process.env.AMPLIFY_DATABASE_HOST) {
    options.adapter = amplifyAdapter();
  } else {
    const url = buildDatabaseUrl();
    if (url) options.datasources = { db: { url } };
  }
  return new PrismaClient(options);
}

const prisma = globalForPrisma.__batallonPrisma ?? createPrisma();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__batallonPrisma = prisma;
}

module.exports = prisma;
