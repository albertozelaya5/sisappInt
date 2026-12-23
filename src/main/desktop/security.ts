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

/** Permissions the app actually uses. Copy buttons need clipboard writes; voice needs audio capture. */
const ALLOWED_PERMISSIONS: ReadonlySet<string> = new Set([
  'clipboard-sanitized-write',
  'audioCapture',
]);

/**
 * getUserMedia arrives as the generic "media" permission. Only the microphone is needed:
 * a request that also asks for video is rejected.
 */
function isMicrophoneOnly(details: unknown): boolean {
  if (!details || typeof details !== 'object') return true;
  const request = details as { mediaTypes?: readonly string[]; mediaType?: string };
  const types = request.mediaTypes ?? (request.mediaType ? [request.mediaType] : []);
  if (types.length === 0) return true;
  // The permission *check* reports mediaType "unknown" for generic probes such as
  // enumerateDevices; rejecting it makes getUserMedia fail with "Permission denied".
  // Only an explicit video request is refused.
  return !types.includes('video');
}

/** The packaged renderer is a `file:` URL, so the origin alone is not always a trusted URL. */
function isTrustedContents(contents: WebContents | null, requestingOrigin: string): boolean {
  const pageUrl = contents?.getURL() ?? '';
  return isTrustedRendererUrl(pageUrl) || isTrustedRendererUrl(requestingOrigin);
}

/** Deny camera, notifications, etc. until a feature explicitly needs one. */
export function applySessionSecurity(session: Session): void {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (!isTrustedContents(contents, contents.getURL())) {
      callback(false);
      return;
    }
    if (permission === 'media') {
      callback(isMicrophoneOnly(details));
      return;
    }
    // The renderer's explicit getDisplayMedia action opens Chromium's source picker.
    // That picker still requires Electron to grant its separate display-capture permission.
    // Keep it limited to our trusted app origin; the user chooses the actual source there.
    if (permission === 'display-capture') {
      callback(true);
      return;
    }
    callback(ALLOWED_PERMISSIONS.has(permission));
  });
  session.setPermissionCheckHandler((contents, permission, requestingOrigin, details) => {
    if (!isTrustedContents(contents, requestingOrigin)) return false;
    if (permission === 'media') return isMicrophoneOnly(details);
    if (permission === 'display-capture') return true;
    return ALLOWED_PERMISSIONS.has(permission);
  });
}
