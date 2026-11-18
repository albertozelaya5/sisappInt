import { app } from 'electron';
import type { AppInfo } from '@shared/contracts/app';

export function getAppInfo(sqliteVersion: string): AppInfo {
  return {
    name: app.getName(),
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    versions: {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      sqlite: sqliteVersion,
    },
  };
}
