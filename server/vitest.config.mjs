import { defineConfig } from 'vitest/config';

// Prisma lee server/.env por su cuenta, pero no pisa lo ya definido: así ningún test
// llega a la base real aunque se olvide de poner la falsa.
const NO_DATABASE = 'postgresql://test:test@127.0.0.1:1/test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['**/*.test.js'],
    globals: true,
    env: { DATABASE_URL: NO_DATABASE, DIRECT_URL: NO_DATABASE, AMPLIFY_DATABASE_HOST: '' },
  },
});
