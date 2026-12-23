/**
 * Every IPC channel the renderer may invoke. This file has no dependencies so the
 * sandboxed preload can import it to allow-list channels without pulling in Zod.
 */
export const IPC_CHANNELS = [
  'app:get-info',

  'settings:get',
  'settings:update',

  'ai:list-providers',
  'ai:update-config',

  'assistant:send',

  'voice:transcribe',
  'voice:classify-question',
  'voice:speak',
  'voice:get-config',
  'voice:update-config',
  'voice:readiness',
  'voice:install-whisper',

  'conversations:list',
  'conversations:get',
  'conversations:rename',
  'conversations:delete',

  'interviews:list',
  'interviews:get',
  'interviews:create',
  'interviews:update',
  'interviews:delete',
  'interviews:review-answer',

  'problems:list',
  'problems:get',
  'problems:create',
  'problems:update',
  'problems:delete',

  'feedback:list',
  'feedback:create',
  'feedback:delete',

  'stats:get',

  'saved-questions:list',
  'saved-questions:get',
  'saved-questions:create',
  'saved-questions:update',
  'saved-questions:delete',
] as const;

export type IpcChannel = (typeof IPC_CHANNELS)[number];

const channelSet: ReadonlySet<string> = new Set(IPC_CHANNELS);

export function isIpcChannel(value: unknown): value is IpcChannel {
  return typeof value === 'string' && channelSet.has(value);
}
