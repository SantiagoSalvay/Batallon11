import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@shared': path.resolve(import.meta.dirname, '../shared') } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.js'],
  },
});
