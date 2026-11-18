import type { IpcChannel } from './channels';
import type { IpcArgs, IpcOutput } from './contracts';
import type { IpcResult } from './result';

/** The only surface the preload exposes to the renderer, as `window.desktop`. */
export interface DesktopBridge {
  invoke<C extends IpcChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResult<IpcOutput<C>>>;
  readonly platform: string;
}

export const DESKTOP_BRIDGE_KEY = 'desktop';
