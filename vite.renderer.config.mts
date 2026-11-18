import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { aliases, fromRoot } from './vite.aliases.mts';

/**
 * Content Security Policy injected into index.html.
 * Dev needs inline scripts/styles and a websocket for React Fast Refresh and Vite HMR;
 * the packaged app only loads its own bundled files.
 */
const CSP = {
  development: [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self' ws://localhost:* http://localhost:*",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ],
  production: [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ],
};

function contentSecurityPolicy(isDev: boolean): Plugin {
  const policy = (isDev ? CSP.development : CSP.production).join('; ');
  return {
    name: 'interview-copilot:csp',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

// `main_window` must match the renderer name in forge.config.mts.
export default defineConfig(({ command }) => ({
  root: fromRoot('src/renderer'),
  publicDir: fromRoot('public'),
  build: {
    outDir: fromRoot('.vite/renderer/main_window'),
    emptyOutDir: true,
  },
  plugins: [react(), tailwindcss(), contentSecurityPolicy(command === 'serve')],
  resolve: { alias: aliases },
}));
