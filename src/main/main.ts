import path from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import started from 'electron-squirrel-startup';
import { createAiProviderRegistry } from './ai/ai-provider-registry';
import { AssistantService } from './assistant/assistant-service';
import { openDatabase, type DatabaseHandle } from './database/database';
import { SessionsRepository } from './database/repositories/sessions-repository';
import { SettingsRepository } from './database/repositories/settings-repository';
import { createMainWindow } from './desktop/main-window';
import { applySessionSecurity, hardenWebContents } from './desktop/security';
import { createIpcHandlers } from './ipc/handlers';
import { registerIpcHandlers } from './ipc/register-ipc';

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
  database = openDatabase(path.join(userData, 'interview-copilot.db'));

  const settings = new SettingsRepository(database.db);
  const sessions = new SessionsRepository(database.db);
  const aiProviders = createAiProviderRegistry({
    claudeCodeWorkdir: path.join(userData, 'claude-code-workdir'),
  });
  const assistant = new AssistantService({ providers: aiProviders, sessions, settings });

  registerIpcHandlers(createIpcHandlers({ database, settings, sessions, aiProviders, assistant }));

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
      'Interview Copilot could not start',
      error instanceof Error ? error.message : String(error),
    );
    app.exit(1);
  });
}

start();
