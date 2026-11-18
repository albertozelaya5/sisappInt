import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge } from '@shared/ipc/bridge';
import { DESKTOP_BRIDGE_KEY } from '@shared/ipc/bridge';
import { isIpcChannel } from '@shared/ipc/channels';

/**
 * The renderer never sees `ipcRenderer` or any Electron object, only this frozen bridge.
 * Channels are allow-listed here; payloads are validated with Zod in the main process.
 */
const bridge: DesktopBridge = {
  invoke: (channel, ...args) => {
    if (!isIpcChannel(channel)) {
      return Promise.reject(new Error(`Blocked IPC channel: ${String(channel)}`));
    }
    return ipcRenderer.invoke(channel, args[0]);
  },
  platform: process.platform,
};

contextBridge.exposeInMainWorld(DESKTOP_BRIDGE_KEY, Object.freeze(bridge));
