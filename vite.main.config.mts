import { defineConfig } from 'vite';
import { aliases } from './vite.aliases.mts';

// Forge merges this with its own main-process defaults (CJS output in .vite/build).
export default defineConfig({
  resolve: { alias: aliases },
  build: {
    rollupOptions: {
      // Built-in SQLite driver shipped with Electron's Node runtime.
      external: ['node:sqlite'],
    },
  },
});
