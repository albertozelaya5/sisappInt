import path from 'node:path';
import { app, BrowserWindow, nativeTheme } from 'electron';
import { getRendererDirectory } from './security';

const BACKGROUND = {
  dark: '#0c0e13',
  light: '#fafafa',
} as const;

function enableContentProtection(window: BrowserWindow): void {
  // Electron supports this API on Windows and macOS.
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    console.warn(`[main] Content protection is not supported on ${process.platform}`);
    return;
  }

  try {
    window.setContentProtection(true);

    if (!window.isContentProtected()) {
      console.warn('[main] Content protection could not be verified');
    }
  } catch (error) {
    console.error('[main] Failed to enable content protection:', error);
  }
}

export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    title: 'sisappInt',
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    skipTaskbar: true,
    autoHideMenuBar: true,

    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    },

    backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
  });

  // Enable protection before displaying or loading the application.
  enableContentProtection(window);

  window.once('ready-to-show', () => {
    window.show();
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(path.join(getRendererDirectory(), 'index.html'));
  }

  return window;
}
