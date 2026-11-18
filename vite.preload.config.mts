import { defineConfig } from 'vite';
import { aliases } from './vite.aliases.mts';

// The preload runs sandboxed, so everything it imports must be bundled into one CJS file.
export default defineConfig({
  resolve: { alias: aliases },
});
