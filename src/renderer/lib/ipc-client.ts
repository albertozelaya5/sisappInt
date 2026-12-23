import type { IpcChannel } from '@shared/ipc/channels';
import type { IpcArgs, IpcOutput } from '@shared/ipc/contracts';
import type { IpcErrorCode } from '@shared/ipc/result';

export class IpcClientError extends Error {
  readonly code: IpcErrorCode;
  readonly issues: readonly string[];

  constructor(code: IpcErrorCode, message: string, issues: readonly string[] = []) {
    super(message);
    this.name = 'IpcClientError';
    this.code = code;
    this.issues = issues;
  }
}

/**
 * Typed call into the main process. Resolves with the channel's output or throws
 * `IpcClientError`, which is what TanStack Query expects from a query function.
 */
export async function invoke<C extends IpcChannel>(
  channel: C,
  ...args: IpcArgs<C>
): Promise<IpcOutput<C>> {
  const result = await window.desktop.invoke(channel, ...args);
  if (result.ok) return result.data;
  throw new IpcClientError(result.error.code, result.error.message, result.error.issues);
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof IpcClientError && error.issues.length > 0) {
    return `${error.message} ${error.issues.join(' · ')}`;
  }
  if (typeof error === 'string') return error;
  return error instanceof Error ? error.message : 'Unknown error';
}
