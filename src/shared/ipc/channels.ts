/**
 * Every IPC channel the renderer may invoke. This file has no dependencies so the
 * sandboxed preload can import it to allow-list channels without pulling in Zod.
 */
export const IPC_CHANNELS = [
  'app:get-info',
  'settings:get',
  'settings:update',
  'ai:list-providers',
  'assistant:send',
  'sessions:list',
  'sessions:get',
  'sessions:delete',
  'stats:get',
] as const;

export type IpcChannel = (typeof IPC_CHANNELS)[number];

const channelSet: ReadonlySet<string> = new Set(IPC_CHANNELS);

export function isIpcChannel(value: unknown): value is IpcChannel {
  return typeof value === 'string' && channelSet.has(value);
}
