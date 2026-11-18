import path from 'node:path';

const fromRoot = (relativePath: string): string => path.resolve(import.meta.dirname, relativePath);

/** Import aliases shared by the main, preload and renderer builds. Keep in sync with tsconfig.base.json. */
export const aliases = {
  '@shared': fromRoot('src/shared'),
  '@main': fromRoot('src/main'),
  '@renderer': fromRoot('src/renderer'),
};

export { fromRoot };
