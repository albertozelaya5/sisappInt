import path from 'node:path';
import { app, BrowserWindow, nativeTheme } from 'electron';
import { getRendererDirectory } from './security';

const BACKGROUND = { dark: '#0c0e13', light: '#fafafa' } as const;

export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    title: 'Interview Copilot',
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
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
  });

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
