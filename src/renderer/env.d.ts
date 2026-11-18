import type { DesktopBridge } from '@shared/ipc/bridge';

declare global {
  interface Window {
    /** Exposed by src/preload/preload.ts. Use @renderer/lib/ipc-client instead of calling it directly. */
    readonly desktop: DesktopBridge;
  }
}

export {};
