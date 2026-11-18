import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shell, type Session, type WebContents } from 'electron';

/** Folder that holds the built renderer inside the app bundle. */
export function getRendererDirectory(): string {
  return path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}`);
}

/** True only for pages that belong to this app: the Vite dev server in dev, bundled files in prod. */
export function isTrustedRendererUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);

    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
      return url.origin === new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin;
    }

    if (url.protocol !== 'file:') return false;
    const relative = path.relative(getRendererDirectory(), fileURLToPath(url));
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const { protocol } = new URL(rawUrl);
    return protocol === 'https:' || protocol === 'mailto:';
  } catch {
    return false;
  }
}

/** Applied to every WebContents the app creates (windows, devtools excluded by Electron). */
export function hardenWebContents(contents: WebContents): void {
  contents.on('will-navigate', (event) => {
    if (!isTrustedRendererUrl(event.url)) event.preventDefault();
  });

  contents.on('will-redirect', (event) => {
    if (!isTrustedRendererUrl(event.url)) event.preventDefault();
  });

  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  // Never open new Electron windows from the renderer; hand safe links to the OS browser.
  contents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
}

/** Permissions the app actually uses. Copy buttons need clipboard writes; nothing else. */
const ALLOWED_PERMISSIONS: ReadonlySet<string> = new Set(['clipboard-sanitized-write']);

/** Deny camera, microphone, notifications, etc. until a feature explicitly needs one. */
export function applySessionSecurity(session: Session): void {
  session.setPermissionRequestHandler((contents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission) && isTrustedRendererUrl(contents.getURL()));
  });
  session.setPermissionCheckHandler((_contents, permission, requestingOrigin) => {
    return ALLOWED_PERMISSIONS.has(permission) && isTrustedRendererUrl(requestingOrigin);
  });
}
