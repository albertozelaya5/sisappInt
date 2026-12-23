import { defineConfig } from 'vitest/config';
import { aliases } from './vite.aliases.mts';

// Main-process tests run on the system Node (22.12+), which ships the same `node:sqlite`.
export default defineConfig({
  resolve: { alias: aliases },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
