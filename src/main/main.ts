import path from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import started from 'electron-squirrel-startup';
import { openDatabase, type DatabaseHandle } from './database/database';
import { createMainWindow } from './desktop/main-window';
import { applySessionSecurity, hardenWebContents } from './desktop/security';
import { createIpcHandlers } from './ipc/handlers';
import { registerIpcHandlers } from './ipc/register-ipc';
import { createMainServices } from './services';

let database: DatabaseHandle | null = null;
let mainWindow: BrowserWindow | null = null;

function openMainWindow(): void {
  mainWindow = createMainWindow();
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function bootstrap(): Promise<void> {
  await app.whenReady();

  applySessionSecurity(session.defaultSession);

  const userData = app.getPath('userData');
  database = openDatabase(path.join(userData, 'sisappInt.db'));

  const services = createMainServices(database, {
    claudeCodeWorkdir: path.join(userData, 'claude-code-workdir'),
    voiceDataDir: path.join(userData, 'voice'),
  });
  registerIpcHandlers(createIpcHandlers(services));

  openMainWindow();

  // macOS: re-create a window when the dock icon is clicked and none are open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openMainWindow();
  });
}

function start(): void {
  // Windows installer (Squirrel) launches the app to create/remove shortcuts.
  if (started || !app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  app.on('web-contents-created', (_event, contents) => {
    hardenWebContents(contents);
  });

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('will-quit', () => {
    database?.close();
  });

  bootstrap().catch((error: unknown) => {
    console.error('[main] failed to start', error);
    dialog.showErrorBox(
      'sisappInt could not start',
      error instanceof Error ? error.message : String(error),
    );
    app.exit(1);
  });
}

start();
