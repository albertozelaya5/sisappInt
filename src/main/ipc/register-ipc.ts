import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { z } from 'zod';
import { IPC_CHANNELS, type IpcChannel } from '@shared/ipc/channels';
import {
  ipcContracts,
  type IpcContract,
  type IpcOutput,
  type IpcParsedInput,
} from '@shared/ipc/contracts';
import type { IpcErrorCode, IpcResult } from '@shared/ipc/result';
import { isTrustedRendererUrl } from '../desktop/security';

export type IpcHandler<C extends IpcChannel> = (
  input: IpcParsedInput<C>,
) => IpcOutput<C> | Promise<IpcOutput<C>>;

/** Exhaustive: adding a channel to the contracts without a handler is a type error. */
export type IpcHandlers = { [C in IpcChannel]: IpcHandler<C> };

/** Throw from a handler to send a specific, user-safe error to the renderer. */
export class IpcHandlerError extends Error {
  readonly code: IpcErrorCode;

  constructor(code: IpcErrorCode, message: string) {
    super(message);
    this.name = 'IpcHandlerError';
    this.code = code;
  }
}

function failure(code: IpcErrorCode, message: string, issues?: string[]): IpcResult<never> {
  return { ok: false, error: issues ? { code, message, issues } : { code, message } };
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}

/** Only the app's own top-level page may call into the main process. */
function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame;
  return frame !== null && frame === event.sender.mainFrame && isTrustedRendererUrl(frame.url);
}

async function dispatch<C extends IpcChannel>(
  channel: C,
  handler: IpcHandler<C>,
  event: IpcMainInvokeEvent,
  payload: unknown,
): Promise<IpcResult<IpcOutput<C>>> {
  if (!isTrustedSender(event)) {
    console.warn(
      `[ipc] rejected "${channel}" from untrusted sender ${event.senderFrame?.url ?? '(gone)'}`,
    );
    return failure('FORBIDDEN', 'This request is not allowed.');
  }

  const contract: IpcContract = ipcContracts[channel];
  const input = contract.input.safeParse(payload);
  if (!input.success) {
    return failure('VALIDATION_ERROR', 'The request was not valid.', formatIssues(input.error));
  }

  try {
    const output = await handler(input.data as IpcParsedInput<C>);
    // Guards the contract in the other direction: a handler can't leak extra fields.
    return { ok: true, data: contract.output.parse(output) as IpcOutput<C> };
  } catch (error) {
    if (error instanceof IpcHandlerError) return failure(error.code, error.message);
    console.error(`[ipc] "${channel}" failed`, error);
    return failure('INTERNAL_ERROR', 'Something went wrong while handling the request.');
  }
}

function registerChannel<C extends IpcChannel>(channel: C, handler: IpcHandler<C>): void {
  ipcMain.handle(channel, (event, payload: unknown) => dispatch(channel, handler, event, payload));
}

/** Registers every channel in IPC_CHANNELS. Returns a function that unregisters them. */
export function registerIpcHandlers(handlers: IpcHandlers): () => void {
  for (const channel of IPC_CHANNELS) {
    registerChannel(channel, handlers[channel] as IpcHandler<typeof channel>);
  }
  return () => {
    for (const channel of IPC_CHANNELS) ipcMain.removeHandler(channel);
  };
}
