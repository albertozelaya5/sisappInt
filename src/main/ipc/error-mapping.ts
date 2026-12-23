import type { IpcErrorCode, IpcErrorPayload } from '@shared/ipc/result';
import { AiProviderError } from '../ai/ai-provider';
import { AssistantProviderError } from '../assistant/assistant-service';
import { NotFoundError, toDatabaseError, type DatabaseErrorKind } from '../database/errors';

/** Throw from a handler to send a specific, user-safe error to the renderer. */
export class IpcHandlerError extends Error {
  readonly code: IpcErrorCode;

  constructor(code: IpcErrorCode, message: string) {
    super(message);
    this.name = 'IpcHandlerError';
    this.code = code;
  }
}

const DATABASE_CODES: Record<DatabaseErrorKind, IpcErrorCode> = {
  unique: 'CONFLICT',
  'foreign-key': 'VALIDATION_ERROR',
  check: 'VALIDATION_ERROR',
  busy: 'DATABASE_BUSY',
  unknown: 'DATABASE_ERROR',
};

/**
 * Translates anything a handler throws into a payload that is safe to show.
 * Returns `null` for unexpected errors, which the caller logs and reports generically.
 */
export function toIpcError(error: unknown): IpcErrorPayload | null {
  if (error instanceof IpcHandlerError) return { code: error.code, message: error.message };
  if (error instanceof NotFoundError) return { code: 'NOT_FOUND', message: error.message };
  if (error instanceof AssistantProviderError || error instanceof AiProviderError) {
    return { code: 'PROVIDER_ERROR', message: error.message };
  }

  const databaseError = toDatabaseError(error);
  if (databaseError) {
    return { code: DATABASE_CODES[databaseError.kind], message: databaseError.message };
  }
  return null;
}
